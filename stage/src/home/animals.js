// The yard's animals (NANA-V2-DEV §3, stage-life): blocky like Nana, simple legs, a bob, a tail.
//   hens (5): walk about the pen, peck, run to the grain when she scatters it (stage.event('feed_hens')), go into the
//             coop at dusk and in heavy rain, come out in the morning
//   cat:      wanders; when Nana stays in one place it comes to her side, lies down by her when she sits or sleeps,
//             licks its fur now and then; shelters on the porch in the rain
//   dog:      lies on the porch (its place), wags its tail when Nana is near or feeds the hens, goes for a walk round
//             the yard now and then, comes to her when called (stage.event('call_dog')) or when she pets it
// What is SEEN of the cat and the dog is not these boxes: ./pets (the exotic shorthair and the pug) is drawn on them, from their state
// (app/src/zoo-world.js gameLooks); here are only their place, state and rules.
//   const zoo = createAnimals({ pen, yard, nav, rand, coopDoor, porchSpot, heightAt });   zoo.update(dt, ctx)
//   ctx: { hour, rain, nana: { x, z, heading, walking, sitting, lying, indoor } }
import * as THREE from 'three';
import { bake, toonMaterial } from '../nana/model.js';
import { HOME_COLOURS } from './kinds.js';

const B = (w, h, d, c, x, y, z) => [w, h, d, c, x, y, z];
/** The dog's size (owner 20/12: she rides it) and her feet's origin under a seat's top in her sitting clips. */
export const DOG_K = 1.35;
const SEAT_DROP = 0.24;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LOOKS = {
  hen: (c) => ({ body: [B(0.26, 0.2, 0.34, c, 0, 0.24, 0), B(0.14, 0.14, 0.1, c, 0, 0.3, -0.2), B(0.04, 0.05, 0.08, 'comb', 0, 0.42, 0.11)],
    head: [B(0.14, 0.14, 0.14, c, 0, 0, 0), B(0.05, 0.06, 0.04, 'comb', 0, 0.1, 0), B(0.05, 0.03, 0.06, 'yellow', 0, -0.01, 0.1), B(0.03, 0.05, 0.02, 'comb', 0, -0.07, 0.07), B(0.02, 0.02, 0.02, 'ink', 0.07, 0.02, 0.03), B(0.02, 0.02, 0.02, 'ink', -0.07, 0.02, 0.03)],
    headAt: [0, 0.38, 0.16], legs: { h: 0.14, w: 0.03, c: 'yellow', xs: [-0.06, 0.06], zs: [0] } }),
  cat: () => ({ body: [B(0.2, 0.18, 0.44, 'orange', 0, 0.24, 0), B(0.12, 0.03, 0.2, 'white', 0, 0.16, 0.05)],
    head: [B(0.2, 0.18, 0.18, 'orange', 0, 0, 0), B(0.05, 0.07, 0.04, 'orange', 0.06, 0.12, -0.02), B(0.05, 0.07, 0.04, 'orange', -0.06, 0.12, -0.02), B(0.1, 0.06, 0.03, 'white', 0, -0.04, 0.09), B(0.03, 0.03, 0.02, 'ink', 0.05, 0.02, 0.09), B(0.03, 0.03, 0.02, 'ink', -0.05, 0.02, 0.09)],
    headAt: [0, 0.38, 0.26], tail: { at: [0, 0.3, -0.21], boxes: [B(0.05, 0.05, 0.3, 'orange', 0, 0.06, -0.15)] },
    legs: { h: 0.16, w: 0.05, c: 'orange', xs: [-0.06, 0.06], zs: [-0.14, 0.14] } }),
  dog: () => ({ body: [B(0.28, 0.24, 0.56, 'woodLight', 0, 0.36, 0), B(0.18, 0.04, 0.3, 'cream', 0, 0.24, 0.05)],
    head: [B(0.24, 0.22, 0.24, 'woodLight', 0, 0, 0), B(0.12, 0.1, 0.12, 'cream', 0, -0.04, 0.16), B(0.05, 0.04, 0.03, 'ink', 0, 0, 0.23), B(0.05, 0.14, 0.08, 'woodDark', 0.13, 0.02, -0.02), B(0.05, 0.14, 0.08, 'woodDark', -0.13, 0.02, -0.02), B(0.03, 0.03, 0.02, 'ink', 0.06, 0.05, 0.12), B(0.03, 0.03, 0.02, 'ink', -0.06, 0.05, 0.12)],
    headAt: [0, 0.56, 0.34], tail: { at: [0, 0.44, -0.28], boxes: [B(0.06, 0.06, 0.24, 'woodLight', 0, 0.05, -0.11)] },
    tongue: [B(0.06, 0.015, 0.09, 'yarnPink', 0, -0.085, 0.21)], // (out only while it pants)
    legs: { h: 0.24, w: 0.07, c: 'woodLight', xs: [-0.09, 0.09], zs: [-0.18, 0.18] } }),
};

