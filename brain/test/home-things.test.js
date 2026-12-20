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
import { HOMESTEAD_SPOTS, spotXZ } from '../src/scene/vocab.js';
import { liveThings, pickThing, thingAsk, THING_ACTS } from '../src/bt/things.js';
import { checkPlan, skillList } from '../src/bt/skills.js';

export const FAKE_THINGS = [
  { id: 'swing1', kind: 'swing', spot: 'swing', acts: ['life_swing'] },
  { id: 'carousel1', kind: 'carousel', spot: 'carousel', acts: ['life_carousel'] },
  { id: 'seesaw1', kind: 'seesaw', spot: 'seesaw', acts: ['life_seesaw'] },
  { id: 'rocker1', kind: 'rocker', spot: 'rocker', acts: ['life_rock_chair', 'sit_chair'] },
  { id: 'window1', kind: 'windowSeat', spot: 'windowSeat', acts: ['sit_window'] },
  { id: 'telescope1', kind: 'telescope', spot: 'telescope', acts: ['life_telescope'] },
  { id: 'tree1', kind: 'treehouse', spot: 'treehouse', acts: ['life_treehouse'] },
  { id: 'bench1', kind: 'bench', spot: 'bench', acts: ['sit_chair'] },
  { id: 'well1', kind: 'well', spot: 'well', acts: [] },
  { id: 'coop1', kind: 'coop', spot: 'coop' },
  { id: 'fountain1', kind: 'fountain', spot: 'pond', acts: ['splash_water'] }, // (a kind she does not know, an act that is not hers)
];
const MAP = () => {
  const spots = {};
  for (const n of HOMESTEAD_SPOTS) spots[n] = spotXZ(n);
  Object.assign(spots, { carousel: [14, 6], seesaw: [12, 9], windowSeat: [1.5, -3] });
  return spots;
};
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

test('every thing of the page has a use; the model is told exactly the page\'s things', async () => {
  const { L } = await setup();
  const live = liveThings(L);
  assert.equal(live.length, FAKE_THINGS.length, 'every thing the page sent');
  for (const t of live) assert.ok(t.acts.length || t.look, `${t.kind}: a use`);
  assert.deepEqual(live.find((t) => t.kind === 'fountain').acts, [], 'not her act: not used (a look instead)');
  assert.deepEqual(live.find((t) => t.kind === 'coop').acts, [], 'no acts given, none of hers: a look');
  for (const a of THING_ACTS) assert.ok(L.vocab.actOk(a) || L.cfg.postures.includes(a), `${a}: a real act`);
  assert.deepEqual(L.problems, [], 'the trees check (the new acts, {thingSpot})');
  // the play job's PickThing reaches every thing (the least recently used first)
  const seen = new Set();
  for (let i = 0; i < FAKE_THINGS.length; i += 1) seen.add(pickThing(L).id);
  assert.equal(seen.size, FAKE_THINGS.length, `every thing in one round (${[...seen]})`);
  // the model's skill list: the page's things, and the thing acts only for things there are
  const sk = skillList(L);
  assert.deepEqual(sk.things.map((t) => t.id).sort(), FAKE_THINGS.map((t) => t.id).sort());
  assert.ok(sk.acts.some((a) => a.name === 'life_swing') && sk.acts.some((a) => a.name === 'sit_window'));
});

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
  assert.ok(liveThings(old.L).every((t) => !t.acts.length), 'only looks');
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
    assert.ok(c.find((x) => x.op === 'sticker' || x.op === 'face').at - t0 <= 2000, 'a reflex at once');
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

test('the things with no act of hers: the walk stops by them (a look); the stargazing uses the telescope thing', async () => {
  const { sim, L } = await setup({ job: 'walk' });
  const t0 = sim.now();
  await sim.advance(5 * 60_000, () => !L.job || L.job.id !== 'walk');
  const gotos = sim.cmds(t0).filter((x) => x.op === 'goto').map((x) => x.spot);
  assert.ok(['well', 'coop', 'pond'].some((s) => gotos.includes(s)), `a look-only thing on the walk: ${gotos}`);
  const night = await setup({ job: 'stargaze', start: new Date(2026, 11, 19, 20, 30, 0).getTime() });
  const t1 = night.sim.now();
  await night.sim.advance(5 * 60_000, () => !night.L.job || night.L.job.id !== 'stargaze');
  assert.ok(night.sim.cmds(t1).some((x) => x.op === 'act' && x.name === 'life_telescope'), `the telescope thing: ${night.L.job?.id} ${night.sim.cmds(t1).filter((x) => x.op === 'act' || x.op === 'goto').map((x) => x.name || x.spot).join(',')}`);
});
