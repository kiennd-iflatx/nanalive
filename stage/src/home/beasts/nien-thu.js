// Niên Thú con: the baby New Year beast. His shape: docs/pictures/linh-thu/nien-thu-con-3goc.jpg (1 px of the picture = 2.9 mm),
// his mood: nien-thu-con.jpg. Red as a lantern, a big spiky mane all round his face (orange spots on its back), two small cream
// horns and a red crest over it, cat ears, a cream muzzle with two fangs, a cream belly, a tail with a flame of a tuft. His
// sneeze is a firecracker: a white flash, gold, red sparks (look.breath). Only data, as hoa-long.js; the face: ./face.js.
import { bar, blob, both, dapple, moved, pair, spike } from './parts.js';
import { standing } from './skeleton.js';
import { face } from './face.js';
import { POSES } from './poses.js';

const H = [0, 0.535, 0.02]; const PX = 0.0112; const hd = moved(H); const F = 0.15;
const EYE = { x: 0.094, y: 0.024, w: 9 * PX, h: 9 * PX };
const TAIL = [[0, 0.15, -0.085], [0, 0.13, -0.15], [0, 0.125, -0.215], [0, 0.14, -0.275], [0, 0.18, -0.315], [0, 0.23, -0.33]];
const m = {
  hips: [0, 0.165, -0.015], spine: [0, 0.235, -0.015], chest: [0, 0.31, -0.01], neck: [0, 0.368, -0.005], head: [0, 0.396, 0], H, half: [0.17, 0.165, F],
  eye: EYE, brow: 0.09, snout: [-0.07, 0.01], jaw: [-0.112, 0.004], corner: [0.075, -0.108, 0.03], blush: [0.128, -0.05], chin: 0.05,
  arm: { x: 0.13, z: 0, top: 0.348, elbow: 0.24, wrist: 0.132, fingers: [0.09, 0.026] }, leg: { x: 0.106, z: -0.005, top: 0.185, knee: 0.112, ankle: 0.045 },
  tail: TAIL, tailR: [0.034, 0.03, 0.026, 0.024, 0.03], wing: null, ear: { root: [0.18, 0.16, 0.06], mid: [0.23, 0.21, 0.06] },
};
const SKIN = { r: 0.78, l: 0.1, d: 0.08, o: 0.04 }; const skin = (nx, ny, nz, s) => ({ front: dapple(nx, ny, SKIN, s), side: dapple(nz, ny, SKIN, s + 1), back: dapple(nx, ny, SKIN, s + 2), top: dapple(nx, nz, SKIN, s + 3), bottom: ['d'] });
const MANE = { M: 0.62, N: 0.3, O: 0.08 }; const mane = (nx, ny, nz, s) => ({ front: dapple(nx, ny, MANE, s), side: dapple(nz, ny, MANE, s + 1), back: dapple(nx, ny, { M: 0.6, N: 0.25, O: 0.15 }, s + 2), top: dapple(nx, nz, MANE, s + 3), bottom: dapple(nx, nz, MANE, s + 4) });
let seed = 3; const cells = (box) => box.map((x) => Math.max(3, Math.round(x / 0.04))); const dappled = (box) => { const c = cells(box); seed += 4; return { cells: c, paint: skin(...c, seed) }; }; const maned = (box) => { const c = cells(box); seed += 4; return { cells: c, paint: mane(...c, seed) }; };
const RIM = [12, 34, 56, 80, 104, 128, 152].map((deg, i) => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * 0.27, Math.cos(a) * 0.245, [0.09, 0.085, 0.09, 0.085, 0.09, 0.08, 0.075][i], i % 2]; }); // (the spikes round the mane: from the top to the beard)

