// A viewer's country flag (docs/COMMANDS.md): "!flag vn", "!flag japan", "!flag nhật bản", "!flag 🇧🇷", "!flag off", and (brain intent
// on) a natural "I'm from Brazil" through the intent registry. The platforms give no country and we never guess one: only what the
// viewer says about themself. Remembered per viewer (platform:id, the same key as the visitors) in the brain's own data dir
// (memory/flags.json: dev and prod do not mix; atomic write; the newest `keep`), so next time they walk in with it. Works with
// visitors OFF too (stored and answered; nothing to show). The tag on the page draws the emoji (the visitor `enter` carries the
// ISO code in `flag`). She welcomes the first one with a canned line (bt-flags.json, no model call), never in a busy chat, never
// about a country's politics. Code only.
import fs from 'node:fs';
import path from 'node:path';
import { plain } from '../replies.js';
import { readJson, writeJson } from '../../util.js';
import { VISITOR_DEFAULTS } from './visitors.js';
import { resolveCountry, countryName, flagEmoji } from '../countries.js';
import { fillLine } from '../../scene/attention.js';

/** the key of a viewer: "<platform>:<id>" (null: the channel's own account / the owner: nothing is stored, nothing said) */
export function viewerKey(ev, selfNames = VISITOR_DEFAULTS.selfNames) {
  if (!ev || ev.isOwner) return null;
  const raw = String(ev.vkey ?? ev.from ?? '').trim().toLowerCase();
  if ((selfNames || []).map((n) => plain(n)).includes(plain(raw))) return null;
  const id = ev.uid || raw;
  return id ? `${ev.src || 'dev'}:${id}` : null;
}

const CMD = /^\s*[!！/]\s*flags?(?![a-z]*\?)[\s:=,.-]*([\s\S]*)$/iu; // ("!flag jp", "!Flag: Japan", "/flag jp", "！flag jp", "!flagjapan")
const ANSWER_MS = 3 * 60e3; // (she asked "where are you from?": their next lines this long may be the answer)
const FLAG_DEFAULTS = { changeGapSec: 20, usageGapMin: 10, keep: 2000, welcomeGapMin: 10 };

export class Flags {
  constructor(live) {
    this.live = live; this.L = live.L;
    let d = {};
    try { d = JSON.parse(fs.readFileSync(path.resolve(live.base, 'bt-flags.json'), 'utf8')); } catch (e) { this.L.log(`flags data: ${e.message}`); }
    this.D = { lines: {}, ...d };
    this.S = { ...FLAG_DEFAULTS, ...(d.limits || {}), ...(this.L.cfg.flags || {}) };
    this.file = path.join(this.L.b.memory.dir, 'flags.json');
    const j = readJson(this.file, { v: 1, flags: {} });
    this.map = new Map(Object.entries(j.flags || {}).filter(([k, x]) => k && x && /^[A-Z]{2}$/.test(x.c)));
    this.asked = new Map(); // key -> at: she asked this viewer where they are from
    this.usageAt = new Map(); this.askAt = new Map(); this.welcomeAt = new Map(); // key -> at (in memory only: a hint at most once in a while)
    this.stats = { set: 0, off: 0, usage: 0, ask: 0, said: 0, intent: 0 };
  }

  on() { return this.live.on('flags'); }
  size() { return this.map.size; }
  /** the ISO code a viewer set, or null */
  get(key) { return key ? this.map.get(key)?.c || null : null; }

  save() {
    const keep = this.S.keep;
    if (this.map.size > keep) for (const [k] of [...this.map].sort((a, b) => (a[1].at || 0) - (b[1].at || 0)).slice(0, this.map.size - keep)) this.map.delete(k);
    try { writeJson(this.file, { v: 1, flags: Object.fromEntries(this.map) }); } catch (e) { this.L.log(`flags save: ${e.message}`); }
  }

  /** a chat line (layer.onChat, before the visitors): true = taken here ("!flag …" answered) */
  onChat(rec, now) {
    if (!this.on()) return false;
    const text = String(rec.ev.text || '').trim();
    const m = CMD.exec(text);
    const key = viewerKey(rec.ev, this.live.visitors?.S?.selfNames);
    if (!key) return false;
    if (!m) { // (the answer to her question: a plain country is taken at once, anything else goes on to the model, which has her question in the thread)
      const at = this.asked.get(key);
      if (at == null || now - at > ANSWER_MS) return false;
      const a = resolveCountry(text);
      if (a.kind !== 'ok') return false;
      this.asked.delete(key); this.comeIn(rec, now);
      this.set(rec, key, a.code, now, {}); return true;
    }
    const old = now - (rec.at ?? now) > 30e3; // (a line recovered after a restart: applied, never answered)
    const arg = (m[1] || '').trim();
    const L = this.L;
    const lang = L.viewerLang?.(rec.ev.from) || (L.audience?.current?.(now) === 'en' ? 'en' : 'vi');
    const quiet = old;
    if (!arg) { this.comeIn(rec, now); this.usage(rec, key, now, lang, quiet); return true; }
    const r = resolveCountry(arg);
    if (r.kind === 'none' && !quiet && L.intent?.on?.()) return false; // (a typo, a city, another language, a joke: the model reads it, intent flag)
    if (r.kind !== 'off') this.comeIn(rec, now);
    if (r.kind === 'ok') this.set(rec, key, r.code, now, { lang, quiet });
    else if (r.kind === 'off') this.off(rec, key, now, { lang, quiet });
    else if (r.kind === 'ask') this.ask(rec, key, r.codes, now, lang, quiet);
    else this.usage(rec, key, now, lang, quiet);
    return true;
  }

