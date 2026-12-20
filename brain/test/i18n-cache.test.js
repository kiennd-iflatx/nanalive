// lazy translation cache (owner 20/12): hit / miss, batching limits, placeholders kept, cost cap, the night cat's foreign reply
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { TransCache } from '../src/i18n-cache.js';
import { mkTmp } from '../src/util.js';
import { loadDict } from '../src/i18n.js';

const dict = loadDict();
const viKeys = Object.keys(dict).filter((k) => !k.startsWith('_') && !/\{/.test(k));
const withWho = Object.keys(dict).find((k) => /^[^{}]*\{who\}[^{}]*$/.test(k));
const mind = (log, over = {}) => ({ async translate({ lang, items }) { log.push({ lang, n: items.length, items }); return { data: { items: items.map((i) => ({ id: i.id, text: `[${lang}] ${i.en}` })) }, usage: { input_tokens: 2000, output_tokens: 2000 }, model: 'claude-haiku-5-5', ms: 1, ...over }; } });
const fakeCost = () => ({ usd: 0, over: false, add(model, u) { const x = (u.input_tokens * 0.1 + u.output_tokens * 0.5) / 1e6; this.usd += x; return x; }, overBudget() { return this.over; } });
const mk = (log, cfg = {}, cost = fakeCost()) => { const dir = path.join(mkTmp('nana-trans-'), 'c'); let t = 1e9; const c = new TransCache({ dir, cfg, cost, mind: mind(log), now: () => t }); c.tick = (ms) => { t += ms; return t; }; return c; };

test('miss queues, a batch stores, the next get is a hit; placeholders are filled with the shown values', async () => {
  const log = []; const c = mk(log, { minBatch: 1 });
  const src = withWho.replace('{who}', 'Lan');
  assert.equal(c.get(src, 'ja'), null, 'miss: no sub line now');
  assert.equal(c.get(src, 'ja'), null); assert.equal(c.queue.size, 1, 'queued once');
  await c.pump(c.now());
  assert.equal(log.length, 1);
  assert.match(log[0].items[0].en, /\{who\}/, 'the template (placeholder kept) is what goes to the model');
  const hit = c.get(withWho.replace('{who}', 'Bình'), 'ja');
  assert.match(hit, /^\[ja\] .*Bình/, 'another name uses the same stored template'); assert.doesNotMatch(hit, /\{who\}/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(c.dir, 'ja.json'), 'utf8'))[withWho].includes('{who}'), true);
  assert.equal(c.get(src, 'vi'), null); assert.equal(c.get(src, 'en'), null);
});

test('batching: <= batchMax per call, waits for minBatch, hourly call limit', async () => {
  const log = []; const c = mk(log, { batchMax: 40, minBatch: 8, maxWaitSec: 90, maxCallsPerHour: 2 });
  for (const k of viKeys.slice(0, 5)) c.get(k, 'ko');
  assert.equal(c.pump(c.now()), null, 'too few, not old enough');
  c.pump(c.tick(91e3)); await new Promise((r) => setImmediate(r));
  assert.equal(log.length, 1, 'old enough: goes');
  for (const k of viKeys.slice(10, 110)) c.get(k, 'zh');
  await c.pump(c.now()); assert.equal(log[1].n, 40); assert.equal(log[1].lang, 'zh');
  await c.pump(c.now()); assert.equal(log[2], undefined, 'hourly limit (2) reached');
  assert.equal(c.stats.calls, 2); c.tick(3601e3);
  await c.pump(c.now()); assert.equal(log[2].n, 40, 'an hour later: again');
});

test('cost: the daily cap and the brain budget stop calls; a lost placeholder is rejected', async () => {
  const log = []; const cost = fakeCost(); const c = mk(log, { minBatch: 1, dailyUsd: 0.001, maxCallsPerHour: 99 }, cost);
  c.get(viKeys[0], 'ru'); await c.pump(c.now()); assert.ok(c.stats.usd > 0.0010);
  c.get(viKeys[1], 'ru'); await c.pump(c.now()); assert.equal(log.length, 1, 'one call'); 
  c.cfg.dailyUsd = 99; cost.over = true; await c.pump(c.now()); assert.equal(log.length, 1, 'the brain budget is over: no call');
  cost.over = false; c.mind = { translate: async ({ items }) => ({ data: { items: items.map((i) => ({ id: i.id, text: 'lost' })) }, usage: null }) };
  const k = withWho; c.get(k, 'es'); await c.pump(c.now()); await c.pump(c.now());
  assert.equal(c.get(k, 'es'), null, 'no {who} in the answer: not stored'); assert.equal(c.stats.rejected, 1);
});

test('the AI path stores a line the model translated with it; a mock mind (no translate) never calls', async () => {
  const c = mk([], { minBatch: 1 });
  c.put(viKeys[3], 'ja', '日本語'); assert.equal(c.get(viKeys[3], 'ja'), '日本語');
  c.mind = { kind: 'mock' }; c.get(viKeys[4], 'ja'); assert.equal(c.pump(c.now()), null);
});

test('night cat: a Japanese viewer gets English meanwhile, Japanese once cached; Vietnamese stays Vietnamese', async () => {
  const { makeSim } = await import('../src/scene/sim.js');
  const start = Date.UTC(2026, 11, 19, 23 - 7, 50) /* (interaction-first) 23:50 Vietnam: asleep 0:00-0:30 */;
  const sim = makeSim({ layer: 'bt', start, cfgOverrides: { bt: { wakeOnChat: false } } /* (the old night: chat never wakes her; the flag keeps it testable) */ });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(90 * 60e3, () => L.asleep() && sim.now() - L.job.startedAt > 3 * 60e3);
  assert.ok(L.asleep());
  const ja = []; L.trans.mind = { translate: async ({ lang, items }) => { ja.push(lang); return { data: { items: items.map((i) => ({ id: i.id, text: `[${lang}] ${i.en}` })) }, usage: null }; } };
  L.trans.cfg.minBatch = 1;
  const t0 = sim.now();
  sim.chat('Bin', 'chào mèo'); await sim.advance(12_000);
  sim.chat('Yuki', 'こんにちは'); await sim.advance(12_000);
  let pets = sim.cmds(t0).filter((x) => x.op === 'pet_say');
  assert.match(pets[0].text, /Meo|Mèo/); assert.equal(pets[0].lang, undefined, 'a Vietnamese viewer: the Vietnamese line');
  assert.equal(pets[1].lang, 'en', 'Japanese viewer, nothing cached yet: English meanwhile'); assert.ok(L.trans.queue.size >= 1 || ja.length);
  await sim.advance(15_000); await L.trans.pump(sim.now()); await Promise.resolve();
  assert.ok(ja.includes('ja'), 'a batch for ja went out');
  const t1 = sim.now();
  for (let i = 0; i < 6 && !sim.cmds(t1).some((x) => x.op === 'pet_say' && x.lang === 'ja'); i++) { sim.chat(`Yuki${i}`, 'こんにちは'); await sim.advance(15_000); }
  assert.ok(sim.cmds(t1).some((x) => x.op === 'pet_say' && x.lang === 'ja' && /^\[ja\]/.test(x.text)), 'next time: the cached Japanese line');
});
