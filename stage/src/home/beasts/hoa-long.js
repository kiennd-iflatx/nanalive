// Hoả Long con: the baby fire dragon. His shape: the three views docs/pictures/linh-thu/hoa-long-con-3goc.jpg (measured: 1 px
// of the picture = 1.16 mm); his face and his mood: hoa-long-con.jpg. He sneezes fire, then is ashamed of it. Only data:
// measures, colours, shapes, the points his hands go to. Skeleton: ./skeleton.js, helpers: ./parts.js.
import { bar, both, dapple, fin, moved, pair, pix, spike } from './parts.js';
import { standing } from './skeleton.js';

const H = [0, 0.545, 0.025]; const PX = 0.0118; const hd = moved(H); const F = 0.15; const FC = 0.156; // (the face's plane and the cheeks', from the head's middle)
const EYE = { x: 0.102, y: 0.009, w: 9 * PX, h: 9 * PX };
const TAIL = [[0, 0.15, -0.08], [0, 0.136, -0.15], [0, 0.126, -0.218], [0, 0.132, -0.284], [0, 0.158, -0.342], [0, 0.198, -0.386]]; const TW = [0.124, 0.108, 0.09, 0.07, 0.046];
const W1 = [0.05, 0.338, -0.082]; const W2 = [0.172, 0.418, -0.1]; const KN = [0.268, 0.384]; const TIPS = [[0.326, 0.302], [0.238, 0.276], [0.162, 0.274], [0.084, 0.314]]; // (the wing: its root, its wrist, the bend of its first finger, the ends of its fingers)
const m = {
  hips: [0, 0.165, -0.015], spine: [0, 0.235, -0.015], chest: [0, 0.31, -0.01], neck: [0, 0.368, -0.005], head: [0, 0.396, 0], H, half: [0.178, 0.155, F],
  eye: EYE, brow: 0.086, snout: [-0.084, 0], jaw: [-0.127, 0.004], corner: [0.086, -0.13, 0.008], blush: [0.132, -0.084],
  arm: { x: 0.125, z: 0, top: 0.348, elbow: 0.24, wrist: 0.132, fingers: [0.09, 0.026] }, leg: { x: 0.106, z: -0.005, top: 0.185, knee: 0.112, ankle: 0.045 },
  tail: TAIL, tailR: [0.058, 0.052, 0.044, 0.036, 0.026], wing: { root: W1, mid: W2 }, ear: { root: [0.17, 0, -0.07], mid: [0.212, 0, -0.09] },
};
const SKIN = { r: 0.83, l: 0.1, d: 0.04, o: 0.03 }; const skin = (nx, ny, nz, s) => ({ front: dapple(nx, ny, SKIN, s), side: dapple(nz, ny, SKIN, s + 1), back: dapple(nx, ny, SKIN, s + 2), top: dapple(nx, nz, SKIN, s + 3), bottom: ['d'] });

