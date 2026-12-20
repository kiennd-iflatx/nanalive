/**
 * The LIVE's weather (owner 20/12: the game's clock gave a 5-7 minute snow or rain every 10-15 minutes, clear <-> snow
 * flip-flop; a chill channel wants long calm spells). The game's own clock (shared/world-clock.ts, ZooOnline) is left
 * as it is; the live reads THIS: the same wall-clock seeding (deterministic, no state), other numbers.
 * One data block (LIVE_WEATHER) and one function (liveWeatherAt). The page is the only reader of the sky: the brain gets
 * the result in its state report (weather, cover, wet), so the page and the brain can never disagree.
 * Plain JS with no imports so node tests and sims can run it.
 */
export const LIVE_WEATHER = {
  slotMs: 6 * 3600e3,       // four slots a real day ...
  chance: 0.6,              // ... 60 % of them hold a spell: ~2.4 spells a real day
  minMs: 20 * 60e3, maxMs: 40 * 60e3, // a spell lasts 20-40 real minutes
  fadeMs: 90e3,             // in and out over 1.5 minutes
  snowMonths: [12, 1, 2],   // UTC month: rain turns to snow
  stormChance: 0.25,
  snowShare: 0.6,           // in snow months 60 % of the spells are snow, 40 % cold rain
};

function hashInt(n, salt) {
  let h = (Math.imul(n | 0, 374761393) + Math.imul(salt | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** The spell planned for a slot, or null. */
export function spellInSlot(slot, W = LIVE_WEATHER) {
  if (hashInt(slot, 1) >= W.chance) return null;
  const dur = W.minMs + hashInt(slot, 2) * (W.maxMs - W.minMs);
  const start = slot * W.slotMs + hashInt(slot, 3) * (W.slotMs - dur);
  return { start, end: start + dur };
}

/** { kind: 'clear'|'rain'|'snow', storm, intensity 0..1 } at now (ms since epoch). */
export function liveWeatherAt(now, W = LIVE_WEATHER) {
  const slot = Math.floor(now / W.slotMs), sp = spellInSlot(slot, W);
  if (!sp || now < sp.start || now >= sp.end) return { kind: 'clear', intensity: 0 };
  const month = new Date(now).getUTCMonth() + 1;
  const kind = W.snowMonths.includes(month) && hashInt(slot, 5) < W.snowShare ? 'snow' : 'rain';
  const edge = Math.min(now - sp.start, sp.end - now);
  return { kind, storm: kind === 'rain' && hashInt(slot, 4) < W.stormChance, intensity: Math.min(1, edge / W.fadeMs), start: sp.start, end: sp.end };
}
