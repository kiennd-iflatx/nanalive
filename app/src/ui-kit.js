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
  font: '800 calc(var(--u) * 1.05)/1.3 var(--font, Nunito, sans-serif)', pointerEvents: 'none',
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
