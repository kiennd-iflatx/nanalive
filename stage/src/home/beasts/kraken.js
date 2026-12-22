// Kraken con: the baby octopus. His shape: docs/pictures/linh-thu/kraken-con-3goc.jpg, his mood: kraken-con.jpg (wet eyes, a
// small round mouth). Pink, ONE big cube of a head that is his body, his face low on it, and eight arms round its foot: two
// are his legs (they walk), two his arms (they reach his face), four more are m.chains (beast.js moreTails: each lies on the
// ground the way it points, sways, curls up at its end, never under the ground). He has no tail (its bones are there, empty).
// His sneeze is a puff of ink (look.breath). Lying down his head rests on the ground, his mouth stays high in it (look.lowJaw).
// Only data, as hoa-long.js; the face: ./face.js.
import { bar, both, dapple, moved } from './parts.js';
import { standing } from './skeleton.js';
import { face } from './face.js';
import { POSES } from './poses.js';

const H = [0, 0.46, 0.0]; const PX = 0.0134; const hd = moved(H); const F = 0.2;
const EYE = { x: 0.1, y: -0.018, w: 9 * PX, h: 9 * PX };
const arm = (deg, R = [0.13, 0.2, 0.27, 0.33, 0.37, 0.38], Y = [0.12, 0.06, 0.04, 0.042, 0.07, 0.11]) => { const a = (deg * Math.PI) / 180; return R.map((r, i) => [Math.sin(a) * r, Y[i], Math.cos(a) * r]); };
const CHAINS = [['ta', 112], ['tb', -112], ['tc', 156], ['td', -156]].map(([id, deg], k) => ({ id, from: 'hips', points: arm(deg, k > 1 ? [0.12, 0.19, 0.26, 0.32, 0.36, 0.37] : undefined), r: [0.036, 0.032, 0.028, 0.024, 0.02], follow: 0.4 }));
const TAIL = [[0, 0.12, -0.05], [0, 0.14, -0.06], [0, 0.16, -0.07], [0, 0.18, -0.08], [0, 0.2, -0.09]]; // (bones only: nothing is drawn on them)
const m = {
  hips: [0, 0.11, 0.0], spine: [0, 0.15, 0.0], chest: [0, 0.19, 0.0], neck: [0, 0.22, 0.0], head: [0, 0.24, 0.0], H, half: [0.21, 0.23, F],
  eye: EYE, brow: 0.07, snout: [-0.112, 0.0], jaw: [-0.146, 0.004], corner: [0.05, -0.112, 0.02], blush: [0.155, -0.102], chin: 0.04, gape: 0.6,
  arm: { x: 0.17, z: 0.1, top: 0.26, elbow: 0.16, wrist: 0.065, fingers: [0.035, 0.02] }, leg: { x: 0.09, z: 0.05, top: 0.125, knee: 0.085, ankle: 0.035 },
  tail: TAIL, tailR: [0.02, 0.02, 0.02, 0.02], wing: null, ear: null, chains: CHAINS,
};
const SKIN = { r: 0.78, l: 0.1, d: 0.08, o: 0.04 }; const skin = (nx, ny, nz, s) => ({ front: dapple(nx, ny, SKIN, s), side: dapple(nz, ny, SKIN, s + 1), back: dapple(nx, ny, SKIN, s + 2), top: dapple(nx, nz, SKIN, s + 3), bottom: ['d'] });