/* ── the head, about its own middle ── */
const E = [EYE.x, EYE.y, F];
const EYE_ART = ['..kkkkk..', '.kkkkkkk.', 'kkwwwwwkk', 'kwwwwwwwk', 'kwwwwwwwk', 'kwwwwwwwk', 'swwwwwwws', '.wwwwwww.', '..sssss..'];
const IRIS_ART = ['.nnn.', 'innni', 'innni', 'innni', 'iaaai', '.aaa.'];
const lidW = EYE.w / 2 + 0.004; const lidH = EYE.h + 0.004; const ears = { axis: 'x', stops: [[0.186, 'earL1'], [0.218, 'earL2']] };
const strokes = (on, h, z) => [0, 1, 2, 3].map((i) => ({ on, box: [0.0075, h, 0.004], at: [0.097 + i * 0.0225, -0.082, FC + z - 0.0008], rot: [0, 0, -0.62], c: 'q' })); // (the slanting strokes of a blush)
const head = [
  { on: 'head', box: [0.356, 0.284, 0.3], at: [0, -0.007, 0], bevel: 0.016, cells: [12, 9, 10], c: 'r', paint: skin(12, 9, 10, 3) },
  { on: 'head', box: [0.306, 0.03, 0.262], at: [0, 0.14, -0.006], bevel: 0.01, cells: [8, 3, 7], c: 'r', paint: { top: dapple(8, 7, SKIN, 9) } }, // (a step up to the crown, one at the back of the head)
  { on: 'head', box: [0.29, 0.232, 0.03], at: [0, 0.004, -0.146], bevel: 0.009, cells: [8, 7, 3], c: 'r', paint: { back: dapple(8, 7, SKIN, 10) } },
  { on: 'head', box: [0.384, 0.108, 0.3], at: [0, -0.1, FC - 0.15], bevel: 0.012, cells: [3, 6, 11], c: 'r', paint: { front: ['r', 'r', 'r', 'r', 'l', 'o'], side: ['rrrrrrrrrrr', 'llrrrrrrrrr', 'oolrrrrrrrr', 'ooolrrrrrrr', 'oooolrrrrrr', 'ooooollrrrr'], bottom: ['o', 'o', 'o', 'l', 'r'] } }, // (the cheeks: wider than the head)
  // eyes: a dark ring, the white, a big brown iris, two lights in it; the water on the lower lid; the heart of one in love
  ...pair(pix({ on: 'eyeL', rows: EYE_ART, px: PX, at: E, depth: 0.007 })),
  ...pair(pix({ on: 'pupilL', rows: IRIS_ART, px: PX, at: [E[0], E[1] + PX * 0.3, F], z: 0.007, depth: 0.005 })),
  ...[['pupilL', 1], ['pupilR', -1]].flatMap(([on, k]) => [{ on, box: [PX * 1.7, PX * 1.8, 0.005], at: [k * E[0] - PX * 0.9, E[1] + PX * 1.7, F + 0.0145], c: 'glint' }, { on, box: [PX, PX, 0.005], at: [k * E[0] + PX * 1.1, E[1] - PX * 1.0, F + 0.0145], c: 'glint' }]),
  ...pair(pix({ on: 'heartL', rows: ['.hh.hh.', 'hghhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'], px: PX, at: [E[0], E[1], F], z: 0.012, depth: 0.006 })),
  ...pair(pix({ on: 'tearL', rows: ['v.....v', 'uvvvvvu', '.uuuuu.'], px: PX, at: [E[0], E[1] - EYE.h / 2 + PX * 1.6, F], z: 0.0125, depth: 0.0065 })),
  ...pair(pix({ on: 'dropL', rows: ['.v', 'uv', 'uu'], px: PX * 0.95, at: [E[0] + 0.008, E[1] - EYE.h / 2, F], z: 0.008, depth: 0.012 })),
  ...pair([ // the lids, drawn shut (their bones open them)
    { on: 'lidUL', poly: [[-lidW, -lidH + 2 * PX], [-lidW + 2 * PX, -lidH + 0.004], [lidW - 2 * PX, -lidH + 0.004], [lidW, -lidH + 2 * PX], [lidW, -PX], [lidW - 2 * PX, 0.004], [-lidW + 2 * PX, 0.004], [-lidW, -PX]], depth: 0.023, at: [E[0], E[1] + EYE.h / 2, F], c: 'lid' },
    { on: 'lidUL', box: [EYE.w * 0.8, 0.013, 0.026], at: [E[0], E[1] - EYE.h / 2 + 0.0065, F + 0.013], c: 'k' },
    { on: 'lidDL', poly: [[-lidW + 2 * PX, -0.003], [lidW - 2 * PX, -0.003], [lidW, 2 * PX], [lidW, EYE.h * 0.8], [-lidW, EYE.h * 0.8], [-lidW, 2 * PX]], depth: 0.0215, at: [E[0], E[1] - EYE.h / 2, F], c: 'lid' },
    { on: 'browL', box: [0.056, 0.026, 0.031], at: [E[0] - 0.006, m.brow, F + 0.0125], rot: [0, 0, -0.16], bevel: 0.004, c: 'brow' },
  ]),
  // the blush: from the snout to the face's edge and round it, with its slanting strokes; the deep one of a shame over it
  ...pair([...pix({ on: 'blushL', rows: ['.ppppppppp', 'pppppppppp', 'pppppppppp', 'pppppppppp', '.ppppppppp'], px: PX, at: [0.131, -0.082, FC], depth: 0.0045 }), ...strokes('blushL', 0.0302, 0.0048),
    { on: 'blushL', box: [0.0085, 0.058, 0.1], at: [0.1922, -0.082, 0.104], c: 'p' }, ...[[0.128, -0.07], [0.116, -0.082], [0.104, -0.094]].map(([z, y]) => ({ on: 'blushL', box: [0.004, 0.012, 0.012], at: [0.1962, y, z], c: 'q' })),
    ...pix({ on: 'flushL', rows: ['PPPPPPPPPP', 'PPPPPPPPPP', 'PPPPPPPPPP', 'PPPPPPPPPP', 'PPPPPPPPPP', '.PPPPPPPPP'], px: PX, at: [0.131, -0.081, FC], depth: 0.0075 }), ...strokes('flushL', 0.041, 0.0078), { on: 'flushL', box: [0.012, 0.07, 0.116], at: [0.1938, -0.081, 0.097], c: 'P' }]),
  // the snout with its two nostrils, the two small teeth, the yellow jaw under it
  { on: 'snout', box: [0.142, 0.088, 0.086], at: [0, -0.084, F + 0.035], bevel: 0.01, cells: [6, 5, 5], c: 'r', paint: { front: ['rlrrlr', 'rrrrrr'], top: ['rrlrrr', 'rlrrrr'], side: dapple(5, 5, SKIN, 14) } },
  ...both({ on: 'snout', box: [0.019, 0.017, 0.008], at: [0.037, -0.07, F + 0.0755], c: 'nose' }),
  ...both({ on: 'snout', box: [0.015, 0.018, 0.012], at: [0.047, -0.131, F + 0.058], c: 'claw' }),
  { on: 'head', box: [0.126, 0.012, 0.05], at: [0, -0.1295, F + 0.028], c: 'mouth' },
  { on: 'maw', box: [0.11, 0.1, 0.03], at: [0, -0.177, F + 0.012], c: 'mouth' }, { on: 'maw', box: [0.07, 0.036, 0.018], at: [0, -0.206, F + 0.02], c: 'tongue' },
  { on: 'jaw', box: [0.138, 0.038, 0.08], at: [0, -0.153, F + 0.024], bevel: 0.009, c: 'belly', cells: [5, 3, 3], paint: { front: ['bbybb', 'byyyb'] } }, { on: 'jaw', box: [0.108, 0.008, 0.06], at: [0, -0.1355, F + 0.026], c: 'mouth' },
  ...both({ on: 'cornerL', box: [0.024, 0.0095, 0.01], at: [0.085, -0.13, F + 0.009], c: 'mouth' }),
  // the crest: a fin on the brow, three down the back of the head; the two long horns swept back
  fin({ on: 'head', at: [0, 0.152, 0.062], w: 0.024, h: 0.05, d: 0.062, c: 'spine' }), ...[0.092, 0, -0.088].map((y) => fin({ on: 'head', at: [0, y, -0.158], rot: [-1.571, 0, 0], w: 0.024, h: 0.05, d: 0.05, c: 'spine' })),
  ...pair([bar({ on: 'head', a: [0.112, 0.132, 0.03], b: [0.124, 0.184, -0.05], w: 0.072, d: 0.06, over: 0.024, bevel: 0.009, c: 'horn' }), bar({ on: 'head', a: [0.124, 0.18, -0.045], b: [0.132, 0.207, -0.12], w: 0.056, d: 0.048, over: 0.02, bevel: 0.008, c: 'hornTip' }), bar({ on: 'head', a: [0.132, 0.205, -0.115], b: [0.135, 0.223, -0.15], w: 0.043, d: 0.04, over: 0.012, bevel: 0.006, c: 'horn' })]),
  // the ears: a fin with a red upper edge and pale skin; under each two dark spikes
  ...pair([
    { on: ears, poly: [[0, -0.045], [0.044, -0.026], [0.064, 0.028], [0.0, 0.03]], depth: 0.016, at: [0.168, 0.055, -0.05], rot: [0, 0.86, 0], c: 'web' }, { on: ears, poly: [[0.0, 0.03], [0.064, 0.028], [0.106, 0.052], [0.114, 0.086], [0.05, 0.07]], depth: 0.0145, at: [0.168, 0.055, -0.0495], rot: [0, 0.86, 0], c: 'web' },
    bar({ on: ears, a: [0.166, 0.092, -0.044], b: [0.242, 0.142, -0.134], w: 0.026, d: 0.026, over: 0.012, bevel: 0.005, c: 'd' }), ...[[0.0, 0.066, 0.1], [-0.058, 0.056, -0.08]].map(([y, h, up]) => fin({ on: ears, at: [0.18, y, -0.07], rot: [-0.5, 0, -1.5 + up], w: 0.036, d: 0.036, h, c: 'spine' }))]),
].flat().map(hd);

