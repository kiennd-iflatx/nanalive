// Kỳ Lân con: the baby unicorn (a little pony up on her hind legs, as in kỳ-lân-con.jpg). Her shape: the three views
// docs/pictures/linh-thu/ky-lan-con-3goc.jpg (1 px of the picture = 2.4 mm). White, a curly gold mane over her head and down
// her neck, a gold horn that winds, pointed ears pink inside, a big pink muzzle, long lashes and a strong blush, gold hooves, a
// flowing gold tail. Her sneeze is a puff of sparkles (look.breath). Only data, as hoa-long.js; the face: ./face.js.
import { bar, blob, both, dapple, moved, pair } from './parts.js';
import { standing } from './skeleton.js';
import { face } from './face.js';
import { POSES } from './poses.js';

const H = [0, 0.53, 0.0]; const PX = 0.0112; const hd = moved(H); const F = 0.15;
const EYE = { x: 0.098, y: 0.028, w: 9 * PX, h: 9 * PX };
const TAIL = [[0, 0.15, -0.085], [0, 0.17, -0.15], [0, 0.16, -0.215], [0, 0.13, -0.265], [0, 0.1, -0.29], [0, 0.08, -0.285]];
const m = {
  hips: [0, 0.17, -0.015], spine: [0, 0.24, -0.015], chest: [0, 0.31, -0.01], neck: [0, 0.37, -0.005], head: [0, 0.395, 0], H, half: [0.165, 0.17, F],
  eye: EYE, brow: 0.092, snout: [-0.085, 0.01], jaw: [-0.13, 0.004], corner: [0.06, -0.128, 0.05], blush: [0.135, -0.05], chin: 0.05,
  arm: { x: 0.12, z: 0.015, top: 0.358, elbow: 0.248, wrist: 0.138, fingers: [0.098, 0.024] }, leg: { x: 0.1, z: -0.005, top: 0.19, knee: 0.115, ankle: 0.048 },
  tail: TAIL, tailR: [0.04, 0.045, 0.045, 0.04, 0.035], wing: null, ear: { root: [0.115, 0.17, -0.04], mid: [0.15, 0.24, -0.045] },
};
const SKIN = { r: 0.82, l: 0.08, d: 0.06, o: 0.04 }; const skin = (nx, ny, nz, s) => ({ front: dapple(nx, ny, SKIN, s), side: dapple(nz, ny, SKIN, s + 1), back: dapple(nx, ny, SKIN, s + 2), top: dapple(nx, nz, SKIN, s + 3), bottom: ['d'] });
const GOLD = { y: 0.55, Y: 0.3, Z: 0.15 }; const gold = (nx, ny, nz, s) => ({ front: dapple(nx, ny, GOLD, s), side: dapple(nz, ny, GOLD, s + 1), back: dapple(nx, ny, GOLD, s + 2), top: dapple(nx, nz, GOLD, s + 3), bottom: dapple(nx, nz, GOLD, s + 4) });
let seed = 3; const cells = (box) => box.map((x) => Math.max(3, Math.round(x / 0.04))); const dappled = (box) => { const c = cells(box); seed += 4; return { cells: c, paint: skin(...c, seed) }; }; const golden = (box) => { const c = cells(box); seed += 4; return { cells: c, paint: gold(...c, seed) }; };

