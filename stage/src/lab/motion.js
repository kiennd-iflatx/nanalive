// How smooth Nana moves, in numbers (stage-motion): run her in node frame by frame and measure
//   footSlide  how far a foot slides while it stands on the ground (cm per step: should be ~0)
//   jerk       the largest angular acceleration of any joint (deg/s²): a sudden change of a joint's turning speed
//   stillness  the longest stretch with no joint moving (s): she should never stand stiff
//   props      how a thing in hand goes and comes: the time from full size to gone (0 = it popped)
//   armSwing   how far the arms swing (deg): carrying a tray they should not
// Shared by the tests (test/motion.test.js) and scripts/motion-report.js.
import * as THREE from 'three';
import { BONE_NAMES } from '../nana/rig.js';

export const FPS = 30;
const _q = new THREE.Quaternion(); const _v = new THREE.Vector3();

// one frame of her: every bone's local rotation, the feet's world points, the props' scale per hand
function snap(nana) {
  nana.object3d.updateMatrixWorld(true);
  const b = nana.model.bones; const q = {};
  for (const n of BONE_NAMES) if (b[n]) q[n] = b[n].quaternion.clone();
  const foot = (s) => { const a = b[`${s}Foot`].getWorldPosition(new THREE.Vector3()); const t = b[`${s}ToeBase`].getWorldPosition(new THREE.Vector3()); return a.add(t).multiplyScalar(0.5); };
  const props = {};
  for (const h of ['Right', 'Left']) { const pr = nana.model.props; if (pr.view) props[h] = pr.view(h); else { const m = pr.mesh(h); props[h] = m && m.visible ? { name: pr.held[h], s: 1 } : null; } } // (older rigs: shown or not)
  return { q, feet: { Left: foot('Left'), Right: foot('Right') }, root: nana.position.clone(), heading: nana.heading, props, clip: nana.motion };
}

// run fn(t) each frame for secs (fn may start acts / walks); -> Promise of frames (the acts' steps are promises: they
// go on between frames, as in the browser)
const tick = () => new Promise((r) => (typeof setImmediate === 'function' ? setImmediate(r) : setTimeout(r, 0)));
export async function record(nana, secs, fn = null, dt = 1 / FPS) {
  const frames = [];
  const n = Math.round(secs / dt);
  for (let i = 0; i < n; i += 1) {
    fn?.(i * dt, i);
    await tick();
    nana.update(dt);
    frames.push({ t: (i + 1) * dt, ...snap(nana) });
  }
  return frames;
}

// a foot is on the ground while it is within 1.2 cm of its lowest point in the run and lower than the other foot;
// its slide = how far it moves along the ground while it stays there. -> { steps, mean, max } (cm)
export function footSlide(frames, { from = 0, to = Infinity } = {}) {
  const F = frames.filter((f) => f.t >= from && f.t <= to);
  const steps = [];
  for (const s of ['Left', 'Right']) {
    const o = s === 'Left' ? 'Right' : 'Left';
    const low = Math.min(...F.map((f) => f.feet[s].y));
    let start = null; let last = null;
    const end = () => { if (start && last && last.t - start.t >= 0.06) steps.push({ foot: s, at: start.t, cm: Math.hypot(last.feet[s].x - start.feet[s].x, last.feet[s].z - start.feet[s].z) * 100 }); start = null; };
    for (const f of F) {
      const down = f.feet[s].y <= low + 0.012 && f.feet[s].y <= f.feet[o].y + 0.005;
      if (down) { if (!start) start = f; last = f; } else end();
    }
    end();
  }
  steps.sort((a, b) => a.at - b.at);
  const cms = steps.map((x) => x.cm);
  return { steps, mean: cms.length ? cms.reduce((a, b) => a + b, 0) / cms.length : 0, max: cms.length ? Math.max(...cms) : 0 };
}

