// stage-season: setSeason (the trees, the grass, the blossoms, the fallen leaves, the butterflies, the beds by season)
// and the things of the brain's new jobs and projects (snowman, knit, honey, wheat, flour, bread), their places, the
// project steps for the app, the season sheet.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage, SEASONS, SEASON_CROPS, PROJECT_STEPS, JOB_STATES, applyProjectStep, applyJobState } from '../src/index.js';
import { VIEWS, SHEET_SEASON, placeView } from '../src/lab/home-views.js';

const seeded = (n) => { let seed = n; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };
const make = (o = {}) => createStage(null, { library: false, rand: seeded(7), ...o });
const run = (s, sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) s.update(1 / 30); };

// the crown boxes of a tree item: their average colour and their size (bounding box of their vertices)
function crown(s, id) {
  const m = s.home.items[id].group.getObjectByName(`item:${id}:mesh`);
  const pos = m.geometry.attributes.position; const col = m.geometry.attributes.color;
  // box 1 = the main crown ('leaf'), box 0 = the trunk
  const c = new THREE.Color(col.getX(24), col.getY(24), col.getZ(24));
  const bb = new THREE.Box3(); for (let v = 24; v < 48; v += 1) bb.expandByPoint(new THREE.Vector3(pos.getX(v), pos.getY(v), pos.getZ(v)));
  const fruit = new THREE.Box3(); for (let v = 24 * 4; v < 24 * 5; v += 1) fruit.expandByPoint(new THREE.Vector3(pos.getX(v), pos.getY(v), pos.getZ(v)));
  return { c, size: bb.getSize(new THREE.Vector3()), fruit: fruit.getSize(new THREE.Vector3()).x };
}

test('setSeason: four seasons, softly (~6 s) or at once; a wrong name is an error; null = the home as before', async () => {
  const s = await make({ timeOfDay: 11 });
  const base = crown(s, 'tree_1');
  assert.throws(() => s.setSeason('monsoon'));
  assert.deepEqual(SEASONS, ['spring', 'summer', 'autumn', 'winter']);
  s.setSeason('autumn');
  run(s, 1);
  const w1 = s.seasons.state.weights.autumn;
  assert.ok(w1 > 0.2 && w1 < 0.6, `not at once (${w1.toFixed(2)})`);
  run(s, 12);
  assert.equal(s.seasons.state.weights.autumn, 1);
  assert.equal(s.season, 'autumn');
  const a = crown(s, 'tree_1');
  assert.ok(a.c.r > a.c.g * 1.3, `the crown turns orange (${a.c.getHexString()})`);
  s.setSeason(null, { instant: true });
  const back = crown(s, 'tree_1');
  assert.ok(Math.abs(back.c.r - base.c.r) < 1e-6 && Math.abs(back.size.x - base.size.x) < 1e-6, 'back to the home\'s own look');
});

test('the trees by season: spring blossoms (no fruit yet), summer deep green with fruit, winter bare (a few dry leaves), the grass and hills too', async () => {
  const s = await make({ timeOfDay: 11 });
  const blossom = s.home.items.tree_1.group.getObjectByName('blossom:tree_1');
  const blossomSize = () => { const p = blossom.geometry.attributes.position; const b = new THREE.Box3(); for (let v = 0; v < 24; v += 1) b.expandByPoint(new THREE.Vector3(p.getX(v), p.getY(v), p.getZ(v))); return b.getSize(new THREE.Vector3()).x; }; // (one blossom)
  assert.ok(blossomSize() < 0.005, 'no blossoms in the home\'s own look');
  s.setSeason('spring', { instant: true });
  assert.ok(blossomSize() > 0.1, 'blossoms over the crown');
  assert.equal(blossom.geometry.attributes.position.count / 24, 26);
  assert.ok(crown(s, 'tree_1').fruit < 0.01, 'no fruit in spring');
  const spring = crown(s, 'tree_1').c;
  s.setSeason('summer', { instant: true });
  const summer = crown(s, 'tree_1');
  assert.ok(summer.c.g < spring.g && summer.fruit > 0.1, 'deeper green, fruit on the tree');
  s.setSeason('winter', { instant: true });
  const winter = crown(s, 'tree_1');
  assert.ok(winter.size.x < 0.01 && winter.fruit < 0.01, 'the leafy crown and the fruit are gone');
  assert.ok(s.home.items.tree_1.group.getObjectByName('branches:tree_1'), 'bare branches');
  const grass = (k) => { s.setSeason(k, { instant: true }); return s.seasons.grass(); };
  assert.ok(grass('autumn').r > grass('summer').r, 'the grass tawny in autumn');
  // the far ground plane follows (the lawn under the yard)
  const far = s.home.items.distant.group.getObjectByName('item:distant:mesh').geometry.attributes.color;
  const last = far.count - 1;
  s.setSeason('summer', { instant: true }); const g1 = far.getX(last);
  s.setSeason('winter', { instant: true }); const g2 = far.getX(last);
  assert.ok(Math.abs(g1 - g2) > 0.02, 'the lawn changes colour');
});

