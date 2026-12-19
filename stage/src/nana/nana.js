// stage.nana: the character the live app drives (NANA-V2-DEV §4).
//   nana.play(name, { loop, fade })   a body motion (clips.js names); Promise when it ends (a loop: when replaced)
//   nana.layer(name)                  a hand motion over the body's (stir, hold_front…); null = off
//   nana.walkTo(spotOrPoint, { speed, carry })  turns smoothly, walks (walk_slow / walk / jog by speed), steps around
//                                     obstacles (stage.obstacles); Promise on arrival
//   nana.face(expression)  nana.talk(on)  nana.lookAt(point | null)  nana.hold(prop | null, hand?)
//   nana.reach(hand, target | null, { blend })  a hand to a point / a hook, over the motion (ik.js)
//   nana.position  nana.heading  (heading 0 = facing +z, radians, turning left = +)
//   nana.update(dt)
// Extra (named in the NOP): nana.setLook(name), nana.setHat(on), nana.object3d, nana.actor (act-map.js: brain acts).
import * as THREE from 'three';
import { buildModel } from './model.js';
import { Animator, headSpan } from './animator.js';
import { CLIPS } from './clips.js';
import { faceName, FACES } from './faces.js';
import { propName } from './props.js';
import { createActor, preferClip, TALKING } from '../act-map.js';
import { HandIK } from './ik.js';

const TAU = Math.PI * 2;
const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

// walking (stage-motion): the gaits' rate range, how fast she speeds up and slows (m/s²), where the last step ends,
// the turning (rad/s, rad/s²), a turn bigger than this is turned on the spot first, the glide of the last few cm (m/s)
const GAIT_RATE = [0.45, 1.35];
const WALK_ACC = 1.1; const WALK_DEC = 0.9; const STOP_AT = 0.06;
const NEAR_SWITCH = 0.9; const TURN_W = 2.6; const TURN_ACC = 7; const BIG_TURN = 1.6; const GLIDE = 0.25;
const WALKING = /^(ual_)?(walk|jog|turn|crouch_walk)/;
const D2R = Math.PI / 180; const _qa = new THREE.Quaternion(); const _qb = new THREE.Quaternion(); const _ea = new THREE.Euler(); const _eb = new THREE.Euler();
const _fl = new THREE.Vector3(); const _fr = new THREE.Vector3(); const _ft = new THREE.Vector3();
// the middle of a foot (ankle and toe), world
function footPoint(model, side, out) {
  model.bones[`${side}Foot`].getWorldPosition(out);
  return out.add(model.bones[`${side}ToeBase`].getWorldPosition(_ft)).multiplyScalar(0.5);
}
// Which foot stands on the ground, frame by frame: the lower one, but a foot still swinging forward (against her body)
// does not take over until it is down on the ground or starts to go back (heel strike); -> the shift that keeps the
// standing foot where it was ({ x, z }, world), never backwards along her way.
class Planter {
  constructor() { this.foot = null; this.at = null; this.prev = { Left: null, Right: null }; this.low = { Left: Infinity, Right: Infinity }; }
  step(L, R, root, heading, dt, back = false) {
    const fx = Math.sin(heading); const fz = Math.cos(heading);
    const loc = (P) => (P.x - root.x) * fx + (P.z - root.z) * fz; // forward of her root
    const v = {}; const P = { Left: L, Right: R };
    for (const s of ['Left', 'Right']) { const l = loc(P[s]); v[s] = this.prev[s] == null ? 0 : (l - this.prev[s]) / dt; this.prev[s] = l; this.low[s] = Math.min(this.low[s], P[s].y); }
    if (!this.foot) { this.foot = L.y <= R.y ? 'Left' : 'Right'; this.at = { x: P[this.foot].x, z: P[this.foot].z }; return { x: 0, z: 0 }; }
    const o = this.foot === 'Left' ? 'Right' : 'Left';
    const down = P[o].y <= this.low[o] + 0.008; // (on the ground: within 8 mm of its lowest)
    if (!this.hold && P[o].y < P[this.foot].y - 0.004 && (down || v[o] <= 0.05)) { this.foot = o; this.at = { x: P[o].x, z: P[o].z }; return { x: 0, z: 0 }; }
    let dx = this.at.x - P[this.foot].x; let dz = this.at.z - P[this.foot].z;
    const along = dx * fx + dz * fz;
    if (along < 0 && !back) { dx -= along * fx; dz -= along * fz; } // (back: settling onto the back foot at a stop)
    return { x: dx, z: dz };
  }
}

