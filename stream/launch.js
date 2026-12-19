// The Nana stream: MediaMTX + the camera page in headless Chrome (GPU), kept alive. `npm run stream` (pm2: nana-stream).
// The camera page is the game's resident page (?live=1): it draws the 3D once and publishes the canvas + the song with WHIP to
// MediaMTX (client/src/game/live-view/publish.js); viewers open the light watch page (client/live.html) and get video.
// Login without a password: the game server hands a short-lived session of the resident account over its bridge namespace
// (auth { key, login: true } + event camera-login, from this machine only); it is put in Chrome's cookie jar through the DevTools
// protocol and never goes in a URL, an argument or a log.
// Env: RESIDENT_BRIDGE_KEY (or the .env file the brain reads), NANA_GAME_URL (http://127.0.0.1:3600), NANA_PAGE_URL (the camera page, default = the game url), NANA_PORT_OFFSET (0; +100 for a test),
//      NANA_CHROME (/usr/bin/google-chrome), NANA_ANGLE (gl | gl-egl | vulkan, default gl), NANA_KBPS (5000), NANA_FPS (30), NANA_SIZE (1920x1080),
//      NANA_RTMP_URL (YouTube: rtmp://a.rtmp.youtube.com/live2/<key>; the owner sets it; never logged; unset = no push), NANA_FFMPEG (ffmpeg),
//      NANA_PUBLISH_QUERY (extra address options, e.g. codec=VP8), NANA_RECYCLE_H (24).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile } from '../brain/src/config.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const { io } = createRequire(path.join(ROOT, 'brain', 'package.json'))('socket.io-client');
loadEnvFile();

const env = process.env;
const OFF = Number(env.NANA_PORT_OFFSET) || 0;
const cfg = {
  game: (env.NANA_GAME_URL || 'http://127.0.0.1:3600').replace(/\/+$/, ''),
  page: (env.NANA_PAGE_URL || env.NANA_GAME_URL || 'http://127.0.0.1:3600').replace(/\/+$/, ''), // the camera page's address (a dev client on another port than the server)
  key: env.RESIDENT_BRIDGE_KEY || '',
  mtxBin: env.NANA_MTX_BIN || path.join(ROOT, 'bin', 'mediamtx-v1.22.1', 'mediamtx'),
  chrome: env.NANA_CHROME || '/usr/bin/google-chrome',
  angle: env.NANA_ANGLE || 'gl',
  kbps: Number(env.NANA_KBPS) || 5000,
  fps: Number(env.NANA_FPS) || 30,
  size: (env.NANA_SIZE || '1920x1080').split('x').map(Number),
  extra: env.NANA_PUBLISH_QUERY || '',
  rtmp: env.NANA_RTMP_URL || '',
  ffmpeg: env.NANA_FFMPEG || 'ffmpeg',
  recycleH: Number(env.NANA_RECYCLE_H) || 24,
  ports: { api: 9997 + OFF, rtsp: 8554 + OFF, hls: 8888 + OFF, whep: 8889 + OFF, udp: 8189 + OFF, cdp: 9322 + OFF },
};
const log = (s) => console.log(`${new Date().toTimeString().slice(0, 8)} [stream] ${s}`);
let stopping = false;
const kids = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── MediaMTX ──────────────────────────────────────────────────
function startMediamtx() {
  const e = { ...env, MTX_APIADDRESS: `127.0.0.1:${cfg.ports.api}`, MTX_RTSPADDRESS: `127.0.0.1:${cfg.ports.rtsp}`, MTX_HLSADDRESS: `:${cfg.ports.hls}`, MTX_WEBRTCADDRESS: `:${cfg.ports.whep}`, MTX_WEBRTCLOCALUDPADDRESS: `:${cfg.ports.udp}` };
  delete e.RESIDENT_BRIDGE_KEY; delete e.CLAUDE_API_KEY; delete e.NANA_RTMP_URL;
  const p = spawn(cfg.mtxBin, [path.join(HERE, 'mediamtx.yml')], { env: e, stdio: ['ignore', 'pipe', 'pipe'] });
  kids.add(p);
  const pipe = (d) => { for (const l of String(d).split('\n')) if (/WAR|ERR/.test(l)) log(`mediamtx: ${l.replace(/^\S+ \S+ /, '').slice(0, 200)}`); };
  p.stdout.on('data', pipe); p.stderr.on('data', pipe);
  p.on('exit', (code) => { kids.delete(p); log(`mediamtx exited (${code})`); if (!stopping) setTimeout(startMediamtx, 2000); });
  return p;
}
const api = async (p) => { const r = await fetch(`http://127.0.0.1:${cfg.ports.api}${p}`); if (!r.ok) throw new Error(`api ${r.status}`); return r.json(); };
async function pathState() { try { const j = await api('/v3/paths/get/nana'); return { ready: !!j.ready, bytes: j.inboundBytes || 0, readers: (j.readers || []).length }; } catch { return { ready: false, bytes: 0, readers: 0 }; } }

