// Thao Thiết con: the baby glutton. His shape: docs/pictures/linh-thu/thao-thiet-con-3goc.jpg (1 px of the picture = 2.8 mm),
// his mood: thao-thiet-con.jpg (a pot in his arms, the mouth wide open). Teal, round as a pot, a HUGE mouth full of teeth that
// stands open even at rest, gold horns and gold swirls on his sides, pink-lined fins for ears, a curled tail. His "sneeze" is a
// burp: the breath comes out as a pale green cloud (look.breath). Only data, as hoa-long.js; the face: ./face.js.
import { bar, both, dapple, fin, moved, pair, pix } from './parts.js';
import { standing } from './skeleton.js';
import { face } from './face.js';
import { POSES } from './poses.js';

const H = [0, 0.52, 0.04]; const PX = 0.0106; const hd = moved(H); const F = 0.16;
const EYE = { x: 0.104, y: 0.056, w: 9 * PX, h: 9 * PX };
const TAIL = [[0, 0.12, -0.2], [0, 0.1, -0.27], [0, 0.098, -0.33], [0, 0.12, -0.375], [0, 0.16, -0.385], [0, 0.185, -0.355]];
const m = {
  hips: [0, 0.13, -0.02], spine: [0, 0.21, -0.02], chest: [0, 0.3, -0.01], neck: [0, 0.37, 0], head: [0, 0.4, 0.01], H, half: [0.22, 0.165, F],
  eye: EYE, brow: 0.116, snout: [-0.045, 0.02], jaw: [-0.074, 0.004], corner: [0.15, -0.07, 0.03], blush: [0.162, -0.008], gape: 1.9, chin: 0.06,
  arm: { x: 0.2, z: 0.05, top: 0.39, elbow: 0.29, wrist: 0.18, fingers: [0.145, 0.024] }, leg: { x: 0.12, z: -0.01, top: 0.14, knee: 0.088, ankle: 0.038 },
  tail: TAIL, tailR: [0.036, 0.032, 0.028, 0.024, 0.02], wing: null, ear: { root: [0.2, 0.04, -0.03], mid: [0.25, 0.06, -0.05] },
};
const SKIN = { r: 0.8, l: 0.1, d: 0.06, o: 0.04 }; const skin = (nx, ny, nz, s) => ({ front: dapple(nx, ny, SKIN, s), side: dapple(nz, ny, SKIN, s + 1), back: dapple(nx, ny, SKIN, s + 2), top: dapple(nx, nz, SKIN, s + 3), bottom: ['d'] });
/** A pixel drawing laid on a side (x = its plane): the picture's columns go from the front (+z) to the back. */
const onSide = (list, x) => list.map((s) => ({ ...s, box: [s.box[2], s.box[1], s.box[0]], at: [x + Math.sign(x) * s.box[2] / 2, s.at[1], s.at[2] - s.at[0]] }));
const SWIRL = ['yyyyyyy', 'y.....y', 'y.yyy.y', 'y.y.y.y', 'y.y...y', 'y.yyyyy'];

