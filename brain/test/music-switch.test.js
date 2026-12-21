// The owner's music switch on the TEST page (owner 21/12): off = fade out and no new track whatever the director decides;
// on = a fitting track at once; only a test profile has it (the live brain answers 404); the proxy path and the button.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeSim } from '../src/scene/sim.js';
import { loadCatalog } from '../src/music.js';
import { testPageHandler, renderTestPage } from '../src/server.js';
import { loadConfig, BRAIN_DIR } from '../src/config.js';
import path from 'node:path';

const VN = (d, h, mi = 0) => Date.UTC(2026, 11, d, h - 7, mi);
const tracks = loadCatalog(path.resolve(BRAIN_DIR, '../music'), { requireFiles: false });
const mkSim = (start, profile = 'dev') => {
  const sim = makeSim({ layer: 'bt', start, cfgOverrides: { live: { enabled: true } } });
  sim.cfg.profile = profile; sim.brain.tracks = tracks;
  return sim;
};
const musicOps = (sim, from) => sim.cmds(from).filter((c) => c.op === 'music');
const listen = (h) => new Promise((r) => { const s = http.createServer(h); s.listen(0, '127.0.0.1', () => r(s)); });
const req = (srv, p, { method = 'GET', body } = {}) => new Promise((resolve, reject) => {
  const data = body === undefined ? null : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const r = http.request({ host: '127.0.0.1', port: srv.address().port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
    let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b }));
  });
  r.on('error', reject); r.end(data || undefined);
});

test('music off: a stop op, then no play op for 10 simulated minutes (hello, scene change, sleep, track end); on: a play op within 2 s', async () => {
  assert.ok(tracks.length > 10);
  const sim = mkSim(VN(20, 23, 52));
  await sim.start();
  await sim.advance(20e3);
  assert.ok(musicOps(sim, 0).some((c) => c.url), 'music plays by default');
  const t0 = sim.now();
  sim.brain.setMusic(false, t0);
  await sim.advance(1e3);
  const stop = musicOps(sim, t0);
  assert.equal(stop.length, 1); assert.equal(stop[0].url, null); assert.ok(stop[0].fade >= 1 && stop[0].fade <= 2);
  assert.equal(sim.brain.musicNow, null);
  await sim.advance(2 * 60e3);
  sim.send({ t: 'hello', who: 'nana' });                       // a page reload
  await sim.advance(60e3);
  sim.weather = 'rain'; sim.brain.queueMusicTag('rain', '', sim.now()); // a scene change
  sim.brain.music.cur = { track: tracks[0], startedAt: 0, endsAt: sim.now() };   // a track that has just ended
  await sim.advance(7 * 60e3);                                   // (23:50 + : she falls asleep at 0:00 inside this)
  const ops = musicOps(sim, t0 + 1);
  assert.ok(ops.length >= 1 && ops.every((c) => c.url === null), `only stop ops: ${JSON.stringify(ops.map((c) => c.url))}`);
  assert.ok(sim.brain.bt.asleep() || sim.brain.bt.history.rows.some((r) => r.tree === 'sleep'), 'she did fall asleep in the window');
  const t1 = sim.now();
  sim.brain.setMusic(true, t1);
  await sim.advance(2e3);
  const on = musicOps(sim, t1);
  assert.ok(on.some((c) => c.url && c.title), 'a track starts within 2 s');
  assert.equal(sim.brain.musicNow.title, on.find((c) => c.url).title);
});

test('POST /music: the live profile answers 404 and touches nothing; a test profile switches; /status shows the state', async () => {
  const live = mkSim(VN(20, 10), 'prod'); await live.start();
  const ls = await listen(testPageHandler({ brain: live.brain }));
  const dev = mkSim(VN(20, 10), 'dev'); await dev.start(); await dev.advance(10e3);
  const ds = await listen(testPageHandler({ brain: dev.brain }));
  try {
    assert.equal((await req(ls, '/music', { method: 'POST', body: { on: false } })).status, 404);
    assert.equal(live.brain.musicOn, true);
    assert.equal(JSON.parse((await req(ds, '/status')).body).music.on, true);
    assert.equal((await req(ds, '/music', { method: 'POST', body: { on: 'no' } })).status, 400);
    assert.equal((await req(ds, '/music', { method: 'POST', body: '{bad' })).status, 400);
    assert.equal((await req(ds, '/music', { method: 'POST', body: { on: false } })).status, 200);
    assert.equal(dev.brain.musicOn, false);
    assert.equal(JSON.parse((await req(ds, '/status')).body).music.on, false);
    await req(ds, '/music', { method: 'POST', body: { on: true } });
    await dev.advance(2e3);
    const s = JSON.parse((await req(ds, '/status')).body).music;
    assert.equal(s.on, true); assert.ok(s.title, 'the title of the track now playing');
  } finally { ls.close(); ds.close(); }
});

test('/dev/music through the live page: allowed (POST, small valid JSON), 400 on junk, 503 when dev is down; the button only in TEST mode', async () => {
  const seen = [];
  const devBrain = await listen((q, s) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => { seen.push({ m: q.method, u: q.url, b: b ? JSON.parse(b) : null }); s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(q.url === '/status' ? { ok: true, profile: 'dev', donate: false, music: { on: false, title: null } } : { ok: true })); }); });
  const live = loadConfig(undefined, {}, { profile: '' });
  const cfg = { ...live, devStack: { port: devBrain.address().port, hlsPort: 1, path: 'nana-dev' } };
  const srv = await listen(testPageHandler({ brain: { cfg } }));
  try {
    assert.equal((await req(srv, '/dev/music', { method: 'POST', body: { on: false, x: 1 } })).status, 200);
    assert.deepEqual(seen.at(-1), { m: 'POST', u: '/music', b: { on: false } });
    const n = seen.length;
    assert.equal((await req(srv, '/dev/music', { method: 'POST', body: { on: 1 } })).status, 400);
    assert.equal((await req(srv, '/dev/music', { method: 'POST', body: '{bad' })).status, 400);
    assert.equal(await req(srv, '/dev/music', { method: 'POST', body: { on: true, pad: 'a'.repeat(3000) } }).then((r) => r.status, () => 'cut'), 'cut', 'a big body is cut');
    assert.equal((await req(srv, '/dev/music')).status, 404);
    assert.equal((await req(srv, '/dev/musicx', { method: 'POST', body: { on: true } })).status, 404);
    assert.equal(seen.length, n, 'nothing bad is forwarded');
    assert.deepEqual(JSON.parse((await req(srv, '/dev/status')).body).music, { on: false, title: null });
    assert.equal((await req(srv, '/music', { method: 'POST', body: { on: false } })).status, 404, 'no direct /music on the live brain');
    const test = renderTestPage(cfg, { mode: 'test' }), lv = renderTestPage(cfg, { mode: 'live' });
    assert.ok(test.includes('id="musb"') && test.includes('Nhạc: bật') && test.includes('tiếng khác vẫn nghe') && test.includes('vài giây sau mới nghe') && test.includes("'/dev/music'"));
    assert.ok(!lv.includes('musb') && !lv.includes('/dev/music'));
    assert.ok(!renderTestPage({ ...live, devStack: false }, { mode: 'test' }).includes('musb'), 'no dev stack: no button');
    await new Promise((r) => devBrain.close(r));
    assert.equal((await req(srv, '/dev/music', { method: 'POST', body: { on: false } })).status, 503);
  } finally { srv.close(); devBrain.close(); }
});
