// (incidents, docs/INCIDENTS-NOP.md) the small surprises: the conditions (hours, weather, snow on the ground, the animals
// awake, the 'after' ones), the caps and the gaps (never two within 30 min, 4-8 a day), never while she sleeps or answers the
// chat, the chat that helps (thanked by name), the records and the diary, the fish catch (dawn / dusk, the streak reset),
// the snowman (only with snow, kept, melts), the page op `incident`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { whyNotIncident, incidentPlan } from '../src/bt/live/incidents.js';
import { makeCmd, CMD_OPS, OPTIONAL_OPS, INCIDENT_KINDS } from '../src/protocol.js';

const VN = (d, h, mi = 0) => Date.UTC(2027, 0, d, h - 7, mi);
const mk = async (h = 10, over = {}, { seed = 5, cover = null, weather = 'clear', slots = false } = {}) => {
  const sim = makeSim({ layer: 'bt', seed, stepMs: 500, weather, start: VN(6, h), cfgOverrides: { live: { enabled: true }, ...over } });
  if (cover != null) sim.cover = cover;
  await sim.start();
  if (!slots) sim.brain.bt.live.incidents.mem().slots = 99; // (the day's slots off: the test starts its own)
  await sim.advance(30e3); return sim;
};
const ops = (sim, t0, kind = null) => sim.cmds(t0).filter((c) => c.op === 'incident' && (!kind || c.kind === kind));
const until = async (sim, I, ms = 5 * 60e3) => { await sim.advance(ms, () => !I.cur || !sim.brain.bt.side.request.includes(I.cur)); };

test('conditions: hours, weather, snow on the ground, the animals awake (dog and cat always), the cap, the gap; the day plan', async () => {
  const sim = await mk();
  const I = sim.brain.bt.live.incidents; const D = I.D.incidents;
  const base = { hour: 10, weather: 'clear', ground: null, season: 'winter', today: 0, sinceMin: Infinity };
  assert.equal(whyNotIncident(D.hens_escape, base), null);
  assert.equal(whyNotIncident(D.hens_escape, { ...base, hour: 22 }), 'hours');
  assert.equal(whyNotIncident(D.hens_escape, { ...base, weather: 'rain' }), 'weather', 'the hens stay in when it rains');
  assert.equal(whyNotIncident({ ...D.hens_escape, hours: [0, 24] }, { ...base, hour: 22 }), 'animals', 'the hens sleep at night');
  assert.equal(whyNotIncident({ ...D.dog_butterfly, hours: [0, 24] }, { ...base, hour: 22 }), null, 'the dog is always around');
  assert.equal(whyNotIncident(D.duck_parade, { ...base, weather: 'rain' }), null, 'ducks love the rain');
  assert.equal(whyNotIncident(D.snowman, base), 'ground', 'no snowman without snow');
  assert.equal(whyNotIncident(D.snowman, { ...base, ground: 'snow' }), null);
  assert.equal(whyNotIncident(D.hens_escape, { ...base, today: D.hens_escape.perDay }), 'cap');
  assert.equal(whyNotIncident(D.hens_escape, { ...base, sinceMin: D.hens_escape.gapMin - 1 }), 'gap');
  // the slots: 4-6 a day, inside the hours, in order, a different plan another day
  for (let day = 0; day < 40; day += 1) {
    const p = incidentPlan(day, I.D);
    assert.ok(p.length >= I.D.perDay[0] && p.length <= I.D.perDay[1], `${p.length}`);
    assert.ok(p.every((h, i) => h >= I.D.hours[0] && h < I.D.hours[1] && (i === 0 || h > p[i - 1])));
  }
  assert.notDeepEqual(incidentPlan(1, I.D), incidentPlan(2, I.D));
  // a slot never picks an 'after' one (cow_kick) nor the snowman on a green yard
  for (let i = 0; i < 300; i += 1) { const k = I.choose(sim.now()); assert.ok(k && k !== 'cow_kick' && k !== 'snowman', k); }
  // cow_kick comes with milking (a farm-cow run once it has gone atSec, or its end), with its chance, within its window
  I.D.incidents.cow_kick.chance = 1;
  const L = sim.brain.bt;
  L.journal(sim.now(), { kind: 'job_end', job: 'farm-sheep', result: 'done' });
  assert.equal(I.pending.length, 0, 'not after another job');
  L.journal(sim.now(), { kind: 'job_end', job: 'farm-cow', result: 'failed' });
  assert.equal(I.pending.length, 0, 'not after a failed milking');
  L.journal(sim.now(), { kind: 'job_end', job: 'farm-cow', result: 'done' });
  assert.equal(I.pending.length, 1);
  I.pending = [];
  // during the milking: she milks (the job), the cow kicks while she is at it
  const cow = L.jobs.find((j) => j.id === 'farm-cow');
  const t0 = sim.now();
  L.decision.ready = { entry: cow, topic: null, title: null, open: null, close: null, why: 'test', source: 'code', requestedBy: null, ending: null };
  if (L.job) L.job.wrap = 'test';
  await sim.advance(5 * 60e3, () => ops(sim, t0, 'cow_kick').length > 0);
  const kick = ops(sim, t0, 'cow_kick').find((c) => c.phase === 'start');
  assert.ok(kick, `the kick while milking (job ${L.job?.id}, blocked ${I.blocked(sim.now())})`);
  const run = [...L.history.rows, ...(L.job ? [{ id: L.job.id, at: L.job.startedAt, end: Infinity }] : [])].find((r) => r.id === 'farm-cow' && r.at <= kick.at);
  assert.ok(run, 'it comes with a milking');
  I.D.incidents.cow_kick.chance = 0.4;
});

