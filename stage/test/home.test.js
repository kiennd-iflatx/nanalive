// The home (part B, NANA-V2-DEV §3/§4): data, brain's spot names, paths through the door, camera points, the walls cut
// away, crops, states, lamps, animals.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createStage, HOME_DATA, CROP_STAGES } from '../src/index.js';
import { KINDS } from '../src/home/kinds.js';

const BRAIN = new URL('../../brain/', import.meta.url);
const stageP = createStage(null, { library: false, rand: () => 0.5 });

test('home.json: every item is a known kind, every alias leads to a spot, ids are unique', () => {
  const ids = new Set();
  for (const it of HOME_DATA.items) {
    assert.ok(KINDS[it.kind], `kind ${it.kind} (${it.id})`);
    assert.ok(!ids.has(it.id), `id ${it.id} twice`); ids.add(it.id);
  }
  for (const [a, to] of Object.entries(HOME_DATA.aliases)) assert.ok(HOME_DATA.spots[to], `alias ${a} -> ${to}`);
  for (const [n, s] of Object.entries(HOME_DATA.spots)) if (s.item) assert.ok(ids.has(s.item), `spot ${n}: item ${s.item}`);
  assert.ok(Object.keys(HOME_DATA.items).length >= 80);
});

test('every spot name the brain uses resolves (homestead-spots.json, trees, vocab aliases)', { skip: !fs.existsSync(BRAIN) && 'no brain/' }, async () => {
  const stage = await stageP;
  const names = new Set(Object.keys(JSON.parse(fs.readFileSync(new URL('src/scene/homestead-spots.json', BRAIN))).spots));
  for (const f of fs.readdirSync(new URL('trees/', BRAIN)).filter((f) => f.endsWith('.json'))) {
    const txt = fs.readFileSync(new URL(`trees/${f}`, BRAIN), 'utf8');
    for (const m of txt.matchAll(/"spot":\s*"([A-Za-z_0-9]+)"/g)) names.add(m[1]);
  }
  const vocab = fs.readFileSync(new URL('src/scene/vocab.js', BRAIN), 'utf8');
  const alias = vocab.slice(vocab.indexOf('SPOT_ALIAS'), vocab.indexOf('};', vocab.indexOf('SPOT_ALIAS')));
  for (const m of alias.matchAll(/:\s*'([A-Za-z_0-9]+)'/g)) names.add(m[1]);
  assert.ok(names.size >= 57);
  const missing = [...names].filter((n) => !stage.spots[n]);
  assert.deepEqual(missing, []);
  // the brief's own names (§3 + NANA-SCRIPT §6.2)
  for (const n of ['stove', 'counter', 'sink', 'table', 'armchair', 'bookshelf', 'workbench', 'sewing', 'bed', 'porch_rocker', 'porch_table',
    'bed_1', 'bed_6', 'flowers', 'tree_1', 'tree_3', 'coop', 'well', 'pond', 'swing', 'laundry', 'gate', 'desk', 'window', 'compost']) assert.ok(stage.spots[n], n);
});

test('every spot stands on free ground and she can walk there from the porch (indoor ones through the door)', async () => {
  const stage = await stageP;
  const from = stage.spots.porch;
  for (const s of new Set(Object.values(stage.spots))) {
    if (!s.seat && !s.lie) assert.ok(!stage.nav.blocked(s.x, s.z), `${s.name} stands in something`);
    const p = stage.nav.path(from.x, from.z, s.x, s.z);
    assert.ok(p && p.length >= 1, `no path to ${s.name}`);
  }
  // from the stove to the coop: through the front door (x within the door, z at the front wall)
  const h = HOME_DATA.house;
  const p = [stage.spots.stove, ...stage.nav.path(stage.spots.stove.x, stage.spots.stove.z, stage.spots.coop.x, stage.spots.coop.z)];
  let through = false;
  for (let i = 1; i < p.length; i += 1) {
    const a = p[i - 1]; const b = p[i];
    if ((a.z - h.z1) * (b.z - h.z1) <= 0 && a.z !== b.z) { const t = (h.z1 - a.z) / (b.z - a.z); const x = a.x + (b.x - a.x) * t; through = Math.abs(x - h.door.at) < h.door.w / 2; }
  }
  assert.ok(through, 'leaves by the door');
});

