// Plays the motion library (clips.js) on the skeleton: cross-fades between body motions (0.3-0.5 s, no jump), hand
// motions layered over the body's on a bone mask (nana.layer), one-shot gestures that fade back to what was playing.
// Pure math on THREE quaternions: runs the same in the browser and in node (the tests).
import * as THREE from 'three';
import { BONE_NAMES, SCALE } from './rig.js';
import { CLIPS } from './clips.js';

const D2R = Math.PI / 180;
const ease = (u) => u * u * (3 - 2 * u);
const _e = new THREE.Euler();

// A clip ready to sample. Hand-made clips (keys of Euler degrees) go through their keys on a smooth curve
// (stage-motion): a monotone cubic per angle (Fritsch–Carlson), so a joint keeps its speed through a key it passes on
// the way and stops only where it turns back or holds (no overshoot, a held pose stays held); a loop's ends join; a
// one-shot starts and ends at rest. clip.interp = 'ease' keeps the old way (each key eased in and out). Library clips
// (dense samples, retarget.js) slerp straight between samples.
export function compile(clip) {
  if (clip._c) { if (!clip._c.mode) clip._c.mode = 'linear'; return clip._c; }
  const bones = new Set(clip.mask || []);
  for (const [, pose] of clip.keys) for (const b of Object.keys(pose)) bones.add(b);
  if (!clip.mask) for (const b of BONE_NAMES) bones.add(b); // a body motion owns every bone (unnamed = rest)
  const times = clip.keys.map((k) => k[0]);
  const tracks = {}; const eul = {}; const tan = {};
  const loop = !!clip.loop;
  for (const b of bones) {
    eul[b] = clip.keys.map(([, pose]) => pose[b] || [0, 0, 0]);
    tracks[b] = eul[b].map((r) => new THREE.Quaternion().setFromEuler(_e.set(r[0] * D2R, r[1] * D2R, r[2] * D2R, 'XYZ')));
    tan[b] = monotone(times, eul[b], loop);
  }
  let root = null;
  if (clip.root) {
    const rt = clip.root.map((k) => k[0]); const rv = clip.root.map((k) => k[1]);
    root = { times: rt, v: rv.map((x) => new THREE.Vector3(...x)), raw: rv, tan: monotone(rt, rv, loop && rt.length > 1 && rt[rt.length - 1] >= clip.dur - 1e-6) };
  }
  clip._c = { times, tracks, root, bones: [...bones], eul, tan, mode: clip.interp === 'ease' ? 'ease' : 'cubic' };
  return clip._c;
}

// per key, per channel: the slope (units/s) of a monotone cubic through the points (Fritsch–Carlson)
function monotone(times, vals, loop) {
  const n = times.length; const ch = vals[0]?.length || 0;
  const out = vals.map(() => new Array(ch).fill(0));
  if (n < 2) return out;
  for (let c = 0; c < ch; c += 1) {
    const d = []; for (let k = 0; k < n - 1; k += 1) d.push((vals[k + 1][c] - vals[k][c]) / ((times[k + 1] - times[k]) || 1));
    const m = new Array(n).fill(0);
    for (let k = 1; k < n - 1; k += 1) m[k] = d[k - 1] * d[k] > 0 ? (d[k - 1] + d[k]) / 2 : 0;
    // a loop whose last key is its first: the ends share a slope
    if (loop && n > 2 && Math.abs(vals[0][c] - vals[n - 1][c]) < 1e-9) { const e = d[n - 2] * d[0] > 0 ? (d[n - 2] + d[0]) / 2 : 0; m[0] = e; m[n - 1] = e; }
    for (let k = 0; k < n - 1; k += 1) {
      if (d[k] === 0) { m[k] = 0; m[k + 1] = 0; continue; }
      const a = m[k] / d[k]; const b = m[k + 1] / d[k];
      if (a < 0) m[k] = 0; if (b < 0) m[k + 1] = 0;
      const h = a * a + b * b;
      if (h > 9) { const t = 3 / Math.sqrt(h); m[k] = t * a * d[k]; m[k + 1] = t * b * d[k]; }
    }
    for (let k = 0; k < n; k += 1) out[k][c] = m[k];
  }
  return out;
}