// what her arms do with a thing while she walks: both hands level (a tray, a plate…), both at her front (a basket,
// a sheaf…), one hand down at her side and the other out (a bucket); null: the walk's own swing
const CARRY = { tray: 'carry_front', plate: 'carry_front', bowl: 'hold_front', basket: 'hold_front', sheaf: 'hold_front', firewood: 'hold_front', honey_pot: 'hold_front', cloth: 'hold_front', snowball: 'hold_front', bucket: 'low' };
function carryLayer(held) {
  for (const hand of ['Right', 'Left']) { const c = CARRY[held[hand]]; if (c === 'low') return hand === 'Left' ? 'carry_bucket_left' : 'carry_bucket'; if (c) return c; }
  return null;
}
const SEAT_MOVES = /^(sit_down|stand_up|sit_floor_down|stand_up_floor|ual_sit_enter|ual_sit_exit)$/;
const _up = new THREE.Vector3(0, 1, 0); const _hs = new THREE.Vector3();
// how far in front of a seat she stands to sit down onto it (m): how far her hips go back sitting down with her feet
// planted, measured once on her own skeleton (as lockSeat)
const reach = {};
export function seatReach(clip = 'sit_down') {
  if (reach[clip] != null) return reach[clip];
  const n = new Nana({ look: 'ranger', hat: true, spots: {}, obstacles: [], rand: () => 0.5 });
  n.anim.play(clip, { fade: 0 });
  for (let i = 0; i < Math.ceil((CLIPS[clip]?.dur || 1) * 60) + 2; i += 1) { n.anim.update(1 / 60); n.lockSeat(); }
  reach[clip] = Math.max(0, -n.hipShift.z);
  return reach[clip];
}

// how fast a gait carries her at rate 1 (m/s), measured once on her own skeleton with the feet planted (as lockFeet)
export function gaitSpeed(name) {
  const c = CLIPS[name];
  if (!c) return 1;
  if (c._gait != null) return c._gait;
  const m = buildModel({}); const g = new THREE.Group(); g.add(m.group);
  const an = new Animator(m.bones, m.rest); an.play(name, { fade: 0 });
  const dt = 1 / 60; const pl = new Planter(); let z = 0; let t = 0; let z0 = null; const A = new THREE.Vector3(); const B = new THREE.Vector3();
  const warm = c.dur; const end = warm + c.dur * 2;
  while (t < end) {
    an.update(dt); t += dt;
    g.position.z = z; g.updateMatrixWorld(true);
    const d = pl.step(footPoint(m, 'Left', A), footPoint(m, 'Right', B), g.position, 0, dt);
    z += d.z;
    if (z0 == null && t >= warm) z0 = { z, t };
  }
  c._gait = z0 ? Math.max(0.05, (z - z0.z) / (t - z0.t)) : (c.speed || 1);
  return c._gait;
}

export function createNana({ look = 'ranger', hat = true, spots = null, obstacles = null, rand = Math.random } = {}) {
  return new Nana({ look, hat, spots, obstacles, rand });
}

export class Nana {
  constructor({ look, hat, spots, obstacles, rand }) {
    this.object3d = new THREE.Group();
    this.object3d.name = 'nana-root';
    this.spots = spots || {};
    this.obstacles = obstacles || [];   // [{ x, z, r }] (metres): walkTo steps around them
    this.rand = rand;
    this.lookName = look;
    this.hatOn = hat;
    this.explicitFace = null;
    this.useLibrary = true; // UAL clips (src/nana/ual.js) in place of hand-made ones where loaded (act-map LIBRARY_PREFER)
    this.explicitProps = { Right: undefined, Left: undefined }; // undefined = follow the motion's own thing
    this.build();
    this.anim.play('idle', { fade: 0 });
    this.actor = createActor(this, { rand });
    this.ik = new HandIK(this);
    this.hooks = {}; // name -> point | Object3D, for reach('Left', 'door.handle'); the stage fills it
    this.talking = false;
    this.talkT = 0;
    this.blinkIn = 2 + rand() * 3;
    this.blinkT = 0;
    this.lookTarget = null;
    this.look = { yaw: 0, pitch: 0 };
    this.interests = null; // () => [{ x, y, z, kind }]: what she may glance at (the stage: the hens, the cat, the dog, the camera)
    this.glance = null; this.glanceIn = 3 + rand() * 3; this.breathT = rand() * 4;
    this.hipShift = new THREE.Vector3(); this.seatLock = null; // (stage-motion2: sitting down, the hips go back onto the seat)
    this.walk = null;
    this.planner = null;  // (from, to) => [{x,z}…] (the stage sets it: paths round walls and furniture)
    this.atSpot = null;   // the spot she walked to and stands at (null while walking or after walking to a point)
    this.time = 0;
  }