/* ── the head, about its own middle ── */
const head = [
  { on: 'head', box: [0.44, 0.33, 0.31], at: [0, 0, -0.005], bevel: 0.024, cells: [10, 9, 8], c: 'r', paint: skin(10, 9, 8, 3) },
  { on: 'head', box: [0.38, 0.03, 0.25], at: [0, 0.172, -0.012], bevel: 0.01, cells: [6, 3, 5], c: 'r', paint: { top: dapple(6, 5, SKIN, 9) } }, // (a step up to the crown)
  { on: 'head', box: [0.474, 0.15, 0.27], at: [0, -0.07, -0.012], bevel: 0.02, cells: [3, 4, 6], c: 'r', paint: { side: dapple(6, 4, SKIN, 11) } }, // (the fat cheeks: wider than the head)
  ...face({ PX, F, FC: F, m, maw: [0.29, 0.17], tongue: [0.14, 0.055], mawZ: 0.006, blushRows: ['.pppppp', 'ppppppp', '.pppppp'], browW: 0.06 }),
  // the gold mark on the brow, the crest above it
  ...pix({ on: 'head', rows: ['y.....y', 'yy...yy', '.yy.yy.', '..yyy..'], px: 0.011, at: [0, 0.135, F], depth: 0.004 }),
  ...fin({ on: 'head', at: [0, 0.18, 0.04], w: 0.026, h: 0.055, d: 0.06, c: 'spine' }), ...[0.08, -0.02].flatMap((y) => fin({ on: 'head', at: [0, y, -0.158], rot: [-1.571, 0, 0], w: 0.026, h: 0.045, d: 0.05, c: 'spine' })),
  // the upper lip with the nose, the upper teeth; the line of the mouth
  { on: 'snout', box: [0.31, 0.05, 0.05], at: [0, -0.042, F + 0.016], bevel: 0.01, cells: [7, 3, 3], c: 'r', paint: { front: ['rlrrlrr', 'rrrrrrr', 'ddddddd'] } },
  ...both({ on: 'snout', box: [0.022, 0.016, 0.008], at: [0.032, -0.032, F + 0.044], c: 'nose' }),
  ...[-0.119, -0.085, -0.051, -0.017, 0.017, 0.051, 0.085, 0.119].map((x, i) => ({ on: 'snout', box: [0.024, i === 1 || i === 6 ? 0.036 : 0.026, 0.018], at: [x, -0.07 - (i === 1 || i === 6 ? 0.005 : 0), F + 0.024], c: 'tooth' })), // (two fangs)
  { on: 'head', box: [0.3, 0.012, 0.03], at: [0, -0.069, F + 0.004], c: 'mouth' },
  // the lower lip and its teeth (on the jaw: it drops far)
  { on: 'jaw', box: [0.3, 0.04, 0.06], at: [0, -0.098, F + 0.012], bevel: 0.01, cells: [7, 3, 3], c: 'r', paint: { front: ['rrrrrrr', 'rlrrlrl', 'ddddddd'] } },
  ...[-0.11, -0.066, -0.022, 0.022, 0.066, 0.11].map((x) => ({ on: 'jaw', box: [0.022, 0.022, 0.016], at: [x, -0.072, F + 0.03], c: 'tooth' })),
  // the horns: gold, up and out, the tips turned in
  ...pair([bar({ on: 'head', a: [0.12, 0.15, 0.0], b: [0.155, 0.205, -0.01], w: 0.05, d: 0.046, over: 0.02, bevel: 0.008, c: 'horn' }), bar({ on: 'head', a: [0.155, 0.2, -0.01], b: [0.158, 0.25, -0.02], w: 0.04, d: 0.038, over: 0.014, bevel: 0.006, c: 'hornB' }), bar({ on: 'head', a: [0.158, 0.245, -0.02], b: [0.135, 0.275, -0.026], w: 0.03, d: 0.03, over: 0.01, c: 'horn' })]),
  // the fins for ears: teal, pink inside, spikes at their edge
  ...pair([
    { on: { axis: 'x', stops: [[0.2, 'earL1'], [0.25, 'earL2']] }, poly: [[0, -0.05], [0.07, -0.02], [0.1, 0.06], [0.03, 0.05], [0, 0.03]], depth: 0.02, at: [0.19, 0.03, -0.04], rot: [0, 0.6, 0], c: 'r' },
    { on: { axis: 'x', stops: [[0.2, 'earL1'], [0.25, 'earL2']] }, poly: [[0.01, -0.03], [0.06, -0.01], [0.08, 0.045], [0.03, 0.035]], depth: 0.008, at: [0.197, 0.03, -0.026], rot: [0, 0.6, 0], c: 'pink' },
  ]),
].flat().map(hd);

