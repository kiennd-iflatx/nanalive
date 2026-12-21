// (dev stack, docs/VISITORS.md wave 0) NANA_PROFILE=dev: config.dev.json over config.json, no platform chat, no push, own ports/data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadConfig, loadEnvFile, profileName, profileClashes, PUSH_KEYS } from '../src/config.js';
import http from 'node:http';
import { renderTestPage, hlsOf, testPageHandler, devTargetOf } from '../src/server.js';
import { Feed } from '../src/feed.js';

const require = createRequire(import.meta.url);
const live = loadConfig(undefined, {}, { profile: '' });
const dev = loadConfig(undefined, {}, { profile: 'dev' });

test('profile name: unset / prod = the live, anything else a test profile', () => {
  assert.equal(profileName({}), '');
  assert.equal(profileName({ NANA_PROFILE: 'prod' }), '');
  assert.equal(profileName({ NANA_PROFILE: 'dev' }), 'dev');
  assert.equal(live.profile, 'prod');
  assert.equal(dev.profile, 'dev');
  assert.throws(() => loadConfig(undefined, {}, { profile: 'nosuch' }), /missing/);
  assert.throws(() => loadConfig(undefined, {}, { profile: '../x' }), /bad NANA_PROFILE/);
});

test('dev: platform chats off, own ports, own data dir, own app, own HLS path; the rest is the live config', () => {
  for (const k of ['youtube', 'twitch', 'kick']) assert.equal(dev[k].enabled, false, `${k} off in dev`);
  assert.notEqual(dev.port, live.port);
  assert.notEqual(dev.testPort, live.testPort);
  assert.equal(dev.testPort, 7795);
  assert.notEqual(dev.paths.data, live.paths.data);
  assert.ok(dev.paths.data.endsWith(`${path.sep}data-dev`));
  assert.notEqual(dev.game.url, live.game.url);
  assert.equal(hlsOf(dev).path, 'nana-dev');
  assert.equal(hlsOf(live).path, 'nana');
  assert.equal(dev.donate.enabled, live.donate.enabled, 'donate stays as the main config says');
  assert.deepEqual(dev.models, live.models);
  assert.deepEqual(profileClashes(dev, live, dev.game.url), []);
  assert.deepEqual(profileClashes(live, live), [], 'the live itself is never refused');
});

test('dev refuses anything of the live (app, ports, data, a platform chat)', () => {
  const bad = loadConfig(undefined, { port: live.port, dataDir: live.dataDir, kick: { enabled: true } }, { profile: 'dev' });
  const c = profileClashes(bad, live, live.game.url).join(' | ');
  for (const w of ['live app', "live brain's", 'data dir', 'kick chat']) assert.ok(c.includes(w), `${w} in: ${c}`);
});

