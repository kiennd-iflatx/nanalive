// What the pets do with their bodies and faces, as data. A pose is a list of channels (left out = 0 = standing at rest);
// the rig (pet.js) springs from one to the next, so any pose may follow any other without a snap.
//   body   x y z: the hips off their rest place (m); pitch (+ = nose down), roll, yaw (rad); bx by: the back's bend down / to its left
//   head   nx ny nz (neck) hx hy hz (head: + = down, to its left, tilted to its right ear up), hpy hpz: the head moved (m)
//   feet   FL FR HL HR + x y z p: a foot off its rest place (m; x: + = its left), p: the paw's tip (rad, + = toes down);
//          fb 1: the feet go with the body (in the air, on its side), else they stand on the ground
//   tail   tx: up, tc: curl per joint, ty: to its left    ears   ex: back, ez: up / out, ef: the tips
//   sq     taller (+) or flatter (-)
//   face   lu ld: upper / lower lid 0..1 shut, wk: the left eye more shut (a wink), px py: the pupils -1..1, ps: their size, es: the
//          eyeballs' size, br: brows up, bt: worried (+) or cross (-), jaw: open (rad), tg: tongue out 0..1, co: the mouth's corners up, ck: cheeks
// free: the paws are not planted (they slide out from under it as it lies down); slow / fast: how quickly it goes there (1 = usual).
export const CHANNELS = ['x', 'y', 'z', 'pitch', 'roll', 'yaw', 'bx', 'by', 'nx', 'ny', 'nz', 'hx', 'hy', 'hz', 'hpy', 'hpz',
  'FLx', 'FLy', 'FLz', 'FLp', 'FRx', 'FRy', 'FRz', 'FRp', 'HLx', 'HLy', 'HLz', 'HLp', 'HRx', 'HRy', 'HRz', 'HRp', 'fb', 'tx', 'tc', 'ty', 'ex', 'ez', 'ef', 'sq',
  'lu', 'ld', 'wk', 'px', 'py', 'ps', 'es', 'br', 'bt', 'jaw', 'tg', 'co', 'ck'];
export const FACE_FROM = CHANNELS.indexOf('lu');

const feet = (f, h = {}) => { const o = {}; for (const [k, v] of Object.entries(f)) { o[`FL${k}`] = v; o[`FR${k}`] = k === 'x' ? -v : v; } for (const [k, v] of Object.entries(h)) { o[`HL${k}`] = v; o[`HR${k}`] = k === 'x' ? -v : v; } return o; };

