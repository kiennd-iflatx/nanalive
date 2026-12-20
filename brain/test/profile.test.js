// (dev stack, docs/VISITORS.md wave 0) NANA_PROFILE=dev: config.dev.json over config.json, no platform chat, no push, own ports/data.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { loadConfig, loadEnvFile, profileName, profileClashes, PUSH_KEYS } from '../src/config.js';
import { renderTestPage, hlsOf } from '../src/server.js';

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