test('dev never takes the push URLs nor the live app URL from .env, and drops them from the environment', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nana-profile-'));
  const file = path.join(dir, '.env');
  fs.writeFileSync(file, 'CLAUDE_API_KEY=k1\nNANA_RTMP_URL=rtmp://yt/x\nNANA_TWITCH_URL=rtmp://tw/x\nNANA_KICK_URL=rtmps://kick/x\nNANA_GAME_URL=http://127.0.0.1:7792\n');
  try {
    const envDev = { NANA_ENV_FILE: file, NANA_PROFILE: 'dev', NANA_KICK_URL: 'rtmps://already/set' };
    loadEnvFile({ env: envDev });
    for (const k of PUSH_KEYS) assert.equal(envDev[k], undefined, `${k} not in dev`);
    assert.equal(envDev.NANA_GAME_URL, undefined, 'the live app url is not taken in dev');
    assert.equal(envDev.CLAUDE_API_KEY, 'k1', 'the other keys still load');
    const envLive = { NANA_ENV_FILE: file };
    loadEnvFile({ env: envLive });
    assert.equal(envLive.NANA_RTMP_URL, 'rtmp://yt/x', 'the live still pushes');
    assert.equal(envLive.NANA_KICK_URL, 'rtmps://kick/x');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the dev pm2 file: all three NANA_PROFILE=dev, no push URL, ports and names apart from the live', () => {
  const devApps = require('../../ecosystem.dev.config.cjs').apps;
  const liveApps = require('../../ecosystem.config.cjs').apps;
  assert.deepEqual(devApps.map((a) => a.name).sort(), ['nana-dev-app', 'nana-dev-brain', 'nana-dev-stream']);
  for (const a of devApps) {
    assert.equal(a.env.NANA_PROFILE, 'dev', a.name);
    for (const k of PUSH_KEYS) assert.equal(a.env[k], '', `${a.name} ${k} blank`);
    assert.ok(a.out_file.startsWith(path.join('logs', 'dev')), `${a.name} logs in logs/dev`);
    assert.ok(!liveApps.some((l) => l.name === a.name || l.out_file === a.out_file));
  }
  const byName = Object.fromEntries(devApps.map((a) => [a.name, a.env]));
  assert.equal(byName['nana-dev-app'].NANA_APP_PORT, String(dev.dev.appPort));
  assert.notEqual(byName['nana-dev-app'].NANA_APP_DIST, 'app/dist');
  assert.equal(byName['nana-dev-brain'].NANA_GAME_URL, dev.game.url);
  assert.equal(byName['nana-dev-brain'].NANA_TEST_PORT, '7795');
  const st = byName['nana-dev-stream'];
  assert.equal(st.NANA_MTX_PATH, 'nana-dev');
  assert.equal(st.NANA_SIZE, '1920x1080'); assert.equal(st.NANA_FPS, '30'); assert.equal(st.NANA_BITRATE_K, '6000');
  assert.ok(Number(st.NANA_PORT_OFFSET) > 0, 'its own MediaMTX ports');
  assert.notEqual(st.NANA_DISPLAY_NUM, '99');
  assert.ok(/^[a-z0-9_]+$/.test(st.NANA_SINK) && st.NANA_SINK !== 'nana', 'its own audio sink (no "-": the sweep matches \\b)');
  const yml = fs.readFileSync(new URL('../../stream/mediamtx.dev.yml', import.meta.url), 'utf8');
  assert.ok(/^ {2}nana-dev:$/m.test(yml) && !/^ {2}nana:$/m.test(yml), 'the dev MediaMTX serves only nana-dev');
});

test('the dev page: DEV / TEST badge, plays nana-dev through its own relay; the live page unchanged', () => {
  const pd = renderTestPage(dev), pl = renderTestPage(live);
  assert.ok(pd.includes('DEV / TEST') && pd.includes('id="badge"'));
  assert.ok(pd.includes('path: "nana-dev", proxy: true'));
  assert.ok(!pl.includes('id="badge"') && !pl.includes('nana-dev') && pl.includes('/*NANA_OPTS*/'));
});

test('the live page: LIVE | TEST switch; TEST mode = orange banner, /dev API, /dev/hls video; a test brain has no switch', () => {
  const pl = renderTestPage(live), pt = renderTestPage(live, { mode: 'test' });
  assert.ok(pl.includes('id="sw"') && pl.includes('href="/?mode=test"') && !pl.includes('id="tb"'));
  assert.ok(pl.includes("var API = '';") && !pl.includes('hlsBase'), 'LIVE plays nana through /hls as before');
  assert.ok(pt.includes('id="tb">TEST') && pt.includes("var API = '/dev';") && pt.includes(`path: "nana-dev", hlsBase: '/dev/hls'`));
  assert.ok(pt.includes('var test=true') && pl.includes('var test=false'));
  assert.equal(devTargetOf(dev), null);
  assert.ok(!renderTestPage(dev, { mode: 'test' }).includes('id="sw"'));
  assert.deepEqual(devTargetOf(live), { port: 7795, hlsPort: 8988, path: 'nana-dev' });
});

const listen = (h) => new Promise((r) => { const s = http.createServer(h); s.listen(0, '127.0.0.1', () => r(s)); });
const req = (base, p, { method = 'GET', body } = {}) => new Promise((resolve, reject) => {
  const data = body === undefined ? null : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const u = new URL(base);
  const r = http.request({ host: u.hostname, port: u.port, path: p, method, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (res) => {
    let b = ''; res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b, headers: res.headers }));
  });
  r.on('error', reject); r.end(data || undefined);
});

