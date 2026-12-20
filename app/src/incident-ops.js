/**
 * The brain's incident op (docs/INCIDENTS-NOP.md, brain/src/bt/live/incidents.js), pure (node tests): its fields checked
 * and the phases the page shows for each kind. ./incidents-v2.js draws them.
 *   {op:'incident', kind, phase:'start'|'step'|'end', n?, i?, step?, sec?, size?, spot?, what?}
 */
export const INCIDENT_OPS = ['incident'];
export const INCIDENT_KINDS = ['hens_escape', 'duck_parade', 'cow_kick', 'cat_roof', 'dog_butterfly', 'snowman', 'fish_catch'];
export const INCIDENT_PHASES = ['start', 'step', 'end'];
/** what the page does for each kind's phases (every phase the brain sends has a handler: app/test/incidents-v2.test.js) */
export const INCIDENT_SHOWS = {
  hens_escape: { start: 'n hens hop the pen fence and run loose round its gate', step: 'hen i (at her feet after her pick) hops back into the pen', end: 'every hen back, the pen as it was' },
  duck_parade: { start: 'the ducks and three ducklings waddle out of the pond in a line, along the bank and back', end: 'back in the water' },
  cow_kick: { start: 'the cow kicks: the pail tips, milk splashes, a puddle spreads', end: 'the puddle gone, the pail upright' },
  cat_roof: { start: 'the cat up on the house roof, meowing', step: 'ladder: a ladder against the porch roof', end: 'the cat hops down (porch roof, ground), the ladder put away' },
  dog_butterfly: { start: 'a butterfly loops over the front yard, the dog zooms after it', step: 'knock: the dog tips a flower pot', end: 'the butterfly flies off, the dog comes to her' },
  snowman: { step: 'the snowman of the yard: 1 the body, 2 the head, 3 the face, nose, scarf (kept until end)', end: 'it melts away' },
  fish_catch: { start: 'a fish of the size dangles on the line', end: 'release: back into the water with a splash; keep: shown, into the basket' },
};
export const FISH_SIZES = ['tiny', 'small', 'big'];
/** a fish's length (m) and colours by size */
export const FISH = { tiny: { len: 0.14, body: 0xc9d6de, fin: 0x8fa3b0 }, small: { len: 0.26, body: 0xa9c4d6, fin: 0x6f8ea6 }, big: { len: 0.48, body: 0x8fb3d9, fin: 0x4f74a0 } };

const int = (v, a, b) => { const x = Number(v); return Number.isFinite(x) ? Math.max(a, Math.min(b, Math.round(x))) : null; };
/** -> { ok, kind, phase, n, i, step, sec, size, spot, what } | { ok: false, why } */
export function parseIncident(raw) {
  if (!raw || raw.op !== 'incident') return { ok: false, why: 'not an incident op' };
  if (!INCIDENT_KINDS.includes(raw.kind)) return { ok: false, why: `incident kind: ${INCIDENT_KINDS.join('|')}` };
  const phase = INCIDENT_PHASES.includes(raw.phase) ? raw.phase : 'start';
  if (!INCIDENT_SHOWS[raw.kind][phase]) return { ok: false, why: `${raw.kind} has no ${phase}` };
  return {
    ok: true, kind: raw.kind, phase,
    n: int(raw.n, 1, 5) ?? 2, i: int(raw.i, 0, 5) ?? 0, step: int(raw.step, 0, 3) ?? 0, sec: int(raw.sec, 1, 30),
    size: FISH_SIZES.includes(raw.size) ? raw.size : 'tiny', spot: typeof raw.spot === 'string' ? raw.spot.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) : null,
    what: ['ladder', 'knock', 'release', 'keep'].includes(raw.what) ? raw.what : null,
  };
}

/** A polyline's length. */
export const routeLength = (pts) => pts.slice(1).reduce((s, p, k) => s + Math.hypot(p.x - pts[k].x, p.z - pts[k].z), 0);
/** The place and the heading (atan2(dx, dz)) at distance s along the polyline (clamped to its ends). */
export function routeAt(pts, s) {
  if (!pts.length) return null;
  let left = Math.max(0, s);
  for (let k = 1; k < pts.length; k += 1) {
    const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= L || k === pts.length - 1) {
      const u = L > 1e-6 ? Math.min(1, left / L) : 1;
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, heading: Math.atan2(b.x - a.x, b.z - a.z), done: s >= routeLength(pts) };
    }
    left -= L;
  }
  const p = pts[pts.length - 1];
  return { x: p.x, z: p.z, heading: 0, done: true };
}
/** A parade's line: the k-th walker's distance along the route at time t (the leader first, `gap` metres apart, at speed v). */
export const paradeS = (t, k, v, gap) => v * t - k * gap;