test('caps and gaps: a real day gives 4-8, never two within 30 min, each kind within its daily cap; blocked by the gap and the cap', async () => {
  const sim = await mk(6, {}, { seed: 2, slots: true });
  const L = sim.brain.bt; const I = L.live.incidents;
  for (let m = 0; m < 17 * 60; m += 1) await sim.advance(60e3);
  const log = I.log.filter((x) => x.kind !== 'fish_catch');
  assert.ok(log.length >= 4 && log.length <= 8, `${log.length} incidents`);
  for (let i = 1; i < log.length; i += 1) assert.ok(log[i].at - log[i - 1].at >= 30 * 60e3, 'never two within 30 min');
  const by = {}; for (const x of log) by[x.kind] = (by[x.kind] || 0) + 1;
  for (const [k, n] of Object.entries(by)) assert.ok(n <= I.def(k).perDay, `${k} ${n}`);
  // the gates themselves
  const M = I.mem(); const now = sim.now();
  const saved = { ...M };
  M.lastAt = now - 10 * 60e3; assert.equal(I.blocked(now), 'gap');
  M.lastAt = -1e15; M.n = I.D.maxPerDay; assert.equal(I.blocked(now), 'cap');
  Object.assign(M, saved);
});

test('never while she sleeps or answers the chat: a slot waits for a quiet moment', async () => {
  const sim = await mk(9, {}, { slots: true });
  const L = sim.brain.bt; const I = L.live.incidents;
  await sim.advance(40 * 60e3); // (a slot due at boot fires first)
  const M = I.mem(); M.lastAt = -1e15; M.slots = 0; // (every slot of the day due from now on)
  // a viewer line: not within quietSec of it
  sim.chat('Bin', 'Nana ơi hôm nay vui không');
  await sim.advance(2000);
  assert.ok(['chat', 'answering'].includes(I.blocked(sim.now())), I.blocked(sim.now()));
  L.answering = { at: sim.now() }; L.live.lastChatAt = sim.now() - 600e3;
  assert.equal(I.blocked(sim.now()), 'answering');
  L.answering = null;
  // a chatty hour at a slot: nothing starts while lines keep coming
  const t0 = sim.now(); const n0 = I.log.length;
  for (let s = 0; s < 40; s += 1) { sim.chat(['Bin', 'Mai', 'Lan'][s % 3], `chào Nana lần ${s}`); await sim.advance(30e3); }
  assert.equal(I.log.length, n0, 'nothing while the chat talks to her');
  assert.equal(ops(sim, t0).length, 0);
  // asleep: blocked, and a real night start nothing
  const night = await mk(23, {}, { seed: 4 });
  const N = night.brain.bt; const J = N.live.incidents;
  await night.advance(90 * 60e3, () => N.asleep());
  assert.ok(N.asleep());
  assert.equal(J.blocked(night.now()), 'asleep');
  J.D.fish.base = 1; J.D.fish.notHours = null;
  N.journal(night.now(), { kind: 'job_end', job: 'fish-night', result: 'done' });
  assert.ok(!J.log.some((x) => x.kind === 'fish_catch'), 'no catch while asleep');
});

