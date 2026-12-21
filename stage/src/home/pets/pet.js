// One pet's body: the skeleton moved, every frame, from a pose, a face, a gait and what the ground does. Nothing here
// knows why (index.js decides). What makes it smooth: every channel (poses.js) goes to its aim on a critically damped
// spring, never a cut; the paws are planted in the WORLD and the legs reach them by two-bone IK, so a standing paw does
// not slide by construction; the ears, the cheeks, the tongue and the tail swing on springs of their own behind the body.
//   const pet = new Pet('dog');  parent.add(pet.group)
//   pet.pose = 'sit'; pet.face = 'happy'; pet.look = { x, y, z } | null; pet.add[i] (a bit's own channels, on top)
//   pet.update(dt, { x, y, z, heading, air, ride, ground: (x, z) => y })   (all in world metres; the group is set by the caller's frame)
import * as THREE from 'three';
import { LOOKS } from './looks.js';
import { buildPet } from './build.js';
import { CHANNELS, FACE_FROM, compile } from './poses.js';
import { FEET, GAITS, gaitFor, cadence } from './gaits.js';

const N = CHANNELS.length; const C = Object.fromEntries(CHANNELS.map((c, i) => [c, i]));
const COMPILED = { dog: null, cat: null };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const hyp = (a, b) => Math.sqrt(a * a + b * b); // (Math.hypot makes a number object a call)
const ease = (u) => u * u * (3 - 2 * u);
const q = () => new THREE.Quaternion(); const v3 = () => new THREE.Vector3();
const _q = q(); const _q1 = q(); const _q2 = q(); const _qi = q(); const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _d = v3(); const _p = v3(); const _u = v3(); const _k = v3(); const _a = v3(); const _j = v3();
const DOWN = new THREE.Vector3(0, -1, 0);
const FC = FEET.map((f) => ({ x: C[`${f}x`], y: C[`${f}y`], z: C[`${f}z`], p: C[`${f}p`] }));
const RATE = { body: 8.5, face: 15, look: 6 }; // (1/s: the springs' speeds)

/** Where a two-bone leg's joint goes: the joint J, the ankle A, the bones l1, l2, bent toward `pole` (a unit vector). Writes the
 *  knee to `out`; -> how much the leg is stretched (1: not at all). Shared with the tests. */
export function solveLeg(J, A, l1, l2, pole, out) {
  _d.subVectors(A, J); let d = _d.length(); if (d < 1e-6) { _d.set(0, -1, 0); d = 1e-6; } else _d.divideScalar(d);
  const full = (l1 + l2) * 0.998; const k = d > full ? d / full : 1; const a = l1 * k; const b = l2 * k; const D = Math.max(d, Math.abs(a - b) + 1e-4);
  const c = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1); const s = Math.sqrt(1 - c * c);
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)); const pl = _p.length(); if (pl > 1e-5) _p.divideScalar(pl); else _p.set(0, 0, 1);
  out.copy(J).addScaledVector(_d, a * c).addScaledVector(_p, a * s);
  return k;
}

