// Cerberus con: the baby three-headed dog. His shape: docs/pictures/linh-thu/cerberus-con-3goc.jpg (1 px of the picture = 2.6 mm),
// his mood: cerberus-con.jpg. Purple, three puppy heads with floppy ears on one chunky body, a pale belly and muzzles, a short
// tail up. The middle head is THE head (the hands go to it); the two others are m.heads: the same bones and face again, turned
// outward, each a little alive of its own (beast.js moreHeads). His sneeze is a purple flame (look.breath).
// Only data, as hoa-long.js; the face: ./face.js.
import { blob, both, dapple, moved, pair, bar } from './parts.js';
import { standing, twin } from './skeleton.js';
import { face } from './face.js';
import { POSES } from './poses.js';

const H = [0, 0.555, 0.03]; const PX = 0.0094; const hd = moved(H); const F = 0.135;
const EYE = { x: 0.072, y: 0.024, w: 9 * PX, h: 9 * PX };
const TAIL = [[0, 0.16, -0.09], [0, 0.18, -0.14], [0, 0.21, -0.18], [0, 0.25, -0.2], [0, 0.29, -0.2]];
const LICK = [-0.02, 0.058]; // (the licking tongue's root, from the jaw: at the front of the chin)
const HEADS = [{ id: 'hl', at: [0.305, -0.06, -0.06], turn: [0.06, 0.6, 0.16], brow: -0.12 }, { id: 'hr', at: [-0.305, -0.06, -0.06], turn: [0.06, -0.6, -0.16], brow: 0.42 }]; // (brow: his own look on top of the shared face: the left one silly, the right one cross)
const m = {
  hips: [0, 0.165, -0.015], spine: [0, 0.24, -0.015], chest: [0, 0.32, -0.01], neck: [0, 0.39, 0.0], head: [0, 0.43, 0.01], H, half: [0.15, 0.145, F],
  eye: EYE, brow: 0.076, snout: [-0.05, 0.01], jaw: [-0.088, 0.004], corner: [0.05, -0.088, 0.03], blush: [0.108, -0.04], chin: 0.05, gape: 0.8,
  arm: { x: 0.135, z: 0.02, top: 0.37, elbow: 0.255, wrist: 0.14, fingers: [0.1, 0.026] }, leg: { x: 0.105, z: -0.005, top: 0.185, knee: 0.112, ankle: 0.045 },
  tail: TAIL, tailR: [0.03, 0.028, 0.025, 0.022], wing: null, ear: { root: [0.135, 0.09, -0.02], mid: [0.165, 0.03, -0.02] }, heads: HEADS, lick: LICK,
};
const bones = standing(m);
const SKIN = { r: 0.78, l: 0.1, d: 0.08, o: 0.04 }; const skin = (nx, ny, nz, s) => ({ front: dapple(nx, ny, SKIN, s), side: dapple(nz, ny, SKIN, s + 1), back: dapple(nx, ny, SKIN, s + 2), top: dapple(nx, nz, SKIN, s + 3), bottom: ['d'] });
let seed = 3; const dappled = (box) => { const c = box.map((x) => Math.max(3, Math.round(x / 0.04))); seed += 4; return { cells: c, paint: skin(...c, seed) }; };

