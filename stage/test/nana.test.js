// The character controller: cross-fades without a jump, one-shots that come back, hand layers on their mask only,
// walking that turns first, steps round things and arrives, blinking, talking, things in hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createNana } from '../src/nana/nana.js';
import { CLIPS } from '../src/nana/clips.js';
import { MASKS } from '../src/nana/rig.js';

const DT = 1 / 30;
const frames = async (n, k) => { for (let i = 0; i < k; i += 1) { n.update(DT); await new Promise((r) => setImmediate(r)); } };
const handPos = (n, side = 'Right') => { n.object3d.updateMatrixWorld(true); return n.model.bones[`${side}Hand`].getWorldPosition(new THREE.Vector3()); };
const snapshot = (n) => Object.fromEntries(Object.entries(n.model.bones).map(([k, b]) => [k, b.quaternion.clone()]));
const maxTurn = (a, b) => Math.max(...Object.keys(a).map((k) => 2 * Math.acos(Math.min(1, Math.abs(a[k].dot(b[k]))))));

// (a hand-made wave lifts the arm ~11° a frame by itself; a jump without the fade is 40°–130°)
test('a cross-fade has no jump: no bone turns more than 20° in one frame', async () => {
  const n = createNana({ rand: () => 0.5 });
  for (const [from, to] of [['idle', 'sweep'], ['sweep', 'sit_chair'], ['stir', 'wave'], ['walk', 'idle'], ['dance', 'think'], ['sit_read', 'stand_up']]) {
    n.play(from, { fade: 0 });
    await frames(n, 20);
    let prev = snapshot(n);
    n.play(to, { fade: 0.4 });
    for (let i = 0; i < 20; i += 1) {
      await frames(n, 1);
      const now = snapshot(n);
      const deg = maxTurn(prev, now) * 180 / Math.PI;
      assert.ok(deg < 20, `${from} -> ${to}: ${deg.toFixed(1)}° in one frame`);
      prev = now;
    }
  }
});

test('play() of a one-shot resolves at its end and goes back to the loop', async () => {
  const n = createNana({ rand: () => 0.5 });
  n.play('sweep', { fade: 0 });
  let done = false;
  n.play('wave').then(() => { done = true; });
  await frames(n, Math.ceil(CLIPS.wave.dur / DT) + 3);
  assert.equal(done, true);
  await frames(n, 20);
  assert.equal(n.motion, 'sweep');
});

test('a loop\'s promise resolves when another motion replaces it', async () => {
  const n = createNana({ rand: () => 0.5 });
  let done = false;
  n.play('stir').then(() => { done = true; });
  await frames(n, 10);
  assert.equal(done, false);
  n.play('idle');
  await frames(n, 1);
  assert.equal(done, true);
});

test('a hand layer moves only its mask; the body keeps its own motion', async () => {
  const a = createNana({ rand: () => 0.5 });
  const b = createNana({ rand: () => 0.5 });
  for (const n of [a, b]) n.play('walk', { fade: 0 });
  b.layer('hold_front');
  await frames(a, 30); await frames(b, 30);
  const sa = snapshot(a); const sb = snapshot(b);
  const masked = new Set(CLIPS.hold_front.mask);
  for (const bone of Object.keys(sa)) {
    const d = 2 * Math.acos(Math.min(1, Math.abs(sa[bone].dot(sb[bone])))) * 180 / Math.PI;
    if (masked.has(bone)) continue;
    assert.ok(d < 0.01, `${bone} moved ${d.toFixed(2)}° but is not in the mask`);
  }
  assert.ok(maxTurn(Object.fromEntries(MASKS.arms.map((k) => [k, sa[k]])), Object.fromEntries(MASKS.arms.map((k) => [k, sb[k]]))) > 0.3, 'the arms did change');
});

