// One standing baby beast's body: the skeleton moved, every frame, from a pose, a face, how it goes and what hangs on it. The
// ways are the pets' (../pets/pet.js): every channel goes to its aim on a critically damped spring, never a cut; the feet are
// planted in the WORLD and the legs reach them by two-bone IK, so a standing foot does not slide; the arms reach a point of
// the chest, the head or the ground the same way; spikes, wings and the tail swing behind on springs of their own.
//   rig.pose = 'sit'; rig.face = 'happy'; rig.look = { x, y, z } | null; rig.add[i] (own channels, on top); rig.osc = [[channel no., size, rad/s, phase]…]
//   rig.update(dt, { x, y, z, heading, ground: (x, z) => y })   (world metres; the group is set by the caller, ./index.js)
//   rig.heads = { head | <id of m.heads>: { x, y, z (degrees: + nod down, + to its left, tilt), jaw 0..1, lids 0..1, tongue 0..1 } } | null: one head on its own
//     (a beast of more heads: each looks its own way, opens its own mouth, shuts its own eyes, licks with its tongue (m.lick)); springs, never a cut
import * as THREE from 'three';
import { buildPet } from '../pets/build.js';
import { solveLeg } from '../pets/pet.js';
import { CHANNELS, C, FACE_FROM, compile } from './poses.js';

const N = CHANNELS.length; const RATE = { body: 8.5, face: 15, look: 6 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); const clamp = (x, a, b) => (x < a ? a : x > b ? b : x); const hyp = (a, b) => Math.sqrt(a * a + b * b); const ease = (u) => u * u * (3 - 2 * u);
const q = () => new THREE.Quaternion(); const v3 = () => new THREE.Vector3();
const _q = q(); const _q1 = q(); const _q2 = q(); const _qi = q(); const _q3 = q(); const _e = new THREE.Euler(0, 0, 0, 'YXZ'); const _z = new THREE.Euler(0, 0, 0, 'XYZ');
const _p = v3(); const _u = v3(); const _k = v3(); const _a = v3(); const _j = v3(); const _d1 = v3(); const _d2 = v3(); const _w = v3();
const DOWN = new THREE.Vector3(0, -1, 0); const X = new THREE.Vector3(1, 0, 0);
export const GAIT = { // (two feet: the waddle and the run; duty: the part of a cycle a foot stands, reach: the ground one stance may pass, m)
  walk: { duty: 0.6, reach: 0.115, fMin: 1.25, lift: 0.032, bob: 0.007, roll: 0.105, yaw: 0.1, lean: 0.02, low: 0.012, arm: 0.03 },
  run: { duty: 0.4, reach: 0.15, fMin: 2.3, lift: 0.05, bob: 0.014, roll: 0.07, yaw: 0.12, lean: 0.17, low: 0.016, arm: 0.05 },
};
const GK = Object.keys(GAIT.walk);

