/**
 * The info strip (top left of the picture, cozy and small, the game's card look): the game clock's time with the day phase
 * and the weather (the game's pixel icons), what Nana is doing now (the brain's job title), the song now playing; and a
 * hint pill (bottom left) telling viewers to chat. Feature flag: ?info=0 turns it off.
 *   const info = createInfoStrip({ root, icon })       icon(key) -> a DOM node (the game's pixelIcon) or null
 *   info.update({ hour, phase, weather, night, doing, music })   (every second is enough: DOM is written only when a text changes)
 *   info.show() / info.hide()       infoLines(data) -> the strings (pure, tested)
 */
import { CARD, div, useUnit, clip, T, setPair, tx, showSecond } from './ui-kit.js';

// (i18n) the fixed words are in ui-text.json, both languages; the job title (vi + en) comes from the brain's activity card
export const PHASE_NAME = Object.fromEntries(Object.entries(T.phase).map(([k, v]) => [k, v.vi]));
export const PHASE_EN = Object.fromEntries(Object.entries(T.phase).map(([k, v]) => [k, v.en]));
export const PHASE_ICON = { morning: 'dawn', afternoon: 'sun', evening: 'dusk', night: 'moon' };
export const WEATHER_NAME = Object.fromEntries(Object.entries(T.weather).map(([k, v]) => [k, v.vi]));
export const WEATHER_EN = Object.fromEntries(Object.entries(T.weather).map(([k, v]) => [k, v.en]));
export const HINT = `${T.hint.vi} · ${T.hint.en.toLowerCase()}`;

/** The hint card's examples (pure): only what works. `visitors` = the brain has visitors on (the touch commands do something). */
export const HINT_TITLE = { en: 'Chat with Nana 💬', vi: 'Chat với Nana' };
export const HINT_PERIOD_MS = 9000;
export function hintLines({ visitors = false } = {}) {
  const hi = { en: 'Say hi or ask her anything', vi: 'Chào Nana, hỏi gì cũng được' };
  const sing = { en: 'Try “sing a song”', vi: 'Thử “hát đi”' };
  const flag = { en: 'Type !flag vn to show your flag', vi: 'Gõ !flag vn để hiện cờ' };
  const vote = { en: 'Poll running? Type A or B', vi: 'Có bình chọn? Gõ A hoặc B' };
  const touch = { en: 'Type !hug or !dance to join her', vi: 'Gõ !hug hoặc !dance để vào chơi' };
  return visitors ? [hi, sing, touch, flag] : [hi, sing, flag, vote];
}
/** Which example shows at a time (pure). */
export const hintIndex = (nowMs, n, period = HINT_PERIOD_MS) => (n > 0 ? Math.floor(Math.max(0, nowMs) / period) % n : 0);

const pad = (n) => String(n).padStart(2, '0');
/** The hour (0..24 fractional) as "HH:MM". */
export const clockText = (h) => { const m = Math.floor((((Number(h) || 0) % 24) + 24) % 24 * 60); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

/** A text cut to at most n characters at a word's end (never mid-word: owner 20/12 "Tending the beds: weeding, picking off bu…"). */
export function clipWords(t, n) {
  const s = String(t ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1); const at = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf(','), cut.lastIndexOf(':'));
  return `${(at > n * 0.5 ? cut.slice(0, at) : cut).replace(/[\s,:;·-]+$/, '')}…`;
}
/** The lines and icon keys of the strip, from plain data (pure). */
export function infoLines({ hour = 0, phase = 'morning', weather = 'clear', night = false, doing = '', doingEn = '', music = '' } = {}) {
  const wKey = weather === 'rain' ? 'rain' : weather === 'snow' ? 'snow' : night ? 'star' : 'sun';
  return {
    time: clockText(hour), phase: T.phase[phase] ? tx(T.phase[phase]).vi : '', phaseIcon: PHASE_ICON[phase] || 'sun',
    weather: tx(T.weather[weather] || T.weather.clear).vi, weatherIcon: wKey,
    phaseEn: PHASE_EN[phase] || '', weatherEn: WEATHER_EN[weather] || WEATHER_EN.clear,
    doing: clipWords(doing, 48), doingEn: clipWords(doingEn, 84) || (doing ? T.home.en : ''), // (owner 21/12: the title in Vietnamese is never the big line)
    music: clip(music, 44), // (the job lines wrap to two lines in the strip)
  };
}