class Animal {
  constructor(kind, look, mat, area, rand, nav, heightAt) {
    this.kind = kind; this.area = area; this.rand = rand; this.nav = nav; this.heightAt = heightAt || (() => 0);
    this.object3d = new THREE.Group(); this.object3d.name = `animal:${kind}`;
    const m = (boxes) => { const ms = new THREE.Mesh(bake(boxes, HOME_COLOURS, [0, 0, 0], 1), mat); ms.castShadow = true; return ms; };
    this.lookH = look.legs.h;
    this.rig = new THREE.Group(); this.object3d.add(this.rig); // (sinks when it lies down)
    this.body = m(look.body); this.rig.add(this.body);
    this.head = new THREE.Group(); this.head.position.set(...look.headAt); this.headY = look.headAt[1]; this.head.add(m(look.head)); this.rig.add(this.head);
    this.tongue = null;
    if (look.tongue) { this.tongue = m(look.tongue); this.tongue.visible = false; this.head.add(this.tongue); }
    this.tail = null;
    if (look.tail) { this.tail = new THREE.Group(); this.tail.position.set(...look.tail.at); this.tail.add(m(look.tail.boxes)); this.tail.rotation.x = 0.5; this.rig.add(this.tail); }
    this.legs = [];
    for (const z of look.legs.zs) for (const x of look.legs.xs) {
      const g = new THREE.Group(); g.position.set(x, look.legs.h, z);
      const leg = m([B(look.legs.w, look.legs.h, look.legs.w, look.legs.c, 0, -look.legs.h / 2, 0)]); g.add(leg); this.rig.add(g); this.legs.push(g);
    }
    this.speed = kind === 'hen' ? 0.45 : kind === 'cat' ? 0.55 : 0.8;
    this.points = []; this.state = 'walk'; this.wait = 0; this.t = rand() * 10;
    this.lie = 0; this.wag = 0; this.lick = 0; this.nextLick = 6 + rand() * 8; this.mode = 'wander'; this.decideAt = 0; this.cluck = 0;
    this.pickTarget(); const p0 = this.points.at(-1); this.object3d.position.set(p0.x, this.heightAt(p0.x, p0.z), p0.z); this.points = []; this.pickTarget();
  }
  get pos() { return this.object3d.position; }
  // walk to (x, z): through the nav's path when it has one (round the house, through the door), else straight
  goTo(x, z) {
    const p = this.pos;
    const path = this.nav && this.nav.path ? this.nav.path(p.x, p.z, x, z) : null;
    this.points = path && path.length ? path.map((q) => ({ x: q.x, z: q.z })) : [{ x, z }];
    this.state = 'walk';
  }
  pickTarget(near = null) {
    const a = this.area;
    for (let k = 0; k < 12; k += 1) {
      const x = near ? near.x + (this.rand() - 0.5) * 0.9 : a.x0 + this.rand() * (a.x1 - a.x0);
      const z = near ? near.z + (this.rand() - 0.5) * 0.9 : a.z0 + this.rand() * (a.z1 - a.z0);
      const cx = Math.min(a.x1, Math.max(a.x0, x)); const cz = Math.min(a.z1, Math.max(a.z0, z));
      const p = this.object3d.position;
      if (!this.nav || (!this.nav.blocked(cx, cz) && (!p.lengthSq() || this.nav.clear(p.x, p.z, cx, cz)))) { this.points = [{ x: cx, z: cz }]; this.state = 'walk'; return; }
    }
    this.points = [{ x: this.object3d.position.x, z: this.object3d.position.z }];
  }
  get target() { return this.points.at(-1) || { x: this.pos.x, z: this.pos.z }; }
  feed(point) { this.points = [{ x: point.x + (this.rand() - 0.5) * 0.7, z: point.z + (this.rand() - 0.5) * 0.7 }]; this.state = 'run'; this.peckFor = 4 + this.rand() * 4; this.cluck = 1.2; }
  rest(sec, lie = false) { this.state = 'rest'; this.wait = sec; this.lying = lie; }
  // one step of walking along the points; true when there
  stepWalk(dt) {
    const o = this.object3d; const p = o.position;
    while (this.points.length > 1 && Math.hypot(this.points[0].x - p.x, this.points[0].z - p.z) < 0.15) this.points.shift();
    const q = this.points[0];
    if (!q) return true;
    const dx = q.x - p.x; const dz = q.z - p.z; const d = Math.hypot(dx, dz);
    if (d < 0.05 && this.points.length <= 1) { this.points = []; return true; }
    const v = this.speed * (this.state === 'run' ? (this.runK || 2.2) : 1) * (this.ease == null ? 1 : this.ease);
    let want = Math.atan2(dx, dz);
    // (dog ride) moving circles ahead (the other animals): steer to the free side, slow; none free: wait (they are pushed off)
    if (this.avoid) {
      let ax = Math.sin(want); let az = Math.cos(want); let slow = 1;
      for (const m of this.avoid()) {
        const ox = m.x - p.x; const oz = m.z - p.z; const fwd = ox * ax + oz * az; const clear = (m.r || 0.3) + (this.bodyR || 0.3) + 0.1;
        if (fwd <= 0 || fwd > 1.5 + clear) continue;
        const lat = ox * -az + oz * ax; if (Math.abs(lat) >= clear) continue;
        const sg = lat > 0 ? -1 : 1; const px = -az * sg; const pz = ax * sg;
        const free = !this.nav || !this.nav.blocked(p.x + px * 0.7, p.z + pz * 0.7);
        if (free) { const k = 2.2 * (1 - Math.max(0, fwd - clear) / 1.5); ax += px * k; az += pz * k; const nn = Math.hypot(ax, az); ax /= nn; az /= nn; slow = Math.min(slow, 0.6); }
        else slow = Math.min(slow, fwd < clear + 0.1 ? 0 : 0.4);
      }
      want = Math.atan2(ax, az); this.slowed = slow;
      if (slow === 0) return false;
    }
    const dh = wrap(want - o.rotation.y);
    o.rotation.y += Math.sign(dh) * Math.min(Math.abs(dh), dt * 6);
    const step = Math.min(d, v * dt * (this.slowed == null ? 1 : this.slowed)) * Math.max(0.2, Math.cos(dh));
    p.x += Math.sin(o.rotation.y) * step; p.z += Math.cos(o.rotation.y) * step;
    return false;
  }
  // a jump (the cat onto the bed and down): from where it is to (x, y, z) over dur s in an arc; then f()
  jump(to, dur, f) { const p = this.pos; this.points = []; this.state = 'jump'; this.hop = { from: p.clone(), to, t: 0, dur, f }; this.object3d.rotation.y = Math.atan2(to.x - p.x, to.z - p.z); }
  update(dt) {
    this.t += dt;
    const o = this.object3d;
    if (this.state === 'jump') {
      const j = this.hop; j.t += dt; const u = Math.min(1, j.t / j.dur);
      o.position.lerpVectors(j.from, j.to, u); o.position.y += Math.sin(Math.PI * u) * 0.28;
      this.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? -1 : 1) * 0.7 * Math.sin(Math.PI * u); });
      if (u >= 1) { this.hop = null; this.state = 'rest'; this.wait = 1; j.f?.(); }
      return;
    }
    if (this.state === 'flop') { this.updateFlop(dt); return this.settle(dt); }
    if (this.state === 'fly') { // (a fight's end: thrown out of the dust cloud in an arc, then a bump on landing)
      const j = this.hop; j.t += dt; const u = Math.min(1, j.t / j.dur);
      o.position.x = j.from.x + (j.to.x - j.from.x) * u; o.position.z = j.from.z + (j.to.z - j.from.z) * u;
      o.position.y = this.heightAt(o.position.x, o.position.z) + Math.sin(Math.PI * u) * j.up;
      this.rig.rotation.x = Math.sin(Math.PI * u) * -0.9 * j.spin; this.legs.forEach((l, i) => { l.rotation.x = (i % 2 ? -1 : 1) * 1.1; });
      if (u >= 1) { this.hop = null; this.rig.rotation.x = 0; this.state = 'rest'; this.wait = 1.5; j.f?.(); }
      return;
    }
    if (this.state === 'brawl') { this.wait -= dt; return this.settle(dt); } // (inside the dust cloud: hidden by the page's brawl fx)
    if (this.state === 'walk' || this.state === 'run') {
      this.lying = false;
      if (this.ride && this.state === 'run' && this.points.length <= 1 && Math.hypot(this.target.x - o.position.x, this.target.z - o.position.z) < 0.35) {
        this.points.push(...this.ride.loop.map((q) => ({ x: q.x, z: q.z }))); this.ride.laps += 1; // (round again: a loop of the yard, lap after lap)
      }
      if (this.stepWalk(dt)) {
        if (this.onArrive) { const f = this.onArrive; this.onArrive = null; f(); }
        else if (this.kind === 'hen') { this.state = 'peck'; this.wait = this.peckFor || 1 + this.rand() * 2.5; this.peckFor = 0; }
        else this.rest(2 + this.rand() * 6);
      }
      const ph = this.t * (this.kind === 'hen' ? 14 : 9) * (this.state === 'run' ? 1.5 : 1) * (this.ease == null ? 1 : 0.4 + 0.6 * this.ease);
      this.legs.forEach((l, i) => { l.rotation.x = Math.sin(ph + (i % 2) * Math.PI + (i > 1 ? Math.PI : 0)) * 0.6; });
      this.body.position.y = this.ride ? 0.012 * (1 - Math.cos(ph)) / 2 : Math.abs(Math.sin(ph)) * 0.02; // (ridden: a smooth slow rise and fall she rides with, never a jolt)
      this.head.rotation.x = this.kind === 'hen' ? Math.sin(ph * 0.5) * 0.25 : 0;
    } else if (this.state === 'peck' || this.state === 'rest') {
      this.wait -= dt;
      this.legs.forEach((l) => { l.rotation.x *= 0.8; });
      if (this.state === 'peck') this.head.rotation.x = 0.9 * Math.max(0, Math.sin(this.t * 9)) + (this.cluck > 0 ? Math.sin(this.t * 20) * 0.15 : 0); // peck, peck
      else if (this.lick > 0) { this.head.rotation.set(0.7 + Math.sin(this.t * 10) * 0.15, 0.9, 0); } // licking its side
      else { this.head.rotation.x *= 0.9; this.head.rotation.y = Math.sin(this.t * 0.7) * 0.5; this.body.position.y = Math.sin(this.t * 2) * 0.006; }
      if (this.wait <= 0 && !this.hold) { this.head.rotation.set(0, 0, 0); this.pickTarget(); }
    }
    this.settle(dt);
  }
  // (dog ride) flat on its belly after the run: legs out front and back, chin on the ground, the tongue out, the body heaving
  // (panting); gets up again when its time is over (the last 0.6 s)
  updateFlop(dt) {
    const f = this.flop; f.t += dt; this.wait -= dt;
    const k = Math.max(0, Math.min(1, f.t / 0.45, this.wait / 0.6)); const e = k * k * (3 - 2 * k);
    this.rig.position.y = -e * this.lookH * 0.97; this.rig.scale.set(1 + 0.18 * e, 1 - 0.22 * e, 1 + 0.05 * e); // (a pancake: wide and low, plainly lying, never as if sitting)
    this.legs.forEach((l, i) => { l.visible = true; l.rotation.x = (i < 2 ? 1.35 : -1.35) * e; }); // (back legs back, front legs forward)
    const pant = Math.sin(this.t * 13);
    this.body.scale.set(1 + 0.03 * pant * e, 1 + 0.08 * pant * e, 1); this.body.position.y = 0;
    this.head.rotation.set(0.25 * e + 0.04 * pant * e, 0, 0); this.head.position.y = this.headY - 0.3 * e; // (chin down on its front paws)
    if (this.tongue) { this.tongue.visible = e > 0.3; this.tongue.position.y = -0.01 * pant; }
    this.wag = 0; this.lie = 0;
    if (this.wait <= 0) { this.rig.scale.set(1, 1, 1); this.state = 'rest'; this.wait = 2; this.flop = null; this.hold = false; this.body.scale.set(1, 1, 1); this.head.position.y = this.headY; if (this.tongue) this.tongue.visible = false; this.legs.forEach((l) => { l.rotation.x = 0; }); this.onUp?.(); }
  }
  settle(dt) {
    const o = this.object3d;
    if (this.state === 'flop') { this.tailStep(dt); const g = this.heightAt(o.position.x, o.position.z); o.position.y += (g - o.position.y) * (1 - Math.exp(-dt * 10)); return; }
    // lying down (legs folded under: the body sinks), licking, the tail
    this.lie += ((this.state === 'rest' && this.lying ? 1 : 0) - this.lie) * (1 - Math.exp(-dt * 3));
    this.rig.position.y = -this.lie * this.lookH * 0.85;
    this.legs.forEach((l) => { l.visible = this.lie < 0.8; });
    if (this.kind !== 'hen') {
      this.nextLick -= dt;
      if (this.kind === 'cat' && this.state === 'rest' && this.nextLick <= 0) { this.lick = 2 + this.rand() * 1.5; this.nextLick = 10 + this.rand() * 15; }
      if (this.lick > 0) this.lick -= dt;
    }
    this.cluck = Math.max(0, this.cluck - dt);
    this.tailStep(dt);
    const ground = this.perch ? this.perch() : this.heightAt(o.position.x, o.position.z); // (stage-night: up on the bed)
    o.position.y += (ground - o.position.y) * (1 - Math.exp(-dt * 10));
  }
  tailStep(dt) {
    if (this.tail) {
      this.wag = Math.max(0, this.wag - dt);
      const amp = this.kind === 'dog' ? (this.wag > 0 ? 0.7 : 0.08) : 0.25;
      const sp = this.kind === 'dog' ? (this.wag > 0 ? 16 : 2) : 1.6;
      this.tail.rotation.y = Math.sin(this.t * sp) * amp;
      this.tail.rotation.x = this.kind === 'dog' ? (this.state === 'flop' ? 0.75 : this.wag > 0 ? -0.5 : 0.4) : 0.2 + Math.sin(this.t * 0.8) * 0.2;
    }
  }
}

