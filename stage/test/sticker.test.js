// brain-decide §3: stickers over Nana's head: every kind is drawn (voxel, no font), the act sticker_<kind> shows it
// over her head (upright, turned to the camera that draws it) for 1.5–3 s while her act goes on, a new one replaces it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { ACT_MAP, checkMap } from '../src/act-map.js';
import { STICKER_KINDS, STICKER_ICONS, stickerBoxes } from '../src/nana/stickers.js';

const flush = async () => { for (let k = 0; k < 8; k += 1) await null; };
const run = async (s, secs, each) => { for (let i = 0; i < Math.round(secs * 30); i += 1) { await flush(); s.update(1 / 30); each?.(i); } };

test('every sticker: a 9×9 icon on a bubble, an act sticker_<kind> for the brain; the act map still checks', () => {
  assert.ok(STICKER_KINDS.length >= 12);
  for (const k of STICKER_KINDS) {
    assert.equal(STICKER_ICONS[k].length, 9, k);
    assert.ok(STICKER_ICONS[k].every((r) => r.length === 9), k);
    assert.ok(stickerBoxes(k).length > 10, k);
    assert.equal(ACT_MAP[`sticker_${k}`].sticker, k);
  }
  for (const k of ['heart', 'cake', 'question', 'idea', 'sleep', 'music', 'smile']) assert.ok(STICKER_KINDS.includes(k), k); // (the card's list)
  assert.deepEqual(checkMap(), []);
  assert.equal(stickerBoxes('nope'), null);
});

test('sticker_heart while she hums: over her head, upright to the camera, ~2.2 s, her song goes on; a new one replaces it', async () => {
  const s = await createStage(null, { library: false, rand: () => 0.5 }); const n = s.nana;
  n.actor.act('life_hum'); await run(s, 1);
  await n.actor.act('sticker_heart');
  const m = n.stickerMeshes.heart;
  assert.ok(m.visible, 'shown');
  await run(s, 0.5);
  const head = n.model.bones.Head.getWorldPosition(new THREE.Vector3());
  const at = m.getWorldPosition(new THREE.Vector3());
  assert.ok(at.y > head.y + 0.35 && Math.hypot(at.x - head.x, at.z - head.z) < 0.2, `over her head (${(at.y - head.y).toFixed(2)} m up)`);
  assert.equal(n.motion, 'hum', 'her song goes on');
  // upright and turned to the camera that draws it
  const cam = new THREE.PerspectiveCamera(); cam.position.set(3, 2, 4); cam.lookAt(at); cam.updateMatrixWorld(true);
  m.onBeforeRender(null, null, cam);
  const q = new THREE.Quaternion(); m.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
  assert.ok(q.angleTo(cam.quaternion) < 1e-3, 'faces the camera');
  await run(s, 2);
  assert.ok(!m.visible, `gone after ~2.2 s`);
  await n.actor.act('sticker_cake'); await run(s, 0.3);
  await n.actor.act('sticker_star');
  assert.ok(!n.stickerMeshes.cake.visible && n.stickerMeshes.star.visible, 'the new one replaces the last');
});