/* ── the head, about its own middle ── */
const head = [
  ...blob({ on: 'head', at: [0, -0.005, 0], size: [0.34, 0.33, 2 * F], core: [-0.72, 0.58], steps: [2, 2], p: 3, inner: 0.88, bevel: 0.012, c: 'r', skin: dappled }),
  ...face({ PX, F, m, maw: [0.08, 0.06], tongue: [0.05, 0.026], mawZ: 0.02, blushRows: ['.ppppppp', 'pppppppp', 'pppppppp', '.ppppppp'], strokes: 4, browW: 0.05, browTilt: 0.25 }),
  ...pair([bar({ on: 'eyeL', a: [EYE.x + 0.042, EYE.y + 0.04, F + 0.004], b: [EYE.x + 0.058, EYE.y + 0.058, F + 0.004], w: 0.011, d: 0.008, c: 'k' }), bar({ on: 'eyeL', a: [EYE.x + 0.05, EYE.y + 0.022, F + 0.004], b: [EYE.x + 0.068, EYE.y + 0.032, F + 0.004], w: 0.01, d: 0.008, c: 'k' })]), // (her long lashes, at the outer corners)
  // the big pink muzzle with two nostrils; the small lower lip
  ...blob({ on: 'snout', at: [0, -0.1, F + 0.035], size: [0.21, 0.12, 0.09], core: [-0.5, 0.45], steps: [1, 1], p: 2.4, inner: 0.84, bevel: 0.01, c: 'K' }),
  ...both({ on: 'snout', box: [0.026, 0.02, 0.008], at: [0.045, -0.072, F + 0.081], c: 'nose' }),
  { on: 'head', box: [0.1, 0.01, 0.072], at: [0, -0.128, F + 0.05], c: 'mouth' },
  { on: 'jaw', box: [0.15, 0.03, 0.07], at: [0, -0.15, F + 0.035], bevel: 0.008, c: 'K', cells: [4, 3, 3] },
  // the mane: a gold cap between the ears, a lock over the brow, down the back of the head
  ...blob({ on: 'head', at: [0, 0.188, -0.02], size: [0.25, 0.09, 0.27], core: [-0.5, 0.2], steps: [1, 2], p: 2.4, inner: 0.84, bevel: 0.012, c: 'y', skin: golden }),
  { on: 'head', box: [0.15, 0.06, 0.06], at: [-0.02, 0.165, 0.13], bevel: 0.016, cells: [4, 3, 3], c: 'y', paint: gold(4, 3, 3, 7) },
  { on: 'head', box: [0.08, 0.05, 0.05], at: [0.06, 0.14, 0.15], bevel: 0.012, cells: [3, 3, 3], c: 'Y' },
  { on: 'head', box: [0.2, 0.3, 0.08], at: [0, 0.036, -0.175], bevel: 0.02, cells: [5, 7, 3], c: 'y', paint: gold(5, 7, 3, 9) },
  { on: 'head', box: [0.05, 0.25, 0.16], at: [0.172, 0.04, -0.09], bevel: 0.014, cells: [3, 5, 4], c: 'y', paint: gold(3, 5, 4, 11) }, { on: 'head', box: [0.045, 0.08, 0.1], at: [0.168, -0.12, -0.07], bevel: 0.012, cells: [3, 3, 3], c: 'Y' }, // (it falls on her left side)
  ...[[-0.06, 0.12], [0.0, 0.135], [0.065, 0.118]].map(([x, z], i) => ({ on: 'head', box: [0.07, 0.06, 0.06], at: [x, 0.2 + (i === 1 ? 0.012 : 0), z], rot: [0, 0, (i - 1) * 0.3], bevel: 0.016, cells: [3, 3, 3], c: i === 1 ? 'Y' : 'y' })), // (curls over the brow, the horn out of them)
  // the horn: three gold turns, smaller and smaller, a pale tip
  ...[[0.232, 0.084, 0.06, 0.03], [0.28, 0.066, 0.05, 0.04], [0.32, 0.048, 0.04, 0.048], [0.35, 0.028, 0.026, 0.054]].map(([y, w, h, z], i) => ({ on: 'head', box: [w, h, w], at: [0, y, z], rot: [0.28, i * 0.6, 0], bevel: i < 3 ? 0.006 : 0, c: i === 3 ? 'hornTip' : i % 2 ? 'Y' : 'horn' })),
  // the ears: pointed, pink inside
  ...pair([
    { on: { axis: 'y', stops: [[0.7, 'earL1'], [0.77, 'earL2']] }, box: [0.065, 0.11, 0.045], at: [0.14, 0.215, -0.04], rot: [0, 0, -0.35], taper: [2, 1.4], bevel: 0.008, c: 'r' },
    { on: { axis: 'y', stops: [[0.7, 'earL1'], [0.77, 'earL2']] }, box: [0.034, 0.075, 0.006], at: [0.138, 0.21, -0.0145], rot: [0, 0, -0.35], taper: [2, 1], c: 'pink' },
  ]),
].flat().map(hd);

