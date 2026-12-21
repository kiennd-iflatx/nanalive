// Her body while she sings: one line of motion through the whole part, a pure function of the song's time (never a timer: the song's
// clock drives it, so a slow frame or a jump cannot put her off the beat).
//   const p = createPerformer({ score, part, acting, feel, seed })
//   p.pose(t, out)   writes out.q[bone] (THREE.Quaternion) and out.root (drawing units), as animator.js sample() does
//   p.hands(t)       how much each hand (and the feet) leaves light now { L, R, F } 0..1
// Under the gestures (sing-clips.js): the weight goes from foot to foot on the beat, the knees give, the chest fills before each phrase, the
// chin follows the melody; the feet stay where they stand and step when the body goes on without them (planned ahead once).
import * as THREE from 'three';
import { BONE_NAMES } from '../nana/rig.js';
import { GESTURE, SOFT, mirrorKey, mirrorTrail } from '../nana/sing-clips.js';
import { clamp, lerp, smooth, rng } from './score.js';

const D = Math.PI / 180;
const CH = [['L', 3], ['R', 3], ['Lp', 3], ['Rp', 3], ['Lw', 3], ['Rw', 3], ['sp', 3], ['hd', 3], ['hp', 3], ['yaw', 1], ['hop', 1]];
// (follow-through: the hips lead, the spine follows, the hands arrive, the wrists settle last: seconds)
const LAG = { L: 0, R: 0.02, Lp: 0, Rp: 0.02, Lw: 0.09, Rw: 0.1, sp: -0.06, hd: 0.05, hp: -0.1, yaw: -0.04, hop: 0 };
const SH = 0.7; const SHY = 2.12; const A = 0.44; const B = 0.54; const REACH = (A + B) * 0.988;
const THIGH = 0.54; const SHIN = 0.66;