// angular velocity of each bone (rad/s, as a vector in its parent's frame) between two frames
function omega(a, b, dt) {
  const out = {};
  for (const n of Object.keys(b.q)) {
    _q.copy(a.q[n]).invert().multiply(b.q[n]);
    if (_q.w < 0) { _q.x *= -1; _q.y *= -1; _q.z *= -1; _q.w *= -1; }
    const ang = 2 * Math.acos(Math.min(1, _q.w)); const s = Math.sqrt(Math.max(1e-12, 1 - _q.w * _q.w));
    out[n] = ang < 1e-6 ? new THREE.Vector3() : new THREE.Vector3(_q.x / s, _q.y / s, _q.z / s).multiplyScalar(ang / dt);
  }
  return out;
}

// the largest joint acceleration (deg/s²) and speed (deg/s) in a time window; which bone, when.
// Her root turning is a joint too (the walk's turn): heading change per frame.
export function jerk(frames, { from = 0, to = Infinity, bones = null } = {}) {
  const D = 180 / Math.PI;
  let best = { acc: 0, vel: 0, bone: null, t: 0 }; let prevW = null; let prevH = null;
  for (let i = 1; i < frames.length; i += 1) {
    const a = frames[i - 1]; const b = frames[i]; const dt = b.t - a.t;
    const w = omega(a, b, dt);
    const h = Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)) / dt;
    if (prevW && b.t >= from && b.t <= to) {
      for (const n of Object.keys(w)) {
        if (bones && !bones.includes(n)) continue;
        const acc = _v.copy(w[n]).sub(prevW[n]).length() / dt * D;
        if (acc > best.acc) best = { ...best, acc, bone: n, t: b.t };
        best.vel = Math.max(best.vel, w[n].length() * D);
      }
      const hacc = Math.abs(h - prevH) / dt * D;
      if (!bones && hacc > best.acc) best = { ...best, acc: hacc, bone: 'heading', t: b.t };
    }
    prevW = w; prevH = h;
  }
  return best;
}

// the longest stretch (s) in which no joint turns faster than minDeg per second
export function stillness(frames, { minDeg = 0.5 } = {}) {
  let run = 0; let best = 0;
  for (let i = 1; i < frames.length; i += 1) {
    const dt = frames[i].t - frames[i - 1].t;
    const w = omega(frames[i - 1], frames[i], dt);
    const moving = Object.values(w).some((v) => v.length() * 180 / Math.PI > minDeg);
    run = moving ? 0 : run + dt; best = Math.max(best, run);
  }
  return best;
}

// each change of a thing in hand: how long it took from full size to gone, and from nothing to full size (s)
export function props(frames, hand = 'Right') {
  const out = [];
  for (let i = 1; i < frames.length; i += 1) {
    const a = frames[i - 1].props[hand]; const b = frames[i].props[hand];
    const an = a?.name || null; const bn = b?.name || null;
    if (an === bn) continue;
    // went: look back for when it was last full size
    if (an) { let j = i - 1; while (j > 0 && frames[j - 1].props[hand]?.name === an && frames[j].props[hand].s < 0.999) j -= 1; out.push({ went: an, at: frames[i].t, secs: frames[i].t - frames[j].t }); }
    if (bn) { let j = i; while (j < frames.length - 1 && frames[j + 1].props[hand]?.name === bn && frames[j].props[hand].s < 0.999) j += 1; out.push({ came: bn, at: frames[i].t, secs: frames[j].t - frames[i].t }); }
  }
  return out;
}

// how far her arms swing (deg): the largest angle between two poses of each upper arm in a time window
export function armSwing(frames, { from = 0, to = Infinity } = {}) {
  const F = frames.filter((f) => f.t >= from && f.t <= to);
  let best = 0;
  for (const b of ['LeftArm', 'RightArm']) for (let i = 0; i < F.length; i += 3) for (let j = i + 3; j < F.length; j += 3) best = Math.max(best, F[i].q[b].angleTo(F[j].q[b]) * 180 / Math.PI);
  return best;
}
