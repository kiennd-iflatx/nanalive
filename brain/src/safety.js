// Safety layer outside the model: crisis words, blocked words, personal data, fair chat queue.
import fs from 'node:fs';
import { normalize, guessLang } from './util.js';

// (i18n) profanity / crisis words of the other languages: brain/i18n/profanity.json (data); a missing file = vi + en only
function loadProfanity() { try { return JSON.parse(fs.readFileSync(new URL('../i18n/profanity.json', import.meta.url), 'utf8')); } catch { return {}; } }

function loadSpam() { try { return JSON.parse(fs.readFileSync(new URL('../spam.json', import.meta.url), 'utf8')); } catch { return null; } }

const stripMarks = (s) => normalize(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

export class Safety {
  constructor(cfg) {
    this.cfg = cfg;
    const s = cfg.safety;
    const P = cfg.i18n?.enabled === false ? {} : loadProfanity();
    this.crisisReplies = { ...(P.crisisReply || {}), ...s.crisisReply };
    this.crisis = [...s.crisisWords, ...Object.values(P.crisis || {}).flat()].map((w) => [normalize(w), stripMarks(w)]);
    this.blocked = [...s.blockedWords, ...Object.values(P.blocked || {}).flat()].map(normalize);
    this.personal = s.personalDataPatterns.map((p) => new RegExp(p, 'i'));
    this.spam = Safety.compileSpam(loadSpam());
    this.perPerson = new Map(); // name -> [ms of lines answered]
  }

  static compileSpam(d) {
    if (!d) return null;
    const re = (x) => new RegExp(x, 'i');
    const any = (a) => (Array.isArray(a) && a.length ? re(`\\b(?:${a.join('|')})\\b`) : null);
    const hit = [...(d.brands || []), ...(d.phrases || [])];
    const nounRe = (d.promoNouns || []).join('|'); const verbRe = (d.promoVerbs || []).join('|');
    return {
      domain: d.domain ? re(d.domain) : null,
      hit: hit.length ? re(hit.join('|')) : null,
      combo: verbRe && nounRe ? re(`\\b(?:${verbRe})\\b.{0,40}\\b(?:${nounRe})\\b`) : null,
      weak: any(d.weakWords),
      g: { minLength: 12, embeddedDigitGroups: 2, consonantRun: 6, minVowelRatio: 0.25, ratioMinLength: 16, ...(d.gibberish || {}) },
    };
  }

  /** a long random-looking username (extra signal only, never alone) */
  gibberishName(name) {
    const g = this.spam?.g; const n = String(name || '');
    if (!g || /\s/.test(n) || n.length < g.minLength) return false;
    const l = n.toLowerCase();
    if ((l.match(/[a-z][0-9]+(?=[a-z])/g) || []).length >= g.embeddedDigitGroups) return true;
    if (new RegExp(`[bcdfghjklmnpqrstvwxz]{${g.consonantRun},}`).test(l)) return true;
    const letters = l.replace(/[^a-z]/g, '');
    return l.length >= g.ratioMinLength && letters.length > 0 && (letters.match(/[aeiou]/g) || []).length / l.length < g.minVowelRatio;
  }

  /** promo / "buy viewers" spam (data: spam.json). A domain alone or a gibberish name alone is not spam. */
  isSpam(from, text) {
    const S = this.spam; if (!S) return false;
    const t = String(text || '');
    if (S.hit?.test(t) || S.combo?.test(t)) return true;
    const dom = !!S.domain?.test(t);
    return dom && (!!S.weak?.test(t) || this.gibberishName(from));
  }

  isCrisis(text) {
    const n = normalize(text);
    const b = stripMarks(text);
    return this.crisis.some(([w, wb]) => n.includes(w) || (wb.length >= 6 && b.includes(wb)));
  }

  crisisReply(text) {
    const lang = guessLang(text);
    return this.crisisReplies[lang] || this.cfg.safety.crisisReply.en || this.cfg.safety.crisisReply.vi;
  }

  hasBlocked(text) {
    const n = normalize(text);
    // (i18n) scripts without spaces between words (ja zh th): the word is looked for inside the text
    return this.blocked.some((w) => (/[\u3040-\u30ff\u4e00-\u9fff\u0e00-\u0e7f]/.test(w) ? n.includes(w) : new RegExp(`(^|[^\\p{L}])${escapeRe(w)}([^\\p{L}]|$)`, 'u').test(n)));
  }

  hasPersonalData(text) { return this.personal.some((r) => r.test(text)); }

  hasLink(text) { return /(https?:\/\/|www\.|\.(com|net|vn|org|io|gg)\b)/i.test(text); }

  // Output check for anything Nana says.
  sayIsSafe(text) {
    return !this.hasBlocked(text) && !this.hasLink(text) && !/[<>]/.test(text);
  }

  // A fact may be remembered only when harmless.
  factIsSafe(text) {
    return !this.hasBlocked(text) && !this.hasPersonalData(text) && !this.hasLink(text) && !this.isCrisis(text);
  }

  // Fair queue: round-robin over people, at most perPersonPerBatch lines each, and a soft
  // per-person budget per 10 min. Returns { take, skipped }.
  fairPick(lines, now) {
    const { perPersonPerBatch, perPersonLinesPer10Min } = this.cfg.limits;
    const byPerson = new Map();
    for (const l of lines) {
      const k = normalize(l.from);
      if (!byPerson.has(k)) byPerson.set(k, []);
      byPerson.get(k).push(l);
    }
    const take = [];
    const skipped = [];
    const queues = [...byPerson.entries()].map(([k, arr]) => ({ k, arr: arr.slice() }));
    for (let round = 0; round < perPersonPerBatch; round += 1) {
      for (const q of queues) {
        const l = q.arr.shift();
        if (!l) continue;
        const hist = (this.perPerson.get(q.k) || []).filter((t) => now - t < 10 * 60e3);
        if (hist.length >= perPersonLinesPer10Min) { skipped.push({ ...l, why: 'per-person limit' }); continue; }
        hist.push(now);
        this.perPerson.set(q.k, hist);
        take.push(l);
      }
    }
    for (const q of queues) for (const l of q.arr) skipped.push({ ...l, why: 'batch share' });
    return { take, skipped };
  }
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
