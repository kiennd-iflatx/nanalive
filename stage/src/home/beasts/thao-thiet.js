// Thao Thiết con: the baby glutton. His shape: docs/pictures/linh-thu/thao-thiet-con-3goc.jpg (1 px of the picture = 2.8 mm),
// his mood: thao-thiet-con.jpg (a pot in his arms, the mouth wide open). Teal, round as a pot, a HUGE mouth full of teeth that
// stands open even at rest, gold horns and gold swirls on his sides, pink-lined fins for ears, a curled tail. His "sneeze" is a
// burp: the breath comes out as a pale green cloud (look.breath). Only data, as hoa-long.js; the face: ./face.js.
import { bar, blob, both, fin, moved, pair, pix } from './parts.js';
import { standing } from './skeleton.js';
import { face } from './face.js';
import { POSES } from './poses.js';

const H = [0, 0.5, 0.03]; const PX = 0.0108; const hd = moved(H); const F = 0.165;
const EYE = { x: 0.1, y: 0.048, w: 9 * PX, h: 9 * PX };
const TAIL = [[0, 0.1, -0.2], [0.04, 0.085, -0.27], [0.1, 0.09, -0.31], [0.15, 0.12, -0.32], [0.17, 0.16, -0.3], [0.15, 0.19, -0.28]];
const m = {
  hips: [0, 0.13, -0.02], spine: [0, 0.21, -0.02], chest: [0, 0.3, -0.01], neck: [0, 0.36, 0], head: [0, 0.39, 0.01], H, half: [0.215, 0.18, F],
  eye: EYE, brow: 0.116, snout: [-0.03, 0.02], jaw: [-0.064, 0.004], corner: [0.13, -0.062, 0.03], blush: [0.148, -0.016], gape: 1.8, chin: 0.06,
  arm: { x: 0.25, z: 0.08, top: 0.39, elbow: 0.29, wrist: 0.18, fingers: [0.145, 0.022] }, leg: { x: 0.11, z: -0.01, top: 0.13, knee: 0.085, ankle: 0.036 },
  tail: TAIL, tailR: [0.03, 0.026, 0.022, 0.018, 0.015], wing: null, ear: { root: [0.19, 0.03, -0.02], mid: [0.24, 0.06, -0.04] },
};
/** A pixel drawing laid on a side (x = its plane): the picture's columns go from the front (+z) to the back. */
const onSide = (list, x) => list.map((s) => ({ ...s, box: [s.box[2], s.box[1], s.box[0]], at: [x + Math.sign(x) * s.box[2] / 2, s.at[1], s.at[2] - s.at[0]] }));
const SWIRL = ['yyyyyyy', 'y.....y', 'y.yyy.y', 'y.y.y.y', 'y.y...y', 'y.yyyyy'];