/* ── the head, about its own middle: a big cube, stepped round at its top ── */
const head = [
  { on: 'head', box: [0.42, 0.42, 0.4], at: [0, -0.02, 0], bevel: 0.02, cells: [10, 10, 9], c: 'r', paint: skin(10, 10, 9, 3) },
  { on: 'head', box: [0.38, 0.03, 0.36], at: [0, 0.205, 0], bevel: 0.01, cells: [6, 3, 6], c: 'r', paint: { top: dapple(6, 6, SKIN, 9) } },
  { on: 'head', box: [0.32, 0.024, 0.3], at: [0, 0.226, 0], bevel: 0.008, cells: [5, 3, 5], c: 'r', paint: { top: dapple(5, 5, SKIN, 10) } },
  ...face({ PX, F, m, maw: [0.04, 0.034], tongue: [0.026, 0.014], mawZ: 0.04, blushRows: ['pppppppp', 'pppppppp', 'pppppppp'], strokes: 4, browW: 0.06, browTilt: 0.3 }),
  // the little round mouth: a short pipe with a dark hole; the small lip under it
  { on: 'snout', box: [0.076, 0.066, 0.044], at: [0, -0.112, F + 0.022], bevel: 0.008, cells: [3, 3, 3], c: 'd' },
  { on: 'snout', box: [0.032, 0.03, 0.01], at: [0, -0.112, F + 0.046], c: 'mouth' },
  { on: 'jaw', box: [0.06, 0.022, 0.04], at: [0, -0.153, F + 0.02], c: 'd' },
].flat().map(hd);

