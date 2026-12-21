// The pug and the exotic shorthair on the stage's dog and cat (../animals.js moves them, this draws them): what each one
// does now (its state, the ride, the squabble, who is near, the hour) -> a pose, a face, a place to look at; and, when
// nobody needs them, a rare little comedy (bits.js). The animals' own boxes are only hidden: every rule, test and scene
// that reads them (place, state, mount, grips) goes on as it was.
//   const pets = createPets(zoo, { her: () => ({ x, y, z, act }) | null, hour: () => h, lift: (x, z) => m (what lies on the
//                                  ground there and is walked on: a path's slabs), said: (kind, what, at) => {} })
//   pets.update(dt, camera)   pets.cat / pets.dog: Pet (./pet.js)   pets.play('dog', 'sneeze')   pets.perk(sec)
import * as THREE from 'three';
import { Pet } from './pet.js';
import { CHANNELS } from './poses.js';
import { BITS, bitLength } from './bits.js';

const C = Object.fromEntries(CHANNELS.map((c, i) => [c, i]));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); const hyp = (a, b) => Math.sqrt(a * a + b * b); const clamp = (x, a, b) => Math.min(b, Math.max(a, x)); const ease = (u) => u * u * (3 - 2 * u);
export const HUMOUR = { gap: [16, 40], after: 2.2, startleM: 2.6 }; // (s of quiet between two bits; the cat jumps at a sneeze this near)
export const APART = 0.72; // (m between the two, middle to middle)
export const FAR = { m: 15, every: 3, hidden: 4 }; // (farther than m: every 3rd frame; out of the picture: every 4th)

/** One pet on its animal. */
class Actor {
  constructor(a, opts) {
    this.a = a; this.kind = a.kind; this.opts = opts; this.pet = new Pet(a.kind, { rand: opts.rand || Math.random }); this.rand = opts.rand || Math.random;
    a.rig.visible = false; a.tagTop = this.pet.lookData.tag; a.object3d.add(this.pet.group); this.K = a.object3d.scale.x || 1; this.pet.group.scale.setScalar(1 / this.K);
    this.dx = 0; this.dz = 0; this.apartX = 0; this.apartZ = 0; this.lx = a.pos.x; this.ly = a.pos.y; this.lz = a.pos.z; this.h = a.object3d.rotation.y; this.hv = 0; this.spin = 0;
    this.state = ''; this.stateT = 0; this.quiet = HUMOUR.gap[0] * (0.5 + this.rand()); this.bit = null; this.lookAt = { x: 0, y: 0, z: 0, fast: false }; this.lookOn = false; this.lookT = 0; this.lookKind = 'her';
    this.perkT = 0; this.shock = 0; this.dazed = 0; this.acc = 0; this.skip = Math.floor(this.rand() * 3); this.f = { x: 0, y: 0, z: 0, heading: 0, air: false, ride: false, ground: null }; this.hop0 = 0;
    this.up = 0; this.upV = 0; this.toy = { on: 0, z: 0, v: 0 };
    this.f.ground = (x, z) => { const y = this.a.perch ? this.f.y : this.a.heightAt(x, z) + (opts.lift ? opts.lift(x, z) : 0); return Math.abs(y - this.f.y) < 0.32 ? y : this.f.y; }; // (on a roof, on the bed: where it stands)
    if (a.kind === 'dog' && a.mount) { // her seat on the pug's back, her hands at the roots of its ears (the reins it has)
      const s = this.pet.lookData; a.mount.position.set(0, -(0.24), 0); a.mount.rotation.set(0, 0, 0); this.pet.seat.add(a.mount);
      a.grips.forEach((g, i) => { g.at.position.set(s.grips[i][0], s.grips[i][1] - this.pet.rest.head[1], s.grips[i][2] - this.pet.rest.head[2]); this.pet.bones.head.add(g.at); });
    }
  }