/* ── the head, about its own middle: a round block, a flat face ── */
const head = [
  ...blob({ on: 'head', at: [0, 0, 0], size: [0.43, 0.36, 2 * F], core: [-0.72, 0.62], steps: [2, 3], p: 2.6, inner: 0.87, c: 'r' }),
  ...face({ PX, F, FC: F, m, maw: [0.24, 0.15], tongue: [0.13, 0.05], mawZ: 0.006, blushRows: ['.ppppp.', 'ppppppp', '.ppppp.'], browW: 0.046, browTilt: 0.1 }),
  // the gold mark on the brow, the crest above it
  ...pix({ on: 'head', rows: ['yy.....yy', '.yy...yy.', '..yy.yy..', '...yyy...'], px: 0.0085, at: [0, 0.14, F], depth: 0.004 }),
  ...fin({ on: 'head', at: [0, 0.172, 0.02], w: 0.024, h: 0.06, d: 0.06, c: 'spine' }), ...fin({ on: 'head', at: [0, 0.168, -0.06], w: 0.022, h: 0.045, d: 0.05, c: 'spine' }),
  ...[0.06, -0.04].flatMap((y) => fin({ on: 'head', at: [0, y, -0.158], rot: [-1.571, 0, 0], w: 0.024, h: 0.04, d: 0.045, c: 'spine' })),
  // small spikes down the cheeks, under the ears
  ...pair([-0.035, -0.085].map((y, i) => fin({ on: 'head', at: [0.208, y, 0.0], rot: [0, 0, -1.25 - i * 0.2], w: 0.026, h: 0.04 - i * 0.008, d: 0.05, c: 'r' }))),
  // the nose bump, the upper lip, the upper teeth; the line of the mouth
  { on: 'snout', box: [0.09, 0.04, 0.04], at: [0, -0.006, F + 0.012], bevel: 0.01, c: 'r' },
  ...both({ on: 'snout', box: [0.018, 0.012, 0.008], at: [0.022, -0.004, F + 0.034], c: 'nose' }),
  { on: 'snout', box: [0.26, 0.032, 0.036], at: [0, -0.04, F + 0.01], bevel: 0.008, c: 'r' },
  ...[-0.1, -0.06, -0.02, 0.02, 0.06, 0.1].map((x, i) => ({ on: 'snout', box: [0.024, i === 1 || i === 4 ? 0.032 : 0.024, 0.016], at: [x, -0.064 - (i === 1 || i === 4 ? 0.004 : 0), F + 0.02], c: 'tooth' })), // (two fangs)
  { on: 'head', box: [0.24, 0.01, 0.03], at: [0, -0.06, F + 0.002], c: 'mouth' },
  // the lower lip and its teeth (on the jaw: it drops far)
  { on: 'jaw', box: [0.24, 0.036, 0.05], at: [0, -0.088, F + 0.01], bevel: 0.01, c: 'r' },
  ...[-0.08, -0.027, 0.027, 0.08].map((x) => ({ on: 'jaw', box: [0.022, 0.02, 0.016], at: [x, -0.064, F + 0.026], c: 'tooth' })),
  // the horns: gold rings, from the top corners up and out
  ...pair([bar({ on: 'head', a: [0.11, 0.16, -0.01], b: [0.15, 0.215, -0.02], w: 0.052, d: 0.048, over: 0.016, bevel: 0.008, c: 'horn' }), bar({ on: 'head', a: [0.15, 0.212, -0.02], b: [0.18, 0.255, -0.025], w: 0.044, d: 0.04, over: 0.012, bevel: 0.007, c: 'hornB' }), bar({ on: 'head', a: [0.18, 0.252, -0.025], b: [0.19, 0.29, -0.028], w: 0.034, d: 0.032, over: 0.01, bevel: 0.006, c: 'horn' }), bar({ on: 'head', a: [0.19, 0.287, -0.028], b: [0.185, 0.316, -0.03], w: 0.024, d: 0.024, over: 0.008, c: 'hornB' })]),
  // the fins for ears: teal, pink inside
  ...pair([
    { on: { axis: 'x', stops: [[0.19, 'earL1'], [0.24, 'earL2']] }, poly: [[0, -0.045], [0.06, -0.025], [0.1, 0.055], [0.03, 0.045], [0, 0.025]], depth: 0.02, at: [0.19, 0.04, -0.03], rot: [0, 0.55, 0], c: 'r' },
    { on: { axis: 'x', stops: [[0.19, 'earL1'], [0.24, 'earL2']] }, poly: [[0.012, -0.028], [0.055, -0.012], [0.08, 0.04], [0.03, 0.032]], depth: 0.008, at: [0.196, 0.04, -0.016], rot: [0, 0.55, 0], c: 'pink' },
  ]),
].flat().map(hd);

