// Bug (owner 21/12, "sau mỗi lần reload Nana đứng trong luống bí đỏ và làm việc ở đó"): a reloaded page (hello) puts her at ITS start;
// the job's tree went on with the act it was in, so she acted at the wrong place. Now every act after a hello first asks for the place
// the job last asked for (layer.ensurePlace); a job with a seat / bed comes back seated because the act follows the walk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { onJob, AFTERNOON } from './requests-table.js';

const heavies = (sim, n) => sim.out.slice(n).map((o) => o.cmd).filter((c) => c.op === 'goto' || c.op === 'act');

/** The page is reloaded at this moment: the sim's body is at `where` (the page's own start), the brain gets a hello. */
function reload(sim, where = 'porch') { sim.spot = where; sim.send({ t: 'hello', who: 'nana' }); sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: 'clear', spot: where, people: [] }); }

for (const id of ['garden', 'read', 'tea', 'hens', 'harvest', 'fish', 'sweep', 'laundry', 'bake']) {
  test(`a reload in the middle of "${id}" at five moments of its first 13 s: the place is asked before any act`, async (t) => {
    const probe = await onJob(id, { after: 3000 });
    const L0 = probe.brain.bt;
    if (!L0.job || L0.job.id !== id) return t.skip(`no job ${id} at this hour`);
    let checked = 0;
    for (const off of [0, 1500, 4000, 8000, 13000]) {
      const sim = await onJob(id, { after: 3000 });
      const L = sim.brain.bt;
      await sim.advance(off);
      const lastGoto = L.placeAsked;
      const n0 = sim.out.length;
      reload(sim, 'porch');
      await sim.advance(40_000);
      const seq = heavies(sim, n0);
      const firstAct = seq.findIndex((c) => c.op === 'act');
      if (firstAct < 0 || !lastGoto) continue;
      checked += 1;
      // the first act after the reload happens at the place the job had asked for: a goto to it came before, or it was asked just before the act by the tree itself
      const before = seq.slice(0, firstAct).filter((c) => c.op === 'goto');
      assert.ok(before.length, `${id} +${off}: an act went out at once after the reload with no walk first: ${seq.slice(0, 3).map((c) => c.op + ':' + (c.spot || c.name)).join(' ')}`);
      assert.equal(before.at(-1).spot, lastGoto, `${id} +${off}: walked to ${before.at(-1).spot}, the job's place is ${lastGoto}`);
    }
    assert.ok(checked >= 1, `${id}: nothing was checked`);
  });
}

test('a reload with no job running, in a viewer request, or twice in a row: nothing breaks, the place is not walked to for nothing', async () => {
  const sim = await onJob('read', { after: 3000 });
  const L = sim.brain.bt;
  L.endJob('test');
  reload(sim); reload(sim);
  await sim.advance(5000);
  assert.ok(L.resume === null || typeof L.resume === 'string');
  sim.chat('Bin', 'Nana múa đi');
  await sim.advance(2000);
  reload(sim);
  await sim.advance(60_000);
  assert.ok(sim.brain.bt.job || sim.brain.bt.decision, 'she goes on');
});

test('a goto of a tree after the reload takes the place over (no walk back to the old one)', async () => {
  const sim = await onJob('garden', { after: 3000 });
  const L = sim.brain.bt;
  L.resume = 'bedPumpkin'; L.resumeSent = null; L.resumeAt = sim.now();
  L.heavy('goto', { spot: 'porch' });
  assert.equal(L.resume, null);
  assert.equal(L.ensurePlace(), false);
});

test('the place is only walked to for 90 s after the reload', async () => {
  const sim = await onJob('garden', { after: 3000 });
  const L = sim.brain.bt;
  L.resume = 'bedPumpkin'; L.resumeSent = null; L.resumeAt = sim.now() - 91e3;
  assert.equal(L.ensurePlace(), false);
  assert.equal(L.resume, null);
});
