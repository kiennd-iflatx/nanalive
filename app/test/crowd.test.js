// The visitors' batch (app/src/crowd-batch.js, crowd-rules.js, crowd-shader.js, visitors-crowd.js): count in = count drawn, everything
// free on leave, the same boxes at the same places as the visitor's own meshes, tiers without flicker, a visitor posed a few
// times a second still moving on every frame, nobody asking everybody. The pool / shader-anchor cases are after the Zoo's crowd-instanced.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../../stage/src/index.js';
import { zooHome } from '../src/zoo-layout.js';
import { createNana } from '../../stage/src/nana/nana.js';
import { bake } from '../../stage/src/nana/model.js';
import { visitorLookData, VISITOR_SCALE, seeded } from '../../stage/src/nana/visitor-look.js';
import { createVisitors, VIS } from '../src/visitors.js';
import { createCrowdBatch, boxesOf } from '../src/crowd-batch.js';
import { crowdHook } from '../src/crowd-shader.js';
import { ChunkPool, Rows, NearGrid, packRef, unpackRef, packColour, poseTier, poseSec, poseEvery, POSE, BOX_F, BOXES_EACH, CHUNK, TEXELS, nodeTexel, NODES, ROW_MAX, CASTS, TAKES } from '../src/crowd-rules.js';

const flush = () => new Promise((r) => setImmediate(r));
const body = (seed) => { const n = createNana({ lookData: visitorLookData(seed), rand: seeded(seed + 7) }); n.object3d.scale.setScalar(VISITOR_SCALE); n.object3d.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = !o.userData.noSelfShadow; } }); return n; };

test('the pools: free chunks lowest first, the drawn range ends at the highest in use, rows lowest first, never row 0', () => {
  const p = new ChunkPool(10), a = [], b = [], c = [];
  assert.ok(p.alloc(3, a) && p.alloc(2, b)); assert.deepEqual([a, b], [[0, 1, 2], [3, 4]]); assert.equal(p.top, 5);
  p.free(a); assert.equal(p.top, 5); assert.ok(p.alloc(4, c)); assert.deepEqual(c, [0, 1, 2, 5]);
  assert.equal(p.alloc(20, a), false); assert.equal(a.length, 0); assert.equal(p.count, 6);
  p.free(b); p.free(b); p.free(c); assert.equal(p.count, 0); assert.equal(p.top, 0);
  const r = new Rows(3); assert.deepEqual([r.take(), r.take(), r.take(), r.take()], [1, 2, 3, -1]); r.give(3); r.give(1); assert.equal(r.top, 2); assert.equal(r.take(), 1);
});

test('one float holds whose box it is, on which bone, with which shadows; another its colour, white too', () => {
  const f = Math.fround(packRef(ROW_MAX - 1, NODES - 1, CASTS | TAKES)); assert.deepEqual(unpackRef(f), { row: ROW_MAX - 1, node: NODES - 1, flags: 3 });
  assert.ok(f < 2 ** 24 && NODES <= 64 && VIS.max + 1 <= ROW_MAX);
  for (const [r, g, b] of [[1, 1, 1], [0, 0, 0], [253 / 255, 1, 254 / 255]]) { const c = Math.fround(packColour(r, g, b)); assert.deepEqual([c >> 16, (c >> 8) & 255, c & 255], [r, g, b].map((x) => Math.round(x * 255))); }
});

test('the boxes read back from a bake are the bake (every corner, turned boxes in turned groups too)', () => {
  const g = bake([[1, 2, 3, 0xffffff, 0.3, 0.4, 0.5], [0.4, 0.2, 0.7, 0x123456, -1, 0, 2, [0.3, -0.8, 1.1]], { pos: [1, 1, 0], rot: [0, 0.6, 0.2], boxes: [[0.5, 0.1, 0.2, 0xff8800, 0.1, 0.2, 0.3, [1, 0, 0]]] }], {}, [0.1, 0.2, 0.3], 0.36);
  const B = boxesOf(g), P = g.attributes.position; assert.equal(B.length, 3 * BOX_F);
  const batch = createCrowdBatch({ max: 1 }); const C = batch.mesh.geometry.attributes.aCorner, v = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i < P.count; i += 1) {
    const o = Math.floor(i / 24) * BOX_F, k = i % 24; q.fromArray(B, o + 8);
    v.set(C.getX(k) * B[o + 4], C.getY(k) * B[o + 5], C.getZ(k) * B[o + 6]).applyQuaternion(q);
    assert.ok(Math.hypot(v.x + B[o] - P.getX(i), v.y + B[o + 1] - P.getY(i), v.z + B[o + 2] - P.getZ(i)) < 1e-6, `corner ${i}`);
  }
});

