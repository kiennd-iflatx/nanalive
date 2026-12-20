// brain-requests2: her song (life_hum: the sway, the eyes closed, the round mouth going with the song, notes rising
// beside her head) and the nod toward the camera over whatever she is doing (home_nod: her act goes on).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';

const flush = async () => { for (let k = 0; k < 8; k += 1) await null; };
const run = async (s, secs, each) => { for (let i = 0; i < Math.round(secs * 30); i += 1) { await flush(); s.update(1 / 30); each?.(i); } };

test('life_hum: she sways with her eyes closed, her mouth opens and closes with the song, notes rise beside her head; gone when she stops', async () => {
  const s = await createStage(null, { library: false, rand: () => 0.5 }); const n = s.nana;
  n.actor.act('life_hum');
  const frames = new Set(); const tilt = []; const noteY = [];
  await run(s, 6, () => {
    frames.add(n.model.face.talkFrame); tilt.push(n.model.bones.Head.getWorldQuaternion(new THREE.Quaternion()).angleTo(new THREE.Quaternion()));
    noteY.push(n.notes.children[0].position.y);
  });
  assert.equal(n.motion, 'hum'); assert.equal(n.model.face.name, 'hum');
  assert.ok(frames.has(0) && frames.has(-1), 'the mouth moves');
  assert.ok(Math.max(...tilt) - Math.min(...tilt) > 0.1, `the sway (${(Math.max(...tilt) - Math.min(...tilt)).toFixed(2)} rad)`);
  assert.ok(n.notes.visible && Math.max(...noteY) - Math.min(...noteY) > 0.2, 'the notes rise');
  n.actor.act('life_read');
  await run(s, 1);
  assert.ok(!n.notes.visible && n.model.face.talkFrame === -1, 'no notes, the mouth still after the song');
});

test('home_nod: a nod toward the camera over her act; her act and its clip go on', async () => {
  const s = await createStage(null, { library: false, rand: () => 0.5 }); const n = s.nana;
  n.actor.act('life_hum'); await run(s, 1);
  n.interests = () => [{ x: 0, y: 1.2, z: 4, kind: 'camera' }];
  let done = false; n.actor.act('home_nod').then(() => { done = true; });
  assert.ok(n.lookTarget && Math.abs(n.lookTarget.z - 4) < 1e-6, 'looks at the camera');
  await run(s, 2);
  assert.ok(done, 'the nod ends');
  assert.equal(n.motion, 'hum', 'the song goes on');
  assert.equal(n.lookTarget, null, 'back to where she looked');
});