  step(dt, all) {
    const a = this.a; const o = a.object3d; const p = o.position; const f = this.f; const pet = this.pet;
    // where it is drawn: its animal's place; a sudden shift (pushed off her body, set beside a thing) is walked off, never a jump
    const mx = p.x - this.lx; const mz = p.z - this.lz; const far = hyp(mx, mz); const air = a.state === 'jump' || a.state === 'fly';
    if (far > 1.6 || Math.abs(p.y - this.ly) > 0.5 && !air || !this.began) { this.dx = this.dz = 0; this.h = o.rotation.y; this.began = true; pet.first = true; } else if (far > Math.max(0.09, dt * 3.6) && !air) { this.dx -= mx; this.dz -= mz; }
    this.lx = p.x; this.ly = p.y; this.lz = p.z; const kd = Math.exp(-dt * 5); this.dx = this.apartX + (this.dx - this.apartX) * kd; this.dz = this.apartZ + (this.dz - this.apartZ) * kd;
    const w = a.ride ? 16 : air ? 14 : 8.5; const d = wrap(this.h - o.rotation.y); const e = Math.exp(-w * dt); const tmp = (this.hv + w * d) * dt; this.hv = clamp((this.hv - w * tmp) * e, -9, 9); this.h = o.rotation.y + (d + tmp) * e;
    this.stateT = a.state === this.state ? this.stateT + dt : 0; const was = this.state; this.state = a.state;
    f.air = air; f.ride = !!a.ride; f.x = p.x + this.dx; f.y = p.y; f.z = p.z + this.dz; pet.tumble = 0; pet.rate = 1; pet.breath = 1; pet.blinkOff = false; pet.wag = this.kind === 'dog' ? a.wag : 0; pet.add.fill(0); pet.twL = pet.twR = 0;
    if (was === 'jump' && !air) pet.bump(-2.4); if (was === 'fly' && !air) { pet.bump(-3.2); this.dazed = 1.7; }
    if (air && was !== a.state) pet.bump(1.2);
    this.dazed = Math.max(0, this.dazed - dt); this.perkT = Math.max(0, this.perkT - dt);
    this.choose(dt, all);
    f.heading = this.h + this.spin;
    // (a hop of a bit)
    if (this.up > 0 || this.upV > 0) { this.upV -= 9 * dt; this.up += this.upV * dt; if (this.up <= 0) { this.up = 0; this.upV = 0; pet.bump(-1.8); } } pet.up = this.up;
    pet.look = this.lookOn ? this.lookAt : null;
    pet.update(dt, f);
    // the group under its animal: the animal's own turn and size taken back
    const g = pet.group; const ry = o.rotation.y; const s = Math.sin(ry); const c = Math.cos(ry); g.position.set((this.dx * c - this.dz * s) / this.K, 0, (this.dx * s + this.dz * c) / this.K); g.rotation.y = f.heading - ry;
    if (this.kind === 'cat') { const t = pet.bones.toy; const T = this.toy; T.on += ((this.toyWant || 0) - T.on) * (1 - Math.exp(-dt * 12)); T.z += T.v * dt; T.v *= Math.exp(-dt * 1.6); t.scale.setScalar(Math.max(0.0001, T.on)); t.position.y = pet.rest.toy[1] + pet.gy; t.position.z = pet.rest.toy[2] + T.z; t.rotation.x = T.z / 0.045; if (T.on < 0.01 && !this.toyWant) { T.z = 0; T.v = 0; } }
  }

