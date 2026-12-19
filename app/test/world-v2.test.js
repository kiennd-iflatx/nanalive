// app-world: the brain's world {season, project, state} and diary {text} on the new stage, in node with the real stage
// and no GPU: each field checked, the stage follows (season, a project's step, the states), the diary page shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage, PROJECT_STEPS } from '../../stage/src/index.js';
import { createWorldV2, checkWorld, checkDiary, diaryMs, WORLD_STATES, SEASONS, DIARY_MAX } from '../src/world-v2.js';

let seed = 5; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const stageP = createStage(null, { library: false, rand });
const call = (world, raw) => new Promise((res) => world.run(raw, (ok, why) => res({ ok, why })));

test('the fields are checked: seasons, known projects and days, known states in range', () => {
  assert.equal(checkWorld({ season: 'winter' }).season, 'winter');
  assert.deepEqual(checkWorld({ state: { steam: true, eggs: 2 } }).state, { steam: 1, eggs: 2 });
  assert.deepEqual(checkWorld({ project: { id: 'lua-banh', day: 3, step: 'end' } }).project, { id: 'lua-banh', day: 3, step: 'end' });
  for (const bad of [{}, { season: 'mùa hè' }, { project: { id: 'nope', day: 1, step: 'start' } }, { project: { id: 'lua-banh', day: 9, step: 'start' } },
    { project: { id: 'lua-banh', day: 1, step: 'later' } }, { project: { id: '__proto__', day: 1, step: 'start' } }, { state: { door: 1 } },
    { state: { eggs: 7 } }, { state: { steam: 'on' } }, { state: [1] }]) assert.equal(checkWorld(bad).ok, false, JSON.stringify(bad));
  assert.equal(checkDiary({ text: '  Hôm nay\nNana  tưới hoa. ' }), 'Hôm nay Nana tưới hoa.');
  assert.equal(checkDiary({ text: '' }), null); assert.equal(checkDiary({ text: 5 }), null);
  assert.equal(checkDiary({ text: 'x'.repeat(400) }).length, DIARY_MAX);
  assert.ok(diaryMs('a') >= 20000 && diaryMs('a'.repeat(160)) <= 30000);
});

test('the brain\'s list and the page\'s are the same (seasons, states, the projects of the stage)', () => {
  const src = fs.readFileSync(new URL('../../brain/src/bt/world.js', import.meta.url), 'utf8');
  const brainStates = src.match(/export const WORLD_STATES = \{([\s\S]*?)\};/)[1];
  for (const k of Object.keys(WORLD_STATES)) assert.ok(new RegExp(`\\b${k}: \\[${WORLD_STATES[k].join(', ')}\\]`).test(brainStates), k);
  for (const s of SEASONS) assert.ok(src.includes(`'${s}'`), s);
  for (const id of Object.keys(PROJECT_STEPS)) assert.ok(src.includes(`'${id}'`), id);
});

test('world on the stage: the season comes in, a project step sets its things, the states follow; done once each', async () => {
  const stage = await stageP;
  const shown = [];
  const world = createWorldV2({ stage, page: { show: (t, ms) => shown.push([t, ms]) }, log: () => {} });
  assert.deepEqual(await call(world, { op: 'world', season: 'autumn' }), { ok: true, why: undefined });
  assert.equal(stage.season, 'autumn');
  assert.deepEqual(await call(world, { op: 'world', project: { id: 'lua-banh', day: 3, step: 'end' } }), { ok: true, why: undefined });
  assert.equal(stage.home.parts.wheat.value, 4); assert.equal(stage.home.parts.flour.value, 1);
  await call(world, { op: 'world', state: { steam: 1, laundry: 1, eggs: 3 } });
  assert.equal(stage.states.steam, 1); assert.equal(stage.home.parts.laundry.value, 1); assert.equal(stage.home.parts.eggs.value, 3);
  await call(world, { op: 'world', state: { steam: 0 } });
  assert.equal(stage.states.steam, 0);
  // the same season again: nothing changes (the crops a project set stay)
  await call(world, { op: 'world', season: 'autumn' });
  assert.equal(stage.home.parts.wheat.value, 4);
  // bad ones: done(false) with a reason, the stage untouched
  const r = await call(world, { op: 'world', state: { eggs: 99 } });
  assert.equal(r.ok, false); assert.equal(stage.home.parts.eggs.value, 3);
  // the diary page
  assert.deepEqual(await call(world, { op: 'diary', text: 'Hôm nay Nana gặt lúa, vui ghê.' }), { ok: true, why: undefined });
  assert.equal(shown.length, 1); assert.equal(shown[0][0], 'Hôm nay Nana gặt lúa, vui ghê.'); assert.ok(shown[0][1] >= 20000 && shown[0][1] <= 30000);
  assert.equal((await call(world, { op: 'diary', text: '   ' })).ok, false);
  assert.equal((await call(world, { op: 'say', text: 'x' })).ok, false);
});

test('the test switch ?season= wins over the brain', async () => {
  const stage = await createStage(null, { library: false, rand });
  stage.setSeason('summer', { instant: true });
  const world = createWorldV2({ stage, fixedSeason: 'summer', log: () => {} });
  assert.equal((await call(world, { op: 'world', season: 'winter' })).ok, true);
  assert.equal(stage.season, 'summer');
});

test('main-v2 calls it in a few lines (the camera work in the same file is another worker\'s)', () => {
  const src = fs.readFileSync(new URL('../src/main-v2.js', import.meta.url), 'utf8');
  const lines = src.split('\n').filter((l) => /createWorldV2|world\.(ops|run)|__nana\.world/.test(l));
  assert.ok(lines.length >= 3 && lines.length <= 5, lines.join('\n'));
  // (round 6: the camera's world beat wraps the done of a world command: a state that starts gets a wide shot)
  assert.ok(/if \(world\.ops\.includes\(raw\.op\)\) (return world\.run\(raw, done\);|\{[\s\S]{0,200}?return world\.run\(raw, \(ok, why\) => \{[^}]*done\(ok, why\); \}\);)/.test(src));
  // before the game's own check (which does not know world and diary), after the rate limit
  assert.ok(src.indexOf('world.ops.includes') > src.indexOf('limiter.allow') && src.indexOf('world.ops.includes') < src.indexOf('checkCmd(String'));
});
