// What a standing baby beast does with its body and face, as data shared by all of them. A pose is a list of channels (left
// out = 0 = standing at rest); the rig (beast.js) springs from one to the next. The hands go to the beast's own points
// (its data: points.mouth, .eye, .belly…), so a pose fits a beast of any measure.
//   body   x y z: the hips off their rest place (m); pitch (+ = nose down), roll, yaw; bx (bent forward) by (turned) bz (to its left side)
//   head   nx ny nz (neck) hx hy hz (head: + = down, to its left, its right ear up); hpy hpz: the head moved (m)
//   feet   LFx y z p, RF…: a foot off its place (m; p: rad, + = toes down); fb 1: the feet go with the body
//   hands  LHx y z: the wrist off its rest point; LHh 1: with the head, LHg 1: on the ground, else with the chest; LHa 1: laid flat, the
//          fingers up (r: turned inward, p: bent toward the face, w: round itself), else as the forearm goes; LHe: the elbow out; LHs: the fingers spread (-: one finger points)
//   wings  wu: up (rad), wf: folded back (rad)   tail  tx: up, tc: curl per link, ty: to its left   ears  ex: drooped (+), perked (-)
//   sq     taller (+), flatter (-)
//   face   lu ld: upper / lower lid shut 0..1, wk: the left eye more, px py: the pupils, cx: crossed, ps: their size, es: the eyes' size, br: brows
//          up, bt: worried (+) or cross (-), jaw: open (rad), co: the mouth's corners up, ck: the cheeks puffed, bl: the deep blush 0..1,
//          te: water in the eyes 0..1, dr: tears that fall 0..1, nt: the nose up, lv: hearts in the eyes 0..1
export const CHANNELS = ['x', 'y', 'z', 'pitch', 'roll', 'yaw', 'bx', 'by', 'bz', 'nx', 'ny', 'nz', 'hx', 'hy', 'hz', 'hpy', 'hpz',
  'LFx', 'LFy', 'LFz', 'LFp', 'RFx', 'RFy', 'RFz', 'RFp', 'fb',
  'LHx', 'LHy', 'LHz', 'LHh', 'LHg', 'LHa', 'LHr', 'LHp', 'LHw', 'LHe', 'LHs', 'RHx', 'RHy', 'RHz', 'RHh', 'RHg', 'RHa', 'RHr', 'RHp', 'RHw', 'RHe', 'RHs',
  'wu', 'wf', 'tx', 'tc', 'ty', 'ex', 'sq',
  'lu', 'ld', 'wk', 'px', 'py', 'cx', 'ps', 'es', 'br', 'bt', 'jaw', 'co', 'ck', 'bl', 'te', 'dr', 'nt', 'lv'];
export const C = Object.fromEntries(CHANNELS.map((c, i) => [c, i]));
export const FACE_FROM = C.lu;

const feet = (f) => { const o = {}; for (const [k, v] of Object.entries(f)) { o[`LF${k}`] = v; o[`RF${k}`] = k === 'x' ? -v : v; } return o; };
/** hand(point, [dx, dy, dz], { a, r, p, w, e, s }): the wrist to a point of the beast (dx: + = outward) or to ['ground', x, y, z]. */
const L = (point, d = [0, 0, 0], o = {}) => ({ side: 'L', point, d, o }); const R = (point, d = [0, 0, 0], o = {}) => ({ side: 'R', point, d, o });
const two = (point, d, o) => [L(point, d, o), R(point, d, o)];

