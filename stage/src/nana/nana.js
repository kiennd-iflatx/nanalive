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
import { buildModel, bake } from './model.js';
import { Animator, headSpan, lastOn } from './animator.js';
import { CLIPS } from './clips.js';
import { faceName, FACES, ZZ, NOTE } from './faces.js';
import { propName } from './props.js';
import { createActor, preferClip, TALKING } from '../act-map.js';
import { HandIK } from './ik.js';
import { outOfBed, leaveBedNow } from './bed.js';
import { SCALE } from './rig.js';
import { stickerBoxes, STICKER_SEC } from './stickers.js';

const TAU = Math.PI * 2;
const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

// walking (stage-motion): the gaits' rate range, how fast she speeds up and slows (m/s²), where the last step ends,
// the turning (rad/s, rad/s²), a turn bigger than this is turned on the spot first, the glide of the last few cm (m/s)
const GAIT_RATE = [0.45, 1.35];
const WALK_ACC = 1.1; const WALK_DEC = 0.9; const STOP_AT = 0.06;
const NEAR_SWITCH = 0.9; const TURN_W = 2.6; const TURN_ACC = 7; const BIG_TURN = 1.0; const GLIDE = 0.25; // (BIG_TURN, follow-up 20/12: from 1.6 rad: a right-angle start walked an arc into the counter)
const SPARSE = 0.055; // s: a longer step than any frame of the page (main-v2.js: at most 0.05): a visitor posed a few times a second
const WALK_SUB = 0.04; // s: … its walk is still worked out in steps no longer than this (stepWalkSparse)
const WALKING = /^(ual_)?(walk|jog|turn|crouch_walk)/;
const D2R = Math.PI / 180; const _qa = new THREE.Quaternion(); const _qb = new THREE.Quaternion(); const _ea = new THREE.Euler(); const _eb = new THREE.Euler();
const _fl = new THREE.Vector3(); const _fr = new THREE.Vector3(); const _ft = new THREE.Vector3();
// the middle of a foot (ankle and toe), world
function footPoint(model, side, out) {
  const toe = side === 'Left' ? model.bones.LeftToeBase : model.bones.RightToeBase;
  toe.getWorldPosition(_ft); // (works out its whole chain, the ankle with it)
  if (out === _ft) return out; // (stepWalk's last step asks with this same vector: it has always got the toe, and her stops are tuned to it)
  return out.setFromMatrixPosition(toe.parent.matrixWorld).add(_ft).multiplyScalar(0.5);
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
const CARRY = { rod: 'carry_rod', tray: 'carry_front', plate: 'carry_front', bowl: 'hold_front', basket: 'hold_front', sheaf: 'hold_front', firewood: 'hold_front', honey_pot: 'hold_front', cloth: 'hold_front', snowball: 'hold_front', bucket: 'low' };
function carryLayer(held) {
  for (const hand of ['Right', 'Left']) { const c = CARRY[held[hand]]; if (c === 'low') return hand === 'Left' ? 'carry_bucket_left' : 'carry_bucket'; if (c) return c; }
  return null;
}
// the hat in a hand (stage-night): its rim at the fist (the hand's frame, metres)
const HAT_GRIP = new THREE.Vector3(0, -0.16, 0.06).multiplyScalar(SCALE);
const _hm = new THREE.Matrix4(); const _hm2 = new THREE.Matrix4(); const _hq = new THREE.Quaternion(); const _hq2 = new THREE.Quaternion(); const _hq3 = new THREE.Quaternion();
const NONE = Object.freeze({}); const HANDS = ['Right', 'Left']; // (an empty add / no hand changing: shared, nothing made per frame)
const _pad = new THREE.Vector3(); const _lk = new THREE.Vector3(); const _lh = new THREE.Vector3(); const _want = { Right: null, Left: null };
const _hv = new THREE.Vector3(); const _hv2 = new THREE.Vector3(); const _hv3 = new THREE.Vector3(); const _hv4 = new THREE.Vector3();
const _hs1 = new THREE.Vector3(1, 1, 1); const _hs2 = new THREE.Vector3();
// one Z of the zZ (the big one of the face's pair), its middle at 0 (drawing units)
const ZZ_BOXES = ZZ.slice(3).map(([w, h, d, c, x, y, z, r]) => [w, h, d, c, x - 1.12, y - 1.34, z, r]);
const _zv = new THREE.Vector3(); const _zv2 = new THREE.Vector3();
// the hat's middle (its own frame)
const hatMid = (hat) => new THREE.Vector3(hat.userData.bottom.x, (hat.userData.bottom.y + hat.userData.top.y) / 2, hat.userData.bottom.z);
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

export function createNana({ look = 'ranger', hat = true, spots = null, obstacles = null, rand = Math.random, lookData = null } = {}) {
  return new Nana({ look, hat, spots, obstacles, rand, lookData });
}

export class Nana {
  constructor({ look, hat, spots, obstacles, rand, lookData = null }) {
    this.lookData = lookData; // (a visitor: its own boxes and colours, visitor-look.js; null: Nana's look by name)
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
    // stage-night: getting into bed and out (bed.js): { spot, phase: 'edge' (sitting on its edge) | 'in' (lying in it) };
    // a slide of her place and heading (drive), beats the stage answers (onBeat: the lamp, the blanket, the curtains),
    // her sleep (talking in her sleep now and then, the zZ rising)
    this.bed = null; this.drive = null; this.onBeat = null; this.timers = []; this.bedRun = null; this.bedTok = 0;
    this.sleepTalkIn = 40 + rand() * 40; this.sleepTalk = 0; this.zzT = 0;
  }

  build() {
    if (this.model) { this.object3d.remove(this.model.group); this.model.hat?.parent?.remove(this.model.hat); }
    this.model = buildModel({ look: this.lookName, hat: this.hatOn, data: this.lookData });
    this.object3d.add(this.model.group);
    // the hat's points a hand reaches for (stage-night): its crown's top where it is now, and where that top is on her head
    const hat = this.model.hat;
    // (her arms are short and her head big: she holds the hat by its rim at her left, not by its top; grab: that point
    // on the hat wherever it is, seat: where that point is when the hat is on her head)
    if (hat) {
      const g = hat.userData.grab = new THREE.Vector3(hat.userData.bottom.x + 0.2, hat.userData.bottom.y + 0.05, hat.userData.bottom.z);
      const top = new THREE.Object3D(); top.name = 'hat.grab'; top.position.copy(g); hat.add(top); hat.userData.grabObj = top;
      const seat = new THREE.Object3D(); seat.name = 'hat.seat'; seat.position.copy(g); this.model.bones.Head.add(seat); hat.userData.seatObj = seat;
    }
    this.hatS = { at: 'head', from: null, t: 0, dur: 0, hook: null };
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
    // (stage-night: in bed, the way up the app takes, sit up on the bed then up off the floor, is the bed's own way: the
    // blanket down, round to sit on its edge, the hat back on (bed.js); then up off the edge as off a chair)
    if (this.bed && !opts.raw) {
      if (name === 'sit_up_bed') return outOfBed(this, { stand: false });
      if (name === 'stand_up_floor' && this.bed.phase === 'edge') { this.bed = null; this.beat('bedLamp', 'auto'); return this.play('stand_up', opts); }
    }
    let n = preferClip(name, this.useLibrary);
    if (this.talking && this.useLibrary && CLIPS[TALKING[n]]) n = TALKING[n];
    return this.anim.play(n, opts);
  }
  layer(name, opts) { return this.anim.layer(name, opts); }

  face(expr) { this.explicitFace = expr ? faceName(expr) : null; this.model.face.set(this.faceNow()); }
  faceNow() {
    if (this.explicitFace) return this.explicitFace;
    const c = lastOn(this.anim.base)?.clip;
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
  // a look for a while (brain-requests2: a nod toward the camera), then back to where she was looking
  lookFor(point, sec) { this.lookBack = this.lookFor$ ? this.lookBack : this.lookTarget; this.lookAt(point); this.lookFor$ = { until: this.time + sec, at: this.lookTarget }; }

  // a hand to a point, over the motion (ik.js): target = { x, y, z } | Object3D | 'book.spine' (a thing in hand) |
  // a stage hook ('door.handle'); null lets go. Promise: true when the hand is there.
  reach(hand, target, opts) { return this.ik.reach(hand, target, opts); }

  // prop: a name of props.js (or null = empty hand); hand 'Right' | 'Left'
  hold(prop, hand = 'Right') { this.explicitProps[hand] = prop == null ? null : propName(prop); this.syncAuto(); }

  // a beat the stage answers (stage-night): 'bedLamp' (on 0 / 1), 'lamps' ('auto' / 0), 'blanket' (0 down .. 1 up),
  // 'curtains' (0 open / 1 drawn), 'sleepTalk'
  beat(name, value) { this.onBeat?.(name, value); }

  // a wait on her own clock (nana.time, the frames she is updated with): Promise true after sec s
  wait(sec) { return new Promise((r) => { this.timers.push({ at: this.time + sec, r }); }); }
  stepTimers() {
    if (!this.timers.length) return;
    const due = this.timers.filter((t) => t.at <= this.time + 1e-9);
    if (!due.length) return;
    this.timers = this.timers.filter((t) => t.at > this.time + 1e-9);
    for (const t of due) t.r(true);
  }
  // beats in a clip (clip.beats: [[t, name, value]]): sent once each time the clip plays past them
  stepBeats() {
    for (const a of this.anim.base) {
      const B = a.clip.beats;
      if (!B || a.w <= 0) continue;
      const prev = a._beatT ?? -1; const t = a.t;
      if (t < prev) { a._beatT = t; continue; } // (a loop came round: from its start again)
      for (const [bt, name, value] of B) if (bt > prev && bt <= t) this.beat(name, value);
      a._beatT = t;
    }
  }

  // her body (her hips: her place plus hipShift), height and heading slide to `to` ({ x, z, y?, heading }) over dur s,
  // eased in and out (getting into bed she turns round and moves over onto it while the motion lays her down); her
  // place stays (the bed's spot): the slide is in hipShift. The stage leaves her height alone meanwhile.
  driveTo(to, dur, { onEnd = null } = {}) {
    this.drive?.resolve(false);
    let resolve; const p = new Promise((r) => { resolve = r; });
    const b = this.hipPoint(new THREE.Vector3());
    const from = { x: b.x, z: b.z, y: this.position.y, heading: this.heading };
    this.drive = { from, to: { x: to.x ?? from.x, z: to.z ?? from.z, y: to.y ?? from.y, heading: to.heading ?? from.heading }, t: 0, dur: Math.max(1e-3, dur), resolve, onEnd };
    return p;
  }
  stepDrive(dt) {
    const d = this.drive;
    if (!d) return;
    d.t += dt;
    const u = Math.min(1, d.t / d.dur); const k = u * u * u * (u * (u * 6 - 15) + 10);
    this.heading = d.from.heading + wrap(d.to.heading - d.from.heading) * k;
    this.position.y = d.from.y + (d.to.y - d.from.y) * k;
    _hs.set(d.from.x + (d.to.x - d.from.x) * k - this.position.x, 0, d.from.z + (d.to.z - d.from.z) * k - this.position.z).applyAxisAngle(_up, -this.heading);
    this.hipShift.set(_hs.x, 0, _hs.z);
    if (u >= 1) { this.drive = null; d.onEnd?.(); d.resolve(true); } // (onEnd: at once, in this frame: the stage's height follows it)
  }

  // ---------- the hat (stage-night) ----------
  // where: 'head', 'Left' | 'Right' (in that hand by its rim, turning as she carries it to upright or, toward: 'head',
  // to how it sits on her head), or a hook (a name in
  // nana.hooks, an Object3D, or a world point): put down there, the middle of its rim on the point, upright, turned as
  // the hook is. It goes there smoothly over dur s (no pop). nana.hatAt: where it is ('head', 'Left', 'Right', 'put').
  hatTo(where, { dur = 0.25, toward = 'upright' } = {}) {
    const hat = this.model.hat;
    if (!hat) return;
    let hook = null;
    if (where !== 'head' && where !== 'Left' && where !== 'Right') {
      hook = typeof where === 'string' ? this.hooks[where] : where;
      if (hook && !hook.isObject3D) { // (a point: a place of its own in the world, beside her)
        const o = new THREE.Object3D(); o.position.set(hook.x, hook.y ?? 0, hook.z); (this.object3d.parent || this.object3d).add(o); hook = o;
      }
      if (!hook) throw new Error(`hatTo: no hook "${where}"`);
    }
    hat.updateWorldMatrix(true, false);
    this.hatS = { at: hook ? 'put' : where, from: hat.matrixWorld.clone(), t: 0, dur: Math.max(1e-3, dur), hook, offset: null, toward };
    if (where === 'Left' || where === 'Right') {
      // in her hand: held by its rim (grab) at her fist, turned as it is now against her hand (the rest of the way to
      // her fist it goes over dur: her short arms do not quite get there)
      const hand = this.model.bones[`${where}Hand`]; hand.updateWorldMatrix(true, false);
      const rel = _hm.copy(hand.matrixWorld).invert().multiply(hat.matrixWorld);
      const q = new THREE.Quaternion(); rel.decompose(_hv, q, _hs2);
      const g = _hv2.copy(hat.userData.grab).applyQuaternion(q);
      this.hatS.offset = new THREE.Matrix4().compose(_hv3.copy(HAT_GRIP).sub(g), q, _hs1);
    }
    const parent = where === 'head' ? this.model.bones.Head : hook || this.object3d;
    if (hat.parent !== parent) parent.attach(hat);
    // how far it has to go by itself (m): her hand did not quite get there (the checks: test/night.test.js)
    this.object3d.updateMatrixWorld(true);
    this.hatS.travel = hatMid(hat).applyMatrix4(this.hatS.from).distanceTo(hatMid(hat).applyMatrix4(this.hatTarget(_hm2)));
    this.hatMoves = [...(this.hatMoves || []).slice(-7), { to: this.hatS.at, travel: this.hatS.travel }];
  }
  get hatAt() { return this.model.hat ? this.hatS.at : null; }

  // where the hat is to be this frame (world matrix)
  hatTarget(out) {
    const hat = this.model.hat; const S = this.hatS;
    if (S.at === 'head') return out.copy(this.model.bones.Head.matrixWorld);
    if (S.at === 'put') { S.hook.updateWorldMatrix(true, false); return out.copy(S.hook.matrixWorld).multiply(_hm.makeTranslation(-hat.userData.bottom.x, -hat.userData.bottom.y, -hat.userData.bottom.z)); }
    // in her hand: its rim at her fist; turning from how it was against her hand to upright (her heading) as she
    // carries it, so it is ready to be set down
    const hand = this.model.bones[`${S.at}Hand`];
    const qa = hand.getWorldQuaternion(_hq).multiply(_hq2.setFromRotationMatrix(S.offset));
    if (S.toward === 'head') this.model.bones.Head.getWorldQuaternion(_hq3); else this.object3d.getWorldQuaternion(_hq3);
    const u = Math.min(1, (S.held || 0) / 0.7); qa.slerp(_hq3, u * u * (3 - 2 * u));
    const F = hand.localToWorld(_hv.copy(HAT_GRIP));
    return out.compose(F.sub(_hv2.copy(hat.userData.grab).applyQuaternion(qa)), qa, _hs1);
  }

  stepHat(dt) {
    const hat = this.model.hat; const S = this.hatS;
    if (!hat || (S.at === 'head' && !S.from)) return;
    this.object3d.updateMatrixWorld(true);
    if (S.at === 'Left' || S.at === 'Right') S.held = (S.held || 0) + dt;
    const T = this.hatTarget(_hm2);
    if (S.from) {
      S.t += dt;
      const u = Math.min(1, S.t / S.dur); const k = u * u * (3 - 2 * u);
      // (round its own middle, not round its origin: that is her head bone's point, far below the hat)
      const c = hatMid(hat); const qa = new THREE.Quaternion(); const qb = new THREE.Quaternion();
      const ca = c.clone().applyMatrix4(S.from); const cb = c.clone().applyMatrix4(T);
      S.from.decompose(_hv, qa, _hs2); T.decompose(_hv, qb, _hs2);
      qa.slerp(qb, k); ca.lerp(cb, k);
      T.compose(ca.sub(c.applyQuaternion(qa)), qa, _hs1);
      if (u >= 1) S.from = null;
    }
    hat.parent.updateWorldMatrix(true, false);
    hat.matrix.copy(_hm.copy(hat.parent.matrixWorld).invert().multiply(T));
    hat.matrix.decompose(hat.position, hat.quaternion, hat.scale);
  }

  // what the playing motion shows by itself: its thing in hand, its face (unless set by hand)
  syncAuto() {
    if (!this.model) return;
    const top = lastOn(this.anim.base);
    const lay = lastOn(this.anim.layers);
    const want = _want; want.Right = want.Left = null;
    for (let i = 0; i < 2; i += 1) {
      const a = i ? lay : top; const p = a?.clip.prop;
      if (p && !(a.clip.dropsProp != null && a.t >= a.clip.dropsProp)) want[p.hand || 'Right'] = p.name;
    }
    for (const hand of HANDS) {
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
      // (stage-night: a bed with an edge to sit on: she walks to that edge, sits on it, then lies back: bed.js)
      if (s.lie && s.sitAt && this.spots[s.sitAt]) { const e = this.spots[s.sitAt]; const d = seatReach('sit_down'); return { x: e.x + Math.sin(e.facing || 0) * d, z: e.z + Math.cos(e.facing || 0) * d, facing: e.facing }; }
      // (the bed: she gets down onto it from where she stands, as onto the floor, then lies back)
      if (s.seat || s.lie) { const d = seatReach(s.floor || s.lie ? 'sit_floor_down' : 'sit_down'); return { x: s.x + Math.sin(s.facing || 0) * d, z: s.z + Math.cos(s.facing || 0) * d, facing: s.facing }; }
      return { x: s.x, z: s.z, facing: s.facing };
    }
    return { x: t.x, z: t.z, facing: t.facing };
  }

  // her place moves to (x, z), her body stays where it is (the difference goes into hipShift)
  placeAt(x, z) {
    const b = this.hipPoint(new THREE.Vector3());
    this.position.x = x; this.position.z = z;
    _hs.set(b.x - x, 0, b.z - z).applyAxisAngle(_up, -this.heading); this.hipShift.set(_hs.x, 0, _hs.z);
  }

  // where her hips are (world): her place plus how far sitting moved them back
  hipPoint(out = new THREE.Vector3()) { return out.set(this.hipShift.x, 0, this.hipShift.z).applyAxisAngle(_up, this.heading).add(this.position); }

  // Sitting down and getting up (stage-motion2): while she sits down or stands up (on a chair or on the floor) her feet
  // stay where they are and her hips go back onto the seat (forward again, up). Her place (position) is the seat
  // itself from when she gets there: standing in front of it her body is ahead of it by hipShift (forward), seated
  // hipShift is ~0, up again ahead again; a walk folds the shift into her place. On the bed the same.
  lockSeat() {
    let k = 0; for (const a of this.anim.base) if (a.clip._seatMove ??= SEAT_MOVES.test(a.clip.name)) k += a.w;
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
    if (this.bed || this.drive || this.hatAt === 'Left' || this.hatAt === 'Right') leaveBedNow(this); // (stage-night)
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

  // (owner 21/12, live: "đi tại chỗ" for 45 s) the closing step holds the standing foot (plant.hold); a walk replaced in that half second and
  // going straight on (no turn, which would drop the plant) kept the hold for ever: her legs walked, her body stayed. Let go here.
  stopWalk() { if (this.plant) this.plant.hold = false; if (this.walk) { if (this.walk.layer) this.dropCarry(); this.walk.resolve(false); this.walk = null; } this.anim.adds.close = {}; }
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
    const pivot = !this.sparse && this.anim.current === 'turn' && Math.abs(step) > 1e-5; // (sparse: no pose between two sub-steps to stand on)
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

  // Posed a few times a second (a visitor small in the picture or out of it): the way is walked as at 30 fps (the same steering,
  // turning, corners, solids and stop: stepWalk, in small steps), only the pose is made once. Between two poses there is no
  // foot to stand on: she goes along her heading as fast as her planted feet carry her at 30 fps (her size x the share below:
  // the frame the feet change over gives no way), never slower than the gait's slowest steps (her steps do not stop while she
  // makes way: that creep is what opens a jam at the gate); and stops on the goal itself.
  stepWalkSparse(dt) {
    const n = Math.ceil(dt / WALK_SUB - 1e-9); const h = dt / n;
    this.sparse = true;
    this.near = this.walk && this.walk.phase === 'go' && this.movers ? this.movers() : null; // (who is near: asked once a pose)
    for (let i = 0; i < n && this.walk; i += 1) {
      this.stepWalk(h);
      if (this.walk && this.walk.phase === 'go') { const c = this.walk.clip; const d = Math.max(this.walk.v, gaitSpeed(c) * GAIT_RATE[0]) * h * this.object3d.scale.z * (/^ual_/.test(c) ? 0.98 : 0.88); this.position.x += Math.sin(this.heading) * d; this.position.z += Math.cos(this.heading) * d; }
    }
    this.sparse = false; this.near = null;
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
      // (owner 20/12: through the animals) moving circles (the animals: this.movers()): one on her way within 1.5 m ahead,
      // she steps round it (to the side that is free) and slows; one right before her and no side free: she waits (the
      // animal makes way: the stage pushes it off her circle), after 2 s she steps round anyway
      let slow = 1;
      for (const o of this.near || (this.movers ? this.movers() : [])) {
        const ox = o.x - this.position.x; const oz = o.z - this.position.z;
        const fwd = ox * ax + oz * az; const clear = (o.r || 0.3) + 0.3;
        if (fwd <= 0 || fwd > 1.5 + clear || fwd > dist + clear) continue;
        const lat = ox * -az + oz * ax; if (Math.abs(lat) >= clear) continue;
        const sg = lat > 0 ? -1 : 1; const px = -az * sg; const pz = ax * sg;
        const free = !this.blocked || !this.blocked(this.position.x + px * 0.6, this.position.z + pz * 0.6);
        if (free || (w.waitT || 0) > 2) { const k = 2.2 * (1 - Math.max(0, fwd - clear) / 1.5); ax += px * k; az += pz * k; const n = Math.hypot(ax, az); ax /= n; az /= n; slow = Math.min(slow, 0.6); }
        else slow = Math.min(slow, fwd < clear + 0.15 ? 0 : 0.4);
      }
      w.waitT = slow === 0 ? (w.waitT || 0) + dt : 0;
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
      // (follow-up 20/12, soak: "walk guard: through counter / diningTable") she walks along her heading while it turns
      // toward the way: off the stove facing the counter, or round a corner by the table, that arc went into the piece. A
      // step ahead along her heading in a blocked place of the walk grid (and the way itself not there): she turns on the
      // spot first, no step forward (not at the walk's two ends: out of a seat, into one)
      let wall = false;
      if (this.blocked && off > 0.35 && left > 0.8 && !this.blocked(this.position.x, this.position.z)) {
        const hx = Math.sin(this.heading), hz = Math.cos(this.heading), r = 0.3 + w.v * 0.25;
        wall = this.blocked(this.position.x + hx * r, this.position.z + hz * r) && !this.blocked(this.position.x + ax * r, this.position.z + az * r);
      }
      // the speed: up over the first steps, down over the last ones, slower in a sharp turn; the steps' rate follows
      const top = Math.min(w.speed, natural * GAIT_RATE[1]) * (off > 0.9 ? 0.45 : off > 0.45 ? 0.75 : 1);
      const brake = Math.max(natural * GAIT_RATE[0], Math.sqrt(2 * WALK_DEC * Math.max(0, left - STOP_AT)));
      const want = wall ? 0 : Math.min(top, brake) * slow;
      if (wall) w.v = Math.min(w.v, 0.15);
      w.v += Math.max(-WALK_DEC * 1.5 * dt, Math.min(WALK_ACC * dt, want - w.v));
      this.anim.setSpeed(Math.max(GAIT_RATE[0], w.v / natural));
      // near the goal: she stops on the foot that stands now, when what is left is where that foot is (her rest
      // stance centres her over it): the other foot then comes up beside it in a small lifted step ('face'), the last
      // cm glide in
      const pf = !this.sparse && this.plant?.foot ? footPoint(this.model, this.plant.foot, _ft) : null;
      const ahead = pf ? (pf.x - this.position.x) * Math.sin(this.heading) + (pf.z - this.position.z) * Math.cos(this.heading) : 0;
      // (on the goal with the standing foot behind her: one more step, so she stops on the front foot)
      const stepLen = (natural * (CLIPS[w.clip]?.dur || 1)) / 2;
      const past = (aim.x - this.position.x) * Math.sin(this.heading) + (aim.z - this.position.z) * Math.cos(this.heading) < -0.02;
      const there = this.sparse && left <= Math.max(0.03, w.v * dt * 1.2); // (no foot to stop on: on the goal)
      if (w.points.length === 1 && (there || (pf && ahead >= -0.03 && left <= ahead + 0.015) || ((left <= 0.01 || past) && (!pf || ahead >= -0.03 || left > stepLen)))) {
        w.phase = 'face';
        // the closing step: the foot that is not standing lifts on its way to her rest stance (an arc over the fade,
        // down at its end), so it does not drag along the ground; the standing one stays standing
        const foot = pf ? (this.plant.foot === 'Left' ? 'Right' : 'Left') : null;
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
          // (a bed: her body stands in front of its edge, to one side of the bed's spot: both ways in hipShift)
          _hs.set(w.goal.x - sp.x, 0, w.goal.z - sp.z).applyAxisAngle(_up, -this.heading);
          this.position.x = sp.x; this.position.z = sp.z; this.hipShift.set(_hs.x, 0, _hs.z);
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
    let k = 0; if (this.walk) for (const a of this.anim.base) if (a.clip._walkStep ??= WALKING.test(a.clip.name) && a.clip.name !== 'turn') k += a.w;
    if (!this.walk || k < 0.02) { this.plant = null; return; }
    if (!this.plant) this.plant = new Planter();
    const d = this.plant.step(footPoint(this.model, 'Left', _fl), footPoint(this.model, 'Right', _fr), this.position, this.heading, dt, this.walk.phase === 'face');
    if (dt > SPARSE) { // (stepWalkSparse has moved her: the foot down is only noted, to be taken up when she is posed on every frame again)
      const F = this.plant.foot === 'Left' ? _fl : _fr; this.plant.at.x = F.x; this.plant.at.z = F.z; return;
    }
    this.position.x += d.x; this.position.z += d.z; // (also while the steps fade in and out: the foot down stays down)
  }

  // ---------- each frame ----------
  update(dt) {
    this.time += dt;
    this.stepTimers();
    if (dt > SPARSE && this.walk) this.stepWalkSparse(dt); else this.stepWalk(dt);
    this.stepDrive(dt);
    this.actor.update(dt);
    this.stepLook(dt);
    this.stepBreath(dt);
    // a thing in hand changes: the old one goes into her hand, the new one comes out of it, and the hand dips toward
    // her side meanwhile (as if putting one away and taking the other)
    const ch = this.model.props.update(dt);
    let dip = NONE;
    for (const hand of HANDS) {
      const p = ch[hand]; if (p === undefined) continue;
      const b = p < 1 ? Math.sin(Math.PI * p) : 0;
      if (b > 0.001) { if (dip === NONE) dip = {}; dip[`${hand}Arm`] = new THREE.Quaternion().setFromEuler(_ea.set(10 * b * D2R, 0, 0)); dip[`${hand}ForeArm`] = new THREE.Quaternion().setFromEuler(_ea.set(-24 * b * D2R, 0, 0)); }
    }
    this.anim.adds.dip = dip;
    this.anim.update(dt);
    this.stepBeats();
    this.lockSeat();
    this.lockFeet(dt);
    this.ik.update(dt);
    this.model.props.upright(this.object3d);
    this.stepPad(dt);
    this.stepHat(dt);
    this.syncAuto();
    // blink: every 2-5 s, 0.12 s
    const face = this.model.face;
    this.blinkIn -= dt;
    if (this.blinkIn <= 0 && !face.blinking) { face.blinking = true; this.blinkT = 0.12; face.refresh(); }
    if (face.blinking) { this.blinkT -= dt; if (this.blinkT <= 0) { face.blinking = false; this.blinkIn = 2 + this.rand() * 3; face.refresh(); } }
    this.stepSleep(dt);
    this.stepHum(dt);
    this.stepSticker(dt);
    if (this.lookFor$ && this.time >= this.lookFor$.until) { if (this.lookTarget === this.lookFor$.at) this.lookTarget = this.lookBack || null; this.lookFor$ = null; this.lookBack = null; }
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

  // (owner 21/12: "thêm sổ khi viết cho thật") a notebook under her pen where no paper of a desk lies before her
  stepPad(dt) {
    const w = !this.walk && this.model.props.held.Right === 'diary_pen' && /write/.test(this.motion || '');
    this.model.props.pad(this.object3d, w && !(this.ik.resolve('paper', _pad) && Math.hypot(_pad.x - this.position.x, _pad.z - this.position.z) < 0.9), dt);
  }

  // Asleep (stage-night): the zZ rise beside her head (one every 1.4 s, each up 0.3 m over 4.2 s, growing then
  // going), and now and then (every 40–80 s) she talks in her sleep: the lips move a little for ~2 s, a beat for the
  // stage ('sleepTalk'), the zZ come faster meanwhile.
  stepSleep(dt) {
    const asleep = /^sleep/.test(this.motion || '') && !this.walk;
    const face = this.model.face;
    if (face.asleep !== asleep) { face.asleep = asleep; face.refresh(); }
    if (!asleep) { if (this.zz) this.zz.visible = false; this.sleepTalk = 0; return; }
    if (!this.zz) { // (made when first asleep: a visitor never is)
      const g = new THREE.Group(); g.name = 'nana:zz';
      const Z = ZZ_BOXES.map(([w, h, d, c, , y, , r]) => [w, h, d, c, 0, y, 0, r]);
      for (let i = 0; i < 3; i += 1) { const m = new THREE.Mesh(bake(Z, this.model.face.colours), this.model.material); m.name = 'nana:zz'; m.castShadow = false; m.visible = false; g.add(m); }
      this.object3d.add(g); this.zz = g;
    }
    this.zz.visible = true;
    // talking in her sleep
    this.sleepTalkIn -= dt;
    if (this.sleepTalkIn <= 0 && this.sleepTalk <= 0) { this.sleepTalk = 1.6 + this.rand() * 0.8; this.sleepTalkIn = 40 + this.rand() * 40; this.beat('sleepTalk'); }
    if (this.sleepTalk > 0 && !this.talking) {
      this.sleepTalk -= dt; this.talkT -= dt;
      if (this.sleepTalk <= 0) { face.talkFrame = -1; face.refresh(); } else if (this.talkT <= 0) { face.talkFrame = face.talkFrame >= 0 ? -1 : this.rand() < 0.7 ? 0 : 1; this.talkT = 0.14 + this.rand() * 0.14; face.refresh(); }
    }
    // the zZ: from beside the top of her head (past her crown, to her left: never over her face), rising straight up
    // and drifting out, upright in her own frame
    this.zzT += dt * (this.sleepTalk > 0 ? 1.8 : 1);
    this.object3d.updateMatrixWorld(true);
    const hb = this.model.bones.Head; hb.getWorldPosition(_zv);
    const q = hb.getWorldQuaternion(_hq);
    _zv.addScaledVector(_zv2.set(0, 1, 0).applyQuaternion(q), 0.34).addScaledVector(_zv2.set(1, 0, 0).applyQuaternion(q), 0.12);
    const head = this.object3d.worldToLocal(_zv);
    this.zz.children.forEach((m, i) => {
      const u = ((this.zzT / 4.2 + i / 3) % 1);
      m.visible = true;
      m.position.set(head.x + 0.08 + u * 0.14, head.y + 0.14 + u * 0.32, head.z);
      m.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * Math.min(1, u * 1.15)) * (0.55 + u * 0.45)));
    });
  }

  // (brain-decide §3) a sticker over her head for sec seconds (1.5–3): a little bubble with a heart, a cake… It pops in,
  // bobs a little, shrinks away; always upright and turned to the camera that draws it; a new one replaces the last.
  sticker(kind, sec = STICKER_SEC.dflt) {
    const boxes = stickerBoxes(kind);
    if (!boxes) return false;
    this.stickerMeshes = this.stickerMeshes || {};
    let m = this.stickerMeshes[kind];
    if (!m) {
      m = new THREE.Mesh(bake(boxes, {}, [0, 0, 0], 1), this.model.material);
      m.name = `nana:sticker:${kind}`; m.castShadow = false; m.receiveShadow = false; m.visible = false; m.renderOrder = 5;
      const pos = new THREE.Vector3(); const sc = new THREE.Vector3();
      m.onBeforeRender = (r, sc0, camera) => { pos.setFromMatrixPosition(m.matrixWorld); sc.setFromMatrixScale(m.matrixWorld); m.matrixWorld.compose(pos, camera.quaternion, sc); };
      this.object3d.add(m);
      this.stickerMeshes[kind] = m;
    }
    if (this.stickerOn && this.stickerOn.mesh !== m) this.stickerOn.mesh.visible = false;
    this.stickerOn = { kind, mesh: m, t: 0, sec: Math.max(STICKER_SEC.min, Math.min(STICKER_SEC.max, sec)) };
    m.visible = true;
    return true;
  }
  stepSticker(dt) {
    const s = this.stickerOn;
    if (!s) return;
    s.t += dt;
    if (s.t >= s.sec) { s.mesh.visible = false; this.stickerOn = null; return; }
    this.object3d.updateMatrixWorld(true);
    const hb = this.model.bones.Head; hb.getWorldPosition(_zv);
    _zv.y += 0.5; _zv.x += 0.04;
    const p = this.object3d.worldToLocal(_zv);
    const k = s.t < 0.18 ? (s.t / 0.18) * 1.12 : s.t < 0.3 ? 1.12 - ((s.t - 0.18) / 0.12) * 0.12 : s.t > s.sec - 0.25 ? Math.max(0.001, (s.sec - s.t) / 0.25) : 1;
    s.mesh.position.set(p.x, p.y + Math.sin(s.t * 5) * 0.015, p.z);
    s.mesh.scale.setScalar(Math.max(0.001, k) / Math.max(1e-6, this.object3d.scale.x || 1));
  }

  // humming (brain-requests2, the clip 'hum'): her round mouth opening and closing slowly with the song, and little
  // notes rising beside her head and drifting away
  stepHum(dt) {
    const on = this.motion === 'hum' && !this.walk;
    const face = this.model.face;
    if (!on) { if (this.notes?.visible) { this.notes.visible = false; if (!this.talking && face.talkFrame >= 0) { face.talkFrame = -1; face.refresh(); } } return; }
    if (!this.notes) { // (made when she first hums)
      const g = new THREE.Group(); g.name = 'nana:notes';
      for (let i = 0; i < 3; i += 1) { const m = new THREE.Mesh(bake(NOTE, face.colours), this.model.material); m.name = 'nana:note'; m.castShadow = false; m.visible = false; g.add(m); }
      this.object3d.add(g); this.notes = g; this.humT = 0; this.humMouth = 0;
    }
    this.notes.visible = true;
    this.humT += dt;
    if (!this.talking) { this.humMouth -= dt; if (this.humMouth <= 0) { face.talkFrame = face.talkFrame >= 0 ? -1 : 0; this.humMouth = 0.35 + this.rand() * 0.35; face.refresh(); } }
    this.object3d.updateMatrixWorld(true);
    const hb = this.model.bones.Head; hb.getWorldPosition(_zv);
    const q = hb.getWorldQuaternion(_hq);
    _zv.addScaledVector(_zv2.set(0, 1, 0).applyQuaternion(q), 0.12).addScaledVector(_zv2.set(-1, 0, 0).applyQuaternion(q), 0.4); // (beside her head, out past her hair)
    const head = this.object3d.worldToLocal(_zv);
    this.notes.children.forEach((m, i) => {
      const u = ((this.humT / 3.2 + i / 3) % 1); const side = i % 2 ? 1 : -1;
      m.visible = true;
      m.position.set(head.x - u * 0.1 + side * 0.05 * Math.sin(u * 6), head.y + u * 0.3, head.z + side * 0.04);
      m.rotation.z = Math.sin(this.humT * 2 + i) * 0.25;
      m.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * Math.min(1, u * 1.1)) * 1.4));
    });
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
    const B = this.breathQ ||= { Spine1: new THREE.Quaternion(), Spine2: new THREE.Quaternion(), Neck: new THREE.Quaternion() };
    B.Spine1.setFromEuler(_ea.set(-0.4 * b, 0, 0)); B.Spine2.setFromEuler(_ea.set(-b, 0, 0)); B.Neck.setFromEuler(_ea.set(1.1 * b, 0, 0));
    this.anim.adds.breath = B;
  }

  // head and eyes toward a point: the neck takes 40 %, the head 60 %, within ±70° sideways and ±35° up / down
  stepLook(dt) {
    let wantYaw = 0; let wantPitch = 0;
    // reaching: the eyes go where the hand goes (unless told to look somewhere)
    let look = this.lookTarget;
    let fromHand = false;
    if (!look) { const t = this.ik.target('Right') ?? this.ik.target('Left'); if (t != null) { look = this.ik.resolve(t, _lk); fromHand = true; } }
    this.stepGlance(dt, !!look);
    let glancing = false;
    if (!look && this.glance) { look = this.glance.at; glancing = true; }
    if (look) {
      const hl = this.object3d.worldToLocal(this.model.bones.Head.getWorldPosition(_lh));
      const d = this.object3d.worldToLocal(_lk.copy(look)).sub(hl);
      const yawMax = fromHand ? 0.5 : glancing ? this.glance.max : 1.22; // (following the hand: a glance, not a turn away from the camera)
      wantYaw = THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -yawMax, yawMax);
      // (following the hand: the head bows at most ~14°, the big head would hide the face; the eyes do the rest)
      wantPitch = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.6, fromHand ? 0.25 : 0.6);
    }
    const k = 1 - Math.exp(-dt * (glancing || this.look.glanced ? 3.2 : 6)); // (a glance turns the head slower: calm)
    this.look.glanced = glancing;
    this.look.yaw += (wantYaw - this.look.yaw) * k;
    this.look.pitch += (wantPitch - this.look.pitch) * k;
    const ex = this.anim.extra;
    if (Math.abs(this.look.yaw) + Math.abs(this.look.pitch) < 1e-4) { delete ex.Neck; delete ex.Head; return; }
    const L = this.lookQ ||= { Neck: new THREE.Quaternion(), Head: new THREE.Quaternion() };
    ex.Neck = L.Neck.setFromEuler(_ea.set(this.look.pitch * 0.4, this.look.yaw * 0.4, 0));
    ex.Head = L.Head.setFromEuler(_ea.set(this.look.pitch * 0.6, this.look.yaw * 0.6, 0));
  }
}
