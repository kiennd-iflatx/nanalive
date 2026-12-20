// Owner 20/12, live: on the swing at night she seemed to climb on again every few seconds. The page fix is app/src/body-v2.js
// (the same seat act again = she stays on, an in-seat beat); here the brain side: the night-swing job starts ONCE (brain.log
// showed it twice one second apart: that was the brain being restarted — "stopping" between the two lines — not a double
// pick), walks to the swing once, and its short beats carry the in-seat motion (act {beat}) the page plays instead of a mount.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { FAKE_THINGS, MAP } from './home-things-data.js';
import { makeCmd } from '../src/protocol.js';

const NIGHT = Date.UTC(2026, 11, 20, 16, 38, 0); // 23:38 in Vietnam (the live log's time)

test('night-swing: one start, one walk to the swing, the swing beats with in-seat motions (sky / point / nod / lean)', { timeout: 120000 }, async () => {
  const sim = makeSim({ layer: 'bt', start: NIGHT, mind: null });
  const L = sim.brain.bt;
  const logs = []; const log0 = sim.brain.log.bind(sim.brain); sim.brain.log = (s) => { logs.push(s); return log0(s); };
  await sim.start();
  sim.send({ t: 'state', place: 'home', hour: sim.hour(), night: true, weather: 'clear', spot: 'porch', people: [], spots: MAP(), things: FAKE_THINGS });
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id: 'night-swing', score: 1 }], null);
  const t0 = sim.now();
  await sim.advance(90_000, () => L.job?.id === 'night-swing');
  assert.equal(L.job?.id, 'night-swing');
  await sim.advance(40 * 60_000, () => L.job?.id !== 'night-swing');
  const starts = logs.filter((s) => /\[bt\] start "Ngồi xích đu ngắm sao"/.test(s));
  assert.equal(starts.length, 1, starts.join(' | '));
  const c = sim.cmds(t0);
  assert.equal(c.filter((x) => x.op === 'goto' && x.spot === 'swing').length, 1, 'to the swing once');
  const sw = c.filter((x) => x.op === 'act' && x.name === 'life_swing');
  assert.ok(sw.length >= 3, `${sw.length} swing beats`);
  assert.ok(sw.every((x) => x.sec <= 15), 'each beat <= 15 s');
  const kinds = new Set(sw.map((x) => x.beat)); kinds.delete(undefined);
  assert.ok(kinds.size >= 2 && [...kinds].every((b) => /^(sky|point|nod|lean)$/.test(b)), `in-seat beats: ${[...kinds]}`);
});

test('the act command carries its beat (only when there is one)', () => {
  assert.equal(makeCmd('act', { name: 'life_swing', sec: 10, beat: 'sky' }, 'x').beat, 'sky');
  assert.equal('beat' in makeCmd('act', { name: 'life_swing', sec: 10 }, 'x'), false);
});
