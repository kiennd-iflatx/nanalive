// i18n: the English line under every Vietnamese text shown on the stream (owner 20/12: viewers from other countries must
// understand the live). The words are DATA: brain/i18n/*.en.json, each { "<Vietnamese text>": "<English>" } (the key is the
// text as the bank holds it, tags in brackets taken off, {placeholders} kept: "Giờ Nana {title} nha." -> "Time for Nana to {title}.").
// Translated ONCE, offline (by hand / by a model while writing the data), never per frame and never per line at run time.
//   en(text)   the English of a text the code just filled: exact key, or a template key whose {placeholders} match the
//              text (the values are translated too when they are known texts: a job title, a dish); null when unknown.
//   shownStrings()   every Vietnamese string of the data banks the stream can show (the test checks each has English).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLine } from './bt/lines.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const I18N_DIR = path.join(HERE, '..', 'i18n');
export const BRAIN_DIR = path.join(HERE, '..');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const SUB_LANGS = ['ja', 'ko', 'zh', 'ru', 'es']; // the extra languages of the second subtitle line (data: brain/i18n/*.<lang>.json, keyed like the .en.json files)
export function loadDict(dir = I18N_DIR, lang = 'en') {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(`.${lang}.json`)).sort()) Object.assign(out, JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  if (lang === 'en' && dir === I18N_DIR) Object.assign(out, funStoryPairs());
  return out;
}
// (owner 20/12) the funny stories carry their English beside each line (bt-stories-fun.json: lines[i] -> en[i], title -> titleEn)
export function funStoryPairs(file = path.join(BRAIN_DIR, 'bt-stories-fun.json')) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const s of JSON.parse(fs.readFileSync(file, 'utf8')).stories || []) {
    if (s.titleEn) out[s.title] = s.titleEn;
    (s.lines || []).forEach((l, i) => { if (s.en?.[i]) out[l] = s.en[i]; });
  }
  return out;
}

export class Translator {
  constructor(dict = loadDict()) {
    this.exact = new Map(); this.templates = [];
    for (const [k, v] of Object.entries(dict)) {
      if (k.startsWith('_') || typeof v !== 'string' || !v) continue;
      if (/\{\w+\}/.test(k)) {
        const names = []; const lits = k.split(/\{(\w+)\}/);
        const re = lits.map((p, i) => (i % 2 ? (names.push(p), '(.+?)') : esc(p))).join('');
        this.templates.push({ key: k, re: new RegExp(`^${re}$`, 'su'), names, en: v, weight: k.replace(/\{\w+\}/g, '').length });
      } else this.exact.set(k, v);
    }
    this.templates.sort((a, b) => b.weight - a.weight);
  }
  /** A known text (exact; or its first letter in the other case: lower-cased job titles) -> English, else null. */
  known(t) {
    const s = String(t ?? '').trim();
    if (this.exact.has(s)) return this.exact.get(s);
    const c = cap(s); if (c !== s && this.exact.has(c)) return low(this.exact.get(c));
    const l = low(s); if (l !== s && this.exact.has(l)) return cap(this.exact.get(l));
    return null;
  }
  /** The English of a filled text, or null. */
  en(text, depth = 0) {
    const s = parseLine(text).text.replace(/^\s+|\s+$/g, '');
    if (!s) return null;
    const k = this.known(s); if (k) return k;
    const b = builtOf(s); if (b) return b;
    // templates; a lower-case start ("nấu canh bí": a job title in a sentence) also matches the capitalized template
    for (const [str, back] of [[s, false], [cap(s), true]]) {
      if (back && str === s) continue;
      for (const t of this.templates) {
        const m = t.re.exec(str); if (!m) continue;
        let en = t.en;
        let lost = false;
        t.names.forEach((n, i) => {
          const val = m[i + 1];
          let v = this.known(val) ?? builtOf(val) ?? (depth < 2 ? this.en(val, depth + 1) : null) ?? this.en2(val);
          // (owner 21/12: "Going to the xích đu") a value with no English: a person's name stays; a loose template ("{title} cho {who}"
          // took any sentence with "cho" in it) is no match; else a general word stands in, and the word is noted (/health i18n)
          if (v == null) {
            if (NAME_HOLES.has(n) ? !(t.weight < 10 && /^\p{Ll}.* /u.test(val) && VI_ONLY.test(val)) : !looksVi(val)) v = val;
            else if (t.weight < 10 || !GENERIC[n]) lost = true;
            else { v = GENERIC[n]; missed?.(`{${n}}`, val); }
          }
          en = en.replaceAll(`{${n}}`, v ?? '');
        });
        if (lost) continue;
        en = en.replace(/\b([Tt]he|[Aa]n?) (?=(?:the|a|an|that|this|some|something) )/g, '').replace(/\ba (?=[aeiou])/g, 'an '); // ("Going to the {thing}" + "the pond")
        return back ? low(en) : en;
      }
    }
    return null;
  }
  /** The data entry behind a filled text: { key (the Vietnamese source, {placeholders} kept), en (its English, placeholders kept), vals } or null. */
  match(text) {
    const s = parseLine(text).text.replace(/^\s+|\s+$/g, '');
    if (!s) return null;
    if (this.exact.has(s)) return { key: s, en: this.exact.get(s), vals: {} };
    for (const t of this.templates) {
      const m = t.re.exec(s); if (!m) continue;
      const vals = {}; t.names.forEach((n, i) => { vals[n] = m[i + 1]; });
      return { key: t.key, en: t.en, vals };
    }
    return null;
  }
  /** A value that is not a known text but has a regular shape: a clock ("3 giờ 30 chiều" -> "3:30 pm"), names joined by "với". */
  en2(v) {
    const c = /^(\d{1,2}) giờ(?: (\d{1,2}))?(?: (sáng|trưa|chiều|tối|khuya))?$/.exec(v);
    if (c) { let h = Number(c[1]); const m = String(Number(c[2] || 0)).padStart(2, '0'); const pm = c[3] ? c[3] !== 'sáng' && c[3] !== 'khuya' : h >= 12; if (c[3] && pm && h < 12) h += 12; const h12 = h % 12 === 0 ? 12 : h % 12; return `${h12}:${m} ${(h % 24) >= 12 ? 'pm' : 'am'}`; }
    if (/ với /.test(v)) return v.replace(/ với /g, ' and ');
    return null;
  }
}