export const POSES = {
  dog: {
    stand: { c: {} },
    sit: { c: { y: -0.102, z: 0.035, pitch: -0.56, bx: 0.06, nx: 0.24, hx: 0.26, hpy: -0.02, ...feet({ z: -0.03 }, { z: 0.12, x: 0.06 }), tx: -0.3 } },
    lie: { free: true, c: { y: -0.112, ...feet({ z: 0.13, x: 0.02 }, { z: 0.05, x: 0.05 }), nx: -0.03, hpy: -0.05, hpz: 0.05 } },
    flop: { free: true, c: { y: -0.118, sq: -0.1, ...feet({ z: 0.1, x: 0.15 }, { z: -0.13, x: 0.075, p: 0.9, y: 0.014 }), hpy: -0.146, hpz: 0.13, hx: 0, tx: -0.5, tc: 0.15 } }, // (the belly flop: the hind legs out behind, the chin on the ground)
    sleep: { free: true, slow: 0.5, c: { y: -0.118, by: 0.5, sq: -0.06, ...feet({ z: 0.09, x: 0.12 }, { z: 0.03, x: 0.07 }), ny: 0.3, hpy: -0.138, hpz: 0.1, hz: 0.16, hx: 0.0, tx: -0.4 } },
    side: { free: true, c: { fb: 1, y: -0.058, roll: 1.36, hz: -0.24, FLy: 0.02, FLz: 0.05, FRz: 0.1, HLz: -0.04, HRz: 0.02, tx: 0.2 } }, // (over on its side, the legs in the air)
    bow: { c: { y: 0.012, pitch: 0.34, bx: 0.05, ...feet({ z: 0.1, x: 0.03 }, { z: -0.02 }), nx: -0.2, hx: -0.2, tx: 0.3 } },
    stretch: { c: { y: 0.015, pitch: 0.36, bx: 0.1, ...feet({ z: 0.13, x: 0.02 }, { z: -0.05 }), nx: -0.3, hx: -0.28, tx: 0.45, ex: 0.3 } },
    scratch: { c: { y: -0.098, z: 0.02, x: -0.02, pitch: -0.42, roll: -0.12, by: 0.3, nx: 0.12, ny: 0.25, hx: 0.2, hz: -0.42, ...feet({ z: -0.03 }), HRz: 0.08, HRx: -0.05, HLy: 0.235, HLz: 0.2, HLx: 0.155, HLp: 0.5 } },
    petted: { c: { y: -0.102, z: 0.035, pitch: -0.56, nx: 0.08, hx: -0.02, hz: 0.2, hpy: 0.0, ...feet({ z: -0.035 }, { z: 0.085, x: 0.04 }), tx: -0.1, ex: 0.45, ez: -0.2 } },
    eat: { c: { y: -0.03, pitch: 0.2, nx: 0.1, hx: 0.04, hpy: -0.066, hpz: 0.07, ...feet({ x: 0.03, z: -0.02 }), tx: 0.15 } },
    crouch: { fast: 2, c: { y: -0.055, pitch: 0.04, hpy: -0.03, ex: 0.4 } },
    growl: { c: { y: -0.03, pitch: 0.14, nx: 0.05, hx: -0.12, hpy: -0.05, ...feet({ z: 0.05, x: 0.03 }), tx: 0.35, ex: 0.4 } },
    leap: { free: true, fast: 2.2, c: { fb: 1, pitch: -0.28, ...feet({ z: 0.1, y: 0.05, p: 0.5 }, { z: -0.1, y: 0.02, p: 1.0 }), hx: 0.15, ex: 0.4 } },
    fall: { free: true, fast: 2.2, c: { fb: 1, pitch: 0.2, ...feet({ z: 0.06, y: 0.075, p: -0.2 }, { z: 0.03, y: 0.06, p: 0.6 }), hx: -0.15, ez: 0.6 } },
    splay: { free: true, fast: 2.5, c: { fb: 1, ...feet({ z: 0.1, x: 0.1, y: 0.07, p: 0.4 }, { z: -0.1, x: 0.1, y: 0.07, p: 0.4 }), hx: -0.1, ez: 0.9 } },
  },
  cat: {
    stand: { c: { tx: 0.5, tc: 0.12 } },
    sit: { c: { y: -0.069, z: 0.035, pitch: -0.66, bx: 0.08, nx: 0.26, hx: 0.32, hpy: -0.012, ...feet({ z: -0.055, x: -0.014 }, { z: 0.1, x: 0.022 }), tx: 0.04, tc: 0.17, ty: 0.36 } },
    lie: { free: true, c: { y: -0.083, ...feet({ z: -0.015, x: -0.02 }, { z: 0.04, x: 0.0 }), nx: 0.02, hpy: -0.045, hpz: 0.015, tx: -0.5, tc: 0.14, ty: 0.55 } }, // (the loaf: the paws tucked in)
    sleep: { free: true, slow: 0.5, c: { y: -0.083, by: 0.85, sq: -0.05, ...feet({ z: 0.0, x: -0.02 }, { z: 0.06, x: 0.0 }), ny: 0.3, hy: 0.1, hpy: -0.118, hpz: 0.06, hz: 0.16, hx: 0.04, tx: -0.5, tc: 0.14, ty: 0.65, ex: 0.2 } }, // (curled round)
    flop: { free: true, c: { y: -0.083, ...feet({ z: 0.1, x: 0.04 }, { z: -0.08, x: 0.04 }), hpy: -0.12, hpz: 0.08, tx: -0.42, tc: 0.13 } },
    bow: { c: { y: 0.024, pitch: 0.36, ...feet({ z: 0.09 }, { z: -0.03 }), nx: -0.25, hx: -0.2, tx: 0.8 } },
    stretch: { c: { y: 0.042, pitch: 0.38, bx: 0.15, ...feet({ z: 0.13 }, { z: -0.05 }), nx: -0.3, hx: -0.32, tx: 0.9, tc: 0.1, ex: 0.25 } },
    arch: { fast: 1.8, c: { y: 0.055, pitch: -0.72, bx: 1.5, ...feet({ z: -0.075 }, { z: 0.075 }), nx: -0.25, hx: -0.4, hpy: -0.03, tx: 1.3, tc: 0.08, ex: 0.7, ez: -0.3 } },
    lick: { c: { y: -0.069, z: 0.035, pitch: -0.62, bx: 0.1, nx: 0.3, hx: 0.36, ny: 0.12, hz: -0.14, hpy: -0.012, FLz: 0.17, FLy: 0.215, FLx: -0.03, FLp: 0.9, FRz: -0.045, FRx: 0.02, HLz: 0.075, HRz: 0.075, HLx: 0.02, HRx: -0.02, tx: -0.03, tc: 0.17, ty: 0.36 } },
    scratch: { c: { y: -0.059, z: 0.02, x: -0.015, pitch: -0.46, roll: -0.12, by: 0.3, nx: 0.12, ny: 0.25, hx: 0.22, hz: -0.42, ...feet({ z: -0.045 }), HRz: 0.075, HRx: -0.03, HLy: 0.22, HLz: 0.19, HLx: 0.125, HLp: 0.5, tx: -0.25, tc: 0.2, ty: -0.3 } },
    petted: { c: { y: -0.069, z: 0.035, pitch: -0.62, nx: 0.06, hx: 0.0, hz: 0.24, ...feet({ z: -0.055, x: -0.014 }, { z: 0.075, x: 0.02 }), tx: 0.9, tc: 0.1, ex: 0.3, ez: -0.15 } },
    eat: { c: { y: -0.022, pitch: 0.2, nx: 0.16, hx: 0.08, hpy: -0.075, hpz: 0.055, ...feet({ x: 0.02 }), tx: 0.1, ty: 0.3 } },
    crouch: { fast: 2, c: { y: -0.05, pitch: 0.05, hpy: -0.02, tx: 0.2 } },
    push: { c: { y: -0.069, z: 0.035, pitch: -0.52, bx: 0.06, nx: 0.24, hx: 0.32, ...feet({ z: -0.055, x: -0.014 }, { z: 0.1, x: 0.02 }), FLy: 0.075, FLz: 0.125, FLx: 0.02, FLp: -0.25, tx: -0.2, tc: 0.19, ty: 0.36 } },
    leap: { free: true, fast: 2.2, c: { fb: 1, pitch: -0.3, ...feet({ z: 0.1, y: 0.04, p: 0.4 }, { z: -0.1, y: 0.02, p: 1.0 }), hx: 0.15, tx: 0.2 } },
    fall: { free: true, fast: 2.2, c: { fb: 1, pitch: 0.24, ...feet({ z: 0.06, y: 0.085, p: -0.2 }, { z: 0.03, y: 0.05, p: 0.5 }), hx: -0.2, tx: 1.0 } },
    splay: { free: true, fast: 2.5, c: { fb: 1, ...feet({ z: 0.1, x: 0.09, y: 0.06, p: 0.4 }, { z: -0.1, x: 0.09, y: 0.06, p: 0.4 }), hx: -0.1, tx: 1.2, ez: 0.3 } },
    side: { free: true, c: { fb: 1, y: -0.066, roll: 1.33, hz: -0.46, tx: 0.1 } },
  },
};

