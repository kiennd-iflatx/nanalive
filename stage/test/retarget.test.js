// Library motions onto Nana: names map (Mixamo, Quaternius UAL / Unreal, VRM) and the world-space retarget puts a
// T-pose rig's motion on Nana's I-pose correctly (checked with a synthetic rig: no library file in the repo yet).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mapBoneName, retargetClip, addClips } from '../src/nana/retarget.js';
import { BONES, SCALE } from '../src/nana/rig.js';
import { createNana } from '../src/nana/nana.js';
import { CLIPS } from '../src/nana/clips.js';

test('bone names of the usual rigs map to Nana\'s', () => {
  assert.equal(mapBoneName('mixamorig:LeftArm'), 'LeftArm');
  assert.equal(mapBoneName('mixamorigRightUpLeg'), 'RightUpLeg');
  assert.equal(mapBoneName('upperarm_l'), 'LeftArm');
  assert.equal(mapBoneName('calf_r'), 'RightLeg');
  assert.equal(mapBoneName('pelvis'), 'Hips');
  assert.equal(mapBoneName('leftLowerArm'), 'LeftForeArm');
  assert.equal(mapBoneName('tail_01'), null);
});

// a Mixamo-named rig twice Nana's size, in a T-pose (arms out along ±x)
function tPoseRig() {
  const k = 2; // its units per drawing unit
  const at = Object.fromEntries(BONES.map(([n, , p]) => [n, p.slice()]));
  for (const side of ['Left', 'Right']) {
    const s = side === 'Left' ? 1 : -1;
    at[`${side}ForeArm`] = [s * (0.64 + 0.44), 2.12, 0];
    at[`${side}Hand`] = [s * (0.64 + 0.82), 2.12, 0];
    at[`${side}HandIndex1`] = [s * (0.64 + 0.98), 2.12, 0.04];
  }
  const bones = {};
  const root = new THREE.Group();
  for (const [n, parent] of BONES) {
    const b = new THREE.Bone();
    b.name = `mixamorig${n}`;
    const pp = parent ? at[parent] : [0, 0, 0];
    b.position.set((at[n][0] - pp[0]) * k, (at[n][1] - pp[1]) * k, (at[n][2] - pp[2]) * k);
    (parent ? bones[parent] : root).add(b);
    bones[n] = b;
  }
  return { root, bones, k };
}

test('a T-pose rig: arms out at t=0 land out to Nana\'s sides, arms down at t=1 land on her rest; the hips travel scales', () => {
  const { root } = tPoseRig();
  const down = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2); // left arm: +x -> -y
  const clip = new THREE.AnimationClip('arm_down', 1, [
    new THREE.QuaternionKeyframeTrack('mixamorigLeftArm.quaternion', [0, 1], [0, 0, 0, 1, ...down.toArray()]),
    new THREE.VectorKeyframeTrack('mixamorigHips.position', [0, 1], [0, 1.42 * 2, 0, 0, 1.42 * 2, 2]),
  ]);
  const ours = retargetClip(root, clip, { name: 'lib_arm_down', loop: false });
  addClips([ours]);
  assert.ok(CLIPS.lib_arm_down);
  const n = createNana({ rand: () => 0.5 });
  const handAt = (t) => {
    n.play('lib_arm_down', { fade: 0 });
    n.anim.base.at(-1).t = t;
    n.anim.update(0);
    n.object3d.updateMatrixWorld(true);
    return { hand: n.model.bones.LeftHand.getWorldPosition(new THREE.Vector3()), hips: n.model.bones.Hips.getWorldPosition(new THREE.Vector3()) };
  };
  const a = handAt(0);
  assert.ok(Math.abs(a.hand.y - 2.12 * SCALE) < 0.02, `T-pose: hand at shoulder height (${a.hand.y.toFixed(3)})`);
  assert.ok(a.hand.x > (0.64 + 0.3) * SCALE, `T-pose: hand out to her left (${a.hand.x.toFixed(3)})`);
  const b = handAt(1);
  assert.ok(b.hand.clone().sub(b.hips).distanceTo(new THREE.Vector3(0.64, 1.3 - 1.42, 0).multiplyScalar(SCALE)) < 0.02, `arm down: hand at rest (${b.hand.toArray().map((v) => v.toFixed(3))})`);
  // the source hips moved 2 of its units = 1 drawing unit -> 1·SCALE metres for Nana
  assert.ok(Math.abs(b.hips.z - a.hips.z - SCALE) < 0.01, `hips travel ${(b.hips.z - a.hips.z).toFixed(3)} m`);
});
