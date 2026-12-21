// The show's dice (pure): from the song's feel, the hour's look, the weather and what the last shows had -> style, opening, place, palette,
// outfit, company. The same seed and the same memory give the same show; nothing of the last DATA.memory shows comes again while something
// else fits. Used by the brain (which remembers) and by the page and the offline render (which take what they are told).
import DATA from '../../data/song-show.json' with { type: 'json' };
import { rng, weighted } from './score.js';

export { DATA };
/** The hour (0..24) as a look: day | sunset | dusk | moon. */
export function lookOf(hour) { const h = hour < 7 ? hour + 24 : hour; return (DATA.looks.find((l) => h >= l.hours[0] && h < l.hours[1]) || DATA.looks.at(-1)).id; }
const fitFeel = (x, f) => { if (!x.feel) return 1; const [a, b] = x.feel; const d = f < a ? a - f : f > b ? f - b : 0; return d > 0.2 ? 0 : 1 - d * 4; };
/** The places a show can be at now: inside when it is wet, else outside, in their light. */
export function placesFor({ hour = 18, weather = 'clear' } = {}) { const look = lookOf(hour); const wet = weather === 'rain' || weather === 'snow'; return DATA.places.filter((p) => (wet ? !!p.indoor : !p.rain) && (!p.looks || p.looks.includes(look))); }
/** The one of them nearest to { x, z }. */
export function nearestPlace(at, o) { const d = (p) => Math.hypot(p.x - at.x, p.z - at.z); return placesFor(o).reduce((a, p) => (!a || d(p) < d(a) ? p : a), null); }
/**
 * o: { seed, feel, hour, weather, last: [{ style, opening, place, palette, outfit }…newest first], want: {…what is asked for}, places: ids that may be used now }
 */
export function chooseShow({ seed = 1, feel = 0.5, hour = 18, weather = 'clear', last = [], want = {}, places = null, themes = [] } = {}) {
  const r = rng(seed * 31 + 17); const look = lookOf(hour); const wet = weather === 'rain' || weather === 'snow'; const mem = last.slice(0, DATA.memory); const now = placesFor({ hour, weather });
  const pick = (list, key, ok, w = () => 1) => {
    if (want[key]) { const x = list.find((q) => q.id === want[key]); if (x) return x; }
    const age = (x) => { const i = mem.findIndex((m) => m && m[key] === x.id); return i < 0 ? 9 : i; };
    const W = (x) => fitFeel(x, feel) * (x.w ?? 1) * w(x); const fits = list.filter((x) => ok(x) && W(x) > 0);
    const fresh = fits.filter((x) => age(x) >= Math.min(DATA.memory, 9)); if (fresh.length) return weighted(r, fresh, W);
    // (more shows remembered than choices: the one seen longest ago)
    return (fits.length ? fits : list.filter(ok)).sort((a, b) => age(b) - age(a) || r() - 0.5)[0] || list[0];
  };
  const place = pick(DATA.places, 'place', (p) => (!places || places.includes(p.id)) && now.includes(p));
  const at = place.id === 'campfire' ? 'campfire' : wet ? 'rain' : look;
  const style = pick(DATA.styles, 'style', (s) => !(s.outdoor && place.indoor));
  const opening = pick(DATA.openings, 'opening', (o) => !(o.outdoor && place.indoor) && (!o.looks || o.looks.includes(at) || o.looks.includes(look)));
  const palette = pick(DATA.palettes, 'palette', () => true, (p) => (!p.looks || p.looks.includes(at) ? 1 : 0.12));
  const outfit = want.outfit !== undefined ? { id: want.outfit } : pick(DATA.outfits, 'outfit', (o) => (!o.looks || o.looks.includes(look)) && (!o.themes || o.themes.some((t) => (themes || []).includes(t))));
  const company = pick(DATA.company, 'company', () => true);
  return { seed, look: at, place: place.id, style: style.id, opening: opening.id, palette: palette.id, outfit: outfit.id, company: company.id };
}
/** What light and magic a song gets: by its mood, then (no mood that says it) by its themes; else the lively one. */
export function effectsOf(info = {}) { const E = DATA.effects; return E.find((e) => e.moods.includes(info.mood)) || E.find((e) => (e.themes || []).some((t) => (info.themes || []).includes(t))) || E[0]; }
export const byId = (list, id) => DATA[list].find((x) => x.id === id) || null;
