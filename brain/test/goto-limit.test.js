// "Nana đi tới chỗ làm bị quá giờ": a goto is not cut because the way is long (the page says she is still walking), the next step
// starts only after she arrived, a really stuck walk ends at the ceiling and is NOT treated as arrived.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Node, Tree } from '../vendor/behavior3.mjs';
import { NanaContext } from '../src/bt/context.js';
import { Brain } from '../src/brain.js';
import { loadConfig } from '../src/config.js';

const cfg = loadConfig();
// the "next step" (fishing, feeding): sends an act at once
class Fish extends Node {
  onTick(tree) { tree.owner.layer.heavy('act', { name: 'fish' }); return 'success'; }
  static get descriptor() { return { name: 'Fish', type: 'Action', group: ['Test'], desc: 'test', status: ['success'] }; }
}
const n = (name, args = {}, children = []) => ({ id: `${name}${Math.random()}`, name, desc: '', args, input: [], output: [], children });

// a layer as the Goto node sees it, with the real time-out rule of the Brain (gotoLimitMs) over a fake body state
function rig({ viaOldBrainState = false } = {}) {
  const r = { t: 0, state: { t: 'state', spot: 'house', moving: false }, stateAt: 0, sent: [], done: new Map(), log: [], fixes: [], cfg };
  const brain = { cfg, state: r.state, get stateAt() { return r.stateAt; }, now: () => r.t };
  const lay = {
    cfg, bodyGen: 0, now: () => r.t, log: (m) => r.log.push(m), b: brain,
    spotOf: (s) => s, isAt: (s) => r.state.spot === s, alternativeSpot: () => null, fix: (x) => r.fixes.push(x),
    heavy: (op, f) => { const id = `c${r.sent.length}`; r.sent.push({ op, ...f, id }); lay.bodyGen += 1; return id; },
    doneOf: (id) => r.done.get(id) || null,
    timeoutMs: (op, sentAt) => (op === 'goto' && sentAt != null ? Brain.prototype.gotoLimitMs.call(brain, sentAt, r.t) : 10_000),
  };
  r.lay = lay;
  r.walkState = (moving) => { r.state.moving = moving; r.stateAt = r.t; Object.assign(brain.state, r.state); };
  const ctx = new NanaContext(new Map()); ctx.registerNode(Fish);
  ctx.data = new Map([['t', { version: '1.0.0', name: 't', desc: '', group: [], root: n('Sequence', {}, [n('Goto', { spot: 'jettyEnd' }), n('Fish')]) }]]);
  r.tree = new Tree(ctx, { layer: lay }, 't');
  r.result = null;
  r.tick = (sec, moving) => { for (let i = 0; i < sec && r.result == null; i += 1) { r.t += 1000; if (i % 2 === 0 && moving != null) r.walkState(moving); const x = r.tree.tick(); if (x !== 'running') r.result = x; } };
  return r;
}

test('a 90 s walk (the page keeps saying she is walking) is not cut at 60 s; the next step starts only after the arrival', () => {
  const r = rig();
  r.tick(1, true);
  assert.equal(r.sent.length, 1);
  assert.equal(r.sent[0].op, 'goto');
  r.tick(89, true);
  assert.equal(r.sent.length, 1, 'still walking at 90 s: nothing else was sent');
  assert.ok(!r.log.some((m) => /timed out/.test(m)));
  r.done.set('c0', { ok: true }); r.state.spot = 'jettyEnd'; r.walkState(false);
  r.tick(2, false);
  assert.deepEqual(r.sent.map((c) => c.op), ['goto', 'act'], 'the act came after the arrival');
});

test('a walk the page no longer reports (silent page / not moving) ends at the base limit and is not treated as arrived', () => {
  const r = rig();
  r.tick(1, false);
  r.tick(70, false);
  assert.ok(r.log.some((m) => /timed out/.test(m)));
  assert.deepEqual(r.sent.map((c) => c.op), ['goto'], 'no act at the wrong place');
  assert.equal(r.fixes.length, 1);
  assert.equal(r.result, 'failure', 'the job step fails, it does not go on');
});

test('a stuck walk (moving forever) ends at the hard ceiling, and not as arrived', () => {
  const r = rig();
  r.tick(1, true);
  r.tick(cfg.limits.cmdTimeoutSec.gotoMax - 5, true);
  assert.ok(!r.log.some((m) => /timed out/.test(m)), 'before the ceiling');
  r.tick(10, true);
  assert.ok(r.log.some((m) => /timed out/.test(m)), 'at the ceiling');
  assert.ok(!r.sent.some((c) => c.op === 'act'), 'no act at the wrong place');
});

test('an old state (before the goto was sent, or older than 8 s) does not extend the limit', () => {
  const brain = { cfg, state: { t: 'state', moving: true }, stateAt: 1000 };
  const f = (sentAt, now) => Brain.prototype.gotoLimitMs.call(brain, sentAt, now);
  assert.equal(f(2000, 5000), 60_000, 'state older than the goto');
  assert.equal(f(500, 20_000), 60_000, 'state older than 8 s');
  assert.equal(f(500, 5000), cfg.limits.cmdTimeoutSec.gotoMax * 1000, 'fresh and walking');
});

test('a place missed because the page was away or the walk was too long is not out for good; a place the page refuses is', async () => {
  const { BtLayer } = await import('../src/bt/layer.js').then((m) => ({ BtLayer: m.BtLayer || Object.values(m).find((x) => typeof x === 'function' && x.prototype?.alternativeSpot) }));
  const seen = []; const lay = { failedSpots: new Set(), vocab: { alternativeSpot: (s, f) => { seen.push([...f]); return 'near'; } } };
  const alt = (s, why) => BtLayer.prototype.alternativeSpot.call(lay, s, why);
  assert.equal(alt('hutch', 'timeout'), 'near'); assert.equal(alt('appleTree', 'no page'), 'near');
  assert.deepEqual([...lay.failedSpots], []); assert.deepEqual(seen, [['hutch'], ['appleTree']], 'only passed over this time');
  alt('moon', 'no spot'); assert.deepEqual([...lay.failedSpots], ['moon']);
});
