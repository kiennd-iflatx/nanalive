// Brain v2 (BRAIN-V2-DEV): the behaviour tree runner, the tree files, and the acting map plugged into the brain.
// Offline: virtual clock + fake body (src/scene/sim.js, layer 'bt'), no key, no network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BTree, CORE_NODES, parseTree, loadTreeDir, walk, SUCCESS, FAILURE, RUNNING } from '../src/bt/core.js';
import { checkTrees, DAY_ACT_MAX_SEC } from '../src/bt/check.js';
import { NANA_NODES } from '../src/bt/nana-nodes.js';
import { Vocab } from '../src/scene/vocab.js';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { MockMind } from '../src/mind/mock.js';
import { BRAIN_DIR } from '../src/config.js';
import { seededRandom } from '../src/util.js';
import { tmpCfg } from './helpers.js';

const TREES = path.join(BRAIN_DIR, 'trees');
const JOBS = JSON.parse(fs.readFileSync(path.join(BRAIN_DIR, 'bt-jobs.json'), 'utf8')).jobs;
const MORNING = new Date(2026, 11, 19, 9, 0, 0).getTime();
const body = (cmds) => cmds.filter((c) => ['act', 'goto', 'face', 'say'].includes(c.op));

// ---------- the runner ----------

// A leaf that answers from a script: S/F/R strings, one per tick; counts ticks and halts.
function scripted(log) {
  return {
    type: 'Action',
    tick(node, inst, mem) { mem.k ??= 0; const s = node.args.seq[Math.min(mem.k, node.args.seq.length - 1)]; mem.k += 1; log.push(`${node.args.tag}:${s}`); return { S: SUCCESS, F: FAILURE, R: RUNNING }[s]; },
    halt(node, inst, mem) { log.push(`${node.args.tag}:halt`); mem.k = 0; },
  };
}
const leaf = (tag, seq) => ({ name: 'Leaf', args: { tag, seq } });
const tree = (root) => parseTree({ name: 't', root });

test('runner: Sequence resumes at its running child, Selector (Priority) lets a higher branch take over and halts the lower one', () => {
  const log = [];
  const nodes = { ...CORE_NODES, Leaf: scripted(log) };
  const t = tree({ name: 'Selector', children: [
    { name: 'Sequence', children: [leaf('high?', ['F', 'F', 'S', 'F']), leaf('high', ['R', 'S'])] },
    { name: 'Sequence', children: [leaf('low1', ['S']), leaf('low2', ['R', 'R', 'R', 'R'])] },
  ] });
  const bt = new BTree(t, { nodes, ctx: { now: () => 0 } });
  assert.equal(bt.tick(), RUNNING);
  assert.equal(bt.tick(), RUNNING);
  assert.deepEqual(log.slice(-2), ['high?:F', 'low2:R'], 'the running Sequence resumed at low2 (low1 not ticked again)');
  log.length = 0;
  assert.equal(bt.tick(), RUNNING); // high? succeeds: the higher branch takes over
  assert.deepEqual(log, ['high?:S', 'high:R', 'low2:halt']);
});

test('runner: suspend keeps the place of every composite (a job resumes where it was), reset starts over', () => {
  const log = [];
  const nodes = { ...CORE_NODES, Leaf: scripted(log) };
  const t = tree({ name: 'Sequence', children: [leaf('a', ['S']), { name: 'Sequence', children: [leaf('b', ['S']), leaf('c', ['R', 'R', 'S'])] }, leaf('d', ['R'])] });
  const bt = new BTree(t, { nodes, ctx: { now: () => 0 } });
  bt.tick();
  assert.deepEqual(log, ['a:S', 'b:S', 'c:R']);
  log.length = 0;
  bt.suspend();
  bt.tick();
  assert.deepEqual(log, ['c:halt', 'c:R'], 'after suspend: c starts again, a and b are not replayed');
  log.length = 0;
  bt.reset();
  bt.tick();
  assert.equal(log.filter((x) => x === 'a:S').length, 1, 'after reset: from the top');
});