/* ── the body: one round pot ── */
const back = { axis: 'y', stops: [[0.12, 'hips'], [0.21, 'spine'], [0.31, 'chest']] };
const body = [
  { on: back, box: [0.4, 0.3, 0.36], at: [0, 0.215, -0.02], bevel: 0.04, cells: [9, 8, 8], taper: [1.1, 1.04], c: 'r', paint: skin(9, 8, 8, 21) },
  { on: back, box: [0.46, 0.15, 0.4], at: [0, 0.19, -0.02], bevel: 0.035, cells: [9, 4, 8], c: 'r', paint: skin(9, 4, 8, 23) }, // (the bulge of the pot)
  { on: back, box: [0.38, 0.06, 0.3], at: [0, 0.062, -0.02], bevel: 0.02, cells: [5, 3, 5], c: 'r', paint: { side: dapple(5, 3, SKIN, 25) } }, // (the round underneath)
  { on: back, box: [0.37, 0.05, 0.3], at: [0, 0.38, -0.02], bevel: 0.016, cells: [5, 3, 5], c: 'r' },
  { on: back, box: [0.28, 0.26, 0.04], at: [0, 0.21, 0.175], bevel: 0.016, cells: [7, 7, 3], c: 'e', paint: { front: dapple(7, 7, { e: 0.8, f: 0.2 }, 31) } },
  ...pair([bar({ on: back, a: [0.145, 0.33, 0.178], b: [0.16, 0.1, 0.17], w: 0.014, d: 0.044, c: 'gold' })]), // (the gold edge of the belly)
  ...pair(onSide(pix({ on: back, rows: SWIRL, px: 0.022, at: [0.0, 0.2, 0], depth: 0.004 }), 0.23)),
  // the arms: short and thick, a gold band at the wrist, cream claws
  ...pair([
    { on: { axis: 'y', stops: [[0.32, 'armL'], [0.26, 'foreL']] }, box: [0.082, 0.24, 0.088], at: [0.2, 0.29, 0.05], bevel: 0.016, cells: [4, 7, 4], c: 'r', paint: skin(4, 7, 4, 41) },
    { on: 'foreL', box: [0.094, 0.03, 0.098], at: [0.2, 0.205, 0.05], bevel: 0.006, c: 'gold', cells: [3, 3, 3], paint: { front: ['YYY', 'YyY', 'YYY'], side: ['YYY', 'YyY', 'YYY'] } },
    { on: 'handL', box: [0.09, 0.05, 0.06], at: [0.2, 0.16, 0.05], bevel: 0.01, cells: [3, 3, 3], c: 'l' },
    ...[1, 2, 3].flatMap((i) => [{ on: `fingL${i}`, box: [0.025, 0.028, 0.04], at: [0.2 + (i - 2) * 0.028, 0.132, 0.05], c: 'r' }, { on: `fingL${i}`, box: [0.021, 0.026, 0.034], at: [0.2 + (i - 2) * 0.028, 0.108, 0.05], c: 'claw' }]),
    // the legs: short under the pot, a foot with three claws
    { on: 'legL', box: [0.12, 0.1, 0.14], at: [0.12, 0.11, -0.01], bevel: 0.018, cells: [4, 3, 4], c: 'r', paint: skin(4, 3, 4, 61) },
    { on: 'shinL', box: [0.1, 0.07, 0.1], at: [0.12, 0.068, -0.01], bevel: 0.014, cells: [4, 3, 4], c: 'r', paint: skin(4, 3, 4, 71) },
    { on: 'footL', box: [0.12, 0.045, 0.15], at: [0.12, 0.024, 0.015], bevel: 0.011, cells: [3, 3, 4], c: 'r', paint: { top: ['rlr', 'rrr'], front: ['ddd'] } },
    ...[-1, 0, 1].map((i) => ({ on: 'footL', box: [0.026, 0.028, 0.034], at: [0.12 + i * 0.038, 0.017, 0.093], c: 'claw' })),
  ]),
  // the spikes down the back, the gold mark at its bottom
  ...[[0.33, 'chest', -0.2], [0.25, 'spine', -0.205]].map(([y, on, z]) => fin({ on, at: [0, y, z], rot: [-1.45, 0, 0], w: 0.026, h: 0.042, d: 0.05, c: 'spine' })).flat(),
  // the tail: thin, curled at its end
  ...TAIL.slice(0, 5).map((a, i) => bar({ on: `tail${i + 1}`, a, b: TAIL[i + 1], w: m.tailR[i] * 1.6, over: 0.022, bevel: 0.006, c: i % 2 ? 'r' : 'l' })),
];
export const THAO_THIET = {
  id: 'thao-thiet', name: 'thao_thiet', label: 'Thao Thiết con', height: 0.77, tag: 0.95, m, bones: standing(m),
  palette: { r: 0x3cbcab, d: 0x2fa595, l: 0x52cbb9, o: 0x34b0a0, spine: 0x2a9888, brow: 0x1f7f72, e: 0x7cdccb, f: 0x6fd2c0, gold: 0xe2b85a, y: 0xe8c264, Y: 0xc99a40, horn: 0xe6c27a, hornB: 0xcfa557, claw: 0xf6e7c6, pink: 0xf2a4ac, tooth: [0xfdf8ec, 1.3],
    k: 0x2a1610, s: 0x6a3c2a, w: [0xfdf6ee, 1.95], i: 0x7a4422, n: 0x1a100c, a: 0xb06a2e, glint: [0xffffff, 1.95], v: [0xe4f6ff, 1.6], u: [0x9fdcf5, 1.4], h: 0xf0447a, g: [0xffd9e6, 1.5],
    p: 0xf49aa0, q: 0xe46a72, P: 0xf47a84, lid: 0x3cbcab, nose: 0x1d5a52, mouth: 0x5e1a20, tongue: 0xe8707e },
  points: { rest: [0.3, 0.2, 0.09], belly: [0.13, 0.26, 0.23], chest: [0.11, 0.32, 0.22], hip: [0.32, 0.21, 0.06], side: [0.33, 0.25, 0.05], mouth: { head: [0.1, 0.41, 0.29] }, eye: { head: [0.11, 0.53, 0.262] }, cheek: { head: [0.24, 0.47, 0.25] }, wave: [0.36, 0.42, 0.12], front: [0.1, 0.33, 0.26] },
  mouthAt: [0, 0.43, 0.26], // (where the burp comes from)
  breath: { core: [0xfffbe6, 0xeef0c0, 0xd2e6a0, 0xa8d38c, 0x82bf88], smoke: [0xa9b8a2, 0xbdc9b5, 0x92a294], glow: [120, 190, 90] },
  // his pot of a belly: sitting he sinks less, lying he lies ON it with his chin on the ground, his arms too short for the ground behind him
  poses: (() => { const P = POSES(m.hips[1] / 0.165); const feet = (o) => ({ LFz: o.z, RFz: o.z, LFy: o.y, RFy: o.y }); const two = (point, d, o) => ['L', 'R'].map((side) => ({ side, point, d, o }));
    return { stagger: { ...P.stagger, fast: 1.25 }, crouch: { ...P.crouch, c: { ...P.crouch.c, y: -0.018 } }, sit: { ...P.sit, c: { ...P.sit.c, y: -0.025, ...feet({ z: 0.06, y: 0.018 }) } },
      lie: { ...P.lie, c: { ...P.lie.c, y: 0.09, nx: -0.5, ...feet({ z: -0.1, y: 0.03 }) } }, sleep: { ...P.sleep, c: { ...P.sleep.c, y: 0.09, nx: -0.55, ...feet({ z: -0.1, y: 0.03 }) } },
      bottom: { ...P.bottom, fast: 1.0, hands: two('side', [0.02, 0.05, 0.0], { e: 0.6, s: 1 }), c: { ...P.bottom.c, y: -0.01, pitch: -0.15, ...feet({ z: 0.06, y: 0.055 }) } } }; })(),
  faces: { // the mouth stands open: a glutton
    neutral: { lu: 0, es: 0.05, py: -0.3, bt: 0.3, br: 0.25, co: 0.8, jaw: 0.36 },
    happy: { lu: 0, es: 0.05, py: -0.2, ld: 0.14, co: 1, br: 0.6, jaw: 0.62 },
    proud: { lu: 0.42, ld: 0.12, co: 1, br: 0.7, bt: -0.1, py: 0.15, jaw: 0.22 },
    sly: { lu: 0.46, ld: 0.16, px: 0.9, br: 0.1, bt: -0.6, co: 0.9, jaw: 0.14 },
    inlove: { lv: 1, ld: 0.04, co: 1, br: 0.8, bt: 0.3, jaw: 0.5, bl: 0.7 },
  },
  shapes: [...body, ...head],
};