  build() {
    if (this.model) this.object3d.remove(this.model.group);
    this.model = buildModel({ look: this.lookName, hat: this.hatOn });
    this.object3d.add(this.model.group);
    const prev = this.anim;
    this.anim = new Animator(this.model.bones, this.model.rest, { onClip: () => this.syncAuto() });
    if (prev) { this.anim.base = prev.base; this.anim.layers = prev.layers; this.anim.lastLoop = prev.lastLoop; }
  }

  setLook(name) { this.lookName = name; this.build(); this.syncAuto(); this.model.face.set(this.faceNow()); }
  setHat(on) { this.hatOn = !!on; this.build(); this.syncAuto(); this.model.face.set(this.faceNow()); }

  get position() { return this.object3d.position; }
  get heading() { return this.object3d.rotation.y; }
  set heading(a) { this.object3d.rotation.y = wrap(a); }
  get motion() { return this.anim.current; }

  play(name, opts = {}) {
    if (this.walk && !opts.keepWalk) this.stopWalk();
    let n = preferClip(name, this.useLibrary);
    if (this.talking && this.useLibrary && CLIPS[TALKING[n]]) n = TALKING[n];
    return this.anim.play(n, opts);
  }
  layer(name, opts) { return this.anim.layer(name, opts); }

  face(expr) { this.explicitFace = expr ? faceName(expr) : null; this.model.face.set(this.faceNow()); }
  faceNow() {
    if (this.explicitFace) return this.explicitFace;
    const c = this.anim.base.filter((a) => a.to > 0).at(-1)?.clip;
    return (c && c.face && FACES[c.face]) ? c.face : 'neutral';
  }

  // talking: the mouth moves; standing or sitting still, the library's talking clip takes over (hands that talk)
  talk(on) {
    on = !!on;
    if (on === this.talking) return;
    this.talking = on;
    if (!on) { this.model.face.talkFrame = -1; this.model.face.refresh(); }
    if (this.walk || !this.useLibrary) return;
    const now = this.motion;
    if (on && CLIPS[TALKING[now]]) this.anim.play(TALKING[now], { fade: 0.5 });
    const back = Object.entries(TALKING).find(([k, v]) => v === now && CLIPS[k] && k.startsWith('ual_'))?.[0];
    if (!on && back) this.anim.play(back, { fade: 0.5 });
  }
  // where her face turns over the whole clip playing now (or a named one), from her body: { min, max, mid, swing }
  // radians, + = to her left; her face over the shot ≈ heading + mid, give or take swing / 2 (stage-fix3, for the camera)
  headSpan(name = this.anim.current) { return headSpan(CLIPS[name]); }
  lookAt(point) { this.lookTarget = point ? new THREE.Vector3(point.x, point.y ?? 1.0, point.z) : null; }

  // a hand to a point, over the motion (ik.js): target = { x, y, z } | Object3D | 'book.spine' (a thing in hand) |
  // a stage hook ('door.handle'); null lets go. Promise: true when the hand is there.
  reach(hand, target, opts) { return this.ik.reach(hand, target, opts); }

  // prop: a name of props.js (or null = empty hand); hand 'Right' | 'Left'
  hold(prop, hand = 'Right') { this.explicitProps[hand] = prop == null ? null : propName(prop); this.syncAuto(); }

  // what the playing motion shows by itself: its thing in hand, its face (unless set by hand)
  syncAuto() {
    if (!this.model) return;
    const top = this.anim.base.filter((a) => a.to > 0).at(-1);
    const lay = this.anim.layers.filter((a) => a.to > 0).at(-1);
    const want = { Right: null, Left: null };
    for (const a of [top, lay]) {
      const p = a?.clip.prop;
      if (p && !(a.clip.dropsProp != null && a.t >= a.clip.dropsProp)) want[p.hand || 'Right'] = p.name;
    }
    for (const hand of ['Right', 'Left']) {
      const e = this.explicitProps[hand];
      this.model.props.hold(e !== undefined ? e : want[hand], hand);
    }
    if (!this.explicitFace && this.model.face.name !== this.faceNow()) this.model.face.set(this.faceNow());
    this.syncReach(top?.clip);
  }

