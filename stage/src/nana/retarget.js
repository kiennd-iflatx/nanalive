// Ready-made motions (GLB / FBX-converted clips from a CC0 library: Quaternius Universal Animation Library, or any
// Mixamo-style or VRM-style rig) -> Nana's clips. The motion is moved bone by bone in WORLD terms, so a source rig in a
// T-pose or an A-pose still lands right on Nana's I-pose with her short chibi limbs:
//   world(t) of Nana's bone = Δ(t) · C,   Δ(t) = source world(t) · source world(rest)⁻¹,
//   C = the turn that takes Nana's rest bone direction onto the source's rest bone direction.
// The hips' travel is scaled by the ratio of hip heights and becomes the clip's root track.
//
//   import { loadMotionLibrary } from './retarget.js';
//   await loadMotionLibrary('/assets/motions/UAL1.glb', { pick: { 'Idle_Loop': 'ual_idle', … } });  // adds to CLIPS
//
// Status (NOP): the math is tested in node on a synthetic T-pose rig (test/retarget.test.js); no real library file is
// in the repo yet (quaternius.com was not reachable from the dev machine), so the first real import is the main
// session's step: drop the .glb into stage/assets/motions/, call loadMotionLibrary in the lab, check the sheet.
import * as THREE from 'three';
import { BONES, BONE_NAMES, SCALE, HIPS_Y, VRM_NAMES } from './rig.js';
import { CLIPS, CLIP_NAMES } from './clips.js';

// Source bone names -> Nana's. Mixamo names map to themselves (prefix dropped), VRM names by VRM_NAMES, and the
// Unreal-mannequin names Quaternius UAL uses.
export const UAL_NAMES = {
  pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', Head: 'Head', head: 'Head',
  clavicle_l: 'LeftShoulder', upperarm_l: 'LeftArm', lowerarm_l: 'LeftForeArm', hand_l: 'LeftHand', index_01_l: 'LeftHandIndex1',
  clavicle_r: 'RightShoulder', upperarm_r: 'RightArm', lowerarm_r: 'RightForeArm', hand_r: 'RightHand', index_01_r: 'RightHandIndex1',
  thigh_l: 'LeftUpLeg', calf_l: 'LeftLeg', foot_l: 'LeftFoot', ball_l: 'LeftToeBase',
  thigh_r: 'RightUpLeg', calf_r: 'RightLeg', foot_r: 'RightFoot', ball_r: 'RightToeBase',
};
const FROM_VRM = Object.fromEntries(Object.entries(VRM_NAMES).map(([ours, vrm]) => [vrm, ours]));

// a source bone's name -> ours (or null)
export function mapBoneName(name) {
  const n = String(name).replace(/^mixamorig\d*[:_]?/i, '').replace(/^Armature[|/]/, '').replace(/^DEF[-_]/, '');
  if (BONE_NAMES.includes(n)) return n;
  if (UAL_NAMES[n]) return UAL_NAMES[n];
  if (FROM_VRM[n]) return FROM_VRM[n];
  const low = n.toLowerCase();
  if (UAL_NAMES[low]) return UAL_NAMES[low];
  return null;
}

const PARENT = Object.fromEntries(BONES.map(([n, p]) => [n, p]));
const REST_W = Object.fromEntries(BONES.map(([n, , p]) => [n, new THREE.Vector3(...p)]));
const FIRST_CHILD = {};
for (const [n, p] of BONES) if (p && !FIRST_CHILD[p]) FIRST_CHILD[p] = n;
// the direction Nana's bone points in its rest pose (to its first child; hips: up the spine)
const restDir = (n) => (FIRST_CHILD[n] ? REST_W[FIRST_CHILD[n]].clone().sub(REST_W[n]).normalize() : null);