  /** the intent router (brain intent on): the viewer clearly said where THEY are from; code = the validated ISO code */
  fromIntent(rec, code, now) {
    if (!this.on()) return false;
    const key = viewerKey(rec.ev, this.live.visitors?.S?.selfNames);
    if (!key || !resolveCountry(code).code) return false;
    this.stats.intent += 1;
    this.set(rec, key, code, now, { lang: this.L.langOf(rec) === 'en' ? 'en' : 'vi' });
    return true;
  }

  set(rec, key, code, now, { lang = 'vi', quiet = false } = {}) {
    const L = this.L; const cur = this.map.get(key);
    if (cur?.c === code) { if (!quiet) L.nodAck(now); return false; }
    if (cur && now - (cur.at || 0) < this.S.changeGapSec * 1000) { if (!quiet) L.nodAck(now); return false; } // (a small cooldown: no flicker)
    this.map.set(key, { c: code, at: now });
    this.stats.set += 1;
    this.live.visitors?.setFlag?.(key, code);
    const lastW = this.welcomeAt.get(key);
    if (!quiet && this.canSpeak(now) && (lastW == null || now - lastW >= this.S.welcomeGapMin * 60e3) && this.hello(rec, code)) { this.welcomeAt.set(key, now); this.trim(this.welcomeAt); }
    this.save();
    L.journal(now, { kind: 'flag_set', who: rec.ev.from, country: code });
    if (!quiet) L.nodAck(now);
    return true;
  }

  /** whoever chats comes in (the visitors' own rules: full, off, asleep) */
  comeIn(rec, now) { if (!rec.visited && this.live.visitorsOn?.()) { rec.visited = true; this.live.visitors.onChat(rec, now); } }

  /** the welcome in the flag's own language (bt-flags.json hello / langOf); a country not listed: English */
  hello(rec, code) {
    const lang = this.D.langOf?.[code] || 'en'; const who = rec.ev.from || '';
    if (lang === 'vi' || lang === 'en' || !this.D.hello?.[lang]) return this.sayLine('set', rec, code, lang === 'vi' ? 'vi' : 'en');
    const ok = this.L.say(fillLine(this.D.hello[lang], { who, flag: flagEmoji(code) }), { kind: 'reply', pri: 1, lang: lang.slice(0, 2), langWho: who || null, who: who || null, again: true, asIs: true }); // (asIs: written in that language already)
    if (ok) this.stats.said += 1;
    return ok;
  }

  off(rec, key, now, { lang = 'vi', quiet = false } = {}) {
    const had = this.map.delete(key);
    if (!had) return false;
    this.stats.off += 1;
    this.live.visitors?.setFlag?.(key, null);
    this.save();
    if (!quiet && this.canSpeak(now)) this.sayLine('off', rec, null, lang);
    this.L.journal(now, { kind: 'flag_off', who: rec.ev.from });
    return true;
  }

  usage(rec, key, now, lang, quiet) {
    const last = this.usageAt.get(key);
    if (last != null && now - last < this.S.usageGapMin * 60e3) return;
    this.usageAt.set(key, now); this.trim(this.usageAt);
    this.stats.usage += 1;
    if (!quiet && this.canSpeak(now) && this.sayLine('usage', rec, null, lang)) { this.asked.set(key, now); this.trim(this.asked); }
  }

  ask(rec, key, codes, now, lang, quiet) {
    const last = this.askAt.get(key);
    if (last != null && now - last < 30e3) return;
    this.askAt.set(key, now); this.trim(this.askAt);
    this.stats.ask += 1;
    if (quiet || !this.canSpeak(now)) return;
    const options = codes.slice(0, 4).map((c) => `${countryName(c, lang)} ${flagEmoji(c)} !flag ${c.toLowerCase()}`).join(' · ');
    this.sayLine('ask', rec, null, lang, { options });
  }

  trim(m) { if (m.size > 500) for (const k of [...m.keys()].slice(0, 100)) m.delete(k); }

  /** she may speak of it: awake, no crisis, not in a busy chat (then only the flag changes) */
  canSpeak(now) { const L = this.L; return !L.asleep() && !L.crisis() && !L.talk.crowded(now); }

  sayLine(key, rec, code, lang, vars = {}) {
    const list = this.D.lines?.[key];
    if (!list?.length) return false;
    const en = lang === 'en';
    const strings = list.map((x) => (en ? x.en : x.vi)).filter(Boolean);
    const who = rec.ev.from || '';
    const text = this.L.pickLine(strings, { fill: (s) => fillLine(s, { who, country: code ? countryName(code, en ? 'en' : 'vi') : '', flag: code ? flagEmoji(code) : '', ...vars }), kind: 'reply' });
    if (!text) return false;
    this.stats.said += 1;
    return this.L.say(text, { kind: 'reply', pri: 1, lang: en ? 'en' : null, langWho: who || null, who: who || null, again: false });
  }

  health() { return { on: this.on(), viewers: this.map.size, ...this.stats }; }
}