  /** What it does now. */
  choose(dt, all) {
    const a = this.a; const pet = this.pet; const dog = this.kind === 'dog'; const her = all.her; const other = dog ? all.cat : all.dog; const st = a.state; const t = this.stateT; const fight = all.zoo.fight;
    let pose = 'stand'; let face = 'neutral'; let free = false; // (free: nobody needs it: a bit may come)
    const nearHer = her ? hyp(a.pos.x - her.x, a.pos.z - her.z) : 99;
    this.lookPick(dt, all, nearHer);
    if (st === 'jump') { const u = a.hop ? a.hop.t / a.hop.dur : 1; pose = u < 0.5 ? 'leap' : 'fall'; face = a.dancing || dog ? 'happy' : 'neutral'; this.lookOn = false; } else if (st === 'fly') { const u = a.hop ? a.hop.t / a.hop.dur : 1; pose = 'splay'; face = 'astonished'; pet.tumble = a.hop ? -a.hop.spin * 2 * Math.PI * ease(clamp(u * 1.08, 0, 1)) : 0; this.lookOn = false; } else if (st === 'brawl') { pose = 'splay'; face = 'cross'; } else if (a.flop) { // worn out after the ride: flat, the tongue on the grass, heaving
      const up = a.wait < 0.6; pose = up ? 'sit' : 'flop'; face = 'pant'; pet.breath = up ? 1.5 : 4.2; const pant = Math.sin(a.t * 13); pet.add[C.sq] += up ? 0 : pant * 0.035; pet.add[C.jaw] += pant * 0.08; pet.add[C.hpy] += pant * 0.004; this.lookOn = !up && t > 6 && her && nearHer < 3; if (this.lookOn) this.aim(her.x, 1.3, her.z);
    } else if (a.ride || a.tiredT) { const k = a.tiredT; face = k ? 'pant' : a.ride.laps > 0 ? 'pant' : 'happy'; this.lookOn = false; pet.add[C.ez] += 0.25; } else if (a.ridden) { face = 'happy'; pose = 'stand'; pet.wag = 1; if (her) { this.lookOn = true; this.aim(her.x, her.y + 1.1, her.z); } } else if (fight && fight.phase !== 'apart') {
      this.lookOn = true; this.aim(other.a.pos.x, other.a.pos.y + 0.4, other.a.pos.z); if (fight.phase === 'stare') { pose = dog ? 'growl' : 'arch'; face = 'cross'; pet.add[C.sq] += dog ? 0.012 * Math.sin(a.t * 40) : 0; if (!dog) pet.add[C.ty] += 0.12 * Math.sin(a.t * 30); } else { face = dog ? 'astonished' : 'cross'; this.lookOn = !dog; }
    } else if (st === 'walk' || st === 'run') {
      const go = pet.speed > 1.1; face = dog ? (go ? 'happy' : 'neutral') : go ? 'puzzled' : 'neutral'; if (a.chase) { this.lookOn = true; this.aim(a.chase.x, a.chase.y, a.chase.z); face = dog ? 'happy' : 'astonished'; }
    } else if (st === 'rest') {
      const petted = her && /^life_(hug_pet)$/.test(her.act || '') && nearHer < 1.5 && !(other && other.nearHer < nearHer && other.a.state === 'rest');
      if (this.dazed > 0) { pose = 'sit'; face = 'dizzy'; pet.add[C.hz] += 0.2 * Math.sin(a.t * 7); pet.add[C.px] += 0.7 * Math.sin(a.t * 9); this.lookOn = false; } else if (petted) { // leans into her hand, the eyes shut, the chin up
        const sd = Math.sin(Math.atan2(her.x - a.pos.x, her.z - a.pos.z) - this.h); pose = 'petted'; face = 'squint'; pet.add[C.roll] -= 0.16 * sd; pet.add[C.hz] -= 0.42 * sd; pet.add[C.hz] += 0.05 * Math.sin(a.t * 2.4) - 0.1; pet.add[C.hx] += 0.05 * Math.sin(a.t * 4.8); pet.breath = 1.6; this.lookOn = false; if (dog) pet.wag = 1;
      } else if (her && her.act === 'life_pour_honey' && nearHer < 1.7) { pose = 'eat'; face = 'neutral'; pet.add[C.jaw] += 0.22 * Math.max(0, Math.sin(a.t * 12)); pet.add[C.hpy] -= 0.012 * Math.max(0, Math.sin(a.t * 6)); this.lookOn = false; if (dog) pet.wag = 1; } else if (a.dancing) { pose = t % 0.9 < 0.45 ? 'crouch' : 'bow'; face = 'happy'; pet.add[C.hz] += 0.25 * Math.sin(a.t * 6); if (dog) pet.wag = 1; } else if (a.pos.y > 1.2 && !a.perch) { // up on a roof: low, the eyes round, looking down
        pose = 'crouch'; face = 'astonished'; pet.add[C.nx] += 0.25; pet.add[C.hx] += 0.15; this.lookOn = false; if (this.perkT > 0) { pet.add[C.nx] -= 0.5; pet.add[C.jaw] += 0.35; }
      } else if (a.concert) { // (she sings, app/src/song: the pug nods with all its heart, off the beat; the cat judges, and in the chorus its head goes along after all)
        const m = a.concert; const b = m.beat * 2 * Math.PI; pose = 'sit'; if (m.cue) { if (typeof m.cue === 'string') this.play(m.cue, true); else this.act(m.cue); if (this.bit) this.bit.cue = true; m.cue = null; } // (a moment of the song's script, app/src/song/audience.js cue(): given back when its time is over) this.lookOn = true; if (her) this.aim(her.x, her.y + 1.15, her.z);
        if (dog) { const o = Math.sin(b * 0.5 + 1.1 + 0.9 * Math.sin(b * 0.083)); face = m.clap ? 'pant' : 'happy'; pet.wag = 1; pet.add[C.hx] += (0.1 + 0.14 * m.lively) * o; pet.add[C.hz] += 0.16 * Math.sin(b * 0.25 + 0.4); pet.add[C.sq] += 0.025 * m.lively * Math.max(0, o); }
        else { const on = m.lively > 0.62; face = on ? 'neutral' : 'judge'; pet.add[C.hx] += on ? 0.07 * Math.max(0, Math.cos(b)) : -0.05; pet.add[C.tx] += 0.18 * Math.sin(b * 0.25); this.lookOn = on || Math.sin(b * 0.031) > -0.5; }
        free = !m.clap && m.lively < 0.6 && t > 6;
      } else if (a.lying) {
        const night = all.night; const wake = this.perkT > 0; const deep = a.perch || t > (dog ? 16 : 12) || (night && t > 3); // (it lies, watches a while, then it sleeps)
        if (wake) { pose = 'lie'; face = dog ? 'happy' : 'judge'; pet.add[C.hx] -= 0.2; pet.add[C.hy] += 0.35 * Math.sin(a.t * 1.3); if (!dog) pet.wag = 1; } else if (deep) { pose = 'sleep'; face = 'closed'; pet.blinkOff = true; this.lookOn = false; pet.breath = dog ? 3 : 2; if (dog) { const s = Math.sin(a.t * 1.9 * 2); pet.add[C.tg] += 0.35 * Math.max(0, s); pet.add[C.jaw] += 0.12 * Math.max(0, s); pet.add[C.ck] += 0.7 * Math.max(0, -s); if ((a.t % 9) < 0.5) pet.add[C.HLz] += 0.02 * Math.sin(a.t * 40); } } else { pose = dog && t > 5 ? 'flop' : 'lie'; face = t > 7 ? 'sleepy' : dog ? 'neutral' : 'judge'; free = t > 3; }
      } else {
        const sits = t > 0.9; pose = sits ? 'sit' : 'stand'; face = dog ? (pet.wag > 0 ? 'happy' : 'neutral') : 'neutral'; free = t > 1.6 && !a.called;
        if (a.lick > 0 && !this.bit) { pose = 'lick'; face = 'closed'; free = false; this.lookOn = false; pet.add[C.hx] += 0.11 * Math.sin(a.t * 14); pet.add[C.FLy] += 0.016 * Math.sin(a.t * 14); pet.add[C.tg] += 0.45 + 0.4 * Math.sin(a.t * 14); pet.add[C.jaw] += 0.1; }
        if (this.perkT > 0) { pet.add[C.hx] -= 0.22; pet.add[C.hy] += 0.3 * Math.sin(a.t * 1.6); pet.wag = 1; }
      }
    }
    this.nearHer = nearHer; this.idle = free; if (this.bit && this.bit.cue && !a.concert) this.endBit();
    if (this.bit && !(free || this.bit.forced) ) this.endBit();
    if (this.bit) { const r = this.playBit(dt, all, pose); pose = r.pose; face = r.face; } else {
      this.toyWant = 0; if (this.spin) this.unwind(dt);
      if (free && !this.opts.noBits && a.decideAt < a.t + 1e4 && a.wait > 3 && this.dazed <= 0) { this.quiet -= dt; if (this.quiet <= 0) this.pick(pose); }
      if (st === 'rest' && this.rand() < dt * 0.25) { if (this.rand() < 0.5) pet.earTwL.v += 9; else pet.earTwR.v += 9; } // (an ear flicks)
    }
    pet.pose = pose; pet.face = face;
  }