/** What the shader makes of the texture: node `k` of a row, in the scene (its two poses mixed). */
function nodeMatrix(batch, row, k) {
  const D = batch.data, at = (t) => (row * TEXELS + t) * 4; const u = D[at(3)], bank = D[at(3) + 1];
  const rows = (o) => new THREE.Matrix4().set(D[o], D[o + 1], D[o + 2], D[o + 3], D[o + 4], D[o + 5], D[o + 6], D[o + 7], D[o + 8], D[o + 9], D[o + 10], D[o + 11], 0, 0, 0, 1);
  const a = rows(at(nodeTexel(1 - bank, k))).elements, b = rows(at(nodeTexel(bank, k))).elements, m = new THREE.Matrix4(); for (let i = 0; i < 16; i += 1) m.elements[i] = a[i] + (b[i] - a[i]) * u;
  return rows(at(0)).multiply(m);
}
/** Every box a visitor shows, as sorted corner sums [x, y, z, colour] in the scene: from its meshes, and from the pool. */
function meshBoxes(n) {
  const out = []; n.object3d.updateMatrixWorld(true);
  n.object3d.traverseVisible((o) => { if (!o.isMesh) return; const B = boxesOf(o.geometry); for (let i = 0; i < B.length; i += BOX_F) { const v = new THREE.Vector3(B[i], B[i + 1], B[i + 2]).applyMatrix4(o.matrixWorld); out.push([v.x, v.y, v.z, B[i + 3], (o.castShadow ? CASTS : 0) | (o.receiveShadow ? TAKES : 0)]); } });
  return out;
}
function poolBoxes(batch, row) {
  const B = batch.mesh.geometry.attributes.aBoxC.data.array, out = [], M = new Map();
  for (let i = 0; i < batch.mesh.geometry.instanceCount; i += 1) {
    const o = i * BOX_F, r = unpackRef(B[o + 7]); if (r.row !== row || !row) continue;
    if (!M.has(r.node)) M.set(r.node, nodeMatrix(batch, row, r.node));
    const v = new THREE.Vector3(B[o], B[o + 1], B[o + 2]).applyMatrix4(M.get(r.node)); out.push([v.x, v.y, v.z, B[o + 3], r.flags]);
  }
  return out;
}
function same(a, b, what) {
  assert.equal(b.length, a.length, `${what}: boxes`); const left = [...b];
  for (const p of a) { const i = left.findIndex((q) => q[3] === p[3] && q[4] === p[4] && Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 2e-5); assert.ok(i >= 0, `${what}: a box at ${p}`); left.splice(i, 1); }
}