  // a motion's own touching (clip.reach: the key pose comes from the motion, the hand on the thing from the IK): set when
  // the motion starts, let go when it ends; a hand the caller set with reach() is left alone. A target the stage does
  // not have (no pot here) is skipped: the motion's own pose shows.
  syncReach(clip) {
    if (!this.ik || clip === this.reachClip) return;
    this.reachClip = clip;
    for (const h of ['Left', 'Right']) { const r = this.ik.hands[h]; if (r?.auto) this.ik.reach(h, null, { blend: 0.3 }); }
    for (const r of [].concat(clip?.reach || [])) {
      const h = r.hand || 'Right';
      if (this.ik.hands[h] && !this.ik.hands[h].auto) continue;
      const T = new THREE.Vector3();
      if (!this.ik.resolve(r.target, T) || (r.tip && !this.ik.resolve(r.tip, new THREE.Vector3()))) continue;
      if (r.near && Math.hypot(T.x - this.position.x, T.z - this.position.z) > r.near) continue; // (the board, the basin: only when she is at it)
      this.ik.reach(h, r.target, { blend: r.blend ?? 0.6, tip: r.tip, circle: r.circle, auto: true }).catch(() => {});
    }
  }

  // ---------- walking ----------
  // a seat (stage-motion2): she walks to where her feet will be when she sits there (in front of the seat by how far
  // her feet come forward of her hips seated), and sits down onto it, her feet staying put (lockSeat)
  resolveTarget(t) {
    if (typeof t === 'string') {
      const s = this.spots[t];
      if (!s) throw new Error(`no spot "${t}"`);
      // (the bed: she gets down onto it from where she stands, as onto the floor, then lies back)
      if (s.seat || s.lie) { const d = seatReach(s.floor || s.lie ? 'sit_floor_down' : 'sit_down'); return { x: s.x + Math.sin(s.facing || 0) * d, z: s.z + Math.cos(s.facing || 0) * d, facing: s.facing }; }
      return { x: s.x, z: s.z, facing: s.facing };
    }
    return { x: t.x, z: t.z, facing: t.facing };
  }

  // where her hips are (world): her place plus how far sitting moved them back
  hipPoint(out = new THREE.Vector3()) { return out.set(this.hipShift.x, 0, this.hipShift.z).applyAxisAngle(_up, this.heading).add(this.position); }

  // Sitting down and getting up (stage-motion2): while she sits down or stands up (on a chair or on the floor) her feet
  // stay where they are and her hips go back onto the seat (forward again, up). Her place (position) is the seat
  // itself from when she gets there: standing in front of it her body is ahead of it by hipShift (forward), seated
  // hipShift is ~0, up again ahead again; a walk folds the shift into her place. On the bed the same.
  lockSeat() {
    const k = this.anim.base.reduce((s, a) => s + (SEAT_MOVES.test(a.clip.name) ? a.w : 0), 0);
    const hips = this.model.bones.Hips;
    if (k > 0.02 && !this.walk) {
      hips.position.add(this.hipShift);
      this.object3d.updateMatrixWorld(true);
      const M = footPoint(this.model, 'Left', _fl).add(footPoint(this.model, 'Right', _fr)).multiplyScalar(0.5);
      this.object3d.worldToLocal(M);
      if (!this.seatLock) { this.seatLock = { z: M.z }; return; }
      const d = this.seatLock.z - M.z;
      this.hipShift.z += d; hips.position.z += d;
      return;
    }
    this.seatLock = null;
    hips.position.add(this.hipShift);
  }

  // carry: true or a prop name: walk with both hands holding it in front (walk_carry; basket unless named)
  // stage-motion: her feet carry her (the foot on the ground stays where it is: the body moves by what the step gives,
  // nana.lockFeet); she speeds up over the first steps and slows over the last ones; a small turn is walked in an arc,
  // only a big one is turned on the spot first, stepping; the turn's speed eases in and out.
  walkTo(target, { speed = 1.0, fade = 0.35, carry = null } = {}) {
    const goal = this.resolveTarget(target);
    if (this.hipShift.lengthSq() > 1e-8) { this.position.add(_hs.set(this.hipShift.x, 0, this.hipShift.z).applyAxisAngle(_up, this.heading)); this.hipShift.set(0, 0, 0); }
    this.stopWalk();
    this.atSpot = null;
    const spotName = typeof target === 'string' ? target : null;
    // the home's paths (stage: this.planner, through the door, round the furniture): corners to walk through, then the goal
    let points = [goal];
    if (this.planner) {
      const path = this.planner({ x: this.position.x, z: this.position.z }, goal);
      if (path && path.length) points = [...path.slice(0, -1).map((q) => ({ x: q.x, z: q.z })), goal];
    }
    if (typeof carry === 'string') this.hold(carry);
    const gait = speed < 0.6 ? 'walk_slow' : speed > 1.7 ? 'jog' : carry ? 'walk_carry' : 'walk';
    let clip = preferClip(gait, this.useLibrary);
    if (gaitSpeed(clip) * GAIT_RATE[1] < speed) clip = gait; // the library's gait is too slow for this: the hand-made one
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    this.walk = { goal, speed, clip, phase: 'turn', resolve, fade, stuck: 0, points, spotName, v: 0, w: this.walk?.w || 0 };
    // something carried (a tray, a basket, a bucket…): her arms hold it still while she walks (stage-motion2)
    const lay = clip === 'walk_carry' ? null : carryLayer(this.model.props.held);
    if (lay) { this.anim.layer(lay, { fade: 0.3 }); this.walk.layer = lay; }
    const first = points[0];
    const d = Math.hypot(goal.x - this.position.x, goal.z - this.position.z);
    if (d < 0.05) { this.walk.phase = 'face'; this.restFrom(); } else if (Math.abs(this.angleTo(first)) > BIG_TURN) this.anim.play('turn', { fade: 0.3 });
    else { this.walk.phase = 'go'; this.anim.play(clip, { fade }); }
    return p;
  }

