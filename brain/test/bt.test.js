// Brain v2 (BRAIN-V2-DEV): the behaviour tree runner, the tree files, and the acting map plugged into the brain.
// Offline: virtual clock + fake body (src/scene/sim.js, layer 'bt'), no key, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Node, Tree } from '../vendor/behavior3.mjs';
import { NanaContext, readTreeDir } from '../src/bt/context.js';
import { checkTrees, walk, DAY_ACT_MAX_SEC } from '../src/bt/check.js';
import { NANA_NODES, Weighted, Shuffle, Loop } from '../src/bt/nodes.js';
import { Vocab } from '../src/scene/vocab.js';
import { makeSim, CostedMind, gameHourAt } from '../src/scene/sim.js';
import { MockMind } from '../src/mind/mock.js';
import { BRAIN_DIR } from '../src/config.js';
import { seededRandom } from '../src/util.js';
import { tmpCfg } from './helpers.js';

const TREES = path.join(BRAIN_DIR, 'trees');
const JOBS = JSON.parse(fs.readFileSync(path.join(BRAIN_DIR, 'bt-jobs.json'), 'utf8')).jobs;
const MORNING = new Date(2026, 11, 19, 9, 0, 0).getTime();
const body = (cmds) => cmds.filter((c) => ['act', 'goto', 'face', 'say'].includes(c.op));

// ---------- Nana's nodes on the Behavior3 library ----------

// A leaf for the tests: answers from a script (S/F/R, one per tick), logs ticks and aborts.
class Leaf extends Node {
  onTick(tree) {
    const k = tree.getState(this) ?? 0;
    const s = this.args.seq[Math.min(k, this.args.seq.length - 1)];
    tree.owner.log.push(`${this.args.tag}:${s}`);
    if (s === 'R') { tree.setState(this, k + 1); return 'running'; }
    return s === 'S' ? 'success' : 'failure';
  }

  onAbort(tree) { tree.owner.log.push(`${this.args.tag}:abort`); }
  static get descriptor() { return { name: 'Leaf', type: 'Action', group: ['Test'], desc: 'test', status: ['success', 'failure', 'running'] }; }
}
let nid = 0;
const n = (name, args = {}, children = [], conditions) => ({ id: String((nid += 1)), name, desc: '', args, input: [], output: [], children, ...(conditions ? { conditions } : {}) });
const leaf = (tag, seq) => n('Leaf', { tag, seq });
function testTree(root, owner) {
  const ctx = new NanaContext(new Map());
  ctx.registerNode(Leaf);
  ctx.data = new Map([['t', { version: '1.0.0', name: 't', desc: '', group: [], root }]]);
  return new Tree(ctx, owner, 't');
}

test('library: the priority Selector lets a branch with an abort-lower condition cut in, then Weighted / Shuffle / Loop (Nana\'s composites)', () => {
  let t = 0;
  let wrap = false;
  let prefetch = 0;
  const flags = { hi: false };
  const layer = { rand: seededRandom(3), now: () => t, wrapUp: () => wrap, prefetchNext: () => { prefetch += 1; }, hasSide: () => flags.hi };
  const owner = { layer, log: [] };
  // priority: the high branch (condition HasRequest, abort lower) takes over the running low branch
  const pr = testTree(n('Selector', {}, [n('Sequence', {}, [leaf('high', ['R', 'S'])], [{ abort: 'lower', root: n('HasRequest') }]), leaf('low', ['R', 'R', 'R', 'R', 'R'])]), owner);
  pr.tick(); pr.tick();
  assert.deepEqual(owner.log, ['low:R', 'low:R']);
  flags.hi = true; owner.log.length = 0;
  pr.tick();
  assert.deepEqual(owner.log, ['low:abort', 'high:R'], 'the request cut in');
  // Weighted: one child per run, never the same twice in a row with repeatFactor 0
  owner.log.length = 0;
  const w = testTree(n('Weighted', { weights: [1, 1, 1], repeatFactor: 0 }, [leaf('a', ['S']), leaf('b', ['S']), leaf('c', ['S'])]), owner);
  for (let i = 0; i < 60; i += 1) w.tick();
  assert.equal(owner.log.length, 60);
  assert.ok(owner.log.every((x, i) => i === 0 || x !== owner.log[i - 1]));
  assert.equal(new Set(owner.log).size, 3);
  // Shuffle: every child once, in a varying order
  const orders = new Set();
  const sh = testTree(n('Shuffle', {}, ['a', 'b', 'c', 'd'].map((x) => leaf(x, ['S']))), owner);
  for (let i = 0; i < 8; i += 1) { owner.log.length = 0; sh.tick(); assert.deepEqual([...owner.log].sort(), ['a:S', 'b:S', 'c:S', 'd:S']); orders.add(owner.log.join()); }
  assert.ok(orders.size > 3);
  // Loop: repeats until its minutes are up or the job must wrap up, then asks for the next job
  const lp = testTree(n('Loop', { minMin: 1, maxMin: 1 }, [leaf('x', ['S'])]), owner);
  assert.equal(lp.tick(), 'running');
  t = 30e3; assert.equal(lp.tick(), 'running');
  t = 61e3; assert.equal(lp.tick(), 'success', 'one minute is up');
  assert.equal(prefetch, 1);
  t = 70e3; assert.equal(lp.tick(), 'running');
  wrap = true; assert.equal(lp.tick(), 'success', 'wrap-up asked');
  assert.ok([Weighted, Shuffle, Loop].every((c) => NANA_NODES.includes(c)));
});

