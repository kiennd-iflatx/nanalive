// Nana's skeleton: a standard humanoid with Mixamo bone names (prefix "mixamorig" left out; VRM names in VRM_NAMES),
// so ready-made motion libraries (Quaternius UAL, Mixamo) map onto it by name (src/nana/retarget.js).
// Units: "drawing units" of the game's blocky characters (app/game-copy/.../characters/nana.js); the model scales them
// by SCALE to metres. Rest pose: standing, arms hanging down (an "I pose"), facing +z; the character's left is +x.
// Rotation conventions in the rest pose (used by the motion data, src/nana/clips.js):
//   spine / neck / head  +x = bend forward (nod)      +y = turn to her left      +z = lean to her right
//   arm (upper arm)      -x = swing forward / raise in front, +x = back;  left arm +z = out to the side (right arm -z)
//   forearm              -x = bend the elbow (the hand comes forward / up)
//   up leg               -x = lift the knee forward (sit: -90);  leg (shin) +x = bend the knee;  foot -x = toes up
import * as THREE from 'three';

export const SCALE = 0.36; // drawing units -> metres (Nana ≈ 1.3 m with her hat)

// name, parent, rest position (world, drawing units)
export const BONES = [
  ['Hips', null, [0, 1.42, 0]],
  ['Spine', 'Hips', [0, 1.52, 0]],
  ['Spine1', 'Spine', [0, 1.72, 0]],
  ['Spine2', 'Spine1', [0, 1.92, 0]],
  ['Neck', 'Spine2', [0, 2.2, 0]],
  ['Head', 'Neck', [0, 2.32, 0]],
  ['HeadTop_End', 'Head', [0, 3.6, 0]],
  ['LeftShoulder', 'Spine2', [0.28, 2.12, 0]],
  ['LeftArm', 'LeftShoulder', [0.64, 2.12, 0]],
  ['LeftForeArm', 'LeftArm', [0.64, 1.68, 0]],
  ['LeftHand', 'LeftForeArm', [0.64, 1.3, 0]],
  ['LeftHandIndex1', 'LeftHand', [0.64, 1.14, 0.04]],
  ['RightShoulder', 'Spine2', [-0.28, 2.12, 0]],
  ['RightArm', 'RightShoulder', [-0.64, 2.12, 0]],
  ['RightForeArm', 'RightArm', [-0.64, 1.68, 0]],
  ['RightHand', 'RightForeArm', [-0.64, 1.3, 0]],
  ['RightHandIndex1', 'RightHand', [-0.64, 1.14, 0.04]],
  ['LeftUpLeg', 'Hips', [0.25, 1.4, 0]],
  ['LeftLeg', 'LeftUpLeg', [0.25, 0.86, 0]],
  ['LeftFoot', 'LeftLeg', [0.25, 0.2, 0]],
  ['LeftToeBase', 'LeftFoot', [0.25, 0.04, 0.24]],
  ['RightUpLeg', 'Hips', [-0.25, 1.4, 0]],
  ['RightLeg', 'RightUpLeg', [-0.25, 0.86, 0]],
  ['RightFoot', 'RightLeg', [-0.25, 0.2, 0]],
  ['RightToeBase', 'RightFoot', [-0.25, 0.04, 0.24]],
];
export const BONE_NAMES = BONES.map((b) => b[0]);
export const HIPS_Y = 1.42;

// The same bones by their VRM 1.0 humanoid names (for VRM motion data).
export const VRM_NAMES = {
  Hips: 'hips', Spine: 'spine', Spine1: 'chest', Spine2: 'upperChest', Neck: 'neck', Head: 'head',
  LeftShoulder: 'leftShoulder', LeftArm: 'leftUpperArm', LeftForeArm: 'leftLowerArm', LeftHand: 'leftHand',
  RightShoulder: 'rightShoulder', RightArm: 'rightUpperArm', RightForeArm: 'rightLowerArm', RightHand: 'rightHand',
  LeftUpLeg: 'leftUpperLeg', LeftLeg: 'leftLowerLeg', LeftFoot: 'leftFoot', LeftToeBase: 'leftToes',
  RightUpLeg: 'rightUpperLeg', RightLeg: 'rightLowerLeg', RightFoot: 'rightFoot', RightToeBase: 'rightToes',
};

// Bone groups (masks) for motions layered on top of the body's motion (nana.layer): the hands' work.
export const MASKS = {
  arms: ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'],
  rightArm: ['RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'],
  leftArm: ['LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand'],
  upper: ['Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'],
  head: ['Neck', 'Head'],
};

// Builds the bones: { root, bones: { name: THREE.Bone }, rest: { name: position (local, metres) } }.
export function buildSkeleton() {
  const bones = {};
  const world = {};
  for (const [name, parent, p] of BONES) {
    const b = new THREE.Bone();
    b.name = name;
    world[name] = p;
    const pp = parent ? world[parent] : [0, 0, 0];
    b.position.set((p[0] - pp[0]) * SCALE, (p[1] - pp[1]) * SCALE, (p[2] - pp[2]) * SCALE);
    if (parent) bones[parent].add(b);
    bones[name] = b;
  }
  const rest = {};
  for (const n of BONE_NAMES) rest[n] = bones[n].position.clone();
  return { root: bones.Hips, bones, rest, skeleton: new THREE.Skeleton(BONE_NAMES.map((n) => bones[n])) };
}

// A bone's rest position in the world (drawing units): where its boxes are measured from.
export const restWorld = (name) => BONES.find((b) => b[0] === name)[2];
