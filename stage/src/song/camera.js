// The show's film: a list of shots written from the score in one of the director's styles (stage/data/song-show.json), each a move between
// two framings round her, eased, never a jump inside a shot. Pure: writeShots() makes the list, poseOf() the lens at a time.
//
// A framing: { size (SIZES: how much of her fills the picture), az (deg round her: 0 = before her, + = to her left), el (deg: the lens over or under what it
//   looks at), fov, up (m the look point moves up), sx (the look point beside her, a share of the picture: room before her face), on ('body' | 'head' | 'hands' |
//   'feet' | 'guest') }. The distance comes from the size, the lens and the picture's shape: a tall picture (9:16) keeps the same WIDTH of the scene,
//   so her hands stay in it: it is framed for, not cut out of the wide one.
import { clamp, lerp, smooth, rng } from './score.js';

const D = Math.PI / 180;
// (a hat is whole in the picture, or the picture ends at her brows ('eyes'); nothing in between)
/** h: metres of the scene from the bottom to the top of the picture; w: the least width that must be in it; y: the height looked at (m over her feet). */
export const SIZES = {
  eyes: { h: 0.68, w: 0.6, y: 1.05, fov: 24 }, face: { h: 1.06, w: 0.8, y: 1.07, fov: 26 }, close: { h: 1.3, w: 1.0, y: 1.0, fov: 28 }, chest: { h: 1.56, w: 1.26, y: 0.91, fov: 30 },
  waist: { h: 1.8, w: 1.4, y: 0.85, fov: 33 }, full: { h: 2.3, w: 1.5, y: 0.73, fov: 36 }, wide: { h: 3.9, w: 2.5, y: 1.0, fov: 42 }, poem: { h: 5.8, w: 3.6, y: 1.75, fov: 44 }, hands: { h: 1.2, w: 1.0, y: 0.95, fov: 28 }, feet: { h: 0.95, w: 0.8, y: 0.3, fov: 32 },
  boots: { h: 0.74, w: 0.9, y: 0.2, fov: 32 }, floor: { h: 1.7, w: 2.2, y: 0.3, fov: 36 }, pet: { h: 0.98, w: 0.95, y: 0.44, fov: 30 }, beast: { h: 1.9, w: 2.2, y: 0.74, fov: 34 }, low: { h: 1.6, w: 1.8, y: 0.62, fov: 34 },
};
const TALL = { poem: 0.72, wide: 0.64, full: 0.82, waist: 0.8, chest: 0.74, close: 0.8, face: 0.92, eyes: 1.12 }; // (a tall picture already holds much height: the wides come nearer)
let HAT = 0; const HATTED = { face: 1, close: 1, chest: 0.8, waist: 0.5 };
/** How far her hat stands over the usual cap (m): the close framings make room for it. */
export const hatRoom = (m) => { HAT = clamp(m, 0, 0.5); };
export function framing(f, aspect) {
  const z = SIZES[f.size] || SIZES.waist; const fov = (f.fov || z.fov) * (aspect < 1 ? 1.32 : 1);
  const w = z.w * (f.k || 1); let h = Math.max(z.h * (f.k || 1), w / aspect); if (aspect < 1) h *= TALL[f.size] || 1; const hat = HAT * (HATTED[f.size] || 0); h += hat;
  return { d: h / 2 / Math.tan((fov * D) / 2), fov, h, y: z.y + hat / 2 + (f.up || 0) + (aspect < 1 && z.h > 1.1 && f.size !== 'poem' ? 0.05 : 0) };
}