// ---------- the tree files ----------

test('tree files: Behavior3 Editor format built by the library, every node / act / spot / face real, no daytime act over 15 s, catalog ok', () => {
  const cfg = tmpCfg();
  const data = readTreeDir(TREES);
  const ctx = new NanaContext(data); // the library builds (and checks) every tree
  assert.equal(Object.keys(ctx.trees).length, data.size);
  assert.deepEqual(checkTrees(data, { cfg, vocab: new Vocab(cfg), jobs: JOBS, defs: ctx.nodeDefs }), []);
  for (const [name, raw] of data) {
    assert.ok(raw.version && raw.name === name && raw.root, `${name}: version, name, root`);
    const ids = [];
    walk(raw.root, (x) => { assert.ok(typeof x.id === 'string' && x.name && x.args && Array.isArray(x.children), `${name}: node fields`); ids.push(x.id); });
    assert.equal(new Set(ids).size, ids.length, `${name}: ids unique`);
  }
  // the editor's node list (written by scripts/bt-nodes.js) knows every node the trees use
  const defs = JSON.parse(fs.readFileSync(path.join(TREES, 'nana-nodes.b3-setting'), 'utf8')).map((d) => d.name);
  for (const raw of data.values()) walk(raw.root, (x) => assert.ok(defs.includes(x.name), `${x.name} in nana-nodes.b3-setting`));
  for (const c of NANA_NODES) assert.ok(defs.includes(c.descriptor.name), `${c.descriptor.name} described for the editor`);
  for (const tr of ['cook', 'water-garden', 'feed-hens', 'sweep-yard', 'tea', 'read', 'write-diary', 'craft', 'porch-sky', 'sleep', 'sleep-deep', 'night-wake', 'idle-house']) assert.ok(JOBS.some((j) => j.tree === tr), tr);
  // the priority order of the body branch, each branch guarded by an abort-lower condition
  const bodyBranch = data.get('nana').root.children[1].children[0];
  assert.deepEqual(bodyBranch.children.map((c) => c.desc), ['an toàn: dừng tay, nhìn quan tâm', 'chào khách', 'lời nhờ (múa, vẫy…; lúc ngủ: ngồi dậy, hẹn mai)', 'mưa khi đang làm ngoài trời: trú hiên rồi bỏ việc', 'khịa / thú', 'việc đang làm', 'bắt đầu việc đã chọn (AI Haiku hoặc code)', 'sinh hoạt nền trong lúc chờ quyết định']);
  assert.ok(bodyBranch.children.slice(0, 7).every((c) => c.conditions?.[0]?.abort === 'lower'));
  // sleeping happens in bed, inside
  const sleep = JSON.stringify(data.get('sleep'));
  assert.ok(sleep.includes('"spot":"doorInside"') && sleep.includes('"spot":"bedSide"') && !sleep.includes('"spot":"steps"'));
  // a bad file is reported, not run
  const bad = new Map([['nana', { name: 'nana', root: { id: '1', name: 'Sequence', children: [{ id: '2', name: 'Act', args: { name: 'life_fly', sec: 40 } }, { id: '3', name: 'Goto', args: { spot: 'moon' } }, { id: '4', name: 'Dance' }] } }]]);
  const p = checkTrees(bad, { cfg, vocab: new Vocab(cfg), jobs: [{ id: 'x', tree: 'nope' }], defs: ctx.nodeDefs });
  assert.equal(p.length, 5, p.join('\n'));
  assert.ok(DAY_ACT_MAX_SEC <= 15);
});