/** A scalar track: monotone cubic through keys (no overshoot between keys; a held value stays held). */
function track(keys) {
  const n = keys.length; const T = new Float64Array(n); const V = new Float64Array(n); const M = new Float64Array(n);
  keys.forEach((k, i) => { T[i] = k[0]; V[i] = k[1]; });
  const d = []; for (let i = 0; i < n - 1; i += 1) d.push((V[i + 1] - V[i]) / Math.max(1e-6, T[i + 1] - T[i]));
  for (let i = 1; i < n - 1; i += 1) if (d[i - 1] * d[i] > 0) { const w1 = 2 * (T[i + 1] - T[i]) + (T[i] - T[i - 1]); const w2 = (T[i + 1] - T[i]) + 2 * (T[i] - T[i - 1]); M[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  let h = 0;
  return (t) => {
    if (n === 1 || t <= T[0]) return V[0]; if (t >= T[n - 1]) return V[n - 1];
    if (!(T[h] <= t)) h = 0; while (h < n - 2 && T[h + 1] <= t) h += 1;
    const H = T[h + 1] - T[h]; const u = (t - T[h]) / H; const u2 = u * u; const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * V[h] + (u3 - 2 * u2 + u) * H * M[h] + (3 * u2 - 2 * u3) * V[h + 1] + (u3 - u2) * H * M[h + 1];
  };
}

/** The gestures' keys on the song's time, as one track a channel. A hit is passed a little (5 %) and settled on: weight, not a stop. */
function tracks(cues, yaw0 = 0) {
  const K = CH.map(([, n]) => Array.from({ length: n }, () => [])); let base = yaw0; let prev = null;
  const put = (t, key) => CH.forEach(([c, n], i) => {
    const raw = key[c] ?? SOFT[c]; const v = n === 1 ? [raw + (c === 'yaw' ? base : 0)] : raw;
    for (let j = 0; j < n; j += 1) { const L = K[i][j]; const tt = t + LAG[c]; if (L.length && tt <= L.at(-1)[0] + 0.02) L.pop(); L.push([tt, v[j]]); }
  });
  const mix = (a, b, k) => { const o = {}; for (const [c, n] of CH) { const x = a[c] ?? SOFT[c]; const y = b[c] ?? SOFT[c]; o[c] = n === 1 ? lerp(x, y, k) : x.map((v, j) => lerp(v, y[j], k)); } return o; };
  put(cues.length ? cues[0].in - 1 : 0, SOFT);
  cues.forEach((c, ci) => {
    const g = GESTURE[c.g]; const keys = g.keys.map((k) => (c.flip ? mirrorKey(k) : k));
    const from = prev || SOFT;
    // (still there from before; then a small way back first, before a big hit: the anticipation)
    put(c.in, from);
    const big = Math.hypot(...keys[0].R.map((v, j) => v - (from.R || SOFT.R)[j]), ...(keys[0].L || SOFT.L).map((v, j) => v - (from.L || SOFT.L)[j]));
    const lead = c.t + keys[0].at * c.bs - c.in;
    if (big > 0.7 && lead > 0.5) put(c.in + lead * 0.28, mix(from, keys[0], -0.07));
    arcs(from, keys[0], c.in + lead * 0.28, c.t + keys[0].at * c.bs, put, mix);
    keys.forEach((k, i) => {
      const t = c.t + k.at * c.bs; const before = i ? keys[i - 1] : from; const gap = i ? (k.at - keys[i - 1].at) * c.bs : 9;
      if (gap > 0.7 && !g.turn) { put(t, mix(before, k, 1.045)); put(t + 0.24, k); } else put(t, k);
    });
    prev = keys.at(-1);
    const endT = c.t + c.body * c.bs; const nx = cues[ci + 1];
    if (g.turn) { const T = c.flip ? -g.turn : g.turn; base += T; prev = { ...prev, yaw: (prev.yaw || 0) - T }; }
    // held, breathing (a moving hold), then, when nothing comes at once, down to the soft stance
    const free = nx ? nx.in : c.out + 2;
    if (free - endT > 0.9) { const soft = mix(prev, SOFT, 0.09); const hold = Math.min(free, Math.max(endT + 0.6, c.out)); put(hold, { ...soft, hop: 0 }); prev = soft; if (free - hold > 1.6) { put(hold + 1.1, SOFT); prev = SOFT; } }
  });
  if (cues.length) { const e = cues.at(-1).out; put(e + 1.4, SOFT); }
  return K.map((l) => l.map(track));
}
// a hand going far (from down at her side to over her head) goes round, out to its side or its front, not through her shoulder
function arcs(a, b, t0, t1, put, mix) {
  const mid = mix(a, b, 0.5); let bent = false;
  for (const [c, s] of [['L', 1], ['R', -1]]) {
    const p = a[c] || SOFT[c]; const q = b[c] || SOFT[c]; const u = [p[0] - s * SH, p[1] - SHY, p[2]]; const v = [q[0] - s * SH, q[1] - SHY, q[2]];
    const lu = Math.hypot(...u) || 1; const lv = Math.hypot(...v) || 1; const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (lu * lv);
    if (cos < 0.25) { const m = [u[0] / lu + v[0] / lv + 0.35 * s, u[1] / lu + v[1] / lv, u[2] / lu + v[2] / lv + 0.75]; const lm = Math.hypot(...m) || 1; const R = Math.min(0.9, (lu + lv) / 2); mid[c] = [s * SH + (m[0] / lm) * R, SHY + (m[1] / lm) * R, (m[2] / lm) * R]; bent = true; }
  }
  if (bent && t1 - t0 > 0.24) put(lerp(t0, t1, 0.5), mid);
}

const _x = new THREE.Vector3(); const _y = new THREE.Vector3(); const _z = new THREE.Vector3(); const _m = new THREE.Matrix4(); const _e = new THREE.Euler();
const _u = new THREE.Vector3(); const _p = new THREE.Vector3(); const _d = new THREE.Vector3(); const _q = new THREE.Quaternion(); const _q2 = new THREE.Quaternion(); const _h = new THREE.Vector3();
/** Two bones to a point: up (its y axis against the bone, its z on the side the second bone bends to) and the second's bend about x. sg: -1 an arm (bends forward), +1 a leg. */
function limb(d, pole, a, b, sg, qUp, qLow) {
  const L = clamp(d.length(), Math.abs(a - b) + 0.02, (a + b) * 0.9985); _d.copy(d).normalize();
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_p.lengthSq() < 1e-6) _p.set(0.01, -1, 0.02).addScaledVector(_d, _d.y); _p.normalize();
  const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1); const s = Math.sqrt(1 - c * c);
  _u.copy(_d).multiplyScalar(c).addScaledVector(_p, s); // the first bone's way
  _y.copy(_u).negate(); _z.copy(_p).addScaledVector(_u, -_p.dot(_u)).multiplyScalar(sg).normalize(); _x.crossVectors(_y, _z);
  qUp.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  const bend = Math.PI - Math.acos(clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1));
  qLow.setFromEuler(_e.set(sg * bend, 0, 0));
}

