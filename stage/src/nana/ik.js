// Two-bone IK for Nana's hands (nana.reach): the hand goes to a point, on top of whatever motion is playing.
// The motion gives the key pose; the IK does the touching (a pot's handle, a book's spine, a door). Things in her hand
// are glued to the hand bone, so they come along.
//
//   upper arm (…Arm) + forearm (…ForeArm), the hand keeps the motion's wrist; the effector is the fist (the grip point
//   of props.js, or a hook of the thing held), solved in world space by the law of cosines; the elbow bends out, down
//   and back (a fixed plane in her chest's frame: no flips).
//   blend: 0..1 fades in and out over `blend` seconds (default 0.35 s); the head looks at the target while reaching
//   unless nana.lookAt is set.
import * as THREE from 'three';
import { SCALE } from './rig.js';
import { PROPS } from './props.js';

const GRIP = new THREE.Vector3(0, -0.16, 0.06).multiplyScalar(SCALE); // the fist in the hand's frame
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();

export class HandIK {
  constructor(nana) {
    this.nana = nana;
    this.hands = { Left: null, Right: null }; // { target, w, to, rate, resolve, reached }
  }

  // target: { x, y, z } (world), { local: [x, y, z] } (metres in her own frame), a THREE.Object3D (followed), 'prop.hook' (a thing in either hand: 'book.spine'),
  // or a hook name the stage knows (nana.hooks: 'door.handle'…); null = let go
  // tip: a hook of the thing in that hand ('ladle.bowl') to bring to the target instead of the fist;
  // circle: [radius m, period s]: the target goes round a small horizontal circle (stirring)
  reach(hand, target, { blend = 0.35, tip = null, circle = null, auto = false } = {}) {
    const h = hand === 'Left' ? 'Left' : 'Right';
    const cur = this.hands[h];
    if (target == null) {
      if (cur) { cur.to = 0; cur.rate = 1 / Math.max(0.01, blend); cur.resolve?.(false); cur.resolve = null; }
      return Promise.resolve(false);
    }
    if (!this.resolve(target, _v)) return Promise.reject(new Error(`reach: no target "${target}"`));
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    cur?.resolve?.(false);
    this.hands[h] = { target, tip, circle, auto, w: cur ? cur.w : 0, to: 1, rate: 1 / Math.max(0.01, blend), resolve, reached: false, err: Infinity };
    return p; // resolves true once the hand is there (fully blended in), false if let go first
  }

  // -> the world point, into out; null if unknown
  resolve(t, out) {
    if (t && t.isObject3D) return t.getWorldPosition(out);
    if (typeof t === 'object' && Number.isFinite(t.x)) return out.set(t.x, t.y ?? 1, t.z);
    if (typeof t === 'object' && Array.isArray(t.local)) { this.nana.object3d.updateWorldMatrix(true, false); return out.set(...t.local).applyMatrix4(this.nana.object3d.matrixWorld); } // a point in her own frame
    if (typeof t !== 'string') return null;
    const [thing, hook] = t.split('.');
    for (const hand of ['Right', 'Left']) {
      const pr = this.nana.model.props;
      if (pr.held[hand] !== thing && pr.shown?.[hand]?.name !== thing) continue; // (also while it is still going into her hand)
      const m = pr.cache.get(`${thing}:${hand}`);
      const p = PROPS[thing].hooks?.[hook || Object.keys(PROPS[thing].hooks || {})[0]];
      if (!m || !p) continue;
      m.updateWorldMatrix(true, false);
      const k = (m.userData.full || 1) / (m.scale.x || 1); // (where the hook is at full size, while the thing grows or shrinks in hand)
      return out.set(p[0] * SCALE * k, p[1] * SCALE * k, p[2] * SCALE * k).applyMatrix4(m.matrixWorld);
    }
    const hk = this.nana.hooks?.[t];
    return hk ? this.resolve(hk, out) : null;
  }

  get active() { return ['Left', 'Right'].some((h) => this.hands[h]?.w > 0); }
  target(hand) { const r = this.hands[hand]; return r && r.to > 0 ? r.target : null; }