/** A cut time list between t0 and t1: on = the times worth a cut (accents, phrase starts, bars), each shot between lo and hi seconds. */
export function cutTimes(t0, t1, on, lo, hi) {
  const out = [t0]; let t = t0;
  while (t1 - t > hi * 1.25) {
    const c = on.filter((x) => x.t >= t + lo && x.t <= Math.min(t + hi, t1 - lo * 0.8)).sort((a, b) => b.w - a.w)[0];
    t = c ? c.t : t + (lo + hi) / 2; if (t1 - t < lo * 0.7) break; out.push(t);
  }
  return [...out, t1];
}
function cutPoints(score, part, wow) {
  const L = [];
  for (const p of score.phrases) if (p[0] > part.t0 && p[0] < part.t1) L.push({ t: score.nearestBeat(p[0] - 0.05), w: 1 });
  for (const a of score.accents) if (a[0] > part.t0 && a[0] < part.t1) L.push({ t: a[0], w: 0.45 + 0.4 * a[1] });
  for (const b of score.downbeats) if (b > part.t0 && b < part.t1) L.push({ t: b, w: 0.35 });
  L.push({ t: score.nearestBeat(wow - 0.4), w: 2 }); return L;
}

const F = (size, az, el, o = {}) => ({ size, az, el, ...o });
/* The moves: name -> (r, side, soft) => [from, to]. side: +1 / -1 (which side of her). Each a motivated classic: in, out, round, up, down, along. */
export const MOVES = {
  push_face: (r, s) => [F('close', 20 * s, 2, { sx: 0.05 * s }), F('face', 11 * s, 1, { sx: 0.03 * s })],
  hold_face: (r, s) => [F('face', 24 * s, 3, { sx: 0.05 * s, k: 1.04 }), F('face', 15 * s, 1, { sx: 0.03 * s, k: 0.98 })],
  eyes: (r, s) => [F('eyes', 14 * s, 2), F('eyes', 6 * s, 0, { k: 0.92 })],
  profile: (r, s) => [F('close', 74 * s, 2, { sx: -0.1 * s }), F('close', 56 * s, 0, { sx: -0.07 * s })],
  dolly_in: (r, s) => [F('full', 16 * s, 2), F('chest', 8 * s, 1)],
  dolly_out: (r, s) => [F('chest', -8 * s, 1), F('full', -18 * s, 3)],
  arc: (r, s) => [F('waist', -38 * s, 3), F('waist', 32 * s, 1)],
  arc_close: (r, s) => [F('chest', 44 * s, 0), F('close', 4 * s, 2)],
  orbit: (r, s) => [F('full', -24 * s, -1), F('full', 318 * s, 6)],
  crane_up: (r, s) => [F('waist', 14 * s, -8), F('wide', 26 * s, 19)],
  crane_down: (r, s) => [F('wide', -22 * s, 22), F('waist', -10 * s, 2)],
  truck: (r, s) => [F('waist', -14 * s, 1, { sx: -0.13 * s }), F('waist', 14 * s, 1, { sx: 0.1 * s })],
  low_push: (r, s) => [F('full', 22 * s, -11, { up: 0.1 }), F('waist', 12 * s, -10, { up: 0.06 })],
  hero_low: (r, s) => [F('waist', -26 * s, -13, { up: 0.05 }), F('waist', -8 * s, -11, { up: 0.05 })],
  reveal: (r, s) => [F('chest', 10 * s, 3), F('wide', 30 * s, 9)],
  wide_slow: (r, s) => [F('wide', -30 * s, 6), F('wide', -14 * s, 4, { k: 0.9 })],
  hands: (r, s) => [F('hands', 26 * s, 6, { on: 'hands' }), F('hands', 12 * s, 3, { on: 'hands', k: 1.12 })],
  feet: (r, s) => [F('feet', 34 * s, 4, { on: 'feet' }), F('feet', 14 * s, 3, { on: 'feet' })],
  behind: (r, s) => [F('waist', 128 * s, 6, { sx: 0.08 * s }), F('chest', 30 * s, 2)],
  poem: (r, s) => [F('poem', 14 * s, -3), F('poem', 4 * s, -2, { k: 0.9 })],
  poem_side: (r, s) => [F('poem', 62 * s, 2, { k: 0.9 }), F('poem', 44 * s, 1, { k: 0.82 })],
  poem_round: (r, s) => [F('wide', 112 * s, -2, { up: 0.45, k: 1.2 }), F('wide', 26 * s, 3, { up: 0.3, k: 1.05 })],
  spy_long: (r, s) => [F('full', 36 * s, 5, { fov: 17, sx: 0.12 * s }), F('waist', 28 * s, 4, { fov: 16, sx: -0.04 * s, k: 1.15 })],
  spy_near: (r, s) => [F('chest', -48 * s, 4, { fov: 17, sx: -0.12 * s }), F('chest', -40 * s, 3, { fov: 17, sx: 0.02 * s })],
  pull_away: (r, s) => [F('chest', 6 * s, 2), F('wide', 14 * s, 12, { k: 1.1 })],
  guest: (r, s) => [F('close', 40 * s, 3, { on: 'guest', k: 1.1 }), F('close', 32 * s, 1, { on: 'guest', k: 0.98 })],
  // ---- asked for by a song's script (script.js); the styles do not pick these. On `boots`: her feet wherever they are; cat, dog, cow…: that one, from before its face
  boots: (r, s) => [F('boots', 24 * s, 5, { on: 'boots' }), F('boots', 18 * s, 4, { on: 'boots', k: 0.94 })],
  boots_front: (r, s) => [F('boots', 6 * s, 8, { on: 'boots', k: 1.15 }), F('boots', 4 * s, 7, { on: 'boots', k: 1.08 })],
  boots_up: (r, s) => [F('boots', 26 * s, 3, { on: 'boots' }), F('full', 12 * s, 0, { on: 'boots' })],
  floor: (r, s) => [F('floor', 14 * s, 34, { on: 'boots' }), F('floor', 9 * s, 38, { on: 'boots', k: 0.94 })],
  whole: (r, s) => [F('full', 14 * s, 2, { k: 1.1, fov: 47 }), F('full', 9 * s, 2, { k: 1.03, fov: 47 })],
  whole_wide: (r, s) => [F('wide', 16 * s, 7, { k: 0.78, fov: 54, up: -0.1 }), F('wide', 11 * s, 6, { k: 0.72, fov: 54, up: -0.1 })],
  whole_low: (r, s) => [F('full', 20 * s, -7, { k: 1.1, up: 0.04, fov: 46 }), F('full', 12 * s, -8, { k: 1.02, up: 0.04, fov: 46 })],
  still: (r, s) => [F('chest', 6 * s, 1), F('chest', 6 * s, 1, { k: 0.985 })],
  still_face: (r, s) => [F('close', 5 * s, 1), F('close', 5 * s, 1, { k: 0.985 })],
  creep_in: (r, s) => [F('waist', 10 * s, 1), F('close', 4 * s, 1)],
  sit_in: (r, s) => [F('low', 12 * s, 4), F('low', 6 * s, 3, { k: 0.84, up: 0.06 })],
  cat: (r, s) => [F('pet', 16 * s, 3, { on: 'cat', k: 1.08 }), F('pet', 9 * s, 2, { on: 'cat', k: 0.92 })],
  dog: (r, s) => [F('pet', 16 * s, 3, { on: 'dog', k: 1.1 }), F('pet', 9 * s, 2, { on: 'dog', k: 0.94 })],
  cow: (r, s) => [F('beast', 34 * s, 3, { on: 'cow', k: 1.05 }), F('beast', 30 * s, 2, { on: 'cow', k: 0.95 })],
  sheep: (r, s) => [F('beast', 20 * s, 4, { on: 'sheep', k: 1.2, up: 0.12 }), F('beast', 16 * s, 3, { on: 'sheep', k: 1.12, up: 0.12 })],
  pig: (r, s) => [F('beast', 30 * s, 5, { on: 'pig', k: 0.84, up: -0.12 }), F('beast', 26 * s, 4, { on: 'pig', k: 0.76, up: -0.12 })],
  duck: (r, s) => [F('pet', 30 * s, 6, { on: 'duck', k: 0.9 }), F('pet', 26 * s, 5, { on: 'duck', k: 0.8 })],
};
/** Whom a framing is of when it is not her: found by name in at.who. */
export const WHO = ['cat', 'dog', 'cow', 'sheep', 'pig', 'duck', 'chicken'];
/** The script's shots laid into a film: what they cover is cut out of it; a piece too short to stand goes to its neighbour. */
export function cutIn(shots, own, seed = 1) {
  if (!own.length) return shots; const r = rng(seed * 29 + 3); let side = r() < 0.5 ? 1 : -1; const S = own.map((o) => { const s = o.side || side; side = -s; const [a, b] = MOVES[o.move](r, s); const k = (f) => ({ ...f, k: (f.k || 1) * o.k }); return { t0: o.t0, t1: o.t1, move: o.move, side: s, a: k(a), b: k(b), ease: 'inout', why: 'script' }; });
  const out = []; for (const s of shots) { if (s.move === 'guest' && S.some((o) => o.t0 < s.t1 && o.t1 > s.t0)) continue; let from = s.t0; for (const o of S) { if (o.t1 <= from || o.t0 >= s.t1) continue; if (o.t0 > from) out.push({ ...s, t0: from, t1: o.t0 }); from = Math.max(from, o.t1); } if (from < s.t1) out.push({ ...s, t0: from }); }
  const all = [...out, ...S].sort((a, b) => a.t0 - b.t0);
  for (let i = 0; i < all.length;) { const s = all[i]; if (s.why === 'script' || s.t1 - s.t0 >= 1.3) { i += 1; continue; } const p = all[i - 1]; const n = all[i + 1]; if (p) p.t1 = s.t1; else if (n) n.t0 = s.t0; else break; all.splice(i, 1); }
  for (let i = 1; i < all.length; i += 1) all[i - 1].t1 = all[i].t0; return all; // (no hole)
}

