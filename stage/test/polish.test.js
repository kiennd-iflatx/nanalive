// stage-polish: the brain's new jobs get their own motions (knit, shovel snow, roll a snowball, pour honey, knead,
// reap, tie a sheaf) under new act names (the old stand-ins still work); the snowman melts when the snow stops; snow
// lies on the bare branches in winter; the snowman and the standing wheat are in the way only while they stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../src/index.js';
import { ACT_MAP, NEW_ACTS, checkMap } from '../src/act-map.js';
import { CLIPS } from '../src/nana/clips.js';
import { PROPS } from '../src/nana/props.js';
import { createNana } from '../src/nana/nana.js';
import { SHEETS } from '../src/lab/sheets.js';

const seeded = (n) => { let seed = n; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };
const make = (o = {}) => createStage(null, { library: false, rand: seeded(7), ...o });
const run = (s, sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) s.update(1 / 30); };
const frames = async (n, k) => { for (let i = 0; i < k; i += 1) { n.update(1 / 30); await new Promise((r) => setImmediate(r)); } };

test('the new acts: their own clips and things in hand; the old act names are still there', async () => {
  assert.deepEqual(NEW_ACTS.slice(0, 7), ['life_knit', 'life_shovel_snow', 'life_roll_snow', 'life_pour_honey', 'life_knead', 'life_reap', 'life_bundle_wheat']);
  assert.deepEqual(checkMap(), []);
  const want = { life_knit: ['knit', 'knitting'], life_shovel_snow: ['shovel_snow', 'shovel'], life_roll_snow: ['roll_snow', 'snowball'], life_pour_honey: ['pour_honey', 'honey_pot'], life_knead: ['knead_dough', undefined], life_reap: ['reap', 'sickle'], life_bundle_wheat: ['bundle_wheat', 'sheaf'] };
  for (const [act, [clip, prop]] of Object.entries(want)) {
    assert.equal(ACT_MAP[act].clip, clip, act);
    assert.ok(CLIPS[clip].loop, `${clip} loops`);
    if (prop) assert.ok(PROPS[prop], `${prop} exists`);
    const n = createNana({ rand: () => 0.9 });
    n.actor.act(act);
    await frames(n, 60);
    assert.equal(n.motion, clip, act);
    if (prop) assert.equal(n.model.props.held.Right, prop, `${act} holds ${prop}`);
  }
  for (const old of ['life_write', 'life_sweep', 'home_pick', 'home_crank', 'home_stir', 'life_cook']) assert.ok(ACT_MAP[old], `${old} kept`);
  // knitting sits down first, and looks at the work now and then
  const n = createNana({ rand: () => 0.9 });
  n.actor.act('life_knit');
  const seen = new Set();
  for (let i = 0; i < 30 * 40; i += 1) { n.update(1 / 30); seen.add(n.motion); if (i % 3 === 0) await new Promise((r) => setImmediate(r)); }
  assert.ok(seen.has('sit_down') && seen.has('knit') && seen.has('knit_check'), [...seen].join(' '));
});

test('the new clips move (their poses change through the loop) and the shovel is held with both hands', () => {
  for (const c of ['knit_check', 'shovel_snow', 'roll_snow', 'pour_honey', 'knead_dough', 'reap', 'bundle_wheat']) {
    const clip = CLIPS[c];
    assert.ok(clip.keys.length >= 3, c);
    const a = JSON.stringify(clip.keys[0][1]); const b = JSON.stringify(clip.keys[1][1]);
    assert.notEqual(a, b, `${c} moves`);
    for (const [, pose] of clip.keys) for (const v of Object.values(pose)) assert.ok(v.every(Number.isFinite), c);
  }
  assert.deepEqual(CLIPS.shovel_snow.reach, [{ hand: 'Left', target: 'shovel.shaft' }]);
  assert.equal(SHEETS.clips2.items.length, 12);
  for (const it of SHEETS.clips2.items) assert.ok(CLIPS[it.clip], it.clip);
});

test('the snowman melts away over a few game hours once the snow stops, not while it snows; a new one starts whole', async () => {
  const s = await make({ timeOfDay: 10 });
  s.setWeather({ kind: 'snow', intensity: 0.8, instant: true });
  s.setState('snowman', 3);
  const hours = (h) => { for (let k = 0; k < h * 10; k += 1) { s.setTimeOfDay((s.timeOfDay + 0.1) % 24, { instant: true }); s.update(1 / 30); } };
  hours(2);
  assert.equal(s.states.snowmanMelt, 0, 'no melt while it snows');
  s.setWeather({ kind: 'clear', instant: true });
  hours(1.5);
  const m = s.states.snowmanMelt;
  assert.ok(m > 0.4 && m < 0.6, `half gone after 1.5 h (${m.toFixed(2)})`);
  const g = s.home.items.snowman.group;
  assert.ok(g.scale.y < 0.75 && g.scale.y > 0.5, 'lower and thinner');
  hours(1.7);
  assert.equal(s.home.parts.snowman.value, 0, 'gone');
  assert.equal(s.nav.obstacleOn('snowman'), false);
  s.setState('snowman', 2);
  assert.equal(s.states.snowmanMelt, 0); assert.equal(g.scale.y, 1);
});

test('snow lies on the bare branches in winter when the ground is white; none in summer or without snow', async () => {
  const s = await make({ timeOfDay: 11 });
  const snow = () => s.home.items.tree_1.group.getObjectByName('branchSnow:tree_1').visible;
  s.setSeason('winter', { instant: true });
  run(s, 0.2);
  assert.equal(snow(), false, 'no snow on the ground yet');
  s.setWeather({ kind: 'snow', intensity: 0.8, cover: 0.9, instant: true });
  run(s, 0.2);
  assert.equal(snow(), true);
  assert.equal(s.seasons.state.branchSnow, true);
  s.setSeason('summer', { instant: true });
  run(s, 0.2);
  assert.equal(snow(), false, 'no bare branches in summer');
});

test('the snowman and the standing wheat are in the way only while they stand', async () => {
  const s = await make();
  const sm = s.home.items.snowman.at; const wf = s.home.items.wheatField.at;
  assert.equal(s.nav.blocked(sm[0], sm[1]), false, 'no snowman yet: free');
  s.setState('snowman', 1);
  assert.equal(s.nav.blocked(sm[0], sm[1]), true);
  s.setState('snowman', 0);
  assert.equal(s.nav.blocked(sm[0], sm[1]), false);
  s.setState('wheat', 1);
  assert.equal(s.nav.blocked(wf[0], wf[1]), true, 'ripe wheat');
  s.setState('wheat', 4);
  assert.equal(s.nav.blocked(wf[0], wf[1]), false, 'stubble: she walks across');
  const p = s.nav.path(s.spots.wheatField.x, s.spots.wheatField.z, wf[0], wf[1] + 0.8);
  assert.ok(p && p.length <= 3, 'straight over the stubble');
});