/** The faces. `px` of the pug: its eyes look apart anyway (looks.js). */
export const FACES = {
  dog: {
    neutral: { lu: 0.02, tg: 0.75, jaw: 0.1, co: 0.2 },
    happy: { lu: 0.02, ld: 0.1, tg: 1, jaw: 0.34, co: 0.9, br: 0.5, ck: 0.2 }, // (the goofy grin of the owner's picture)
    astonished: { es: 0.2, ps: -0.32, br: 1.1, bt: 0.6, jaw: 0.42, tg: 0, co: -0.3 },
    sulky: { lu: 0.42, bt: -0.8, br: -0.6, py: -0.5, tg: 0, jaw: 0, co: -1 },
    sideeye: { lu: 0.3, px: 1, br: 0.2, bt: 0.3, tg: 0, jaw: 0, co: -0.3 },
    sleepy: { lu: 0.66, br: 0.2, bt: 0.5, tg: 0.5, jaw: 0.06, co: 0 },
    closed: { lu: 1, br: 0, bt: 0.3, tg: 0.45, jaw: 0.05, co: 0.3 },
    blep: { lu: 0.04, tg: 0.8, jaw: 0.02, co: 0.4, br: 0.2 },
    squint: { lu: 0.55, ld: 0.75, tg: 0.9, jaw: 0.2, co: 1, br: 0.4, bt: 0.5, ck: 0.4 },
    pant: { lu: 0.4, ld: 0.2, bt: 0.8, br: 0.3, tg: 1.15, jaw: 0.42, co: 0.3 },
    cross: { lu: 0.24, bt: -1, br: -0.8, ps: -0.1, tg: 0, jaw: 0.1, co: -0.8 },
    dizzy: { lu: 0.1, es: 0.12, ps: -0.25, bt: 0.8, br: 0.7, tg: 1.1, jaw: 0.3, co: 0.2 },
    puzzled: { lu: 0.0, es: 0.08, br: 0.8, bt: 0.9, tg: 0.35, jaw: 0.0, co: 0 },
  },
  cat: {
    neutral: { lu: 0.1, tg: 0, jaw: 0, co: 0 },
    happy: { lu: 0.1, ld: 0.45, jaw: 0.12, co: 0.8, br: 0.4 },
    astonished: { es: 0.14, ps: -0.3, br: 1.2, jaw: 0.5, tg: 0.75, lu: 0.0 }, // (the owner's picture: the shocked flat face, the tongue)
    sulky: { lu: 0.44, br: -0.8, bt: -0.9, co: -1 },
    sideeye: { lu: 0.36, px: 1, bt: -0.3, br: 0.1, co: -0.4 },
    sleepy: { lu: 0.66, ld: 0.1 },
    closed: { lu: 1, ld: 0.0, co: 0.3 },
    blep: { lu: 0.1, tg: 0.7, jaw: 0.06 },
    squint: { lu: 0.62, ld: 0.7, co: 1, br: 0.3, ck: 0.3 },
    pant: { lu: 0.3, jaw: 0.4, tg: 0.8 },
    cross: { lu: 0.26, bt: -1, br: -0.9, ps: -0.25, jaw: 0.42, co: -1 },
    dizzy: { es: 0.08, ps: -0.3, br: 0.8, jaw: 0.3, tg: 0.4 },
    puzzled: { es: 0.05, br: 0.8, ps: 0.1 },
    judge: { lu: 0.5, bt: -0.4, br: -0.2, co: -0.6 },
  },
};
export const FACE_NAMES = ['neutral', 'happy', 'astonished', 'sulky', 'sideeye', 'sleepy', 'closed', 'blep', 'squint'];

/** Compiled for the rig: { pose name: { v: Float64Array, free, rate } }, { face name: Float64Array (from FACE_FROM on) }. */
export function compile(kind) {
  const at = Object.fromEntries(CHANNELS.map((c, i) => [c, i])); const fill = (o, from = 0) => { const v = new Float64Array(CHANNELS.length - from); for (const [k, x] of Object.entries(o)) { if (!(k in at)) throw new Error(`no channel ${k}`); v[at[k] - from] = x; } return v; };
  const poses = {}; for (const [n, p] of Object.entries(POSES[kind])) poses[n] = { name: n, v: fill(p.c), free: !!p.free, rate: (p.fast || 1) * (p.slow || 1) };
  const faces = {}; for (const [n, f] of Object.entries(FACES[kind])) faces[n] = fill(f, FACE_FROM);
  return { poses, faces, at };
}