/* ── the head, about its own middle ── */
const head = [
  ...blob({ on: 'head', at: [0, 0, 0], size: [0.35, 0.31, 2 * F], core: [-0.72, 0.62], steps: [2, 2], p: 3, inner: 0.88, bevel: 0.012, c: 'r', skin: dappled }),
  // the mane: a round red disk behind the face (the face stands out of it), spikes all round it, a crest on top, a beard under the chin
  ...blob({ on: 'head', at: [0, 0.03, -0.066], size: [0.53, 0.46, 0.27], core: [-0.5, 0.5], steps: [2, 2], p: 2.3, inner: 0.84, bevel: 0.014, c: 'M', skin: maned }),
  ...pair(RIM.map(([x, y, h, k]) => spike({ on: 'head', at: [x * 0.9, y * 0.9 + 0.01, -0.03 - k * 0.07], rot: [0, 0, -Math.atan2(x, y)], w: 0.075, d: 0.09, h, tip: 0.3, c: k ? 'N' : 'M' }))),
  spike({ on: 'head', at: [0, 0.2, 0.0], w: 0.07, d: 0.08, h: 0.09, tip: 0.3, c: 'M' }), spike({ on: 'head', at: [0, 0.2, -0.1], rot: [-0.5, 0, 0], w: 0.07, d: 0.08, h: 0.075, tip: 0.3, c: 'N' }), // (the crest)
  ...face({ PX, F, m, maw: [0.1, 0.085], tongue: [0.06, 0.03], blushRows: ['.ppppp', 'pppppp', '.ppppp'], browW: 0.064, browTilt: 0.1 }),
  // the cream muzzle and the dark nose; two fangs; the cream chin
  { on: 'head', box: [0.22, 0.1, 0.02], at: [0, -0.095, F + 0.006], c: 'c', bevel: 0.006, cells: [3, 3, 3] },
  { on: 'snout', box: [0.15, 0.07, 0.07], at: [0, -0.066, F + 0.04], bevel: 0.01, cells: [5, 3, 3], c: 'c', paint: { front: ['ccccc', 'cCccC', 'ccccc'] } },
  { on: 'snout', box: [0.05, 0.026, 0.02], at: [0, -0.04, F + 0.078], c: 'nose' }, { on: 'snout', box: [0.026, 0.012, 0.02], at: [0, -0.058, F + 0.077], c: 'nose' },
  ...both({ on: 'snout', box: [0.018, 0.034, 0.014], at: [0.045, -0.112, F + 0.058], c: 'tooth' }),
  { on: 'head', box: [0.11, 0.01, 0.04], at: [0, -0.107, F + 0.024], c: 'mouth' },
  { on: 'jaw', box: [0.12, 0.034, 0.064], at: [0, -0.134, F + 0.03], bevel: 0.008, c: 'c', cells: [4, 3, 3], paint: { front: ['cccc', 'cCCc'] } },
  // the horns: small, cream; the ears: a cat's, outside the mane
  ...pair([bar({ on: 'head', a: [0.09, 0.15, 0.02], b: [0.105, 0.24, 0.01], w: 0.046, d: 0.046, over: 0.016, bevel: 0.007, c: 'horn' }), bar({ on: 'head', a: [0.105, 0.235, 0.01], b: [0.115, 0.29, 0.0], w: 0.034, d: 0.034, over: 0.01, bevel: 0.005, c: 'horn' })]),
  ...pair([
    { on: { axis: 'x', stops: [[0.18, 'earL1'], [0.23, 'earL2']] }, poly: [[-0.045, 0], [0.055, 0], [0.035, 0.11]], depth: 0.03, at: [0.2, 0.15, 0.05], rot: [0, 0.3, -0.5], c: 'r' },
    { on: { axis: 'x', stops: [[0.18, 'earL1'], [0.23, 'earL2']] }, poly: [[-0.025, 0.01], [0.036, 0.01], [0.023, 0.078]], depth: 0.008, at: [0.2, 0.15, 0.08], rot: [0, 0.3, -0.5], c: 'c' },
  ]),
].flat().map(hd);

