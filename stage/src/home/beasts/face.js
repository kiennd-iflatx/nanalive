// The face every beast after the dragon shares (drawn as his, hoa-long.js): the eyes (a dark ring, the white, the iris, two
// lights), the lids drawn shut (their bones open them), the brows, the water, the falling drops, the hearts, the blush with
// its strokes and the deep one of a shame, the mouth's corners, the mouth inside (maw) with its tongue. About the head's
// middle (then moved(H)); its bones are skeleton.js'. Every colour is a palette key: k s w i n a glint h g v u p q P lid brow mouth tongue.
//   F: the face's plane, FC: the cheeks' (from the head's middle); E: m.eye; m: the beast's measures (brow, corner, blush, jaw)
import { both, pair, pix } from './parts.js';

const EYE_ART = ['..kkkkk..', '.kkkkkkk.', 'kkwwwwwkk', 'kwwwwwwwk', 'kwwwwwwwk', 'kwwwwwwwk', 'swwwwwwws', '.wwwwwww.', '..sssss..'];
const IRIS_ART = ['.nnn.', 'innni', 'innni', 'innni', 'iaaai', '.aaa.'];
const HEART = ['.hh.hh.', 'hghhhhh', 'hhhhhhh', '.hhhhh.', '..hhh..', '...h...'];

/** o: { PX, F, FC, m, eyeArt, irisArt, blushRows (rows of p), strokes: n, maw: [w, h] (the open mouth), tongue: [w, h], mawY, browW, browTilt, lid: depth } */
export function face(o) {
  const { PX, F, m } = o; const FC = o.FC ?? F; const EYE = m.eye; const E = [EYE.x, EYE.y, F]; const eyeArt = o.eyeArt || EYE_ART; const iris = o.irisArt || IRIS_ART;
  const lidW = EYE.w / 2 + 0.004; const lidH = EYE.h + 0.004; const lz = o.lid || 0.023; const B = m.blush; const bRows = o.blushRows || ['.ppppppp', 'pppppppp', 'pppppppp', '.ppppppp'];
  const bw = bRows[0].length * PX; const bh = bRows.length * PX; const n = o.strokes ?? 3; const jy = m.jaw[0]; const [mw, mh] = o.maw || [0.1, 0.09]; const [tw, th] = o.tongue || [0.064, 0.032];
  const strokes = (on, h, z) => Array.from({ length: n }, (_, i) => ({ on, box: [0.0075, h, 0.004], at: [B[0] - bw / 2 + (i + 1) * (bw / (n + 1)), B[1], FC + z - 0.0008], rot: [0, 0, -0.62], c: 'q' }));
  return [
    ...pair(pix({ on: 'eyeL', rows: eyeArt, px: PX, at: E, depth: 0.007 })),
    ...pair(pix({ on: 'pupilL', rows: iris, px: PX, at: [E[0], E[1] + PX * 0.3, F], z: 0.007, depth: 0.005 })),
    ...[['pupilL', 1], ['pupilR', -1]].flatMap(([on, k]) => [{ on, box: [PX * 1.7, PX * 1.8, 0.005], at: [k * E[0] - PX * 0.9, E[1] + PX * 1.7, F + 0.0145], c: 'glint' }, { on, box: [PX, PX, 0.005], at: [k * E[0] + PX * 1.1, E[1] - PX * 1.0, F + 0.0145], c: 'glint' }]),
    ...pair(pix({ on: 'heartL', rows: HEART, px: PX, at: [E[0], E[1], F], z: 0.012, depth: 0.006 })),
    ...pair(pix({ on: 'tearL', rows: ['v.....v', 'uvvvvvu', '.uuuuu.'], px: PX, at: [E[0], E[1] - EYE.h / 2 + PX * 1.6, F], z: 0.0125, depth: 0.0065 })),
    ...pair(pix({ on: 'dropL', rows: ['.v', 'uv', 'uu'], px: PX * 0.95, at: [E[0] + 0.008, E[1] - EYE.h / 2, F], z: 0.008, depth: 0.012 })),
    ...pair([
      { on: 'lidUL', poly: [[-lidW, -lidH + 2 * PX], [-lidW + 2 * PX, -lidH + 0.004], [lidW - 2 * PX, -lidH + 0.004], [lidW, -lidH + 2 * PX], [lidW, -PX], [lidW - 2 * PX, 0.004], [-lidW + 2 * PX, 0.004], [-lidW, -PX]], depth: lz, at: [E[0], E[1] + EYE.h / 2, F], c: 'lid' },
      { on: 'lidUL', box: [EYE.w * 0.8, 0.013, lz + 0.003], at: [E[0], E[1] - EYE.h / 2 + 0.0065, F + (lz + 0.003) / 2], c: 'k' },
      { on: 'lidDL', poly: [[-lidW + 2 * PX, -0.003], [lidW - 2 * PX, -0.003], [lidW, 2 * PX], [lidW, EYE.h * 0.8], [-lidW, EYE.h * 0.8], [-lidW, 2 * PX]], depth: lz - 0.0015, at: [E[0], E[1] - EYE.h / 2, F], c: 'lid' },
      { on: 'browL', box: [o.browW || 0.056, 0.026, 0.031], at: [E[0] - 0.006, m.brow, F + 0.0125], rot: [0, 0, -(o.browTilt ?? 0.16)], bevel: 0.004, c: 'brow' },
    ]),
    ...pair([...pix({ on: 'blushL', rows: bRows, px: PX, at: [B[0], B[1], FC], depth: 0.0045 }), ...strokes('blushL', bh * 0.6, 0.0048),
      ...pix({ on: 'flushL', rows: bRows.map((r) => r.replace(/p/g, 'P')).concat([`.${'P'.repeat(bRows[0].length - 1)}`]), px: PX, at: [B[0], B[1] - PX * 0.5, FC], depth: 0.0075 }), ...strokes('flushL', bh * 0.8, 0.0078)]),
    ...both({ on: 'cornerL', box: [0.024, 0.0095, 0.01], at: [m.corner[0], m.corner[1], F + m.corner[2] + 0.001], c: 'mouth' }),
    { on: 'maw', box: [mw, mh, 0.03], at: [0, jy - mh / 2 + 0.006, F + (o.mawZ ?? 0.012)], c: 'mouth' }, { on: 'maw', box: [tw, th, 0.018], at: [0, jy - mh + th / 2 + 0.004, F + (o.mawZ ?? 0.012) + 0.008], c: 'tongue' },
  ];
}
