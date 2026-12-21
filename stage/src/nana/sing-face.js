// Her face while she sings (data as faces.js: thin boxes on the front of the head): mouths by vowel and opening, eyes that close softly on
// a held note, brows that lift. FaceRig (model.js) shows them while face.sing = { eyes, brow, mouth, cheek } is set; the pieces are baked
// when first shown. singMouth(open, shape) -> the key of the mouth to show (no new string is made: a table).
import { FZ } from './faces.js';

const Z = FZ;
export const LEVELS = 7;
/* One mouth: a rounded opening (three boxes: the middle taller than the sides), the upper teeth, the tongue, a lip line round it. */
function mouth(shape, k) { // k 0..1
  const W = shape === 'i' ? 0.27 + 0.13 * k : shape === 'e' ? 0.24 + 0.1 * k : shape === 'u' ? 0.1 + 0.03 * k : shape === 'o' ? 0.13 + 0.05 * k : 0.2 + 0.08 * k;
  const H = shape === 'i' ? 0.045 + 0.13 * k : shape === 'u' ? 0.07 + 0.14 * k : shape === 'e' ? 0.05 + 0.13 * k : shape === 'o' ? 0.08 + 0.17 * k : 0.05 + 0.24 * k;
  const top = 0.405 + (shape === 'o' || shape === 'u' ? 0.01 : 0) + 0.01 * k; const y = top - H / 2; const w1 = W * 0.7; const h2 = H * (shape === 'o' || shape === 'u' ? 0.72 : 0.68);
  const out = [
    [W + 0.05, h2 + 0.03, 0.022, 'mouth', 0, y, Z], [w1 + 0.05, H + 0.045, 0.022, 'mouth', 0, y, Z + 0.001], // the lips
    [W, h2, 0.026, 'mouthIn', 0, y, Z + 0.003], [w1, H, 0.026, 'mouthIn', 0, y, Z + 0.004]];
  if ((H > 0.11 && shape !== 'o' && shape !== 'u') || (shape === 'i' && H > 0.07)) out.push([w1 * 0.92, Math.min(0.045, H * 0.24), 0.028, 'eyeWhite', 0, top - Math.min(0.045, H * 0.24) / 2 - 0.004, Z + 0.006]);
  if (H > 0.12) out.push([w1 * 0.72, H * 0.3, 0.028, 'tongue', 0, y - H * 0.33, Z + 0.006]);
  return out;
}
export const SING_MOUTH = {
  rest: [[0.16, 0.035, 0.026, 'mouth', 0, 0.36, Z], [0.045, 0.045, 0.026, 'mouth', -0.095, 0.385, Z], [0.045, 0.045, 0.026, 'mouth', 0.095, 0.385, Z]], // a soft smile
  shut: [[0.13, 0.04, 0.026, 'mouth', 0, 0.375, Z]], // the lips together (a consonant)
  press: [[0.19, 0.055, 0.026, 'mouth', 0, 0.37, Z]], // m, b, p: pressed
  bite: [[0.2, 0.075, 0.026, 'mouth', 0, 0.36, Z], [0.14, 0.04, 0.03, 'eyeWhite', 0, 0.385, Z]], // f, v: the teeth on the lip
  breath: [[0.1, 0.055, 0.026, 'mouthIn', 0, 0.36, Z], [0.13, 0.025, 0.028, 'mouth', 0, 0.395, Z]],
};
const KEY = { a: [], e: [], i: [], o: [], u: [] };
for (const s of ['a', 'e', 'i', 'o', 'u']) for (let i = 0; i < LEVELS; i += 1) { const n = `${s}${i}`; SING_MOUTH[n] = mouth(s, i / (LEVELS - 1)); KEY[s].push(n); }
export function singMouth(open, shape, voiced = true, breath = false) {
  if (shape === 'm') return 'press'; if (shape === 'f') return 'bite'; if (open < 0.07) return breath ? 'breath' : voiced ? 'shut' : 'rest';
  return (KEY[shape] || KEY.a)[Math.min(LEVELS - 1, Math.round(open * (LEVELS - 1)))];
}

