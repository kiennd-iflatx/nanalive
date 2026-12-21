// A pet from its data (looks.js): the skeleton and ONE skinned mesh (one draw call, one more in the shadow pass), in the
// same toon material as Nana. Every bone's rest turn is none: bone = rest point; rest: { name: [x, y, z] } in the pet's
// space, off: the same relative to the parent (what bone.position is at rest).
import * as THREE from 'three';
import { toonMaterial } from '../../nana/model.js';
import { buildGeometry } from './geo.js';

let shared = null;
export function buildPet(look, { material = null } = {}) {
  const group = new THREE.Group(); group.name = `pet:${look.name}`;
  const bones = {}; const rest = {}; const off = {}; const list = []; const roots = [];
  for (const [name, parent, x, y, z] of look.bones) {
    const b = new THREE.Bone(); b.name = `${look.name}:${name}`; rest[name] = [x, y, z];
    const p = parent ? rest[parent] : [0, 0, 0]; off[name] = [x - p[0], y - p[1], z - p[2]]; b.position.set(...off[name]);
    if (parent) bones[parent].add(b); else roots.push(b); bones[name] = b; list.push(b);
  }
  const geometry = buildGeometry(look.shapes, look.palette, look.bones.map(([name, , x, y, z]) => ({ name, at: [x, y, z] })));
  const mesh = new THREE.SkinnedMesh(geometry, material || (shared ||= toonMaterial()));
  mesh.name = `pet:${look.name}:skin`; mesh.castShadow = true; mesh.receiveShadow = false; mesh.userData.noSelfShadow = true; // (as Nana's face: no shadow of its own big head over its eyes)
  mesh.add(...roots); group.add(mesh);
  const inv = look.bones.map(([, , x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z));
  mesh.bind(new THREE.Skeleton(list, inv), new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.35, 0), 0.85); // (fixed: never worked out from the skin again; roomy: jumps, rolls)
  mesh.computeBoundingSphere = () => {}; mesh.raycast = () => {};
  return { group, mesh, bones, rest, off, look };
}
