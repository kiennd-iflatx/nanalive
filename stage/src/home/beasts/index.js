// The legendary beasts as babies that stand on two feet. NOTHING here is on the live page: no file of the app or of the
// stage's own index imports it (test/beasts.test.js); who wants one asks: const { createBeast } = await import('…/beasts/index.js').
//   const b = createBeast('hoa-long', { rand, ground: (x, z) => y, said: (name, b) => {} });  parent.add(b.object3d)  (parent: not turned)
//   b.object3d.position / .rotation.y: where he is; move it and he walks there by himself (the feet follow the way he goes)
//   b.dir = { pose, face, look: { x, y, z } | null, rate, add: { channel: value }, still, breath, wag, spin, up }   (as the pets' of the Shorts rig take it)
//   b.play('sneeze', { hold: true })  b.sneeze()  b.stop()   a scene over dir (plays.js); hold: stays in its last moment
//   b.carry(object)   something in his arms (pose 'carry')   b.update(dt)   every frame   b.settle(): the place he was thrown to becomes his place   b.dispose()
import * as THREE from 'three';
import { Beast } from './beast.js';
import { C } from './poses.js';
import { PLAYS, playLength } from './plays.js';
import { createFire } from './fire.js';
import { HOA_LONG } from './hoa-long.js';
import { THAO_THIET } from './thao-thiet.js';
import { NIEN_THU } from './nien-thu.js';
import { KY_LAN } from './ky-lan.js';
import { CERBERUS } from './cerberus.js';
import { KRAKEN } from './kraken.js';

export { PLAYS, playLength }; export { POSES, FACES, FACE_NAMES, CHANNELS } from './poses.js';
/** Every beast by its id: one file of data each. */
export const BEASTS = { 'hoa-long': HOA_LONG, 'thao-thiet': THAO_THIET, 'nien-thu': NIEN_THU, 'ky-lan': KY_LAN, cerberus: CERBERUS, kraken: KRAKEN };
const NONE = []; const ease = (u) => u * (1.4 - 0.4 * u);
for (const list of Object.values(PLAYS)) for (const s of list) { s.sway = (s.osc || NONE).map(([k, a, hz]) => { if (!(k in C)) throw new Error(`no channel ${k}`); return [C[k], a, hz * Math.PI * 2, 0]; }); for (const k in s.c) if (!(k in C)) throw new Error(`no channel ${k}`); }