/* ── the body ── */
const back = { axis: 'y', stops: [[0.16, 'hips'], [0.235, 'spine'], [0.315, 'chest']] };
const body = [
  ...blob({ on: back, at: [0, 0.235, -0.014], size: [0.22, 0.3, 0.17], core: [-0.55, 0.4], steps: [2, 2], p: 2.6, inner: 0.84, bevel: 0.012, c: 'r', skin: dappled }),
  { on: back, box: [0.24, 0.13, 0.03], at: [0, 0.16, -0.095], bevel: 0.01, cells: [7, 5, 3], c: 'r', paint: { back: dapple(7, 5, SKIN, 27) } },
  { on: back, box: [0.15, 0.22, 0.03], at: [0, 0.22, 0.072], bevel: 0.012, cells: [5, 7, 3], taper: [1.3, 1], c: 'c', paint: { front: dapple(5, 7, { c: 0.8, C: 0.2 }, 29) } }, // (the cream belly)
  ...pair([
    { on: { axis: 'y', stops: [[0.264, 'armL'], [0.216, 'foreL']] }, box: [0.076, 0.254, 0.084], at: [0.13, 0.25, 0], bevel: 0.014, cells: [4, 9, 4], c: 'r', paint: skin(4, 9, 4, 41) },
    { on: 'handL', box: [0.086, 0.05, 0.05], at: [0.13, 0.112, 0], bevel: 0.01, cells: [3, 3, 3], c: 'l' },
    ...[1, 2, 3].flatMap((i) => [{ on: `fingL${i}`, box: [0.0235, 0.03, 0.036], at: [0.13 + (i - 2) * 0.0265, 0.08, 0], c: 'r' }, { on: `fingL${i}`, box: [0.0205, 0.03, 0.031], at: [0.13 + (i - 2) * 0.0265, 0.054, 0], c: 'claw' }]),
    { on: 'legL', box: [0.1, 0.142, 0.15], at: [0.106, 0.152, -0.012], bevel: 0.018, cells: [4, 5, 5], c: 'r', paint: skin(4, 5, 5, 61) },
    { on: 'shinL', box: [0.088, 0.09, 0.098], at: [0.106, 0.08, -0.008], bevel: 0.014, cells: [4, 4, 4], c: 'r', paint: skin(4, 4, 4, 71) },
    { on: 'footL', box: [0.11, 0.05, 0.142], at: [0.106, 0.026, 0.02], bevel: 0.011, cells: [3, 3, 4], c: 'r', paint: { top: ['rlr', 'rrr'], front: ['ddd'] } },
    ...[-1, 0, 1].map((i) => ({ on: 'footL', box: [0.024, 0.029, 0.034], at: [0.106 + i * 0.036, 0.0175, 0.094], c: 'claw' })),
  ]),
  // the tail: thin, a flame of a tuft at its end
  ...TAIL.slice(0, 4).map((a, i) => bar({ on: `tail${i + 1}`, a, b: TAIL[i + 1], w: m.tailR[i] * 1.7, over: 0.024, bevel: 0.006, c: i % 2 ? 'r' : 'l' })),
  { on: 'tail5', box: [0.07, 0.08, 0.07], at: [0, 0.2, -0.32], bevel: 0.012, cells: [3, 3, 3], c: 'M', paint: mane(3, 3, 3, 81) },
  ...[[0, 0.25, -0.33, 0], [0.025, 0.235, -0.31, -0.5], [-0.025, 0.235, -0.31, 0.5], [0, 0.22, -0.36, 0]].map(([x, y, z, r], i) => spike({ on: 'tail5', at: [x, y, z], rot: [i === 3 ? -1.2 : 0, 0, r], w: 0.04, h: 0.06, tip: 0.3, c: i % 2 ? 'O' : 'N' })),
];
export const NIEN_THU = {
  id: 'nien-thu', name: 'nien_thu', label: 'Niên Thú con', height: 0.79, scale: 0.78, tag: 0.95, m, bones: standing(m),
  palette: { r: 0xea7040, d: 0xd85e36, l: 0xf2804c, o: 0xe0663a, M: 0xcc2f25, N: 0xa0201c, O: 0xf08a34, c: 0xf4d6a2, C: 0xe8c08a, horn: 0xf2e0b4, claw: 0xf8e6c4, tooth: [0xfdf8ec, 1.3], brow: 0x8e2018,
    k: 0x2a1410, s: 0x8a3a26, w: [0xfdf6ee, 1.95], i: 0x6e3519, n: 0x17100e, a: 0xa85a24, glint: [0xffffff, 1.95], v: [0xe4f6ff, 1.6], u: [0x9fdcf5, 1.4], h: 0xf0447a, g: [0xffd9e6, 1.5],
    p: 0xf49a8a, q: 0xe0565a, P: 0xf47a7c, lid: 0xea7040, nose: 0x6a1a14, mouth: 0x5e1a1c, tongue: 0xf0808a },
  points: { rest: [0.19, 0.182, 0.05], belly: [0.088, 0.2, 0.16], chest: [0.072, 0.275, 0.152], hip: [0.195, 0.2, 0.02], side: [0.26, 0.215, 0.0], mouth: { head: [0.09, 0.392, 0.262] }, eye: { head: [0.104, 0.508, 0.232] }, cheek: { head: [0.17, 0.43, 0.22] }, wave: [0.33, 0.37, 0.17], front: [0.09, 0.3, 0.225] },
  mouthAt: [0, 0.42, 0.25], // (where the firecracker goes off)
  // his mane is wide: asleep, his hands lie out of its way
  poses: (() => { const P = POSES(m.hips[1] / 0.165); const g = (side, d) => ({ side, point: 'ground', d, o: { g: 1, e: 0.6 } }); return { sleep: { ...P.sleep, hands: [g('L', [0.26, 0.028, 0.17]), g('R', [0.29, 0.028, 0.1])], c: { ...P.sleep.c, hpy: -0.07, hy: 0, hz: 0 } }, lie: { ...P.lie, hands: [g('L', [0.25, 0.03, 0.2]), g('R', [0.25, 0.03, 0.2])], c: { ...P.lie.c, hpy: -0.095 } } }; })(), // (and his head lies on the mane, straight: his mouth stays a little higher, lowJaw)
  lowJaw: 0.075,
  breath: { core: [0xffffff, 0xffe27a, 0xff6a3c, 0xe2261e, 0xa81812], smoke: [0x9a8f8a, 0xb5aca6, 0x7d7470], glow: [240, 70, 30] },
  shapes: [...body, ...head],
};
