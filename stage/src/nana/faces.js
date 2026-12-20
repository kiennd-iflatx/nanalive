// Nana's faces as DATA: thin boxes on the front of the head ([w, h, d, colour, x, y, z, rot?], x across the face,
// y up from the head's bottom, z = FZ the face plate). A face = eyes + mouth + extras (cheeks, blush, tears, zZ…), so
// the mouth can move while she talks (talk frames) and the eyes can blink, whatever the mood.
// Source: the eye, glint, lash, line and mood pieces are the game's face kit
// (app/game-copy/client/src/game/characters/face-kit.js, nana.js FACES), copied; new here: smile, laugh, think,
// surprised, focus, wink, shy, the talk frames, zZ and sparkles.

export const FZ = 0.632;
const ex = (s) => 0.31 * s;
const Z = FZ;

// ---- eyes ----
// (round 2: bigger eyes as expressions.png: a dark rim, a lighter brown iris in the lower half, two glints, a lash line
// on top with a flick at the outer corner; and brows in every face)
const eye = (s, y = 0.62) => [0.3, 0.4, 0.03, 'eye', ex(s), y, Z];
const iris = (s, y = 0.56) => [0.22, 0.2, 0.032, 'eyeIris', ex(s), y, Z];
const glints = (s, dy = 0, dx = 0) => [[0.1, 0.12, 0.036, 'eyeWhite', ex(s) - 0.05 * s + dx, 0.7 + dy, Z], [0.06, 0.06, 0.036, 'eyeWhite', ex(s) + 0.07 * s + dx, 0.52 + dy, Z]];
const lash = (s) => [[0.34, 0.05, 0.035, 'eye', ex(s), 0.835, Z], [0.08, 0.05, 0.035, 'eye', ex(s) + 0.19 * s, 0.81, Z, [0, 0, -0.5 * s]]];
const line = (s, y = 0.6) => [[0.26, 0.04, 0.034, 'eye', ex(s), y, Z + 0.004], [0.05, 0.05, 0.034, 'eye', ex(s) + 0.15 * s, y - 0.04, Z + 0.004]];
const arch = (s, y = 0.62) => [[0.1, 0.05, 0.03, 'eye', ex(s) - 0.075, y, Z], [0.1, 0.05, 0.03, 'eye', ex(s), y + 0.05, Z], [0.1, 0.05, 0.03, 'eye', ex(s) + 0.075, y, Z]];
const narrow = (s) => [[0.28, 0.2, 0.03, 'eye', ex(s), 0.6, Z], [0.2, 0.1, 0.032, 'eyeIris', ex(s), 0.56, Z], [0.07, 0.07, 0.036, 'eyeWhite', ex(s) - 0.05 * s, 0.64, Z]];
const brow = (s, tilt, y = 0.94) => [[0.24, 0.045, 0.035, 'brow', ex(s), y, Z + 0.05, [0, 0, tilt * s]]];
const heart = (s) => [[0.12, 0.1, 0.03, 'heart', ex(s) - 0.06, 0.7, Z], [0.12, 0.1, 0.03, 'heart', ex(s) + 0.06, 0.7, Z],
  [0.24, 0.08, 0.03, 'heart', ex(s), 0.63, Z], [0.14, 0.06, 0.03, 'heart', ex(s), 0.56, Z], [0.06, 0.05, 0.03, 'heart', ex(s), 0.515, Z],
  [0.05, 0.05, 0.036, 'heartLight', ex(s) - 0.08, 0.71, Z]];
const wide = (s) => [[0.28, 0.36, 0.03, 'eyeWhite', ex(s), 0.63, Z], [0.13, 0.16, 0.034, 'eye', ex(s), 0.62, Z], [0.05, 0.05, 0.038, 'eyeWhite', ex(s) - 0.03, 0.66, Z],
  [0.3, 0.04, 0.034, 'eye', ex(s), 0.83, Z]];
const open = (s, y = 0.62, dy = 0, dx = 0) => [eye(s, y), iris(s, y - 0.06), ...glints(s, dy, dx), ...lash(s)];