// ── the push to YouTube (only with NANA_RTMP_URL) ───────────────
// ffmpeg reads the path from MediaMTX (RTSP, this machine) and sends it as RTMP: the picture is made again (x264) and the
// song is turned into AAC. The address holds the stream key: it is never written to the log (ffmpeg's own output is dropped), but
// it is in ffmpeg's argument list like any command line. Started when the path is ready, started again when it ends.
async function pushLoop() {
  if (!cfg.rtmp) { log('no NANA_RTMP_URL: nothing is pushed (local preview only)'); return; }
  while (!stopping) {
    if (!(await pathState()).ready) { await sleep(2000); continue; }
    // The page's encoder starts small (480p for ~30 s while it finds the bandwidth) and its keyframes are rare: YouTube wants a steady
    // size and a keyframe every 2 s, so the picture is made again here (x264, 1080p30, 4.5 Mbit). NANA_PUSH=copy sends it as it is.
    const video = env.NANA_PUSH === 'copy' ? ['-c:v', 'copy']
      : ['-vf', `scale=${cfg.size[0]}:${cfg.size[1]},fps=${cfg.fps}`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-b:v', '4500k', '-maxrate', '4500k', '-bufsize', '9000k', '-g', String(cfg.fps * 2), '-pix_fmt', 'yuv420p'];
    const args = ['-hide_banner', '-loglevel', 'error', '-rtsp_transport', 'tcp', '-i', `rtsp://127.0.0.1:${cfg.ports.rtsp}/nana`,
      ...video, '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-f', 'flv', cfg.rtmp];
    const p = spawn(cfg.ffmpeg, args, { stdio: ['ignore', 'ignore', 'ignore'] });
    kids.add(p);
    log('pushing to the RTMP address');
    const code = await new Promise((r) => p.on('exit', r));
    kids.delete(p);
    log(`push ended (${code}); again in a few seconds`);
    await sleep(5000);
  }
}

// ── the login ─────────────────────────────────────────────────
function cameraLogin() {
  return new Promise((resolve, reject) => {
    if (!cfg.key) return reject(new Error('RESIDENT_BRIDGE_KEY is not set'));
    const s = io(`${cfg.game}/resident`, { auth: { key: cfg.key, login: true }, transports: ['websocket'], reconnection: false, timeout: 8000 });
    const done = (fn, v) => { s.close(); fn(v); };
    s.on('connect_error', (e) => done(reject, new Error(`login: ${e.message}`)));
    s.on('connect', () => s.timeout(8000).emit('camera-login', (err, r) => (err ? done(reject, new Error('login: no answer')) : r && r.ok ? done(resolve, r) : done(reject, new Error(`login: ${(r && r.err) || 'refused'}`)))));
  });
}

// ── a small DevTools client (browser level + one page session) ──
class Cdp {
  constructor(url) { this.id = 0; this.wait = new Map(); this.ws = new WebSocket(url); this.ready = new Promise((r, j) => { this.ws.onopen = r; this.ws.onerror = () => j(new Error('cdp')); }); this.ws.onmessage = (m) => { const d = JSON.parse(m.data); const w = this.wait.get(d.id); if (w) { this.wait.delete(d.id); d.error ? w.j(new Error(d.error.message)) : w.r(d.result); } }; }
  send(method, params = {}, sessionId) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params, sessionId })); return new Promise((r, j) => { this.wait.set(id, { r, j }); setTimeout(() => { if (this.wait.delete(id)) j(new Error(`cdp timeout ${method}`)); }, 10000); }); }
  close() { try { this.ws.close(); } catch { /* closed */ } }
}

