// (strip) the info strip at the top left says what Nana does for a viewer while a request really runs (a code plan, a dance, a
// song), in both languages, and goes back to the job she returns to; a quick request never flickers it; a reload says what is true.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { AFTERNOON } from './requests-table.js';
import { FAKE_THINGS, MAP } from './home-things-data.js';
import { gapsOf } from '../src/i18n-guard.js';

async function onJob(id) { // (like requests-table onJob, with the home's things so "the swing" is there)
  const sim = makeSim({ layer: 'bt', start: AFTERNOON });
  const L = sim.brain.bt;
  await sim.start();
  sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: 'clear', spot: 'porch', people: [], spots: MAP(), things: FAKE_THINGS });
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id, score: 1 }], null);
  await sim.advance(90_000, () => L.job?.id === id && sim.now() - L.job.startedAt > 20_000);
  await sim.advance(12_000);
  return sim;
}
const strips = (sim, t0) => sim.cmds(t0).filter((x) => x.op === 'activity' && x.job);

test('"đi xích đu đi": the strip says the swing for Bin in both languages while she is there, then the job again', async () => {
  const sim = await onJob('read');
  const L = sim.brain.bt;
  const job = L.job.title;
  const t0 = sim.now();
  sim.chat('Bin', 'đi xích đu đi');
  let seen = null;
  await sim.advance(60e3, () => { const r = L.stripRequest(); if (r && !seen) seen = { ...r }; return false; });
  assert.ok(seen, 'a request strip was shown');
  const s = strips(sim, t0);
  const mine = s.find((x) => /Bin/.test(x.job));
  assert.ok(mine, `no strip for the request: ${s.map((x) => x.job).join(' | ')}`);
  assert.match(mine.job, /xích đu/i);
  assert.match(mine.jobEn, /swing/i); assert.match(mine.jobEn, /Bin/);
  assert.deepEqual(gapsOf(mine), [], 'English is there');
  await sim.advance(120e3, () => !L.side.request.length && !L.sideInst.request);
  await sim.advance(3e3);
  const last = strips(sim, t0).pop();
  assert.ok(!/Bin/.test(last.job) || last.job === job, `back to the job: ${last.job}`);
  assert.equal(last.job, L.job?.title, 'the job she returns to');
});

test('a dance: "Múa cho Bin / Dancing for Bin" only after the 2.5 s, and the job again when it ends', async () => {
  const sim = await onJob('read');
  const L = sim.brain.bt;
  const t0 = sim.now();
  sim.chat('Bin', 'Nana múa đi');
  await sim.advance(30e3);
  const s = strips(sim, t0);
  const d = s.find((x) => /Múa cho Bin/.test(x.job));
  assert.ok(d, `dance strip: ${s.map((x) => x.job).join(" | ")}`);
  { assert.equal(d.jobEn, 'Dancing for Bin'); assert.equal(strips(sim, t0).pop().job, L.job.title, 'back to the job'); }
  assert.equal(L.stripRequest(), null, 'nothing left running');
});

test('a request that is only a spoken answer, or ends in under 2.5 s, does not touch the strip', async () => {
  const sim = await onJob('read');
  const L = sim.brain.bt;
  const t0 = sim.now();
  sim.chat('Bin', 'mấy giờ rồi');
  await sim.advance(20e3);
  assert.ok(!strips(sim, t0).some((x) => /Bin/.test(x.job)), 'a spoken answer changes nothing');
  // a short side item: gone before STRIP_REQUEST_MS
  L.side.request.push({ tree: 'perform', act: 'life_wave', who: 'Bin', title: 'x', at: sim.now(), strip: { vi: 'Vẫy cho Bin', en: 'Waving for Bin' } });
  const t1 = sim.now();
  await sim.advance(1e3);
  L.side.request.length = 0; L.haltSide('request');
  await sim.advance(5e3);
  assert.ok(!strips(sim, t1).some((x) => /Vẫy/.test(x.job)), 'no flicker');
});

test('cancelled / interrupted request: the strip returns to the job; a reload (onHello) says what is true', async () => {
  const sim = await onJob('read');
  const L = sim.brain.bt;
  sim.chat('Bin', 'đi xích đu đi');
  await sim.advance(60e3, () => !!L.stripRequest());
  assert.ok(L.stripRequest(), 'running and shown');
  const t0 = sim.now();
  L.onHello(); // the page was reloaded: the request restarts from the start, the strip says the job at that moment
  await sim.advance(600);
  const h = strips(sim, t0);
  assert.equal(h.pop()?.job, L.job.title, "after the reload the strip says the job she is in at that moment");
  await sim.advance(60e3, () => !!L.stripRequest());
  const s = strips(sim, t0);
  assert.ok(s.some((x) => /Bin/.test(x.job) && x.jobEn), 'shown again after the delay');
  const t1 = sim.now();
  L.side.request.length = 0; L.haltSide('request'); // cancelled
  await sim.advance(2e3);
  assert.equal(strips(sim, t1).pop()?.job, L.job.title, 'back to the job');
});
