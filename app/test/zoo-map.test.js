// map-zoo (owner 20/12): the Zoo private home yard with the new house in the old cabin's place. In node, no GPU: every
// spot the brain uses resolves in the merged world and is reached on its one walk grid (the yard's solids + the house),
// both ways from the porch; the Linh Thú pen, the toys and the old cabin are gone; the house's own spots are the house's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { zooHome, YARD_DATA, toStage, toYard } from '../src/zoo-layout.js';

const read = (u) => JSON.parse(fs.readFileSync(new URL(u, import.meta.url), 'utf8'));
const BRAIN = Object.keys(read('../../brain/src/scene/homestead-spots.json').spots);
const TREES = new Set();
for (const f of fs.readdirSync(new URL('../../brain/trees/', import.meta.url)).filter((f) => f.endsWith('.json'))) {
  for (const m of fs.readFileSync(new URL(`../../brain/trees/${f}`, import.meta.url), 'utf8').matchAll(/"spot":\s*"([A-Za-z_0-9]+)"/g)) TREES.add(m[1]);
}
const NAMES = [...new Set([...BRAIN, ...TREES])];

test('the frame: the old cabin door is the new house door; toYard undoes toStage', () => {
  assert.deepEqual(toStage(-9, -0.2), { x: -0, z: 0 });
  const p = toYard(...Object.values(toStage(12.3, -4.5))); assert.ok(Math.abs(p.X - 12.3) < 1e-9 && Math.abs(p.Z + 4.5) < 1e-9);
});

test('taken out of the yard: the cabin, the Linh Thú pen and its sign (the toys stay); the yard keeps its well, coop, bridge…', () => {
  const ids = new Set(YARD_DATA.pieces.map((p) => p.id));
  for (const id of ['cabin', 'plot', 'plot_rope', 'zoo_sign']) assert.ok(!ids.has(id), id);
  for (const id of ['well', 'coop', 'bridge', 'laundry', 'beehive', 'windmill', 'swing', 'seesaw', 'carousel']) assert.ok(ids.has(id), id);
  assert.deepEqual(YARD_DATA.buildings, {});
});

test('every spot the brain uses resolves, stands by a free cell and is reached from the porch and back', async () => {
  const stage = await createStage(null, { library: false, home: zooHome() });
  const missing = NAMES.filter((n) => !stage.spots[n]);
  assert.deepEqual(missing, [], 'names without a spot');
  const bad = []; const P = stage.spots.porch;
  for (const n of NAMES) {
    const s = stage.spots[n];
    if (!s.seat && !s.lie) { const f = stage.nav.nearestFree(s.x, s.z); if (!f || Math.hypot(f.x - s.x, f.z - s.z) > 0.3) bad.push(`${n}: no free cell within 0.3 m`); }
    if (!stage.nana.planner({ x: P.x, z: P.z }, { x: s.x, z: s.z })) bad.push(`porch -> ${n}: no way`);
    if (!stage.nana.planner({ x: s.x, z: s.z }, { x: P.x, z: P.z })) bad.push(`${n} -> porch: no way`);
  }
  assert.deepEqual(bad, [], `${NAMES.length} names`);
  // the house's names are the house's (the stove, the bed, the desk inside its walls), the yard's are out in the yard
  const h = stage.data.house; const inside = (s) => s.x > h.x0 && s.x < h.x1 && s.z > h.z0 && s.z < h.z1;
  for (const n of ['stove', 'sink', 'desk', 'bed', 'bookshelf', 'diningTable', 'window']) assert.ok(inside(stage.spots[n]), n);
  for (const n of ['well', 'coop', 'bridge', 'bedCarrot', 'beehive', 'laundry', 'snowman', 'wheat']) assert.ok(!inside(stage.spots[n]), n);
  // the world states still have their things: the snowman, the wheat patch (in the yard), the house's own
  for (const st of ['snowman', 'wheat', 'knit', 'honey', 'flour', 'bread']) assert.ok(stage.home.parts[st], st);
});
