// (intent) a "later" promise survives a brain restart: <data dir>/intent-later.json, saved at every change, read at start, every
// item checked again (shape, limits, time); afterJob items become due 20 s after the restart; a bad file never stops the brain;
// intent mode off: no file is read or written.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeSim } from '../src/scene/sim.js';
import { MockMind } from '../src/mind/mock.js';

const START = new Date('2026-12-21T03:00:00Z').getTime(); // 10:00 in Vietnam: awake
const tick = () => new Promise((ok) => { setImmediate(ok); });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nana-later-'));

function brainWith(replies, { dir, mode = 'on', start = START } = {}) {
  class Fake extends MockMind {
    constructor(c) { super(c); this.kind = 'claude'; }
    async intent(input) { return { data: replies.shift(), usage: { input_tokens: 600, output_tokens: 90, cache_read_input_tokens: 6000 }, model: input.model, ms: 1500 }; }
    async direct() { return { error: 'test: no director' }; }
  }
  return makeSim({ layer: 'bt', mind: (c) => new Fake(c), cfgOverrides: { dataDir: dir, intent: { mode }, live: { enabled: true } }, start });
}
const dance = (later) => ({ actions: [{ intent: 'dance', args: 'dance=chicken', later }], say: 'Lát nữa Nana múa nha!', lang: 'vi', to: '', ask_back: '' });
async function ask(sim, who, text) { sim.chat(who, text); await tick(); await sim.advance(5000); }
const fileOf = (dir) => path.join(dir, 'intent-later.json');
const read = (dir) => JSON.parse(fs.readFileSync(fileOf(dir), 'utf8'));
const danced = (sim, t0) => sim.cmds(t0).filter((c) => c.op === 'dance' && c.dance === 'chicken').length;
const item = (o = {}) => ({ who: 'Bin', ev: { from: 'Bin', text: 'lát nữa múa nha' }, action: { intent: 'dance', args: { dance: 'chicken' } }, at: START, expires: START + 20 * 60e3, ...o });

test('queued: saved at once (only what is needed); a restart keeps it and does it when due; cancel updates the file', async () => {
  const dir = tmp();
  const a = brainWith([dance('atMin=2'), dance('atMin=3'), { actions: [{ intent: 'cancel', args: '', later: '' }], say: 'Okela', lang: 'vi', to: '', ask_back: '' }], { dir });
  await a.start(); await a.advance(20000);
  await ask(a, 'Bin', '2 phút nữa múa điệu gà nha');
  const f = read(dir);
  assert.equal(f.items.length, 1);
  assert.deepEqual(Object.keys(f.items[0]).sort(), ['action', 'at', 'dueAt', 'ev', 'expires', 'who']);
  assert.equal(f.items[0].action.intent, 'dance');
  // the restart: a new brain, the same data dir, 30 s later
  const b = brainWith([], { dir, start: a.now() + 30e3 });
  await b.start();
  const I = b.brain.bt.intent;
  assert.equal(I.later.length, 1, 'kept');
  assert.equal(I.later[0].who, 'Bin');
  const t0 = b.now();
  await b.advance(150e3);
  assert.equal(danced(b, t0), 1, 'done when due, after the restart');
  assert.equal(I.later.length, 0);
  assert.equal(read(dir).items.length, 0, 'done: the file is empty');
  // cancel: the file follows
  const dc = tmp();
  const c = brainWith([dance('atMin=3'), { actions: [{ intent: 'cancel', args: '', later: '' }], say: 'Okela', lang: 'vi', to: '', ask_back: '' }], { dir: dc });
  await c.start(); await c.advance(20000);
  await ask(c, 'Mai', '3 phút nữa múa nha');
  assert.equal(read(dc).items.length, 1);
  await ask(c, 'Mai', 'thôi khỏi');
  assert.equal(read(dc).items.length, 0, 'cancelled: the file follows');
});

test('expired items are dropped at load and never done; the file is cleaned', async () => {
  const dir = tmp();
  fs.writeFileSync(fileOf(dir), JSON.stringify({ v: 1, items: [item({ dueAt: START + 60e3, expires: START + 15 * 60e3 }), item({ who: 'Mai', ev: { from: 'Mai', text: 'x' }, dueAt: START + 2 * 3600e3 + 10e3, expires: START + 4 * 3600e3 })] }));
  const sim = brainWith([], { dir, start: START + 2 * 3600e3 }); // two hours later: the first is expired, Mai's is still waiting
  await sim.start();
  const I = sim.brain.bt.intent;
  assert.deepEqual(I.later.map((x) => x.who), ['Mai']);
  assert.equal(I.stats.laterDropped, 1);
  assert.deepEqual(read(dir).items.map((x) => x.who), ['Mai'], 'file cleaned');
  const t0 = sim.now(); await sim.advance(20e3);
  assert.equal(danced(sim, t0), 1, 'Mai\'s, due, is done; Bin\'s expired one never');
});

