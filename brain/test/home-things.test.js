// (brain-decide, bổ sung: the home's things) The page's first state carries every thing of the home (the private Sở Thú
// yard + the new main house) as state.things [{id, kind, spot, acts}] (docs/HOME-THINGS.md; until the page's list
// lands, the act contract of the PR comment: life_swing, life_carousel, life_seesaw, life_rock_chair, sit_window,
// life_telescope, life_treehouse + sit_chair). Here a fake list by that contract, sent the way the page sends it:
//  - every thing has a use (its acts, or a look at it there): the play job reaches every one;
//  - the new acts are real acts (the trees' check), and a plan with one needs its thing (no swing: refused);
//  - "đi xích đu đi" / "chơi vòng ngựa nha": to the thing, its act (code, no model); a thing the home has not: said so,
//    nothing made up; the model's skill list holds exactly the page's things.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { HOME_THINGS, FAKE_THINGS, MAP } from './home-things-data.js';
import { liveThings, pickThing, thingAsk, THING_ACTS } from '../src/bt/things.js';
import { checkPlan, skillList } from '../src/bt/skills.js';

const AFTERNOON = new Date(2026, 11, 19, 14, 0, 0).getTime();

async function setup({ things = FAKE_THINGS, start = AFTERNOON, job = 'read', mind = true } = {}) {
  let m = null;
  const sim = makeSim({ layer: 'bt', start, mind: mind ? (cfg) => (m = new CostedMind(cfg)) : null });
  const L = sim.brain.bt;
  await sim.start();
  sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: 'clear', spot: 'porch', people: [], spots: MAP(), things });
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id: job, score: 1 }], null);
  await sim.advance(90_000, () => L.job?.id === job);
  await sim.advance(12_000);
  return { sim, L, mind: m };
}

test('every thing of the page (HOME-THINGS.md) has a use: the play job, a job of hers, or a stop on the walk', async () => {
  assert.ok(HOME_THINGS.length >= 30, `the table read: ${HOME_THINGS.length}`);
  const { L } = await setup();
  const live = liveThings(L);
  assert.equal(live.length, FAKE_THINGS.length, 'every thing the page sent');
  const by = (u) => live.filter((t) => t.use === u);
  // play: the toys and the seats of rest; the play job reaches every one (the least recently played first)
  assert.deepEqual(by('play').map((t) => t.kind).sort(), ['carousel', 'rocker', 'seesaw', 'swing', 'telescope', 'treehouse', 'windowSeat'].sort());
  const played = new Set(); for (let i = 0; i < by('play').length; i += 1) { const t = pickThing(L, { use: 'play' }); played.add(t.id); assert.ok(THING_ACTS.has(t.act), `${t.kind}: ${t.act}`); }
  assert.equal(played.size, by('play').length);
  // job: a tree of hers goes to its spot (the stove, the coop, the beehive…)
  for (const t of by('job')) assert.ok(L.treeSpots().has(L.spotOf(t.spot)), `${t.kind}: a job goes to ${t.spot}`);
  // visit: no job of hers goes there: a stop on the walk (its own act, or a look where the act is kitchen or field work)
  const visited = new Map(); for (let i = 0; i < by('visit').length; i += 1) { const t = pickThing(L, { use: 'visit' }); visited.set(t.id, t.act); }
  assert.equal(visited.size, by('visit').length, `every visit thing: ${[...visited.keys()]}`);
  for (const [id, a] of visited) assert.ok(a === 'home_look' || L.vocab.actOk(a) || L.cfg.postures.includes(a), `${id}: ${a}`);
  assert.equal(by('play').length + by('job').length + by('visit').length, live.length, 'every thing has one');
  t_diag(live);
  // not her acts: dropped (fishing, splash_water); no acts: a look
  assert.deepEqual(live.find((t) => t.kind === 'jetty').acts, []);
  assert.deepEqual(live.find((t) => t.kind === 'fountain').acts, []);
  for (const a of THING_ACTS) assert.ok(L.vocab.actOk(a) || L.cfg.postures.includes(a), `${a}: a real act`);
  assert.deepEqual(L.problems, [], 'the trees check (the new acts, {thingSpot})');
  // the model's skill list: exactly the page's things; the play acts only for things there are
  const sk = skillList(L);
  assert.deepEqual(sk.things.map((t) => t.id).sort(), FAKE_THINGS.map((t) => t.id).sort());
  assert.ok(sk.acts.some((a) => a.name === 'life_swing') && sk.acts.some((a) => a.name === 'sit_window'));
});
let diag = null;
const t_diag = (live) => { diag = ['play', 'job', 'visit'].map((u) => `${u}: ${live.filter((t) => t.use === u).map((t) => t.kind).join(' ')}`).join(' · '); };
test('(the uses)', (t) => { if (diag) t.diagnostic(diag); });

test('a plan with a thing act needs the thing (she goes to it first); no such thing: refused', async () => {
  const { L } = await setup({ things: FAKE_THINGS.filter((t) => t.kind !== 'carousel') });
  const p = checkPlan({ can: true, steps: [{ act: 'life_swing', sec: 10 }] }, { layer: L });
  assert.ok(p.ok); assert.deepEqual(p.plan.steps.map((s) => s.go || s.act), ['swing', 'life_swing'], 'to the swing first');
  assert.equal(checkPlan({ can: true, steps: [{ act: 'life_carousel', sec: 10 }] }, { layer: L }).ok, false, 'no carousel at home');
  assert.ok(!skillList(L).acts.some((a) => a.name === 'life_carousel'), 'not offered to the model either');
});