test('a batched visitor is drawn box for box where its own meshes would be: walking, seated, a thing in hand, blinking, talking, asleep, leaning', async () => {
  for (const seed of [3, 4242, 91]) {
    const a = body(seed), b = body(seed); const batch = createCrowdBatch({ max: 4 }); assert.ok(batch.add(b));
    const both = (f) => { f(a); f(b); };
    const run = async (sec) => { for (let i = 0; i < sec * 30; i += 1) { a.update(1 / 30); b.update(1 / 30); batch.pose(b); await flush(); } batch.place(b, 1); };
    both((n) => { n.position.set(2, 0.1, -3); n.heading = 0.7; });
    await run(0.4); same(meshBoxes(a), poolBoxes(batch, 1), 'standing');
    both((n) => { n.hold('basket'); n.walkTo({ x: 5, z: 1 }); }); await run(1.5); same(meshBoxes(a), poolBoxes(batch, 1), 'walking with a basket');
    both((n) => { n.stopWalk(); n.hold('teacup', 'Left'); n.play('sit_chair').catch(() => {}); n.face('laugh'); }); await run(0.3); same(meshBoxes(a), poolBoxes(batch, 1), 'a thing going out of the hand');
    both((n) => { n.face(null); n.talk(true); n.blinkIn = 0.01; }); await run(0.08); same(meshBoxes(a), poolBoxes(batch, 1), 'talking');
    both((n) => { n.talk(false); n.play('sleep').catch(() => {}); }); await run(2); assert.ok(a.zz.visible); same(meshBoxes(a), poolBoxes(batch, 1), 'asleep, the zZ');
    both((n) => { n.object3d.rotation.order = 'YXZ'; n.object3d.rotation.x = 0.16; }); batch.place(b, 1); same(meshBoxes(a), poolBoxes(batch, 1), 'leaning');
    const h = new THREE.Vector3(), g = new THREE.Vector3(); a.model.bones.HeadTop_End.getWorldPosition(h); b.model.bones.HeadTop_End.getWorldPosition(g); assert.ok(h.distanceTo(g) < 1e-5, 'the name tag over its head');
    batch.remove(b); assert.deepEqual(batch.count(), { visitors: 0, boxes: 0, range: 0, chunks: 0, rows: 0 }); assert.equal(batch.mesh.visible, false);
  }
});

async function crowd(n, opts = {}) {
  const stage = await createStage(null, { home: zooHome(), library: false }); const clock = { t: 0 };
  const vis = createVisitors({ stage, now: () => clock.t, rand: seeded(7), warn: () => {}, ...opts }); vis.fake(n);
  const run = async (frames, each) => { for (let f = 0; f < frames; f += 1) { clock.t += 1000 / 30; vis.tick(1 / 30); if (each) each(f); await flush(); } };
  return { stage, vis, run };
}

test('300 come in: 300 drawn, one mesh in the scene; they leave: nothing left, over and over', async () => {
  assert.equal(VIS.max, 300);
  const { stage, vis, run } = await crowd(300); const kids = stage.scene.children.length; await run(3);
  const C = vis.crowd.batch; assert.equal(vis.list.length, 300);
  let k = C.count(); assert.equal(k.visitors, 300); assert.equal(k.rows, 300); assert.equal(C.stats.full, 0);
  const seen = new Set(), B = C.mesh.geometry.attributes.aBoxC.data.array; let live = 0;
  for (let i = 0; i < k.range; i += 1) { const { row } = unpackRef(B[i * BOX_F + 7]); if (row) { seen.add(row); live += 1; } }
  assert.equal(seen.size, 300, 'everyone is in the drawn range'); assert.equal(live, k.boxes); assert.ok(k.boxes / 300 < BOXES_EACH && k.range % CHUNK === 0);
  assert.ok(vis.list.every((v) => { let o = v.nana.object3d; while (o.parent) o = o.parent; return o !== stage.scene; }), 'no body is left in the scene for three to walk');
  assert.ok(stage.scene.children.length <= kids - 299);
  for (let round = 0; round < 3; round += 1) {
    for (const v of [...vis.list]) vis.remove(v.id);
    k = C.count(); assert.deepEqual(k, { visitors: 0, boxes: 0, range: 0, chunks: 0, rows: 0 }); assert.ok(B.every((x) => x === 0), 'the pool is empty');
    assert.equal(C.holder.children.length, 0); vis.fake(120); await run(2); assert.equal(C.count().visitors, 120);
  }
});

test('no room in the batch: a visitor keeps its own meshes, nobody is lost', () => {
  const batch = createCrowdBatch({ max: 1 }); const a = body(1), b = body(2);
  assert.equal(batch.add(a), true); assert.equal(batch.add(b), false); assert.ok(b.model.parts.Head.parent && !a.model.parts.Head.parent); assert.equal(batch.stats.full, 1);
});

