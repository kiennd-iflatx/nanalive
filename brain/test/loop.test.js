// End to end with the mock mind: real ws server + a fake tab client.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import WebSocket from 'ws';
import { Brain } from '../src/brain.js';
import { startServer } from '../src/server.js';
import { replay } from '../src/replay.js';
import { readJsonl, dayStamp } from '../src/util.js';
import { BRAIN_DIR } from '../src/config.js';
import { tmpCfg } from './helpers.js';

function client(url) {
  const ws = new WebSocket(url);
  const got = [];
  const waiters = [];
  ws.on('message', (d) => {
    const c = JSON.parse(d.toString());
    got.push(c);
    setTimeout(() => ws.readyState === ws.OPEN && ws.send(JSON.stringify({ t: 'event', kind: 'done', id: c.id, ok: true })), 50);
    for (const w of waiters.slice()) if (w.pred(c)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(c); }
  });
  const until = (pred, ms = 15000) => new Promise((resolve, reject) => {
    const hit = got.find(pred);
    if (hit) return resolve(hit);
    waiters.push({ pred, resolve });
    setTimeout(() => reject(new Error('timeout waiting for a command')), ms);
  });
  return { ws, got, until, open: new Promise((r) => ws.once('open', r)), send: (m) => ws.send(JSON.stringify(m)) };
}

test('mock loop: hello -> state -> chat -> say, music served, crisis gets the fixed reply', { timeout: 40000 }, async () => {
  const cfg = tmpCfg({ port: 0, limits: { startQuietSec: 0 }, gate: { chatBatchSec: 1, chatBatchMaxSec: 2 } });
  const brain = new Brain({ cfg });
  const srv = await startServer({ cfg, brain });
  try {
    const c = client(`ws://127.0.0.1:${srv.port}/bridge`);
    await c.open;
    c.send({ t: 'hello', who: 'nana', build: 'test', lang: 'vi' });
    c.send({ t: 'state', at: Date.now(), place: 'home', spot: 'porch', x: 0, z: 0, act: null, moving: false, riding: false, weather: 'clear', hour: 9, night: false, people: [], khia: null });
    await c.until((m) => m.op === 'body' && m.on === true);
    await c.until((m) => m.op === 'act');
    const n = c.got.length;
    c.send({ t: 'event', kind: 'chat', from: 'Bin', text: 'chào Nana!', src: 'dev' });
    const say = await c.until((m) => m.op === 'say' && c.got.indexOf(m) >= n);
    assert.match(say.text, /Bin/);
    const music = c.got.find((m) => m.op === 'music');
    assert.ok(music && music.url.includes('/music/'), 'music command sent');
    // the mp3 is served with Range support
    const file = new URL(music.url).pathname;
    const res = await new Promise((r) => http.get({ host: '127.0.0.1', port: srv.port, path: file, headers: { range: 'bytes=0-99' } }, r));
    assert.equal(res.statusCode, 206);
    assert.equal(res.headers['content-length'], '100');
    res.resume();
    const bad = await new Promise((r) => http.get({ host: '127.0.0.1', port: srv.port, path: '/music/..%2Fpackage.json' }, r));
    assert.equal(bad.statusCode, 404);
    bad.resume();
    // crisis
    c.send({ t: 'event', kind: 'chat', from: 'Lan', text: 'mình muốn chết', src: 'dev' });
    const crisis = await c.until((m) => m.op === 'say' && m.text === cfg.safety.crisisReply.vi);
    assert.ok(crisis);
    const alerts = readJsonl(path.join(cfg.paths.data, 'owner-alerts.jsonl'));
    assert.equal(alerts.length, 1);
    const calls = readJsonl(path.join(cfg.paths.data, 'calls.jsonl'));
    assert.ok(calls.length >= 2 && calls.every((k) => k.mind === 'mock'));
    assert.ok(fs.existsSync(path.join(cfg.paths.data, 'inbox.jsonl')));
    c.ws.close();
  } finally {
    await srv.close();
  }
});

test('replay of the sample: dedupe, fair answers, weather music, khia', async () => {
  const lines = readJsonl(path.join(BRAIN_DIR, 'replays', 'sample.jsonl'));
  const { out, brain } = await replay(lines, { tailSec: 30 });
  const says = out.filter((o) => o.cmd.op === 'say').map((o) => o.cmd.text);
  assert.equal(says.filter((s) => s.includes('Bin')).length, 1, 'duplicate chat answered once');
  assert.ok(says.some((s) => s.includes('Mia') && /AI/.test(s)), 'honest AI answer');
  assert.ok(out.some((o) => o.cmd.op === 'act' && o.cmd.name === 'life_sit_porch'), 'rain routine');
  assert.ok(out.some((o) => o.cmd.op === 'act' && o.cmd.name === 'life_sulk'), 'khia lost');
  const journal = brain.memory.journalOf(dayStamp(brain.now()));
  assert.ok(journal.some((j) => j.kind === 'khia' && j.what === 'lost'), 'journal has the khia');
  assert.ok(journal.some((j) => j.kind === 'turn' && j.reasons.includes('chat')), 'journal has the chat turn');
});

test('a failed mind call falls back to the fixed line; reflection writes memory and a backup', async () => {
  const cfg = tmpCfg();
  const broken = { kind: 'claude', think: async () => ({ error: 'api error', commands: null, usage: null, model: 'x', ms: 1 }), reflect: async () => ({ error: 'api error' }) };
  let t = Date.UTC(2026, 11, 19, 3);
  const brain = new Brain({ cfg, mind: broken, now: () => t });
  const sent = [];
  brain.attach((c) => sent.push(c));
  brain.onMessage({ t: 'hello', who: 'nana' });
  brain.onMessage({ t: 'state', place: 'home', hour: 10, weather: 'clear', people: [] });
  await brain.step();
  brain.onMessage({ t: 'event', kind: 'chat', from: 'Bin', text: 'hi Nana', src: 'dev' });
  for (let i = 0; i < 60; i += 1) { t += 250; for (const c of sent.splice(0)) { brain.sent.push(c); setImmediate(() => {}); brain.onMessage({ t: 'event', kind: 'done', id: c.id, ok: true }); } await brain.step(); }
  assert.ok(brain.sent.some((c) => c.op === 'say' && c.text === cfg.fallbackLine.en));
  brain.onMessage({ t: 'state', place: 'home', hour: 23, weather: 'clear', people: [] });
  t += 1000; await brain.step();
  assert.ok(brain.memory.meta.lastReflectAt, 'reflection ran even though the call failed');
  assert.ok(fs.existsSync(path.join(cfg.paths.data, 'backup')), 'backup folder');
});
