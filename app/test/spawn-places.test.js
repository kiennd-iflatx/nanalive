// Bug (owner 21/12 "reload là Nana đứng trong quả bí"): the page started her at a random one of resident.spawnSpots, and one was the
// middle of the pumpkin bed. Every spawn place must be free: not in a plant, a solid, the water or a blocked cell of the walk grid,
// and a spawn puts her on it, on the ground, no bed or seat.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { createBodyV2 } from '../src/body-v2.js';
import { zooHome } from '../src/zoo-layout.js';
import { plants } from './yard-plants.js';

const RES = JSON.parse(fs.readFileSync(new URL('../game-copy/shared/game-data/resident.json', import.meta.url), 'utf8')).resident;
const edgeOf = (x, z, o) => { const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = x - o.x; const dz = z - o.z; const u = dx * c - dz * si; const v = dx * si + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), Math.max(0, Math.abs(v) - o.d / 2)); };

test('every spawn place is free, and a spawn stands her on it', async () => {
  const stage = await createStage(null, { home: zooHome(), library: false });
  assert.ok(RES.spawnSpots.length >= 1);
  const P = plants(1);
  for (const name of RES.spawnSpots) {
    const s = stage.spots[name]; assert.ok(s, `no spot ${name}`);
    assert.ok(!s.seat && !s.lie && !s.floor && !s.stool, `${name} is a seat or a bed`);
    assert.ok(!stage.nav.blocked(s.x, s.z), `${name} is in a blocked cell`);
    assert.ok(!P.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1.2), `${name} is in the plants`);
    const o = (stage.home.obstacles || []).filter((x) => !x.toggle).find((x) => edgeOf(s.x, s.z, x) < 0.3);
    assert.ok(!o, `${name} is in ${o && o.id}`);
  }
  const seeds = [0.01, 0.3, 0.5, 0.7, 0.99];
  for (const r of seeds) {
    const body = createBodyV2({ stage, emit: () => {}, now: () => 0, data: RES, clock: { hour: () => 10, night: () => false, weather: () => 'clear' }, brainNames: [], rand: () => r, warn: () => {} });
    body.spawn();
    const p = stage.nana.position; const q = P.find((x) => Math.hypot(x.x - p.x, x.z - p.z) < 1.2);
    assert.ok(!q, `a spawn (rand ${r}) at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} is in the ${q && q.crop}`);
    assert.ok(RES.spawnSpots.includes(stage.nana.atSpot), `at ${stage.nana.atSpot}`);
  }
});