export function createInfoStrip({ root, icon = () => null } = {}) {
  if (!root) return { update() {}, show() {}, hide() {}, el: null };
  const doc = root.ownerDocument;
  useUnit(root);
  const el = div(doc, 'ui-info', { ...CARD, position: 'absolute', left: '1.2%', top: '1.8%', zIndex: '5', padding: 'calc(var(--u) * 0.5) calc(var(--u) * 0.8)', maxWidth: '24%', transition: 'opacity .6s ease' }, root);
  const rows = {}; const last = {};
  const row = (name, style = {}) => { const r = div(doc, `ui-info-${name}`, { display: 'flex', alignItems: 'center', gap: 'calc(var(--u) * 0.45)', whiteSpace: 'nowrap', overflow: 'hidden', ...style }, el); rows[name] = r; return r; };
  const ico = (key) => { const i = icon(key); if (i) { i.style.width = 'calc(var(--u) * 1.5)'; i.style.height = 'calc(var(--u) * 1.5)'; i.style.flex = 'none'; } return i; };
  const set = (name, key, build) => { if (last[name] === key) return; last[name] = key; rows[name].textContent = ''; build(rows[name]); };
  row('clock'); row('clockEn', { fontSize: '80%', fontWeight: '700', opacity: '0.82', paddingLeft: 'calc(var(--u) * 0.2)' }); row('doing', { color: '#6b3a17' }); row('music', { color: '#7a5636', fontWeight: '700' });
  const hint = div(doc, 'ui-info-hint', { ...CARD, position: 'absolute', left: '1.2%', bottom: '2.2%', zIndex: '5', padding: 'calc(var(--u) * 0.3) calc(var(--u) * 0.8)', fontSize: 'calc(var(--u) * 0.95)', background: 'rgba(255,248,231,.88)', transition: 'opacity .6s ease' }, root);
  hint.style.maxWidth = '17%'; hint.style.opacity = '0.8';
  const hTitle = div(doc, 'ui-info-hint-title', { fontWeight: '800' }, hint); setPair(hTitle, HINT_TITLE.vi, HINT_TITLE.en, { enSize: '80%' });
  const hBody = div(doc, 'ui-info-hint-body', { marginTop: 'calc(var(--u) * 0.25)', fontSize: '85%', transition: 'opacity .7s ease', opacity: '1' }, hint);
  let visitorsOn = false, hintAt = -1, hintTimer = null;
  const hintShow = (i, now) => {
    const items = hintLines({ visitors: visitorsOn }); const it = items[i % items.length];
    if (hintAt < 0) { hintAt = i; setPair(hBody, it.vi, it.en, { enSize: '85%' }); return; }
    hintAt = i; hBody.style.opacity = '0';
    clearTimeout(hintTimer); hintTimer = setTimeout(() => { setPair(hBody, it.vi, it.en, { enSize: '85%' }); hBody.style.opacity = '1'; }, 700);
  };
  hintShow(0, 0);
  const text = (t) => { const s = doc.createElement('span'); s.textContent = t; s.style.overflow = 'hidden'; s.style.textOverflow = 'ellipsis'; return s; };
  return {
    el, hint,
    /** The brain has visitors on (any visitor command seen): the touch commands may be shown. */
    setVisitors(on) { on = !!on; if (on !== visitorsOn) { visitorsOn = on; hintAt = -2; } },
    update(data) {
      { const n = hintLines({ visitors: visitorsOn }).length; const i = hintIndex(Date.now(), n); if (i !== hintAt) hintShow(i, 0); }
      const L = infoLines(data);
      set('clock', `${L.time}|${L.phase}|${L.phaseIcon}|${L.weather}|${L.weatherIcon}`, (r) => {
        const a = ico(L.phaseIcon); if (a) r.append(a);
        const t = text(L.time); t.style.fontSize = '125%'; t.style.fontVariantNumeric = 'tabular-nums'; r.append(t, text(`· ${L.phaseEn}`)); // (the big line is English, the small row under it the audience's language)
        const b = ico(L.weatherIcon); if (b) r.append(b);
        r.append(text(L.weatherEn));
      });
      set('clockEn', `${showSecond()}|${L.phase}|${L.weather}|${L.phaseEn}`, (r) => { if (showSecond() && L.phaseEn && L.phase !== L.phaseEn) r.append(text(`${L.phase} · ${L.weather}`)); });
      rows.doing.style.display = L.doing ? 'flex' : 'none';
      set('doing', `${showSecond()}|${L.doing}|${L.doingEn}`, (r) => { // (i18n) the job title in plain words, the English one smaller under it
        if (!L.doing) return;
        r.style.flexDirection = 'column'; r.style.alignItems = 'flex-start'; r.style.gap = '0'; r.style.whiteSpace = 'normal';
        // (a long job title wraps onto a second line at a word, never cut mid-word; two lines at most)
        const wrap = (sp) => { Object.assign(sp.style, { whiteSpace: 'normal', overflowWrap: 'normal', wordBreak: 'normal', textOverflow: 'clip', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: '2', lineHeight: '1.2', maxWidth: '100%' }); return sp; };
        r.append(wrap(text(`🌿 ${L.doingEn}`)));
        if (showSecond() && L.doingEn && L.doingEn !== L.doing) { const e = wrap(text(L.doing)); e.style.fontSize = '80%'; e.style.fontWeight = '700'; e.style.opacity = '0.82'; r.append(e); }
      });
      rows.music.style.display = L.music ? 'flex' : 'none';
      set('music', L.music, (r) => { if (L.music) { const i = ico('music'); if (i) r.append(i); r.append(text(L.music)); } });
    },
    show() { el.style.opacity = '1'; hint.style.opacity = '1'; },
    hide() { el.style.opacity = '0'; hint.style.opacity = '0'; },
  };
}
