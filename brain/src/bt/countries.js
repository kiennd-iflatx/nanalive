// Countries for the viewers' flags (docs/COMMANDS.md "!flag"). Pure code over brain/countries.json: ISO 3166-1 alpha-2 only
// (en + vi names + aliases; the flag emoji is computed from the code). We never guess a viewer's country: only what they say.
//   resolveCountry("japan" | "nhật bản" | "nhat ban" | "jp" | "🇯🇵" | "sout korea" | "off")
//     -> { kind: 'ok', code } | { kind: 'ask', codes: [..] } (a word that can be several: "korea", "congo", "guinea", "my")
//      | { kind: 'off' } | { kind: 'none' } (empty, junk, unknown: never a wrong flag)
// A typo is taken only when exactly one country is that close. No region, no history, no comment on politics: data only.
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../config.js';

const plainOf = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim();
const rawOf = (s) => String(s ?? '').toLowerCase().normalize('NFC').replace(/[’'`]/g, '').replace(/\s+/g, ' ').trim();
const OFF = /^(off|none|clear|remove|reset|delete|no flag|xoa|xoa co|bo co|tat|khong co)$/;
const LEAD = /^(i am from|i m from|im from|i live in|from|in|the|of|la|o|tu|den tu|nuoc|minh o|toi o)\s+/;
const RI = /[\u{1F1E6}-\u{1F1FF}]{2}/u;

let DATA = null;
export function loadCountries(file = path.join(BRAIN_DIR, 'countries.json')) {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  const byCode = new Map(); const raw = new Map(); const plain = new Map();
  const put = (m, k, c) => { if (!k) return; const s = m.get(k) || new Set(); s.add(c); m.set(k, s); };
  for (const x of j.countries) {
    byCode.set(x.c, x);
    for (const n of [x.en, x.vi, ...(x.a || [])]) { put(raw, rawOf(n), x.c); put(plain, plainOf(n), x.c); }
  }
  const ambiguous = new Map(Object.entries(j.ambiguous || {}).map(([k, v]) => [plainOf(k), v.filter((c) => byCode.has(c))]));
  for (const k of ambiguous.keys()) plain.delete(k); // (a plain word that is ambiguous never resolves by name)
  return { byCode, raw, plain, ambiguous, list: j.countries };
}
const D = () => DATA || (DATA = loadCountries());
export const useCountries = (d) => { DATA = d || null; };

/** "JP" -> 🇯🇵 (two regional indicators) */
export const flagEmoji = (code) => (/^[A-Z]{2}$/.test(code || '') ? String.fromCodePoint(...[...code].map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '');
export const isCode = (code) => D().byCode.has(code);
export const countryName = (code, lang = 'en') => { const x = D().byCode.get(code); return x ? (lang === 'vi' ? x.vi : x.en) : ''; };

function osa(a, b) { // (edit distance, a swap of two letters counts one)
  const m = a.length; const n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 0; j <= n; j += 1) d[0][j] = j;
  for (let i = 1; i <= m; i += 1) for (let j = 1; j <= n; j += 1) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}

export function resolveCountry(text) {
  const d = D();
  let t = String(text ?? '').normalize('NFC').replace(/[\uFE0E\uFE0F\u200D]/g, '').trim();
  if (!t || t.length > 60) return { kind: 'none' };
  const ri = RI.exec(t);
  if (ri) { const code = [...ri[0]].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1F1E6 + 65)).join(''); return d.byCode.has(code) ? { kind: 'ok', code } : { kind: 'none' }; }
  t = t.replace(/^:?flag[_-]([a-z]{2}):?$/i, '$1').toLowerCase();
  let r = rawOf(t).replace(/[!?.,;:~]+$/g, '').trim();
  if (OFF.test(plainOf(r))) return { kind: 'off' };
  r = r.replace(LEAD, '').trim();
  if (!r) return { kind: 'none' };
  const one = (set) => (set.size === 1 ? { kind: 'ok', code: [...set][0] } : { kind: 'ask', codes: [...set] });
  const p = plainOf(r);
  if (!p) return { kind: 'none' };
  const hit = r !== p || !d.ambiguous.has(p) ? d.raw.get(r) : null; // (with the accents: "mỹ" is the USA, "áo" Austria; plain "guinea" asks)
  if (hit) return one(hit);
  if (d.ambiguous.has(p)) { const c = d.ambiguous.get(p); return c.length > 1 ? { kind: 'ask', codes: c } : { kind: 'ok', code: c[0] }; }
  if (/^[a-z]{2}$/.test(p) && d.byCode.has(p.toUpperCase())) return { kind: 'ok', code: p.toUpperCase() };
  const byName = d.plain.get(p);
  if (byName) return one(byName);
  if (p.length >= 5) { // a small typo, only when ONE country is that close
    const max = p.length >= 9 ? 2 : 1; const close = new Set();
    for (const [k, set] of d.plain) if (k.length >= 5 && Math.abs(k.length - p.length) <= max && osa(p, k) <= max) for (const c of set) close.add(c);
    if (close.size === 1) return { kind: 'ok', code: [...close][0] };
  }
  return { kind: 'none' };
}