/* ── the body ── */
const back = { axis: 'y', stops: [[0.16, 'hips'], [0.24, 'spine'], [0.315, 'chest']] };
const body = [
  ...blob({ on: back, at: [0, 0.235, -0.012], size: [0.21, 0.3, 0.18], core: [-0.55, 0.4], steps: [2, 2], p: 2.6, inner: 0.84, bevel: 0.012, c: 'r', skin: dappled }),
  { on: back, box: [0.13, 0.2, 0.03], at: [0, 0.23, 0.07], bevel: 0.01, cells: [4, 6, 3], taper: [1.2, 1], c: 'l' }, // (the pale belly)
  { on: 'chest', box: [0.1, 0.16, 0.06], at: [0, 0.37, -0.095], bevel: 0.016, cells: [3, 4, 3], c: 'y', paint: gold(3, 4, 3, 13) }, // (the mane down her neck)
  ...pair([
    { on: { axis: 'y', stops: [[0.27, 'armL'], [0.22, 'foreL']] }, box: [0.072, 0.25, 0.08], at: [0.12, 0.255, 0.015], bevel: 0.014, cells: [4, 9, 4], c: 'r', paint: skin(4, 9, 4, 41) },
    { on: 'handL', box: [0.084, 0.05, 0.098], at: [0.12, 0.118, 0.015], bevel: 0.01, cells: [3, 3, 3], c: 'Y' }, // (a gold hoof)
    ...[1, 2, 3].map((i) => ({ on: `fingL${i}`, box: [0.022, 0.034, 0.05], at: [0.12 + (i - 2) * 0.025, 0.086, 0.015], c: i === 2 ? 'Y' : 'y' })),
    { on: 'legL', box: [0.096, 0.14, 0.14], at: [0.1, 0.16, -0.012], bevel: 0.018, cells: [4, 5, 5], c: 'r', paint: skin(4, 5, 5, 61) },
    { on: 'shinL', box: [0.076, 0.09, 0.084], at: [0.1, 0.085, -0.008], bevel: 0.012, cells: [3, 4, 3], c: 'r' },
    { on: 'footL', box: [0.1, 0.052, 0.124], at: [0.1, 0.026, 0.018], bevel: 0.011, cells: [3, 3, 4], c: 'Y', paint: { top: ['yyy', 'yYy'], front: ['yYy'] } },
  ]),
  // the tail: gold, full, flowing down
  ...TAIL.slice(0, 5).map((a, i) => bar({ on: `tail${i + 1}`, a, b: TAIL[i + 1], w: [0.058, 0.074, 0.09, 0.074, 0.058][i], d: [0.05, 0.06, 0.07, 0.06, 0.05][i], over: 0.03, bevel: 0.01, cells: [3, 3, 3], c: i % 2 ? 'Y' : 'y', paint: { side: ['yYy', 'Yyy', 'yyZ'] } })),
];
export const KY_LAN = {
  id: 'ky-lan', name: 'ky_lan', label: 'Kỳ Lân con', height: 0.8, scale: 0.8, tag: 0.95, m, bones: standing(m),
  palette: { r: [0xfffaf4, 1.36], d: [0xf8efe6, 1.32], l: [0xfffdf9, 1.38], o: [0xfcf4ec, 1.34], y: 0xf2c652, Y: 0xe2ad3a, Z: 0xc8922c, horn: 0xf4cf5e, hornTip: [0xfff0b0, 1.2], pink: 0xf6aab8, K: 0xf7b0ba, J: 0xec9aa6, brow: 0xc89a6a,
    k: 0x2a1610, s: 0x7a4030, w: [0xfdf6ee, 1.95], i: 0x7a4020, n: 0x1a100c, a: 0xb06a2e, glint: [0xffffff, 1.95], v: [0xe4f6ff, 1.6], u: [0x9fdcf5, 1.4], h: 0xf0447a, g: [0xffd9e6, 1.5],
    p: 0xf794a4, q: 0xec7a8c, P: 0xf4808e, lid: [0xfffaf4, 1.36], nose: 0xc4606e, mouth: 0x6a2028, tongue: 0xf0808a },
  points: { rest: [0.18, 0.19, 0.05], belly: [0.085, 0.21, 0.165], chest: [0.07, 0.28, 0.155], hip: [0.19, 0.2, 0.02], side: [0.25, 0.22, 0.0], mouth: { head: [0.1, 0.385, 0.27] }, eye: { head: [0.122, 0.515, 0.238] }, cheek: { head: [0.17, 0.43, 0.23] }, wave: [0.3, 0.38, 0.11], front: [0.09, 0.3, 0.225] },
  mouthAt: [0, 0.41, 0.25], // (where the sparkles come from)
  // asleep, her hands lie out of the way of her big head
  poses: (() => { const P = POSES(m.hips[1] / 0.165); const g = (side, d) => ({ side, point: 'ground', d, o: { g: 1, e: 0.6 } }); return { sleep: { ...P.sleep, hands: [g('L', [0.22, 0.04, 0.2]), g('R', [0.26, 0.04, 0.12])] }, lie: { ...P.lie, hands: [g('L', [0.21, 0.04, 0.24]), g('R', [0.21, 0.04, 0.24])] } }; })(),
  breath: { core: [0xffffff, 0xfff2b4, 0xffcfe6, 0xcdb4ff, 0x9fd6ff], smoke: [0xf4e4fa, 0xe4dcf4, 0xd4ccec], glow: [230, 170, 240] },
  shapes: [...body, ...head],
};
