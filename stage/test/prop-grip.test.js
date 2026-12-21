// Owner 20/12 "cầm sai thì phải" (watering): the can lay on its back, spout to the sky, the hand beside it. Every act with a
// thing gripped by a handle or a shaft: the grip point within 3.5 cm of her fist (the hand box's centre) while the act plays;
// the watering can's spout points down at the bed while she pours; a left-hand thing goes when a right-handed act comes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { ACT_MAP } from '../src/act-map.js';
import { PROPS } from '../src/nana/props.js';
import { SCALE } from '../src/nana/rig.js';

// gripped things: a handle hook, or the thing's own origin when it sits in the fist (GRIP)
const HOOK = { watering_can: 'handle', bucket: 'handle', basket: 'handle', kettle: 'handle' };
const IN_FIST = new Set(['ladle', 'pan', 'broom', 'shovel', 'knife', 'spoon', 'diary_pen', 'needle', 'feed_scoop', 'flower', 'rod', 'comb', 'dipper', 'small_broom', 'firewood', 'sickle', 'balloon']);

test('every gripped thing sits in the fist; the can pours spout down; the left hand lets go', { timeout: 300000 }, async () => {
  const stage = await createStage(null, { library: false });
  const n = stage.nana;
  const step = async (sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { stage.update(1 / 30); await new Promise(setImmediate); } };
  const fist = (hand) => { const part = n.model.parts[`${hand}Hand`]; part.geometry.computeBoundingBox(); const c = new THREE.Vector3(); part.geometry.boundingBox.getCenter(c); return part.localToWorld(c); };
  const bad = []; let checked = 0; // (the pen is held at the front of the fist: inside it nothing of it shows)
  for (const [act, e] of Object.entries(ACT_MAP)) {
    if (!e.prop || !(HOOK[e.prop] || IN_FIST.has(e.prop)) || e.ride || e.animal) continue;
    n.actor.act(act); await step(2.2);
    const hand = e.hand || 'Right'; const m = n.model.props.mesh(hand);
    if (!m || !m.visible) continue;
    m.updateMatrixWorld(true);
    const g = HOOK[e.prop] ? m.localToWorld(new THREE.Vector3(...PROPS[e.prop].hooks[HOOK[e.prop]]).multiplyScalar(SCALE)) : m.getWorldPosition(new THREE.Vector3());
    const d = g.distanceTo(fist(hand)) * 100; checked += 1;
    if (d > (e.prop === 'diary_pen' ? 6.5 : 3.5)) bad.push(`${act} ${e.prop}: ${d.toFixed(1)} cm`);
  }
  assert.ok(checked >= 10, `${checked} acts`);
  assert.deepEqual(bad, []);
  n.actor.act('home_water'); await step(2);
  let sy = 0; let k = 0;
  for (let i = 0; i < 66; i += 1) { await step(1 / 30); const m = n.model.props.mesh('Right'); const q = m.getWorldQuaternion(new THREE.Quaternion()); sy += new THREE.Vector3(0, 0, 1).applyQuaternion(q).y; k += 1; }
  assert.ok(sy / k < -0.1, `the spout points down while she pours (${(sy / k).toFixed(2)})`);
  n.actor.act('life_water_dipper'); await step(2); assert.equal(n.model.props.held.Left, 'bucket');
  n.actor.act('fishing'); await step(2); assert.notEqual(n.model.props.held.Left, 'bucket', 'the bucket went when she took the rod');
});