/** the holes that take a person's (or an animal's) name: never translated */
const NAME_HOLES = new Set(['who', 'names', 'name', 'for', 'other']);
/** what stands in for a value that has no English */
const GENERIC = { topic: 'that', title: 'a little job', doing: 'what I am doing', current: 'this', thing: 'that thing', place: 'there', item: 'this one', label: 'that one', step: 'the next step', project: 'my project', pick: 'that one', dish: 'a special dish', summary: 'step by step', dance: 'my dance', story: 'my story', act: 'that', pet: 'my pet' };
let missed = null; // (hole, value) => {}: the brain's guard (i18n-guard.js) hears of every word that had none
export const onMissed = (fn) => { missed = fn; };

let shared = null;
export const translator = () => (shared ||= new Translator());
// texts built in code with their English made at the same time (a cat's morning words with names and requests inside):
// pairEn(vi, en) remembers the pair (bounded), en() finds it first
const built = new Map();
export function pairEn(vi, enText) {
  const k = String(vi ?? '').trim(); const v = String(enText ?? '').trim();
  if (k && v && !(k !== v && looksVi(v, [], { sentence: true }))) { built.delete(k); built.set(k, v); if (built.size > 1500) built.delete(built.keys().next().value); }
  return vi;
}
/** a built pair (or its first letter in the other case: a job title inside a sentence) */
function builtOf(t) {
  const s = String(t ?? '').trim();
  if (built.has(s)) return built.get(s);
  const c = cap(s); if (c !== s && built.has(c)) return low(built.get(c));
  const l = low(s); if (l !== s && built.has(l)) return cap(built.get(l));
  return null;
}
export const en = (text) => built.get(String(text ?? '').trim()) ?? translator().en(text);
/** The English to show for a text: the known one, or the text itself when it is not Vietnamese ("A", "La la la~ ♪", a line already in English); null = none. */
export const enOf = (text) => en(text) ?? (String(text ?? '').trim() && !looksVi(text) ? String(text).trim() : null);
export const matchSource = (text) => { const t = String(text ?? '').trim(); const b = built.get(t); return b ? { key: t, en: b, vals: {} } : translator().match(text); };
export const resetTranslator = () => { shared = null; subShared = {}; };
// the second line: the Vietnamese original for 'vi', the data translation for ja ko zh ru es (null while a text has none), English for 'en'
let subShared = {};
export function inLang(text, lang) {
  if (!lang || lang === 'vi') return String(text ?? '');
  if (lang === 'en') return en(text);
  if (!SUB_LANGS.includes(lang)) return null;
  const t = (subShared[lang] ||= new Translator(loadDict(I18N_DIR, lang)));
  return t.en(text);
}