/* ── the body: one round pot, wider than the head ── */
const back = { axis: 'y', stops: [[0.12, 'hips'], [0.21, 'spine'], [0.31, 'chest']] };
const body = [
  ...blob({ on: back, at: [0, 0.205, -0.02], size: [0.56, 0.36, 0.46], core: [-0.3, 0.24], steps: [3, 3], p: 2.0, inner: 0.82, c: 'r' }),
  ...blob({ on: back, at: [0, 0.195, 0.12], size: [0.3, 0.27, 0.19], core: [-0.4, 0.36], steps: [2, 2], p: 2.0, inner: 0.84, c: 'e' }), // (the pale belly)
  ...pair([bar({ on: back, a: [0.14, 0.31, 0.19], b: [0.158, 0.19, 0.21], w: 0.012, d: 0.03, c: 'gold' }), bar({ on: back, a: [0.158, 0.19, 0.21], b: [0.13, 0.085, 0.19], w: 0.012, d: 0.03, c: 'gold' })]), // (the gold edge of the belly)
  ...pair(onSide(pix({ on: back, rows: SWIRL, px: 0.02, at: [0.06, 0.2, -0.02], depth: 0.004 }), 0.28)),
  ...[[-0.1, ['yyyyy.', 'y...y.', 'y.y.y.', 'y.yyy.', 'y.....', 'yyyyyy']], [0.1, ['.yyyyy', '.y...y', '.y.y.y', '.yyy.y', '.....y', 'yyyyyy']]].flatMap(([x, rows]) => pix({ on: back, rows, px: 0.018, at: [x, 0.18, -0.244], depth: 0.004 })), // (and on his back)
  // the arms: short and thick, a gold band at the wrist, cream claws
  ...pair([
    { on: 'chest', box: [0.09, 0.09, 0.1], at: [0.235, 0.335, 0.08], bevel: 0.02, c: 'r' }, // (the round shoulder)
    { on: { axis: 'y', stops: [[0.32, 'armL'], [0.26, 'foreL']] }, box: [0.08, 0.19, 0.086], at: [0.25, 0.275, 0.08], bevel: 0.018, cells: [3, 5, 3], c: 'r' },
    { on: 'foreL', box: [0.092, 0.03, 0.096], at: [0.25, 0.205, 0.08], bevel: 0.006, c: 'gold', cells: [3, 3, 3], paint: { front: ['YYY', 'YyY', 'YYY'], side: ['YYY', 'YyY', 'YYY'] } },
    { on: 'handL', box: [0.086, 0.05, 0.07], at: [0.25, 0.165, 0.08], bevel: 0.012, cells: [3, 3, 3], c: 'r' },
    ...[1, 2, 3].map((i) => ({ on: `fingL${i}`, box: [0.021, 0.026, 0.034], at: [0.25 + (i - 2) * 0.024, 0.135, 0.09], c: 'claw' })),
    // the legs: short under the pot, a foot with three claws
    { on: 'legL', box: [0.11, 0.09, 0.12], at: [0.11, 0.1, -0.01], bevel: 0.018, cells: [3, 3, 3], c: 'r' },
    { on: 'shinL', box: [0.096, 0.06, 0.1], at: [0.11, 0.062, -0.01], bevel: 0.014, cells: [3, 3, 3], c: 'r' },
    { on: 'footL', box: [0.11, 0.042, 0.13], at: [0.11, 0.022, 0.022], bevel: 0.011, cells: [3, 3, 3], c: 'd' },
    ...[-1, 0, 1].map((i) => ({ on: 'footL', box: [0.024, 0.024, 0.026], at: [0.11 + i * 0.034, 0.014, 0.092], c: 'claw' })),
  ]),
  // the spikes down the back
  ...[[0.35, 'chest', -0.2], [0.29, 'chest', -0.236], [0.22, 'spine', -0.248]].map(([y, on, z]) => fin({ on, at: [0, y, z], rot: [-1.45, 0, 0], w: 0.024, h: 0.04, d: 0.045, c: 'spine' })).flat(),
  // the tail: thin, curled at its end, from a small round root
  { on: 'hips', box: [0.08, 0.07, 0.07], at: [0, 0.1, -0.225], bevel: 0.014, c: 'r' },
  ...TAIL.slice(0, 5).map((a, i) => bar({ on: `tail${i + 1}`, a, b: TAIL[i + 1], w: [0.05, 0.044, 0.038, 0.032, 0.028][i], over: 0.022, bevel: 0.006, c: i % 2 ? 'r' : 'l' })),
];
export const THAO_THIET = {
  id: 'thao-thiet', name: 'thao_thiet', label: 'Thao Thiết con', height: 0.77, scale: 0.82, tag: 0.95, m, bones: standing(m),
  palette: { r: 0x3cbcab, d: 0x2fa595, l: 0x52cbb9, o: 0x34b0a0, spine: 0x2a9888, brow: 0x1f7f72, e: 0x7cdccb, f: 0x6fd2c0, gold: 0xe2b85a, y: 0xe8c264, Y: 0xc99a40, horn: 0xe6c27a, hornB: 0xcfa557, claw: 0xf6e7c6, pink: 0xf2a4ac, tooth: [0xfdf8ec, 1.3],
    k: 0x2a1610, s: 0x6a3c2a, w: [0xfdf6ee, 1.95], i: 0x7a4422, n: 0x1a100c, a: 0xb06a2e, glint: [0xffffff, 1.95], v: [0xe4f6ff, 1.6], u: [0x9fdcf5, 1.4], h: 0xf0447a, g: [0xffd9e6, 1.5],
    p: 0xf49aa0, q: 0xe46a72, P: 0xf47a84, lid: 0x3cbcab, nose: 0x1d5a52, mouth: 0x5e1a20, tongue: 0xe8707e },
  points: { rest: [0.33, 0.19, 0.07], belly: [0.15, 0.26, 0.255], chest: [0.13, 0.31, 0.245], hip: [0.38, 0.2, 0.05], side: [0.36, 0.24, 0.03], mouth: { head: [0.1, 0.42, 0.28] }, eye: { head: [0.1, 0.545, 0.255] }, cheek: { head: [0.22, 0.49, 0.235] }, wave: [0.36, 0.44, 0.12], front: [0.12, 0.33, 0.27] },
  mouthAt: [0, 0.43, 0.24], // (where the burp comes from)
  breath: { core: [0xfffbe6, 0xeef0c0, 0xd2e6a0, 0xa8d38c, 0x82bf88], smoke: [0xa9b8a2, 0xbdc9b5, 0x92a294], glow: [120, 190, 90] },
  // his pot of a belly: sitting he sinks less, lying he lies ON it with his chin on the ground, his arms too short for the ground behind him
  poses: (() => { const P = POSES(m.hips[1] / 0.165); const feet = (o) => ({ LFz: o.z, RFz: o.z, LFy: o.y, RFy: o.y }); const two = (point, d, o) => ['L', 'R'].map((side) => ({ side, point, d, o }));
    return { stagger: { ...P.stagger, fast: 1.25 }, crouch: { ...P.crouch, c: { ...P.crouch.c, y: -0.018 } }, sit: { ...P.sit, c: { ...P.sit.c, y: -0.025, ...feet({ z: 0.06, y: 0.018 }) } },
      lie: { ...P.lie, hands: two('ground', [0.3, 0.03, 0.25], { g: 1, e: 0.6 }), c: { ...P.lie.c, y: 0.09, nx: -0.5, ...feet({ z: -0.1, y: 0.03 }) } }, sleep: { ...P.sleep, hands: [{ side: 'L', point: 'ground', d: [0.28, 0.028, 0.24], o: { g: 1, e: 0.6 } }, { side: 'R', point: 'ground', d: [0.31, 0.028, 0.2], o: { g: 1, e: 0.6 } }], c: { ...P.sleep.c, y: 0.09, nx: -0.55, ...feet({ z: -0.1, y: 0.03 }) } },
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