// The source rig's rest (its node transforms as loaded), kept on first use and put back around every retarget.
function restoreRest(source) {
  if (!source.userData.__rest) {
    const list = [];
    source.traverse((o) => list.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
    source.userData.__rest = list;
    return;
  }
  for (const [o, p, q, sc] of source.userData.__rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(sc); }
}

// source: the source rig's root Object3D (bones inside, named), in its rest pose; clip: a THREE.AnimationClip for it.
// -> a Nana clip { name, vi, group, dur, loop, keys: [], root, _c } the Animator plays like the hand-made ones.
export function retargetClip(source, clip, { name = clip.name, vi = clip.name, group = 'library', loop = true, fps = 30, sourceYaw = 0, speed } = {}) {
  restoreRest(source); // (a clip retargeted before left the bones posed)
  source.updateMatrixWorld(true);
  // our bone -> the source bone that drives it
  const map = {};
  source.traverse((o) => { const ours = mapBoneName(o.name); if (ours && !map[ours] && (o.isBone || o.type === 'Bone' || o.children)) map[ours] = o; });
  if (!map.Hips) throw new Error(`retarget ${clip.name}: the source rig has no hips bone`);
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sourceYaw);
  const wq = (o) => yaw.clone().multiply(o.getWorldQuaternion(new THREE.Quaternion()));
  const wp = (o) => o.getWorldPosition(new THREE.Vector3()).applyQuaternion(yaw);

  // rest: source world rotations, the source's bone directions, the hip heights
  const restQ = {};
  const C = {};
  for (const ours of BONE_NAMES) {
    const s = map[ours];
    if (!s) continue;
    restQ[ours] = wq(s);
    const child = FIRST_CHILD[ours] && map[FIRST_CHILD[ours]];
    const d0 = restDir(ours);
    if (child && d0) {
      const ds = wp(child).sub(wp(s));
      C[ours] = ds.lengthSq() > 1e-10 ? new THREE.Quaternion().setFromUnitVectors(d0, ds.normalize()) : new THREE.Quaternion();
    } else C[ours] = new THREE.Quaternion();
  }
  const hips0 = wp(map.Hips);
  const hipScale = (HIPS_Y * SCALE) / Math.max(1e-6, hips0.y);

  const mixer = new THREE.AnimationMixer(source);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true; // (repeat would wrap the last frame back to the first)
  action.play();
  const dur = clip.duration || 1 / fps;
  const n = Math.max(2, Math.round(dur * fps) + 1);
  const times = [];
  const tracks = Object.fromEntries(BONE_NAMES.map((b) => [b, []]));
  const rootV = [];
  const W = {};
  for (let i = 0; i < n; i += 1) {
    const t = Math.min(dur, i / fps);
    mixer.setTime(t);
    source.updateMatrixWorld(true);
    times.push(t);
    for (const b of BONE_NAMES) {
      const s = map[b];
      const parentW = PARENT[b] ? W[PARENT[b]] : new THREE.Quaternion();
      // unmapped: follows its parent (local rest)
      W[b] = s ? wq(s).multiply(restQ[b].clone().invert()).multiply(C[b]) : parentW.clone();
      tracks[b].push(parentW.clone().invert().multiply(W[b]).normalize());
    }
    // hips travel, in drawing units (Animator: Hips position = rest + root·SCALE)
    rootV.push(wp(map.Hips).sub(hips0).multiplyScalar(hipScale / SCALE));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(source);
  restoreRest(source);
  return {
    name, vi, group, dur, loop, keys: [], then: loop ? 'hold' : 'back', source: 'library', ...(speed ? { speed } : {}),
    root: rootV.map((v, i) => [times[i], [v.x, v.y, v.z]]),
    _c: { times, tracks, root: { times, v: rootV }, bones: [...BONE_NAMES] },
  };
}

// Adds retargeted clips to the library (CLIPS / CLIP_NAMES), so nana.play(name) and act-map.js can use them.
export function addClips(list) {
  for (const c of list) { CLIPS[c.name] = c; if (!CLIP_NAMES.includes(c.name)) CLIP_NAMES.push(c.name); }
  return list.map((c) => c.name);
}

// Load a .glb motion library (a URL in the browser, or an ArrayBuffer: node tests) and add the picked clips.
// pick: { sourceClipName: 'ourName' | { name, vi, loop, speed } }; without pick every clip comes in as lib_<name>.
export async function loadMotionLibrary(urlOrBuffer, { pick = null, sourceYaw = 0 } = {}) {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const buf = typeof urlOrBuffer === 'string' ? await (await fetch(urlOrBuffer)).arrayBuffer() : urlOrBuffer;
  const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf, '', res, rej));
  const out = [];
  for (const clip of gltf.animations) {
    const want = pick ? pick[clip.name] : { name: `lib_${clip.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}` };
    if (!want) continue;
    const opts = typeof want === 'string' ? { name: want } : want;
    const { next, then, face, prop, ...rest } = opts;
    const c = retargetClip(gltf.scene, clip, { sourceYaw, loop: /loop/i.test(clip.name), ...rest });
    Object.assign(c, Object.fromEntries(Object.entries({ next, then, face, prop }).filter(([, v]) => v !== undefined)));
    out.push(c);
  }
  return addClips(out);
}