  stopWalk() { if (this.walk) { if (this.walk.layer) this.dropCarry(); this.walk.resolve(false); this.walk = null; } this.anim.adds.close = {}; }
  dropCarry() { if (this.anim.layers.some((l) => l.to > 0 && l.clip.name === this.walk?.layer)) this.anim.layer(null, { fade: 0.35 }); }

  angleTo(g) { return wrap(Math.atan2(g.x - this.position.x, g.z - this.position.z) - this.heading); }

  // the loop she rests in after walking (what she did before, or standing)
  restFrom() {
    const last = this.anim.lastLoop;
    this.anim.play(last && !/^(ual_)?(walk|jog|turn|crouch_walk)/.test(last) ? last : preferClip('idle', this.useLibrary), { fade: 0.45 });
  }

  // turn toward an angle with the turning speed easing in and out (rad/s, rad/s²); -> what is left to turn (rad)
  turnTo(to, dt, maxW = TURN_W, acc = TURN_ACC) {
    const w = this.walk;
    const d = wrap(to - this.heading);
    const stopW = Math.sqrt(2 * acc * Math.abs(d)); // (as fast as still lets her stop on the angle)
    const want = Math.sign(d) * Math.min(maxW, stopW);
    w.w += Math.max(-acc * dt, Math.min(acc * dt, want - w.w));
    const step = Math.abs(w.w * dt) > Math.abs(d) ? d : w.w * dt;
    // turning on the spot (the turn's steps): round the foot that is down, not round her middle (that foot stays put)
    const pivot = this.anim.current === 'turn' && Math.abs(step) > 1e-5;
    let P = null;
    if (pivot) { this.object3d.updateMatrixWorld(true); const L = footPoint(this.model, 'Left', _fl); const R = footPoint(this.model, 'Right', _fr); P = (L.y <= R.y ? L : R).clone(); }
    this.heading = this.heading + step;
    if (pivot) {
      this.object3d.updateMatrixWorld(true);
      const L = footPoint(this.model, 'Left', _fl); const R = footPoint(this.model, 'Right', _fr); const Q = L.y <= R.y ? L : R;
      this.position.x += P.x - Q.x; this.position.z += P.z - Q.z;
    }
    return Math.abs(wrap(to - this.heading));
  }