test('the chat helps: she asks, the first viewer with the word is thanked by name; other lines are not taken; nobody: she copes', async () => {
  const sim = await mk(10);
  const L = sim.brain.bt; const I = L.live.incidents;
  I.D.incidents.hens_escape.askChance = 1;
  const t0 = sim.now();
  I.start('hens_escape', t0);
  await sim.advance(40e3, () => !!I.ask);
  assert.ok(I.ask, 'she asks');
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /cluck|cục tác/i.test(`${c.en} ${c.text}`)), 'the word to type is said');
  assert.equal(I.onChat('Mai', 'hôm nay trời đẹp', sim.now()), false, 'an unrelated line is not the answer');
  sim.chat('Bin', 'cluck cluck!');
  sim.chat('Lan', 'cục tác!');
  await until(sim, I);
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /Bin/.test(c.text)), 'Bin is thanked');
  assert.ok(!sim.cmds(t0).some((c) => c.op === 'say' && /Lan/.test(c.text) && /cứu|Nhờ|Cảm ơn Lan/.test(c.text)), 'only the first is thanked');
  assert.equal(I.stats.helped, 1);
  // an unsafe name is not said
  await sim.advance(31 * 60e3);
  I.D.incidents.cat_roof.askChance = 1; I.mem().lastBy.cat_roof = -1e15;
  const t1 = sim.now();
  I.start('cat_roof', t1);
  await sim.advance(40e3, () => !!I.ask);
  sim.chat('0912345678', 'meo meo');
  await until(sim, I);
  assert.ok(!sim.cmds(t1).some((c) => c.op === 'say' && /0912345678/.test(c.text)), 'a phone number is never said');
  // nobody answers: the 'nobody' line and the show goes on
  await sim.advance(31 * 60e3);
  I.D.incidents.dog_butterfly.askChance = 1;
  const t2 = sim.now();
  I.start('dog_butterfly', t2);
  await until(sim, I, 3 * 60e3);
  assert.ok(ops(sim, t2, 'dog_butterfly').some((c) => c.phase === 'end'), 'the show ends without help');
  assert.equal(I.ask, null);
});

test('records and diary: each incident counts; tonight\'s diary tells them ("gà xổng chuồng 2 lần") and names the helpers', async () => {
  const sim = await mk(10);
  const L = sim.brain.bt; const I = L.live.incidents; const R = L.live.records;
  const r0 = R.value('incidents'); const h0 = R.value('hensEscaped');
  I.start('hens_escape', sim.now()); await until(sim, I);
  I.start('hens_escape', sim.now()); await until(sim, I);
  I.start('cat_roof', sim.now()); await until(sim, I);
  assert.equal(R.value('incidents'), r0 + 3);
  assert.equal(R.value('hensEscaped'), h0 + 2);
  L.journal(sim.now(), { kind: 'incident_help', what: 'hens_escape', who: 'Bin' });
  const lines = L.live.diary.build();
  const inc = lines.find((l) => l.kind === 'incidents');
  assert.ok(inc, lines.map((l) => l.vi).join(' / '));
  assert.match(inc.vi, /gà xổng chuồng 2 lần/);
  assert.match(inc.en, /hens escaped twice/);
  assert.match(inc.vi, /mèo kẹt trên mái/);
  assert.match(inc.en, /Bin/);
  // the line alone: 1 time says no number, 3 times says 3
  assert.equal(I.diaryLine({ cow_kick: 1 }, [], (l) => l[0]).vi, 'Hôm nay bò đá đổ xô sữa.');
  assert.match(I.diaryLine({ cow_kick: 3 }, [], (l) => l[0]).en, /3 times/);
  assert.equal(I.diaryLine({}, []), null);
});

test('the fish catch: only a fishing that ends well, more at dawn and dusk, a size (tiny the funny one), the streak of empty days ends', async () => {
  const sim = await mk(18);
  const L = sim.brain.bt; const I = L.live.incidents; const R = L.live.records;
  assert.ok(I.fishChance(18) > I.fishChance(12) && I.fishChance(6) > I.fishChance(12), 'dawn and dusk');
  assert.ok(I.fishChance(12) < 0.2, 'rare');
  // the empty days so far
  R.streakDay('fishNoCatch', true); R.streakDay('fishNoCatch', true);
  assert.equal(R.value('fishNoCatch'), 2);
  I.D.fish.base = 1;
  L.journal(sim.now(), { kind: 'job_end', job: 'fish', result: 'wrapped' });
  assert.equal(I.stats.fish, 0, 'a fishing cut short catches nothing');
  const t0 = sim.now(); const f0 = R.value('fishCaught');
  L.journal(sim.now(), { kind: 'job_end', job: 'fish', result: 'done' });
  assert.equal(I.stats.fish, 1);
  await until(sim, I);
  const o = ops(sim, t0, 'fish_catch');
  assert.ok(o.length && o.every((c) => ['tiny', 'small', 'big'].includes(c.size)), JSON.stringify(o));
  assert.equal(R.value('fishNoCatch'), 0, 'the streak ends');
  assert.equal(R.value('fishCaught'), f0 + 1);
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say'), 'a proud or funny line');
  // the sizes: tiny the most
  const n = { tiny: 0, small: 0, big: 0 }; for (let i = 0; i < 600; i += 1) n[I.fishSize()] += 1;
  assert.ok(n.tiny > n.small && n.small > n.big && n.big > 0, JSON.stringify(n));
  // a catch does not use the day's incident count nor the 30-min gap
  assert.ok(I.log.find((x) => x.kind === 'fish_catch') && I.mem().n === 0);
});