// ---------- plugged into the brain ----------

test('24 h on the game clock (16 game days): never still > 15 s awake (≤ 60 s asleep, still turning), no job twice in a row, ≥ 10 different jobs, the AI only at decision nodes', async () => {
  const start = new Date(2026, 11, 19, 6, 0, 0).getTime();
  const sim = makeSim({ layer: 'bt', gameClock: true, mind: (cfg) => new CostedMind(cfg), stepMs: 500, start });
  const L = sim.brain.bt;
  assert.ok(L, 'bt.enabled: the brain runs the trees');
  await sim.start();
  for (let h = 0; h < 24; h += 1) {
    if (h % 3 === 1) sim.chat('Bin', 'Nana đang làm gì vậy?');
    sim.weather = h === 8 ? 'rain' : 'clear';
    await sim.advance(3600e3);
  }
  const rows = L.history.rows;
  const asleep = (t) => rows.some((r) => /^sleep/.test(r.tree) && t >= r.at && t < r.end) || (L.asleep() && t >= L.job.startedAt);
  const cmds = body(sim.cmds(start));
  let day = 0; let night = 0;
  for (let i = 1; i < cmds.length; i += 1) {
    const g = cmds[i].at - cmds[i - 1].at;
    if (asleep(cmds[i - 1].at)) night = Math.max(night, g); else day = Math.max(day, g);
  }
  assert.ok(day <= 15e3, `awake: longest gap ${day / 1000} s`);
  assert.ok(night <= 60e3, `asleep: longest gap ${night / 1000} s`);
  for (let i = 1; i < rows.length; i += 1) assert.notEqual(rows[i].tree, rows[i - 1].tree, `${rows[i].title} twice in a row`);
  assert.ok(new Set(rows.map((r) => r.id)).size >= 10, 'at least 10 different jobs');
  assert.ok(rows.filter((r) => r.result === 'done' && !r.requestedBy).every((r) => r.end - r.at >= 4.5 * 60e3 && r.end - r.at <= 31 * 60e3), 'own jobs 5-30 min');
  assert.ok(L.gameDay >= 15, `game days: ${L.gameDay}`);
  // jobs follow the game hour: each one started inside its hours (a little early at most)
  for (const r of rows.filter((x) => !x.requestedBy && !x.fallback)) {
    const j = L.jobs.find((x) => x.id === r.id);
    const h = gameHourAt(r.at - start);
    const ok = j.hours[0] <= j.hours[1] ? h >= j.hours[0] - 0.6 && h < j.hours[1] : h >= j.hours[0] - 0.6 || h < j.hours[1];
    assert.ok(ok, `${r.title} started at game ${h.toFixed(2)} (hours ${j.hours})`);
  }
  assert.ok(rows.some((r) => r.result === 'wrapped'), 'some jobs wrapped up when their part of the day ended');
  // the acting itself never calls the model: calls = one per decided job + one per answered question
  const calls = L.stats.calls;
  assert.ok(calls.decide <= L.stats.jobs && calls.answer <= 8, JSON.stringify(calls));
  assert.equal(Object.keys(calls).filter((k) => !['decide', 'answer'].includes(k) && calls[k]).length, 0);
  assert.ok(L.stats.usd < sim.cfg.budget.dailyUsd, `${L.stats.usd.toFixed(2)} USD`);
  assert.ok(rows.some((r) => /^sleep/.test(r.tree)) && rows.some((r) => r.tree === 'cook'));
});

async function busyOnAJob(over = {}) {
  const sim = makeSim({ layer: 'bt', start: MORNING, ...over });
  await sim.start();
  await sim.advance(90_000, () => sim.brain.bt.job && sim.now() - sim.brain.bt.job.startedAt > 40_000);
  return sim;
}