// ---- mouths ----
const smile = [[0.14, 0.035, 0.026, 'mouth', 0, 0.36, Z], [0.045, 0.045, 0.026, 'mouth', -0.085, 0.395, Z], [0.045, 0.045, 0.026, 'mouth', 0.085, 0.395, Z]];
const bigSmile = [[0.2, 0.04, 0.026, 'mouth', 0, 0.35, Z], [0.05, 0.05, 0.026, 'mouth', -0.12, 0.39, Z], [0.05, 0.05, 0.026, 'mouth', 0.12, 0.39, Z]];
const openMouth = (y, w, h) => [[w, h, 0.026, 'mouthIn', 0, y, Z], [w + 0.04, 0.035, 0.03, 'mouth', 0, y + h / 2, Z], [w * 0.6, h * 0.35, 0.03, 'tongue', 0, y - h * 0.3, Z]];
const flat = [[0.16, 0.035, 0.026, 'mouth', 0, 0.37, Z]];
const small = [[0.08, 0.035, 0.026, 'mouth', 0.03, 0.37, Z]];
const oh = [[0.1, 0.12, 0.026, 'mouthIn', 0, 0.35, Z], [0.14, 0.03, 0.03, 'mouth', 0, 0.42, Z], [0.14, 0.03, 0.03, 'mouth', 0, 0.28, Z]];
const frown = [[0.14, 0.035, 0.026, 'mouth', 0, 0.37, Z], [0.045, 0.045, 0.026, 'mouth', -0.085, 0.335, Z], [0.045, 0.045, 0.026, 'mouth', 0.085, 0.335, Z]];
const pout = [[0.1, 0.04, 0.026, 'mouth', -0.02, 0.37, Z], [0.05, 0.04, 0.026, 'mouth', 0.05, 0.345, Z], [0.05, 0.04, 0.026, 'mouth', -0.08, 0.345, Z]];
const wobble = [[0.22, 0.1, 0.026, 'mouthIn', 0, 0.32, Z], [0.08, 0.04, 0.03, 'mouth', -0.08, 0.38, Z], [0.08, 0.04, 0.03, 'mouth', 0.06, 0.365, Z], [0.06, 0.035, 0.03, 'mouth', 0.12, 0.38, Z]];
const sleepyO = [[0.08, 0.08, 0.026, 'mouthIn', 0.02, 0.35, Z], [0.1, 0.025, 0.028, 'mouth', 0.02, 0.4, Z]];

// the talk frames: the mouth of any mood is swapped for these while she talks (closed = the mood's own mouth)
export const TALK = [openMouth(0.34, 0.12, 0.06), openMouth(0.33, 0.16, 0.11), [[0.12, 0.05, 0.026, 'mouthIn', 0, 0.35, Z], [0.14, 0.03, 0.03, 'mouth', 0, 0.38, Z]]];

// ---- extras ----
const cheeks = (y = 0.45) => [[0.16, 0.08, 0.025, 'cheek', -0.43, y, Z], [0.16, 0.08, 0.025, 'cheek', 0.43, y, Z]];
const blush = (y = 0.47) => [[0.22, 0.1, 0.025, 'blush', -0.42, y, Z], [0.22, 0.1, 0.025, 'blush', 0.42, y, Z],
  ...[-0.48, -0.4, 0.36, 0.44].map((x) => [0.03, 0.08, 0.027, 'mouthIn', x, y, Z + 0.002, [0, 0, 0.5]])];
const tears = () => [-1, 1].flatMap((s) => [[0.06, 0.2, 0.03, 'tear', ex(s) + 0.07 * s, 0.42, Z], [0.08, 0.06, 0.03, 'tear', ex(s) + 0.07 * s, 0.31, Z]]);
const sweat = [[0.06, 0.1, 0.03, 'tear', 0.47, 0.55, Z], [0.04, 0.05, 0.03, 'tear', 0.47, 0.62, Z]];
// a music note ♪ (brain-requests2: notes rise while she hums, nana.js): a head, a stem, a flag
export const NOTE = [[0.15, 0.11, 0.05, 'zz', 0, 0, 0.2, [0, 0, 0.45]], [0.035, 0.3, 0.05, 'zz', 0.065, 0.15, 0.2], [0.13, 0.04, 0.05, 'zz', 0.12, 0.28, 0.2, [0, 0, -0.6]]];
export const ZZ = [ // a "zZ" beside the head
  [0.16, 0.035, 0.04, 'zz', 0.92, 1.12, 0.2], [0.16, 0.035, 0.04, 'zz', 0.92, 0.98, 0.2], [0.2, 0.035, 0.04, 'zz', 0.92, 1.05, 0.2, [0, 0, 0.75]],
  [0.24, 0.05, 0.05, 'zz', 1.12, 1.44, 0.2], [0.24, 0.05, 0.05, 'zz', 1.12, 1.24, 0.2], [0.3, 0.05, 0.05, 'zz', 1.12, 1.34, 0.2, [0, 0, 0.75]]];