export function createPerformer({ score, part, acting, seed = 1 }) {
  const { cues, feel } = acting; const r = rng(seed * 17 + 3);
  const T = tracks(cues); const S = {}; CH.forEach(([c, n], i) => { S[c] = n === 1 ? T[i][0] : T[i]; });
  const breaths = score.breaths.filter((b) => b > part.t0 - 1 && b < part.t1); const ends = acting.phrases.map((p) => p.b);
  const ph = [r() * 6, r() * 6, r() * 6, r() * 6]; const side0 = r() < 0.5 ? 1 : -1;
  const pulse = (t, list, up, down) => { let k = 0; for (let i = 0; i < list.length; i += 1) { const d = t - list[i]; if (d < -0.05) break; if (d < up + down) k = Math.max(k, d < up ? smooth(d / up) : 1 - smooth((d - up) / down)); } return k; };
  /** The groove under everything. */
  function groove(t, o) {
    const e = clamp(feel * 0.55 + score.energy(t) * 0.5); const p = score.beat(t); const lively = smooth((e - 0.35) / 0.4);
    const edge = smooth((t - part.t0 + 1.2) / 0.8) * (1 - smooth((t - part.t1) / 1.2));
    const slow = Math.sin((Math.PI * p) / 2) * side0; const fast = Math.sin(Math.PI * p) * side0;
    const sw = lerp(slow * (0.07 + 0.05 * e), fast * (0.08 + 0.05 * e), lively) * edge;
    const dip = 0.5 + 0.5 * Math.cos(2 * Math.PI * p); // (1 on the beat)
    o.hx = sw; o.hy = (-0.02 - lerp(0.012, 0.075, lively) * dip) * edge; o.tilt = (sw / 0.12) * lerp(2.2, 3.6, lively);
    o.nod = lerp(0.8, 3.6, lively) * dip * edge; o.lean = -(sw / 0.12) * lerp(2.4, 3.2, lively); o.lively = lively;
    o.arm = Math.sin(2 * Math.PI * p - 0.8) * lerp(0.012, 0.045, lively) * edge;
    o.breath = pulse(t, breaths, 0.36, 0.8); o.end = pulse(t, ends, 0.3, 0.9);
    const long = score.longAt(t); o.long = long ? smooth((t - long[0]) / 0.5) * (1 - smooth((t - long[1] + 0.2) / 0.4)) : 0;
    return o;
  }
  const G = {};
  /** Where her hips are and how her body is turned: { x, y, z, yaw } (drawing units, rad). */
  function body(t, o) {
    groove(t, G); const hop = Math.max(0, S.hop(t));
    o.x = S.hp[0](t) + G.hx; o.z = S.hp[2](t); o.y = S.hp[1](t) + G.hy + hop; o.hop = hop; o.yaw = S.yaw(t) * D; return o;
  }
  /* ── the feet, planned once: a foot stays where it stands; when her body is over the next place (or turned away from it), it steps ── */
  const feet = { L: [], R: [] };
  {
    const st = { L: { x: 0.27, z: 0.02, yaw: 0, busy: -9 }, R: { x: -0.27, z: -0.02, yaw: 0, busy: -9 } }; const o = {}; let turn = 'L';
    const T0 = part.t0 - 2; const T1 = part.t1 + 6; const dt = 1 / 30;
    const want = (f, t) => { body(t, o); const s = f === 'L' ? 1 : -1; const w = 0.27 + 0.02; const c = Math.cos(o.yaw); const sn = Math.sin(o.yaw); const x = s * w; return { x: (o.x - G.hx * 0.75) + x * c + 0.02 * s * sn, z: o.z * 0.9 - x * sn + 0.02 * s * c, yaw: o.yaw + s * 0.09 }; };
    let beatN = Math.floor(score.beat(T0));
    for (let t = T0; t < T1; t += dt) {
      const L = st.L; const R = st.R; const bn = Math.floor(score.beat(t)); const onBeat = bn !== beatN; beatN = bn;
      for (const f of turn === 'L' ? ['L', 'R'] : ['R', 'L']) {
        const s = st[f]; const other = f === 'L' ? R : L; if (t < s.busy || t < other.busy - 0.05) continue;
        const dur = 0.26; const w = want(f, t + dur + 0.1); const far = Math.hypot(w.x - s.x, w.z - s.z); const da = Math.abs(w.yaw - s.yaw);
        // (a lively song: the free foot taps out and back on the beat)
        const tap = onBeat && G.lively > 0.6 && bn % 2 === (f === 'L' ? 0 : 1) && o.hop < 0.01;
        if (far > 0.17 || da > 0.42 || tap) {
          const to = tap && far < 0.17 ? { x: w.x + (f === 'L' ? 0.07 : -0.07) * (Math.floor(bn / 2) % 2), z: w.z + 0.03, yaw: w.yaw } : w;
          feet[f].push({ t0: t, t1: t + dur, a: { x: s.x, z: s.z, yaw: s.yaw }, b: to, h: 0.05 + 0.16 * clamp(far + da * 0.2, 0, 0.6) + (tap ? 0.03 : 0) });
          Object.assign(s, to, { busy: t + dur }); turn = f === 'L' ? 'R' : 'L'; break;
        }
      }
    }
  }
  const footAt = (f, t, o) => {
    const L = feet[f]; let k = -1; let lo = 0; let hi = L.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m].t0 <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    if (k < 0) { const s = f === 'L' ? 1 : -1; const a = L[0]?.a; o.x = a ? a.x : 0.27 * s; o.z = a ? a.z : 0.02 * s; o.yaw = a ? a.yaw : 0; o.y = 0; o.p = 0; return o; }
    const s = L[k]; const u = clamp((t - s.t0) / (s.t1 - s.t0)); const e = smooth(u);
    o.x = lerp(s.a.x, s.b.x, e); o.z = lerp(s.a.z, s.b.z, e); o.yaw = lerp(s.a.yaw, s.b.yaw, e); o.y = u < 1 ? Math.sin(Math.PI * u) * s.h : 0; o.p = u < 1 ? Math.sin(Math.PI * u) * 16 : 0; return o;
  };

  const O = {}; const F = {}; const q = Object.fromEntries(BONE_NAMES.map((b) => [b, new THREE.Quaternion()])); const hipQ = new THREE.Quaternion(); const pole = new THREE.Vector3(); const dv = new THREE.Vector3();
  const ids = ['LeftToeBase', 'RightToeBase', 'HeadTop_End', 'LeftHandIndex1', 'RightHandIndex1', 'LeftShoulder', 'RightShoulder'];
  let gaze = null;
  function pose(t, out = { q: {}, root: new THREE.Vector3() }) {
    body(t, O); const n = (k, a) => Math.sin(t * a + ph[k]); // (small life: nothing is ever still)
    const chin = clamp((score.pitch(t) - 0.42) * 22, -7, 9) + 7 * G.long - 7 * G.end + 5 * G.breath; const br = G.breath;
    const sp = [S.sp[0](t) - 5 * br + 3 * G.end - 3 * G.long + G.nod * 0.25, S.sp[1](t) + 1.2 * n(0, 0.7), S.sp[2](t) + G.lean + 0.6 * n(1, 0.9)];
    const hd = [S.hd[0](t) - chin + G.nod + 0.8 * n(2, 0.83), S.hd[1](t) + 1.4 * n(3, 0.61), S.hd[2](t) - G.lean * 0.5 + 1.2 * n(0, 0.53)];
    hipQ.setFromEuler(_e.set(0, O.yaw, G.tilt * D, 'YXZ')); q.Hips.copy(hipQ);
    q.Spine.setFromEuler(_e.set(sp[0] * 0.3 * D, sp[1] * 0.3 * D, (sp[2] * 0.3 - G.tilt * 0.8) * D)); q.Spine1.setFromEuler(_e.set(sp[0] * 0.3 * D, sp[1] * 0.3 * D, sp[2] * 0.3 * D)); q.Spine2.setFromEuler(_e.set(sp[0] * 0.4 * D, sp[1] * 0.4 * D, sp[2] * 0.4 * D));
    let gy = 0; let gp = 0; if (gaze) { gy = gaze.yaw; gp = gaze.pitch; }
    q.Neck.setFromEuler(_e.set((hd[0] * 0.4 + gp * 0.35) * D, (hd[1] * 0.4 + gy * 0.4) * D, hd[2] * 0.4 * D)); q.Head.setFromEuler(_e.set((hd[0] * 0.6 + gp * 0.65) * D, (hd[1] * 0.6 + gy * 0.6) * D, hd[2] * 0.6 * D));
    for (const [s, sg, name] of [['L', 1, 'Left'], ['R', -1, 'Right']]) {
      const H = S[s]; const W = S[`${s}w`]; const P = S[`${s}p`];
      let x = H[0](t); let y = H[1](t) + G.arm + 0.05 * br + 0.01 * n(sg > 0 ? 1 : 2, 1.3); let z = H[2](t) + 0.02 * n(sg > 0 ? 3 : 0, 0.9);
      // (never inside her chest nor her head)
      if (Math.abs(x) < 0.62 && y > 1.45 && y < 2.3 && z < 0.44) z = 0.44; if (Math.abs(x) < 0.8 && y > 2.32 && z < 0.72) { if (Math.abs(x) > 0.6) x = Math.sign(x || sg) * Math.max(Math.abs(x), 0.84); else z = 0.74; }
      dv.set(x - sg * SH, y - SHY, z); const l = dv.length(); if (l > REACH) dv.multiplyScalar(REACH / l);
      pole.set(P[0](t), P[1](t), P[2](t)); limb(dv, pole, A, B, -1, q[`${name}Arm`], q[`${name}ForeArm`]);
      q[`${name}Hand`].setFromEuler(_e.set(W[0](t) * D, W[1](t) * D, W[2](t) * D));
    }
    // the legs: from where her hips are to where her feet stand (a hop lifts both)
    for (const [s, sg, name] of [['L', 1, 'Left'], ['R', -1, 'Right']]) {
      footAt(s, t, F); const lift = F.y + O.hop * 0.96;
      _h.set(sg * 0.27, -0.02, 0).applyQuaternion(hipQ); dv.set(F.x - O.x - _h.x, 0.2 + lift - (1.42 + O.y + _h.y), F.z - O.z - _h.z);
      pole.set(Math.sin(F.yaw), 0.05, Math.cos(F.yaw)); limb(dv, pole, THIGH, SHIN, 1, _q, q[`${name}Leg`]);
      const up = q[`${name}UpLeg`]; up.copy(_q2.copy(hipQ).invert()).multiply(_q);
      _q.multiply(q[`${name}Leg`]).invert(); q[`${name}Foot`].copy(_q).multiply(_q2.setFromEuler(_e.set((F.p + clamp(O.hop * 70, 0, 26)) * D, F.yaw, 0, 'YXZ')));
    }
    for (const b of ids) q[b].identity();
    for (const b of BONE_NAMES) (out.q[b] ||= new THREE.Quaternion()).copy(q[b]);
    out.root.set(O.x, O.y, O.z); return out;
  }
  const cueAt = (t) => { for (let i = cues.length - 1; i >= 0; i -= 1) if (t >= cues[i].in) return cues[i]; return null; };
  const light = { L: 0, R: 0, F: 0 };
  function hands(t) {
    light.L = light.R = light.F = 0; const c = cueAt(t); if (!c) return light; const g = GESTURE[c.g]; const tr = c.flip ? mirrorTrail(g.trail) : g.trail; if (!tr) return light;
    const k = smooth((t - c.in) / 0.25) * (1 - smooth((t - (c.t + (c.body + 0.8) * c.bs)) / 0.5)); for (const ch of tr) light[ch] = k; if (g.turn) light.F = k; return light;
  }
  return { pose, hands, cueAt, cues, feet, setGaze(g) { gaze = g; }, groove: (t) => ({ ...groove(t, {}) }), body: (t) => ({ ...body(t, {}) }) };
}