// ── Chrome ────────────────────────────────────────────────────
async function runChrome(login) {
  const [w, h] = cfg.size;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nana-chrome-'));
  const args = [
    '--headless=new', `--remote-debugging-port=${cfg.ports.cdp}`, `--user-data-dir=${profile}`, `--window-size=${w},${h}`,
    `--use-angle=${cfg.angle}`, '--ignore-gpu-blocklist', '--enable-gpu', '--enable-gpu-rasterization', '--enable-zero-copy',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion',
    'about:blank',
  ];
  const p = spawn(cfg.chrome, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  kids.add(p);
  let dead = false; p.on('exit', (c) => { dead = true; kids.delete(p); log(`chrome exited (${c})`); });
  p.stderr.on('data', () => {});
  const cleanup = () => { try { p.kill('SIGTERM'); } catch { /* gone */ } setTimeout(() => { try { p.kill('SIGKILL'); } catch { /* gone */ } fs.rmSync(profile, { recursive: true, force: true }); }, 3000).unref(); };
  try {
    let ver = null;
    for (let i = 0; i < 50 && !ver && !dead; i++) { try { ver = await (await fetch(`http://127.0.0.1:${cfg.ports.cdp}/json/version`)).json(); } catch { await sleep(200); } }
    if (!ver) throw new Error('chrome did not start');
    const cdp = new Cdp(ver.webSocketDebuggerUrl); await cdp.ready;
    const game = new URL(cfg.page);
    await cdp.send('Storage.setCookies', { cookies: [{ name: 'zoo_session', value: login.token, domain: game.hostname, path: '/', httpOnly: true, sameSite: 'Lax', secure: game.protocol === 'https:', expires: Math.floor(Date.now() / 1000) + login.hours * 3600 - 60 }] });
    login.token = '';
    const q = new URLSearchParams({ live: '1', gpu: '0', publish: `whip:http://127.0.0.1:${cfg.ports.whep}/nana/whip`, kbps: String(cfg.kbps), fps: String(cfg.fps) });
    const url = `${cfg.page}/?${q}${cfg.extra ? `&${cfg.extra}` : ''}`;
    const { targetId } = await cdp.send('Target.createTarget', { url });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, sessionId); // (a headless window is shorter than asked: the picture is exactly w x h)
    log(`camera page open at ${cfg.page} (${w}x${h}, angle ${cfg.angle})`);
    const t0 = Date.now(); let lastBytes = 0, lastAt = Date.now(), silent = 0, line = 0;
    while (!dead && !stopping && Date.now() - t0 < cfg.recycleH * 3600 * 1000) {
      await sleep(5000);
      const ps = await pathState(), now = Date.now();
      const kbps = Math.round((ps.bytes - lastBytes) * 8 / ((now - lastAt) / 1000) / 1000); lastBytes = ps.bytes; lastAt = now;
      silent = ps.ready && kbps > 20 ? 0 : silent + 1;
      if (++line % 6 === 0 || silent) {
        let pub = {}; try { const r = await cdp.send('Runtime.evaluate', { expression: 'JSON.stringify(window.__publish ? window.__publish.stats() : null)', returnByValue: true }, sessionId); pub = JSON.parse(r.result.value) || {}; } catch { /* page gone */ }
        log(`path ${ps.ready ? 'ready' : 'NOT ready'} in ${kbps} kbps, ${ps.readers} reader(s) | page ${pub.state || '-'} ${pub.w || 0}x${pub.h || 0} ${pub.fps || 0} fps ${pub.kbps || 0} kbps${pub.audio ? ' +song' : ''}`);
      }
      if (silent >= 12) { log('no video for a minute: restarting the camera page'); break; }
    }
    cdp.close();
  } finally { cleanup(); }
}

async function cameraLoop() {
  let wait = 3000;
  while (!stopping) {
    try {
      const login = await cameraLogin();
      const t = Date.now();
      await runChrome(login);
      wait = Date.now() - t > 60000 ? 3000 : Math.min(wait * 2, 30000);
    } catch (err) { log(`camera: ${err.message}`); wait = Math.min(wait * 2, 30000); }
    if (!stopping) await sleep(wait);
  }
}

function stop() {
  if (stopping) return;
  stopping = true;
  log('stopping');
  for (const k of kids) { try { k.kill('SIGTERM'); } catch { /* gone */ } }
  setTimeout(() => process.exit(0), 3500).unref();
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);

startMediamtx();
for (let i = 0; i < 50; i++) { try { await api('/v3/config/global/get'); break; } catch { await sleep(200); } }
log(`media server up: WHEP http://<host>:${cfg.ports.whep}/nana/whep  LL-HLS http://<host>:${cfg.ports.hls}/nana/index.m3u8`);
pushLoop();
await cameraLoop();
