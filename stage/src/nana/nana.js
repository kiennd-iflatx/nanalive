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
  resolveTarget(t) {
    if (typeof t === 'string') {
      const s = this.spots[t];
      if (!s) throw new Error(`no spot "${t}"`);
      return { x: s.x, z: s.z, facing: s.facing };
    }
    return { x: t.x, z: t.z, facing: t.facing };
  }

  // carry: true or a prop name: walk with both hands holding it in front (walk_carry; basket unless named)
  walkTo(target, { speed = 1.0, fade = 0.35, carry = null } = {}) {
    const goal = this.resolveTarget(target);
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
    const gait = speed < 0.8 ? 'walk_slow' : speed > 1.7 ? 'jog' : carry ? 'walk_carry' : 'walk';
    let clip = preferClip(gait, this.useLibrary);
    if ((CLIPS[clip].speed || 1) * 1.4 < speed) clip = gait; // the library's gait is too slow for this: the hand-made one
    let resolve;
    const p = new Promise((r) => { resolve = r; });
    this.walk = { goal, speed, clip, phase: 'turn', resolve, fade, stuck: 0, points, spotName };
    const first = points[0];
    const d = Math.hypot(goal.x - this.position.x, goal.z - this.position.z);
    if (d < 0.05) { this.walk.phase = 'face'; } else if (Math.abs(this.angleTo(first)) > 0.7) this.anim.play('turn', { fade: 0.25 });
    else { this.walk.phase = 'go'; this.anim.play(clip, { fade }); }
    return p;
  }

  stopWalk() { if (this.walk) { this.walk.resolve(false); this.walk = null; } }

  angleTo(g) { return wrap(Math.atan2(g.x - this.position.x, g.z - this.position.z) - this.heading); }

  stepWalk(dt) {
    const w = this.walk;
    if (!w) return;
    const turnRate = 3.2; // rad/s
    const turn = (to) => { const d = wrap(to - this.heading); this.heading = this.heading + Math.sign(d) * Math.min(Math.abs(d), turnRate * dt); return Math.abs(d); };
    if (w.phase === 'turn') {
      if (turn(this.heading + this.angleTo(w.points[0])) < 0.25) { w.phase = 'go'; this.anim.play(w.clip, { fade: w.fade }); }
      return;
    }
    if (w.phase === 'go') {
      const natural = CLIPS[w.clip].speed || 1;
      const v = Math.min(w.speed, natural * 1.4);
      this.anim.setSpeed(v / natural);
      // a corner of the path: walk on to the next one without stopping (turning as she goes)
      while (w.points.length > 1 && Math.hypot(w.points[0].x - this.position.x, w.points[0].z - this.position.z) < Math.max(0.3, v * dt * 2)) w.points.shift();
      const aim = w.points[0];
      const dx = aim.x - this.position.x;
      const dz = aim.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (w.points.length === 1 && dist <= Math.max(0.06, v * dt)) {
        this.position.x = w.goal.x; this.position.z = w.goal.z;
        w.phase = 'face';
        this.anim.play(this.anim.lastLoop && !/^(ual_)?(walk|jog|turn|crouch_walk)/.test(this.anim.lastLoop) ? this.anim.lastLoop : preferClip('idle', this.useLibrary), { fade: 0.4 });
        return;
      }
      // steer: toward the goal, away from what is in the way (a circle within 1.2 m ahead)
      let ax = dx / dist; let az = dz / dist;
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
      turn(Math.atan2(ax, az));
      const f = Math.cos(wrap(Math.atan2(ax, az) - this.heading)); // slow down while turning hard
      const step = v * dt * Math.max(0.2, f);
      this.position.x += Math.sin(this.heading) * step;
      this.position.z += Math.cos(this.heading) * step;
      return;
    }
    if (w.phase === 'face') {
      if (w.goal.facing == null || turn(w.goal.facing) < 0.02) { const r = w.resolve; this.walk = null; this.atSpot = w.spotName; r(true); }
    }
  }

  // ---------- each frame ----------
  update(dt) {
    this.time += dt;
    this.stepWalk(dt);
    this.actor.update(dt);
    this.stepLook(dt);
    this.anim.update(dt);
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

  // head and eyes toward a point: the neck takes 40 %, the head 60 %, within ±70° sideways and ±35° up / down
  stepLook(dt) {
    const want = { yaw: 0, pitch: 0 };
    // reaching: the eyes go where the hand goes (unless told to look somewhere)
    let look = this.lookTarget;
    let fromHand = false;
    if (!look) { const t = this.ik.target('Right') ?? this.ik.target('Left'); if (t != null) { look = this.ik.resolve(t, new THREE.Vector3()); fromHand = true; } }
    if (look) {
      const head = new THREE.Vector3();
      this.model.bones.Head.getWorldPosition(head);
      const local = this.object3d.worldToLocal(look.clone());
      const hl = this.object3d.worldToLocal(head.clone());
      const d = local.sub(hl);
      const yawMax = fromHand ? 0.5 : 1.22; // (following the hand: a glance, not a turn away from the camera)
      want.yaw = THREE.MathUtils.clamp(Math.atan2(d.x, d.z), -yawMax, yawMax);
      // (following the hand: the head bows at most ~14°, the big head would hide the face; the eyes do the rest)
      want.pitch = THREE.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.6, fromHand ? 0.25 : 0.6);
    }
    const k = 1 - Math.exp(-dt * 6);
    this.look.yaw += (want.yaw - this.look.yaw) * k;
    this.look.pitch += (want.pitch - this.look.pitch) * k;
    const ex = this.anim.extra;
    if (Math.abs(this.look.yaw) + Math.abs(this.look.pitch) < 1e-4) { delete ex.Neck; delete ex.Head; return; }
    ex.Neck = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.look.pitch * 0.4, this.look.yaw * 0.4, 0));
    ex.Head = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.look.pitch * 0.6, this.look.yaw * 0.6, 0));
  }
}