function hermite(times, vals, tan, i, j, u, c) {
  const h = (times[j] - times[i]) || 1; const u2 = u * u; const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * vals[i][c] + (u3 - 2 * u2 + u) * h * tan[i][c] + (-2 * u3 + 3 * u2) * vals[j][c] + (u3 - u2) * h * tan[j][c];
}

// the two keys t is between and how far: into SA, SB, SU (read at once: sampling runs for every body on every frame, nothing is made)
let SA = 0; let SB = 0; let SU = 0;
function segment(times, t, shape = ease) {
  if (t <= times[0]) { SA = SB = SU = 0; return; }
  const n = times.length;
  if (t >= times[n - 1]) { SA = SB = n - 1; SU = 0; return; }
  let i = 0;
  while (i < n - 2 && t >= times[i + 1]) i += 1;
  SA = i; SB = i + 1; SU = shape((t - times[i]) / (times[i + 1] - times[i] || 1));
}
const flat = (u) => u;

// -> { q: { bone: Quaternion }, root: Vector3 (drawing units) }
export function sample(clip, t, out = { q: {}, root: new THREE.Vector3() }) {
  if (clip.live) return clip.live(out); // (a motion worked out elsewhere on its own clock: the song show, src/song/performer.js)
  const c = compile(clip);
  if (c.mode === 'cubic') {
    segment(c.times, t, flat); const a = SA; const b = SB; const u = SU;
    for (const bone of c.bones) {
      const E = c.eul[bone];
      const x = a === b ? E[a][0] : hermite(c.times, E, c.tan[bone], a, b, u, 0);
      const y = a === b ? E[a][1] : hermite(c.times, E, c.tan[bone], a, b, u, 1);
      const z = a === b ? E[a][2] : hermite(c.times, E, c.tan[bone], a, b, u, 2);
      (out.q[bone] = out.q[bone] || new THREE.Quaternion()).setFromEuler(_e.set(x * D2R, y * D2R, z * D2R, 'XYZ'));
    }
  } else {
    segment(c.times, t, c.mode === 'ease' ? ease : flat); const a = SA; const b = SB; const u = SU;
    for (const bone of c.bones) {
      const tr = c.tracks[bone];
      out.q[bone] = (out.q[bone] || new THREE.Quaternion()).copy(tr[a]).slerp(tr[b], u);
    }
  }
  if (c.root) {
    const R = c.root;
    if (c.mode === 'cubic' && R.raw) {
      segment(R.times, t, flat); const ra = SA; const rb = SB; const ru = SU;
      if (ra === rb) out.root.copy(R.v[ra]);
      else out.root.set(hermite(R.times, R.raw, R.tan, ra, rb, ru, 0), hermite(R.times, R.raw, R.tan, ra, rb, ru, 1), hermite(R.times, R.raw, R.tan, ra, rb, ru, 2));
    } else {
      segment(R.times, t, c.mode === 'ease' ? ease : flat); const ra = SA; const rb = SB; const ru = SU;
      out.root.copy(R.v[ra]).lerp(R.v[rb], ru);
    }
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

/** The last motion of a list that is not on its way out (or undefined). */
export const lastOn = (list) => { for (let i = list.length - 1; i >= 0; i -= 1) if (list[i].to > 0) return list[i]; return undefined; };
const staying = (a) => a.to > 0 || a.w > 0.001;
const ACC = new Float64Array(BONE_NAMES.length); const ADDS = [];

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
    this.adds = {};         // name -> { bone: Quaternion }: more of the same (stage-motion: breathing, the hand's dip)
  }

  get current() { const a = lastOn(this.base); return a ? a.clip.name : null; }

  has(name) { return !!this.clips[name]; }

  // A body motion. A clip with a mask (nod, turn the page) is layered instead, once, and fades away at its end.
  play(name, { loop, fade = 0.35, speed = 1 } = {}) {
    // (bugs 20/12) a name with no motion: the rest loop, never nothing (the bones would keep a half pose or the bind pose)
    const clip = this.clips[name] || (name !== 'idle' && this.clips.idle ? (console.warn(`[anim] no motion "${name}": idle`), this.clips.idle) : null);
    if (!clip) return Promise.reject(new Error(`no motion "${name}"`));
    if (clip.mask) return this.layer(name, { fade: Math.min(fade, 0.25), once: true });
    const isLoop = loop ?? clip.loop;
    // a big change of pose takes a little longer (no joint faster than ~300°/s on the way: stage-motion)
    if (fade > 0 && this.base.length) {
      const s0 = sample(clip, 0, this._tmp); let far = 0;
      for (const b of BONE_NAMES) { const q = this.pose.q[b]; if (q && s0.q[b]) far = Math.max(far, q.angleTo(s0.q[b])); }
      fade = Math.max(fade, Math.min(0.9, (far * 1.5) / 5.2));
    }
    for (const a of this.base) { if (a.to > 0) { a.to = 0; a.rate = 1 / Math.max(0.01, fade); a.resolve?.(); a.resolve = null; } }
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    const entry = { clip, t: 0, w: fade > 0 && this.base.length ? 0 : 1, to: 1, rate: 1 / Math.max(0.01, fade), speed, loop: isLoop, done: false, resolve };
    if (entry.w === 1) this.base = [];
    this.base.push(entry);
    if (isLoop) this.lastLoop = clip.name;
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
    for (const a of list) if (!staying(a)) return list.filter(staying);
    return list;
  }

  update(dt) {
    this.base = this.advance(this.base, dt, true);
    this.layers = this.advance(this.layers, dt, false);
    const P = this.pose;
    const acc = ACC.fill(-1); // (per bone: the weight so far, -1 = none yet)
    let first = true;
    let wSum = 0;
    for (const a of this.base) {
      if (a.w <= 0) continue;
      const s = sample(a.clip, a.t, this._tmp);
      const w = ease(a.w); // (stage-motion: the cross-fade eases in and out: no sudden start of the joints' turning)
      wSum += w;
      for (let i = 0; i < BONE_NAMES.length; i += 1) {
        const b = BONE_NAMES[i]; const q = s.q[b];
        if (!q) continue;
        if (first || acc[i] < 0) { (P.q[b] = P.q[b] || new THREE.Quaternion()).copy(q); acc[i] = w; } else { P.q[b].slerp(q, w / (acc[i] + w)); acc[i] += w; }
      }
      if (first) P.root.copy(s.root); else P.root.lerp(s.root, w / wSum);
      first = false;
    }
    for (const l of this.layers) {
      if (l.w <= 0) continue;
      const s = sample(l.clip, l.t, this._tmp);
      const w = ease(l.w);
      for (const b of l.mask) if (s.q[b]) (P.q[b] = P.q[b] || new THREE.Quaternion()).slerp(s.q[b], w);
    }
    // to the bones
    ADDS.length = 0; for (const k in this.adds) ADDS.push(this.adds[k]);
    for (const b of BONE_NAMES) {
      const bone = this.bones[b];
      if (!bone) continue;
      if (P.q[b]) bone.quaternion.copy(P.q[b]); else bone.quaternion.identity();
      if (this.extra[b]) bone.quaternion.multiply(this.extra[b]);
      for (let i = 0; i < ADDS.length; i += 1) if (ADDS[i][b]) bone.quaternion.multiply(ADDS[i][b]);
    }
    const h = this.bones.Hips;
    if (h) h.position.copy(this.rest.Hips).addScaledVector(P.root, SCALE);
    return P;
  }
}
