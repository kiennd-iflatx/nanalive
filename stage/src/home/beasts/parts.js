// Helpers for a beast's shapes as data (the format itself: ../pets/geo.js): a mirrored pair, pixel drawings, spikes, a
// bar between two points, a dappled skin. Everything in the rest space (metres, y up, facing +z, its left = +x).
import * as THREE from 'three';

const flip = (n) => n.replace(/L(\d?)$/, 'R$1');
/** A shape and its mirror image on the other side (bones …L -> …R). */
export const both = (s) => [s, { ...s,
  on: typeof s.on === 'string' ? flip(s.on) : { ...s.on, stops: s.on.stops.map(([k, b]) => [s.on.axis === 'x' ? -k : k, flip(b)]) },
  at: [-s.at[0], s.at[1], s.at[2]], ...(s.rot ? { rot: [s.rot[0], -s.rot[1], -s.rot[2]] } : {}),
  ...(s.poly ? { poly: s.poly.map(([x, y]) => [-x, y]).reverse() } : {}) }];
export const pair = (list) => list.flat().flatMap(both);
/** The shapes moved by a point (a head drawn about its own middle). */
export const moved = (P) => (s) => ({ ...s, at: [s.at[0] + P[0], s.at[1] + P[1], s.at[2] + P[2]] });

/** A pixel drawing: rows of letters (palette keys, '.' = nothing) -> flat blocks, the runs that are alike in one. at: its middle, its back in z. */
export function pix({ on, rows, px, at, depth, z = 0 }) {
  const out = []; const H = rows.length; const W = rows[0].length; const used = rows.map((r) => [...r].map((c) => c === '.'));
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
    if (used[j][i]) continue; const c = rows[j][i]; let w = 1; while (i + w < W && !used[j][i + w] && rows[j][i + w] === c) w += 1;
    let h = 1; const row = (r) => { for (let k = 0; k < w; k += 1) if (used[r][i + k] || rows[r][i + k] !== c) return false; return true; }; while (j + h < H && row(j + h)) h += 1;
    for (let r = 0; r < h; r += 1) for (let k = 0; k < w; k += 1) used[j + r][i + k] = true;
    out.push({ on, box: [w * px, h * px, depth], at: [at[0] + (i + w / 2 - W / 2) * px, at[1] + (H / 2 - j - h / 2) * px, at[2] + z + depth / 2], c });
  }
  return out;
}

const _e = new THREE.Euler(); const _v = new THREE.Vector3(); const _q = new THREE.Quaternion(); const _u = new THREE.Vector3(0, 1, 0);
/** A spike: its foot at `at`, up turned by rot, w × d at the foot, h long, its tip `tip` × that. */
export function spike({ on, at, rot = [0, 0, 0], w, d = w, h, tip = 0.3, c, bevel = 0 }) {
  _v.set(0, h / 2, 0).applyEuler(_e.set(...rot)); return { on, box: [w * tip, h, d * tip], taper: [1 / tip, 1 / tip], at: [at[0] + _v.x, at[1] + _v.y, at[2] + _v.z], rot, c, ...(bevel ? { bevel, cells: [3, 3, 3] } : {}) };
}
/** A bar from a to b, w × d thick, `over` longer than the way. */
export function bar({ on, a, b, w, d = w, over = 0, ...rest }) {
  _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = _v.length(); _e.setFromQuaternion(_q.setFromUnitVectors(_u, _v.normalize()));
  return { on, box: [w, len + over, d], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [_e.x, _e.y, _e.z], ...rest };
}
/** A dappled skin for `paint`: rows of n letters; mix: { letter: share }. The same picture for the same seed. */
export function dapple(cols, rows, mix, seed = 1) {
  let k = seed * 7919 + 13; const rand = () => { k = (k * 16807) % 2147483647; return k / 2147483647; }; const L = Object.entries(mix);
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => { let r = rand(); for (const [c, s] of L) { r -= s; if (r < 0) return c; } return L[0][0]; }).join(''));
}
/** A fin in two steps, as the picture's: its foot at `at`, up turned by rot, w thick, h high, d long at the foot; the upper step stands at its back. -> [shape, shape] */
export function fin({ on, at, rot = [0, 0, 0], w, h, d, c }) {
  const step = (y0, y1, z, ww, dd) => { _v.set(0, (y0 + y1) / 2, z).applyEuler(_e.set(...rot, 'XYZ')); return { on, box: [ww, y1 - y0, dd], at: [at[0] + _v.x, at[1] + _v.y, at[2] + _v.z], rot, c }; };
  return [step(-0.008, h * 0.56, 0, w, d), step(h * 0.4, h, -d * 0.12, w * 0.84, d * 0.5)];
}
/** A round lump in steps, as the pictures' blocks: a flat core band (the face sits on its front, d/2) and smaller rings above
 * and under it, each ring a cross of two boxes so it is round seen from above too. size [w, h, d] about `at`; core: the band
 * [from, to] as parts of the half height (-1..1); steps: [rings under, rings over]; p: how square (2 round, 4 squarer);
 * inner: the cross's narrow side; skin(box) -> { cells, paint }: a dappled skin for the two boxes of the core. Every other key
 * (on, c…) goes to every box. -> shapes */
export function blob({ at, size: [W, Hh, D], core = [-0.5, 0.5], steps = [2, 2], p = 2.6, inner = 0.8, bevel = 0.008, ov = 0.006, skin = null, ...rest }) {
  const g = (t) => Math.max(0.2, (1 - Math.min(1, t) ** p) ** (1 / p)); const h = Hh / 2; const bands = [[core[0], core[1], 1]];
  for (const [k, n, end] of [[-1, steps[0], core[0]], [1, steps[1], core[1]]]) for (let i = 0; i < n; i += 1) { const a = end + (k - end) * (i / n); const b = end + (k - end) * ((i + 1) / n); const o = Math.abs(a) + (Math.abs(b) - Math.abs(a)) * 0.62; bands.push([Math.min(a, b), Math.max(a, b), g(o)]); }
  const out = []; bands.forEach(([a, b, f], i) => { const y = at[1] + ((a + b) / 2) * h; const hb = (b - a) * h + (i ? ov : 0); const w = W * f; const d = D * f;
    for (const box of [[w, hb, d * inner], [w * inner, Math.max(0.004, hb - 0.006), d]]) out.push({ ...rest, box, at: [at[0], y, at[2]], bevel: Math.min(bevel, hb * 0.3), ...(skin && !i ? skin(box) : {}) }); });
  return out;
}