// k: a size of the beast against the first one (its hips' height / 0.165), so that its rump meets the ground
export const POSES = (k) => ({
  stand: { c: { ty: 0.13 } },
  sit: { free: true, low: true, hands: two('belly', [0.02, -0.035, 0.02]), c: { y: -0.077 * k, z: -0.02, pitch: -0.1, bx: 0.08, hx: 0.03, ...feet({ x: 0.035, z: 0.125 * k, y: 0.018, p: -1.05 }), ty: 0.2, tx: 0.1 } },
  lie: { free: true, low: true, slow: 0.85, hands: two('ground', [0.145, 0.03, 0.27], { g: 1, e: 0.6 }), c: { y: -0.032 * k, z: -0.1, pitch: 1.24, bx: 0.14, nx: -0.8, hx: -0.55, hpy: -0.138, hpz: 0.03, ...feet({ x: 0.03, z: -0.17, y: 0.012, p: 0.95 }), tx: -0.75, ty: 0.2, wf: 0.3 } },
  sleep: { free: true, low: true, slow: 0.55, hands: [L('ground', [0.12, 0.028, 0.24], { g: 1, e: 0.6 }), R('ground', [0.15, 0.028, 0.2], { g: 1, e: 0.6 })], c: { y: -0.034 * k, z: -0.1, pitch: 1.26, bx: 0.14, by: 0.12, nx: -0.8, hx: -0.52, hy: 0.1, hz: 0.02, hpy: -0.115, hpz: 0.03, ...feet({ x: 0.03, z: -0.165, y: 0.012, p: 0.95 }), tx: -0.75, ty: 0.38, ex: 0.7, wf: 0.65, wu: -0.35 } },
  crouch: { fast: 1.25, hands: two('side', [-0.02, 0.0, -0.06]), c: { y: -0.042 * k, pitch: 0.16, bx: 0.14, hx: -0.18, wu: -0.3, tx: 0.2, sq: -0.05 } },
  leap: { free: true, fast: 2.2, hands: two('wave', [-0.02, -0.04, 0.02], { e: 0.6, s: 0.6 }), c: { fb: 1, pitch: -0.08, ...feet({ x: 0.03, y: 0.015, z: -0.03, p: 0.7 }), hx: -0.1, wu: 0.5, wf: -0.25, tx: -0.2, ex: 0.4 } },
  wave: { hands: [R('wave', [0, 0.02, 0], { a: 1, r: -0.15, e: 0.6, s: 0.8 }), L('rest')], osc: [['RHx', 0.032, 2.1], ['RHr', 0.42, 2.1]], c: { roll: 0.05, hz: 0.12, bz: -0.06, ty: 0.3, wu: 0.15 } },
  hide: { hands: two('eye', [0, 0.03, 0.002], { a: 1, r: 0.12, e: 0.35 }), c: { nx: 0.14, hx: 0.12, bx: 0.12, hpy: -0.012, y: -0.01, ex: 0.75, wf: 0.45, wu: -0.35, tx: -0.1, lu: 0.4, ...feet({ x: -0.012 }) } }, // (the face in his hands)
  peek: { hands: two('eye', [0.004, -0.016, 0.004], { a: 1, r: 0.08, e: 0.35, s: 1 }), c: { nx: 0.06, hx: 0.06, bx: 0.08, hpy: -0.012, y: -0.008, ex: 0.4, wf: 0.35, wu: -0.2 } }, // (the same, through his spread fingers)
  point: { hands: [R('front', [0.13, 0.05, -0.02], { e: 0.3, s: -1 }), L('hip', [-0.02, 0, 0.01], { e: 1 })], c: { by: -0.2, hy: -0.15, bx: 0.03, wu: 0.2, ty: 0.25 } },
  clap: { hands: two('front', [-0.035, -0.01, -0.005], { a: 1, w: 0.75, r: 0, e: 0.7 }), osc: [['LHx', 0.024, 2.7], ['RHx', -0.024, 2.7], ['y', 0.005, 2.7]], c: { hx: -0.05, wu: 0.3, ex: -0.2 } },
  carry: { hands: two('front', [0.025, -0.06, -0.01], { p: -0.35, e: 0.3 }), c: { pitch: -0.05, bx: -0.05, hx: 0.06 } }, // (something in both arms: carryAt says where)
  bottom: { free: true, low: true, fast: 1.15, hands: two('ground', [0.19, 0.035, -0.09], { g: 1, e: 0.5, s: 0.8 }), c: { y: -0.069 * k, z: -0.03, pitch: -0.3, bx: 0.1, nx: 0.05, hx: 0.12, ...feet({ x: 0.06, z: 0.12 * k, y: 0.055, p: -1.15 }), tx: 0.25, ty: 0.2, wu: 0.4, ex: 0.3 } },
  tickle: { hands: two('chest', [0.03, 0.02, 0.02], { s: 0.4 }), c: { hx: -0.1, nx: -0.03, hpz: 0.0, wu: 0.1, ex: -0.1 } },
  inhale: { fast: 1.3, hands: two('wave', [-0.045, -0.035, -0.05], { e: 0.6, s: 0.7 }), c: { pitch: -0.1, bx: -0.14, nx: -0.2, hx: -0.26, hpz: -0.012, y: 0.0, wu: 0.75, wf: -0.35, tx: 0.35, ex: -0.45, sq: 0.07 } },
  choo: { free: true, fast: 1.5, hands: two('side', [0.015, 0.05, -0.1], { e: 0.3, s: 1 }), c: { fb: 0.6, pitch: 0.12, bx: 0.24, nx: 0.12, hx: 0.05, hpz: 0.025, y: -0.02, ...feet({ x: 0.03, z: 0.05, y: 0.012, p: -0.35 }), wu: 0.95, wf: 0.55, tx: 0.5, ex: 1, sq: -0.07 } },
  stagger: { fast: 1.5, hands: two('side', [0.03, 0.07, -0.02], { e: 0.6, s: 1 }), c: { y: -0.02, pitch: -0.1, bx: -0.03, hx: 0.1, wu: 0.55, ex: -0.3, tx: 0.25, ...feet({ x: 0.018 }) } },
  oops: { hands: two('mouth', [0, 0, 0], { a: 1, r: 0.78, e: 0.3 }), c: { nx: 0.05, hx: 0.05, bx: 0.07, y: -0.008, ex: 0.85, wf: 0.5, wu: -0.45, tx: -0.1, ...feet({ x: -0.014 }) } }, // (both hands on the mouth)
  shy: { hands: [L('mouth', [0.004, 0.01, 0], { a: 1, r: 0.62, e: 0.3 }), R('belly', [0.005, 0, 0.0])], c: { nx: 0.03, hx: 0.04, hz: -0.06, by: -0.08, bx: 0.05, ex: 0.7, wf: 0.2, wu: -0.2, ty: 0.3, ...feet({ x: -0.012 }) } }, // (the owner's picture)
  proud: { hands: two('hip', [0.005, 0.0, 0], { e: 1.1, a: 0 }), c: { pitch: -0.08, bx: -0.08, nx: -0.05, hx: -0.12, wu: 0.6, wf: -0.2, tx: 0.2, ex: -0.4, sq: 0.03, ...feet({ x: 0.012 }) } },
  sob: { hands: two('eye', [0.012, -0.035, 0.004], { a: 1, r: 0.45, e: 0.5 }), osc: [['LHy', 0.01, 2.2], ['RHy', -0.01, 2.2], ['y', 0.004, 4.4]], c: { nx: 0.05, hx: 0.05, ex: 0.9, wu: -0.45, wf: 0.4, tx: -0.15 } }, // (rubs his eyes)
});

