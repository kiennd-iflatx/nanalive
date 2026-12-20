// The yard's ground cover that landed inside the house (owner 20/12: white patches on the indoor floor in snow): small low triangles
// with a corner inside the house are cut out; the lawn's big triangles and anything outside stay.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stripIndoor } from '../src/indoor-strip.js';

const H = { x0: -6, x1: 6, z0: -8.6, z1: 0, wallH: 2.7 };
const tri = (pts) => pts.flatMap(([x, y, z]) => [x, y, z]);
function meshOf(tris, indexed) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  if (indexed) g.setIndex([...Array(tris.flat().length / 3).keys()]);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial());
}

for (const indexed of [false, true]) {
  test(`indoor ground cover is cut out (${indexed ? 'indexed' : 'plain'} geometry); outside and big triangles stay`, () => {
    const root = new THREE.Group();
    const inside = tri([[-2.6, 0.03, -7.8], [-1.4, 0.03, -7.8], [-2.0, 0.03, -7.3]]);       // a tuft in the room
    const acrossWall = tri([[-2, 0.03, -8.3], [-1, 0.03, -8.3], [-1.5, 0.03, -9.4]]);        // a patch crossing the back wall
    const outside = tri([[8, 0.03, -3], [9, 0.03, -3], [8.5, 0.03, -2.5]]);                   // the yard
    const lawn = tri([[-30, 0, -30], [30, 0, -30], [0, 0, 30]]);                               // the lawn's own big triangle
    const tall = tri([[-2, 0.0, -5], [-1, 0.0, -5], [-1.5, 2.2, -5]]);                         // a tall thing (a tree's leaf) over the room
    const m = meshOf([inside, acrossWall, outside, lawn, tall].map((t) => [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)]).flat(), indexed);
    root.add(m);
    const cut = stripIndoor(root, H);
    assert.equal(cut, 2, 'the tuft and the patch across the wall');
    const left = (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    assert.equal(left, 3, 'outside, lawn and the tall piece stay');
  });
}
