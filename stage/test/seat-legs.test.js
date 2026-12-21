// (owner 21/12, a leg through the window seat's cushion: "bữa giờ sửa nhiều đồ rồi mà ko hết") every indoor and porch seat × every seated loop: her shins, feet,
// forearms and hands are measured against the boxes of every piece near her. A seat put too deep under her, a new seated motion or a changed piece shows here, not on the live.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';

const LOOPS = ['sit_chair', 'sit_edge', 'sit_read', 'sit_tea', 'knit']; const OWN = { desk: ['sit_write'], sewing: ['sew'], porch_rocker: ['sit_rock'] };
const LIMIT = 0.025; // (m: how deep a limb's middle line may be in a thing: a touch is all right, half a leg is not)

/** How deep a point is in a box [w, h, d, colour, x, y, z, rot] of an item, m (< 0: outside). */
const depth = (p, box, inv) => { const q = p.clone().applyMatrix4(inv); return Math.min(box[0] / 2 - Math.abs(q.x), box[1] / 2 - Math.abs(q.y), box[2] / 2 - Math.abs(q.z)); };

export async function measure() {
  const s = await createStage(null, { library: false }); const n = s.nana; const B = n.model.bones; const out = [];
  const boxes = Object.values(s.home.items).flatMap((it) => { const M = new THREE.Matrix4().compose(new THREE.Vector3(it.at[0], it.y || 0, it.at[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, it.rot || 0, 0)), new THREE.Vector3(1, 1, 1)); return (it.def.boxes || []).map((b) => ({ it, b, inv: M.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(b[4], b[5], b[6]), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(b[7] || [0, 0, 0]))), new THREE.Vector3(1, 1, 1))).invert() })); });
  const at = (k) => B[k].getWorldPosition(new THREE.Vector3());
  for (const [name, sp] of Object.entries(s.spots)) {
    if (!sp.seat || !sp.item || !/^(table|diningTableS|armchair|window|sewing|desk|bedSideSpot|porch_rocker)$/.test(name)) continue; const near = boxes.filter((q) => Math.hypot(q.it.at[0] - sp.x, q.it.at[1] - sp.z) < 2.2);
    for (const clip of [...LOOPS, ...(OWN[name] || [])]) {
      n.stopWalk(); n.position.set(sp.x, sp.y || 0, sp.z); n.heading = sp.facing || 0; n.hipShift.set(0, 0, 0); n.atSpot = name; n.play(clip, { fade: 0, raw: true }); let worst = { d: 0 };
      for (let i = 0; i < 100; i += 1) {
        n.position.y = sp.y || 0; n.update(1 / 25); if (i < 12 || i % 4) continue; n.object3d.updateMatrixWorld(true);
        const L = []; for (const side of ['Left', 'Right']) { const knee = at(`${side}Leg`); const foot = at(`${side}Foot`); const el = at(`${side}ForeArm`); const hand = at(`${side}Hand`); for (const u of [0.25, 0.5, 0.75, 1]) L.push([`${side} shin`, knee.clone().lerp(foot, u)]); for (const u of [0, 0.5]) L.push([`${side} arm`, el.clone().lerp(hand, u)]); }
        for (const [part, p] of L) for (const q of near) { const d = depth(p, q.b, q.inv); if (d > worst.d) worst = { d, part, item: q.it.id, box: q.b.slice(0, 4).join('×') }; }
      }
      out.push({ name, clip, ...worst });
    }
  }
  return out;
}

test('no leg and no arm in the furniture, on any seat, in any seated loop', async () => {
  const bad = (await measure()).filter((x) => x.d > LIMIT).map((x) => `${x.name} ${x.clip}: ${x.part} ${(x.d * 100).toFixed(0)} cm in ${x.item} (${x.box})`);
  assert.deepEqual(bad, []);
});