const ex = (s) => 0.31 * s;
const both = (fn) => [...fn(-1), ...fn(1)];
const glints = (s, dy, dx) => [[0.1, 0.12, 0.036, 'eyeWhite', ex(s) - 0.05 * s + dx, 0.7 + dy, Z], [0.06, 0.06, 0.036, 'eyeWhite', ex(s) + 0.07 * s + dx, 0.52 + dy, Z], [0.035, 0.035, 0.037, 'eyeWhite', ex(s) + 0.02 * s + dx, 0.47 + dy, Z]];
const lash = (s, y = 0.835) => [[0.34, 0.05, 0.035, 'eye', ex(s), y, Z], [0.08, 0.05, 0.035, 'eye', ex(s) + 0.19 * s, y - 0.025, Z, [0, 0, -0.5 * s]]];
const eyeAt = (dx, dy) => both((s) => [[0.3, 0.4, 0.03, 'eye', ex(s) + dx * 0.4, 0.63 + dy * 0.5, Z], [0.22, 0.2, 0.032, 'eyeIris', ex(s) + dx, 0.57 + dy, Z], ...glints(s, dy, dx), ...lash(s, 0.845 + dy * 0.4)]);
/** Eyes: open (three ways of looking), half shut (a picture or two on the way), softly closed (long lashes, a gentle curve down), smiling. */
export const SING_EYES = {
  open: eyeAt(0, 0.01), up: eyeAt(0, 0.05), left: eyeAt(0.035, 0.01), right: eyeAt(-0.035, 0.01), down: eyeAt(0, -0.03),
  half: both((s) => [[0.3, 0.2, 0.03, 'eye', ex(s), 0.54, Z], [0.22, 0.1, 0.032, 'eyeIris', ex(s), 0.52, Z], [0.08, 0.06, 0.036, 'eyeWhite', ex(s) - 0.05 * s, 0.58, Z], ...lash(s, 0.655)]),
  closed: both((s) => [[0.15, 0.045, 0.034, 'eye', ex(s), 0.525, Z], [0.1, 0.045, 0.034, 'eye', ex(s) - 0.11, 0.55, Z, [0, 0, -0.45]], [0.1, 0.045, 0.034, 'eye', ex(s) + 0.11, 0.55, Z, [0, 0, 0.45]],
    [0.028, 0.06, 0.034, 'eye', ex(s) + 0.15 * s, 0.5, Z, [0, 0, 0.6 * s]], [0.028, 0.06, 0.034, 'eye', ex(s) + 0.07 * s, 0.48, Z, [0, 0, 0.3 * s]]]),
  smile: both((s) => [[0.13, 0.05, 0.034, 'eye', ex(s), 0.67, Z], [0.11, 0.05, 0.034, 'eye', ex(s) - 0.1, 0.635, Z, [0, 0, 0.55]], [0.11, 0.05, 0.034, 'eye', ex(s) + 0.1, 0.635, Z, [0, 0, -0.55]]]),
};
SING_EYES.wink = [...SING_EYES.open.filter((b) => b[4] < 0), ...SING_EYES.smile.filter((b) => b[4] > 0)];
const brow = (tilt, y) => both((s) => [[0.24, 0.045, 0.035, 'brow', ex(s), y, Z + 0.05, [0, 0, tilt * s]]]);
/** Brows: at rest, raised at their inner ends (longing: a high or held note), up (bright), drawn (resolve). */
export const SING_BROW = { rest: brow(-0.07, 0.96), yearn: brow(-0.24, 0.985), up: brow(-0.09, 1.0), firm: brow(0.16, 0.92) };
const cheek = (w, h, y) => [[w, h, 0.025, 'blush', -0.43, y, Z], [w, h, 0.025, 'blush', 0.43, y, Z]];
export const SING_CHEEK = { soft: [[0.16, 0.08, 0.025, 'cheek', -0.43, 0.46, Z], [0.16, 0.08, 0.025, 'cheek', 0.43, 0.46, Z]], warm: cheek(0.2, 0.09, 0.47) };