/**
 * The shots of a part. style: a style of song-show.json { id, take, lo, hi, tender: [moves], bright: [moves], wow, last }; opening: { cam: [from, to], sec }.
 * -> [{ t0, t1, move, side, a, b, ease, why }] (one-take: `way`: framings along the whole part, one lens that never cuts)
 */
export function writeShots({ score, part, style, opening, acting, feel, seed = 1, guest = true, script = null, set = null }) {
  if (set && set.slow) style = { ...style, lo: style.lo * set.slow, hi: style.hi * set.slow, bright: style.tender, wow: 'arc_close', last: 'pull_away' }; // (a sad song: long shots, near her, no ride round her)
  const cut = (l) => (script ? cutIn(l, script.shots, seed) : l);
  const r = rng(seed * 23 + 9); const { t0, t1 } = part; const wow = acting.wow; const on = cutPoints(score, part, wow);
  const shots = []; let side = r() < 0.5 ? 1 : -1; const recent = [];
  const op = opening && opening.cam ? { t0, t1: t0 + (opening.sec || 2.2), move: `open:${opening.id}`, side: opening.flip ? -1 : 1, a: { ...opening.cam[0] }, b: { ...opening.cam[1] }, ease: opening.ease || 'out', why: 'opening' } : null;
  const start = op ? score.nearestBeat(op.t1) : t0; if (op) { op.t1 = start; if (opening.flip) for (const f of [op.a, op.b]) { f.az = -f.az; if (f.sx) f.sx = -f.sx; } shots.push(op); }
  const pick = (list) => { const l = list.filter((m) => !recent.includes(m)); const m = r.pick(l.length ? l : list); recent.unshift(m); if (recent.length > 2) recent.pop(); return m; };
  const make = (name, a0, a1, why) => { const [a, b] = MOVES[name](r, side); side = -side; return { t0: a0, t1: a1, move: name, side: -side, a, b, ease: name === 'orbit' ? 'round' : 'inout', why }; };
  if (style.take) { // one unbroken take: the framings are places on its way, reached on phrase borders; the last is the first one again
    const times = cutTimes(start, t1, on, style.lo, style.hi); const way = []; let az = 0;
    if (op) { shots.pop(); way.push({ t: t0, f: op.a }, { t: start, f: op.b }); az = op.b.az; }
    times.forEach((t, i) => {
      if (i === 0) { if (!op) way.push({ t, f: F('chest', 12 * side, 2) }); return; }
      const mid = (t + times[i - 1]) / 2; const f = clamp(feel + (score.energy(mid) - part.energy) * 0.7); const inWow = wow > times[i - 1] - 0.5 && wow < t; const last = i === times.length - 1;
      const step = (inWow ? 150 : r.in(28, 62)) * side; let to = az + step; if (!inWow && Math.abs(((to + 540) % 360) - 180) > 62) { side = -side; to = az - step; } // (she is seen from before her, but for the one big turn)
      if (Math.abs(((to + 540) % 360) - 180) > 80) to = Math.round(to / 360) * 360 + 20 * side; az = to;
      const size = last ? 'close' : inWow ? 'full' : r.pick(f > 0.62 ? ['full', 'waist', 'wide', 'chest'] : ['close', 'chest', 'face', 'waist']); way.push({ t, f: F(size, last ? Math.round(az / 360) * 360 + (op ? op.a.az : 8) * 0.4 : az, r.in(-6, size === 'wide' ? 14 : 5)), why: inWow ? 'wow' : 'way' });
    });
    return cut([{ t0, t1, move: 'one_take', a: way[0].f, b: way.at(-1).f, way, ease: 'way', why: 'take', pan: null, pans: guest ? panTimes(score, part, wow) : [] }]);
  }
  const times = cutTimes(start, t1, on, style.lo, style.hi);
  // (the wow is one long move: no cut inside its first 5 s)
  { let i = 0; while (i < times.length - 2 && times[i + 1] <= wow + 0.3) i += 1; while (i < times.length - 3 && times[i + 1] < times[i] + 5) times.splice(i + 1, 1); }
  for (let i = 0; i < times.length - 1; i += 1) {
    const a0 = times[i]; const a1 = times[i + 1]; const mid = (a0 + a1) / 2; const f = clamp(feel + (score.energy(mid) - part.energy) * 0.8); const held = score.longAt(mid);
    const inWow = wow >= a0 - 0.6 && wow < a1 - 0.3; const last = i === times.length - 2;
    const name = last ? style.last || 'pull_away' : inWow ? style.wow || 'orbit' : held && f < 0.6 && style.held ? pick(style.held) : pick(f > 0.62 ? style.bright : style.tender);
    shots.push(make(name, a0, a1, last ? 'last' : inWow ? 'wow' : held ? 'long' : 'phrase'));
  }
  // one short look at the one she sings for: where the voice rests, in the second half, never on the wow
  if (guest) {
    const c = shots.filter((s) => s.why !== 'opening' && s.why !== 'wow' && s.why !== 'last' && s.t0 > t0 + (t1 - t0) * 0.35 && s.t1 - s.t0 > 3.4).map((s) => ({ s, w: (score.phraseAt(s.t0 + 0.8) < 0 ? 1 : 0) + r() * 0.5 })).sort((x, y) => y.w - x.w)[0];
    if (c) { const s = c.s; const g = make('guest', s.t0, score.nearestBeat(s.t0 + 2.1), 'guest'); shots.splice(shots.indexOf(s), 0, g); s.t0 = g.t1; }
  }
  return cut(shots);
}

