// 10 visitors at once (docs/VISITORS.md "Areas"): all through the gate quickly, each on a place of its own, near Nana as today.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdWorld } from './crowd-sim.js';

test('10 visitors: through the gate in ~30 s, a place each, near Nana; nobody inside anybody', async () => {
  const sim = await crowdWorld({ n: 10, fps: 10 });
  sim.vis.fake(10, { roles: ['wander'] });
  await sim.run(130);
  const c = sim.counts();
  assert.ok(sim.gateAt != null && sim.gateAt <= 30, `through the gate at ${sim.gateAt}`);
  assert.equal(c.stay, 10, JSON.stringify(c)); assert.equal(c.spot, 10, 'a place each');
  const near = sim.vis.list.filter((v) => Math.hypot(v.nana.position.x - sim.stage.nana.position.x, v.nana.position.z - sim.stage.nana.position.z) < 16).length;
  assert.ok(near >= 9, `${near} of 10 within 16 m of her`);
  assert.equal(new Set(sim.vis.list.map((v) => v.spot.place)).size <= 4, true, 'few areas open for few visitors');
  assert.equal(new Set(sim.vis.list.map((v) => v.spot.id)).size, 10);
  assert.ok(sim.maxStuck <= 20, `stuck ${sim.maxStuck}`); assert.equal(sim.overlapSec, 0); assert.equal(sim.solid.size, 0, [...sim.solid].join(' | ')); assert.equal(c.gate, 0);
});
