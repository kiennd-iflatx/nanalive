// Plays the motion library (clips.js) on the skeleton: cross-fades between body motions (0.3-0.5 s, no jump), hand
// motions layered over the body's on a bone mask (nana.layer), one-shot gestures that fade back to what was playing.
// Pure math on THREE quaternions: runs the same in the browser and in node (the tests).
import * as THREE from 'three';
import { BONE_NAMES, SCALE } from './rig.js';
import { CLIPS } from './clips.js';

const D2R = Math.PI / 180;
const ease = (u) => u * u * (3 - 2 * u);
const _e = new THREE.Euler();

// A clip ready to sample: per bone a quaternion per key, the root offsets as vectors.
export function compile(clip) {
  if (clip._c) return clip._c;
  const bones = new Set(clip.mask || []);
  for (const [, pose] of clip.keys) for (const b of Object.keys(pose)) bones.add(b);
  if (!clip.mask) for (const b of BONE_NAMES) bones.add(b); // a body motion owns every bone (unnamed = rest)
  const times = clip.keys.map((k) => k[0]);
  const tracks = {};
  for (const b of bones) {
    tracks[b] = clip.keys.map(([, pose]) => {
      const r = pose[b] || [0, 0, 0];
      return new THREE.Quaternion().setFromEuler(_e.set(r[0] * D2R, r[1] * D2R, r[2] * D2R, 'XYZ'));
    });
  }
  const root = clip.root ? { times: clip.root.map((k) => k[0]), v: clip.root.map((k) => new THREE.Vector3(...k[1])) } : null;
  clip._c = { times, tracks, root, bones: [...bones] };
  return clip._c;
}

function segment(times, t) {
  if (t <= times[0]) return [0, 0, 0];
  const n = times.length;
  if (t >= times[n - 1]) return [n - 1, n - 1, 0];
  let i = 0;
  while (i < n - 2 && t >= times[i + 1]) i += 1;
  return [i, i + 1, ease((t - times[i]) / (times[i + 1] - times[i] || 1))];
}

// -> { q: { bone: Quaternion }, root: Vector3 (drawing units) }
export function sample(clip, t, out = { q: {}, root: new THREE.Vector3() }) {
  const c = compile(clip);
  const [a, b, u] = segment(c.times, t);
  for (const bone of c.bones) {
    const tr = c.tracks[bone];
    out.q[bone] = (out.q[bone] || new THREE.Quaternion()).copy(tr[a]).slerp(tr[b], u);
  }
  if (c.root) {
    const [ra, rb, ru] = segment(c.root.times, t);
    out.root.copy(c.root.v[ra]).lerp(c.root.v[rb], ru);
  } else out.root.set(0, 0, 0);
  return out;
}

// Where her face turns during a whole clip, from her body (stage-fix3, for the camera: the head bone at one instant can
// say "¾ front" while the look swings 110° the next second, home_look at the jetty end): the head's yaw against the
// hips' frame (rest pose faces +z, every bone's rest rotation is none), sampled at 10 per second.
// -> { min, max, mid, swing } radians, + = to her left (the same sense as nana.heading)
const HEAD_CHAIN = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
const spans = new Map();
export function headSpan(clip) {
  if (!clip) return { min: 0, max: 0, mid: 0, swing: 0 };
  if (spans.has(clip)) return spans.get(clip);
  const q = new THREE.Quaternion(); const f = new THREE.Vector3(); const s = { q: {}, root: new THREE.Vector3() };
  let min = Infinity; let max = -Infinity;
  const n = Math.max(2, Math.ceil((clip.dur || 1) * 10));
  for (let i = 0; i <= n; i += 1) {
    sample(clip, ((clip.dur || 1) * i) / n, s);
    q.identity(); for (const b of HEAD_CHAIN) if (s.q[b]) q.multiply(s.q[b]);
    f.set(0, 0, 1).applyQuaternion(q);
    if (Math.hypot(f.x, f.z) < 0.2) continue; // (looking straight down: no yaw)
    const y = Math.atan2(f.x, f.z); min = Math.min(min, y); max = Math.max(max, y);
  }
  const r = Number.isFinite(min) ? { min, max, mid: (min + max) / 2, swing: max - min } : { min: 0, max: 0, mid: 0, swing: 0 };
  spans.set(clip, r);
  return r;
}

export class Animator {
  // bones: { name: THREE.Bone }; rest: { name: rest position (Vector3, metres) }
  constructor(bones, rest, { clips = CLIPS, onClip = null } = {}) {
    this.bones = bones;
    this.rest = rest;
    this.clips = clips;
    this.base = [];         // [{ clip, t, w, to, rate, speed, done, resolve }]
    this.layers = [];       // the same, with a mask
    this.onClip = onClip;   // (clip) when a body motion starts (props, faces)
    this.lastLoop = 'idle';
    this.pose = { q: {}, root: new THREE.Vector3() };
    this._tmp = { q: {}, root: new THREE.Vector3() };
    this.extra = {};        // bone -> Quaternion multiplied after blending (look-at)
  }

