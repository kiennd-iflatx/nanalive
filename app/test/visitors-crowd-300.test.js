// 300 visitors at once: the gate lets them through in ~5 min, the rest of those with no place stroll on free ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdWorld } from './crowd-sim.js';

test('300 visitors: through the gate, a place or a stroll each, nobody stuck, nobody inside anybody', { timeout: 240000 }, async () => {
  const sim = await crowdWorld({ n: 300, fps: 5 });
  sim.vis.fake(300, { roles: ['wander'] });
  await sim.run(400);
  const c = sim.counts();
  assert.ok(sim.gateAt != null && sim.gateAt <= 345, `all through the gate at ${sim.gateAt} s`);
  assert.ok(c.spot + c.stroll >= 285, JSON.stringify(c));
  assert.ok(c.stroll > 0 && c.stroll <= 90, `strollers ${c.stroll}`);
  assert.equal(c.gate, 0, 'nobody stands at the gate');
  assert.ok(sim.maxStuck <= 20, `stuck ${sim.maxStuck} s (${sim.stuckWhere})`); assert.equal(sim.overlapSec, 0, `min sep ${sim.minSep}`); assert.equal(sim.solid.size, 0, [...sim.solid].join(' | ')); assert.deepEqual(sim.strandedNow(), [], 'nobody outside the fence or stranded at the gate');
  // the strollers never share a point
  const pts = sim.vis.list.filter((v) => v.stroll).map((v) => `${v.stroll.x},${v.stroll.z}`); assert.equal(new Set(pts).size, pts.length);
});