test('autumn: leaves come down without wind and lie round the trees; summer: many butterflies; winter: none', async () => {
  const s = await make({ timeOfDay: 11 });
  s.setWeather({ kind: 'clear', wind: 0, instant: true });
  s.setSeason('summer', { instant: true });
  run(s, 8);
  assert.equal(s.life.state.butterflyCount, 14);
  const leaves = s.scene.getObjectByName('leaves'); const m = new THREE.Matrix4(); const p = new THREE.Vector3();
  const falling = () => { let n = 0; for (let i = 0; i < leaves.count; i += 1) { leaves.getMatrixAt(i, m); p.setFromMatrixPosition(m); if (p.y > 0.05) n += 1; } return n; };
  assert.equal(falling(), 0, 'no leaves falling in a calm summer');
  assert.equal(s.seasons.state.litter, 0);
  s.setSeason('autumn', { instant: true });
  let most = 0; for (let i = 0; i < 300; i += 1) { s.update(1 / 30); most = Math.max(most, falling()); }
  assert.ok(most >= 3, `leaves coming down (${most})`);
  assert.ok(s.seasons.state.litter > 200, 'leaves on the grass');
  assert.ok(s.life.state.butterflyCount <= 3);
  s.setSeason('winter', { instant: true });
  run(s, 2);
  assert.equal(s.life.state.butterflyCount, 0);
  s.setSeason(null, { instant: true }); run(s, 1);
  assert.equal(s.life.state.butterflyCount, 6, 'the home\'s own 6');
});

test('the beds, the flower bed and the wheat go to the season\'s stage (unless crops: false)', async () => {
  const s = await make();
  for (const k of SEASONS) {
    s.setSeason(k, { instant: true });
    assert.equal(s.crops.bed_1, SEASON_CROPS[k].veg, k); assert.equal(s.crops.flowers, SEASON_CROPS[k].flowers, k);
    assert.equal(s.home.parts.wheat.value, SEASON_CROPS[k].wheat, k);
  }
  s.setCrop('flowers', 2);
  s.setSeason('summer', { crops: false });
  assert.equal(s.crops.flowers, 2);
});

test('the new things: snowman 0..3, knit 0..1 (desk, then the peg by the door), honey 0..3 (hive, crate, kitchen), wheat 0..4 (field, the line), flour 0..2, bread 0..4 (counter, table)', async () => {
  const s = await make();
  const shown = (name) => s.home.parts[name].sets.map((set) => ({ item: set.item, i: set.meshes.findIndex((m) => m.visible) }));
  const parts = s.home.parts;
  assert.deepEqual(Object.fromEntries(['snowman', 'knit', 'honey', 'wheat', 'flour', 'bread'].map((k) => [k, parts[k].steps])), { snowman: 4, knit: 6, honey: 4, wheat: 5, flour: 3, bread: 5 });
  for (const k of ['snowman', 'honey', 'wheat', 'flour', 'bread']) assert.equal(parts[k].value, 0, `${k} starts at 0`);
  s.setState('snowman', 3);
  assert.equal(s.home.items.snowman.group.getObjectByName('item:snowman:snowman:3').visible, true);
  s.setState('knit', 0.5);
  assert.equal(parts.knit.value, 3); assert.equal(s.states.knit, 0.5);
  s.setState('knit', 1);
  assert.deepEqual(shown('knit'), [{ item: 'knitting', i: 5 }, { item: 'scarfHook', i: 5 }]);
  assert.ok(s.home.items.scarfHook.group.getObjectByName('item:scarfHook:knit:5').isMesh, 'the scarf on the peg');
  s.setState('knit', 7); assert.equal(parts.knit.value, 5, 'clamped');
  s.setState('wheat', 3);
  assert.deepEqual(shown('wheat'), [{ item: 'laundryLine', i: 3 }, { item: 'wheatField', i: 3 }].sort((a, b) => (a.item < b.item ? 1 : -1)).sort((a, b) => s.home.parts.wheat.sets.findIndex((x) => x.item === a.item) - s.home.parts.wheat.sets.findIndex((x) => x.item === b.item)));
  assert.ok(s.home.items.laundryLine.group.getObjectByName('item:laundryLine:wheat:3').isMesh, 'the sheaves on the line');
  s.setState('honey', 3);
  assert.ok(s.home.items.honeyJars.group.getObjectByName('item:honeyJars:honey:3').visible, 'the jars on the kitchen counter');
  s.setState('bread', 4);
  assert.ok(s.home.items.breadTable.group.getObjectByName('item:breadTable:bread:4').visible, 'the loaf on the dining table');
  assert.throws(() => s.setState('cake', 1));
  // the laundry (stage-life) still swings on its own part
  s.setState('laundry', 1); assert.equal(parts.laundry.value, 1);
});