  get current() { const a = this.base.filter((x) => x.to > 0).at(-1); return a ? a.clip.name : null; }

  has(name) { return !!this.clips[name]; }

  // A body motion. A clip with a mask (nod, turn the page) is layered instead, once, and fades away at its end.
  play(name, { loop, fade = 0.35, speed = 1 } = {}) {
    const clip = this.clips[name];
    if (!clip) return Promise.reject(new Error(`no motion "${name}"`));
    if (clip.mask) return this.layer(name, { fade: Math.min(fade, 0.25), once: true });
    const isLoop = loop ?? clip.loop;
    for (const a of this.base) { if (a.to > 0) { a.to = 0; a.rate = 1 / Math.max(0.01, fade); a.resolve?.(); a.resolve = null; } }
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    const entry = { clip, t: 0, w: fade > 0 && this.base.length ? 0 : 1, to: 1, rate: 1 / Math.max(0.01, fade), speed, loop: isLoop, done: false, resolve };
    if (entry.w === 1) this.base = [];
    this.base.push(entry);
    if (isLoop) this.lastLoop = name;
    this.onClip?.(clip, 'base');
    return p;
  }

  // Hand motions on top (stir, hold, pour): only the bones of the clip's mask; null = take the layer away.
  layer(name, { fade = 0.3, once = false } = {}) {
    for (const l of this.layers) { if (l.to > 0) { l.to = 0; l.rate = 1 / Math.max(0.01, fade); l.resolve?.(); l.resolve = null; } }
    if (!name) return Promise.resolve();
    const clip = this.clips[name];
    if (!clip) return Promise.reject(new Error(`no motion "${name}"`));
    const mask = clip.mask || clip.maskWhenLayered || ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    this.layers.push({ clip, mask, t: 0, w: 0, to: 1, rate: 1 / Math.max(0.01, fade), speed: 1, loop: once ? false : clip.loop, once, done: false, resolve });
    this.onClip?.(clip, 'layer');
    return p;
  }

  setSpeed(s) { const a = this.base.at(-1); if (a) a.speed = s; }

  advance(list, dt, isBase) {
    for (const a of list) {
      a.w += Math.sign(a.to - a.w) * Math.min(Math.abs(a.to - a.w), a.rate * dt);
      a.t += dt * a.speed;
      const dur = a.clip.dur;
      if (a.loop) { if (a.t >= dur) a.t %= dur; continue; }
      if (a.t >= dur && !a.done) {
        a.t = dur;
        a.done = true;
        if (a.to > 0) {
          a.resolve?.(); a.resolve = null;
          if (isBase) {
            const next = a.clip.next || (a.clip.then === 'back' ? this.lastLoop : null);
            if (next && this.clips[next]) this.play(next, { fade: 0.35 });
          } else if (a.once || a.clip.then === 'back') { a.to = 0; a.rate = 1 / 0.25; }
        }
      }
    }
    return list.filter((a) => a.to > 0 || a.w > 0.001);
  }

  update(dt) {
    this.base = this.advance(this.base, dt, true);
    this.layers = this.advance(this.layers, dt, false);
    const P = this.pose;
    const acc = {};
    let first = true;
    let wSum = 0;
    for (const a of this.base) {
      if (a.w <= 0) continue;
      const s = sample(a.clip, a.t, this._tmp);
      wSum += a.w;
      for (const b of BONE_NAMES) {
        const q = s.q[b];
        if (!q) continue;
        if (first || acc[b] == null) { (P.q[b] = P.q[b] || new THREE.Quaternion()).copy(q); acc[b] = a.w; } else { P.q[b].slerp(q, a.w / (acc[b] + a.w)); acc[b] += a.w; }
      }
      if (first) P.root.copy(s.root); else P.root.lerp(s.root, a.w / wSum);
      first = false;
    }
    for (const l of this.layers) {
      if (l.w <= 0) continue;
      const s = sample(l.clip, l.t, this._tmp);
      for (const b of l.mask) if (s.q[b]) (P.q[b] = P.q[b] || new THREE.Quaternion()).slerp(s.q[b], l.w);
    }
    // to the bones
    for (const b of BONE_NAMES) {
      const bone = this.bones[b];
      if (!bone) continue;
      if (P.q[b]) bone.quaternion.copy(P.q[b]); else bone.quaternion.identity();
      if (this.extra[b]) bone.quaternion.multiply(this.extra[b]);
    }
    const h = this.bones.Hips;
    if (h) h.position.copy(this.rest.Hips).addScaledVector(P.root, SCALE);
    return P;
  }
}