test('runner: Loop repeats until its time is up or the job is asked to wrap up; Weighted, Shuffle, Cooldown, Parallel', () => {
  let t = 0;
  let wrap = false;
  let ends = 0;
  const log = [];
  const nodes = { ...CORE_NODES, Leaf: scripted(log) };
  const ctx = { now: () => t, wrapUp: () => wrap, onLoopEnd: () => { ends += 1; } };
  const lp = new BTree(tree({ name: 'Loop', args: { minMin: 1, maxMin: 1 }, children: [leaf('x', ['S'])] }), { nodes, ctx });
  assert.equal(lp.tick(), RUNNING);
  t = 30e3; assert.equal(lp.tick(), RUNNING);
  t = 61e3; assert.equal(lp.tick(), SUCCESS, 'one minute is up');
  assert.equal(ends, 1);
  t = 70e3; assert.equal(lp.tick(), RUNNING);
  wrap = true; assert.equal(lp.tick(), SUCCESS, 'wrap-up asked');
  // Weighted: never the same child twice in a row when the others weigh enough
  const picks = [];
  const w = { Pick: { type: 'Action', tick: (n) => { picks.push(n.args.i); return SUCCESS; } } };
  const wt = new BTree(tree({ name: 'Weighted', args: { weights: [1, 1, 1], repeatFactor: 0 }, children: [0, 1, 2].map((i) => ({ name: 'Pick', args: { i } })) }), { nodes: { ...CORE_NODES, ...w }, ctx, rand: seededRandom(3) });
  for (let i = 0; i < 60; i += 1) wt.tick();
  assert.ok(picks.every((p, i) => i === 0 || p !== picks[i - 1]));
  assert.equal(new Set(picks).size, 3);
  // Shuffle: every child once, in a varying order
  const orders = new Set();
  const sh = new BTree(tree({ name: 'Shuffle', children: [0, 1, 2, 3].map((i) => ({ name: 'Pick', args: { i } })) }), { nodes: { ...CORE_NODES, ...w }, ctx, rand: seededRandom(5) });
  for (let i = 0; i < 8; i += 1) { picks.length = 0; sh.tick(); assert.deepEqual([...picks].sort(), [0, 1, 2, 3]); orders.add(picks.join()); }
  assert.ok(orders.size > 3);
  // Cooldown and Parallel
  const cd = new BTree(tree({ name: 'Cooldown', args: { sec: 10 }, children: [leaf('y', ['S'])] }), { nodes, ctx });
  t = 0; assert.equal(cd.tick(), SUCCESS); t = 5e3; assert.equal(cd.tick(), FAILURE); t = 11e3; assert.equal(cd.tick(), SUCCESS);
  const par = new BTree(tree({ name: 'Parallel', children: [leaf('p', ['R', 'S']), leaf('q', ['S'])] }), { nodes, ctx });
  assert.equal(par.tick(), RUNNING); assert.equal(par.tick(), SUCCESS);
});

// ---------- the tree files ----------