// one take: no cut to the one she sings for: the lens leaves her for them where the voice rests, and comes back
function panTimes(score, part, wow) {
  const L = score.phrases.map((p, i) => ({ a: p[1], b: (score.phrases[i + 1] || [part.t1])[0] })).filter((g) => g.a > part.t0 + (part.t1 - part.t0) * 0.35 && g.b < part.t1 - 5 && Math.abs(g.a - wow) > 4.5);
  return L.sort((x, y) => (y.b - y.a) - (x.b - x.a)).slice(0, 7).map((g) => ({ t0: g.a - 0.4, t1: g.a + 2.7 }));
}
const mixF = (a, b, u, aspect, o) => {
  const A = framing(a, aspect); const B = framing(b, aspect);
  o.d = Math.exp(lerp(Math.log(A.d), Math.log(B.d), u)); o.fov = lerp(A.fov, B.fov, u); o.y = lerp(A.y, B.y, u); o.az = lerp(a.az, b.az, u); o.el = lerp(a.el, b.el, u); o.h = lerp(A.h, B.h, u);
  o.sx = lerp(a.sx || 0, b.sx || 0, u) * (aspect < 1 ? 0.25 : 1); return o;
};
const ease = { inout: (u) => u * u * u * (u * (u * 6 - 15) + 10) * 0.55 + u * 0.45, round: (u) => u * u * u * (u * (u * 6 - 15) + 10) * 0.85 + u * 0.15, out: (u) => 1 - (1 - u) ** 2.2, linear: (u) => u };
// (0.45 of an even glide: a move is already on its way at the cut and still on it at the next: no dead start, no dead stop)
const _o = {}; const _p = {};
/** The framing numbers of a shot at t: { d, fov, y, az, el, sx, h, on }. */
export function shotAt(s, t, aspect, o = _o) {
  if (s.way) {
    const W = s.way; let i = 0; while (i < W.length - 2 && t >= W[i + 1].t) i += 1; const u = clamp((t - W[i].t) / (W[i + 1].t - W[i].t || 1));
    // (a smooth line through the places: Catmull-Rom on every number)
    const fr = (k) => mixF(W[k].f, W[k].f, 0, aspect, {}); const P = [Math.max(0, i - 1), i, i + 1, Math.min(W.length - 1, i + 2)].map(fr); const T = [Math.max(0, i - 1), i, i + 1, Math.min(W.length - 1, i + 2)].map((k) => W[k].t); const H = T[2] - T[1] || 1;
    for (const k of ['d', 'fov', 'y', 'az', 'el', 'sx', 'h']) { const m1 = T[2] > T[0] ? (P[2][k] - P[0][k]) / (T[2] - T[0]) : 0; const m2 = T[3] > T[1] ? (P[3][k] - P[1][k]) / (T[3] - T[1]) : 0; const u2 = u * u; const u3 = u2 * u; o[k] = (2 * u3 - 3 * u2 + 1) * P[1][k] + (u3 - 2 * u2 + u) * H * m1 * 0.85 + (3 * u2 - 2 * u3) * P[2][k] + (u3 - u2) * H * m2 * 0.85; }
    o.d = Math.max(1.05, o.d); o.on = W[i + 1].f.on || 'body'; o.pan = s.pan ? smooth((t - s.pan.t0) / 0.9) * (1 - smooth((t - s.pan.t1 + 0.9) / 0.9)) : 0; return o;
  }
  const u = (ease[s.ease] || ease.inout)(clamp((t - s.t0) / (s.t1 - s.t0 || 1))); mixF(s.a, s.b, u, aspect, o); o.pan = 0; o.on = s.a.on || (s.a.size === 'face' || s.a.size === 'eyes' ? 'head' : 'body'); return o;
}
/**
 * The lens: at = what is looked at now { x, y (her ground), z, front (her place's front, rad), head?: {x,y,z}, hands?, feet?, guest?: {x, y, z, front} }.
 * -> { pos, target, fov } into out. A tiny slow float (a hand on the camera), a function of t.
 */
