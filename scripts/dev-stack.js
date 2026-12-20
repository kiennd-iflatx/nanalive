#!/usr/bin/env node
// The TEST stack (docs/VISITORS.md wave 0), only while testing:
//   npm run dev:up    build the CURRENT working tree into app/dist-dev, then pm2 start (or restart) nana-dev-app / nana-dev-brain /
//                     nana-dev-stream from ecosystem.dev.config.cjs (all numbers in brain/config.dev.json); waits until it answers.
//   npm run dev:down  pm2 delete of those three, then checks that every dev port is free and no dev process is left (exact pids only).
//   npm run dev:status
// Both are idempotent. The live (nana-app / nana-brain / nana-stream, app/dist, :7790/:7788/:7792/:8888, path nana) is never touched.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV = JSON.parse(fs.readFileSync(path.join(ROOT, 'brain', 'config.dev.json'), 'utf8'));
const ECO = path.join(ROOT, 'ecosystem.dev.config.cjs');
const NAMES = ['nana-dev-app', 'nana-dev-brain', 'nana-dev-stream'];
const S = DEV.dev.stream, OFF = S.portOffset;
export const DEV_PORTS = [DEV.testPort, DEV.port, DEV.dev.appPort, 9997 + OFF, 8554 + OFF, 1935 + OFF, 8888 + OFF, 8889 + OFF, 9322 + OFF];
const LIVE_PORTS = [7790, 7788, 7792, 8888, 1935, 8554, 9997, 9322];
const log = (s) => console.log(`[dev-stack] ${s}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pm2 = (...a) => spawnSync('pm2', a, { cwd: ROOT, encoding: 'utf8' });

if (DEV_PORTS.some((p) => LIVE_PORTS.includes(p))) { log(`config.dev.json shares a port with the live: ${DEV_PORTS.filter((p) => LIVE_PORTS.includes(p))}`); process.exit(1); }

function listening() { // ports in LISTEN (tcp), from /proc, no external tool
  const out = new Set();
  for (const f of ['/proc/net/tcp', '/proc/net/tcp6']) {
    try { for (const l of fs.readFileSync(f, 'utf8').split('\n').slice(1)) { const c = l.trim().split(/\s+/); if (c[3] === '0A') out.add(parseInt(c[1].split(':').pop(), 16)); } } catch { /* none */ }
  }
  return out;
}
function devPids() { // processes of the dev stack only, by markers no live process has
  const marks = [`/${S.chromePrefix}`, path.join(ROOT, S.mtxConfig), `Xvfb\0:${S.display}\0`, `-i\0:${S.display}\0`];
  const out = [];
  for (const d of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(d) || Number(d) === process.pid) continue;
    let cmd = ''; try { cmd = fs.readFileSync(`/proc/${d}/cmdline`, 'latin1'); } catch { continue; }
    if (marks.some((m) => cmd.includes(m))) out.push(Number(d));
  }
  return out;
}
function pmList() {
  const r = pm2('jlist');
  try { return JSON.parse(r.stdout.slice(r.stdout.indexOf('['))); } catch { return []; }
}

async function up() {
  for (const dir of [DEV.dev.logDir, path.join('brain', DEV.dataDir)]) fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
  log(`building the working tree into ${DEV.dev.appDist} (app/dist, the live build, is not touched)`);
  const b = spawnSync('npx', ['vite', 'build', '--outDir', path.join(ROOT, DEV.dev.appDist), '--emptyOutDir', '--logLevel', 'warn'], { cwd: path.join(ROOT, 'app'), stdio: 'inherit' });
  if (b.status !== 0) { log('build failed: nothing started'); process.exit(1); }
  const r = pm2('startOrRestart', ECO, '--update-env');
  if (r.status !== 0) { log(`pm2 failed: ${(r.stderr || r.stdout).slice(-400)}`); process.exit(1); }
  for (let i = 0; i < 60; i++) {
    const ports = listening();
    if ([DEV.testPort, DEV.port, DEV.dev.appPort].every((p) => ports.has(p))) break;
    await sleep(500);
  }
  const h = await fetch(`http://127.0.0.1:${DEV.port}/health`).then((x) => x.json()).catch(() => null);
  log(`up: the owner's page http://<this machine>:7790/?mode=test (LIVE | TEST switch; the live brain must run the switch code)  dev page 127.0.0.1:${DEV.testPort} (localhost)  brain /health :${DEV.port} ${h ? `ok=${h.ok} link=${h.link}` : 'not answering yet'}  app :${DEV.dev.appPort}  HLS ${S.path} on :${8888 + OFF} (localhost; relayed as :7790/dev/hls/${S.path}/)`);
  log('the stream needs ~20 s for its first picture; logs in logs/dev/. When done: npm run dev:down');
}

async function down() {
  const have = pmList().filter((p) => NAMES.includes(p.name)).map((p) => p.name);
  if (have.length) { const r = pm2('delete', ...have); if (r.status !== 0) log(`pm2 delete: ${(r.stderr || '').slice(-300)}`); else log(`pm2 deleted ${have.join(', ')}`); } else log('no dev process in pm2');
  for (let i = 0; i < 40; i++) { if (!devPids().length && !DEV_PORTS.some((p) => listening().has(p))) break; await sleep(500); }
  const left = devPids();
  if (left.length) { log(`killing leftovers (dev markers only): ${left.join(' ')}`); for (const p of left) { try { process.kill(p, 'SIGKILL'); } catch { /* gone */ } } await sleep(500); }
  const mods = spawnSync('pactl', ['list', 'short', 'modules'], { encoding: 'utf8' }).stdout || '';
  for (const l of mods.split('\n')) if (new RegExp(`module-null-sink\\s+sink_name=${S.sink}\\b`).test(l)) spawnSync('pactl', ['unload-module', l.split('\t')[0]]);
  const busy = DEV_PORTS.filter((p) => listening().has(p));
  log(busy.length ? `STILL BUSY dev ports: ${busy.join(', ')}` : `down: dev ports ${DEV_PORTS.join(', ')} free, no dev process left`);
  if (busy.length || devPids().length) process.exit(1);
}

function status() {
  const ps = pmList().filter((p) => NAMES.includes(p.name));
  for (const p of ps) log(`${p.name} ${p.pm2_env.status} pid ${p.pid}`);
  if (!ps.length) log('dev stack is down');
  const busy = DEV_PORTS.filter((p) => listening().has(p));
  log(`dev ports listening: ${busy.join(', ') || 'none'}`);
}

const cmd = process.argv[2];
if (cmd === 'up') await up();
else if (cmd === 'down') await down();
else if (cmd === 'status') status();
else { console.log('usage: node scripts/dev-stack.js up|down|status'); process.exit(2); }