test('Nana walks from the porch to the stove and to the hens, arriving at each', async () => {
  const stage = await createStage(null, { library: false, rand: () => 0.5 });
  for (const n of ['stove', 'coop', 'bed']) {
    stage.nana.walkTo(n);
    let t = 0; while (stage.nana.walk && t < 90) { stage.update(1 / 30); t += 1 / 30; }
    assert.ok(!stage.nana.walk, `${n}: still walking after ${t.toFixed(0)} s`);
    assert.equal(stage.nana.atSpot, n);
    const s = stage.spots[n]; assert.ok(Math.hypot(stage.nana.position.x - s.x, stage.nana.position.z - s.z) < 0.05);
  }
  // (stage-night: at the bed her body stands in front of its edge: in by the edge, then lying on it at the bed's height)
  const e = stage.spots[stage.spots.bed.sitAt]; const hp = stage.nana.hipPoint();
  assert.ok(Math.abs(hp.x - e.x) < 0.05 && hp.z - e.z > 0.1 && hp.z - e.z < 0.3, `in front of the edge (${hp.x.toFixed(2)}, ${hp.z.toFixed(2)})`);
  stage.nana.actor.act('sleep');
  for (let i = 0; i < 30 * 24; i += 1) { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); stage.update(1 / 30); }
  assert.equal(stage.nana.bed?.phase, 'in');
  assert.ok(Math.abs(stage.nana.position.y - stage.spots.bed.y) < 0.02, 'on the bed, not under it');
});

test('every spot has 1–3 camera points; indoor ones stand inside the house unless they look through a window', async () => {
  const stage = await stageP;
  const h = HOME_DATA.house;
  for (const s of new Set(Object.values(stage.spots))) {
    const c = stage.cams(s.name);
    assert.ok(c.length >= 1 && c.length <= 3, `${s.name}: ${c.length} cams`);
    for (const k of c) {
      assert.ok(['MED', 'MED34', 'INSERT', 'WIDE'].includes(k.shot));
      if (s.indoor && !k.through && !k.cut) assert.ok(k.pos[0] > h.x0 && k.pos[0] < h.x1 && k.pos[2] > h.z0 && k.pos[2] < h.z1, `${s.name} ${k.shot} inside`);
    }
  }
  assert.ok(stage.cams('desk').some((k) => k.through), 'the desk is seen through the back window');
});

test('cutaway: the wall between the camera and Nana inside goes, the roof goes when looking down in; outside nothing is cut', async () => {
  const stage = await stageP;
  const T = { x: stage.spots.stove.x, y: 0.9, z: stage.spots.stove.z };
  const r = stage.cutaway(new THREE.Vector3(-4, 3, 6), T); // from the yard in front, high
  assert.ok(r.hidden.includes('front'), r.hidden.join());
  assert.ok(!r.hidden.includes('back'));
  assert.equal(r.roof, true);
  const r2 = stage.cutaway(new THREE.Vector3(15, 10, 19), { x: 2, y: 1, z: 6 }); // the house from far, Nana in the yard
  assert.deepEqual(r2.hidden, []); assert.equal(r2.roof, false);
  const desk = stage.cams('desk').find((k) => k.through);
  const r3 = stage.cutaway(new THREE.Vector3(...desk.pos), { x: stage.spots.desk.x, y: 0.9, z: stage.spots.desk.z });
  assert.ok(!r3.hidden.includes('back'), 'through the window: the back wall stays');
});