/* ── a head, about its own middle (the middle one; the two others are made from it) ── */
const head = [
  ...blob({ on: 'head', at: [0, 0, 0], size: [0.3, 0.29, 2 * F], core: [-0.7, 0.55], steps: [2, 2], p: 3, inner: 0.88, bevel: 0, c: 'r' }), // (three of it: plain steps, no dappled skin: the corners go to the faces)
  ...face({ PX, F, m, maw: [0.08, 0.06], tongue: [0.05, 0.03], mawZ: 0.02, blushRows: ['.ppppp', 'pppppp', '.ppppp'], strokes: 3, browW: 0.046 }),
  // the pale muzzle with its black nose, the mouth, the pale chin
  ...blob({ on: 'snout', at: [0, -0.052, F + 0.035], size: [0.14, 0.08, 0.08], core: [-0.5, 0.5], steps: [1, 1], p: 2.4, inner: 0.84, bevel: 0, c: 'e' }),
  { on: 'snout', box: [0.054, 0.032, 0.02], at: [0, -0.022, F + 0.077], bevel: 0.005, c: 'nose' },
  { on: 'head', box: [0.07, 0.009, 0.03], at: [0, -0.088, F + 0.052], c: 'mouth' }, { on: 'snout', box: [0.008, 0.026, 0.01], at: [0, -0.07, F + 0.072], c: 'mouth' },
  { on: 'jaw', box: [0.1, 0.03, 0.06], at: [0, -0.104, F + 0.03], bevel: 0.008, cells: [3, 3, 3], c: 'e' },
  // the licking tongue (bone 'lick', shut away until rig.heads[…].tongue): long, pink, a rounder tip
  { on: 'lick', box: [0.062, 0.02, 0.12], at: [0, -0.088 + LICK[0] - 0.004, F + 0.004 + LICK[1] + 0.058], bevel: 0.006, c: 'tongue' },
  { on: 'lick', box: [0.05, 0.02, 0.03], at: [0, -0.088 + LICK[0] - 0.004, F + 0.004 + LICK[1] + 0.128], c: 'tongue' },
  // the floppy ears, dark, from the top of the head down its sides
  ...pair([{ on: { axis: 'y', stops: [[0.645, 'earL1'], [0.585, 'earL2']] }, box: [0.036, 0.14, 0.09], at: [0.158, 0.055, -0.01], rot: [0, 0, 0.12], bevel: 0.01, cells: [3, 4, 3], c: 'D' }, { on: 'head', box: [0.05, 0.03, 0.095], at: [0.135, 0.132, -0.01], rot: [0, 0, -0.5], c: 'D' }]),
].flat().map(hd);

// what only one of the side heads has: the silly one's tongue hanging out, the cross one's teeth
const TONGUE = [{ on: 'jaw', box: [0.042, 0.06, 0.016], at: [0.012, -0.12, F + 0.066], rot: [0.2, 0, 0.1], bevel: 0.006, c: 'tongue' }].map(hd);
const TEETH = [-0.03, -0.01, 0.01, 0.03].map((x, i) => ({ on: 'snout', box: [0.014, i % 3 ? 0.014 : 0.02, 0.01], at: [x, -0.08 - (i % 3 ? 0 : 0.003), F + 0.071], c: 'tooth' })).map(hd);