test('the pose tiers: bigger = more often, no going to and fro at an edge, out of the picture the slowest', () => {
  assert.equal(poseTier(400, -1), 0); assert.equal(poseTier(100, -1), 1); assert.equal(poseTier(20, -1), 2); assert.equal(poseTier(400, 0, false), POSE.tiers.length);
  for (const edge of [POSE.tiers[0].px, POSE.tiers[1].px]) {
    let t = poseTier(edge, -1), flips = 0; for (let i = 0; i < 400; i += 1) { const u = poseTier(edge * (1 + 0.08 * Math.sin(i * 0.7)), t); if (u !== t) flips += 1; t = u; } assert.ok(flips <= 1, `${flips} flips at ${edge} px`);
  }
  assert.equal(poseTier(POSE.tiers[0].px * 0.5, 0), 1, 'well past it: changed');
  assert.equal(poseEvery(poseSec(0), 1 / 30), 1); assert.ok(poseEvery(poseSec(1), 1 / 30) === 2 && poseEvery(poseSec(2), 1 / 30) === 3 && poseEvery(poseSec(3), 1 / 30) === 4);
});

test('posed every 3rd frame, or changing tier all the time: every frame moves on, no jump, no step back', async () => {
  const { stage, vis, run } = await crowd(30); const L = vis.crowd.batch.lens; vis.settle();
  const open = []; for (let x = -6; x < 14; x += 1.2) for (let z = 8; z < 40; z += 1.2) if (!stage.nav.blocked(x, z)) open.push([x, z]);
  vis.list.forEach((v, i) => { v.phase = 'test'; v.nana.position.set(open[i * 3][0], 0, open[i * 3][1]); }); // (nobody plans for them: they only walk)
  await run(20);
  const cam = new THREE.PerspectiveCamera(44, 16 / 9, 0.1, 200); cam.position.set(4, 24, 70); cam.lookAt(4, 0, 24); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); vis.crowd.batch.mesh.updateMatrixWorld(true);
  vis.crowd.batch.mesh.onBeforeRender(null, null, cam); assert.equal(L.on, true);
  const k0 = L.k, was = new Map(); let worst = 0, back = 0, still = 0, moving = 0, posed = 0; const tiers = new Set();
  for (const v of vis.list) v.nana.walkTo({ x: v.nana.position.x + (v.nana.position.x > 4 ? -7 : 7), z: v.nana.position.z }, { speed: 1 }).catch(() => {});
  await run(150, (f) => {
    L.k = k0 * (f < 60 ? 0.6 : 1 + 2.4 * Math.abs(Math.sin(f * 0.13))); // (then the lens zooms in and out)
    posed += vis.crowd.stats.posed; if (f < 60) vis.list.forEach((v) => tiers.add(v._tier));
    for (const v of vis.list) {
      const s = vis.crowd.batch.slots.get(v.nana), p = [s.at.x, s.at.z], q = was.get(v), w = v.nana.walk; was.set(v, [...p, !!w && w.phase === 'go' && w.v > 0.6 && Math.abs(w.w) < 0.3]);
      if (!q || !q[2] || !was.get(v)[2]) continue;
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]); worst = Math.max(worst, d); moving += 1; if (d < 0.002) still += 1; if ((p[0] - q[0]) * Math.sin(s.h) + (p[1] - q[1]) * Math.cos(s.h) < -0.004) back += 1;
    }
  });
  assert.deepEqual([...tiers].filter((t) => t < 2), [], 'the first two seconds: all small or out of the picture'); assert.ok(posed < 150 * 30 * 0.75, `poses ${posed}`);
  assert.ok(moving > 500, `walked ${moving}`); assert.ok(worst < 0.1, `the longest frame ${worst.toFixed(3)} m`); assert.ok(still / moving < 0.02, `stood ${still} of ${moving}`); assert.ok(back / moving < 0.01, `back ${back} of ${moving}`);
});