export function createBeast(id, opts = {}) {
  const look = BEASTS[id]; if (!look) throw new Error(`no beast "${id}" (there is: ${Object.keys(BEASTS).join(', ')})`);
  const object3d = new THREE.Group(); object3d.name = `beast:${id}`; const rig = new Beast(look, opts); object3d.add(rig.group); const fire = createFire(object3d, look.breath ? { ...opts, breath: look.breath } : opts);
  // look.scale (k): the beast drawn smaller than its data. The rig lives in a world k times smaller (every place / k), its group is drawn × k
  const k = look.scale || 1; rig.group.scale.setScalar(k); const ground0 = opts.ground || (() => object3d.position.y); const small = { x: 0, y: 0, z: 0, fast: false };
  const f = { x: 0, y: 0, z: 0, heading: 0, air: false, ground: k === 1 ? ground0 : (x, z) => ground0(x * k, z * k) / k }; const seen = { x: 0, y: 0, z: 0, fast: true }; const _v = new THREE.Vector3(); const _w = new THREE.Vector3();
  const shrink = (p) => (k === 1 || !p ? p : Object.assign(small, { x: p.x / k, y: p.y / k, z: p.z / k, fast: !!p.fast }));
  let play = null; let back = 0; let dead = false; let held = null;
  const toWorld = (x, y, z, out) => { const h = object3d.rotation.y; const s = Math.sin(h); const c = Math.cos(h); out.x = object3d.position.x + x * c + z * s; out.y = object3d.position.y + y; out.z = object3d.position.z - x * s + z * c; return out; };
  const begin = (i) => { // the i-th moment of the scene
    play.i = i; play.at = 0; play.back0 = back; const s = play.list[i]; if (s.bump) rig.bump(s.bump);
    if (s.fire) { const h = rig.rest.head; const M = look.mouthAt; _v.set(M[0] - h[0], M[1] - h[1], M[2] - h[2]).applyQuaternion(rig.qH).add(rig.pH).multiply(rig.mesh.scale).multiplyScalar(k); b.fireAt = { x: _v.x, y: _v.y, z: _v.z - back }; fire.puff(b.fireAt, _w.set(0, 0.05, 1), (opts.fire || 1) * k); } // (it stays where he sneezed, he flies back from it)
    if (s.say) opts.said?.(s.say, b);
  };
  const b = {
    id, object3d, rig, look, fire, dir: { pose: 'stand', face: 'neutral' }, fireAt: null,
    get playing() { return play ? play.name : null; }, get back() { return back; },
    play(name, { hold = false } = {}) { const list = PLAYS[name]; if (!list) throw new Error(`no scene "${name}"`); play = { name, list, i: 0, at: 0, back0: back, hold, done: false }; begin(0); return playLength(list); },
    sneeze(o) { return b.play('sneeze', o); }, stop() { play = null; },
    /** A thing for his arms (an Object3D, its origin in its middle; null: he lets go): it stays between his hands. Pose: 'carry'. */
    carry(o) { if (held) held.removeFromParent(); held = o; if (o) rig.group.add(o); },
    settle() { toWorld(0, 0, -back, _v); object3d.position.x = _v.x; object3d.position.z = _v.z; if (b.fireAt) b.fireAt.z += back; back = 0; rig.group.position.z = 0; },
    update(dt) {
      if (dead || dt <= 0) return; const D = b.dir; let s = null; let up = D.up || 0;
      if (play) { // which moment it is
        play.at += dt; while (play && play.at >= play.list[play.i].t) { const over = play.at - play.list[play.i].t; const p = play.list[play.i]; if (p.back != null) back = p.back; if (play.i + 1 < play.list.length) { begin(play.i + 1); play.at = over; } else if (play.hold) { play.done = true; break; } else { opts.said?.('end', b); play = null; } }
        if (play) { s = play.list[play.i]; const u = Math.min(1, play.at / s.t); if (s.up) up += 4 * s.up * u * (1 - u); if (s.back != null) back = play.back0 + (s.back - play.back0) * ease(u); }
      }
      if (!play && back) { back = Math.abs(back) < 0.002 ? 0 : back - Math.sign(back) * Math.min(Math.abs(back), 0.16 * dt); } // (after a scene: he comes back to his place in small steps)
      rig.add.fill(0); if (D.add) for (const k in D.add) rig.add[C[k]] += D.add[k]; if (s && s.c) for (const k in s.c) rig.add[C[k]] += s.c[k];
      rig.pose = s?.pose || D.pose || 'stand'; rig.face = s?.face || D.face || 'neutral'; rig.rate = (s ? s.rate : D.rate) || 1; rig.osc = s ? s.sway : NONE; rig.blinkOff = s ? !!s.still : !!D.still; rig.breath = D.breath ?? 1; rig.wag = D.wag || 0; rig.up = up / k; f.air = up > 0.004;
      rig.look = shrink(s ? (s.look === 'fire' && b.fireAt ? toWorld(b.fireAt.x, 0.1, b.fireAt.z + 0.3, seen) : null) : D.look || null);
      const at = toWorld(0, 0, -back, _v); f.x = at.x / k; f.y = object3d.position.y / k; f.z = at.z / k; f.heading = object3d.rotation.y + (D.spin || 0); rig.group.position.z = -back; rig.group.rotation.y = D.spin || 0; rig.update(dt, f); if (held) { rig.carryAt(held.position); held.position.z += 0.02; }
      fire.update(dt);
    },
    dispose() { dead = true; play = null; fire.dispose(); rig.dispose(); object3d.removeFromParent(); },
  };
  return b;
}