test('"múa đi" in the middle of a job: act life_dance within 5 s, then the same job goes on where it was', async () => {
  const sim = await busyOnAJob();
  const L = sim.brain.bt;
  const job = L.job;
  assert.ok(job, 'busy with a job');
  const t0 = sim.now();
  sim.chat('Bin', 'Nana múa đi');
  await sim.advance(5000, () => sim.cmds(t0).some((c) => c.op === 'act' && /dance/.test(c.name)));
  const dance = sim.cmds(t0).find((c) => c.op === 'act' && /dance/.test(c.name));
  assert.ok(dance && dance.at - t0 <= 5000, 'dance within 5 s');
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /Bin/.test(c.text)), 'a line for Bin');
  await sim.advance(60_000, () => !L.side.request.length);
  assert.equal(L.side.request.length, 0, 'the dance is over');
  assert.equal(L.job, job, 'the same job, not a new one');
  const after = sim.now();
  await sim.advance(20_000);
  assert.ok(body(sim.cmds(after)).some((c) => c.op === 'act' && !/dance/.test(c.name)), 'back to the job');
});

test('a question gets a say within 6 s: mock, a real mind, and a slow real mind (holding line, then the answer)', async () => {
  // mock
  let sim = await busyOnAJob();
  let t0 = sim.now();
  sim.chat('Mia', 'Nana đang làm gì vậy?');
  await sim.advance(6000, () => sim.cmds(t0).some((c) => c.op === 'say'));
  let say = sim.cmds(t0).find((c) => c.op === 'say');
  assert.ok(say && say.at - t0 <= 6000 && /Mia/.test(say.text), 'mock answer');
  // a real mind (answers at once)
  sim = await busyOnAJob({ mind: (cfg) => new CostedMind(cfg) });
  t0 = sim.now();
  sim.chat('Lan', 'Nana thích con gì nhất?');
  await sim.advance(6000, () => sim.cmds(t0).some((c) => c.op === 'say'));
  say = sim.cmds(t0).find((c) => c.op === 'say');
  assert.ok(say && say.at - t0 <= 6000, 'real answer');
  assert.ok(sim.brain.bt.stats.calls.answer >= 1);
  // a slow real mind: the call only comes back when we let it
  let release;
  const slow = (cfg) => {
    const m = new CostedMind(cfg);
    const fast = m.think.bind(m);
    m.think = (input) => new Promise((res) => { release = () => fast(input).then(res); });
    return m;
  };
  sim = await busyOnAJob({ mind: slow });
  t0 = sim.now();
  sim.chat('Tú', 'Nana ơi hôm nay ăn gì?');
  await sim.advance(6000, () => sim.cmds(t0).some((c) => c.op === 'say'));
  say = sim.cmds(t0).find((c) => c.op === 'say');
  assert.ok(say && say.at - t0 <= 6000 && /Tú/.test(say.text), 'a holding line within 6 s');
  assert.equal(sim.brain.bt.stats.holds, 1);
  const n = sim.cmds(t0).filter((c) => c.op === 'say').length;
  release();
  await sim.advance(5000);
  assert.ok(sim.cmds(t0).filter((c) => c.op === 'say').length > n, 'then the answer');
});

test('rain on an outdoor job: under the porch at once, the job ends, the next one is not outdoors', async () => {
  const sim = makeSim({ layer: 'bt', start: MORNING });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(90_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id: 'sweep-yard', score: 1 }], null);
  await sim.advance(60_000, () => L.job && L.job.tree === 'sweep-yard' && sim.now() - L.job.startedAt > 30_000);
  const t0 = sim.now();
  sim.weather = 'rain';
  await sim.advance(20_000, () => sim.cmds(t0).some((c) => c.op === 'goto' && c.spot === 'porch'));
  assert.ok(sim.cmds(t0).some((c) => c.op === 'goto' && c.spot === 'porch'), 'to the porch');
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /mưa/i.test(c.text)), 'a rain line');
  await sim.advance(120_000, () => L.history.rows.at(-1)?.result === 'rain');
  assert.equal(L.history.rows.at(-1).tree, 'sweep-yard');
  await sim.advance(30_000, () => L.job);
  const next = L.jobs.find((j) => j.id === L.job.id);
  assert.ok(!next.outdoor || next.rainOnly, `next: ${L.job.title}`);
});