/* ── The faces a script asks for (stage/src/song/script.js): eyes and brows over the singing mouth; `mouth` shows while no voice opens it (the lips stay in time). */
const look = (dx) => both((s) => [[0.3, 0.3, 0.03, 'eyeWhite', ex(s), 0.6, Z], [0.17, 0.26, 0.033, 'eye', ex(s) + dx, 0.6, Z], [0.06, 0.07, 0.036, 'eyeWhite', ex(s) + dx - 0.03, 0.66, Z], [0.34, 0.06, 0.036, 'eye', ex(s), 0.77, Z]]);
const line = (w, y, r, z = 0.003) => (s) => [[w, 0.05, 0.034, 'eye', ex(s), y, Z + z, [0, 0, r * s]]];
Object.assign(SING_EYES, {
  wide: both((s) => [[0.34, 0.42, 0.03, 'eye', ex(s), 0.62, Z], [0.28, 0.36, 0.033, 'eyeWhite', ex(s), 0.62, Z], [0.12, 0.14, 0.035, 'eye', ex(s), 0.61, Z], [0.045, 0.045, 0.038, 'eyeWhite', ex(s) - 0.025, 0.65, Z]]), // (shocked: small pupils in much white)
  slyL: look(0.07), slyR: look(-0.07), // (a look out of the corner of her eyes: to her left, to her right)
  flat: both((s) => [[0.3, 0.22, 0.03, 'eye', ex(s), 0.55, Z], [0.2, 0.12, 0.032, 'eyeIris', ex(s), 0.53, Z], [0.07, 0.06, 0.036, 'eyeWhite', ex(s) - 0.05 * s, 0.58, Z], [0.36, 0.07, 0.036, 'eye', ex(s), 0.68, Z]]), // (not amused)
  squeeze: both((s) => [...line(0.26, 0.655, -0.42)(s), ...line(0.26, 0.565, 0.42)(s)]), // (> <)
  sleepy: both((s) => [[0.28, 0.12, 0.03, 'eye', ex(s), 0.52, Z], [0.18, 0.06, 0.032, 'eyeIris', ex(s), 0.51, Z], [0.34, 0.07, 0.036, 'eye', ex(s), 0.6, Z, [0, 0, -0.12 * s]]]),
});
Object.assign(SING_BROW, { cross: brow(0.42, 0.9), worry: brow(-0.42, 1.0), high: brow(-0.05, 1.06), one: [...brow(0.2, 0.9).slice(0, 1), ...brow(-0.12, 1.07).slice(1)] });
Object.assign(SING_MOUTH, {
  pout: [[0.13, 0.05, 0.03, 'mouth', 0, 0.385, Z], [0.05, 0.05, 0.03, 'mouth', -0.08, 0.35, Z], [0.05, 0.05, 0.03, 'mouth', 0.08, 0.35, Z], [0.1, 0.03, 0.036, 'tongue', 0, 0.335, Z]],
  gasp: [[0.2, 0.24, 0.026, 'mouthIn', 0, 0.31, Z], [0.24, 0.03, 0.03, 'mouth', 0, 0.44, Z], [0.24, 0.03, 0.03, 'mouth', 0, 0.18, Z], [0.03, 0.26, 0.03, 'mouth', -0.11, 0.31, Z], [0.03, 0.26, 0.03, 'mouth', 0.11, 0.31, Z]],
  grin: [[0.4, 0.15, 0.026, 'mouthIn', 0, 0.35, Z], [0.38, 0.06, 0.03, 'eyeWhite', 0, 0.39, Z], [0.2, 0.05, 0.03, 'tongue', 0, 0.295, Z], [0.05, 0.05, 0.03, 'mouth', -0.21, 0.43, Z], [0.05, 0.05, 0.03, 'mouth', 0.21, 0.43, Z]],
  smirk: [[0.18, 0.04, 0.028, 'mouth', 0.01, 0.365, Z, [0, 0, 0.16]], [0.05, 0.06, 0.028, 'mouth', 0.11, 0.4, Z]],
  wave: [[0.08, 0.04, 0.028, 'mouth', -0.12, 0.36, Z, [0, 0, 0.5]], [0.08, 0.04, 0.028, 'mouth', -0.045, 0.36, Z, [0, 0, -0.5]], [0.08, 0.04, 0.028, 'mouth', 0.03, 0.36, Z, [0, 0, 0.5]], [0.08, 0.04, 0.028, 'mouth', 0.105, 0.36, Z, [0, 0, -0.5]]],
  yawn: [[0.26, 0.3, 0.026, 'mouthIn', 0, 0.28, Z], [0.3, 0.03, 0.03, 'mouth', 0, 0.44, Z], [0.16, 0.09, 0.03, 'tongue', 0, 0.18, Z]],
});
Object.assign(SING_CHEEK, { puff: cheek(0.26, 0.2, 0.42) });
export const SING_FACE = {
  happy: { eyes: 'smile', brow: 'up', mouth: 'grin' }, bright: { eyes: 'open', brow: 'high', mouth: 'grin' }, smug: { eyes: 'flat', brow: 'one', mouth: 'smirk' }, sly: { eyes: 'slyL', brow: 'one', mouth: 'smirk' }, sly_r: { eyes: 'slyR', brow: 'one', mouth: 'smirk' },
  look_l: { eyes: 'slyL', brow: 'worry', mouth: 'shut' }, look_r: { eyes: 'slyR', brow: 'worry', mouth: 'shut' }, cross: { eyes: 'open', brow: 'cross', mouth: 'pout' }, flat: { eyes: 'flat', brow: 'cross', mouth: 'pout' }, pout: { eyes: 'flat', brow: 'cross', mouth: 'pout', cheek: 'puff' },
  shock: { eyes: 'wide', brow: 'high', mouth: 'gasp' }, frozen: { eyes: 'wide', brow: 'worry', mouth: 'wave' }, wince: { eyes: 'squeeze', brow: 'cross', mouth: 'wave' }, sleepy: { eyes: 'sleepy', brow: 'worry', mouth: 'wave' }, yawn: { eyes: 'closed', brow: 'worry', mouth: 'yawn' }, asleep: { eyes: 'closed', brow: 'rest', mouth: 'breath' },
  worry: { eyes: 'open', brow: 'worry', mouth: 'wave' }, sorry: { eyes: 'down', brow: 'worry', mouth: 'wave' }, wink: { eyes: 'wink', brow: 'up', mouth: 'grin' }, calm: { eyes: 'closed', brow: 'yearn', mouth: 'rest' }, wow: { eyes: 'up', brow: 'high', mouth: 'gasp' }, love: { eyes: 'smile', brow: 'yearn', mouth: 'rest' },
};