  aim(x, y, z, fast = false) { const L = this.lookAt; L.x = x; L.y = y; L.z = z; L.fast = fast; }
  /** Now her, now the other one, now something out there, now nothing: a new thing every few seconds. */
  lookPick(dt, all, nearHer) {
    const a = this.a; if ((this.lookT -= dt) <= 0) {
      const r = this.rand(); const other = this.kind === 'dog' ? all.cat : all.dog; const dO = other ? hyp(other.a.pos.x - a.pos.x, other.a.pos.z - a.pos.z) : 99;
      this.lookKind = nearHer < 4 && r < 0.5 ? 'her' : dO < 4 && r < 0.68 ? 'other' : r < 0.88 ? 'out' : 'none'; this.lookT = 1.4 + this.rand() * 3.6; const y = (this.rand() - 0.5) * 1.9; const h = this.h + y; this.ox = a.pos.x + Math.sin(h) * 3; this.oz = a.pos.z + Math.cos(h) * 3; this.oy = a.pos.y + 0.2 + this.rand() * 0.6;
    }
    this.lookOn = this.lookKind !== 'none'; if (!this.lookOn) return; this.lookFor(this.lookKind, all);
  }
  lookFor(k, all) {
    const a = this.a; const other = this.kind === 'dog' ? all.cat : all.dog; this.lookOn = true;
    if (k === 'her' && all.her) this.aim(all.her.x, all.her.y + 1.15, all.her.z); else if (k === 'other' && other) this.aim(other.a.pos.x, other.a.pos.y + 0.42, other.a.pos.z); else if (k === 'toy') { const z = 0.3 + this.toy.z; this.aim(a.pos.x + Math.sin(this.h) * z, a.pos.y + 0.02, a.pos.z + Math.cos(this.h) * z, true); } else if (k === 'away' || k === 'nothing') { const h = this.h + this.awayY; this.aim(a.pos.x + Math.sin(h) * 3, a.pos.y + (k === 'nothing' ? 1.3 : 0.75), a.pos.z + Math.cos(h) * 3, k === 'nothing'); } else if (k === 'lens' && this.cam) this.aim(this.cam.x, this.cam.y, this.cam.z, true); else if (k === 'out') this.aim(this.ox, this.oy, this.oz); else this.lookOn = false;
  }