// ---------------- what the data banks hold (for the extractor and the test) ----------------
const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
export const hasVi = (s) => typeof s === 'string' && VI.test(s);
// (owner 21/12) Vietnamese left in a text that should be English: a mark only outside of names (capitalised words: "Hi Tú", "Phở"
// are fine), or, with no marks at all, two or more everyday words of the list making up a good part of the text
const VI_PLAIN = new Set(('nha nhe nhen dang khong duoc nau banh chao cho cua cung trong ngoai vuon nguoi ngoi uong ngu minh hom nay roi thich choi doc sach'
  + ' muon biet giup giao gio dep vui qua ghe lam gi ne ma voi mot hai ba con meo ga cay hoa rau nuoc troi mua nang lanh ca bi trung sua duong thit bun pho com xoi tuoi tra chanh gung canh nong non doi khac mac thay nao dau thoi mung sinh nhat hat mua nhay cuoi vuot tao binh chon trua chieu toi sang buon met').split(' '));
export function looksVi(text, names = [], { sentence = false } = {}) { // (sentence: an English sentence, its first word may be a name: "Bông is standing up")
  let s = String(text ?? '').normalize('NFC');
  for (const n of names) if (n) s = s.split(n).join(' ');
  s = s.replace(/(?<![\p{L}])\p{Lu}[\p{L}\p{M}]*/gu, (w, i, all) => (!sentence && i === 0 && !/^\P{L}*\p{Lu}[\p{L}\p{M}]*\P{L}*$/u.test(all) && VI_ONLY.test(w) ? w : ' ')); // (the first word of a sentence is no name)
  if (VI_ONLY.test(s)) return true;
  const w = String(text ?? '').toLowerCase().match(/[a-z]+/g) || [];
  if (VI.test(String(text ?? ''))) return false; // (the marks left are names')
  const n = w.filter((x) => VI_PLAIN.has(x)).length;
  return n >= 2 && n / w.length >= 0.6;
}
const VI_ONLY = /[ạảãầấậẩẫăằắặẳẵẹẻẽềếệểễìịỉĩọỏõồốộổỗơờớợởỡụủũưừứựửữỳýỵỷỹđàáèéòóùúâêô]/i;
const rj = (f) => JSON.parse(fs.readFileSync(path.join(BRAIN_DIR, f), 'utf8'));

function bankStrings(bank) { const o = []; for (const [k, v] of Object.entries(bank)) if (!k.startsWith('_') && Array.isArray(v)) for (const l of v) o.push(parseLine(l).text); return o; }

/** { group: [vi texts] } of the JSON data banks (code banks are added by the callers that own them, see extra). */
export function dataStrings() {
  const g = {};
  g.lines = bankStrings(rj('bt-lines.json'));
  g['live-lines'] = bankStrings(rj('bt-live-lines.json'));
  const jobs = rj('bt-jobs.json').jobs;
  g.jobs = jobs.flatMap((j) => [j.title, j.titleWithTopic, ...(j.topics || [])]).filter(Boolean);
  const se = rj('bt-seasons.json').seasons;
  g.seasons = Object.values(se).flatMap((s) => [...(s.morning || []), ...(s.change || []), ...Object.values(s.topics || {}).flat()].map((x) => parseLine(x).text));
  const pr = rj('bt-projects.json').projects;
  g.projects = pr.flatMap((p) => [p.title, p.result, ...p.days.map((d) => d.text)]);
  const st = rj('bt-stories.json').stories;
  g.stories = st.flatMap((s) => [s.title, ...s.lines]);
  g.storiesFun = rj('bt-stories-fun.json').stories.flatMap((s) => [s.title, ...s.lines]);
  const lv = rj('bt-live.json');
  g.live = [...(lv.study?.beats?.focus || []), ...(lv.study?.beats?.break || [])].map((b) => b.text)
    .concat(Object.values(lv.names?.label || {}), (lv.polls?.items || []).flatMap((i) => [i.q, ...i.options.flatMap((o) => [o.label, o.topic, o.title])]));
  const cfg = rj('config.json');
  g.config = [cfg.fallbackLine.vi, cfg.safety.crisisReply.vi];
  return g;
}
/** Texts with their own English already beside them (config): { vi: en }. */
export function builtinPairs() {
  const cfg = rj('config.json');
  return { [cfg.fallbackLine.vi]: cfg.fallbackLine.en, [cfg.safety.crisisReply.vi]: cfg.safety.crisisReply.en };
}
export const uniqueVi = (groups) => [...new Set(Object.values(groups).flat().filter((s) => typeof s === 'string' && hasVi(s)))];

// (owner 21/12) an answer in French, Spanish, Portuguese… has à é ó ê too: for a viewer of another language only the letters no
// other language has (ă đ ơ ư, the stacked and dotted ones), or plain Vietnamese words, make it Vietnamese
const VI_STRICT = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i;
export function viFor(text, lang, names = []) {
  if (!lang || lang === 'vi' || lang === 'en') return looksVi(text, names);
  const t = String(text ?? '').normalize('NFC');
  return VI_STRICT.test(names.reduce((s, n) => (n ? s.split(n).join(' ') : s), t)) || looksVi(t.normalize('NFD').replace(/\p{M}/gu, ''), names);
}