/* ── the body ── */
const back = { axis: 'y', stops: [[0.16, 'hips'], [0.24, 'spine'], [0.32, 'chest']] };
const body = [
  ...blob({ on: back, at: [0, 0.24, -0.014], size: [0.25, 0.31, 0.19], core: [-0.55, 0.45], steps: [2, 2], p: 2.6, inner: 0.84, bevel: 0.012, c: 'r', skin: dappled }),
  { on: back, box: [0.15, 0.22, 0.03], at: [0, 0.235, 0.078], bevel: 0.012, cells: [5, 6, 3], taper: [1.15, 1], c: 'e', paint: { front: dapple(5, 6, { e: 0.8, f: 0.2 }, 29) } }, // (the pale belly)
  { on: 'chest', box: [0.12, 0.09, 0.12], at: [0, 0.44, 0.0], bevel: 0.016, c: 'r' }, // (the middle neck)
  { on: 'chest', box: [0.5, 0.08, 0.14], at: [0, 0.385, -0.02], bevel: 0.02, cells: [7, 3, 4], c: 'r', paint: skin(7, 3, 4, 31) }, // (the wide shoulders the three necks stand on)
  ...pair([{ on: 'chest', box: [0.11, 0.1, 0.12], at: [0.225, 0.42, -0.05], rot: [0, 0, -0.3], bevel: 0.016, cells: [3, 3, 3], c: 'r' }]),
  ...pair([
    { on: { axis: 'y', stops: [[0.27, 'armL'], [0.22, 'foreL']] }, box: [0.078, 0.25, 0.086], at: [0.135, 0.255, 0.02], bevel: 0.014, cells: [4, 9, 4], c: 'r', paint: skin(4, 9, 4, 41) },
    { on: 'handL', box: [0.09, 0.05, 0.07], at: [0.135, 0.118, 0.02], bevel: 0.01, cells: [3, 3, 3], c: 'r' },
    ...[1, 2, 3].map((i) => ({ on: `fingL${i}`, box: [0.024, 0.034, 0.046], at: [0.135 + (i - 2) * 0.027, 0.084, 0.022], c: 'D' })),
    { on: 'legL', box: [0.1, 0.142, 0.15], at: [0.105, 0.152, -0.012], bevel: 0.018, cells: [4, 5, 5], c: 'r', paint: skin(4, 5, 5, 61) },
    { on: 'shinL', box: [0.086, 0.09, 0.094], at: [0.105, 0.08, -0.008], bevel: 0.014, cells: [4, 4, 4], c: 'r', paint: skin(4, 4, 4, 71) },
    { on: 'footL', box: [0.11, 0.05, 0.142], at: [0.105, 0.026, 0.02], bevel: 0.011, cells: [3, 3, 4], c: 'r', paint: { top: ['rlr', 'rrr'], front: ['DDD'] } },
  ]),
  ...TAIL.slice(0, 4).map((a, i) => bar({ on: `tail${i + 1}`, a, b: TAIL[i + 1], w: m.tailR[i] * 1.8, over: 0.024, bevel: 0.006, c: i % 2 ? 'r' : 'l' })),
];
export const CERBERUS = {
  id: 'cerberus', name: 'cerberus', label: 'Cerberus con', height: 0.74, scale: 0.8, tag: 0.9, m, bones,
  palette: { r: 0x6a4596, d: 0x5a3884, l: 0x7a52a8, o: 0x62408e, e: 0x9c80c6, f: 0x9072bc, D: 0x45296a, brow: 0x3a2258, nose: 0x1e1424,
    k: 0x22142a, s: 0x5a3a6a, w: [0xfdf6ee, 1.95], i: 0x6e3519, n: 0x17100e, a: 0xa85a24, glint: [0xffffff, 1.95], v: [0xe4f6ff, 1.6], u: [0x9fdcf5, 1.4], h: 0xf0447a, g: [0xffd9e6, 1.5],
    p: 0xd48cc0, q: 0xc0609a, P: 0xe07aa6, lid: 0x6a4596, mouth: 0x3a1430, tongue: 0xf07a9a, tooth: [0xfdf8ec, 1.3] },
  points: { rest: [0.2, 0.19, 0.06], belly: [0.09, 0.21, 0.17], chest: [0.08, 0.29, 0.16], hip: [0.2, 0.2, 0.03], side: [0.265, 0.22, 0.01], mouth: { head: [0.075, 0.415, 0.285] }, eye: { head: [0.09, 0.535, 0.255] }, cheek: { head: [0.145, 0.47, 0.21] }, wave: [0.3, 0.38, 0.14], front: [0.09, 0.3, 0.24] },
  mouthAt: [0, 0.465, 0.265], // (where the purple flame comes from)
  // his heads sit higher than the dragon's: lying, they come down further; they swing far: a little slower
  poses: (() => { const P = POSES(m.hips[1] / 0.165); const g = (side, d) => ({ side, point: 'ground', d, o: { g: 1, e: 0.6 } }); return { lie: { ...P.lie, c: { ...P.lie.c, hpy: -0.174 }, hands: [g('L', [0.18, 0.03, 0.26]), g('R', [0.18, 0.03, 0.26])] }, stagger: { ...P.stagger, fast: 1.2 }, bottom: { ...P.bottom, fast: 0.95 },
    sleep: { ...P.sleep, c: { ...P.sleep.c, hpy: -0.15 }, hands: [g('L', [0.2, 0.03, 0.22]), g('R', [0.25, 0.03, 0.12])] } }; })(),
  breath: { core: [0xfff0ff, 0xf2bcff, 0xc674ff, 0x8c3ce2, 0x5c20aa], smoke: [0x6a5a78, 0x7e6e8c, 0x5a4c66], glow: [170, 80, 240] },
  shapes: [...body, ...head, ...HEADS.flatMap((h) => twin(head, h, bones)), ...twin(TONGUE, HEADS[0], bones), ...twin(TEETH, HEADS[1], bones)],
};