  stepWalk(dt) {
    const w = this.walk;
    if (!w) return;
    if (w.phase === 'turn') {
      if (this.turnTo(this.heading + this.angleTo(w.points[0]), dt) < 0.35) { w.phase = 'go'; this.anim.play(w.clip, { fade: w.fade }); }
      return;
    }
    if (w.phase === 'go') {
      const natural = gaitSpeed(w.clip);
      // a corner of the path: walk on to the next one without stopping (turning as she goes)
      while (w.points.length > 1 && Math.hypot(w.points[0].x - this.position.x, w.points[0].z - this.position.z) < Math.max(0.35, w.v * 0.5)) w.points.shift();
      const aim = w.points[0];
      const dx = aim.x - this.position.x;
      const dz = aim.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      const left = dist + w.points.slice(1).reduce((s, q, i, a) => s + Math.hypot(q.x - (i ? a[i - 1] : aim).x, q.z - (i ? a[i - 1] : aim).z), 0);
      // steer: toward the goal, away from what is in the way (a circle within 1.2 m ahead)
      let ax = dx / (dist || 1); let az = dz / (dist || 1);
      for (const o of this.planner ? [] : this.obstacles) {
        const ox = o.x - this.position.x; const oz = o.z - this.position.z;
        const od = Math.hypot(ox, oz);
        const clear = (o.r || 0.4) + 0.3;
        if (od < clear + 1.2 && od > 1e-3 && ox * ax + oz * az > 0 && od < dist + clear) {
          // step sideways, away from it, the more the closer it is
          let px = -az; let pz = ax;
          if (px * ox + pz * oz > 0) { px = -px; pz = -pz; }
          const push = Math.max(0, 1 - (od - clear) / 1.2) * 1.5;
          ax += px * push; az += pz * push;
          const n = Math.hypot(ax, az); ax /= n; az /= n;
        }
      }
      // the library's walk near the goal: over to her own gait for the last steps (its stop and closing step fit her
      // legs: stage-motion2), in step (the same foot down)
      if (/^ual_/.test(w.clip) && left < NEAR_SWITCH && !w.switched) {
        w.switched = true;
        const to = w.v > 0.42 ? 'walk' : 'walk_slow';
        w.clip = to; this.anim.play(to, { fade: 0.45 });
        const e = this.anim.base.at(-1); if (e && this.plant) e.t = (this.plant.foot === 'Left' ? 0.28 : 0.78) * CLIPS[to].dur;
      }
      const off = Math.abs(wrap(Math.atan2(ax, az) - this.heading));
      this.turnTo(Math.atan2(ax, az), dt, TURN_W * 0.75);
      // the speed: up over the first steps, down over the last ones, slower in a sharp turn; the steps' rate follows
      const top = Math.min(w.speed, natural * GAIT_RATE[1]) * (off > 0.9 ? 0.45 : off > 0.45 ? 0.75 : 1);
      const brake = Math.max(natural * GAIT_RATE[0], Math.sqrt(2 * WALK_DEC * Math.max(0, left - STOP_AT)));
      const want = Math.min(top, brake);
      w.v += Math.max(-WALK_DEC * 1.5 * dt, Math.min(WALK_ACC * dt, want - w.v));
      this.anim.setSpeed(Math.max(GAIT_RATE[0], w.v / natural));
      // near the goal: she stops on the foot that stands now, when what is left is where that foot is (her rest
      // stance centres her over it): the other foot then comes up beside it in a small lifted step ('face'), the last
      // cm glide in
      const pf = this.plant?.foot ? footPoint(this.model, this.plant.foot, _ft) : null;
      const ahead = pf ? (pf.x - this.position.x) * Math.sin(this.heading) + (pf.z - this.position.z) * Math.cos(this.heading) : 0;
      // (on the goal with the standing foot behind her: one more step, so she stops on the front foot)
      const stepLen = (natural * (CLIPS[w.clip]?.dur || 1)) / 2;
      const past = (aim.x - this.position.x) * Math.sin(this.heading) + (aim.z - this.position.z) * Math.cos(this.heading) < -0.02;
      if (w.points.length === 1 && ((pf && ahead >= -0.03 && left <= ahead + 0.015) || ((left <= 0.01 || past) && (!pf || ahead >= -0.03 || left > stepLen)))) {
        w.phase = 'face';
        // the closing step: the foot that is not standing lifts on its way to her rest stance (an arc over the fade,
        // down at its end), so it does not drag along the ground; the standing one stays standing
        const foot = this.plant ? (this.plant.foot === 'Left' ? 'Right' : 'Left') : null;
        if (foot) { const of = footPoint(this.model, foot, new THREE.Vector3()); w.close = { foot, t: 0, dur: 0.5, lift: Math.min(1.4, 0.8 + Math.hypot(of.x - pf.x, of.z - pf.z) / 0.3) }; this.plant.hold = true; }
        this.restFrom();
      }
      return;
    }
    if (w.phase === 'face') {
      if (w.close) {
        const c = w.close; c.t += dt;
        const u = Math.min(1, c.t / c.dur); const b = Math.sin(Math.PI * u);
        this.anim.adds.close = u >= 1 ? {} : { [`${c.foot}UpLeg`]: _qa.setFromEuler(_ea.set(-14 * b * c.lift * D2R, 0, 0)).clone(), [`${c.foot}Leg`]: _qb.setFromEuler(_eb.set(30 * b * c.lift * D2R, 0, 0)).clone() };
        if (u >= 1) { w.close = null; if (this.plant) this.plant.hold = false; }
      }
      if (w.close) return; // (the closing step first)
      // what is left of the way: glided in (a few cm at most) while she does not turn, the last turn to her facing,
      // stepping if it is big
      const turning = this.anim.current === 'turn';
      const gx = w.goal.x - this.position.x; const gz = w.goal.z - this.position.z; const gd = Math.hypot(gx, gz);
      const k = turning ? 0 : gd < 0.003 ? 1 : Math.min(1, (GLIDE * dt) / gd);
      this.position.x += gx * k; this.position.z += gz * k;
      let left = 0;
      if (w.goal.facing == null) w.w = 0;
      else {
        left = this.turnTo(w.goal.facing, dt, TURN_W * 0.8);
        if (left > 0.35 && this.anim.current !== 'turn') this.anim.play('turn', { fade: 0.3 });
        if (left <= 0.35 && this.anim.current === 'turn') this.restFrom();
      }
      if (left < 0.01 && !turning && gd * (1 - k) < 0.003 && Math.abs(w.w) < 0.05) {
        if (w.goal.facing != null) this.heading = w.goal.facing;
        this.position.x = w.goal.x; this.position.z = w.goal.z;
        if (w.layer) this.dropCarry();
        // at a seat: her place becomes the seat, her body stays where it stands (in front of it, by hipShift)
        const sp = w.spotName && this.spots[w.spotName];
        if (sp && (sp.seat || sp.lie)) {
          const fwd = (w.goal.x - sp.x) * Math.sin(this.heading) + (w.goal.z - sp.z) * Math.cos(this.heading);
          this.position.x = sp.x; this.position.z = sp.z; this.hipShift.set(0, 0, fwd);
        }
        const r = w.resolve; this.walk = null; this.atSpot = w.spotName; this.plant = null; r(true);
      }
    }
  }