test('who is near whom: the grid says what asking everybody says; a packed crowd comes apart', async () => {
  const r = seeded(5), g = new NearGrid(0.8), P = Array.from({ length: 400 }, () => [r() * 20 - 10, r() * 20 - 10]);
  g.reset(); for (const [x, z] of P) g.put(x, z); g.build();
  for (let i = 0; i < 60; i += 1) { const x = r() * 22 - 11, z = r() * 22 - 11, R = 0.3 + r() * 2.5, k = g.near(x, z, R); assert.deepEqual([...g.hits.subarray(0, k)], P.map((p, j) => j).filter((j) => Math.hypot(P[j][0] - x, P[j][1] - z) <= R)); }
  const { stage, vis, run } = await crowd(60); await run(2); const nav = stage.nav;
  for (const v of vis.list) { v.phase = 'test'; v.nana.stopWalk(); v.nana.play('idle', { fade: 0 }); let x, z; do { x = r() * 5; z = 28 + r() * 5; } while (nav.blocked(x, z)); v.nana.position.set(x, 0, z); }
  await run(120); let close = 0; const q = vis.list.map((v) => v.nana.position);
  for (let i = 0; i < q.length; i += 1) for (let j = i + 1; j < q.length; j += 1) if (Math.hypot(q[i].x - q[j].x, q[i].z - q[j].z) < 2 * VIS.bodyR * 0.8) close += 1;
  assert.equal(close, 0, 'nobody in anybody');
});

test("three's toon and depth shaders still have the places the batch hooks into", () => {
  const sh = (lib) => ({ uniforms: {}, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader }); const U = { uCrowd: { value: null } };
  const t = sh('toon'); crowdHook(t, U); assert.equal(t.uniforms.uCrowd, U.uCrowd);
  for (const s of ['transformed = crowdPlace();', 'objectNormal = crowdTurn( objectNormal );', 'vColor.rgb = crowdColour();']) assert.ok(t.vertexShader.includes(s), s);
  assert.ok(t.vertexShader.indexOf('void crowdLoad()') < t.vertexShader.indexOf('void main() {')); assert.ok(/\( receiveShadow && vCrowd\.x > 0\.5 \) \) \? getShadow\( directionalShadowMap/.test(t.fragmentShader));
  const d = sh('depth'); crowdHook(d, U, true); assert.ok(d.vertexShader.includes('transformed = crowdPlace();') && d.vertexShader.includes('crowdHalf = vec3( 0.0 )'));
  const g = createCrowdBatch({ max: 1 }).mesh.geometry; assert.ok(g.attributes.position.array.every((x) => x === 0), 'another material draws nothing of it');
});

test('posed 7.5 times a second a visitor walks as at 30: the same speed, round the same corner, to the same place, facing the same way', async () => {
  const go = async (fps) => {
    const n = body(12); const W = [{ x: 4, z: 0 }, { x: 4, z: 5 }]; n.planner = (from, to) => [...W, to]; let t = 0, off = 0, done = false; n.walkTo({ x: 0, z: 7, facing: 2 }, { speed: 1.05 }).then(() => { done = true; });
    while (!done && t < 60) { n.update(1 / fps); t += 1 / fps; const p = n.position; off = Math.max(off, p.x - 4); await flush(); }
    return { t, off, p: n.position, h: n.heading };
  };
  const a = await go(30), b = await go(7.5), c = await go(15);
  for (const q of [b, c]) { assert.ok(Math.hypot(q.p.x, q.p.z - 7) < 1e-6 && Math.abs(q.h - 2) < 1e-6, 'on its place'); assert.ok(Math.abs(q.t - a.t) / a.t < 0.12, `${q.t.toFixed(1)} s against ${a.t.toFixed(1)} s`); assert.ok(q.off < Math.max(0.3, a.off + 0.1), `wide of the corner by ${q.off.toFixed(2)} m (30 fps ${a.off.toFixed(2)})`); }
});

test('put somewhere else at once (the queue outside moving up): drawn there at once, no streak across the yard', () => {
  const batch = createCrowdBatch({ max: 1 }); const n = body(8); batch.add(n); n.position.set(0, 0, 60); n.update(1 / 30); batch.pose(n); batch.place(n, 1);
  batch.mark(n); n.position.set(0.2, 0, 60); batch.pose(n, true); batch.place(n, 0.5); const s = batch.slots.get(n); assert.ok(Math.abs(s.at.x - 0.1) < 1e-9, 'a step: on the way');
  batch.mark(n); n.position.set(1, 0, 46); batch.place(n, 0.25); assert.deepEqual([s.at.x, s.at.z], [1, 46]); batch.pose(n, true); batch.place(n, 0.3); assert.deepEqual([s.at.x, s.at.z], [1, 46]);
});
