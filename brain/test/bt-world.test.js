// app-world: the brain is the source of the living world on the page: world {season?, project?, state?} when the season
// changes, when a project's step starts and ends, when a job starts and ends (steam, the washing, eggs…); everything
// again after the page starts anew. An older body answers 'unknown op': no failure.
// Offline: virtual clock + fake body (src/scene/sim.js, layer 'bt').
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { makeCmd, CMD_OPS, OPTIONAL_OPS } from '../src/protocol.js';
import { validateWorld, worldResync, JOB_WORLD, WORLD_STATES, PROJECT_IDS } from '../src/bt/world.js';
import fs from 'node:fs';

const GAME6 = new Date(2026, 11, 19, 6, 0, 0).getTime(); // game 6:00 on the game clock

test('world {season?, project?, state?}: its own optional command, checked', () => {
  assert.ok(CMD_OPS.includes('world') && OPTIONAL_OPS.includes('world'));
  assert.deepEqual(makeCmd('world', { season: 'winter' }, 'w1'), { t: 'cmd', id: 'w1', op: 'world', season: 'winter' });
  assert.deepEqual(makeCmd('world', { project: { id: 'lua-banh', day: 2, step: 'end' }, state: { steam: 1 } }, 'w2'),
    { t: 'cmd', id: 'w2', op: 'world', project: { id: 'lua-banh', day: 2, step: 'end' }, state: { steam: 1 } });
  assert.deepEqual(validateWorld({ season: 'summer' }), { season: 'summer' });
  assert.deepEqual(validateWorld({ state: { laundry: true, eggs: 3 } }), { state: { laundry: 1, eggs: 3 } });
  for (const bad of [null, {}, { season: 'mùa hè' }, { state: { eggs: 9 } }, { state: { door: 1 } }, { state: { steam: 'on' } },
    { project: { id: 'x', day: 1, step: 'start' } }, { project: { id: 'bi-do', day: 0, step: 'start' } }, { project: { id: 'bi-do', day: 1, step: 'half' } }]) {
    assert.equal(validateWorld(bad), null, JSON.stringify(bad));
  }
  // every state the brain sets is one the page knows (stage setState), every job in the table is a job
  const jobs = JSON.parse(fs.readFileSync(new URL('../bt-jobs.json', import.meta.url), 'utf8')).jobs.map((j) => j.id);
  for (const [id, d] of Object.entries(JOB_WORLD)) {
    assert.ok(jobs.includes(id), id);
    for (const st of [d.start, d.end].filter(Boolean)) assert.ok(validateWorld({ state: st }), `${id} ${JSON.stringify(st)}`);
  }
  const projects = JSON.parse(fs.readFileSync(new URL('../bt-projects.json', import.meta.url), 'utf8')).projects.map((p) => p.id);
  assert.deepEqual(projects.sort(), [...PROJECT_IDS].sort());
  // the stage's own tables, when they are in this checkout: same project ids, the states it has
  const f = new URL('../../stage/src/home/projects.js', import.meta.url);
  if (fs.existsSync(f)) { const src = fs.readFileSync(f, 'utf8'); for (const id of PROJECT_IDS) assert.ok(src.includes(`'${id}'`), id); }
  const idx = new URL('../../stage/src/index.js', import.meta.url);
  if (fs.existsSync(idx)) { const src = fs.readFileSync(idx, 'utf8'); for (const k of ['laundry', 'eggs', 'steam', 'deskLamp']) assert.ok(src.includes(`${k}:`), k); }
  void WORLD_STATES;
});

test('the world again after the page starts anew: the season, each project\'s last step, the washing still out', () => {
  assert.deepEqual(worldResync({ season: 'autumn', projects: [{ id: 'lua-banh', done: 3 }, { id: 'bi-do', done: 0 }], laundryOut: true }), [
    { season: 'autumn' }, { project: { id: 'lua-banh', day: 3, step: 'end' } }, { state: { laundry: 1 } },
  ]);
});