  /* ── the bits ── */
  pick(pose) {
    const on = pose === 'sit' || pose === 'stand' ? 'sit' : 'lie'; const L = Object.entries(BITS[this.kind]).filter(([n, b]) => b.w > 0 && (b.on === 'any' || b.on === on) && n !== this.lastBit && bitLength(b) < this.a.wait);
    this.quiet = HUMOUR.gap[0] + this.rand() * (HUMOUR.gap[1] - HUMOUR.gap[0]); if (!L.length) return;
    let r = this.rand() * L.reduce((s, [, b]) => s + b.w, 0); for (const [n, b] of L) { r -= b.w; if (r <= 0) { this.play(n); return; } }
  }
  play(name, forced = false) { const b = BITS[this.kind][name]; if (!b) return false; this.bit = { name, b, i: -1, t: 0, forced }; this.lastBit = name; this.awayY = this.camSide() * (0.55 + this.rand() * 0.35); this.spin0 = this.spin; this.toy.z = 0; this.toy.v = 0; return true; }
  /** One moment made by hand: a step as in bits.js. */
  act(step) { this.bit = { name: 'cue', b: { steps: [step] }, i: -1, t: 0, forced: true }; this.awayY = this.camSide() * 0.7; this.spin0 = this.spin; }
  /** Which way it turns its face when it looks away: the camera's side (else the joke is seen from behind). */
  camSide() { const c = this.cam; if (!c) return this.rand() < 0.5 ? -1 : 1; const b = wrap(Math.atan2(c.x - this.a.pos.x, c.z - this.a.pos.z) - this.h); return b >= 0 ? 1 : -1; }
  endBit() { this.bit = null; this.toyWant = 0; }
  unwind(dt) { const to = Math.round(this.spin / (2 * Math.PI)) * 2 * Math.PI; this.spin += (to - this.spin) * (1 - Math.exp(-dt * 6)); if (Math.abs(to - this.spin) < 0.004) this.spin = 0; }
  playBit(dt, all, restPose) {
    const B = this.bit; const pet = this.pet; B.t += dt; let s = B.b.steps[B.i];
    if (!s || B.t >= s.t) {
      if (s) B.t -= s.t; else B.t = 0; B.i += 1; if (s && s.turn) this.spin0 += s.turn; s = B.b.steps[B.i];
      if (!s) { this.endBit(); return { pose: restPose, face: pet.face }; }
      if (s.up) { this.upV = Math.sqrt(2 * 9 * s.up); this.up = 0.001; } if (s.bump) pet.bump(s.bump); if (s.roll) this.toy.v += s.roll;
      if (s.say) { all.said?.(this.kind, s.say, this.a.pos); if (s.say === 'sneeze' && all.cat && this.kind === 'dog') all.cat.hear(this.a.pos); }
    }
    if (s.turn) { const u = clamp(B.t / s.t, 0, 1); this.spin = this.spin0 + s.turn * (s.te === 'in' ? u * u : s.te === 'out' ? u * (2 - u) : ease(u)); } else if (this.spin && Math.abs(this.spin0) > 1) this.spin = this.spin0;
    pet.rate = s.rate || 1; if (s.c) for (const k in s.c) pet.add[C[k]] += s.c[k];
    if (s.osc) for (let i = 0; i < s.osc.length; i += 1) { const w = s.osc[i]; pet.add[C[w[0]]] += w[1] * Math.sin(B.t * w[2] * 2 * Math.PI) * Math.min(1, B.t * 6); }
    if (s.still) { pet.blinkOff = true; pet.breath = 0.1; }
    this.toyWant = s.toy || 0; if (s.look !== undefined) { if (Array.isArray(s.look) || s.look === null) this.lookOn = false; else this.lookFor(s.look, all); }
    return { pose: s.pose || restPose, face: s.face || 'neutral' };
  }
  /** A loud thing near: the cat jumps (only when it is at rest and nobody needs it). */
  hear(at) { if (this.idle && this.a.state === 'rest' && !this.a.perch && hyp(at.x - this.a.pos.x, at.z - this.a.pos.z) < HUMOUR.startleM) this.play('startle'); }
}