test('tree files: Behavior3 Editor format, every node / act / spot / face real, no daytime act over 15 s, catalog ok', () => {
  const cfg = tmpCfg();
  const lib = loadTreeDir(TREES);
  assert.deepEqual(checkTrees(lib, { cfg, vocab: new Vocab(cfg), jobs: JOBS }), []);
  for (const f of fs.readdirSync(TREES).filter((x) => x.endsWith('.json'))) {
    const raw = JSON.parse(fs.readFileSync(path.join(TREES, f), 'utf8'));
    assert.ok(raw.version && raw.name === f.replace(/\.json$/, '') && raw.root, `${f}: version, name, root`);
    const ids = [];
    const visit = (n) => { assert.ok(typeof n.id === 'string' && n.name && n.args && Array.isArray(n.children), `${f}: node fields`); ids.push(n.id); n.children.forEach(visit); };
    visit(raw.root);
    assert.equal(new Set(ids).size, ids.length, `${f}: ids unique`);
  }
  // the editor's node list knows every node the trees use
  const defs = JSON.parse(fs.readFileSync(path.join(TREES, 'nana-nodes.b3-setting'), 'utf8')).map((d) => d.name);
  for (const t of lib.values()) walk(t.root, (n) => assert.ok(defs.includes(n.name), `${n.name} in nana-nodes.b3-setting`));
  for (const k of Object.keys(NANA_NODES)) assert.ok(defs.includes(k), `${k} described for the editor`);
  // at least the jobs of the brief
  for (const tr of ['cook', 'water-garden', 'feed-hens', 'sweep-yard', 'tea', 'read', 'write-diary', 'craft', 'porch-sky', 'sleep', 'sleep-deep', 'night-wake', 'idle-house']) assert.ok(JOBS.some((j) => j.tree === tr), tr);
  // the priority order of the body branch
  const bodyBranch = lib.get('nana').root.children[1];
  assert.deepEqual(bodyBranch.children.map((c) => c.desc), ['an toàn: dừng tay, nhìn quan tâm', 'chào khách', 'lời nhờ ngắn (múa, vẫy…)', 'mưa khi đang làm ngoài trời', 'khịa / thú', 'việc đang làm', 'chọn việc tiếp (AI hoặc code)', 'sinh hoạt nền trong lúc chờ quyết định']);
  // a bad file is reported, not run
  const bad = new Map([['nana', parseTree({ name: 'nana', root: { name: 'Sequence', children: [{ name: 'Act', args: { name: 'life_fly', sec: 40 } }, { name: 'Goto', args: { spot: 'moon' } }, { name: 'Dance' }] } })]]);
  const p = checkTrees(bad, { cfg, vocab: new Vocab(cfg), jobs: [{ id: 'x', tree: 'nope' }] });
  assert.equal(p.length, 5, p.join('\n'));
  assert.ok(DAY_ACT_MAX_SEC <= 15);
});

// ---------- plugged into the brain ----------

test('24 h simulated: never still > 15 s awake (≤ 60 s asleep, still turning), no job twice in a row, ≥ 10 different jobs, the AI only at decision nodes', async () => {
  const start = new Date(2026, 11, 19, 6, 0, 0).getTime();
  const sim = makeSim({ layer: 'bt', mind: (cfg) => new CostedMind(cfg), stepMs: 500, start });
  const L = sim.brain.bt;
  assert.ok(L, 'bt.enabled: the brain runs the trees');
  await sim.start();
  for (let h = 0; h < 24; h += 1) {
    if (h % 3 === 1) sim.chat('Bin', 'Nana đang làm gì vậy?');
    sim.weather = h === 8 ? 'rain' : 'clear';
    await sim.advance(3600e3);
  }
  const rows = L.history.rows;
  const asleep = (t) => rows.some((r) => /^sleep/.test(r.tree) && t >= r.at && t < r.end);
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
  // the acting itself never calls the model: calls = one per decided job + one per answered question
  const calls = L.stats.calls;
  assert.ok(calls.decide <= L.stats.jobs && calls.answer <= 8, JSON.stringify(calls));
  assert.equal(Object.keys(calls).filter((k) => !['decide', 'answer'].includes(k) && calls[k]).length, 0);
  assert.ok(L.stats.usd < 2, `${L.stats.usd.toFixed(2)} USD`);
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

test('the old scene layer is still there: bt.enabled false -> SceneLayer', () => {
  const sim = makeSim({ layer: 'scenes', start: MORNING });
  assert.equal(sim.brain.bt, null);
  assert.equal(sim.brain.scenes.constructor.name, 'SceneLayer');
  const m = new MockMind(tmpCfg());
  return m.decide({ candidates: [{ id: 'a', score: 1 }] }).then((r) => assert.equal(r.data.pick, 'a'));
});