test('the snowman: only with snow on the ground; built in 3 steps at its spot, kept (memory, the page on hello), melts when the snow is gone', async () => {
  const sim = await mk(10, {}, { cover: 0.8 });
  const L = sim.brain.bt; const I = L.live.incidents;
  assert.equal(L.ground(), 'snow');
  let seen = false; for (let i = 0; i < 300 && !seen; i += 1) seen = I.choose(sim.now()) === 'snowman';
  assert.ok(seen, 'the snowman can come with snow on the ground');
  const t0 = sim.now();
  I.start('snowman', t0);
  await until(sim, I, 4 * 60e3);
  const steps = ops(sim, t0, 'snowman').map((c) => c.step);
  assert.deepEqual(steps, [1, 2, 3]);
  const s = L.b.memory.meta.liveSnowman;
  assert.equal(s.step, 3); assert.ok(s.spot);
  assert.ok(ops(sim, t0, 'snowman').every((c) => c.spot === s.spot));
  assert.equal(I.choose(sim.now()) === 'snowman', false, 'one at a time');
  // the page reloads: it gets the snowman back
  const t1 = sim.now(); I.onHello(t1); await sim.advance(1000);
  assert.ok(ops(sim, t1, 'snowman').some((c) => c.step === 3 && c.spot === s.spot));
  // the snow goes: it melts after meltMin
  sim.cover = 0;
  const t2 = sim.now();
  await sim.advance(10 * 60e3);
  assert.equal(L.b.memory.meta.liveSnowman.step, 3, 'not at once');
  await sim.advance(40 * 60e3, () => L.b.memory.meta.liveSnowman.step === 0);
  assert.ok(ops(sim, t2, 'snowman').some((c) => c.phase === 'end' && c.step === 0));
  // the snowman job of falling snow counts as one too (no second snowman that day)
  const sim2 = await mk(10, {}, { cover: 0.8 });
  const J = sim2.brain.bt.live.incidents;
  sim2.brain.bt.journal(sim2.now(), { kind: 'job_end', job: 'snowman', result: 'done' });
  assert.equal(sim2.brain.bt.b.memory.meta.liveSnowman.step, 3);
  for (let i = 0; i < 200; i += 1) assert.notEqual(J.choose(sim2.now()), 'snowman');
});

test('the page op incident: optional for an old page, values cleaned; every kind sends start and end', async () => {
  assert.ok(CMD_OPS.includes('incident') && OPTIONAL_OPS.includes('incident'));
  const c = makeCmd('incident', { kind: 'hens_escape', phase: 'start', n: 9, i: -2, step: 7, sec: 99, size: 'huge', what: 'rm -rf', spot: 'coop<script>' });
  assert.deepEqual([c.kind, c.phase, c.n, c.i, c.step, c.sec, c.size, c.what, c.spot], ['hens_escape', 'start', 5, 0, 3, 30, undefined, undefined, 'coopscript']);
  assert.equal(makeCmd('incident', { kind: 'cat_roof', phase: 'boom' }).phase, 'start');
  assert.throws(() => makeCmd('incident', { kind: 'dragon' }));
  const sim = await mk(10, {}, { cover: 0.8 });
  const I = sim.brain.bt.live.incidents;
  for (const k of INCIDENT_KINDS) {
    const t0 = sim.now();
    I.start(k, t0, k === 'fish_catch' ? { size: 'tiny', counted: false } : {});
    await until(sim, I, 4 * 60e3);
    const o = ops(sim, t0, k);
    assert.ok(o.some((x) => x.phase === 'start' || (k === 'snowman' && x.step === 1)), `${k} starts`);
    assert.ok(o.some((x) => x.phase === 'end' || (k === 'snowman' && x.step === 3)), `${k} ends`);
    assert.ok(sim.cmds(t0).some((x) => x.op === 'say' && x.en), `${k}: an English line`);
    await sim.advance(5000);
  }
});

test('a viewer first: a viewer\'s request that comes during a surprise cuts it short (the page closes it), then hers plays', async () => {
  const sim = await mk(10);
  const L = sim.brain.bt; const I = L.live.incidents;
  const t0 = sim.now();
  I.start('duck_parade', t0);
  await sim.advance(4000);
  assert.ok(L.side.request.includes(I.cur));
  L.side.request.push({ tree: 'perform', act: 'life_dance', who: 'Bin', title: 'Nhảy cho Bin', at: sim.now() });
  await sim.advance(2000);
  assert.equal(I.cur, null);
  assert.ok(ops(sim, t0, 'duck_parade').some((c) => c.phase === 'end'), 'the page closes the parade');
  assert.equal(L.side.request[0]?.tree, 'perform', 'the viewer\'s dance next');
  assert.equal(I.stats.cut, 1);
});