test('the /dev/* proxy: only its paths, inputs checked, forwarded to the dev brain / dev HLS; 503 when the dev stack is down', async () => {
  const seen = [];
  const devBrain = await listen((q, s) => {
    let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
      seen.push({ m: q.method, u: q.url, b: b ? JSON.parse(b) : null });
      s.writeHead(200, { 'content-type': 'application/json' });
      s.end(q.url === '/status' ? JSON.stringify({ ok: true, profile: 'dev', donate: false }) : JSON.stringify({ ok: true, via: 'dev', seq: 7, items: [] }));
    });
  });
  const devHls = await listen((q, s) => { seen.push({ hls: q.url }); s.writeHead(200, { 'content-type': 'application/vnd.apple.mpegurl' }); s.end('#EXTM3U'); });
  const cfg = { ...live, devStack: { port: devBrain.address().port, hlsPort: devHls.address().port, path: 'nana-dev' } };
  const liveSrv = await listen(testPageHandler({ brain: { cfg, feed: new Feed(5) } }));
  const base = `http://127.0.0.1:${liveSrv.address().port}`;
  try {
    assert.deepEqual(JSON.parse((await req(base, '/dev/status')).body), { up: true, donate: false });
    assert.equal(JSON.parse((await req(base, '/dev/feed?after=3')).body).via, 'dev');
    assert.equal(seen.at(-1).u, '/feed?after=3');
    assert.equal((await req(base, '/dev/feed?after=x;rm')).status, 200); assert.equal(seen.at(-1).u, '/feed?after=0', 'a bad after = 0');
    const c = await req(base, '/dev/chat', { method: 'POST', body: { from: '  Bin \n ', text: '  xin   chào ' + 'a'.repeat(300), extra: 'dropped' } });
    assert.equal(c.status, 200);
    assert.deepEqual(seen.at(-1).b, { from: 'Bin', text: ('xin chào ' + 'a'.repeat(300)).slice(0, 140) });
    const n = seen.length;
    assert.equal((await req(base, '/dev/chat', { method: 'POST', body: { text: '   ' } })).status, 400);
    assert.equal((await req(base, '/dev/chat', { method: 'POST', body: '{bad json' })).status, 400);
    assert.equal((await req(base, '/dev/donate', { method: 'POST', body: { amount: -5 } })).status, 400);
    assert.equal((await req(base, '/dev/donate', { method: 'POST', body: { amount: 1e12 } })).status, 400);
    assert.equal(seen.length, n, 'nothing bad is forwarded');
    assert.equal((await req(base, '/dev/donate', { method: 'POST', body: { from: 'Bin', amount: 50000, currency: 'VND', text: 'hi' } })).status, 200);
    assert.deepEqual(seen.at(-1).b, { from: 'Bin', amount: 50000, currency: 'VND', text: 'hi' });
    const h = await req(base, '/dev/hls/nana-dev/index.m3u8');
    assert.equal(h.status, 200); assert.equal(h.body, '#EXTM3U'); assert.equal(seen.at(-1).hls, '/nana-dev/index.m3u8');
    for (const p of ['/dev/hls/nana/index.m3u8', '/dev/hls/nana-dev/../nana/index.m3u8', '/dev/hls/other/x', '/dev/x', '/dev/feedx', '/dev/hls/nana-dev/%2e%2e/nana/index.m3u8', '/dev/hls/nana-dev']) assert.equal((await req(base, p)).status, 404, p);
    assert.equal((await req(base, '/dev/feed', { method: 'POST' })).status, 404);
    // the dev stack goes down
    await new Promise((r) => devBrain.close(r)); await new Promise((r) => devHls.close(r));
    assert.equal((await req(base, '/dev/status')).status, 503);
    assert.equal(JSON.parse((await req(base, '/dev/status')).body).up, false);
    assert.equal((await req(base, '/dev/feed?after=0')).status, 503);
    assert.equal((await req(base, '/dev/chat', { method: 'POST', body: { text: 'hi' } })).status, 503);
    assert.equal((await req(base, '/dev/hls/nana-dev/index.m3u8')).status, 503);
    assert.equal((await req(base, '/feed?after=0')).status, 200, 'the live feed is not affected');
  } finally { liveSrv.close(); devBrain.close(); devHls.close(); }
});

test('a dev brain answers /status with its profile; it has no /dev/* proxy', async () => {
  const srv = await listen(testPageHandler({ brain: { cfg: dev, feed: new Feed(5) } }));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    assert.deepEqual(JSON.parse((await req(base, '/status')).body), { ok: true, profile: 'dev', donate: false, music: { on: true, title: null } });
    assert.equal((await req(base, '/dev/status')).status, 404);
    assert.equal(dev.testHost, '127.0.0.1', 'the dev page is localhost only');
  } finally { srv.close(); }
});
