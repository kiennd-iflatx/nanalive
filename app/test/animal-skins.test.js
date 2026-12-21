// The stage's cat, dog and hens one draw call each (zoo-world.js gameLooks: the game's own part-merge.js + rigid-skin.js on the
// game's own models). What must hold: every box is drawn exactly where the model's own tree puts it, however the page turns the
// head, the legs, the tail, sinks, squashes or carries the animal; a part hidden is not drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import './node-vite/dom-stub.mjs';
import { register } from 'node:module';

register('./node-vite/hooks.mjs', import.meta.url);
const THREE = await import('three');
const { gameLooks } = await import('../src/zoo-world.js');
const { Registry } = await import('../game-copy/client/src/engine/registry.js');
const { createAnimals } = await import('../../stage/src/home/animals.js');

const seeded = (fn) => { const r = Math.random; let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; try { return fn(); } finally { Math.random = r; } };
const zooOf = () => createAnimals({ pen: { x0: -5, x1: -1, z0: -5, z1: -1 }, yard: { x0: 0, x1: 6, z0: 0, z1: 6 }, rand: () => 0.5 });
const drawn = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
const away = (o) => o.boundingSphere && o.boundingSphere.center.y < -1e8;
/** Every corner drawn under `root`: [x, y, z, r, g, b]. */
function corners(root) {
  const out = []; const p = new THREE.Vector3(); root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if (!o.isMesh || !drawn(o) || away(o)) return;
    const P = o.geometry.attributes.position, C = o.geometry.attributes.color, c0 = o.material.color, skin = o.geometry.attributes.skinIndex;
    if (o.isSkinnedMesh) o.skeleton.update();
    for (let i = 0; i < P.count; i += 1) {
      p.fromBufferAttribute(P, i);
      if (o.isSkinnedMesh) { const m = new THREE.Matrix4().fromArray(o.skeleton.boneMatrices, skin.getX(i) * 16); if (!m.elements[15]) continue; p.applyMatrix4(m); } else p.applyMatrix4(o.matrixWorld);
      const c = C ? [C.getX(i) * c0.r, C.getY(i) * c0.g, C.getZ(i) * c0.b] : [c0.r, c0.g, c0.b];
      out.push([p.x, p.y, p.z, ...c]);
    }
  });
  return out;
}
/** Each corner of A has its own in B: the same place to 0.1 mm, the same colour to 1/255. */
function same(A, B, why) {
  assert.equal(A.length, B.length, why); const left = B.slice();
  for (const a of A) { const i = left.findIndex((b) => b.every((v, k) => Math.abs(v - a[k]) < (k < 3 ? 1e-4 : 4e-3))); assert.ok(i >= 0, `${why}: no corner at ${a.map((v) => v.toFixed(4))}`); left.splice(i, 1); }
}
const POSES = {
  standing: () => {},
  walking: (a) => { a.object3d.position.set(3, 0.4, 2); a.object3d.rotation.y = 1.1; a.legs.forEach((l, i) => { l.rotation.x = i % 2 ? 0.6 : -0.5; }); a.head.rotation.set(0.3, 0.5, 0); },
  flat: (a) => { a.rig.position.y = -0.2; a.rig.scale.set(1.18, 0.78, 1.05); a.legs.forEach((l) => { l.rotation.x = 1.35; }); a.head.rotation.set(0.25, 0, 0); },
  thrown: (a) => { a.object3d.position.y = 1.3; a.rig.rotation.x = -0.9; },
};

test('the cat, the dog and a hen are one draw call each, every box where the model itself would have it', () => {
  const zoo = seeded(zooOf), plainZoo = seeded(zooOf);
  const look = seeded(() => gameLooks(zoo, { look: 'old' }));
  // (the same models as the game makes them, box by box: the sums below are against these)
  const models = [], get = Registry.animals.get; let plain;
  try {
    Registry.animals.get = function (id) { const d = get.call(Registry.animals, id); return d && { ...d, model: (s) => { const m = d.model(s); m.g.traverse((o) => { if (o.isMesh) o.userData.noRigid = o.name = 'plain'; }); models.push(m); return m; } }; };
    plain = seeded(() => gameLooks(plainZoo, { look: 'old' }));
  } finally { Registry.animals.get = get; }
  for (const kind of ['cat', 'dog', 'hen']) {
    const a = zoo.list.find((x) => x.kind === kind), b = plainZoo.list.find((x) => x.kind === kind);
    for (const [name, pose] of Object.entries(POSES)) {
      for (const [x, run] of [[a, look], [b, plain]]) { x.object3d.position.set(0, 0, 0); x.object3d.rotation.set(0, 0, 0); x.rig.position.set(0, 0, 0); x.rig.rotation.set(0, 0, 0); x.rig.scale.set(1, 1, 1); pose(x); run(1 / 30); }
      const A = corners(a.object3d), B = corners(b.object3d); assert.ok(B.length > 500); same(A, B, `${kind} ${name}`);
    }
    const count = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && drawn(m) && !away(m)) n += 1; }); return n; };
    assert.equal(count(a.object3d), 1, `${kind}: one draw call`); assert.ok(count(b.object3d) > 25);
    a.rig.traverse((m) => { if (m.isSkinnedMesh) assert.ok(m.castShadow && m.receiveShadow, 'its shadow'); });
  }
});

test('a part hidden is not drawn; the whole animal hidden: nothing', () => {
  const zoo = seeded(zooOf); seeded(() => gameLooks(zoo, { look: 'old' })); const dog = zoo.dog; const all = corners(dog.object3d).length;
  let leg = null; dog.rig.traverse((o) => { if (o.isSkinnedMesh) leg = o.skeleton.bones.at(-1); }); leg.visible = false;
  assert.ok(corners(dog.object3d).length < all); dog.object3d.visible = false; assert.equal(corners(dog.object3d).length, 0);
});