const sparkles = [[0.08, 0.08, 0.03, 'sparkle', -0.86, 0.86, 0.3, [0, 0, 0.785]], [0.06, 0.06, 0.03, 'sparkle', 0.88, 0.7, 0.3, [0, 0, 0.785]], [0.05, 0.05, 0.03, 'sparkle', -0.9, 0.62, 0.3, [0, 0, 0.785]]];
const thinkDots = [[0.07, 0.07, 0.07, 'eyeWhite', 0.78, 1.18, 0.3], [0.1, 0.1, 0.1, 'eyeWhite', 0.92, 1.34, 0.3], [0.13, 0.13, 0.13, 'eyeWhite', 1.08, 1.52, 0.3]];

const both = (fn) => [...fn(-1), ...fn(1)];
const pair = (fn) => [fn(-1), fn(1)];

// blink: true = the eyes are open, so they blink now and then
export const FACES = {
  neutral: { eyes: both(open), mouth: smile, extra: cheeks(), blink: true },
  smile: { eyes: both((s) => open(s, 0.64)), mouth: bigSmile, extra: [...cheeks(0.46)], blink: true },          // mỉm cười
  happy: { eyes: both((s) => arch(s)), mouth: bigSmile, extra: blush(), blink: false },                           // vui
  laugh: { eyes: both((s) => arch(s)), mouth: openMouth(0.3, 0.26, 0.15), extra: [...blush(), ...sparkles], blink: false }, // cười tươi
  think: { eyes: both((s) => open(s, 0.66, 0.03, 0.04)), mouth: small, extra: [...brow(-1, -0.1, 0.95), ...brow(1, 0.12, 0.92), ...cheeks(), ...thinkDots], blink: true }, // nghĩ
  surprised: { eyes: both(wide), mouth: oh, extra: [...brow(-1, 0, 0.98), ...brow(1, 0, 0.98), ...cheeks()], blink: false }, // ngạc nhiên
  sad: { eyes: both((s) => [eye(s, 0.62), ...glints(s, -0.03)]), mouth: frown, extra: [...brow(-1, -0.22), ...brow(1, -0.22), ...tears(), ...cheeks(0.44)], blink: true }, // buồn
  sleepy: { eyes: both((s) => line(s, 0.56)), mouth: sleepyO, extra: [...cheeks(0.44), ...ZZ], asleepExtra: cheeks(0.44), blink: false },  // ngủ zZ (asleep: the zZ rise by themselves, nana.js)
  focus: { eyes: both(narrow), mouth: flat, extra: [...brow(-1, 0.08, 0.88), ...brow(1, 0.08, 0.88), ...cheeks()], blink: true }, // tập trung
  wink: { eyes: [...open(-1), ...arch(1)], mouth: bigSmile, extra: [...blush(), sparkles[1]], blink: false },    // nháy mắt
  talk: { eyes: both(open), mouth: TALK[1], extra: cheeks(), blink: true, talking: true },                        // nói
  love: { eyes: both(heart), mouth: openMouth(0.33, 0.2, 0.1), extra: blush(0.46), blink: false },
  angry: { eyes: both(narrow), mouth: pout, extra: [...brow(-1, 0.25), ...brow(1, 0.25), ...cheeks(0.44)], blink: true },
  scared: { eyes: both(wide), mouth: wobble, extra: [...brow(-1, -0.18), ...brow(1, -0.18), ...sweat], blink: false },
  shy: { eyes: both((s) => open(s, 0.62, -0.03)), mouth: small, extra: [...blush(0.46)], blink: true },
  hum: { eyes: both((s) => line(s, 0.58)), mouth: sleepyO, extra: [...blush(0.46)], blink: false, hum: true },    // ngân nga: mắt nhắm, miệng tròn (brain-requests2)
};
void pair;
for (const f of Object.values(FACES)) {
  if (!f.extra.some((b) => b[3] === 'brow')) f.extra = [...f.extra, ...brow(-1, 0.06, 0.95), ...brow(1, 0.06, 0.95)];
}

// The eyes of a blink (any mood with open eyes): shut to a line.
export const BLINK_EYES = both((s) => line(s, 0.6));

// Names the brain and the game use for faces -> ours (the brain's vocab: neutral happy angry sad love scared sleepy).
export const FACE_ALIAS = { vui: 'happy', 'cười': 'laugh', 'cười tươi': 'laugh', 'thương': 'love', 'giận': 'angry', 'sợ': 'scared', 'ngượng': 'shy', 'bình thường': 'neutral', 'mỉm cười': 'smile', 'nghĩ': 'think', 'ngạc nhiên': 'surprised', 'buồn': 'sad', 'ngủ': 'sleepy', 'tập trung': 'focus', 'nháy mắt': 'wink', 'nói': 'talk' };
export const faceName = (n) => (FACES[n] ? n : FACES[FACE_ALIAS[n]] ? FACE_ALIAS[n] : 'neutral');