export const FACES = {
  neutral: { lu: 0, es: 0.05, py: -0.3, bt: 0.3, br: 0.25, co: 0.45 },
  happy: { lu: 0, es: 0.05, py: -0.2, ld: 0.14, co: 1, br: 0.6, jaw: 0.34 },
  proud: { lu: 0.42, ld: 0.12, co: 1, br: 0.7, bt: -0.1, py: 0.15 },
  surprised: { es: 0.14, py: -0.3, ps: -0.12, br: 1, jaw: 0.28, co: 0 },
  shocked: { es: 0.2, py: -0.35, ps: -0.34, br: 1.3, bt: 0.7, jaw: 0.55, co: -0.4 },
  ashamed: { lu: 0, es: 0.05, bt: 1, br: 0.3, te: 1, bl: 1, co: -0.6, py: -0.15 }, // (the owner's picture)
  crying: { lu: 0.24, ld: 0.2, bt: 1.2, br: 0.4, te: 1, dr: 1, bl: 0.6, co: -1, jaw: 0.42 },
  angry: { lu: 0.3, bt: -1.35, br: -1.3, co: -1, ck: 1, nt: 0.6 },
  sleepy: { lu: 0.58, bt: 0.5, br: 0.2, co: 0, jaw: 0.04 },
  asleep: { lu: 1, bt: 0.3, co: 0.4 },
  sly: { lu: 0.46, ld: 0.16, px: 0.9, br: 0.1, bt: -0.6, co: 0.9 },
  inlove: { lv: 1, ld: 0.04, co: 1, br: 0.8, bt: 0.3, jaw: 0.26, bl: 0.7 },
  // the sneeze's own
  tickled: { lu: 0.3, ld: 0.2, cx: 1, py: -0.8, bt: 0.8, br: 0.6, nt: 1, co: -0.3 },
  ahh: { lu: 0.8, ld: 0.2, bt: 1, br: 1.2, jaw: 0.62, nt: 1, co: -0.2 },
  choo: { lu: 0.72, ld: 0.6, bt: -0.9, br: -0.8, jaw: 0.8, nt: 0.8, ck: 1 },
  yawn: { lu: 0.86, bt: 0.9, br: 0.9, jaw: 0.75, te: 0.4 },
};
export const FACE_NAMES = ['neutral', 'happy', 'proud', 'surprised', 'shocked', 'ashamed', 'crying', 'angry', 'sleepy', 'asleep', 'sly', 'inlove'];