test('walkTo turns in place first, then walks there and faces the spot', async () => {
  const n = createNana({ rand: () => 0.5, spots: { stove: { x: 0, z: -3, facing: Math.PI } } });
  let arrived = null;
  n.walkTo('stove').then((v) => { arrived = v; });
  await frames(n, 3);
  assert.equal(n.motion, 'turn');
  assert.ok(Math.hypot(n.position.x, n.position.z) < 0.01, 'no walking while turning round');
  await frames(n, 260); // (stage-motion2: the last step lands on the front foot, the closing step, the last cm)
  assert.equal(arrived, true);
  assert.ok(Math.hypot(n.position.x - 0, n.position.z + 3) < 0.07);
  assert.ok(Math.abs(Math.abs(n.heading) - Math.PI) < 0.03, `faces the stove (${n.heading})`);
  assert.equal(n.motion, 'idle');
});

test('walkTo steps round an obstacle in the way', async () => {
  const obstacles = [{ x: 0, z: 2, r: 0.5 }];
  const n = createNana({ rand: () => 0.5, obstacles });
  let arrived = null;
  n.walkTo({ x: 0, z: 4 }).then((v) => { arrived = v; });
  let closest = Infinity;
  for (let i = 0; i < 400 && arrived == null; i += 1) { await frames(n, 1); closest = Math.min(closest, Math.hypot(n.position.x, n.position.z - 2)); }
  assert.equal(arrived, true);
  assert.ok(closest > 0.5, `kept clear of the obstacle (closest ${closest.toFixed(2)} m)`);
});

test('speed picks the gait; carry walks with the thing held', () => {
  const n = createNana({ rand: () => 0.5 });
  n.walkTo({ x: 0, z: 3 }, { speed: 0.5 }); assert.equal(n.walk.clip, 'walk_slow');
  n.walkTo({ x: 0, z: 3 }, { speed: 2.5 }); assert.equal(n.walk.clip, 'jog');
  n.walkTo({ x: 0, z: 3 }, { carry: 'bucket' }); assert.equal(n.walk.clip, 'walk_carry');
  assert.equal(n.explicitProps.Right, 'bucket');
});

test('she blinks by herself, and the mouth moves while talking', async () => {
  let seed = 7;
  const n = createNana({ rand: () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } });
  let blinks = 0; let was = false;
  for (let i = 0; i < 30 * 12; i += 1) { n.update(DT); const b = n.model.face.blinking; if (b && !was) blinks += 1; was = b; }
  assert.ok(blinks >= 2, `${blinks} blinks in 12 s`);
  n.talk(true);
  const frames2 = new Set();
  for (let i = 0; i < 60; i += 1) { n.update(DT); frames2.add(n.model.face.talkFrame); }
  assert.ok(frames2.size >= 3, 'mouth frames change');
  n.talk(false);
  assert.equal(n.model.face.talkFrame, -1);
});

test('things in hand: the motion\'s own, by hand, or none', async () => {
  const n = createNana({ rand: () => 0.5 });
  n.play('sweep', { fade: 0 }); await frames(n, 2);
  assert.equal(n.model.props.held.Right, 'broom');
  n.hold('teacup'); await frames(n, 1);
  assert.equal(n.model.props.held.Right, 'teacup');
  n.hold(null); await frames(n, 1);
  assert.equal(n.model.props.held.Right, null);
});

test('the face follows the motion unless set; look-at turns the head toward the point', async () => {
  const n = createNana({ rand: () => 0.5 });
  n.play('think', { fade: 0 }); await frames(n, 2);
  assert.equal(n.model.face.name, 'think');
  n.face('surprised'); assert.equal(n.model.face.name, 'surprised');
  n.face(null); await frames(n, 1); assert.equal(n.model.face.name, 'think');
  n.play('idle', { fade: 0 });
  n.lookAt({ x: 3, y: 1, z: 1 });
  await frames(n, 40);
  n.object3d.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(n.model.bones.Head.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(fwd.x > 0.3, `head turned toward +x (${fwd.x.toFixed(2)})`);
});