export function lensOf(f, at, t, aspect, out, ground = null) {
  const g = f.on === 'guest' && at.guest ? at.guest : f.on === 'boots' && at.boots ? { ...at, ...at.boots } : (at.who && at.who[f.on]) || at; const front = g.front ?? at.front; const a = front + f.az * D; const el = f.el * D;
  let fx = g.x; let fy = g.y + f.y; let fz = g.z;
  if (f.on === 'head' && at.head) { fx = at.head.x; fy = at.head.y + (f.y - 1.055); fz = at.head.z; } else if (f.on === 'hands' && at.hands) { fx = lerp(at.hands.x, at.x, 0.35); fy = at.hands.y + 0.2; fz = lerp(at.hands.z, at.z, 0.35); } else if (f.on === 'body' && at.head) { fx = lerp(at.x, at.head.x, 0.5); fz = lerp(at.z, at.head.z, 0.5); fy += (at.head.y - at.y - 1.055) * 0.5; }
  const c = Math.cos(el) * f.d; const px = fx + Math.sin(a) * c; const pz = fz + Math.cos(a) * c; let py = fy + Math.sin(el) * f.d;
  // the look point beside her: the picture shifted by sx of its width (her face has room before it)
  const W = f.h * aspect * f.sx; const rx = Math.cos(a); const rz = -Math.sin(a);
  const k = 0.006 * f.d; const n1 = Math.sin(t * 0.9) + 0.5 * Math.sin(t * 1.7 + 1); const n2 = Math.sin(t * 0.7 + 2) + 0.5 * Math.sin(t * 1.9);
  const gy = ground ? ground(px, pz) : at.y; if (py < gy + 0.16) py = gy + 0.16;
  out.pos.x = px + rx * k * n1; out.pos.y = py + k * 0.7 * n2; out.pos.z = pz + rz * k * n1;
  out.target.x = fx + rx * (W + k * 0.5 * n2); out.target.y = fy + k * 0.3 * n1; out.target.z = fz + rz * (W + k * 0.5 * n2); out.fov = f.fov;
  if (f.pan > 0 && at.guest) { const q = at.guest; const w = f.pan; out.target.x = lerp(out.target.x, q.x, w); out.target.y = lerp(out.target.y, q.y + 0.86, w); out.target.z = lerp(out.target.z, q.z, w); const d = Math.hypot(q.x - out.pos.x, q.z - out.pos.z); const want = (2 * Math.atan(Math.max(1.5, 1.3 / aspect) / 2 / Math.max(0.8, d))) / D; out.fov = lerp(f.fov, clamp(want, 20, 60), w); }
  return out;
}

