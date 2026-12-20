/**
 * The info strip (top left of the picture, cozy and small, the game's card look): the game clock's time with the day phase
 * and the weather (the game's pixel icons), what Nana is doing now (the brain's job title), the song now playing; and a
 * hint pill (bottom left) telling viewers to chat. Feature flag: ?info=0 turns it off.
 *   const info = createInfoStrip({ root, icon })       icon(key) -> a DOM node (the game's pixelIcon) or null
 *   info.update({ hour, phase, weather, night, doing, music })   (every second is enough: DOM is written only when a text changes)
 *   info.show() / info.hide()       infoLines(data) -> the strings (pure, tested)
 */
import { CARD, div, useUnit, clip } from './ui-kit.js';

export const PHASE_NAME = { morning: 'Sáng', afternoon: 'Chiều', evening: 'Hoàng hôn', night: 'Đêm' };
export const PHASE_ICON = { morning: 'dawn', afternoon: 'sun', evening: 'dusk', night: 'moon' };
export const WEATHER_NAME = { clear: 'Trời quang', rain: 'Mưa', snow: 'Tuyết' };
export const HINT = 'Chat để nói chuyện với Nana · chat to talk to Nana';

const pad = (n) => String(n).padStart(2, '0');
/** The hour (0..24 fractional) as "HH:MM". */
export const clockText = (h) => { const m = Math.floor((((Number(h) || 0) % 24) + 24) % 24 * 60); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

/** The lines and icon keys of the strip, from plain data (pure). */
export function infoLines({ hour = 0, phase = 'morning', weather = 'clear', night = false, doing = '', music = '' } = {}) {
  const wKey = weather === 'rain' ? 'rain' : weather === 'snow' ? 'snow' : night ? 'star' : 'sun';
  return {
    time: clockText(hour), phase: PHASE_NAME[phase] || '', phaseIcon: PHASE_ICON[phase] || 'sun',
    weather: WEATHER_NAME[weather] || WEATHER_NAME.clear, weatherIcon: wKey,
    doing: clip(doing, 48), music: clip(music, 44),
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
  row('clock'); row('doing', { color: '#6b3a17' }); row('music', { color: '#7a5636', fontWeight: '700' });
  const hint = div(doc, 'ui-info-hint', { ...CARD, position: 'absolute', left: '1.2%', bottom: '2.2%', zIndex: '5', padding: 'calc(var(--u) * 0.3) calc(var(--u) * 0.8)', fontSize: 'calc(var(--u) * 0.95)', background: 'rgba(255,248,231,.88)', transition: 'opacity .6s ease' }, root);
  hint.textContent = `💬 ${HINT}`;
  const text = (t) => { const s = doc.createElement('span'); s.textContent = t; s.style.overflow = 'hidden'; s.style.textOverflow = 'ellipsis'; return s; };
  return {
    el, hint,
    update(data) {
      const L = infoLines(data);
      set('clock', `${L.time}|${L.phase}|${L.phaseIcon}|${L.weather}|${L.weatherIcon}`, (r) => {
        const a = ico(L.phaseIcon); if (a) r.append(a);
        const t = text(L.time); t.style.fontSize = '125%'; t.style.fontVariantNumeric = 'tabular-nums'; r.append(t, text(`· ${L.phase}`));
        const b = ico(L.weatherIcon); if (b) r.append(b);
        r.append(text(L.weather));
      });
      rows.doing.style.display = L.doing ? 'flex' : 'none';
      set('doing', L.doing, (r) => { if (L.doing) r.append(text(`🌿 ${L.doing}`)); });
      rows.music.style.display = L.music ? 'flex' : 'none';
      set('music', L.music, (r) => { if (L.music) { const i = ico('music'); if (i) r.append(i); r.append(text(L.music)); } });
    },
    show() { el.style.opacity = '1'; hint.style.opacity = '1'; },
    hide() { el.style.opacity = '0'; hint.style.opacity = '0'; },
  };
}
