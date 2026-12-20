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
import { placeFit, placeInfo, nowOf, ANIMALS, animalAsleep } from '../src/bt/places.js';

const AFTERNOON = new Date(2026, 11, 19, 14, 0, 0).getTime();

async function setup({ things = FAKE_THINGS, start = AFTERNOON, job = 'read', mind = true, cfgOverrides = {} } = {}) {
  let m = null;
  const sim = makeSim({ layer: 'bt', start, mind: mind ? (cfg) => (m = new CostedMind(cfg)) : null, cfgOverrides });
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
  // (brain-home) only what fits now (14:00: the lamp, lit from the evening, waits)
  const fits = by('visit').filter((t) => placeFit(t.kind, nowOf(L)) > 0);
  assert.ok(fits.length >= by('visit').length - 3 && fits.length < by('visit').length, `the lamps wait: ${fits.length} of ${by('visit').length}`);
  const visited = new Map(); for (let i = 0; i < fits.length; i += 1) { const t = pickThing(L, { use: 'visit' }); visited.set(t.id, t.act); }
  assert.equal(visited.size, fits.length, `every visit thing that fits now: ${[...visited.keys()]}`);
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
  assert.ok(c.some((x) => x.op === 'say' && /vòng ngựa/.test(x.text) && /Mây/.test(x.text) && /(chưa có|không có)/i.test(x.text)), c.filter((x) => x.op === 'say').map((x) => x.text).join(' | '));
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

// ---------- (brain-home) places.js: what she knows of each place and animal, and when it fits ----------
const NIGHT = new Date(2026, 11, 19, 23, 0, 0).getTime();
const MORNING = new Date(2026, 11, 19, 8, 0, 0).getTime();
test('the play area fits by day in dry weather, never at night or in rain or snow; the porch rocker stays for a rainy chill', async () => {
  const d = { hour: 15, rain: false, snow: false, night: false, season: 'autumn' };
  assert.equal(placeFit('swing', d), 2); assert.equal(placeFit('swing', d, 'play'), 3);
  assert.equal(placeFit('swing', { ...d, hour: 23, night: true }), 0);
  assert.equal(placeFit('carousel', { ...d, rain: true }), 0);
  assert.equal(placeFit('treehouse', { ...d, snow: true }), 0);
  assert.equal(placeFit('rocker', { ...d, hour: 17, rain: true }), 2, 'a roof over the porch');
  assert.equal(placeFit('rocker', { ...d, hour: 23, night: true }), 0);
  assert.ok(placeFit('telescope', { ...d, hour: 21, night: true }) >= 2, 'the stars at night');
  assert.equal(placeFit('jetty', { ...d, hour: 10 }), 0, 'fishing is an afternoon thing');
  assert.equal(placeFit('snowman', d), 0, 'no snowman in autumn'); assert.ok(placeFit('snowman', { ...d, season: 'winter' }) > 0);
  assert.equal(placeFit('lamp', { ...d, hour: 12 }), 0); assert.ok(placeFit('lamp', { ...d, hour: 19, night: true }) > 0);
  assert.equal(placeFit('hutch', { ...d, hour: 22, night: true }), 0, 'the rabbits sleep');
  assert.ok(placeInfo('well').what.includes('giếng') && placeInfo('pond').what.includes('vịt'));
  for (const k of ['pigpen', 'cowfield', 'sheepfold', 'hutch', 'coop']) assert.ok(placeInfo(k), k);
});
test('every animal of the Zoo home is known: where, what she can do (only real acts), when they sleep; no linh thú', async () => {
  const { L } = await setup();
  assert.deepEqual(Object.keys(ANIMALS).sort(), ['capybara', 'cow', 'duck', 'hen', 'pig', 'rabbit', 'sheep']);
  const spots = new Set(Object.keys(MAP()));
  for (const [id, a] of Object.entries(ANIMALS)) {
    assert.ok(spots.has(a.where) || a.where === 'coop', `${id}: its spot ${a.where}`);
    for (const x of a.acts) assert.ok(L.vocab.actOk(x) || L.cfg.postures.includes(x) || x === 'home_look' || x === 'home_pick', `${id}: ${x} is a real act`);
    assert.ok(a.watch || a.acts.some((x) => !/^home_look$/.test(x)), `${id}: an act or marked watch`);
  }
  // (bugs 20/12 evening, owner: real work with the cow and the sheep) milking, feeding, patting are acts the page plays
  assert.ok(ANIMALS.cow.acts.includes('life_milk_cow') && ANIMALS.sheep.acts.includes('life_feed_sheep') && ANIMALS.sheep.acts.includes('life_pat_sheep') && ANIMALS.capybara.watch, 'the cow is milked, the sheep fed and patted; the capybaras watched');
  assert.ok(!Object.values(ANIMALS).some((a) => /linh|spirit/i.test(a.name)));
  assert.ok(animalAsleep(23) && animalAsleep(4) && !animalAsleep(12));
  const sk = skillList(L);
  assert.equal(sk.animals.length, 7); assert.ok(sk.things.some((t) => t.kind === 'pigpen'), 'the pens are things');
  assert.ok(sk.things.find((t) => t.kind === 'swing').when.includes('xích đu'), 'the model is told what the swing is and when it fits');
});
test('night: no play outside (pickThing, plan check, a viewer\'s "đi xích đu đi" says why); by day the thing is used', async () => {
  const { sim, L } = await setup({ start: NIGHT, mind: false });
  assert.equal(pickThing(L, { use: 'play' })?.kind === 'swing', false);
  const t = pickThing(L, { use: 'play' }); if (t) assert.ok(['windowSeat', 'telescope'].includes(t.kind), `at night only: ${t.kind}`);
  const r = checkPlan({ can: true, steps: [{ act: 'life_swing', sec: 6 }] }, { layer: L, who: 'a', allowJob: false });
  assert.equal(r.ok, false); assert.match(r.why, /life_swing/);
  const sk = skillList(L); assert.ok(sk.things.find((x) => x.kind === 'swing').not, 'says why not now');
  const said = []; const say0 = L.say.bind(L); L.say = (text, o) => { said.push(text); return say0(text, o); };
  const info = thingAsk('đi xích đu đi'); assert.ok(info);
  assert.equal(L.director.onThing({ ev: { from: 'Lan', text: 'đi xích đu đi' }, seq: 1 }, info, sim.now?.() ?? Date.now()), true);
  assert.ok(said.length && !/chưa có|chưa đến giờ/.test(said.join(' ')), `not "chưa có": ${said.join('|')}`);
  assert.ok(sim.cmds(0).some((x) => x.op === 'act' || x.op === 'goto') || L.side.request.length, 'asked: she goes anyway (awake)');
});
const inBank = (L, key, text) => L.lines(key).some((l) => l.replace(/\{who\}/g, 'Lan').replace(/\{thing\}/g, 'xích đu') === text);
const ask = (L, sim, text = 'ra xích đu ngồi đi') => L.onChat({ ev: { from: 'Lan', text }, seq: Math.floor(Math.random() * 1e6) }, sim.now());
test('asked for the swing at 07:30 in snow: she goes, with a snow line, shorter; never "chưa đến giờ"', async () => {
  const { sim, L } = await setup({ start: new Date(2026, 11, 19, 7, 30, 0).getTime(), mind: false });
  sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: 'snow', spot: 'porch', people: [], spots: MAP(), things: FAKE_THINGS });
  const said = []; const say0 = L.say.bind(L); L.say = (text, o) => { said.push(text); return say0(text, o); };
  const t0 = sim.now();
  ask(L, sim);
  assert.ok(said.length && !/chưa đến giờ|chưa hợp/.test(said.join(' ')), said.join('|'));
  assert.ok(inBank(L, 'thing.go.snow', said[0]), `a snow line: ${said[0]}`);
  await sim.advance(60_000, () => sim.cmds(t0).some((x) => x.op === 'act' && x.name === 'life_swing'));
  const c = sim.cmds(t0);
  assert.ok(c.some((x) => x.op === 'goto') && c.some((x) => x.op === 'act' && x.name === 'life_swing'), `to the swing: ${c.map((x) => x.name || x.spot).join(',')}`);
  const sw = c.find((x) => x.op === 'act' && x.name === 'life_swing').sec; assert.ok(sw >= 45 && sw <= 90, `snow: 45-90 s, got ${sw}`);
});
test('asked for the swing at 00:05 while asleep (wakeOnChat off): the cat answers, the ask waits for her wake and then she goes', async () => {
  const { sim, L } = await setup({ job: 'sleep', start: Date.UTC(2026, 11, 20, 0 - 7 + 24, 2), mind: false, cfgOverrides: { bt: { wakeOnChat: false } } /* (the old night: chat never wakes her; the flag keeps it testable) */ });
  assert.ok(L.asleep(), 'asleep');
  const said = []; const say0 = L.say.bind(L); L.say = (text, o) => { said.push(text); return say0(text, o); };
  const t0 = sim.now();
  sim.chat('Lan', 'ra xích đu ngồi đi'); await sim.advance(12_000);
  assert.deepEqual(said, [], 'Nana herself says nothing');
  assert.ok(sim.cmds(t0).some((x) => x.op === 'pet_say' && x.who === 'cat' && /sáng mai/.test(x.text)), 'the cat answers: why, and the morning');
  assert.equal(L.b.memory.meta.thingsMorning.length, 1, 'queued for the morning');
  L.endJob('test'); sim.send({ t: 'state', place: 'home', hour: 7, weather: 'clear', spot: 'porch', people: [], spots: MAP(), things: FAKE_THINGS });
  sim.setHour?.(7);
  L.director.step(new Date(2026, 11, 20, 7, 0, 0).getTime());
  assert.equal(L.b.memory.meta.thingsMorning.length, 0);
  assert.ok(said.length && inBank(L, 'thing.later.morning', said[0]), `the morning line: ${said[0]}`);
});
test('asked for the swing while cooking: she says why, and goes after the dish', async () => {
  const { sim, L } = await setup({ job: 'cook-lunch', start: new Date(2026, 11, 19, 11, 0, 0).getTime(), mind: false });
  assert.equal(L.job?.tree, 'cook');
  const said = []; const say0 = L.say.bind(L); L.say = (text, o) => { said.push(text); return say0(text, o); };
  const t0 = sim.now();
  ask(L, sim);
  assert.ok(inBank(L, 'thing.later.cook', said[0]), `why: ${said[0]}`);
  assert.equal(L.hasSide('request'), false, 'not while the stove is on');
  await sim.advance(20 * 60_000, () => sim.cmds(t0).some((x) => x.op === 'act' && x.name === 'life_swing'));
  assert.ok(sim.cmds(t0).some((x) => x.op === 'act' && x.name === 'life_swing'), 'the swing after the cooking');
});
test('the morning: the pens are open (animals fit), the play toys wait for the late morning', async () => {
  const { L } = await setup({ start: MORNING, mind: false });
  const now = nowOf(L); assert.ok(now.hour >= 7 && now.hour < 10, `hour ${now.hour}`);
  for (const k of ['pigpen', 'cowfield', 'hutch', 'well', 'coop']) assert.ok(placeFit(k, now) >= 2, `${k} fits well in the morning`);
  assert.ok(placeFit('sheepfold', now) >= 1, 'the sheep: open, best in the evening');
  assert.equal(placeFit('swing', now), 0);
  const a = pickThing(L, { kinds: 'hutch,pigpen,cowfield,sheepfold', mood: 'watch' }); assert.ok(a, 'a pen to visit');
  assert.ok(L.jobs.some((j) => j.id === 'animals-morning') && L.jobs.some((j) => j.id === 'chill-evening'));
});