/** A soft spring that overshoots (an ear, a cheek): f Hz, z its damping. */
class Jiggle {
  constructor(f, z) { this.w = f * 2 * Math.PI; this.z = z; this.x = 0; this.v = 0; }
  step(aim, dt) { for (let t = dt; t > 1e-6; t -= 1 / 60) { const h = Math.min(t, 1 / 60); this.v += (this.w * this.w * (aim - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; }
}

export class Pet {
  get C() { return C; } // (the channels' places: the lab, the tests)
  constructor(kind, { material = null, rand = Math.random } = {}) {
    this.kind = kind; this.rand = rand; this.lookData = LOOKS[kind]; Object.assign(this, buildPet(this.lookData, { material }));
    const set = (COMPILED[kind] ||= compile(kind)); this.poses = set.poses; this.faces = set.faces;
    this.P = new Float64Array(N); this.V = new Float64Array(N); this.T = new Float64Array(N); this.add = new Float64Array(N); // (now, speed, aim, a bit's own)
    this.pose = 'stand'; this.face = 'neutral'; this.look = null; this.rate = 1; this.breath = 1; this.wag = 0; this.blinkOff = false;
    this.t = rand() * 20; this.first = true;
    const R = this.rest; this.ankle = R.pawFL[1]; this.hipsRest = R.hips;
    this.feet = FEET.map((f, i) => { // (F: where the paw is in the world; P0: where it left; u: how far through its step)
      const r = R[`paw${f}`]; const top = R[`leg${f}`]; const kn = R[`shin${f}`];
      return { f, i, rest: [r[0], 0, r[2]], F: v3(), P0: v3(), T: v3(), E: v3(), yaw: 0, yaw0: 0, u: -1, dur: 0.2, planted: true, free: false, lift: 0.04, pitch: 0, up: 0,
        l1: top[1] - kn[1], l2: kn[1] - r[1], off: this.off[`leg${f}`], parent: f[0] === 'H' ? 'hips' : 'chest', pole: new THREE.Vector3(0, 0, f[0] === 'H' ? 1 : -1),
        upper: this.bones[`leg${f}`], shin: this.bones[`shin${f}`], paw: this.bones[`paw${f}`], stretch: 1, slid: 0 };
    });
    this.x = 0; this.y = 0; this.z = 0; this.h = 0; this.vx = 0; this.vz = 0; this.vy = 0; this.wz = 0; this.speed = 0; this.moving = false;
    this.phase = rand(); this.gait = 'walk'; this.g = { ...GAITS.walk, off: [...GAITS.walk.off] }; this.gw = 0; this.gwAim = 0; this.lean = 0;
    this.sq = new Jiggle(2.6, 0.36); this.earL = new Jiggle(3.1, 0.24); this.earR = new Jiggle(3.4, 0.24); this.earTwL = new Jiggle(5, 0.35); this.earTwR = new Jiggle(5, 0.35);
    this.cheekJ = new Jiggle(3.8, 0.22); this.tongueX = new Jiggle(2.7, 0.22); this.tongueZ = new Jiggle(2.4, 0.2); this.tailY = new Jiggle(2.2, 0.35); this.tailX = new Jiggle(2.4, 0.35);
    this.lookY = 0; this.lookX = 0; this.lvY = 0; this.lvX = 0; this.blinkAt = 1 + rand() * 3; this.blinkT = -1; this.wagP = 0; this.headVy = 0; this.headVx = 0; this.hy0 = 0; this.hx0 = 0;
    this.gy = 0; this.slope = 0; this.tumble = 0; this.pH = v3(); this.qH = q(); this.pC = v3(); this.qC = q(); this.seatY = 0; this.seatV = 0; this.seatP = 0; this.seat = new THREE.Object3D(); this.group.add(this.seat);
    this.up = 0; // (how high over its ground it is drawn: a hop of its own, a bit's)
  }

  /** At once in its pose at a place (the first frame, a jump of the whole animal). */
  snap(f) { // (and on its ground at once)
    this.x = f.x; this.y = f.y; this.z = f.z; this.h = f.heading; this.vx = this.vz = this.vy = this.wz = this.speed = 0; this.moving = false; this.first = false; this.gy = f.air ? 0 : f.ground(f.x, f.z) - f.y; this.slope = 0; this.gw = 0;
    const sin = Math.sin(this.h); const cos = Math.cos(this.h);
    for (const ft of this.feet) { this.homeOf(ft, this.x, this.z, sin, cos, ft.F); ft.F.y = f.ground(ft.F.x, ft.F.z); ft.yaw = this.h; ft.u = -1; ft.planted = true; ft.E.set(0, 0, 0); }
  }

  /** The place in the world under a foot's home for a body at (x, z) turned (sin, cos). */
  homeOf(ft, x, z, sin, cos, out) {
    const P = this.P; const c = FC[ft.i]; const lx = ft.rest[0] + P[c.x]; const lz = ft.rest[2] + P[c.z];
    return out.set(x + lx * cos + lz * sin, 0, z - lx * sin + lz * cos);
  }

  update(dt, f) {
    if (dt <= 0) return; this.t += dt;
    if (this.first) this.snap(f);
    const P = this.P; const T = this.T; const V = this.V; const pose = this.poses[this.pose] || this.poses.stand;
    // how it goes: speed and turning, from where it is put
    const ivx = (f.x - this.x) / dt; const ivz = (f.z - this.z) / dt; const ivy = (f.y - this.y) / dt; const iw = wrap(f.heading - this.h) / dt; const kv = 1 - Math.exp(-dt * 14);
    this.vx += (ivx - this.vx) * kv; this.vz += (ivz - this.vz) * kv; this.vy += (ivy - this.vy) * kv; this.wz += (iw - this.wz) * kv;
    this.x = f.x; this.y = f.y; this.z = f.z; this.h = f.heading; const sin = Math.sin(this.h); const cos = Math.cos(this.h);
    const spd = this.speed = hyp(this.vx, this.vz); const eff = hyp(spd, this.wz * 0.13);
    this.moving = !f.air && (this.moving ? eff > 0.045 : eff > 0.085);
    /* the aim of every channel */
    const standing = this.moving && !f.air ? this.poses.stand : pose; T.set(standing.v);
    const face = this.faces[this.face] || this.faces.neutral; for (let i = 0; i < face.length; i += 1) T[FACE_FROM + i] += face[i];
    this.gwAim = this.moving ? 1 : 0; this.gw += (this.gwAim - this.gw) * (1 - Math.exp(-dt * (this.moving ? 9 : 7)));
    for (let i = 0; i < N; i += 1) T[i] += this.add[i];
    this.lookStep(dt, sin, cos);
    { // the springs
      const wb = RATE.body * standing.rate * this.rate; const eb = Math.exp(-wb * dt); const wf = RATE.face * Math.max(1, this.rate); const ef = Math.exp(-wf * dt);
      for (let i = 0; i < N; i += 1) { const w = i < FACE_FROM ? wb : wf; const e = i < FACE_FROM ? eb : ef; const d = P[i] - T[i]; const tmp = (V[i] + w * d) * dt; P[i] = T[i] + (d + tmp) * e; V[i] = (V[i] - w * tmp) * e; }
    }
    this.stepFeet(dt, f, standing.free || f.air, sin, cos);
    this.bodyBones(dt, f);
    this.legs(sin, cos);
    this.headBones(dt, f);
    this.tailBones(dt);
    this.mesh.position.y = this.up;
    if (this.tumble) { const c = 0.26; this.mesh.rotation.x = this.tumble; this.mesh.position.set(0, this.up + c - c * Math.cos(this.tumble), -c * Math.sin(this.tumble)); } else if (this.mesh.rotation.x) { this.mesh.rotation.x = 0; this.mesh.position.set(0, this.up, 0); }
  }

  /* ── the paws ── */
  stepFeet(dt, f, free, sin, cos) {
    const want = this.moving ? gaitFor(this.kind, Math.max(this.speed, Math.abs(this.wz) * 0.13), this.gait) : this.gait;
    if (want !== this.gait) this.gait = want;
    const g = this.g; const G = GAITS[this.gait]; const k = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < GKEYS.length; i += 1) { const key = GKEYS[i]; g[key] += (G[key] - g[key]) * k; }
    for (let i = 0; i < 4; i += 1) { let d = G.off[i] - g.off[i]; d -= Math.round(d); g.off[i] += d * k; }
    const v = Math.max(this.speed, Math.abs(this.wz) * 0.13); const F = this.f = cadence(g, v); if (this.moving) this.phase = (this.phase + F * dt) % 1;
    const stance = g.duty / F; const swing = clamp((1 - g.duty) / F, 0.09, 0.3);
    let busy = 0; for (const ft of this.feet) if (ft.u >= 0) busy += 1;
    for (const ft of this.feet) {
      const c = FC[ft.i];
      if (free) { // lying down, in the air: the paw follows the pose (from where it stood, without a jump)
        this.freeAim(ft, sin, cos, _a);
        if (!ft.free) { ft.free = true; ft.planted = false; ft.E.subVectors(ft.F, _a); ft.u = -1; }
        ft.E.multiplyScalar(Math.exp(-dt * 7)); ft.F.copy(_a).add(ft.E); const gy = f.air ? -1e3 : f.ground(ft.F.x, ft.F.z); if (ft.F.y < gy) ft.F.y = gy;
        ft.yaw += wrap(this.h - ft.yaw) * (1 - Math.exp(-dt * 10)); ft.up = P0(this.P[c.y]); ft.pitch = this.P[c.p]; continue;
      }
      if (ft.free) { ft.free = false; ft.u = -1; const gy = f.ground(ft.F.x, ft.F.z); if (ft.F.y > gy + 0.012) { ft.u = 0; ft.dur = 0.16; ft.P0.copy(ft.F); ft.yaw0 = ft.yaw; ft.lift = 0; ft.planted = false; } else { ft.planted = true; ft.F.y = gy; } }
      const lifted = this.P[c.y] > 0.012; // (a pose holds this paw up: licking, pushing, scratching)
      if (lifted || ft.held) {
        ft.held = lifted; this.homeOf(ft, this.x, this.z, sin, cos, _a); const y0 = f.ground(_a.x, _a.z); _a.y = y0 + Math.max(0, this.P[c.y]);
        if (ft.planted || ft.u >= 0) { ft.planted = false; ft.u = -1; ft.E.subVectors(ft.F, _a); }
        ft.E.multiplyScalar(Math.exp(-dt * 11)); ft.F.copy(_a).add(ft.E); ft.pitch = this.P[c.p]; ft.yaw += wrap(this.h - ft.yaw) * (1 - Math.exp(-dt * 10));
        if (!lifted) { ft.planted = true; ft.F.y = f.ground(ft.F.x, ft.F.z); } continue;
      }
      if (ft.u < 0) { // it stands: does it step now?
        const ph = (this.phase - g.off[ft.i] + 1) % 1; this.homeOf(ft, this.x, this.z, sin, cos, _a); const away = hyp(_a.x - ft.F.x, _a.z - ft.F.z);
        let go = false;
        if (this.moving) go = (ph >= g.duty && ph < g.duty + (1 - g.duty) * 0.55 && away > 0.012) || away > g.reach * 0.62 + 0.03;
        else if (away > 0.022 || Math.abs(wrap(this.h - ft.yaw)) > 0.3) { const pair = this.feet[3 - ft.i]; go = busy === 0 || (busy === 1 && pair.u >= 0 && pair.u < 0.35); } // (standing: put right, a diagonal pair at a time)
        if (go) { ft.u = 0; ft.planted = false; ft.P0.copy(ft.F); ft.yaw0 = ft.yaw; ft.dur = this.moving ? swing : 0.17; ft.lift = this.moving ? g.lift * (0.55 + 0.45 * Math.min(1, v / 0.7)) : 0.022 + Math.min(0.02, away * 0.2); busy += 1; }
      }
      if (ft.u >= 0) { // it swings: to where its home will be in the middle of its next stance
        ft.u = Math.min(1, ft.u + dt / ft.dur); const left = (1 - ft.u) * ft.dur; const ahead = left + (this.moving ? stance / 2 : 0); const hh = this.h + this.wz * ahead;
        this.homeOf(ft, this.x + this.vx * ahead, this.z + this.vz * ahead, Math.sin(hh), Math.cos(hh), ft.T); ft.T.y = f.ground(ft.T.x, ft.T.z);
        const e = ease(ft.u); ft.F.lerpVectors(ft.P0, ft.T, e); ft.up = Math.sin(Math.PI * Math.pow(ft.u, 0.85)) * ft.lift; ft.F.y += ft.up + Math.max(0, Math.abs(ft.T.y - ft.P0.y) - 0.01) * Math.sin(Math.PI * ft.u) * 0.6;
        { const gy = f.ground(ft.F.x, ft.F.z); if (ft.F.y < gy) ft.F.y = gy; } // (over a step's edge, never through it)
        ft.yaw = ft.yaw0 + wrap(hh - ft.yaw0) * e; ft.pitch = (ft.f[0] === 'H' ? 0.75 : 0.6) * Math.sin(Math.PI * Math.min(1, ft.u * 1.25)) * Math.min(1, ft.lift / 0.045);
        if (ft.u >= 1) { ft.u = -1; ft.planted = true; ft.pitch = 0; ft.up = 0; ft.F.y = ft.T.y; }
      } else ft.pitch *= Math.exp(-dt * 20);
    }
    { const ft = this.feet[this.tick = ((this.tick || 0) + 1) & 3]; if (ft.planted) ft.F.y += (f.ground(ft.F.x, ft.F.z) - ft.F.y) * 0.3; } // (the ground's height known better, or changed: one paw a frame)
    // the ground under the body: its middle and its slope, from the paws' ground
    let fr = 0; let hi = 0; if (!f.air) { this.groundAt(f, sin, cos); fr = this.gF; hi = this.gB; }
    const kg = 1 - Math.exp(-dt * 12); this.gy += ((fr + hi) / 2 - this.gy) * kg; this.slope += (Math.atan2(hi - fr, 0.3) - this.slope) * kg;
  }
  groundAt(f, sin, cos) { const a = f.ground(this.x + sin * 0.13, this.z + cos * 0.13); const b = f.ground(this.x - sin * 0.17, this.z - cos * 0.17); this.gF = a - f.y; this.gB = b - f.y; }
  /** The paw's place in a pose that carries its feet (lying: on the ground; fb: with the body). */
  freeAim(ft, sin, cos, out) {
    const P = this.P; const c = FC[ft.i]; const lx = ft.rest[0] + P[c.x]; const ly = P[c.y]; const lz = ft.rest[2] + P[c.z]; const fb = P[C.fb]; let x = lx; let y = ly; let z = lz;
    if (fb > 0.001) { // (turned with the hips about them)
      _u.set(lx - this.hipsRest[0], ly - this.hipsRest[1], lz - this.hipsRest[2]); _q.setFromEuler(_e.set(P[C.pitch], P[C.yaw], P[C.roll])); _u.applyQuaternion(_q); _u.x += P[C.x]; _u.y += this.hipsRest[1] + P[C.y]; _u.z += this.hipsRest[2] + P[C.z];
      x += (_u.x - x) * fb; y += (_u.y - y) * fb; z += (_u.z - z) * fb;
    }
    return out.set(this.x + x * cos + z * sin, this.y + this.gy + y, this.z - x * sin + z * cos);
  }

  /* ── the back ── */
  bodyBones(dt, f) {
    const P = this.P; const B = this.bones; const o = this.off; const g = this.g; const w = this.gw; const ph = this.phase * Math.PI * 2; const calm = f.ride ? 0.3 : 1;
    const amp = w * Math.min(1, 0.35 + this.speed / 0.8);
    const sm = Math.min(1, Math.max(0, g.per - 1)); // (per 2: walk, trot; per 1: the gallop)
    const bob = -g.bob * amp * calm * (sm * Math.cos(2 * ph + (this.gait === 'trot' ? Math.PI * 0.2 : 0)) + (1 - sm) * -Math.cos(ph - 6.1)) - g.low * amp;
    const roll = -g.roll * amp * Math.sin(ph) * (f.ride ? 0.6 : 1); const yaw = g.yaw * amp * Math.cos(ph);
    const gp = -g.pitch * amp * calm * Math.cos(ph - 0.94); const gb = g.bend * amp * calm * Math.sin(ph - 0.35); // (the back opens as the hind legs push, closes as they swing under)
    const br = Math.sin(this.t * (1.9 + 1.2 * Math.max(0, this.breath - 1))) * this.breath; this.brNow = br;
    const turn = clamp(this.wz * 0.13, -0.55, 0.55) * w; this.lean += (turn - this.lean) * (1 - Math.exp(-dt * 8));
    const lean = this.lean;
    const pitch = P[C.pitch] + gp + this.slope; const by = P[C.by] + lean; const bx = P[C.bx] - gb; const bz = -roll * 1.1;
    B.hips.position.set(P[C.x], this.hipsRest[1] + P[C.y] + this.gy + bob + br * 0.0022, this.hipsRest[2] + P[C.z]);
    B.hips.quaternion.setFromEuler(_e.set(pitch + gb * 0.45, P[C.yaw] + yaw - by * 0.25, P[C.roll] + roll - lean * 0.12 * Math.min(1, this.speed)));
    this.pC.copy(B.hips.position); this.qC.copy(B.hips.quaternion);
    for (const n of SPINE) { // (chained by hand: the front legs need the chest's place before three works the matrices out)
      const b = B[n]; b.quaternion.setFromEuler(_e.set(bx / 3, by / 3 - yaw * 0.6, bz / 3)); this.pC.add(_u.fromArray(o[n]).applyQuaternion(this.qC)); this.qC.multiply(b.quaternion);
    }
    // flatter and wider, taller and thinner: a landing's squash, the breath of a sleeper; the whole skin, feet on the ground
    const s = clamp(P[C.sq] + this.sq.step(0, dt) + (this.breath > 1.05 ? br * 0.012 : 0), -0.3, 0.3); this.sqNow = s;
    this.mesh.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.35);
    // where a rider sits: with the body, softened
    const seat = (this.hipsRest[1] + P[C.y] + this.gy + bob) * 0.5 + (this.pC.y + (this.hipsRest[1] - this.rest.chest[1])) * 0.5 - this.hipsRest[1]; const ks = 1 - Math.exp(-dt * 9); this.seatY += (seat * (1 + s) - this.seatY) * ks; this.seatP += (clamp(pitch, -0.25, 0.25) * 0.6 - this.seatP) * ks;
    const S = this.lookData.seat; this.seat.position.set(S[0] + P[C.x], S[1] + this.seatY, S[2] + P[C.z]); this.seat.rotation.set(this.seatP, 0, 0);
  }

  legs(sin, cos) {
    const sx = 1 / this.mesh.scale.x; const sy = 1 / this.mesh.scale.y; const sz = 1 / this.mesh.scale.z; const B = this.bones;
    for (const ft of this.feet) {
      const hind = ft.parent === 'hips'; const qp = hind ? B.hips.quaternion : this.qC; const pp = hind ? B.hips.position : this.pC;
      _j.fromArray(ft.off).applyQuaternion(qp).add(pp);
      const wx = ft.F.x - this.x; const wz = ft.F.z - this.z; // the paw, in the pet's own space (the skin's squash taken back: a planted paw stays where it is)
      const paw = _q.setFromEuler(_e.set(ft.pitch, wrap(ft.yaw - this.h), 0)); const fb = ft.free ? this.P[C.fb] : 0; if (fb > 0.01) { _q2.setFromEuler(_e.set(this.P[C.pitch], 0, this.P[C.roll])).slerp(_qi.identity(), 1 - fb); paw.premultiply(_q2); }
      _a.set((wx * cos - wz * sin) * sx, (ft.F.y - this.y) * sy, (wx * sin + wz * cos) * sz); _a.y += this.ankle; if (ft.pitch > 0.02) _a.y += Math.sin(Math.min(1.2, ft.pitch)) * 0.05;
      const flat = _j.y - _a.y; const long = _u.subVectors(_j, _a).length(); const up = ft.free ? 1.6 : clamp((0.8 - flat / long) * 5, 0, 1.6); // (a leg laid out: its joint up, off the ground)
      const k = ft.stretch = solveLeg(_j, _a, ft.l1, ft.l2, _u.copy(ft.pole).applyQuaternion(ft.free ? _qi.identity() : qp).setY(up).normalize(), _k);
      _q1.setFromUnitVectors(DOWN, _p.subVectors(_k, _j).normalize()); _q2.setFromUnitVectors(DOWN, _p.subVectors(_a, _k).normalize());
      ft.upper.quaternion.copy(_qi.copy(qp).invert()).multiply(_q1); ft.shin.quaternion.copy(_qi.copy(_q1).invert()).multiply(_q2); ft.paw.quaternion.copy(_qi.copy(_q2).invert()).multiply(paw);
      ft.shin.position.set(0, -ft.l1 * k, 0); ft.paw.position.set(0, -ft.l2 * k, 0);
    }
  }

  /* ── the look, the head, the face ── */
  lookStep(dt, sin, cos) {
    let y = 0; let x = 0; const L = this.look;
    if (L) {
      const dx = L.x - this.x; const dz = L.z - this.z; const lx = dx * cos - dz * sin; const lz = dx * sin + dz * cos; const hgt = this.rest.head[1] + 0.1 + this.P[C.y];
      y = clamp(Math.atan2(lx, Math.max(0.05, lz)), -1.15, 1.15); if (lz < -0.1 && Math.abs(lx) < 0.3) y *= 0.4; x = clamp(-Math.atan2(L.y - this.y - hgt, Math.max(0.35, hyp(dx, dz))), -0.62, 0.45);
    }
    // the eyes go first (at once, the face's spring), the head after
    const wY = L && L.fast ? 12 : RATE.look; const e = Math.exp(-wY * dt);
    let d = this.lookY - y; let tmp = (this.lvY + wY * d) * dt; this.lookY = y + (d + tmp) * e; this.lvY = (this.lvY - wY * tmp) * e;
    d = this.lookX - x; tmp = (this.lvX + wY * d) * dt; this.lookX = x + (d + tmp) * e; this.lvX = (this.lvX - wY * tmp) * e;
    this.T[C.px] += clamp((y - this.lookY) * 1.8 + y * 0.25, -1, 1); this.T[C.py] += clamp(-(x - this.lookX) * 1.8 - x * 0.4, -1, 1);
  }

  headBones(dt) {
    const P = this.P; const B = this.bones; const o = this.off; const w = this.gw; const ph = this.phase * Math.PI * 2; const g = this.g; const dog = this.kind === 'dog';
    // the head keeps level over a moving back: it takes back most of the back's own pitch, roll and yaw
    _e.setFromQuaternion(this.qC); const bpx = _e.x - (P[C.pitch] + P[C.bx]); const byaw = _e.y; const brl = _e.z - P[C.roll] * 1;
    const lk = (1 - 0.75 * Math.min(1, P[C.fb])) * (1 - 0.35 * w); const nod = w * (this.gait === 'gallop' ? 0.09 : 0.05) * Math.sin((g.per > 1.5 ? 2 : 1) * ph + 0.6);
    const ly = this.lookY * lk + this.lean * 0.9; const lx = this.lookX * lk;
    B.neck.position.set(o.neck[0], o.neck[1], o.neck[2]);
    B.neck.quaternion.setFromEuler(_e.set(P[C.nx] - bpx * 0.4 + lx * 0.35, P[C.ny] + ly * 0.42 - (byaw - P[C.by]) * 0.4, P[C.nz] - brl * 0.4));
    const waddle = dog ? 0.55 * g.roll * w * Math.sin(ph + 0.5) : 0;
    B.head.position.set(o.head[0], o.head[1] + P[C.hpy] + (this.brNow || 0) * 0.0015, o.head[2] + P[C.hpz]);
    B.head.quaternion.setFromEuler(_e.set(P[C.hx] - bpx * 0.4 + lx * 0.65 + nod, P[C.hy] + ly * 0.58 - (byaw - P[C.by]) * 0.3, P[C.hz] - brl * 0.45 + waddle));
    /* what hangs behind it: how the head goes up and down and turns */
    const hy = this.y + this.up + this.gy + P[C.y] + P[C.hpy] - 0.27 * (P[C.pitch] + this.slope) + (B.hips.position.y - this.hipsRest[1]) * 0.6; const hx = this.h + this.lookY + P[C.hy];
    const kv = 1 - Math.exp(-dt * 22); this.headVy += ((hy - this.hy0) / dt - this.headVy) * kv; this.headVx += (wrap(hx - this.hx0) / dt - this.headVx) * kv; this.hy0 = hy; this.hx0 = hx;
    const vy = clamp(this.headVy, -2.2, 2.2); const vx = clamp(this.headVx, -7, 7); const run = Math.min(1, this.speed / 2) * w;
    const tilt = P[C.hz]; const flop = dog ? 1 : 0.32;
    const eL = this.earL.step(clamp(-vy * 0.62 - vx * 0.1 + run * 0.35 * Math.sin(ph) - tilt * 0.5, -1.1, 1.3), dt) * flop; const eR = this.earR.step(clamp(-vy * 0.62 + vx * 0.1 + run * 0.35 * Math.sin(ph + 0.4) + tilt * 0.5, -1.1, 1.3), dt) * flop;
    const tw = this.earTwL.step(this.twL || 0, dt); const tr = this.earTwR.step(this.twR || 0, dt);
    const ex = P[C.ex] + run * 0.25; const ez = P[C.ez];
    if (dog) {
      B.earL1.rotation.set(-ex * 0.35, 0, ez * 0.5 + eL * 0.22 + tw * 0.5); B.earR1.rotation.set(-ex * 0.35, 0, -(ez * 0.5 + eR * 0.22 + tr * 0.5));
      B.earL2.rotation.set(-ex * 0.5, 0, clamp(ez * 0.75 + eL * 0.85 + P[C.ef] + tw, -0.32, 1.9)); B.earR2.rotation.set(-ex * 0.5, 0, -clamp(ez * 0.75 + eR * 0.85 + P[C.ef] + tr, -0.32, 1.9));
    } else {
      B.earL1.rotation.set(-ex * 0.6, ex * 0.5, -(ex * 0.45 - ez * 0.2) + eL * 0.2 - tw * 0.6); B.earR1.rotation.set(-ex * 0.6, -ex * 0.5, ex * 0.45 - ez * 0.2 - eR * 0.2 + tr * 0.6);
      B.earL2.rotation.set(-ex * 0.3, 0, -ex * 0.15 + eL * 0.35 - tw * 0.4); B.earR2.rotation.set(-ex * 0.3, 0, ex * 0.15 - eR * 0.35 + tr * 0.4);
    }
    const ck = this.cheekJ.step(clamp(-vy * 0.03, -0.022, 0.022), dt); const ckx = vx * 0.0012;
    /* the face */
    let blink = 0;
    if (this.blinkT >= 0) { this.blinkT += dt; const u = this.blinkT / this.blinkDur; blink = u >= 1 ? 0 : Math.min(1, 1.6 * Math.sin(Math.PI * u)); if (u >= 1) this.blinkT = -1; } else if (!this.blinkOff && (this.blinkAt -= dt) <= 0) this.blink();
    const lu = Math.min(1, Math.max(P[C.lu], blink)); const ld = Math.max(0, P[C.ld]); const es = 1 + P[C.es]; const E = this.lookData.eye; const r = E.r; const ap = dog ? 0.0105 * (1 - 0.5 * Math.abs(P[C.px])) : 0;
    const psc = Math.max(0.3, 1 + P[C.ps]); const px = clamp(P[C.px], -1, 1) * r * 0.27; const py = clamp(P[C.py], -1, 1) * r * 0.2;
    for (let i = 0; i < 2; i += 1) {
      const s = SIDE[i]; const m = i ? -1 : 1;
      const a = Math.min(1, lu + (m > 0 ? Math.max(0, P[C.wk]) : 0)); const eye = B[EYE[s]]; eye.scale.setScalar(es);
      const pu = B[PUPIL[s]]; pu.position.set(px + m * ap, py + (dog ? m * -0.002 : 0), o[PUPIL[s]][2]); pu.scale.set(psc, psc, 1);
      B[LIDU[s]].scale.set(1, Math.max(0.001, a), Math.min(1, 0.02 + Math.min(0.5, a * 4) + a * 1.15)); B[LIDD[s]].scale.set(1, Math.max(0.001, ld * 0.62), Math.min(1, 0.02 + ld * 5));
      const bo = o[BROW[s]]; const b = B[BROW[s]]; b.position.set(bo[0], bo[1] + P[C.br] * 0.017 - lu * 0.004, bo[2]); b.rotation.set(0, 0, m * (-P[C.bt] * 0.24)); // (worried: the inner end up)
      const co = o[CORNER[s]]; const cb = B[CORNER[s]]; cb.position.set(co[0], co[1] + P[C.co] * 0.014, co[2]); cb.rotation.z = m * P[C.co] * 0.25;
      const ko = o[CHEEK[s]]; const kb = B[CHEEK[s]]; kb.position.set(ko[0] + ckx, ko[1] + ck + P[C.ck] * 0.01, ko[2]); kb.scale.setScalar(1 + P[C.ck] * 0.08);
    }
    const jaw = Math.max(0, P[C.jaw]); B.jaw.rotation.x = jaw * 0.9 + Math.abs(ck) * 2; B.jaw.position.set(o.jaw[0], o.jaw[1] - jaw * 0.018, o.jaw[2]);
    const tg = clamp(P[C.tg], 0, 1.3); const t1 = B.tongue1; const t2 = B.tongue2; const on = tg > 0.03;
    t1.scale.setScalar(on ? 1 : 0.001); t1.position.set(o.tongue1[0], o.tongue1[1], o.tongue1[2] - (1 - Math.min(1, tg)) * 0.055); t1.rotation.y = this.tongueX.step(clamp(vx * 0.07, -0.5, 0.5), dt) * 0.4;
    t2.scale.set(1, on ? 0.25 + 0.75 * tg : 0.001, 1); t2.rotation.set(clamp(this.tongueZ.step(clamp(-vy * 0.4 - run * 0.7, -1.2, 0.5), dt), -1.3, 0.25) - jaw * 0.6, 0, this.tongueX.x * 0.9);
  }

  blink(dur = 0.17) { this.blinkT = 0; this.blinkDur = dur; this.blinkAt = 1.6 + this.rand() * 4; }

  tailBones(dt) {
    const P = this.P; const B = this.bones; const dog = this.kind === 'dog'; const t = this.t; const vy = clamp(this.headVy, -2, 2);
    this.wagK = (this.wagK || 0) + ((this.wag > 0 ? 1 : 0) - (this.wagK || 0)) * (1 - Math.exp(-dt * 6)); this.wagP += dt * (dog ? 15 : 5);
    const lag = this.tailY.step(clamp(-this.wz * 0.13, -0.8, 0.8), dt); const up = this.tailX.step(clamp(-vy * 0.35, -0.7, 0.7), dt); const w = this.gw; const ph = this.phase * Math.PI * 2;
    if (dog) { // (the curl: small and quick)
      const wg = Math.sin(this.wagP) * 0.55 * this.wagK; const uncurl = this.speed > 1.4 ? w * 0.15 : 0;
      for (let i = 0; i < 5; i += 1) B[TAIL[i]].rotation.set((i ? P[C.tc] * -1 : P[C.tx]) + up * 0.3 - uncurl * (i ? 0.6 : -0.6), 0, (i ? 0.25 : 0.8) * (wg + lag * 0.5 + P[C.ty] + Math.sin(t * 2.1) * 0.03 + w * 0.12 * Math.sin(ph)));
      return;
    }
    // the cat's: a slow snake along five joints, a flick at the tip
    const amp = 0.1 + 0.16 * this.wagK; for (let i = 0; i < 5; i += 1) {
      const s = Math.sin(t * 1.25 - i * 0.75) * amp * (0.4 + i * 0.22) + this.wagK * Math.sin(this.wagP - i * 0.6) * 0.2;
      B[TAIL[i]].rotation.set((i ? P[C.tc] : P[C.tx]) + up * 0.25 + Math.sin(t * 0.9 - i * 0.6) * 0.035, P[C.ty] * (i ? 1 : 0.7) + s + lag * 0.3 + w * 0.06 * Math.sin(ph - i * 0.5), 0);
    }
  }

  /** A push on the squash spring: + a jump's stretch, - a landing. */
  bump(v) { this.sq.v += v; }
}
const GKEYS = ['duty', 'reach', 'fMin', 'lift', 'bob', 'per', 'roll', 'yaw', 'pitch', 'bend', 'low'];
const P0 = (y) => (y > 0 ? y : 0);
const SPINE = ['spine1', 'spine2', 'chest']; const SIDE = ['L', 'R']; const both = (n) => ({ L: `${n}L`, R: `${n}R` });
const EYE = both('eye'); const PUPIL = both('pupil'); const LIDU = both('lidU'); const LIDD = both('lidD'); const BROW = both('brow'); const CORNER = both('corner'); const CHEEK = both('cheek');
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