test('the play job: an afternoon in the yard, every thing used over a few plays; no things, or no acts from the page: no play job', async () => {
  const { sim, L } = await setup({ job: 'play' });
  assert.equal(L.job?.id, 'play');
  const t0 = sim.now();
  await sim.advance(4 * 60_000, () => !L.job || L.job.id !== 'play');
  const c = sim.cmds(t0);
  const acts = new Set(c.filter((x) => x.op === 'act').map((x) => x.name));
  const used = [...acts].filter((a) => THING_ACTS.has(a));
  assert.ok(used.length >= 4, `thing acts played: ${used}`);
  assert.ok(c.filter((x) => x.op === 'goto').length >= 4, 'she walks between them');
  // no things from the page: the play job is never chosen
  const none = await setup({ things: [] });
  assert.ok(!none.L.candidates(none.sim.now()).some((x) => x.id === 'play'));
  // the page of today (describe(): things with no acts, its stage has no life_swing yet): no play job, no thing act
  const old = await setup({ things: FAKE_THINGS.map(({ acts, ...t }) => t) });
  assert.ok(!old.L.candidates(old.sim.now()).some((x) => x.id === 'play'));
  assert.ok(liveThings(old.L).every((t) => !t.acts.length && t.use !== 'play'), 'no play: only looks and jobs');
  assert.equal(checkPlan({ can: true, steps: [{ act: 'life_swing', sec: 8 }] }, { layer: old.L }).ok, false);
});

test('"đi xích đu đi", "chơi vòng ngựa nha", "lên nhà cây đi": to the thing, its act; a thing not there: said so', async () => {
  assert.equal(thingAsk('đi xích đu đi')?.kinds[0], 'swing');
  assert.equal(thingAsk('Nana ơi chơi vòng ngựa nha')?.kinds[0], 'carousel');
  assert.equal(thingAsk('ngồi ghế bập bênh đi')?.kinds[0], 'rocker');
  assert.equal(thingAsk('chơi bập bênh đi')?.kinds[0], 'seesaw');
  assert.equal(thingAsk('xích đu đẹp ghê'), null, 'not an ask');
  for (const [text, act, spot] of [['đi xích đu đi', 'life_swing', 'swing'], ['chơi vòng ngựa nha', 'life_carousel', 'carousel'], ['lên nhà cây đi', 'life_treehouse', 'treehouse']]) {
    const { sim, L, mind } = await setup();
    const n0 = mind.calls?.length ?? 0;
    const t0 = sim.now(); sim.chat('Bin', text);
    await sim.advance(45_000);
    const c = sim.cmds(t0);
    assert.ok(c.some((x) => x.op === 'goto' && x.spot === spot) && c.some((x) => x.op === 'act' && x.name === act), `${text}: ${c.filter((x) => x.op !== 'say').map((x) => x.name || x.spot || x.kind).join(',')}`);
    assert.ok(c.some((x) => x.op === 'say' && /Bin/.test(x.text)), `${text}: a line with the name`);
    assert.ok(c.find((x) => x.op === 'sticker' || x.op === 'face' || /^sticker_/.test(x.name || '')).at - t0 <= 2000, 'a reflex at once');
    assert.equal(L.director.last?.source, 'code', 'the code\'s own skill (no model)');
    void n0;
  }
  // no carousel at home, no model: the code's line, no carousel act, nothing made up
  const { sim, L } = await setup({ things: FAKE_THINGS.filter((t) => t.kind !== 'carousel'), mind: false });
  const t0 = sim.now(); sim.chat('Mây', 'chơi vòng ngựa đi');
  await sim.advance(20_000);
  const c = sim.cmds(t0);
  assert.ok(!c.some((x) => x.name === 'life_carousel'));
  assert.ok(c.some((x) => x.op === 'say' && /vòng ngựa/.test(x.text) && /Mây/.test(x.text) && /(chưa có|không có)/.test(x.text)), c.filter((x) => x.op === 'say').map((x) => x.text).join(' | '));
  void L;
});

test('the read job on the rocking chair rocks it', async () => {
  const { sim, L } = await setup({ job: 'read' });
  const t0 = sim.now();
  await sim.advance(5 * 60_000, () => !L.job || L.job.id !== 'read');
  assert.ok(sim.cmds(t0).some((x) => x.op === 'act' && x.name === 'life_rock_chair'), 'rocking while reading at the rocker');
});

test('the things no job of hers uses: the walk stops by them; the stargazing uses the telescope thing', async () => {
  const { sim, L } = await setup({ job: 'walk' });
  const t0 = sim.now();
  await sim.advance(5 * 60_000, () => !L.job || L.job.id !== 'walk');
  const gotos = sim.cmds(t0).filter((x) => x.op === 'goto').map((x) => x.spot);
  const visit = liveThings(L).filter((t) => t.use === 'visit').map((t) => L.spotOf(t.spot));
  assert.ok(visit.some((s) => gotos.includes(s)), `a visit thing on the walk: ${gotos} (visit: ${visit})`);
  const night = await setup({ job: 'stargaze', start: new Date(2026, 11, 19, 20, 30, 0).getTime() });
  const t1 = night.sim.now();
  await night.sim.advance(5 * 60_000, () => !night.L.job || night.L.job.id !== 'stargaze');
  assert.ok(night.sim.cmds(t1).some((x) => x.op === 'act' && x.name === 'life_telescope'), `the telescope thing: ${night.L.job?.id} ${night.sim.cmds(t1).filter((x) => x.op === 'act' || x.op === 'goto').map((x) => x.name || x.spot).join(',')}`);
});