  // The foot on the ground stays where it is (stage-motion): after the pose of this frame, the body is moved by how far
  // that foot would have slid (all of it while she walks, none when she stands still: the lock follows the walking
  // motions' weight). The foot on the ground: the lower one; it changes when the other comes down.
  lockFeet(dt) {
    // (turning on the spot: no lock, the turn steps round her middle; the walk's own steps carry her)
    const k = this.anim.base.reduce((s, a) => s + (WALKING.test(a.clip.name) && a.clip.name !== 'turn' ? a.w : 0), 0);
    if (!this.walk || k < 0.02) { this.plant = null; return; }
    this.object3d.updateMatrixWorld(true);
    if (!this.plant) this.plant = new Planter();
    const d = this.plant.step(footPoint(this.model, 'Left', _fl), footPoint(this.model, 'Right', _fr), this.position, this.heading, dt, this.walk.phase === 'face');
    this.position.x += d.x; this.position.z += d.z; // (also while the steps fade in and out: the foot down stays down)
  }

  // ---------- each frame ----------
  update(dt) {
    this.time += dt;
    this.stepWalk(dt);
    this.actor.update(dt);
    this.stepLook(dt);
    this.stepBreath(dt);
    // a thing in hand changes: the old one goes into her hand, the new one comes out of it, and the hand dips toward
    // her side meanwhile (as if putting one away and taking the other)
    const ch = this.model.props.update(dt);
    const dip = {};
    for (const [hand, p] of Object.entries(ch)) {
      const b = p < 1 ? Math.sin(Math.PI * p) : 0;
      if (b > 0.001) { dip[`${hand}Arm`] = new THREE.Quaternion().setFromEuler(_ea.set(10 * b * D2R, 0, 0)); dip[`${hand}ForeArm`] = new THREE.Quaternion().setFromEuler(_ea.set(-24 * b * D2R, 0, 0)); }
    }
    this.anim.adds.dip = dip;
    this.anim.update(dt);
    this.lockSeat();
    this.lockFeet(dt);
    this.ik.update(dt);
    this.syncAuto();
    // blink: every 2-5 s, 0.12 s
    const face = this.model.face;
    this.blinkIn -= dt;
    if (this.blinkIn <= 0 && !face.blinking) { face.blinking = true; this.blinkT = 0.12; face.refresh(); }
    if (face.blinking) { this.blinkT -= dt; if (this.blinkT <= 0) { face.blinking = false; this.blinkIn = 2 + this.rand() * 3; face.refresh(); } }
    // talk: the mouth moves through its frames (with short closed beats) while talk is on
    if (this.talking) {
      this.talkT -= dt;
      if (this.talkT <= 0) {
        const r = this.rand();
        face.talkFrame = r < 0.2 ? -1 : r < 0.55 ? 0 : r < 0.85 ? 1 : 2;
        this.talkT = 0.08 + this.rand() * 0.08;
        face.refresh();
      }
    }
  }