test('afterJob: after a restart it is due 20 s after the start (the old job is gone), expiry kept, and it is checked again then', async () => {
  const dir = tmp();
  const a = brainWith([{ actions: [{ intent: 'dance', args: 'dance=chicken', later: 'afterJob' }], say: 'Xong việc Nana múa nha', lang: 'vi', to: '', ask_back: '' }], { dir });
  await a.start(); await a.advance(30000);
  await ask(a, 'Bin', 'xong việc thì múa nha');
  const f = read(dir);
  assert.equal(f.items.length, 1); assert.equal(f.items[0].afterJob, true); assert.equal(f.items[0].dueAt, undefined);
  const b = brainWith([], { dir, start: a.now() + 60e3 });
  await b.start();
  const it = b.brain.bt.intent.later[0];
  assert.ok(it, 'kept'); assert.equal(it.afterJob, undefined); assert.equal(it.dueAt, b.now() + 20e3);
  assert.equal(it.expires, f.items[0].expires, 'the expiry of the asking stays');
  const t0 = b.now();
  await b.advance(10e3); assert.equal(danced(b, t0), 0, 'not before the 20 s');
  await b.advance(60e3); assert.equal(danced(b, t0), 1, 'then done');
  // too late: asked 25 minutes before the restart -> expired (laterAfterJobMin 20)
  const c = brainWith([], { dir: (() => { const d = tmp(); fs.writeFileSync(fileOf(d), JSON.stringify({ v: 1, items: [item({ afterJob: true })] })); return d; })(), start: START + 25 * 60e3 });
  await c.start(); assert.equal(c.brain.bt.intent.later.length, 0);
});

test('a missing, broken or tampered file never stops the brain; bad items are dropped, good ones kept, limits hold', async () => {
  const cases = {
    missing: null,
    garbage: '{{{ not json',
    empty: '',
    array: '[1,2,3]',
    notItems: JSON.stringify({ items: 'x' }),
    nullItems: JSON.stringify({ items: [null, 5, 'a', [], {}] }),
    badShape: JSON.stringify({ items: [item({ who: 7 }), item({ action: { intent: 'rm -rf /', args: {} } }), item({ action: { intent: 'dance', args: 'x' } }), item({ expires: 'soon' }), item({ dueAt: 'x' }), item({ ev: { from: 'Other', text: 'x' } }), item({ afterJob: 'yes' }), item({ at: null }), item({ expires: START + 1e12 }), item({ dueAt: START + 1e12 })] }),
  };
  for (const [name, body] of Object.entries(cases)) {
    const dir = tmp();
    if (body !== null) fs.writeFileSync(fileOf(dir), body);
    const sim = brainWith([], { dir });
    await sim.start(); await sim.advance(5000);
    assert.equal(sim.brain.bt.intent.later.length, 0, `${name}: nothing kept`);
  }
  // an unknown intent that looks fine is kept at load and refused by checkAction when it is due (nothing is done)
  const dir = tmp();
  fs.writeFileSync(fileOf(dir), JSON.stringify({ items: [item({ action: { intent: 'fly_away', args: {} }, dueAt: START + 10e3 })] }));
  const sim = brainWith([], { dir }); await sim.start();
  const t0 = sim.now(); await sim.advance(30e3);
  assert.equal(sim.brain.bt.intent.later.length, 0); assert.equal(sim.brain.bt.intent.stats.laterRun, 0); assert.equal(danced(sim, t0), 0);
  // limits: 2 per viewer, 6 in all
  const many = []; for (let i = 0; i < 5; i += 1) many.push(item({ dueAt: START + 3600e3 }));
  for (const w of ['A', 'B', 'C', 'D', 'E']) many.push(item({ who: w, ev: { from: w, text: 'x' }, dueAt: START + 3600e3 }), item({ who: w, ev: { from: w, text: 'y' }, dueAt: START + 3600e3 }));
  const d2 = tmp(); fs.writeFileSync(fileOf(d2), JSON.stringify({ items: many }));
  const s2 = brainWith([], { dir: d2 }); await s2.start();
  const L2 = s2.brain.bt.intent.later;
  assert.equal(L2.length, 6, 'total limit'); assert.equal(L2.filter((x) => x.who === 'Bin').length, 2, 'per viewer');
  assert.equal(read(d2).items.length, 6, 'the file is cut to the same');
});

test('intent mode off: the file is neither read nor written', async () => {
  const dir = tmp();
  const body = JSON.stringify({ items: [item({ dueAt: START + 10e3 })] });
  fs.writeFileSync(fileOf(dir), body);
  const sim = brainWith([], { dir, mode: 'off' });
  await sim.start(); const t0 = sim.now(); await sim.advance(60e3);
  const I = sim.brain.bt.intent;
  assert.equal(I.later.length, 0); assert.equal(danced(sim, t0), 0);
  I.later.push({ who: 'x', rec: { ev: { from: 'x', text: 'y' } }, action: { intent: 'dance', args: {} }, at: 1, dueAt: 2, expires: 3 }); I.saveLater();
  assert.equal(fs.readFileSync(fileOf(dir), 'utf8'), body, 'untouched');
  const d2 = tmp(); const s2 = brainWith([], { dir: d2, mode: 'off' }); await s2.start(); await s2.advance(5000);
  assert.ok(!fs.existsSync(fileOf(d2)), 'no file made');
});