export function createPets(zoo, { her = () => null, hour = () => 12, said = null, lift = null, rand = Math.random, noBits = false } = {}) {
  const opts = { rand, noBits, lift }; const dog = zoo.dog ? new Actor(zoo.dog, opts) : null; const cat = zoo.cat ? new Actor(zoo.cat, opts) : null; const list = [dog, cat].filter(Boolean);
  const all = { zoo, dog, cat, her: null, night: false, said }; const _v = new THREE.Vector3(); const _m = new THREE.Matrix4(); const fr = new THREE.Frustum(); const sp = new THREE.Sphere(); let n = 0;
  /** Two big heads never in one place (the stage's rules know nothing of it: small circles, no rule between the two): drawn a little
   *  apart, each half the way; not in a squabble, on the bed, in a jump. */
  function keepApart() {
    const a = dog.a; const b = cat.a; let x = 0; let z = 0; const free = !zoo.fight && !b.perch && b.state !== 'jump' && a.state !== 'jump' && b.state !== 'fly' && a.state !== 'fly' && a.object3d.visible && b.object3d.visible;
    if (free) { const dx = b.pos.x - a.pos.x; const dz = b.pos.z - a.pos.z; const d = hyp(dx, dz); if (d < APART && Math.abs(a.pos.y - b.pos.y) < 0.4) { const k = (APART - d) / Math.max(d, 0.001); x = d > 0.001 ? dx * k : APART; z = dz * k; } }
    const h = a.ride || a.ridden || a.flop ? 0 : 0.5; dog.apartX = -x * h; dog.apartZ = -z * h; cat.apartX = x * (1 - h); cat.apartZ = z * (1 - h);
  }
  return {
    dog: dog && dog.pet, cat: cat && cat.pet, actors: { dog, cat }, list,
    update(dt, camera = null) {
      n += 1; all.her = her(); const h = hour(); all.night = h >= 21 || h < 5.5;
      if (camera && camera.projectionMatrix) fr.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (dog && cat) keepApart();
      for (let i = 0; i < list.length; i += 1) {
        const A = list[i]; A.acc += dt; A.cam = camera ? camera.position : null; let every = 1;
        if (camera && !A.a.ride && !A.a.ridden) { sp.center.copy(A.a.pos); sp.center.y += 0.35; sp.radius = 1.1; every = !fr.intersectsSphere(sp) ? FAR.hidden : _v.copy(camera.position).distanceTo(A.a.pos) > FAR.m ? FAR.every : 1; }
        if (every > 1 && (n + i) % every) continue;
        let left = Math.min(A.acc, 0.2); A.acc = 0; while (left > 1e-5) { const s = left > 0.055 ? Math.min(left, 0.05) : left; A.step(s, all); left -= s; }
      }
    },
    play(kind, name) { const A = all[kind]; return !!A && A.play(name, true); },
    /** (pet_say: the cat answers a viewer) its head up, a look round, the tail flicking */
    perk(sec = 4, kind = 'cat') { if (all[kind]) all[kind].perkT = Math.max(all[kind].perkT, sec); },
  };
}