test('24 h on the game clock: the season on each change, project steps start and end, the steam on and off with the cooking, eggs and washing', async () => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start: GAME6 });
  const L = sim.brain.bt;
  await sim.start();
  for (let h = 0; h < 24; h += 1) await sim.advance(3600e3);
  const w = sim.cmds(GAME6).filter((c) => c.op === 'world');
  const seasons = w.filter((c) => c.season).map((c) => c.season);
  assert.ok(seasons.length >= 3 && new Set(seasons).size >= 3, `seasons sent: ${seasons.join(' ')}`); // 16 game days, 7 a season
  for (let i = 1; i < seasons.length; i += 1) assert.notEqual(seasons[i], seasons[i - 1], 'only on a change');
  const steps = w.filter((c) => c.project);
  const starts = steps.filter((c) => c.project.step === 'start'); const ends = steps.filter((c) => c.project.step === 'end');
  assert.ok(starts.length >= 3 && ends.length >= 3, `project steps: ${starts.length} start, ${ends.length} end`);
  for (const e of ends) assert.ok(starts.some((s) => s.project.id === e.project.id && s.project.day === e.project.day), `${e.project.id} ${e.project.day} started first`);
  const st = (k, v) => w.filter((c) => c.state && c.state[k] === v).length;
  assert.ok(st('steam', 1) >= 15 && Math.abs(st('steam', 1) - st('steam', 0)) <= 1, `steam on ${st('steam', 1)} off ${st('steam', 0)}`);
  // eggs and washing: one world state for each such job (how many the day's picks hold varies: the egg round is one
  // afternoon choice among many, 2..5 in these 16 game days), at least two egg rounds and one washing hung out
  const rows = L.history.rows.filter((r) => r.at >= GAME6);
  const ran = (id, ok = false) => rows.filter((r) => r.id === id && (!ok || r.result !== 'failed')).length + (!ok && L.job?.id === id ? 1 : 0);
  assert.ok(ran('eggs') >= 2 && st('eggs', 3) === ran('eggs') && st('eggs', 0) === rows.filter((r) => r.id === 'eggs').length,
    `eggs: ${ran('eggs')} rounds, world ${st('eggs', 3)}/${st('eggs', 0)}`);
  assert.ok(ran('laundry', true) >= 1 && st('laundry', 1) === ran('laundry', true), `laundry: ${ran('laundry', true)} hung, world ${st('laundry', 1)}`);
  assert.equal(L.stats.world, w.length);
  // the page starts anew: the season and the projects as they stand come again (no other commands in between)
  const t1 = sim.now();
  sim.brain.onMessage({ t: 'hello', who: 'nana' });
  await sim.advance(3000);
  const again = sim.cmds(t1).filter((c) => c.op === 'world');
  assert.ok(again.some((c) => c.season === L.season()), 'the season again');
  const done = L.projectDefs.projects.filter((p) => L.projectState(p.id).done > 0);
  for (const p of done) assert.ok(again.some((c) => c.project?.id === p.id && c.project.step === 'end' && c.project.day === L.projectState(p.id).done), p.id);
});

test('an older body that answers "unknown op" to world: no failure, the jobs go on', async () => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start: GAME6, unknownOps: ['world'] });
  let failed = 0;
  const apply = sim.brain.mood.apply.bind(sim.brain.mood);
  sim.brain.mood.apply = (k, now) => { if (k === 'act_failed') failed += 1; return apply(k, now); };
  await sim.start();
  await sim.advance(3 * 3600e3);
  assert.ok(sim.cmds(GAME6).filter((c) => c.op === 'world').length >= 3);
  assert.equal(failed, 0);
  assert.ok(sim.brain.bt.stats.jobs >= 10, `jobs ${sim.brain.bt.stats.jobs}`);
});

test('the snowman on the page: body ball (1), the head on it at that beat (2), the face when done (3), in order', async () => {
  const start = new Date(2026, 11, 19, 10, 0, 0).getTime();
  const sim = makeSim({ layer: 'bt', start, season: 'winter', weather: 'snow' });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id: 'snowman', score: 1 }], null);
  const t0 = sim.now();
  await sim.advance(10 * 60_000, () => L.job && L.job.id !== 'snowman' && sim.now() - t0 > 30_000);
  const seq = sim.cmds(t0).filter((c) => c.op === 'world' && c.state && 'snowman' in c.state).map((c) => c.state.snowman);
  assert.deepEqual(seq, [1, 2, 3]);
});