// pen: { x0, z0, x1, z1 } (the hens' yard); yard: where the cat and the dog wander; coopDoor / porchSpot: { x, z }
// bed (stage-night): { floor: { x, z } by its foot, top: () => { x, y, z } on the blanket at its foot, facing } (the cat
// sleeps there while she does)
export function createAnimals({ pen, yard, nav = null, rand = Math.random, hens = 5, coopDoor = null, porchSpot = null, heightAt = null, bed = null }) {
  const mat = toonMaterial();
  const group = new THREE.Group(); group.name = 'animals';
  const list = [];
  const henArea = { x0: pen.x0 + 0.4, x1: pen.x1 - 0.4, z0: pen.z0 + 0.4, z1: pen.z1 - 0.4 };
  const clampPen = (p) => ({ x: Math.min(henArea.x1, Math.max(henArea.x0, p.x)), z: Math.min(henArea.z1, Math.max(henArea.z0, p.z)) });
  ['hen', 'feather', 'hen', 'hen', 'cream'].slice(0, hens).forEach((c) => { const a = new Animal('hen', LOOKS.hen(c), mat, henArea, rand, null, heightAt); list.push(a); group.add(a.object3d); });
  const make = (k) => { const a = new Animal(k, LOOKS[k](), mat, yard, rand, nav, heightAt); list.push(a); group.add(a.object3d); return a; };
  const cat = make('cat'); const dog = make('dog');
  // (owner 20/12 "nana có thể cưỡi chó") a big dog, big enough to carry her (1.46 m): its back at 0.65 m
  dog.object3d.scale.setScalar(DOG_K); dog.bodyR = 0.42;
  const kid = (parent, name, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
  // her place on its back (her feet's origin SEAT_DROP under the back's top, as on every seat: act-map's sitting clips) and her
  // hands on the back of its neck: children of its body, so she rises and falls with its gallop and sinks with it when it flops
  dog.mount = kid(dog.body, 'ride:dog', 0, 0.48 - SEAT_DROP / DOG_K, -0.07);
  dog.grips = [{ hand: 'Left', at: kid(dog.body, 'grip:dogL', 0.1, 0.52, 0.2) }, { hand: 'Right', at: kid(dog.body, 'grip:dogR', -0.1, 0.52, 0.2) }];
  const hensList = list.filter((a) => a.kind === 'hen');
  const door = coopDoor ? clampPen(coopDoor) : null;
  const porch = porchSpot || { x: -2.2, z: 1.7 };
  let still = 0; let last = null;

  function feedHens(point) {
    const p = clampPen(point);
    for (const h of hensList) if (!h.roost) h.feed(p);
    dog.wag = Math.max(dog.wag, 5);
  }
  // a place beside her (her left, or her right if that is in something), about 0.6 m off
  function besideHer(n, d = 0.6) {
    for (const dd of [d, d + 0.3, d + 0.6]) for (const ang of [90, -90, 60, -60, 120, -120, 25, -25, 180]) {
      const a = n.heading + ang * Math.PI / 180; const x = n.x + Math.sin(a) * dd; const z = n.z + Math.cos(a) * dd;
      if (!nav || (!nav.blocked(x, z) && nav.path(x, z, x, z))) return { x, z };
    }
    return null; // (nowhere beside her: it stays where it is)
  }
  function update(dt, ctx = {}) {
    const hour = ctx.hour == null ? 12 : ctx.hour; const rain = ctx.rain || 0; const n = ctx.nana || null;
    // hens: into the coop at dusk / heavy rain (hidden at the door: inside), out again in the morning
    const home = hour >= 19.2 || hour < 5.8 || rain > 0.6;
    for (const h of hensList) {
      if (home && door && !h.roost) {
        const t = h.target;
        if (!h.goingHome || Math.hypot(t.x - door.x, t.z - door.z) > 0.5 || (h.state !== 'walk' && h.state !== 'run')) {
          h.goingHome = true; h.hold = false;
          h.points = [{ x: door.x + (rand() - 0.5) * 0.3, z: door.z + (rand() - 0.5) * 0.3 }]; h.state = 'walk';
          h.onArrive = () => { h.roost = true; h.object3d.visible = false; h.hold = true; h.state = 'rest'; };
        }
      } else if (!home && h.roost) {
        if (rand() < dt * 0.4) { h.roost = false; h.goingHome = false; h.hold = false; h.object3d.visible = true; h.object3d.position.set(door.x, 0, door.z); h.pickTarget(); }
      } else if (!home) h.goingHome = false;
    }
    // her: still or walking (how long in one place)
    if (n) {
      if (last && Math.hypot(n.x - last.x, n.z - last.z) < 0.05 && !n.walking) still += dt; else still = 0;
      last = { x: n.x, z: n.z };
    }
    const near = (a, d) => n && Math.hypot(a.pos.x - n.x, a.pos.z - n.z) < d;
    // cat (stage-night): she is in bed: up onto its foot, curled up there facing her, as long as she sleeps; down again
    // when she gets up
    if (bed && n && n.inBed && !cat.perch && !cat.toBed && cat.state !== 'jump') {
      cat.toBed = true; cat.hold = false; cat.goTo(bed.floor.x, bed.floor.z);
      cat.onArrive = () => { const t = bed.top(); cat.jump(new THREE.Vector3(t.x, t.y, t.z), 0.5, () => { cat.perch = () => bed.top().y; cat.object3d.rotation.y = bed.facing; cat.rest(1e9, true); cat.hold = true; cat.toBed = false; }); };
    }
    if (cat.perch && !(n && n.inBed) && cat.state !== 'jump') {
      cat.perch = null; cat.hold = false;
      cat.jump(new THREE.Vector3(bed.floor.x, 0, bed.floor.z), 0.45, () => { cat.rest(2, false); });
    }
    if (cat.toBed && !(n && n.inBed)) { cat.toBed = false; cat.onArrive = null; }
    if (cat.perch || cat.toBed || cat.state === 'jump' || fight) { /* (on the bed, on its way there, jumping, in a fight) */ } else
    // cat: to her side when she stays put (lies down by her if she sits or sleeps), else about the yard; the porch in rain
    if (n && cat.state !== 'walk' && performanceNow(cat) >= cat.decideAt) {
      cat.decideAt = cat.t + 5 + rand() * 6;
      if (still > 4 && cat.hold && near(cat, 1.2)) { /* already by her */ } else if (still > 4 && rand() < 0.8) {
        const b = besideHer(n);
        if (b) { cat.goTo(b.x, b.z); cat.hold = false; }
        if (b) cat.onArrive = () => { cat.object3d.rotation.y = n.heading + (rand() - 0.5); cat.rest(12 + rand() * 18, n.sitting || n.lying || rand() < 0.4); cat.hold = true; };
      } else if (rain > 0.3 && !(n && n.indoor)) { cat.goTo(porch.x + 1.2, porch.z - 0.2); cat.onArrive = () => cat.rest(20, true); }
      else if (cat.hold && !(still > 4)) { cat.hold = false; cat.wait = 0; }
    }
    if (cat.hold && n && (n.walking && !near(cat, 1.5))) { cat.hold = false; cat.wait = 0; } // she walked off: up and about
    if (cat.hold && n && (n.sitting || n.lying) && near(cat, 1.6) && cat.state === 'rest') cat.lying = true; // (she sat down after it came: it lies down too)
    // dog: its place on the porch, a walk now and then, wags when she is near; to her when called (not while she rides it,
    // while it lies flat after the run, or in a fight)
    if (fight) stepFight(dt, n);
    if (dog.ride || dog.ridden || dog.flop || fight) { /* (busy) */ } else
    if (dog.state !== 'walk' && performanceNow(dog) >= dog.decideAt) {
      dog.decideAt = dog.t + 8 + rand() * 10;
      if (dog.called) { dog.called = false; }
      else if (rain < 0.3 && rand() < 0.25) { dog.hold = false; dog.pickTarget(); }
      else { dog.goTo(porch.x, porch.z); dog.onArrive = () => { dog.object3d.rotation.y = porch.facing ?? 0.35; dog.rest(25 + rand() * 20, true); dog.hold = true; }; }
    }
    if (n && near(dog, 3)) dog.wag = Math.max(dog.wag, 0.5);
    stepDogRide(dt);
    for (const a of list) a.update(dt);
  }
  const performanceNow = (a) => a.t;

  /* ── (owner 20/12) the dog ride: it stands for her, runs loops of the yard with her on its back, then flops flat, panting ── */
  /** A loop of the yard for the run: points round its middle on free ground, every leg of it clear by the dog's body (the walk
   *  grid is grown by her radius; the dog is wider: each point along a leg is tested 0.25 m to both sides and ahead). */
  function rideLoop(from = dog.pos) {
    const a = yard; const cx = (a.x0 + a.x1) / 2; const cz = (a.z0 + a.z1) / 2; const rx = (a.x1 - a.x0) / 2; const rz = (a.z1 - a.z0) / 2;
    const fat = (x, z) => !nav || [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].every(([dx, dz]) => !nav.blocked(x + dx, z + dz));
    const legOk = (p, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); const k = Math.max(1, Math.ceil(d / 0.15)); for (let i = 0; i <= k; i += 1) if (!fat(p.x + ((q.x - p.x) * i) / k, p.z + ((q.z - p.z) * i) / k)) return false; return true; };
    let best = null; let bestLen = 0;
    for (let tr = 0; tr < 40; tr += 1) {
      const sc = 0.55 + rand() * 0.45; const rot = rand() * Math.PI * 2; const N = 7; const pts = [];
      for (let i = 0; i < N; i += 1) {
        const ang = rot + (i / N) * Math.PI * 2;
        for (const k of [1, 0.85, 0.7, 0.55]) { const x = cx + Math.cos(ang) * rx * sc * k; const z = cz + Math.sin(ang) * rz * sc * k; if (fat(x, z)) { pts.push({ x, z }); break; } }
      }
      if (pts.length < 4) continue;
      const keep = []; for (const p of pts) if (!keep.length || legOk(keep.at(-1), p)) keep.push(p);
      if (keep.length < 4 || !legOk(keep.at(-1), keep[0])) continue;
      let len = 0; keep.forEach((p, i) => { const q = keep[(i + 1) % keep.length]; len += Math.hypot(q.x - p.x, q.z - p.z); });
      if (len > bestLen) { bestLen = len; best = keep; }
    }
    if (!best) return null;
    // start at the point nearest the dog, then round
    let i0 = 0; let bd = Infinity; best.forEach((p, i) => { const d = Math.hypot(p.x - from.x, p.z - from.z); if (d < bd) { bd = d; i0 = i; } });
    return { points: [...best.slice(i0), ...best.slice(0, i0)], length: bestLen };
  }
  const dogRide = {
    loop: rideLoop,
    /** stand still where it is, for her to climb on (wagging) */
    stay() { dog.onArrive = null; dog.points = []; dog.hold = true; dog.state = 'rest'; dog.wait = 1e9; dog.lying = false; dog.wag = 30; dog.ridden = true; },
    /** off it goes round the loop (her on its back) */
    run(loop) { const L = loop || rideLoop(); if (!L) return false; dog.ride = { loop: L.points, laps: 0, length: L.length }; dog.points = L.points.map((q) => ({ ...q })); dog.state = 'run'; dog.runK = 2.0; dog.ease = 0; dog.hold = true; dog.ridden = true; return true; },
    /** worn out: slows to a stop over `slow` s, then flat on its belly panting for `sec` s; up again after */
    tired(sec = 20, slow = 1.0) { if (!dog.ride && dog.state !== 'rest') return; dog.tiredT = { t: 0, slow, sec }; },
    /** she is off its back */
    off() { dog.ridden = false; },
    get phase() { return dog.flop ? 'flop' : dog.tiredT ? 'slowing' : dog.ride ? 'run' : dog.ridden ? 'stay' : 'free'; },
  };
  function stepDogRide(dt) {
    if (dog.ride && dog.tiredT == null) dog.ease = Math.min(1, (dog.ease ?? 1) + dt / 0.8); // (a gentle start)
    const T = dog.tiredT; if (!T) return;
    T.t += dt; dog.ease = Math.max(0, 1 - T.t / T.slow);
    if (T.t >= T.slow) { dog.tiredT = null; dog.ride = null; dog.ease = null; dog.runK = null; dog.points = []; dog.state = 'flop'; dog.flop = { t: 0 }; dog.wait = T.sec; dog.hold = true; dog.onUp = () => { dog.decideAt = dog.t + 6; }; }
  }

  /* ── (owner 20/12) the cat and the dog squabble now and then (cartoon only): a short chase, a dust cloud (the page's brawl fx,
   *  the game's Cà khịa cloud) for brawlSec, then thrown apart. fight.phase: chase -> brawl -> apart -> (null) ── */
  let fight = null;
  function startFight({ brawlSec = 4, chaseSec = 2.5, stareSec = 2.5 } = {}) {
    if (fight || dog.ride || dog.ridden || dog.flop || cat.perch || cat.toBed || cat.state === 'jump') return null;
    if (Math.hypot(cat.pos.x - dog.pos.x, cat.pos.z - dog.pos.z) > 9) return null; // (too far apart to meet)
    let near = null; // (far apart: the cat first trots up to 2 m of the dog, then the stare-down)
    { const g = Math.hypot(cat.pos.x - dog.pos.x, cat.pos.z - dog.pos.z); if (g > 2.2) { const k = (g - 2) / g; const x = cat.pos.x + (dog.pos.x - cat.pos.x) * k; const z = cat.pos.z + (dog.pos.z - cat.pos.z) * k; if (!nav || !nav.blocked(x, z)) near = { x, z }; } }
    // the dog bolts a little way (a free point away from the cat), the cat after it
    const ax = dog.pos.x - cat.pos.x; const az = dog.pos.z - cat.pos.z; const d = Math.hypot(ax, az) || 1;
    let run = null;
    for (const k of [1.8, 1.2, 0.6]) for (const t of [0, 0.6, -0.6, 1.2, -1.2]) {
      const ang = Math.atan2(ax / d, az / d) + t; const x = dog.pos.x + Math.sin(ang) * k; const z = dog.pos.z + Math.cos(ang) * k;
      if (!run && (!nav || (!nav.blocked(x, z) && nav.clear(dog.pos.x, dog.pos.z, x, z)))) run = { x, z };
    }
    run ||= { x: dog.pos.x, z: dog.pos.z };
    // first a stare-down (both stop, face each other, the cat's back up, the dog barks: the page's camera cuts to it), then the chase
    for (const a of [cat, dog]) { a.hold = true; a.onArrive = null; a.lying = false; a.lick = 0; a.points = []; a.state = 'rest'; a.wait = 1e9; }
    cat.object3d.rotation.y = Math.atan2(dog.pos.x - cat.pos.x, dog.pos.z - cat.pos.z); dog.object3d.rotation.y = Math.atan2(cat.pos.x - dog.pos.x, cat.pos.z - dog.pos.z);
    fight = { phase: near ? 'approach' : 'stare', t: 0, stareSec, chaseSec, brawlSec, x: (cat.pos.x + dog.pos.x) / 2, z: (cat.pos.z + dog.pos.z) / 2, run };
    if (near) { cat.goTo(near.x, near.z); cat.state = 'run'; cat.runK = 2; cat.wait = 0; }
    return { x: run.x, z: run.z }; // (where they will meet: the dog stops there)
  }
  function stepFight(dt) {
    const f = fight; f.t += dt;
    if (f.phase === 'approach') {
      if (cat.state !== 'run' || !cat.points.length || f.t > 6) { f.phase = 'stare'; f.t = 0; cat.points = []; cat.state = 'rest'; cat.wait = 1e9; cat.runK = null; cat.object3d.rotation.y = Math.atan2(dog.pos.x - cat.pos.x, dog.pos.z - cat.pos.z); dog.object3d.rotation.y = Math.atan2(cat.pos.x - dog.pos.x, cat.pos.z - dog.pos.z); }
    } else if (f.phase === 'stare') {
      cat.body.scale.y = 1 + 0.25 * Math.min(1, f.t / 0.4); dog.head.rotation.x = -0.15; // (the cat's back up, the dog's head down, growling)
      if (f.t >= f.stareSec) { f.phase = 'chase'; f.t = 0; cat.body.scale.y = 1; dog.head.rotation.x = 0; dog.points = [f.run]; dog.state = 'run'; dog.runK = 1.3; cat.goTo(dog.pos.x, dog.pos.z); cat.state = 'run'; cat.runK = 3.2; }
    } else if (f.phase === 'chase') {
      if (cat.state === 'run' && cat.points.length) cat.points[cat.points.length - 1] = { x: dog.pos.x, z: dog.pos.z }; // (after it)
      const d = Math.hypot(cat.pos.x - dog.pos.x, cat.pos.z - dog.pos.z);
      if (d < 0.55 || f.t > f.chaseSec + 3) {
        f.phase = 'brawl'; f.t = 0; f.x = (cat.pos.x + dog.pos.x) / 2; f.z = (cat.pos.z + dog.pos.z) / 2;
        for (const a of [cat, dog]) { a.points = []; a.state = 'brawl'; a.wait = f.brawlSec; a.runK = null; }
      }
    } else if (f.phase === 'brawl' && f.t >= f.brawlSec) {
      f.phase = 'apart'; f.t = 0;
      // thrown out of the cloud to opposite sides, onto free ground
      const base = rand() * Math.PI * 2; let i = 0;
      for (const a of [cat, dog]) {
        let to = null;
        for (const k of [2.4, 1.8, 1.2, 0.6]) for (const t of [0, 0.5, -0.5, 1, -1]) {
          const ang = base + i * Math.PI + t; const x = f.x + Math.sin(ang) * k; const z = f.z + Math.cos(ang) * k;
          if (!to && (!nav || (!nav.blocked(x, z) && nav.clear(f.x, f.z, x, z)))) to = { x, z };
        }
        to ||= { x: f.x, z: f.z };
        a.object3d.position.set(f.x + Math.sin(base + i * Math.PI) * 0.15, a.object3d.position.y, f.z + Math.cos(base + i * Math.PI) * 0.15);
        a.object3d.rotation.y = Math.atan2(f.x - to.x, f.z - to.z); // (flies off backwards, facing the other one)
        a.state = 'fly'; a.hop = { from: { x: a.pos.x, z: a.pos.z }, to, t: 0, dur: 0.75, up: a === cat ? 0.9 : 0.7, spin: a === cat ? 1 : -1, f: () => { a.hold = false; a.rest(3 + rand() * 2, false); if (a === cat) a.lick = 2.5; } };
        i += 1;
      }
    } else if (f.phase === 'apart' && f.t >= 1.2) fight = null;
  }

  // events from her body: feed_hens (at a point, or the pen's near corner), call_dog, pet (the cat or the dog comes)
  function event(name, { point = null, nana = null } = {}) {
    if (name === 'feed_hens') { feedHens(point || { x: pen.x0 + 1, z: pen.z1 - 1 }); return true; }
    if (name === 'call_dog' || name === 'pet_dog') {
      const b = (nana && besideHer(nana, 0.8)) || porch;
      dog.goTo(b.x, b.z); dog.called = true; dog.hold = false; dog.wag = 8;
      dog.onArrive = () => { if (nana) dog.object3d.rotation.y = Math.atan2(nana.x - dog.pos.x, nana.z - dog.pos.z); dog.rest(25, false); dog.wag = 10; };
      return true;
    }
    if (name === 'pet' || name === 'pet_cat') {
      const b = (nana && besideHer(nana, 0.45)) || porch;
      cat.goTo(b.x, b.z); cat.hold = false;
      cat.onArrive = () => { if (nana) cat.object3d.rotation.y = Math.atan2(nana.x - cat.pos.x, nana.z - cat.pos.z); cat.rest(15, true); cat.hold = true; };
      return true;
    }
    return false;
  }

  // (for the sheets) jump an animal to where it is going: the end of its walk, at once
  function arrive(a) { const q = a.points.at(-1); if (q) { a.object3d.position.set(q.x, a.heightAt(q.x, q.z), q.z); a.points = [q]; } }
  // (for the sheets) the dog to its place on the porch, lying
  function dogHome() { dog.goTo(porch.x, porch.z); dog.onArrive = () => { dog.object3d.rotation.y = porch.facing ?? 0.35; dog.rest(60, true); dog.hold = true; dog.decideAt = performanceNow(dog) + 60; }; arrive(dog); } // (it stays the minute: no new idea before)

  return { group, list, hens: hensList, cat, dog, feedHens, event, update, arrive, dogHome, bed, dogRide, startFight, get fight() { return fight; } };
}
