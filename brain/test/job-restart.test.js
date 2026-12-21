// (owner 21/12) "the time of a job is real time: however many restarts, when its time is up she goes on to the next one". The live was
// restarted three times in 25 minutes and she mended things at the bench each time from the start (the job cut by a restart was
// never written down, so its gap of 2 hours did not count).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { onJob, AFTERNOON } from './requests-table.js';

const MIN = 60e3;
/** The brain starts again on the same data, `gap` ms later. */
async function restart(sim, gap = 20e3) {
  const next = makeSim({ layer: 'bt', start: sim.now() + gap, cfgOverrides: { dataDir: sim.brain.dataDir, paths: sim.cfg.paths } });
  await next.start();
  return next;
}
const benchAt = async (after) => { const sim = await onJob('craft-bench', { start: AFTERNOON, after: 1000 }); await sim.advance(3 * MIN, () => sim.brain.bt.job?.until); await sim.advance(after); return sim; };

test('three restarts in one job: the same job, the same end; then another job', async () => {
  let sim = await benchAt(MIN);
  const { startedAt, until } = sim.brain.bt.job;
  assert.ok(until > sim.now() + 3 * MIN, `the bench has minutes left: ${(until - sim.now()) / MIN}`);
  for (let i = 0; i < 3; i += 1) {
    sim = await restart(sim);
    await sim.advance(60e3, () => sim.brain.bt.job);
    const j = sim.brain.bt.job;
    assert.equal(j?.id, 'craft-bench', `restart ${i + 1}`);
    assert.equal(j.startedAt, startedAt); assert.equal(j.until, until);
    await sim.advance(30e3);
    assert.equal(sim.brain.bt.job.until, until, 'the loop keeps the end');
  }
  const L = sim.brain.bt;
  await sim.advance(until - sim.now() + 2 * MIN, () => L.job && L.job.id !== 'craft-bench');
  assert.ok(L.job && L.job.id !== 'craft-bench', `after its time: ${L.job?.id}`);
  assert.ok(sim.now() <= until + 2 * MIN);
  assert.equal(L.history.rows.filter((r) => r.id === 'craft-bench').length, 1);
});

test('its time ran out while the brain was down: written down as done, not chosen again', async () => {
  let sim = await benchAt(MIN);
  const { startedAt, until } = sim.brain.bt.job;
  sim = await restart(sim, until - sim.now() + 5e3);
  const L = sim.brain.bt;
  await sim.advance(2 * MIN, () => L.job);
  assert.notEqual(L.job?.id, 'craft-bench');
  const row = L.history.rows.find((r) => r.id === 'craft-bench');
  assert.equal(row.at, startedAt); assert.equal(row.end, until); assert.equal(row.result, 'restart');
});

test('a job that ended leaves nothing behind; a broken note on disk is dropped', async () => {
  let sim = await benchAt(MIN);
  sim.brain.bt.endJob('done');
  assert.equal(sim.brain.memory.meta.btJob, undefined);
  for (const bad of [{ id: 'no-such-job', startedAt: 1, until: 2 }, { id: 'craft-bench' }, 'x', { id: 'craft-bench', startedAt: sim.now() + 9e9, until: sim.now() + 9e9 }]) {
    sim.brain.memory.meta.btJob = bad; sim.brain.memory.save();
    const again = await restart(sim);
    await again.advance(2 * MIN, () => again.brain.bt.job);
    assert.ok(again.brain.bt.job, 'she goes on');
  }
});

test('a viewer\'s wish and the night\'s own jobs are not kept', async () => {
  const sim = await benchAt(MIN);
  const L = sim.brain.bt;
  for (const x of [{ id: 'request-cook', tree: 'cook', requestedBy: 'Bin' }, { id: 'sleep', tree: 'sleep' }, { id: 'bedtime', tree: 'bedtime' }]) {
    L.keepJob({ title: 'x', source: 'code', startedAt: sim.now(), ...x });
    assert.equal(sim.brain.memory.meta.btJob, undefined, x.id);
  }
});