  // Glances (stage-motion: she is never stiff): every few seconds, a short look at something near (a hen, the cat,
  // the dog; the camera now and then, rarely) or just round about; while she works, less often and less far. Not
  // while she walks, sleeps, follows her hand or is told where to look.
  stepGlance(dt, busy) {
    const pose = this.motion || '';
    const still = !this.walk && !busy && !/^(sleep|lie_down|sit_up_bed|sit_down|stand_up|sit_floor_down|stand_up_floor|turn)/.test(pose);
    if (this.glance) { this.glance.left -= dt; if (this.glance.left <= 0 || !still) { this.glance = null; this.glanceIn = (this.isIdle() ? 3.5 : 8) + this.rand() * (this.isIdle() ? 4 : 8); } return; }
    if (!still) return;
    this.glanceIn -= dt;
    if (this.glanceIn > 0) return;
    const idle = this.isIdle();
    this.glanceIn = (idle ? 3.5 : 8) + this.rand() * (idle ? 4 : 8);
    this.object3d.updateMatrixWorld(true);
    const me = this.position; const h = this.heading;
    const around = (this.interests?.() || []).filter((p) => {
      const d = Math.hypot(p.x - me.x, p.z - me.z); const a = Math.abs(wrap(Math.atan2(p.x - me.x, p.z - me.z) - h));
      return d > 0.4 && d < (p.kind === 'camera' ? 8 : 7) && a < (p.kind === 'camera' ? 1.2 : 1.9);
    });
    const cam = around.find((p) => p.kind === 'camera');
    const things = around.filter((p) => p.kind !== 'camera');
    let at;
    if (cam && this.rand() < 0.12) at = cam; // (the camera: rarely)
    else if (things.length && this.rand() < 0.75) at = things[Math.floor(this.rand() * things.length) % things.length];
    else { const a = h + (this.rand() - 0.5) * 1.4; at = { x: me.x + Math.sin(a) * 3, y: (me.y || 0) + 0.6 + this.rand() * 0.8, z: me.z + Math.cos(a) * 3 }; }
    this.glance = { at: new THREE.Vector3(at.x, at.y ?? 0.3, at.z), left: (idle ? 1.4 : 0.9) + this.rand() * (idle ? 1.4 : 0.8), max: idle ? 0.9 : 0.5, kind: at.kind || 'about' };
  }
  isIdle() { return /^(ual_)?(idle|sit_chair|sit_floor|sit_edge|sit_rock|look_around|idle_look|idle_shift)/.test(this.motion || ''); }

  // breathing: the chest rises and falls a little, always (slower and deeper asleep)
  stepBreath(dt) {
    const asleep = /^sleep/.test(this.motion || '');
    const T = asleep ? 5.2 : 3.8; const A = asleep ? 1.8 : 1.1;
    this.breathT = (this.breathT + dt / T) % 1;
    const b = Math.sin(this.breathT * Math.PI * 2) * A * D2R;
    this.anim.adds.breath = { Spine1: _qa.setFromEuler(_ea.set(-0.4 * b, 0, 0)).clone(), Spine2: _qb.setFromEuler(_eb.set(-b, 0, 0)).clone(), Neck: new THREE.Quaternion().setFromEuler(_ea.set(1.1 * b, 0, 0)) };
  }

  // head and eyes toward a point: the neck takes 40 %, the head 60 %, within ±70° sideways and ±35° up / down
  stepLook(dt) {
    const want = { yaw: 0, pitch: 0 };
    // reaching: the eyes go where the hand goes (unless told to look somewhere)
    let look = this.lookTarget;
    let fromHand = false;
    if (!look) { const t = this.ik.target('Right') ?? this.ik.target('Left'); if (t != null) { look = this.ik.resolve(t, new THREE.Vector3()); fromHand = true; } }
    this.stepGlance(dt, !!look);
    let glancing = false;
    if (!look && this.glance) { look = this.glance.at; glancing = true; }
    if (look) {
      const head = new THREE.Vector3();
      this.model.bones.Head.getWorldPosition(head);
      const local = this.object3d.worldToLocal(look.clone());
      const hl = this.object3d.worldToLocal(head.clone());
      const d = local.sub(hl);
      const yawMax = fromHand ? 0.5 : glancing ? this.glance.max : 1.22; // (following the hand: a glance, not a turn away from the camera)
      want.yaw = THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -yawMax, yawMax);
      // (following the hand: the head bows at most ~14°, the big head would hide the face; the eyes do the rest)
      want.pitch = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.6, fromHand ? 0.25 : 0.6);
    }
    const k = 1 - Math.exp(-dt * (glancing || this.look.glanced ? 3.2 : 6)); // (a glance turns the head slower: calm)
    this.look.glanced = glancing;
    this.look.yaw += (want.yaw - this.look.yaw) * k;
    this.look.pitch += (want.pitch - this.look.pitch) * k;
    const ex = this.anim.extra;
    if (Math.abs(this.look.yaw) + Math.abs(this.look.pitch) < 1e-4) { delete ex.Neck; delete ex.Head; return; }
    ex.Neck = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.look.pitch * 0.4, this.look.yaw * 0.4, 0));
    ex.Head = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.look.pitch * 0.6, this.look.yaw * 0.6, 0));
  }
}