/** Compiled for one beast: { poses: { name: { v, free, low, rate, osc } }, faces: { name: Float64Array (from FACE_FROM on) } }. */
export function compile(look) {
  const set = (v, key, x, from = 0) => { if (!(key in C)) throw new Error(`no channel ${key}`); v[C[key] - from] = x; };
  const rest = look.points.rest; const poses = {}; const faces = {};
  for (const [name, p] of Object.entries({ ...POSES(look.m.hips[1] / 0.165), ...(look.poses || {}) })) {
    const v = new Float64Array(CHANNELS.length); for (const [k, x] of Object.entries(p.c)) set(v, k, x);
    for (const { side, point, d, o } of p.hands || []) {
      const g = point === 'ground'; const at = g ? null : look.points[point]; if (!g && !at) throw new Error(`${look.id}: no point ${point}`); const P = g ? [0, 0, 0] : at.head || at; const s = side === 'L' ? 1 : -1;
      set(v, `${side}Hx`, s * (P[0] + d[0] - rest[0])); set(v, `${side}Hy`, P[1] + d[1] - rest[1]); set(v, `${side}Hz`, P[2] + d[2] - rest[2]); if (at?.head) set(v, `${side}Hh`, 1);
      for (const [k, x] of Object.entries(o)) set(v, `${side}H${k}`, x);
    }
    poses[name] = { name, v, free: !!p.free, low: !!p.low, rate: (p.fast || 1) * (p.slow || 1), osc: (p.osc || []).map(([k, a, hz, ph = 0]) => [C[k], a, hz * Math.PI * 2, ph]) };
  }
  for (const [n, f] of Object.entries({ ...FACES, ...(look.faces || {}) })) { faces[n] = new Float64Array(CHANNELS.length - FACE_FROM); for (const [k, x] of Object.entries(f)) set(faces[n], k, x, FACE_FROM); }
  return { poses, faces };
}