/**
 * Each shot checked against the place before the show side: the side of her that is open (+1 / -1: a shot that fails goes there first). (the lens never in a thing, her always seen, no guest at the lens): `bad(pos, look, d)` says why a lens
 * is no good. A shot that fails is turned a little, then nearer, then its other side; at last a plain one before her. -> the shots that stay (a look at the guest that has no room is left out: the one before goes on).
 */
export function clearShots(shots, at, aspect, bad, { ground = null, log = null, side = 0 } = {}) {
  const P = { pos: {}, target: {}, fov: 40 };
  const fails = (s, N = 7) => { let n = 0; for (let i = 0; i <= N; i += 1) { const t = lerp(s.t0, s.t1, i / N); const f = shotAt(s, t, aspect, {}); f.own = s.why === 'script'; lensOf(f, at, t, aspect, P, ground); if (bad(P.pos, P.target, f)) n += 1; } return n; };
  const turn = (s, da, k, el = 0) => { const g = (f) => ({ ...f, az: f.az + da, k: (f.k || 1) * k, el: f.el + el }); return s.way ? { ...s, way: s.way.map((w) => ({ ...w, f: g(w.f) })) } : { ...s, a: g(s.a), b: g(s.b) }; };
  const flip = (s) => ({ ...s, side: -(s.side || 1), a: { ...s.a, az: -s.a.az, sx: -(s.a.sx || 0) }, b: { ...s.b, az: -s.b.az, sx: -(s.b.sx || 0) } });
  const far = (s) => s.a.on === 'guest' || WHO.includes(s.a.on);
  return shots.map((s0) => {
    let s = s0; if (!fails(s)) return s; if (!s.way && !far(s)) { const q = flip(s); if (!fails(q)) return q; if (side && Math.sign(s.a.az + s.b.az) === -side) s = q; }
    if (s.way) { // (one lens from the first picture to the last: the whole way is walked, and where it is not clear the places round it come nearer, higher, or turn back)
      const n = 60; const look = (q, i) => { const t = lerp(q.t0, q.t1, i / n); const f = shotAt(q, t, aspect, {}); lensOf(f, at, t, aspect, P, ground); return f.pan > 0.02 && f.pan < 0.98 ? null : bad(P.pos, P.target, f.pan > 0.5 && at.guest ? { ...f, on: 'guest' } : f); }; const count = (q) => { let c = 0; for (let i = 0; i <= n; i += 1) if (look(q, i)) c += 1; return c; };
      let q = { ...s, way: s.way.map((w) => ({ ...w, f: { ...w.f } })) }; let left = count(q);
      for (let round = 0; round < 14 && left; round += 1) {
        let i = 0; while (i <= n && !look(q, i)) i += 1; const hit = new Set(); for (; i <= n; i += 1) if (look(q, i)) { const t = lerp(q.t0, q.t1, i / n); let k = q.way.length - 2; while (k > 0 && q.way[k].t > t) k -= 1; hit.add(k); hit.add(k + 1); }
        let best = null; const F0 = q.way.map((w) => w.f); const front = (az) => Math.round(az / 360) * 360;
        for (const g of [(f) => ({ ...f, k: (f.k || 1) * 0.88 }), (f) => ({ ...f, el: Math.min(26, f.el + 8) }), (f) => ({ ...f, az: front(f.az) + (f.az - front(f.az)) * 0.7 }), (f) => ({ ...f, az: front(f.az) + (f.az - front(f.az)) * 0.7, k: (f.k || 1) * 0.92, el: Math.min(26, f.el + 5) }), (f) => ({ ...f, k: (f.k || 1) * 0.8, el: Math.min(24, f.el + 4) })]) { const c = { ...q, way: q.way.map((w, j) => (hit.has(j) ? { ...w, f: g(F0[j]) } : w)) }; const m = count(c); if (!best || m < best.m) best = { q: c, m }; }
        q = best.q; left = best.m;
      }
      // (the look at the one she sings for: at the first pause where the lens stands well for it: not at their feet, not over their head)
      const panOk = (pan) => { const c = { ...q, pan }; for (let u = 0.3; u <= 0.71; u += 0.1) { const t = lerp(pan.t0, pan.t1, u); const f = shotAt(c, t, aspect, {}); lensOf(f, at, t, aspect, P, ground); if (bad(P.pos, P.target, { ...f, on: 'guest' })) return false; } return true; };
      q.pan = at.guest ? (s.pans || []).find(panOk) || null : null;
      if (log) log(`take: ${left} of ${n + 1} still tight`); return q;
    }
    let best = null;
    if (s.move === 'orbit') { // (the big move keeps being one: as far round as the place lets it, over the heads if it must)
      // (all the way round and back to her face when there is the time for it (her back is only passed); else an arc before her)
      for (const sweep of s.t1 - s.t0 > 4.6 ? [342, 130, 105, 85] : [130, 105, 85]) for (const dir of [s.side || 1, -(s.side || 1)]) for (const [el, k] of [[2, 1], [13, 1], [21, 1], [13, 0.82], [24, 1.15]]) {
        if (best) break; const from = sweep > 300 ? -24 : -sweep / 2; const q = { ...s, a: { ...s.a, az: from * dir, el: el - 3, k }, b: { ...s.b, az: (from + sweep) * dir, el, k } }; if (!fails(q, 14)) best = q;
      }
      if (best) { if (log) log(`orbit ${Math.round(best.b.az - best.a.az)}°, el ${best.b.el}`); return best; }
    }
    if (far(s)) {
      for (const az of [40, -40, 58, -58, 76, -76, 95, -95]) for (const k of [1, 0.85]) { if (best) break; const q = { ...s, a: { ...s.a, az, k: k * 1.08 }, b: { ...s.b, az: az * 0.9, k: k * 0.97 } }; if (!fails(q)) best = q; }
      if (log) log(`${s.a.on}: ${best ? `from ${Math.round(best.a.az)}°` : 'no place, no shot'}`); return best;
    }
    for (const [da, k, el] of [[14, 1, 0], [-14, 1, 0], [0, 0.85, 3], [26, 1, 2], [-26, 1, 2], [0, 0.72, 5], [40, 0.9, 3], [-40, 0.9, 3], [0, 1, 12], [16, 1, 10], [-16, 1, 10], [0, 0.6, 6]]) { const q = turn(s, da, k, el); const n = fails(q); if (!n) { best = q; break; } }
    if (log) log(`${s.move}: ${best ? 'moved' : 'plain'}`);
    return best || { ...s, move: `${s.move}→plain`, a: F('chest', 10 * (s.side || 1), 4, s.a.on === 'guest' ? { on: 'guest' } : {}), b: F('close', 5 * (s.side || 1), 2, s.a.on === 'guest' ? { on: 'guest' } : {}) };
  }).filter(Boolean);
}
