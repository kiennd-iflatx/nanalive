// 100 visitors at once: through the gate in ~2 min on several lanes, straight to their own areas (spread evenly, none crammed),
// nobody stuck / inside anybody / inside a solid; then 30 leave against 30 coming in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { crowdWorld } from './crowd-sim.js';

test('100 visitors: the gate does not jam, the areas fill evenly, leaving works against the stream', { timeout: 120000 }, async () => {
  const sim = await crowdWorld({ n: 100, max: 130, fps: 8 });
  sim.vis.fake(100, { roles: ['wander', 'wander', 'chat'] });
  await sim.run(180);
  const c = sim.counts();
  assert.ok(sim.gateAt != null && sim.gateAt <= 125, `all through the gate at ${sim.gateAt} s`);
  assert.ok(c.spot + c.stroll >= 95, JSON.stringify(c));
  assert.equal(c.gate, 0, 'nobody stands at the gate');
  // even: no area crammed while others are empty
  const fill = sim.vis.spots.places; const P = Object.values(fill).filter((p) => !p.night);
  const used = P.filter((p) => p.spots.some((s) => s.owner)).length;
  assert.ok(used >= 15, `${used} of ${P.length} areas in use`);
  const ratio = P.filter((p) => p.spots.some((s) => s.owner)).map((p) => p.spots.filter((s) => s.owner).length / p.spots.length);
  assert.ok(Math.max(...ratio) <= 1 && Math.max(...ratio) - Math.min(...ratio) <= 0.75, `fill spread ${Math.min(...ratio).toFixed(2)}..${Math.max(...ratio).toFixed(2)}`);
  assert.ok(sim.maxStuck <= 20, `stuck ${sim.maxStuck} s (${sim.stuckWhere})`); assert.equal(sim.overlapSec, 0, `min sep ${sim.minSep}`); assert.equal(sim.solid.size, 0, [...sim.solid].join(' | ')); assert.deepEqual(sim.strandedNow(), [], 'nobody outside the fence or stranded at the gate');
  const slots = sim.vis.list.filter((v) => v.chatSlot).length;
  assert.ok(slots >= 1 && slots <= 6, `${slots} chatters come near her: only as many as fit`);
  // leaving against the stream: 30 go out while 30 new ones come in
  const out = sim.vis.list.slice(0, 30).map((v) => v.id);
  for (const id of out) sim.vis.leave(id);
  sim.vis.fake(30, { roles: ['wander'] });
  await sim.run(170);
  assert.equal(out.filter((id) => sim.vis.byId.has(id)).length, 0, 'every leaver is out');
  assert.ok(sim.vis.list.every((v) => v.phase !== 'queue'), 'the new ones came in');
  assert.ok(sim.maxStuck <= 20, `stuck ${sim.maxStuck} s (${sim.stuckWhere})`); assert.equal(sim.overlapSec, 0);
});