test('a visitor is greeted with a wave; a long request is promised, her own job wraps up, then the request is the next job', async () => {
  const sim = await busyOnAJob();
  const L = sim.brain.bt;
  let t0 = sim.now();
  sim.send({ t: 'event', kind: 'visitor', who: { id: 'u9', name: 'Kha' } });
  await sim.advance(6000, () => sim.cmds(t0).some((c) => c.op === 'act' && c.name === 'life_wave'));
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /Kha/.test(c.text)), 'greeting line');
  assert.ok(sim.cmds(t0).some((c) => c.op === 'act' && c.name === 'life_wave'), 'a wave');
  t0 = sim.now();
  const own = L.job;
  sim.chat('Bin', 'Nana ơi làm bánh bông lan đi');
  await sim.advance(3000, () => sim.cmds(t0).some((c) => c.op === 'say' && /Bin|bánh bông lan/.test(c.text)));
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /bánh bông lan|Bin/.test(c.text)), 'promise line');
  assert.equal(own.wrap, true, 'her own job wraps up');
  await sim.advance(5 * 60e3, () => L.job && L.job.requestedBy === 'Bin');
  assert.equal(L.job?.requestedBy, 'Bin');
  assert.equal(L.job.tree, 'cook');
  assert.equal(L.history.rows.at(-1).result, 'wrapped');
});

test('crisis words: the fixed reply, her hands stop a while (gentle look); khịa: a short reaction', async () => {
  const sim = await busyOnAJob();
  const L = sim.brain.bt;
  const t0 = sim.now();
  sim.chat('Lan', 'mình muốn chết');
  await sim.advance(15_000);
  const c = sim.cmds(t0);
  assert.ok(c.some((x) => x.op === 'say' && x.text === sim.cfg.safety.crisisReply.vi));
  assert.ok(L.crisis());
  assert.ok(c.filter((x) => x.op === 'act').every((x) => x.name === 'home_look'), 'only a gentle look while paused');
  assert.ok(c.some((x) => x.op === 'face' && x.name === 'sad'));
  await sim.advance(90_000);
  const t1 = sim.now();
  sim.send({ t: 'event', kind: 'khia', what: 'lost' });
  await sim.advance(8000, () => sim.cmds(t1).some((x) => x.op === 'act' && x.name === 'life_sulk'));
  assert.ok(sim.cmds(t1).some((x) => x.op === 'act' && x.name === 'life_sulk'));
});

test('the decision node: the model picks among the code\'s candidates; a wrong pick or unsafe line falls back to code; asleep or over budget: code only', async () => {
  const seen = [];
  const mind = (cfg) => {
    const m = new CostedMind(cfg);
    m.decide = async (input) => { seen.push(input); return { data: seen.length === 1 ? { pick: 'no-such-job', topic: null, title: null, open: null, close: null, why: 'x' } : { pick: input.candidates[1].id, topic: 'bánh chuối', title: 'Thử làm bánh chuối', open: 'xem www.abc.com nè', close: 'Xong rồi!', why: 'y' }, usage: { input_tokens: 10, output_tokens: 10 }, model: 'claude-sonnet-5-5' }; };
    return m;
  };
  const sim = makeSim({ layer: 'bt', mind, start: MORNING });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60_000, () => L.job);
  assert.equal(seen.length, 1);
  assert.ok(seen[0].candidates.length >= 3 && seen[0].candidates.every((c) => L.jobs.some((j) => j.id === c.id)), 'candidates from the catalog');
  assert.equal(L.job.source, 'code', 'a wrong pick: the code decided');
  L.endJob('test');
  await sim.advance(60_000, () => L.job);
  assert.equal(L.job.id, seen[1].candidates[1].id, 'the model picked the second candidate');
  assert.equal(L.job.title, 'Thử làm bánh chuối');
  assert.ok(!sim.cmds().some((c) => c.op === 'say' && /www/.test(c.text)), 'unsafe opening line dropped');
  // asleep (night hours): no model
  sim.send({ t: 'state', place: 'home', hour: 1, night: true, weather: 'clear', spot: 'bedSide', people: [] });
  const n = seen.length;
  L.endJob('test'); // asks for the next job
  assert.equal(seen.length, n, 'no model call at night');
  assert.ok(/^(sleep|night)/.test(L.decision.ready.entry.tree));
  // over budget: code only
  sim.send({ t: 'state', place: 'home', hour: 10, night: false, weather: 'clear', spot: 'porch', people: [] });
  sim.brain.cost.sum.usd = sim.cfg.budget.dailyUsd + 1;
  L.decision.ready = null;
  L.requestDecision(sim.now());
  assert.equal(seen.length, n, 'no model call over budget');
});

