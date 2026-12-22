/**
 * Small shared bits of the live page's panels (ui-info, ui-study, ui-poll, ui-names): the game's cream-wood look
 * (the game's own CSS variables from game-copy tokens.css, with the same colours as fallbacks), one unit `--u`
 * = 1 % of the picture's width (so every panel scales with the 16:9 frame, 1080p or 1440p alike), and tiny DOM helpers.
 * Every panel module has the same API: a function create…({ root, icon? }) returning { show, update, hide, el … }.
 * Nothing here reads the brain: the modules take plain data (the brain's fields are checked in each module's check…).
 */
export const UNIT = 'calc(min(100vw, 100vh * 16 / 9) / 100)';

/** The paper-and-wood card look, in inline styles (the game's --paper, --edge, --ink). */
export const CARD = {
  background: 'var(--paper, #fff8e7)', color: 'var(--ink, #4a3320)', border: 'calc(var(--u) * 0.18) solid var(--edge, #4a3320)',
  borderRadius: 'calc(var(--u) * 0.7)', boxShadow: '0 calc(var(--u) * 0.25) 0 rgba(74,51,32,.35)', boxSizing: 'border-box',
  font: "800 calc(var(--u) * 1.05)/1.3 var(--font, Nunito, 'Noto Sans CJK JP', 'Noto Sans CJK KR', 'Noto Sans CJK SC', sans-serif)", pointerEvents: 'none',
};

/** Make a div (class name, inline style) under `parent` (or loose). */
export function div(doc, cls, style = {}, parent = null) {
  const e = doc.createElement('div');
  if (cls) e.className = cls;
  Object.assign(e.style, style);
  if (parent) parent.append(e);
  return e;
}

/** Sets the `--u` unit on the root once (the stage's frame). */
export function useUnit(root) { root.style.setProperty('--u', UNIT); }

/** Text clipped to n characters, one line, control characters out (the brain's text is data). */
export const clip = (s, n) => {
  const t = String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

/** Switch of a feature by the page's URL: ?info=0 turns the info strip off (flag names are the modules'). */
export const flagOn = (query, name, dflt = true) => { const v = query && query.get ? query.get(name) : null; return v == null ? dflt : !/^(0|off|false|no)$/i.test(v); };

/** mm:ss from milliseconds (never negative). */
export function mmss(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A time the brain sends (ms since 1970, or seconds): ms, or null when it is not a time. */
export function toMs(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n < 4e10 ? n * 1000 : n;
}

// ---- two languages (owner 20/12): fixed words in ui-text.json ({vi, en}); the English line is the big one, the other small under it ----
import TEXT from './ui-text.json' with { type: 'json' };
export const T = TEXT;
/** (owner 22/12) The interface is English only by default (uiLang 'en'). ?ui=both (or ?lang=both) brings back the old pair (English big,
 *  the audience's language small under it); ?lang=vi shows Vietnamese only. */
export const langMode = (query) => {
  const g = (k) => (query && query.get ? query.get(k) : null);
  const v = g('ui') || g('lang');
  return v === 'both' || v === 'vi' || v === 'en' ? v : 'en';
};
let MODE = 'en';
export const setLangMode = (m) => { MODE = m === 'vi' || m === 'both' ? m : 'en'; };
/** true when the small second line (the audience's language) is drawn next to the English one (pair mode only). */
export const showSecond = () => MODE === 'both';
/** The small line's language (owner 20/12: the big line is English; the small one is the audience's language the brain sends: `subLang`,
 *  default Vietnamese; ja, ko, zh, ru, es, ...). Fixed words come from ui-text.json ({ vi, en, ja, ... }); a language an entry lacks shows Vietnamese. */
let SUB = 'vi';
export const setSubLang = (l) => { SUB = /^[a-z]{2,3}(-[A-Za-z]+)?$/.test(String(l || '')) ? String(l) : 'vi'; };
export const subLang = () => SUB;
/** { vi, en } with {n}-style placeholders filled; `vi` is the small line's text (the audience language when the entry has it). */
export const tx = (entry, vars = {}) => {
  const fill = (s) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return { vi: fill(entry[SUB] ?? entry.vi), en: fill(entry.en) };
};
/** The lines to show for a bilingual pair under the mode: [{ text, en:boolean }]: the BIG line is English (en:false), the small one
 *  (en:true: "the second line", smaller) is the audience language `sub`. (owner 21/12) No English: `big` (the panel's own fixed English
 *  words: "Step 3", "Recipe") stands in the big line; without one the text shows in the small line only. The other language is never big. */
export function pair(sub, en, big = '') {
  const v = clip(sub, 400), e = clip(en, 400) || clip(big, 400);
  if (MODE === 'vi') return v ? [{ text: v, en: false }] : [];
  if (!e) return v ? [{ text: v, en: true }] : [];
  if (MODE === 'en' || !v) return [{ text: e, en: false }];
  return v !== e ? [{ text: e, en: false }, { text: v, en: true }] : [{ text: e, en: false }];
}
/** Writes a pair into an element: the English line, the audience's language under it, smaller and softer (big: what stands in when the English is missing). */
export function setPair(el, vi, en, { enSize = '80%', enColor = null, big = '' } = {}) {
  const doc = el.ownerDocument;
  el.textContent = '';
  for (const l of pair(vi, en, big)) {
    const d = doc.createElement('div'); d.textContent = l.text;
    if (l.en) { d.style.fontSize = enSize; d.style.fontWeight = '700'; d.style.opacity = '0.82'; if (enColor) d.style.color = enColor; }
    el.append(d);
  }
}