test('their places: in the home, clear of the walls; she can walk to the wheat field and the snowman; camera points', async () => {
  const s = await make();
  const h = s.data.house;
  const inside = (x, z) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1;
  for (const id of ['knitting', 'scarfHook', 'flourSack', 'breadBoard', 'breadTable', 'honeyJars']) assert.ok(inside(...s.home.items[id].at), `${id} indoors`);
  for (const id of ['snowman', 'wheatField']) assert.ok(!inside(...s.home.items[id].at), `${id} outdoors`);
  for (const sp of ['wheatField', 'snowman']) {
    const p = s.nav.path(s.spots.porch.x, s.spots.porch.z, s.spots[sp].x, s.spots[sp].z);
    assert.ok(p && p.length >= 2, `a path to ${sp}`);
    assert.ok(s.cams(sp).length >= 2, `${sp}: camera points`);
  }
  assert.equal(s.spots.wheat.name, 'wheatField', 'the brain\'s "wheat" is the wheat field now');
  // the knitting lies on the desk's top, the bread on the counter's and the table's
  for (const [id, top] of [['knitting', 0.47], ['breadBoard', 0.53], ['breadTable', 0.475], ['honeyJars', 0.53]]) {
    const st = Object.keys(s.home.parts).find((k) => s.home.parts[k].sets.some((x) => x.item === id));
    s.setState(st, st === 'knit' ? 0 : s.home.parts[st].steps - (id === 'breadBoard' ? 2 : 1)); // (knit 0: yarn and needles; the scarf hangs over the edge later)
    const box = new THREE.Box3(); s.home.items[id].group.updateMatrixWorld(true);
    s.home.items[id].group.traverseVisible((o) => { if (o.isMesh) box.expandByObject(o); });
    assert.ok(Math.abs(box.min.y - top) < 0.03 || box.min.y > top - 0.03, `${id} sits on its top (${box.min.y.toFixed(3)})`);
  }
});

test('the brain\'s projects day by day and the snowman job set the states (PROJECT_STEPS for the app)', async () => {
  const s = await make();
  assert.deepEqual(Object.keys(PROJECT_STEPS), ['luong-hoa', 'bi-do', 'lua-banh', 'khan-len', 'mat-ong']);
  assert.deepEqual(Object.values(PROJECT_STEPS).map((d) => d.length), [5, 4, 5, 4, 3]);
  for (const [id, days] of Object.entries(PROJECT_STEPS)) for (let d = 1; d <= days.length; d += 1) for (const w of ['start', 'end']) assert.equal(applyProjectStep(s, id, d, w), true, `${id} ${d} ${w}`);
  assert.equal(applyProjectStep(s, 'nope', 1), false);
  applyProjectStep(s, 'lua-banh', 5, 'end'); assert.equal(s.home.parts.bread.value, 4);
  applyProjectStep(s, 'khan-len', 3, 'end'); assert.equal(s.home.parts.knit.value, 5);
  applyProjectStep(s, 'luong-hoa', 5, 'end'); assert.equal(s.crops.flowers, 4);
  applyJobState(s, 'snowman', 'end'); assert.equal(s.home.parts.snowman.value, JOB_STATES.snowman.end.state.snowman);
});

test('the season sheet: every cell places (24 cells, 4 seasons wide)', async () => {
  const s = await make();
  assert.equal(SHEET_SEASON.length, 24);
  for (const [v, hour, extra] of SHEET_SEASON) {
    assert.ok(VIEWS[v], v);
    const { camera } = placeView(s, v, { hour, extra });
    assert.ok(camera.isCamera);
    if (extra?.season) assert.equal(s.season, extra.season, v);
  }
  // a later view with no season goes back to the home's own look
  placeView(s, 'wide', { hour: 10 });
  assert.equal(s.season, null);
});