test('a request while she sleeps: a soft line and a motion within 5 s (sit up, rub eyes, lie down again), no dance, the night goes on', async () => {
  const start = new Date(2026, 11, 19, 6, 0, 0).getTime();
  const sim = makeSim({ layer: 'bt', gameClock: true, start });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(90 * 60e3, () => L.asleep() && sim.now() - L.job.startedAt > 3 * 60e3);
  assert.ok(L.asleep(), 'asleep');
  assert.equal(sim.spot, 'bedSide', 'in bed, inside');
  const job = L.job;
  for (const text of ['Nana múa đi', 'làm bánh flan đi']) {
    const t0 = sim.now();
    sim.chat('Bin', text);
    await sim.advance(5000);
    const c = sim.cmds(t0);
    const say = c.find((x) => x.op === 'say');
    const move = c.find((x) => x.op === 'act');
    assert.ok(say && say.at - t0 <= 5000 && /Bin/.test(say.text) && /mai|khuya/i.test(say.text), `${text}: a soft line (${say?.text})`);
    assert.ok(move && move.at - t0 <= 5000, `${text}: a motion`);
    assert.ok(!c.some((x) => x.op === 'act' && /dance/.test(x.name)), 'no dance at night');
    await sim.advance(30_000);
  }
  assert.equal(L.job, job, 'still the same night');
  assert.equal(L.queue.length, 0, 'not kept for the morning');
});

test('the game hour: a job wraps up cleanly when its part of the day is over, and the next one fits the new hour', async () => {
  const start = new Date(2026, 11, 19, 6, 0, 0).getTime();
  const sim = makeSim({ layer: 'bt', gameClock: true, start });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(5 * 60e3, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id: 'feed-hens', score: 1 }], null); // 6-10 h
  await sim.advance(60_000, () => L.job?.id === 'feed-hens');
  await sim.advance(30 * 60e3, () => L.history.rows.some((r) => r.id === 'feed-hens'));
  const row = L.history.rows.find((r) => r.id === 'feed-hens');
  const endHour = gameHourAt(row.end - start);
  assert.ok(row.result === 'wrapped' || endHour < 10.75, `ended at game ${endHour.toFixed(2)} (${row.result})`);
  assert.ok(endHour < 11.5, 'not long after its hours');
  await sim.advance(60_000, () => L.job);
  const next = L.jobs.find((j) => j.id === L.job.id);
  const h = sim.hour();
  assert.ok(h >= next.hours[0] - 0.6 && h < next.hours[1], `${next.id} fits game ${h.toFixed(2)}`);
});

test('models by need: the next job and chatter on Haiku, questions on Sonnet; the daily cap is 5 USD', async () => {
  const seen = [];
  const mind = (cfg) => { const m = new CostedMind(cfg); const t = m.think.bind(m); m.think = (input) => { seen.push(input.model); return t(input); }; return m; };
  const sim = await busyOnAJob({ mind });
  assert.equal(sim.cfg.budget.dailyUsd, 5);
  assert.match(sim.cfg.models.decide, /haiku/);
  sim.chat('Mia', 'Nana thích con gì nhất?');
  await sim.advance(6000);
  for (let i = 0; i < 9; i += 1) sim.chat(`V${i}`, 'trời đẹp ghê');
  await sim.advance(25_000);
  assert.match(seen[0], /sonnet/, 'question: Sonnet');
  assert.match(seen[1], /haiku/, 'chatter: Haiku');
});

test('the old scene layer is still there: bt.enabled false -> SceneLayer', () => {
  const sim = makeSim({ layer: 'scenes', start: MORNING });
  assert.equal(sim.brain.bt, null);
  assert.equal(sim.brain.scenes.constructor.name, 'SceneLayer');
  const m = new MockMind(tmpCfg());
  return m.decide({ candidates: [{ id: 'a', score: 1 }] }).then((r) => assert.equal(r.data.pick, 'a'));
});