/** A soft spring that overshoots: f Hz, z its damping. */
class Jiggle {
  constructor(f, z) { this.w = f * 2 * Math.PI; this.z = z; this.x = 0; this.v = 0; }
  step(aim, dt) { for (let t = dt; t > 1e-6; t -= 1 / 60) { const h = Math.min(t, 1 / 60); this.v += (this.w * this.w * (aim - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; }
}
const NONE = [];

export class Beast {
  constructor(look, { material = null, rand = Math.random } = {}) {
    this.lookData = look; this.rand = rand; Object.assign(this, buildPet(look, { material })); const set = look.compiled ||= compile(look); this.poses = set.poses; this.faces = set.faces; const R = this.rest; const m = look.m;
    this.P = new Float64Array(N); this.S = new Float64Array(N); this.V = new Float64Array(N); this.T = new Float64Array(N); this.add = new Float64Array(N); // (drawn now: the spring's place + what sways; the springs; speeds; aims; a caller's own)
    this.pose = 'stand'; this.face = 'neutral'; this.look = null; this.rate = 1; this.breath = 1; this.wag = 0; this.blinkOff = false; this.up = 0; this.osc = NONE; this.t = rand() * 20; this.first = true;
    this.feet = ['L', 'R'].map((s, i) => ({ s, i, rest: [R[`foot${s}`][0], 0, R[`foot${s}`][2]], F: v3(), P0: v3(), T: v3(), E: v3(), yaw: 0, yaw0: 0, u: -1, dur: 0.2, planted: true, free: false, lift: 0, pitch: 0,
      l1: m.leg.top - m.leg.knee, l2: m.leg.knee - m.leg.ankle, off: this.off[`leg${s}`], pole: new THREE.Vector3(i ? -0.3 : 0.3, 0, 1).normalize(), upper: this.bones[`leg${s}`], shin: this.bones[`shin${s}`], paw: this.bones[`foot${s}`], stretch: 1, c: { x: C[`${s}Fx`], y: C[`${s}Fy`], z: C[`${s}Fz`], p: C[`${s}Fp`] } }));
    this.arms = ['L', 'R'].map((s, i) => ({ s, m: i ? -1 : 1, off: this.off[`arm${s}`], l1: m.arm.top - m.arm.elbow, l2: m.arm.elbow - m.arm.wrist, upper: this.bones[`arm${s}`], fore: this.bones[`fore${s}`], hand: this.bones[`hand${s}`], fing: [1, 2, 3].map((k) => this.bones[`fing${s}${k}`]), stretch: 1, at: v3(), c: C[`${s}Hx`] }));
    this.ankle = m.leg.ankle; this.hipsRest = R.hips; this.x = 0; this.y = 0; this.z = 0; this.h = 0; this.vx = 0; this.vz = 0; this.wz = 0; this.speed = 0; this.moving = false; this.gait = 'walk'; this.g = { ...GAIT.walk }; this.gw = 0; this.phase = rand(); this.lean = 0;
    this.sq = new Jiggle(2.6, 0.36); this.ear = [new Jiggle(3.6, 0.28), new Jiggle(3.9, 0.28)]; this.wing = [new Jiggle(2.9, 0.3), new Jiggle(3.1, 0.3)]; this.link = m.tail.slice(1).map((_, i) => [new Jiggle(2.5 - i * 0.2, 0.42), new Jiggle(2.6 - i * 0.2, 0.42)]);
    this.tailB = m.tail.slice(1).map((_, i) => this.bones[`tail${i + 1}`]); this.lookY = 0; this.lookX = 0; this.lvY = 0; this.lvX = 0; this.blinkAt = 1 + rand() * 3; this.blinkT = -1; this.blinkDur = 0.17; this.headVy = 0; this.headVx = 0; this.hy0 = 0; this.hx0 = 0; this.gy = 0; this.oscW = 0; this.wagP = 0; this.wagK = 0;
    this.pC = v3(); this.qC = q(); this.pH = v3(); this.qH = q(); this.hat = new THREE.Object3D(); this.sqNow = 0;
    this.heads = null; this.hs = {}; this.qHead0 = q(); this._jaw = 0; this._lu = 0; // (one head on its own: the caller's aims, their springs; the first head's turn before its own; its jaw and lids now)
    // more tails (m.chains) and more heads (m.heads): only for the beasts that have them
    this.chains = (m.chains || []).map((c, k) => { const d = [c.points[1][0] - c.points[0][0], c.points[1][2] - c.points[0][2]]; return { c, k, a: Math.atan2(-d[0], -d[1]), bones: c.points.slice(1).map((_, i) => this.bones[`${c.id}${i + 1}`]), link: c.points.slice(1).map((_, i) => [new Jiggle(2.4 - i * 0.2 + k * 0.07, 0.42), new Jiggle(2.5 - i * 0.2 + k * 0.05, 0.42)]) }; });
    this.twins = (m.heads || []).map((h, k) => ({ h, k, head: this.bones[`${h.id}_head`], off: this.off[`${h.id}_head`], pairs: look.bones.filter(([n]) => n.startsWith(`${h.id}_`) && n !== `${h.id}_head`).map(([n]) => [this.bones[n.slice(h.id.length + 1)], this.bones[n]]) }));
  }

  /** At once in its pose at a place. */
  snap(f) {
    this.x = f.x; this.y = f.y; this.z = f.z; this.h = f.heading; this.vx = this.vz = this.wz = this.speed = 0; this.moving = false; this.first = false; this.gy = f.ground(f.x, f.z) - f.y; this.gw = 0;
    const p = this.poses[this.pose] || this.poses.stand; this.S.set(p.v); const face = this.faces[this.face] || this.faces.neutral; for (let i = 0; i < face.length; i += 1) this.S[FACE_FROM + i] += face[i]; for (let i = 0; i < N; i += 1) this.S[i] += this.add[i]; this.P.set(this.S); this.V.fill(0);
    const sin = Math.sin(this.h); const cos = Math.cos(this.h); for (const ft of this.feet) { this.homeOf(ft, this.x, this.z, sin, cos, ft.F); ft.F.y = f.ground(ft.F.x, ft.F.z); ft.yaw = this.h; ft.u = -1; ft.planted = true; ft.free = false; ft.E.set(0, 0, 0); ft.pitch = 0; }
  }
  homeOf(ft, x, z, sin, cos, out) { const P = this.P; const lx = ft.rest[0] + P[ft.c.x]; const lz = ft.rest[2] + P[ft.c.z]; return out.set(x + lx * cos + lz * sin, 0, z - lx * sin + lz * cos); }

  update(dt, f) {
    if (dt <= 0) return; this.t += dt; if (this.first) this.snap(f);
    const { P, S, T, V } = this; const pose = this.poses[this.pose] || this.poses.stand; const stand = this.poses.stand;
    const ivx = (f.x - this.x) / dt; const ivz = (f.z - this.z) / dt; const iw = wrap(f.heading - this.h) / dt; const kv = 1 - Math.exp(-dt * 14);
    this.vx += (ivx - this.vx) * kv; this.vz += (ivz - this.vz) * kv; this.wz += (iw - this.wz) * kv; this.x = f.x; this.y = f.y; this.z = f.z; this.h = f.heading; const sin = Math.sin(this.h); const cos = Math.cos(this.h);
    const eff = hyp(this.speed = hyp(this.vx, this.vz), this.wz * 0.09); this.moving = !f.air && (this.moving ? eff > 0.04 : eff > 0.08);
    /* the aim of every channel: walking, what is low or in the air gives way to standing; the arms of any other pose stay (he walks carrying, waving, hiding) */
    const now = this.moving && (pose.low || pose.free) ? stand : pose; T.set(now.v); const face = this.faces[this.face] || this.faces.neutral; for (let i = 0; i < face.length; i += 1) T[FACE_FROM + i] += face[i];
    this.gw += ((this.moving ? 1 : 0) - this.gw) * (1 - Math.exp(-dt * (this.moving ? 9 : 7)));
    if (this.gw > 0.01) { const g = this.g; const s = Math.sin(this.phase * Math.PI * 2) * g.arm * this.gw * (now === stand ? 1 : 0.15); T[C.LHz] += s; T[C.RHz] -= s; if (this.gait === 'run' && now === stand) { T[C.LHx] += 0.04; T[C.RHx] -= 0.04; T[C.LHy] += 0.05; T[C.RHy] += 0.05; T[C.wu] += 0.35; } }
    for (let i = 0; i < N; i += 1) T[i] += this.add[i];
    this.lookStep(dt, sin, cos);
    const wb = RATE.body * now.rate * this.rate; const eb = Math.exp(-wb * dt); const wf = RATE.face * Math.max(1, this.rate); const ef = Math.exp(-wf * dt);
    for (let i = 0; i < N; i += 1) { const b = i < FACE_FROM; const w = b ? wb : wf; const e = b ? eb : ef; const d = S[i] - T[i]; const tmp = (V[i] + w * d) * dt; P[i] = S[i] = T[i] + (d + tmp) * e; V[i] = (V[i] - w * tmp) * e; }
    { const want = this.osc.length ? this.osc : now.osc; if (want !== this.oscNow) { this.oscW *= Math.exp(-dt * 14); if (this.oscW < 0.04 || !this.oscNow?.length) { this.oscNow = want; this.oscW = 0; } } else this.oscW += (1 - this.oscW) * (1 - Math.exp(-dt * 7)); // (what sways: on top of the springs, faded in and out)
      if (this.oscNow) for (const [i, a, w, ph] of this.oscNow) P[i] += a * this.oscW * Math.sin(this.t * w + ph); }
    this.stepFeet(dt, f, now.free || f.air, sin, cos);
    this.body(dt); this.legs(sin, cos); this.head(dt); this.armsTo(); this.backThings(dt); if (this.chains.length) this.moreTails(dt); if (this.twins.length) this.moreHeads(); this.ownFace('', this.hs.head); // (after the other heads took the shared face)
    this.mesh.position.y = this.up;
  }

  /* ── the feet ── */
  stepFeet(dt, f, free, sin, cos) {
    const v = Math.max(this.speed, Math.abs(this.wz) * 0.09); if (this.moving) this.gait = v > (this.gait === 'run' ? 0.42 : 0.5) ? 'run' : 'walk';
    const g = this.g; const G = GAIT[this.gait]; const k = 1 - Math.exp(-dt * 7); for (let i = 0; i < GK.length; i += 1) g[GK[i]] += (G[GK[i]] - g[GK[i]]) * k;
    const F = Math.max(g.fMin, (v * g.duty) / g.reach); if (this.moving) this.phase = (this.phase + F * dt) % 1; const stance = g.duty / F; const swing = clamp((1 - g.duty) / F, 0.08, 0.32); const P = this.P;
    for (const ft of this.feet) {
      const other = this.feet[1 - ft.i];
      if (free) { // sitting, lying, in the air: the foot follows the pose, from where it stood
        this.freeAim(ft, sin, cos, _a); if (!ft.free) { ft.free = true; ft.planted = false; ft.E.subVectors(ft.F, _a); ft.u = -1; }
        ft.E.multiplyScalar(Math.exp(-dt * 9)); ft.F.copy(_a).add(ft.E); const gy = f.air ? -1e3 : f.ground(ft.F.x, ft.F.z); if (ft.F.y < gy) ft.F.y = gy; ft.yaw += wrap(this.h - ft.yaw) * (1 - Math.exp(-dt * 10)); ft.pitch = P[ft.c.p]; continue;
      }
      if (ft.free) { ft.free = false; const gy = f.ground(ft.F.x, ft.F.z); this.homeOf(ft, this.x, this.z, sin, cos, _a); if (ft.F.y > gy + 0.01 || Math.abs(ft.pitch) > 0.15) { ft.u = 0; ft.dur = 0.18; ft.P0.copy(ft.F); ft.yaw0 = ft.yaw; ft.lift = 0.012; ft.p0 = ft.pitch; } else { ft.u = -1; ft.planted = true; ft.F.y = gy; } }
      if (ft.u < 0) {
        const ph = (this.phase - ft.i * 0.5 + 1) % 1; this.homeOf(ft, this.x, this.z, sin, cos, _a); const away = hyp(_a.x - ft.F.x, _a.z - ft.F.z); let go = false;
        if (this.moving) go = (ph >= g.duty && ph < g.duty + (1 - g.duty) * 0.55 && away > 0.008) || (away > g.reach * 0.62 + 0.03 && other.u < 0);
        else go = other.u < 0 && (away > 0.014 || Math.abs(wrap(this.h - ft.yaw)) > 0.3); // (standing: put right, one at a time)
        if (go) { ft.u = 0; ft.planted = false; ft.P0.copy(ft.F); ft.yaw0 = ft.yaw; ft.p0 = 0; ft.dur = this.moving ? swing : 0.18; ft.lift = this.moving ? g.lift : 0.014 + Math.min(0.02, away * 0.25); }
      }
      if (ft.u >= 0) { // it swings: to where its home is in the middle of its next stance
        ft.u = Math.min(1, ft.u + dt / ft.dur); const ahead = (1 - ft.u) * ft.dur + (this.moving ? stance / 2 : 0); const hh = this.h + this.wz * ahead;
        this.homeOf(ft, this.x + this.vx * ahead, this.z + this.vz * ahead, Math.sin(hh), Math.cos(hh), ft.T); ft.T.y = f.ground(ft.T.x, ft.T.z); const e = ease(ft.u); const s = Math.sin(Math.PI * ft.u);
        ft.F.lerpVectors(ft.P0, ft.T, e); ft.F.y += s * (ft.lift + Math.max(0, Math.abs(ft.T.y - ft.P0.y) - 0.01) * 0.6); const gy = f.ground(ft.F.x, ft.F.z); if (ft.F.y < gy) ft.F.y = gy;
        ft.yaw = ft.yaw0 + wrap(hh - ft.yaw0) * e; ft.pitch = ft.p0 * (1 - e) + 0.5 * Math.sin(Math.PI * Math.min(1, ft.u * 1.3)) * Math.min(1, ft.lift / 0.04) * (this.moving ? 1 : 0.4);
        if (ft.u >= 1) { ft.u = -1; ft.planted = true; ft.pitch = 0; ft.F.y = ft.T.y; }
      } else ft.pitch = 0;
    }
    this.gy += (f.ground(this.x, this.z) - f.y - this.gy) * (1 - Math.exp(-dt * 12));
  }
  freeAim(ft, sin, cos, out) {
    const P = this.P; let x = ft.rest[0] + P[ft.c.x]; let y = Math.max(0, P[ft.c.y]); let z = ft.rest[2] + P[ft.c.z]; const fb = P[C.fb]; const r = this.hipsRest;
    if (fb > 0.001) { _u.set(x - r[0], y - r[1], z - r[2]).applyQuaternion(_q.setFromEuler(_e.set(P[C.pitch], P[C.yaw], P[C.roll]))); x += (_u.x + r[0] + P[C.x] - x) * fb; y += (_u.y + r[1] + P[C.y] - y) * fb; z += (_u.z + r[2] + P[C.z] - z) * fb; }
    return out.set(this.x + x * cos + z * sin, this.y + this.gy + y, this.z - x * sin + z * cos);
  }

  /* ── hips, spine, chest ── */
  body(dt) {
    const P = this.P; const B = this.bones; const o = this.off; const g = this.g; const w = this.gw; const ph = this.phase * Math.PI * 2; const t = this.t; const calm = (1 - w) * Math.min(1, this.breath);
    const br = this.br = Math.sin(t * (1.9 + 1.2 * Math.max(0, this.breath - 1))) * this.breath; const roll = g.roll * w * Math.sin(ph - 0.65); const yaw = g.yaw * w * Math.cos(ph - 0.3); const bob = -g.bob * w * Math.cos(2 * ph + 0.6) - g.low * w;
    this.lean += (clamp(this.wz * 0.1, -0.35, 0.35) * w - this.lean) * (1 - Math.exp(-dt * 8)); const sway = Math.sin(t * 0.83) * 0.012 * calm;
    B.hips.position.set(P[C.x] + sway * 0.25 - roll * 0.06, this.hipsRest[1] + P[C.y] + this.gy + bob, this.hipsRest[2] + P[C.z]);
    B.hips.quaternion.setFromEuler(_e.set(P[C.pitch] + g.lean * w, P[C.yaw] + yaw, P[C.roll] - roll + sway - this.lean * 0.3)); this.pC.copy(B.hips.position); this.qC.copy(B.hips.quaternion);
    for (let i = 0; i < 2; i += 1) { const n = SPINE[i]; const b = B[n]; b.quaternion.setFromEuler(_e.set(P[C.bx] / 2 - br * 0.008, P[C.by] / 2 - yaw * 0.8 + this.lean * 0.3, P[C.bz] / 2 + roll * 0.4 - sway * 0.6)); b.position.set(o[n][0], o[n][1] + (i ? br * 0.0024 : 0), o[n][2]); this.pC.add(_u.copy(b.position).applyQuaternion(this.qC)); this.qC.multiply(b.quaternion); }
    const s = this.sqNow = clamp(P[C.sq] + this.sq.step(0, dt) + (this.breath > 1.05 ? br * 0.012 : br * 0.003), -0.3, 0.3); this.mesh.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.35); // (squash and stretch: the whole skin, its feet on the ground)
  }

  /** A limb of two bones from J to A: the turns of its three bones. qp: the parent's turn; end: the last bone's own (mesh space) or null = as the lower bone goes. */
  limb(L, lower, last, qp, pole, end, a = 1) {
    const k = L.stretch = solveLeg(_j, _a, L.l1, L.l2, pole, _k); _d1.subVectors(_k, _j).normalize(); _d2.subVectors(_a, _k).normalize();
    _q1.setFromUnitVectors(DOWN, _w.copy(_d1).applyQuaternion(_qi.copy(qp).invert())); L.upper.quaternion.copy(_q1); _q1.premultiply(qp); _q2.setFromUnitVectors(_d1, _d2).multiply(_q1); lower.quaternion.copy(_qi.copy(_q1).invert()).multiply(_q2);
    if (end) { _q3.copy(_q2).slerp(end, a); last.quaternion.copy(_qi.copy(_q2).invert()).multiply(_q3); } else last.quaternion.identity(); lower.position.set(0, -L.l1 * k, 0); last.position.set(0, -L.l2 * k, 0);
  }
  legs(sin, cos) {
    const sc = this.mesh.scale; const B = this.bones; const P = this.P;
    for (const ft of this.feet) {
      _j.fromArray(ft.off).applyQuaternion(B.hips.quaternion).add(B.hips.position); const wx = ft.F.x - this.x; const wz = ft.F.z - this.z;
      _q.setFromEuler(_e.set(ft.pitch, wrap(ft.yaw - this.h), 0)); const fb = ft.free ? P[C.fb] : 0; if (fb > 0.01) _q.premultiply(_q2.setFromEuler(_e.set(P[C.pitch], 0, P[C.roll])).slerp(_qi.identity(), 1 - fb));
      _a.set((wx * cos - wz * sin) / sc.x, (ft.F.y - this.y) / sc.y + this.ankle, (wx * sin + wz * cos) / sc.z); const tip = Math.max(0, Math.sin(Math.min(1.3, Math.abs(ft.pitch)))); _a.y += tip * (ft.pitch > 0 ? 0.07 : 0.012);
      this.limb(ft, ft.shin, ft.paw, B.hips.quaternion, _u.copy(ft.pole).applyQuaternion(ft.free ? _qi.identity() : B.hips.quaternion), _q);
    }
  }

  /* ── the look, the head, the face ── */
  lookStep(dt, sin, cos) {
    let y = 0; let x = 0; const K = this.look; const T = this.T;
    if (K) { const dx = K.x - this.x; const dz = K.z - this.z; const lx = dx * cos - dz * sin; const lz = dx * sin + dz * cos; y = clamp(Math.atan2(lx, Math.max(0.05, lz)), -1.05, 1.05); x = clamp(-Math.atan2(K.y - this.y - this.up - this.lookData.m.H[1] - this.P[C.y], Math.max(0.3, hyp(dx, dz))), -0.5, 0.42); }
    const w = K && K.fast ? 12 : RATE.look; const e = Math.exp(-w * dt); let d = this.lookY - y; let tmp = (this.lvY + w * d) * dt; this.lookY = y + (d + tmp) * e; this.lvY = (this.lvY - w * tmp) * e; d = this.lookX - x; tmp = (this.lvX + w * d) * dt; this.lookX = x + (d + tmp) * e; this.lvX = (this.lvX - w * tmp) * e;
    if (K) { T[C.px] += clamp((y - this.lookY) * 1.8 + y * 0.45, -1, 1); T[C.py] += clamp(-(x - this.lookX) * 1.8 - x * 0.5, -1, 1); } else if (!this.blinkOff) { T[C.px] += Math.sin(this.t * 0.37) * Math.sin(this.t * 0.71) * 0.35; } // (the eyes go first, the head after; nothing to look at: they wander a little)
  }
  head(dt) {
    const P = this.P; const B = this.bones; const o = this.off; const w = this.gw; const g = this.g; const ph = this.phase * Math.PI * 2; const t = this.t; const calm = 1 - w;
    const roll = g.roll * w * Math.sin(ph - 0.65); const lk = 1; const ly = this.lookY * lk + this.lean; const lx = this.lookX * lk; const drift = this.blinkOff ? 0 : calm * 0.02;
    B.neck.quaternion.setFromEuler(_e.set(P[C.nx] - g.lean * w * 0.5 + lx * 0.35, P[C.ny] + ly * 0.42, P[C.nz] + roll * 0.3));
    B.head.quaternion.setFromEuler(_e.set(P[C.hx] - g.lean * w * 0.4 + lx * 0.65 + this.br * 0.008 + 0.03 * w * Math.sin(2 * ph), P[C.hy] + ly * 0.58 + drift * Math.sin(t * 0.61), P[C.hz] + roll * 0.55 + drift * Math.sin(t * 0.47 + 1)));
    this.headAims(dt); this.qHead0.copy(B.head.quaternion); const own = this.hs.head; if (own && (own.x || own.y || own.z)) B.head.quaternion.multiply(_q.setFromEuler(_e.set(own.x, own.y, own.z))); // (the first head's own turn: the others do not follow it)
    this.qH.copy(this.qC).multiply(B.neck.quaternion); this.pH.fromArray(o.neck).applyQuaternion(this.qC).add(this.pC); // (the neck, in the mesh's space)
    B.head.position.fromArray(o.head).add(_u.set(0, P[C.hpy] + this.br * 0.0012, P[C.hpz]).applyQuaternion(_qi.copy(this.qH).invert())); this.pH.add(_u.copy(B.head.position).applyQuaternion(this.qH)); this.qH.multiply(B.head.quaternion);
    /* the face */
    let blink = 0; if (this.blinkT >= 0) { this.blinkT += dt; const u = this.blinkT / this.blinkDur; blink = u >= 1 ? 0 : Math.min(1, 1.6 * Math.sin(Math.PI * u)); if (u >= 1) this.blinkT = -1; } else if (!this.blinkOff && (this.blinkAt -= dt) <= 0) this.blink();
    const E = this.lookData.m.eye; const lu = clamp(Math.max(P[C.lu], blink), 0, 1); const ld = clamp(P[C.ld], 0, 1); const lv = clamp(P[C.lv], 0, 1); const es = 1 + P[C.es]; const ps = Math.max(0.3, 1 + P[C.ps]) * (1 - lv); const te = clamp(P[C.te], 0, 1); const dr = clamp(P[C.dr], 0, 1); const bl = clamp(P[C.bl], 0, 1); const ck = P[C.ck]; const jaw = clamp(P[C.jaw], 0, Math.max(0, (this.pH.y - this.gy - (this.lookData.m.chin ?? 0.036)) / (0.1 * (this.lookData.m.gape || 1)))); // (the chin on the ground: no room to open it)
   
    const px = clamp(P[C.px], -1, 1) * E.w * 0.115; const py = clamp(P[C.py], -1, 1) * E.h * 0.07; const shut = (b, a, z) => b.scale.set(1, a < 0.03 ? 0.001 : a, a < 0.03 ? 0.001 : Math.min(1, 0.55 + a * 1.5) * z);
    for (let i = 0; i < 2; i += 1) {
      const s = SIDE[i]; const m = i ? -1 : 1; const n = NAMES[i]; const a = Math.min(1, lu + (m > 0 ? Math.max(0, P[C.wk]) : 0)); B[n.eye].scale.set(es, es, 1);
      const pu = B[n.pupil]; pu.position.set(clamp(px - m * clamp(P[C.cx], 0, 1) * E.w * 0.115, -E.w * 0.115, E.w * 0.115), py, 0); pu.scale.set(Math.max(0.001, ps), Math.max(0.001, ps), ps < 0.01 ? 0.001 : 1);
      const he = lv * (1 + 0.07 * Math.sin(t * 7)); B[n.heart].scale.set(Math.max(0.001, he), Math.max(0.001, he), lv < 0.02 ? 0.001 : 1); B[n.heart].position.set(0, 0, 0);
      shut(B[n.lidU], a, 1); shut(B[n.lidD], Math.min(1 - a * 0.6, ld * 0.62), 0.97); B[n.tear].scale.set(te < 0.03 ? 0.001 : 1, Math.max(0.001, te * (1 - 0.7 * lu)), te < 0.03 ? 0.001 : 1); B[n.tear].position.set(o[n.tear][0], o[n.tear][1] + ld * 0.62 * E.h * 0.75, 0);
      { const u = (t * 0.95 + i * 0.47) % 1; const k = dr * Math.min(1, u * 6, (1 - u) * 5); const D = B[n.drop]; D.scale.set(Math.max(0.001, k), Math.max(0.001, k), k < 0.02 ? 0.001 : 1); D.position.set(o[n.drop][0], o[n.drop][1] - u * u * 0.075, o[n.drop][2]); }
      const bo = o[n.brow]; const b = B[n.brow]; b.position.set(bo[0], bo[1] + P[C.br] * 0.014 - lu * 0.004 + P[C.es] * E.h * 0.5, bo[2]); b.rotation.set(0, 0, m * (0.16 - P[C.bt] * 0.3)); // (worried: the inner end up)
      const co = o[n.corner]; const cb = B[n.corner]; cb.position.set(co[0] - m * 0.004 * Math.abs(P[C.co]) + m * ck * 0.004, co[1] + P[C.co] * 0.0075 - jaw * 0.006, co[2]); cb.rotation.z = m * P[C.co] * 0.6;
      B[n.blush].scale.set(1 + ck * 0.1, 1 + ck * 0.1, 1 + ck * 2.4); const f = B[n.flush]; f.scale.set(bl < 0.03 ? 0.001 : 0.55 + bl * 0.45, bl < 0.03 ? 0.001 : 0.4 + bl * 0.6, bl < 0.03 ? 0.001 : 1);
    }
    const nt = P[C.nt]; B.snout.position.set(o.snout[0], o.snout[1] + nt * 0.004 + jaw * 0.004, o.snout[2]); B.snout.rotation.x = -nt * 0.1 - jaw * 0.09; B.snout.scale.set(1 + nt * 0.03, 1 - nt * 0.03, 1);
    B.jaw.rotation.x = jaw * 0.42; B.jaw.position.set(o.jaw[0], o.jaw[1] - jaw * 0.07 * (this.lookData.m.gape || 1), o.jaw[2]); B.maw.scale.set(jaw < 0.03 ? 0.001 : 0.75 + 0.3 * Math.min(1, jaw), jaw < 0.03 ? 0.001 : Math.min(1.1, jaw * 1.02), jaw < 0.03 ? 0.001 : 1);
    this._jaw = jaw; this._lu = lu;
  }
  /** The heads' own aims (rig.heads) on their springs: a turn (rad), the jaw, the lids (with a weight: how much of its own over the shared face), the tongue. */
  headAims(dt) {
    const ids = ['head', ...this.twins.map((T) => T.h.id)]; const H = this.heads; const kt = 1 - Math.exp(-dt * 11); const kf = 1 - Math.exp(-dt * 16); const R = Math.PI / 180;
    for (const id of ids) {
      const a = H && H[id]; let s = this.hs[id]; if (!a && !s) continue; if (!s) s = this.hs[id] = { x: 0, y: 0, z: 0, jaw: 0, jw: 0, lids: 0, lw: 0, tongue: 0 };
      s.x += ((a?.x || 0) * R - s.x) * kt; s.y += ((a?.y || 0) * R - s.y) * kt; s.z += ((a?.z || 0) * R - s.z) * kt;
      s.jw += ((a?.jaw != null ? 1 : 0) - s.jw) * kf; if (a?.jaw != null) s.jaw += (a.jaw - s.jaw) * kf; s.lw += ((a?.lids != null ? 1 : 0) - s.lw) * kf; if (a?.lids != null) s.lids += (a.lids - s.lids) * kf; s.tongue += ((a?.tongue || 0) - s.tongue) * kf;
      if (!a && Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z) + s.jw + s.lw + s.tongue < 0.002) delete this.hs[id];
    }
  }
  /** A head's own mouth, eyes and tongue over the shared face (p: '' the first head, else '<id>_'). */
  ownFace(p, s) {
    const B = this.bones; const o = this.off; const P = this.P; const lick = B[`${p}lick`]; if (lick) { const v = s ? s.tongue : 0; lick.scale.set(v < 0.02 ? 0.001 : 0.6 + 0.4 * v, v < 0.02 ? 0.001 : 0.8 + 0.2 * v, v < 0.02 ? 0.001 : v); lick.rotation.x = -0.35 * Math.sin(Math.PI * Math.min(1, v)); } // (out: it grows from the mouth, curls up as it licks)
    if (!s) return;
    if (s.jw > 0.002) { const j = Math.max(0, this._jaw + (s.jaw - this._jaw) * s.jw); const nt = P[C.nt]; const g = this.lookData.m.gape || 1;
      B[`${p}snout`].position.set(o.snout[0], o.snout[1] + nt * 0.004 + j * 0.004, o.snout[2]); B[`${p}snout`].rotation.x = -nt * 0.1 - j * 0.09;
      B[`${p}jaw`].rotation.x = j * 0.42; B[`${p}jaw`].position.set(o.jaw[0], o.jaw[1] - j * 0.07 * g, o.jaw[2]); B[`${p}maw`].scale.set(j < 0.03 ? 0.001 : 0.75 + 0.3 * Math.min(1, j), j < 0.03 ? 0.001 : Math.min(1.1, j * 1.02), j < 0.03 ? 0.001 : 1); }
    if (s.lw > 0.002) { const a = clamp(this._lu + (s.lids - this._lu) * s.lw, 0, 1); const ld = clamp(P[C.ld], 0, 1);
      for (const e of SIDE) { const u = B[`${p}lidU${e}`]; const d = B[`${p}lidD${e}`]; u.scale.set(1, a < 0.03 ? 0.001 : a, a < 0.03 ? 0.001 : Math.min(1, 0.55 + a * 1.5)); const b = Math.min(1 - a * 0.6, ld * 0.62); d.scale.set(1, b < 0.03 ? 0.001 : b, b < 0.03 ? 0.001 : Math.min(1, 0.55 + b * 1.5) * 0.97); } }
  }
  blink(dur = 0.17) { this.blinkT = 0; this.blinkDur = dur; this.blinkAt = 1.6 + this.rand() * 4; }

  /* ── the arms ── */
  armsTo() {
    const P = this.P; const R = this.rest; const r = this.lookData.points.rest; const br = this.br;
    for (const A of this.arms) {
      const c = A.c; const m = A.m; const h = clamp(P[c + 3], 0, 1); const g = clamp(P[c + 4], 0, 1); _w.set(m * r[0] + P[c], r[1] + P[c + 1] + br * 0.0015, r[2] + P[c + 2]);
      _a.set(_w.x - R.chest[0], _w.y - R.chest[1], _w.z - R.chest[2]).applyQuaternion(this.qC).add(this.pC);
      if (h > 0.001) { _p.set(_w.x - R.head[0], _w.y - R.head[1], _w.z - R.head[2]).applyQuaternion(this.qH).add(this.pH); _a.lerp(_p, h); }
      if (g > 0.001) { _w.y += this.gy; _a.lerp(_w, g); } if (_a.y < this.gy + 0.028) _a.y = this.gy + 0.028;
      A.at.copy(_a); _j.fromArray(A.off).applyQuaternion(this.qC).add(this.pC); const e = P[c + 9]; _u.set(m * (0.55 + e), -0.55 + e * 0.35, -0.6).normalize().applyQuaternion(this.qC); const al = clamp(P[c + 5], 0, 1); const lay = al + (1 - al) * g;
      if (lay > 0.001) { // laid flat: the fingers up (on the face), or forward (on the ground)
        _q.setFromEuler(_z.set(Math.PI + P[c + 7], P[c + 8] * m, m * P[c + 6], 'ZYX')); _q3.copy(h > 0.5 ? this.qH : this.qC).multiply(_q); if (g > 0.5) _q3.setFromEuler(_z.set(-Math.PI / 2, 0, 0)); _q.copy(_q3);
      }
      this.limb(A, A.fore, A.hand, this.qC, _w.copy(_u), lay > 0.001 ? _q : null, lay); if (lay <= 0.001) A.hand.quaternion.setFromAxisAngle(X, -P[c + 7]);
      const s = clamp(P[c + 10], 0, 1); const cu = clamp(-P[c + 10], 0, 1); for (let i = 0; i < 3; i += 1) { A.fing[i].rotation.z = m * (i - 1) * 0.42 * s; A.fing[i].rotation.x = -(1 - lay) * 0.25 * (1 - cu) - (i === 1 ? 0 : 1.5 * cu); } // (s below 0: he points, the outer fingers curled in)
    }
  }

  /* ── what hangs behind: spikes, wings, tail ── */
  backThings(dt) {
    const P = this.P; const B = this.bones; const o = this.off; const w = this.gw; const ph = this.phase * Math.PI * 2; const t = this.t;
    const hy = this.y + this.up + this.pH.y; const hx = this.h + this.lookY + P[C.hy]; const kv = 1 - Math.exp(-dt * 22); if (this.t0 == null) { this.t0 = t; this.hy0 = hy; this.hx0 = hx; } this.headVy += ((hy - this.hy0) / dt - this.headVy) * kv; this.headVx += (wrap(hx - this.hx0) / dt - this.headVx) * kv; this.hy0 = hy; this.hx0 = hx;
    const vy = clamp(this.headVy, -2.2, 2.2); const vx = clamp(this.headVx, -6, 6); const live = this.blinkOff ? 0 : 1;
    for (let i = 0; i < 2; i += 1) {
      const m = i ? -1 : 1; const n = NAMES[i];
      if (B[n.ear1]) { const j = this.ear[i].step(clamp(-vy * 0.5 - m * vx * 0.05 + live * 0.03 * Math.sin(t * 1.3 + i), -0.8, 0.8), dt); const ex = P[C.ex]; B[n.ear1].rotation.set(0, m * Math.max(0, ex) * 0.22, m * clamp(j * 0.4 - ex * 0.42, -0.62, 0.4)); B[n.ear2].rotation.set(0, m * Math.max(0, ex) * 0.2, m * clamp(j * 0.6 - ex * 0.55, -0.9, 0.5)); }
      if (B[n.wing1]) { const j = this.wing[i].step(clamp(-vy * 0.6 + w * 0.2 * Math.sin(2 * ph) + live * 0.05 * Math.sin(t * 1.9 + 0.5), -0.9, 0.9), dt); const wu = P[C.wu]; const wf = P[C.wf]; B[n.wing1].rotation.set(0, m * clamp(0.42 + wf, -0.35, 1.0), m * clamp(wu * 0.55 + j * 0.4, -0.5, 0.95), 'YZX'); B[n.wing2].rotation.set(0, m * clamp(wf * 0.6, -0.3, 0.7), m * clamp(wu * 0.5 + j * 0.7 - 0.05, -0.8, 0.8), 'YZX'); }
    }
    // the tail: every link behind the one before it, a slow snake, its own small swing; no link under the ground
    this.wagK += ((this.wag > 0 ? 1 : 0) - this.wagK) * (1 - Math.exp(-dt * 6)); this.wagP += dt * 11; const n = this.tailB.length; const side = clamp(-this.wz * 0.16, -0.6, 0.6); const rs = this.lookData.m.tailR; const T = this.lookData.m.tail; _q1.copy(B.hips.quaternion); _p.fromArray(o.tail1).applyQuaternion(_q1).add(B.hips.position);
    for (let i = 0; i < n; i += 1) {
      const y = this.link[i][0].step(side * (0.4 + i * 0.15) + 0.1 * Math.sin(ph - i * 0.7) * w + (0.035 + 0.02 * i) * Math.sin(t * 1.15 - i * 0.7) * live + this.wagK * 0.22 * Math.sin(this.wagP - i * 0.6), dt); const x = this.link[i][1].step(clamp(-vy * 0.18, -0.35, 0.35), dt);
      const b = this.tailB[i]; let rx = (i ? P[C.tc] : P[C.tx]) + x; const ry = -P[C.ty] * (i ? 1 : 0.8) + y; _w.set(T[i + 1][0] - T[i][0], T[i + 1][1] - T[i][1], T[i + 1][2] - T[i][2]);
      b.quaternion.setFromEuler(_e.set(rx, ry, 0)); _q2.copy(_q1).multiply(b.quaternion); _u.copy(_w).applyQuaternion(_q2); const low = this.gy + rs[i + 1 < n ? i + 1 : i] + 0.004 - (_p.y + _u.y);
      if (low > 0) { const len = _w.length(); const now = Math.asin(clamp(_u.y / len, -1, 1)); const want = Math.asin(clamp((_u.y + low) / len, -1, 1)); _qi.setFromAxisAngle(_u.set(-_u.z, 0, _u.x).normalize(), want - now); _q2.premultiply(_qi); b.quaternion.copy(_qi.copy(_q1).invert()).multiply(_q2); _u.copy(_w).applyQuaternion(_q2); } // (turned up about the level line across it)
      _p.add(_u); _q1.copy(_q2);
    }
  }
  /** More tails (m.chains): as the tail, each from its own root, the way it points; up with the tail's channels × c.follow. */
  moreTails(dt) {
    const P = this.P; const B = this.bones; const o = this.off; const w = this.gw; const ph = this.phase * Math.PI * 2; const t = this.t; const live = this.blinkOff ? 0.5 : 1; const vy = clamp(this.headVy, -2.2, 2.2);
    for (const ch of this.chains) {
      const { c, k, a } = ch; const T = c.points; const n = ch.bones.length; const f = c.follow ?? 1; const root = B[c.from || 'hips']; _q1.copy(this.rootTurn(root)); _p.copy(this.rootAt(root)).add(_u.fromArray(o[`${c.id}1`]).applyQuaternion(_q1));
      for (let i = 0; i < n; i += 1) {
        const y = ch.link[i][0].step((0.06 + 0.03 * i) * Math.sin(t * (1.0 + k * 0.13) - i * 0.8 + k * 1.7) * live + 0.12 * Math.sin(ph - i * 0.7 + k) * w, dt); const x = ch.link[i][1].step(clamp(-vy * 0.2, -0.35, 0.35) + 0.05 * Math.sin(t * (0.8 + k * 0.11) + k * 2.3 - i * 0.6) * live, dt);
        const b = ch.bones[i]; const rx = ((i ? P[C.tc] : P[C.tx]) * f) + x + (c.lift || 0) * (i ? 0 : 1); _w.set(T[i + 1][0] - T[i][0], T[i + 1][1] - T[i][1], T[i + 1][2] - T[i][2]);
        b.quaternion.setFromAxisAngle(_k.set(0, 1, 0), a).multiply(_q.setFromEuler(_e.set(rx, y, 0))).multiply(_q3.setFromAxisAngle(_k, -a)); _q2.copy(_q1).multiply(b.quaternion); _u.copy(_w).applyQuaternion(_q2); const low = this.gy + c.r[Math.min(i + 1, c.r.length - 1)] + 0.004 - (_p.y + _u.y);
        if (low > 0) { const len = _w.length(); const now = Math.asin(clamp(_u.y / len, -1, 1)); const want = Math.asin(clamp((_u.y + low) / len, -1, 1)); _qi.setFromAxisAngle(_u.set(-_u.z, 0, _u.x).normalize(), want - now); _q2.premultiply(_qi); b.quaternion.copy(_qi.copy(_q1).invert()).multiply(_q2); _u.copy(_w).applyQuaternion(_q2); }
        _p.add(_u); _q1.copy(_q2);
      }
    }
  }
  /** The turn and the place of a bone in the mesh's space. */
  rootTurn(b) { _q3.identity(); for (let x = b; x && x.isBone; x = x.parent) _q3.premultiply(x.quaternion); return _q3; }
  rootAt(b) { _a.set(0, 0, 0); for (let x = b; x && x.isBone; x = x.parent) _a.applyQuaternion(x.quaternion).add(x.position); return _a; }
  /** More heads (m.heads): every bone of the face as the first head's (h.brow: its brows turned more, a look of its own); the head itself turned its own way, and a little alive of its own. */
  moreHeads() {
    const B = this.bones; const P = this.P; const t = this.t; const live = this.blinkOff ? 0.3 : 1;
    for (const T of this.twins) {
      const { h, k } = T; T.head.position.fromArray(T.off).add(_u.copy(B.head.position).sub(_w.fromArray(this.off.head))); const r = h.turn || [0, 0, 0]; const s = k ? -1 : 1;
      T.head.quaternion.copy(this.qHead0).multiply(_q.setFromEuler(_e.set(r[0] + 0.07 * Math.sin(t * 1.3 + k * 2.1) * live, r[1] + s * 0.1 * Math.sin(t * 0.7 + k * 1.3) * live + (P[C.hy] * 0.3), r[2] + 0.06 * Math.sin(t * 0.9 + k) * live)));
      const own = this.hs[h.id]; if (own && (own.x || own.y || own.z)) T.head.quaternion.multiply(_q.setFromEuler(_e.set(own.x, own.y, own.z))); // (its own turn: rig.heads)
      for (const [a, b] of T.pairs) { b.position.copy(a.position); b.quaternion.copy(a.quaternion); b.scale.copy(a.scale); }
      this.ownFace(`${h.id}_`, own);
      if (h.brow) { B[`${h.id}_browL`].rotation.z += h.brow; B[`${h.id}_browR`].rotation.z -= h.brow; } // (its own look: + cross, - worried)
      // never under the ground: the lowest corner of its box (and of its open jaw) at least over it, else the head goes up
      const m = this.lookData.m; const R = this.rootTurn(T.head); _w.set(m.H[0] - m.head[0], m.H[1] - m.head[1], m.H[2] - m.head[2]).applyQuaternion(R); _k.set(0, 1, 0).applyQuaternion(_qi.copy(R).invert());
      const low = this.rootAt(T.head).y + _w.y - (Math.abs(_k.x) * m.half[0] + Math.abs(_k.y) * m.half[1] + Math.abs(_k.z) * m.half[2]) - Math.max(0, this.off.jaw[1] - B.jaw.position.y) - 0.006; const d = this.gy - low;
      if (d > 0) T.head.position.add(_u.set(0, d, 0).applyQuaternion(_qi.copy(this.rootTurn(T.head.parent)).invert()));
    }
  }
  /** A push on the squash spring: + a jump's stretch, - a landing. */
  bump(v) { this.sq.v += v; }
  /** Where a thing carried in both arms stands (the mesh's space): between the two hands. */
  carryAt(out) { return out.addVectors(this.arms[0].at, this.arms[1].at).multiplyScalar(0.5).multiply(this.mesh.scale).setY((this.arms[0].at.y + this.arms[1].at.y) / 2 * this.mesh.scale.y + this.up); }
  dispose() { this.group.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); }
}
const SPINE = ['spine', 'chest']; const SIDE = ['L', 'R'];
const NAMES = SIDE.map((s) => ({ eye: `eye${s}`, pupil: `pupil${s}`, heart: `heart${s}`, tear: `tear${s}`, drop: `drop${s}`, lidU: `lidU${s}`, lidD: `lidD${s}`, brow: `brow${s}`, corner: `corner${s}`, blush: `blush${s}`, flush: `flush${s}`, ear1: `ear${s}1`, ear2: `ear${s}2`, wing1: `wing${s}1`, wing2: `wing${s}2` }));
