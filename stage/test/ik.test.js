// nana.reach: two-bone IK of the hands over the motion (src/nana/ik.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNana } from '../src/nana/nana.js';
import { createStage } from '../src/index.js';

const DT = 1 / 30;
const frames = async (n, k) => { for (let i = 0; i < k; i += 1) { n.update(DT); await new Promise((r) => setImmediate(r)); } };
const fist = (n, h) => n.model.bones[`${h}Hand`].localToWorld(new THREE.Vector3(0, -0.16 * 0.36, 0.06 * 0.36));

test('the fist lands on reachable points (under 1 mm), over a playing motion, turned and moved', async () => {
  const n = createNana({ rand: () => 0.5 });
  n.position.set(1, 0, 2); n.heading = 0.7;
  for (const clip of ['idle', 'sweep', 'sit_chair', 'walk']) {
    n.play(clip, { fade: 0 }); await frames(n, 5);
    n.object3d.updateMatrixWorld(true);
    for (const h of ['Left', 'Right']) {
      const S = n.model.bones[`${h}Arm`].getWorldPosition(new THREE.Vector3());
      for (const off of [[0, 0, 0.25], [0.1, 0.1, 0.2], [0, -0.2, 0.15], [0, 0.25, 0.1]]) {
        const T = S.clone().add(new THREE.Vector3(...off).applyAxisAngle(new THREE.Vector3(0, 1, 0), n.heading));
        let reached = null;
        n.reach(h, T, { blend: 0.1 }).then((v) => { reached = v; });
        await frames(n, 6);
        n.object3d.updateMatrixWorld(true);
        assert.ok(fist(n, h).distanceTo(T) < 0.001, `${clip} ${h} ${off}: ${fist(n, h).distanceTo(T).toFixed(4)} m`);
        assert.equal(reached, true);
      }
      n.reach(h, null);
    }
  }
});

test('blending in and out is gradual; letting go gives the motion back exactly', async () => {
  const a = createNana({ rand: () => 0.5 });
  const b = createNana({ rand: () => 0.5 });
  for (const n of [a, b]) n.play('idle', { fade: 0 });
  await frames(a, 5); await frames(b, 5);
  b.object3d.updateMatrixWorld(true);
  const T = b.model.bones.RightArm.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.15, 0.22));
  b.reach('Right', T, { blend: 0.5 });
  let prev = b.model.bones.RightArm.quaternion.clone();
  for (let i = 0; i < 20; i += 1) {
    await frames(b, 1); await frames(a, 1);
    const q = b.model.bones.RightArm.quaternion;
    assert.ok(2 * Math.acos(Math.min(1, Math.abs(q.dot(prev)))) < 0.2, 'no jump while blending in');
    prev = q.clone();
  }
  b.reach('Right', null, { blend: 0.3 });
  await frames(b, 12); await frames(a, 12);
  assert.equal(b.ik.hands.Right, null);
  for (const k of ['RightArm', 'RightForeArm']) assert.ok(a.model.bones[k].quaternion.angleTo(b.model.bones[k].quaternion) < 1e-6, k);
});

test('a hook on a thing in hand: the left hand turns the page of the book in the right', async () => {
  const n = createNana({ rand: () => 0.5 });
  n.play('read', { fade: 0 });
  await frames(n, 10);
  assert.equal(n.model.props.held.Right, 'book');
  n.reach('Left', 'book.corner');
  await frames(n, 20);
  assert.ok(n.ik.hands.Left.err < 0.03, `${n.ik.hands.Left.err.toFixed(3)} m`);
  await assert.rejects(n.reach('Left', 'kettle.spout'));
});

test('stage hooks: reach for a named point; the head looks where the hand goes', async () => {
  const stage = await createStage(null, { rand: () => 0.5 });
  const { nana } = stage;
  nana.object3d.updateMatrixWorld(true);
  const S = nana.model.bones.LeftArm.getWorldPosition(new THREE.Vector3());
  const knob = new THREE.Object3D();
  knob.position.copy(S).add(new THREE.Vector3(0.1, 0.05, 0.25));
  stage.scene.add(knob);
  stage.addHook('door.handle', knob);
  nana.reach('Left', 'door.handle');
  for (let i = 0; i < 30; i += 1) { stage.update(DT); await new Promise((r) => setImmediate(r)); }
  assert.ok(nana.ik.hands.Left.err < 0.005);
  assert.ok(nana.look.yaw > 0.1, `head turned to her left (${nana.look.yaw.toFixed(2)})`);
});