test('setCrop: five stages for each bed and the flowers, by name or by the brain\'s alias', async () => {
  const stage = await stageP;
  assert.equal(CROP_STAGES.length, 5);
  for (let i = 0; i < 5; i += 1) { stage.setCrop('bed_1', i); assert.equal(stage.crops.bed_1, i); }
  stage.setCrop('bedPumpkin', 4); assert.equal(stage.crops[stage.spots.bedPumpkin.item || stage.spots.bedPumpkin.name], 4);
  stage.setCrop('flowers', 1); assert.equal(stage.crops.flowers, 1);
  const visible = stage.home.items.bed_1.group.children.filter((m) => m.name.startsWith('crop:') && m.visible);
  assert.equal(visible.length, 1);
  assert.throws(() => stage.setCrop('nowhere', 1));
});

test('states: laundry, eggs, steam, desk lamp; lamps off by day, on at night', async () => {
  const stage = await createStage(null, { library: false, timeOfDay: 12 });
  const lamps = stage.home.lights.filter((l) => l.kind === 'lamp' && !l.state);
  assert.ok(lamps.length >= 4);
  assert.ok(lamps.every((l) => l.light.intensity === 0), 'off at noon');
  stage.setTimeOfDay(21, { instant: true });
  assert.ok(lamps.every((l) => l.light.intensity > 0), 'on at night');
  stage.setState('laundry', 1); assert.equal(stage.home.parts.laundry.value, 1);
  stage.setState('eggs', 3); assert.equal(stage.home.parts.eggs.value, 3);
  stage.setState('steam', 1); assert.equal(stage.scene.getObjectByName('steam').visible, true);
  const desk = stage.home.lights.find((l) => l.state === 'deskLamp');
  stage.setTimeOfDay(12, { instant: true }); stage.setState('deskLamp', 1); assert.ok(desk.light.intensity > 0);
  stage.setState('lamps', 1); assert.ok(lamps.every((l) => l.light.intensity > 0), 'forced on');
  assert.throws(() => stage.setState('nothing', 1));
});

test('the hill: she walks up it (feet on its steps)', async () => {
  const stage = await stageP;
  assert.ok(stage.heightAt(0, -15.6) > 0.6);
  assert.equal(stage.heightAt(0, 5), 0);
});

test('hens wander inside their pen and run to the feed; the cat and the dog move about', async () => {
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stage = await createStage(null, { library: false, rand });
  const a = stage.animals; const pen = stage.home.fences.find((f) => f.id === 'coopFence');
  assert.ok(a.hens.length >= 4 && a.hens.length <= 6);
  const start = a.list.map((x) => x.object3d.position.clone());
  for (let i = 0; i < 300; i += 1) stage.update(1 / 30);
  assert.ok(a.list.some((x, i) => x.object3d.position.distanceTo(start[i]) > 0.2), 'they move');
  for (const h of a.hens) { const p = h.object3d.position; assert.ok(p.x > pen.x0 && p.x < pen.x1 && p.z > pen.z0 && p.z < pen.z1, 'hen in the pen'); }
  const food = { x: pen.x0 + 1, z: pen.z1 - 1 };
  const d0 = a.hens.reduce((s, h) => s + Math.hypot(h.object3d.position.x - food.x, h.object3d.position.z - food.z), 0);
  stage.feedHens(food);
  for (let i = 0; i < 120; i += 1) stage.update(1 / 30);
  const d1 = a.hens.reduce((s, h) => s + Math.hypot(h.object3d.position.x - food.x, h.object3d.position.z - food.z), 0);
  assert.ok(d1 < d0 * 0.7, `closer to the feed (${d0.toFixed(1)} -> ${d1.toFixed(1)})`);
});

test('the face does not take the shadow of her own hat and hair', async () => {
  const stage = await stageP;
  const head = []; stage.nana.object3d.traverse((o) => { if (o.isMesh && o.userData.noSelfShadow) head.push(o); });
  assert.ok(head.length >= 1);
  assert.ok(head.every((o) => !o.receiveShadow));
});