/* ── the foot of the head and the eight arms ── */
const back = { axis: 'y', stops: [[0.1, 'hips'], [0.15, 'spine'], [0.2, 'chest']] };
const tip = (on, a, b, w) => [bar({ on, a, b, w, d: w, over: 0.02, bevel: 0.006, cells: [3, 3, 3], c: 'r' }), { on, box: [w * 0.5, w * 0.4, w * 0.5], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - w * 0.42, (a[2] + b[2]) / 2], c: 'su' }];
const body = [
  { on: back, box: [0.36, 0.16, 0.34], at: [0, 0.165, 0], bevel: 0.03, cells: [7, 4, 7], taper: [1.14, 1.14], c: 'r', paint: skin(7, 4, 7, 21) },
  // the arms he holds things with: a thick root, a thinner end, a curled tip with its suckers
  ...[['L', 1], ['R', -1]].flatMap(([s, k]) => [
    { on: { axis: 'y', stops: [[0.22, `arm${s}`], [0.15, `fore${s}`]] }, box: [0.07, 0.2, 0.07], at: [k * 0.17, 0.16, 0.1], bevel: 0.014, cells: [3, 6, 3], taper: [0.8, 0.8], c: 'r', paint: skin(3, 6, 3, 41) },
    { on: `hand${s}`, box: [0.05, 0.05, 0.056], at: [k * 0.17, 0.052, 0.1], bevel: 0.01, cells: [3, 3, 3], c: 'r' },
    ...[1, 2, 3].map((i) => ({ on: `fing${s}${i}`, box: [0.018, 0.026, 0.03], at: [k * (0.17 + (i - 2) * 0.02), 0.03, 0.1], c: i === 2 ? 'r' : 'su' })),
    // the legs: a thick root, the end along the ground and up at its tip
    { on: `leg${s}`, box: [0.08, 0.07, 0.08], at: [k * 0.09, 0.1, 0.05], bevel: 0.014, cells: [3, 3, 3], c: 'r' },
    { on: `shin${s}`, box: [0.07, 0.06, 0.07], at: [k * 0.09, 0.058, 0.055], bevel: 0.012, cells: [3, 3, 3], c: 'r' },
    { on: `foot${s}`, box: [0.064, 0.042, 0.15], at: [k * 0.09, 0.022, 0.1], bevel: 0.01, cells: [3, 3, 4], c: 'r', paint: { bottom: ['SSS'] } },
    { on: `foot${s}`, box: [0.05, 0.06, 0.04], at: [k * 0.09, 0.05, 0.18], bevel: 0.008, c: 'r' }, { on: `foot${s}`, box: [0.03, 0.03, 0.012], at: [k * 0.09, 0.05, 0.157], c: 'su' },
  ]),
  // four more arms: lying round the back of him, curled up at their ends
  ...CHAINS.flatMap((c) => c.points.slice(0, -1).flatMap((a, i) => { const b = c.points[i + 1]; const w = [0.07, 0.062, 0.054, 0.046, 0.038][i]; return i < 3 ? [bar({ on: `${c.id}${i + 1}`, a, b, w, d: w * 0.9, over: 0.03, bevel: 0.008, cells: [3, 3, 3], c: i % 2 ? 'o' : 'r' })] : tip(`${c.id}${i + 1}`, a, b, w); })),
];
export const KRAKEN = {
  id: 'kraken', name: 'kraken', label: 'Kraken con', height: 0.72, tag: 0.9, m, bones: standing(m),
  palette: { r: 0xe07a9e, d: 0xcc6a8c, l: 0xea8cab, o: 0xd8739a, su: 0xf6b6ca, S: 0xf6b6ca, brow: 0x9a3a60, nose: 0x5a1a30,
    k: 0x2a1418, s: 0x7a3a46, w: [0xfdf6ee, 1.95], i: 0x7a4020, n: 0x1a100c, a: 0xb06a2e, glint: [0xffffff, 1.95], v: [0xe4f6ff, 1.6], u: [0x9fdcf5, 1.4], h: 0xf0447a, g: [0xffd9e6, 1.5],
    p: 0xf2687f, q: 0xd8445f, P: 0xee5874, lid: 0xe07a9e, mouth: 0x4a1426, tongue: 0xf0808a },
  points: { rest: [0.3, 0.07, 0.16], belly: [0.12, 0.28, 0.27], chest: [0.1, 0.33, 0.27], hip: [0.3, 0.12, 0.06], side: [0.33, 0.2, 0.02], mouth: { head: [0.07, 0.32, 0.3] }, eye: { head: [0.1, 0.4, 0.275] }, cheek: { head: [0.18, 0.36, 0.27] }, wave: [0.34, 0.4, 0.16], front: [0.1, 0.3, 0.31] },
  mouthAt: [0, 0.35, 0.27], // (where the ink comes from)
  breath: { core: [0x1c1628, 0x2c2442, 0x40365a, 0x564c72, 0x6e648a], smoke: [0x3a3248, 0x4a4058, 0x2a2436], glow: [40, 26, 80] },
  lowJaw: 0.16,
  // a cube does not lie on its face: lying and asleep he sinks on his arms, his head a little forward (asleep: on one side);
  // his legs are short: sitting and on his bottom the feet stay near
  poses: (() => { const P = POSES(m.hips[1] / 0.165); const g = (side, d) => ({ side, point: 'ground', d, o: { g: 1, e: 0.6 } }); const flat = { bx: 0.05, nx: 0, hpy: 0, hpz: 0, z: 0, tx: 0, LFz: 0.02, RFz: 0.02, LFy: 0.01, RFy: 0.01, LFp: 0, RFp: 0, LFx: 0.03, RFx: -0.03 };
    return { lie: { ...P.lie, hands: [g('L', [0.3, 0.03, 0.14]), g('R', [0.3, 0.03, 0.14])], c: { ...P.lie.c, ...flat, pitch: 0.25, hx: 0.05, y: -0.05 } },
      sleep: { ...P.sleep, hands: [g('L', [0.3, 0.03, 0.12]), g('R', [0.31, 0.03, 0.1])], c: { ...P.sleep.c, ...flat, pitch: 0.2, hx: 0.1, hy: 0, hz: 0.15, y: -0.05 } },
      sit: { ...P.sit, c: { ...P.sit.c, y: -0.06, hpy: 0.04, LFz: 0.04, RFz: 0.04 } }, bottom: { ...P.bottom, c: { ...P.bottom.c, y: -0.04, LFz: 0.04, RFz: 0.04, LFy: 0.02, RFy: 0.02 } } }; })(),
  shapes: [...body, ...head],
};