/* ── the body ── */
const back = { axis: 'y', stops: [[0.16, 'hips'], [0.235, 'spine'], [0.315, 'chest']] };
const body = [
  { on: back, box: [0.188, 0.306, 0.138], at: [0, 0.238, -0.014], bevel: 0.016, cells: [7, 11, 6], taper: [1.34, 1.34], c: 'r', paint: skin(7, 11, 6, 21) },
  { on: back, box: [0.226, 0.13, 0.03], at: [0, 0.16, -0.09], bevel: 0.01, cells: [7, 5, 3], c: 'r', paint: { back: dapple(7, 5, SKIN, 27) } },
  ...[[0.358, 0.122, 0.074], [0.312, 0.158, 0.091], [0.266, 0.174, 0.103], [0.22, 0.196, 0.111], [0.174, 0.204, 0.114], [0.128, 0.156, 0.107]].map(([y, w, z], i) => ({ on: back, box: [w, 0.0475, 0.07], at: [0, y, z - 0.035], bevel: 0.009, cells: [6, 3, 3], c: i % 2 ? 'belly2' : 'belly', paint: { front: i % 2 ? ['yybbyb'] : ['yyyyyb'], bottom: ['B'] } })),
  // the arms (hanging straight in the rest space): one skin over the elbow, the hand, three fingers with pale claws
  ...pair([
    { on: { axis: 'y', stops: [[0.264, 'armL'], [0.216, 'foreL']] }, box: [0.076, 0.254, 0.084], at: [0.125, 0.25, 0], bevel: 0.014, cells: [4, 9, 4], c: 'r', paint: skin(4, 9, 4, 41) },
    { on: 'handL', box: [0.086, 0.05, 0.05], at: [0.125, 0.112, 0], bevel: 0.01, cells: [3, 3, 3], c: 'l' },
    ...[1, 2, 3].flatMap((i) => [{ on: `fingL${i}`, box: [0.0235, 0.03, 0.036], at: [0.125 + (i - 2) * 0.0265, 0.08, 0], c: 'r' }, { on: `fingL${i}`, box: [0.0205, 0.03, 0.031], at: [0.125 + (i - 2) * 0.0265, 0.054, 0], c: 'claw' }]),
    // the legs: a big thigh, a short shin, a foot with three claws
    { on: 'legL', box: [0.1, 0.142, 0.15], at: [0.112, 0.152, -0.012], bevel: 0.018, cells: [4, 5, 5], c: 'r', paint: skin(4, 5, 5, 61) },
    { on: 'shinL', box: [0.088, 0.09, 0.098], at: [0.108, 0.08, -0.008], bevel: 0.014, cells: [4, 4, 4], c: 'r', paint: skin(4, 4, 4, 71) },
    { on: 'footL', box: [0.11, 0.05, 0.142], at: [0.108, 0.026, 0.02], bevel: 0.011, cells: [3, 3, 4], c: 'r', paint: { top: ['ror', 'rrr'], front: ['ddd'] } },
    ...[-1, 0, 1].map((i) => ({ on: 'footL', box: [0.024, 0.029, 0.034], at: [0.108 + i * 0.036, 0.0175, 0.094], c: 'claw' })),
  ]),
  // the spikes down the back
  ...[[0.336, 'chest', -0.088], [0.272, 'spine', -0.096], [0.208, 'hips', -0.103]].map(([y, on, z]) => fin({ on, at: [0, y, z], rot: [-1.45, 0, 0], w: 0.023, h: 0.042, d: 0.046, c: 'spine' })).flat(),
  // the tail: thick, yellow under it, a spike on each link
  ...TAIL.slice(0, 5).flatMap((a, i) => { const b = TAIL[i + 1]; const w = TW[i]; const up = Math.atan2(b[1] - a[1], -(b[2] - a[2])); const u = 0.55; const p = [0, a[1] + (b[1] - a[1]) * u + Math.cos(up) * w * 0.42, a[2] + (b[2] - a[2]) * u + Math.sin(up) * w * 0.42]; const s = skin(4, 4, 4, 81 + i);
    return [bar({ on: `tail${i + 1}`, a, b, w, d: w * 0.95, over: 0.034 - i * 0.003, bevel: 0.009 - i * 0.0005, cells: [4, 3, 4], c: 'r', paint: { ...s, back: ['y', 'b', 'y', 'b'], side: s.side.map((r) => `${r.slice(0, 3)}b`) } }), ...fin({ on: `tail${i + 1}`, at: p, rot: [up - 0.12, 0, 0], w: 0.023, h: [0.05, 0.044, 0.038, 0.034, 0.03][i], d: [0.05, 0.044, 0.038, 0.034, 0.028][i], c: 'spine' })]; }),
  // the wings: an arm, a claw on its wrist, three fingers that hang from it, pale skin between them
  ...pair([
    bar({ on: 'wingL1', a: W1, b: W2, w: 0.032, over: 0.02, bevel: 0.006, c: 'd' }), { on: 'wingL2', box: [0.036, 0.032, 0.034], at: [W2[0], W2[1] + 0.014, W2[2] - 0.015], rot: [0, 0, 0.5], bevel: 0.008, c: 'claw' },
    ...[[W2, [...KN, W2[2]], 0.022], [[...KN, W2[2]], [...TIPS[0], W2[2]], 0.02], [W2, [...TIPS[1], W2[2]], 0.017], [W2, [...TIPS[2], W2[2]], 0.016]].map(([a, b, w], i) => bar({ on: 'wingL2', a, b, w, d: w + 0.002 - i * 0.0004, over: 0.01, c: 'd' })),
    ...[[[...KN], TIPS[0], TIPS[1], 0.8], [TIPS[1], TIPS[1], TIPS[2], 0.86], [TIPS[2], TIPS[2], TIPS[3], 0.84]].flatMap(([a0, a, b, k], i) => { const rel = (p) => [p[0] - W2[0], p[1] - W2[1]]; const mid = [W2[0] + ((a[0] + b[0]) / 2 - W2[0]) * k, W2[1] + ((a[1] + b[1]) / 2 - W2[1]) * k]; const e = i * 0.0004; const at = (d) => [W2[0], W2[1], W2[2] - d / 2];
      return [{ on: 'wingL2', poly: i ? [[0, 0], rel(mid), rel(a)] : [[0, 0], rel(mid), rel(a), rel(a0)], depth: 0.008 + e, at: at(0.008 + e), c: 'web' }, { on: 'wingL2', poly: [[0, 0], rel(b), rel(mid)], depth: 0.0072 + e, at: at(0.0072 + e), c: 'web' }]; }),
    { on: 'wingL1', poly: [[0, 0], [0.008, -0.04], [TIPS[3][0] - W1[0] - 0.006, TIPS[3][1] - W1[1] + 0.004], [W2[0] - W1[0], W2[1] - W1[1]]], depth: 0.007, at: [W1[0], W1[1], W1[2] - 0.013], c: 'web' },
  ]),
];
export const HOA_LONG = {
  id: 'hoa-long', name: 'hoa_long', label: 'Hoả Long con', height: 0.79, tag: 0.95, m, bones: standing(m),
  palette: { r: 0xe5532f, d: 0xcf4326, l: 0xec6438, o: 0xf08c4a, horn: 0xea6a42, hornTip: 0xf07a50, spine: 0xb83428, brow: 0xb03824, belly: 0xf0b144, belly2: 0xe9a53c, y: 0xf5bd52, b: 0xeaa840, B: 0xcf8430, claw: 0xf8dfb8, web: 0xf0955c,
    k: 0x3a1711, s: 0xb4432c, w: [0xfdf6ee, 1.95], i: 0x6e3519, n: 0x17100e, a: 0xa85a24, glint: [0xffffff, 1.95], v: [0xe4f6ff, 1.6], u: [0x9fdcf5, 1.4], h: 0xf0447a, g: [0xffd9e6, 1.5],
    p: 0xf4876f, q: 0xe0565a, P: 0xf47a7c, lid: 0xda4b2a, nose: 0x5e1d14, mouth: 0x641c1e, tongue: 0xf0808a },
  // where the hands go, for the shared poses (poses.js): in the rest space; head: with the head, else with the chest. The point is the wrist's
  points: { rest: [0.188, 0.182, 0.05], belly: [0.085, 0.2, 0.158], chest: [0.07, 0.275, 0.15], hip: [0.192, 0.2, 0.02], side: [0.255, 0.215, 0.0], mouth: { head: [0.088, 0.38, 0.274] }, eye: { head: [0.106, 0.503, 0.234] }, cheek: { head: [0.17, 0.42, 0.225] }, wave: [0.3, 0.375, 0.09], front: [0.09, 0.3, 0.225] },
  mouthAt: [0, 0.405, 0.27], // (where the fire comes from)
  noseAt: [0, 0.475, 0.255], // (between the nostrils: where a puff of smoke comes from)
  shapes: [...body, ...head],
};