  update(dt) {
    const bones = this.nana.model.bones;
    let first = true;
    for (const h of ['Right', 'Left']) { // (the right first: the left often holds on to what the right holds)
      const r = this.hands[h];
      if (!r) continue;
      r.w += Math.sign(r.to - r.w) * Math.min(Math.abs(r.to - r.w), r.rate * dt);
      if (r.w <= 0 && r.to === 0) { this.hands[h] = null; continue; }
      if (first) { this.nana.object3d.updateMatrixWorld(true); first = false; }
      // (a target or tip that went away, e.g. the thing was put down: keep the last one while the hand lets go)
      let T = this.resolve(r.target, new THREE.Vector3());
      if (!T) { r.to = 0; if (!r.lastT) continue; T = r.lastT.clone(); }
      r.lastT = T.clone();
      if (r.circle) { // [rx, period, rz]: round (stirring) or a flat ellipse (sweeping side to side), in her own frame
        const a = (this.nana.time / r.circle[1]) * Math.PI * 2;
        T.add(new THREE.Vector3(Math.cos(a) * r.circle[0], 0, Math.sin(a) * (r.circle[2] ?? r.circle[0])).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.nana.heading));
      }
      const handBone = bones[`${h}Hand`];
      const tipW = r.tip ? this.resolve(r.tip, new THREE.Vector3()) : null;
      const tipLocal = tipW ? handBone.worldToLocal(tipW) : r.tip && r.lastTip ? r.lastTip.clone() : GRIP.clone();
      if (tipW) r.lastTip = tipLocal.clone();
      solve(bones[`${h}Arm`], bones[`${h}ForeArm`], handBone, T, r.w * r.w * (3 - 2 * r.w), h === 'Left' ? 1 : -1, tipLocal); // (eased in and out: stage-motion)
      const eff = handBone.localToWorld(tipLocal.clone());
      r.err = eff.distanceTo(T);
      if (!r.reached && r.w >= 1 && r.err < 0.03) { r.reached = true; r.resolve?.(true); r.resolve = null; }
    }
  }
}

// world-space two-bone solve, blended by w into the bones' current (animated) local rotations
function solve(arm, fore, hand, T, w, side, tip = GRIP) {
  const S = arm.getWorldPosition(new THREE.Vector3());
  const E = fore.getWorldPosition(new THREE.Vector3());
  const F = hand.localToWorld(tip.clone()); // the fist or the tip of the thing held (forearm + hand + thing: one rigid piece)
  const a = S.distanceTo(E);
  const b = E.distanceTo(F);
  const toT = T.clone().sub(S);
  const d = THREE.MathUtils.clamp(toT.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const dir = toT.normalize();
  // the bend plane: the elbow out, down and back (in her chest's frame): stable from frame to frame (the motion's own
  // elbow flips when the arm points at the target)
  let pole = new THREE.Vector3(0.45 * side, -1, -0.5).applyQuaternion(arm.parent.getWorldQuaternion(_q));
  pole.addScaledVector(dir, -pole.dot(dir));
  if (pole.lengthSq() < 1e-8) pole = new THREE.Vector3(side, 0, 0).applyQuaternion(arm.parent.getWorldQuaternion(_q));
  pole.normalize();
  const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const E2 = S.clone().addScaledVector(dir, a * cosA).addScaledVector(pole, a * Math.sqrt(1 - cosA * cosA));
  const F2 = S.clone().addScaledVector(dir, d);
  const armLocal0 = arm.quaternion.clone();
  const foreLocal0 = fore.quaternion.clone();
  // upper arm: turn (E - S) onto (E2 - S), in world, then back to local
  rotateBoneWorld(arm, E.clone().sub(S).normalize(), E2.clone().sub(S).normalize());
  arm.updateMatrixWorld(true);
  const E1 = fore.getWorldPosition(new THREE.Vector3());
  const F1 = hand.localToWorld(tip.clone());
  rotateBoneWorld(fore, F1.sub(E1).normalize(), F2.sub(E1).normalize());
  // blend with the motion's pose
  if (w < 1) { arm.quaternion.copy(armLocal0.slerp(arm.quaternion, w)); fore.quaternion.copy(foreLocal0.slerp(fore.quaternion, w)); }
  arm.updateMatrixWorld(true);
}

function rotateBoneWorld(bone, from, to) {
  const delta = _q.setFromUnitVectors(from, to);
  const world = bone.getWorldQuaternion(_q2);
  const parentWorld = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const nw = delta.multiply(world); // (delta is _q: reused)
  bone.quaternion.copy(parentWorld.invert().multiply(nw));
}
