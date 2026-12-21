// The Nana stream: MediaMTX + the camera page in headless Chrome (GPU), kept alive. `npm run stream` (pm2: nana-stream).
// The camera page is the game's resident page (?live=1): it draws the 3D once and publishes the canvas + the song with WHIP to
// MediaMTX (client/src/game/live-view/publish.js); viewers open the light watch page (client/live.html) and get video.
// Login without a password: the game server hands a short-lived session of the resident account over its bridge namespace
// (auth { key, login: true } + event camera-login, from this machine only); it is put in Chrome's cookie jar through the DevTools
// protocol and never goes in a URL, an argument or a log.
// Env: RESIDENT_BRIDGE_KEY (or the .env file the brain reads), NANA_GAME_URL (http://127.0.0.1:3600), NANA_PAGE_URL (the camera page, default = the game url), NANA_PORT_OFFSET (0; +100 for a test),
//      NANA_CHROME (/usr/bin/google-chrome), NANA_ANGLE (gl | gl-egl | vulkan, default gl), NANA_KBPS (5000), NANA_FPS (30), NANA_SIZE (1920x1080),
//      NANA_KICK_URL (Kick, rtmps://…/app/<key>; same kind of push as Twitch, own ffmpeg; never logged; unset = off),
//      NANA_TWITCH_URL (Twitch: rtmp://live.twitch.tv/app/<key>; a second 1080p 6000k NVENC encode read back from MediaMTX; never logged; unset = off),
//      NANA_RTMP_URL (YouTube: rtmp://a.rtmp.youtube.com/live2/<key>; the owner sets it; never logged; unset = no push), NANA_FFMPEG (ffmpeg),
//      NANA_PUBLISH_QUERY (extra address options, e.g. codec=VP8), NANA_RECYCLE_H (24), NANA_STAGE (v1 default; v2: the app page opens
//      /?stage=v2&stream=1, the new Nana in her new home; v1 = the old world, /?stream=1).
// NANA_STREAM_MODE: x11 (default) = Xvfb + headful Chrome kiosk on the GPU + ffmpeg x11grab -> NVENC -> MediaMTX (RTMP) [+ YouTube];
//      whip = the old way (headless Chrome encodes in the page, WHIP). x11 also uses NANA_X_DISPLAY (:99), NANA_DISPLAY_NUM, NANA_BITRATE_K (8000), NANA_NVENC_PRESET (p5).
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnvFile, profileName, PUSH_KEYS } from '../brain/src/config.js';
import { buildPushJobs, nextTwitchWait } from './twitch.js';
import { Push } from './push.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const { io } = createRequire(path.join(ROOT, 'brain', 'package.json'))('socket.io-client');
loadEnvFile(); // (a test profile: the push URLs are dropped there, never read from .env)

const env = process.env;
// (dev stack, ecosystem.dev.config.cjs) NANA_PROFILE=dev: a TEST stream: never pushes to a platform (the URLs are removed even if
// set), its own MediaMTX (NANA_PORT_OFFSET, NANA_MTX_CONFIG), path NANA_MTX_PATH (nana-dev), display, audio sink, Chrome profile prefix.
const PROFILE = profileName(env);
if (PROFILE) for (const k of PUSH_KEYS) delete env[k];
// (owner 21/12: after a reboot nothing goes out by itself) stream/platforms.json says which platforms are pushed; false or no file = off.
const ON = (() => { try { return JSON.parse(fs.readFileSync(path.join(HERE, 'platforms.json'), 'utf8')); } catch { return {}; } })();
for (const [name, k] of [['youtube', 'NANA_RTMP_URL'], ['twitch', 'NANA_TWITCH_URL'], ['kick', 'NANA_KICK_URL']]) if (ON[name] !== true) delete env[k];
const OFF = Number(env.NANA_PORT_OFFSET) || 0;
const IS_APP = env.NANA_PAGE === 'app' || /:7792$/.test(env.NANA_PAGE_URL || ''); // Nana Live's own page (app/): no game, no login
const cfg = {
  game: (env.NANA_GAME_URL || 'http://127.0.0.1:3600').replace(/\/+$/, ''),
  page: (env.NANA_PAGE_URL || (env.NANA_PAGE === 'app' ? 'http://127.0.0.1:7792' : env.NANA_GAME_URL) || 'http://127.0.0.1:3600').replace(/\/+$/, ''), // the camera page's address (a dev client on another port than the server)
  key: env.RESIDENT_BRIDGE_KEY || '',
  mtxBin: env.NANA_MTX_BIN || path.join(ROOT, 'bin', 'mediamtx-v1.22.1', 'mediamtx'),
  chrome: env.NANA_CHROME || '/usr/bin/google-chrome',
  angle: env.NANA_ANGLE || (env.NANA_STREAM_MODE === 'whip' ? 'gl' : 'vulkan'), // x11 under Xvfb: only ANGLE-over-Vulkan reaches the NVIDIA GPU (gl / gl-egl fall to llvmpipe)
  kbps: Number(env.NANA_KBPS) || 5000,
  fps: Number(env.NANA_FPS) || 30,
  size: (env.NANA_SIZE || '1920x1080').split('x').map(Number),
  extra: env.NANA_PUBLISH_QUERY || '',
  stage: env.NANA_STAGE || 'v1', // (the app page's world: v1 = the old one until v2 passes on the live; NANA_STAGE=v2 = the new stage)
  rtmp: PROFILE ? '' : env.NANA_RTMP_URL || '',
  twitch: PROFILE ? '' : env.NANA_TWITCH_URL || '',
  kick: PROFILE ? '' : env.NANA_KICK_URL || '',
  path: /^[A-Za-z0-9-]+$/.test(env.NANA_MTX_PATH || '') ? env.NANA_MTX_PATH : 'nana', // the MediaMTX path (+ `<path>-web`)
  mtxConfig: env.NANA_MTX_CONFIG ? path.resolve(ROOT, env.NANA_MTX_CONFIG) : path.join(HERE, 'mediamtx.yml'),
  sink: /^[a-z0-9_]+$/.test(env.NANA_SINK || '') ? env.NANA_SINK : 'nana', // the pulse null sink (no '-': the old-sink sweep matches sink_name=<name>\b)
  hlsHost: /^[0-9.]+$/.test(env.NANA_MTX_HLS_HOST || '') ? env.NANA_MTX_HLS_HOST : '', // ('' = all interfaces, the live; dev: 127.0.0.1, relayed by :7790)
  chromePrefix: /^[a-z0-9-]+-$/.test(env.NANA_CHROME_PREFIX || '') ? env.NANA_CHROME_PREFIX : 'nana-chrome-',
  mode: env.NANA_STREAM_MODE === 'whip' ? 'whip' : 'x11',
  display: Number(env.NANA_DISPLAY_NUM) || 99,
  bitrateK: Number(env.NANA_BITRATE_K) || 8000,
  preset: env.NANA_NVENC_PRESET || 'p5',
  ffmpeg: env.NANA_FFMPEG || path.join(ROOT, 'bin', 'ffmpeg-n8.1', 'ffmpeg-n8.1-latest-linux64-gpl-8.1', 'bin', 'ffmpeg'),
  recycleH: Number(env.NANA_RECYCLE_H) || 24,
  ports: { api: 9997 + OFF, rtsp: 8554 + OFF, rtmp: 1935 + OFF, hls: 8888 + OFF, whep: 8889 + OFF, udp: 8189 + OFF, cdp: 9322 + OFF },
};
const log = (s) => console.log(`${new Date().toTimeString().slice(0, 8)} [stream] ${s}`);
let stopping = false;
const kids = new Set();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── MediaMTX ──────────────────────────────────────────────────
function startMediamtx() {
  const e = { ...env, MTX_APIADDRESS: `127.0.0.1:${cfg.ports.api}`, MTX_RTSPADDRESS: `127.0.0.1:${cfg.ports.rtsp}`, MTX_RTMPADDRESS: `127.0.0.1:${cfg.ports.rtmp}`, MTX_HLSADDRESS: `${cfg.hlsHost}:${cfg.ports.hls}`, MTX_WEBRTCADDRESS: `:${cfg.ports.whep}`, MTX_WEBRTCLOCALUDPADDRESS: `:${cfg.ports.udp}` };
  delete e.RESIDENT_BRIDGE_KEY; delete e.CLAUDE_API_KEY; delete e.NANA_RTMP_URL; delete e.NANA_TWITCH_URL; delete e.NANA_KICK_URL;
  const p = spawn(cfg.mtxBin, [cfg.mtxConfig], { env: e, stdio: ['ignore', 'pipe', 'pipe'] });
  kids.add(p);
  const pipe = (d) => { for (const l of String(d).split('\n')) if (/WAR|ERR/.test(l)) log(`mediamtx: ${l.replace(/^\S+ \S+ /, '').slice(0, 200)}`); };
  p.stdout.on('data', pipe); p.stderr.on('data', pipe);
  p.on('exit', (code) => { kids.delete(p); log(`mediamtx exited (${code})`); if (!stopping) setTimeout(startMediamtx, 2000); });
  return p;
}
const api = async (p) => { const r = await fetch(`http://127.0.0.1:${cfg.ports.api}${p}`); if (!r.ok) throw new Error(`api ${r.status}`); return r.json(); };
async function pathState() { try { const j = await api(`/v3/paths/get/${cfg.path}`); return { ready: !!j.ready, bytes: j.inboundBytes || 0, readers: (j.readers || []).length }; } catch { return { ready: false, bytes: 0, readers: 0 }; } }

// ── the push to YouTube (only with NANA_RTMP_URL) ───────────────
// ffmpeg reads the path from MediaMTX (RTSP, this machine) and sends it as RTMP: the picture is made again (x264) and the
// song is turned into AAC. The address holds the stream key: it is never written to the log (ffmpeg's own output is dropped), but
// it is in ffmpeg's argument list like any command line. Started when the path is ready, started again when it ends.
async function pushLoop() {
  if (cfg.mode !== 'whip') return;
  if (!cfg.rtmp) { log('no NANA_RTMP_URL: nothing is pushed (local preview only)'); return; }
  while (!stopping) {
    if (!(await pathState()).ready) { await sleep(2000); continue; }
    // The page's encoder starts small (480p for ~30 s while it finds the bandwidth) and its keyframes are rare: YouTube wants a steady
    // size and a keyframe every 2 s, so the picture is made again here (x264, 1080p30, 4.5 Mbit). NANA_PUSH=copy sends it as it is.
    const video = env.NANA_PUSH === 'copy' ? ['-c:v', 'copy']
      : ['-vf', `scale=${cfg.size[0]}:${cfg.size[1]},fps=${cfg.fps}`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-b:v', '4500k', '-maxrate', '4500k', '-bufsize', '9000k', '-g', String(cfg.fps * 2), '-pix_fmt', 'yuv420p'];
    const args = ['-hide_banner', '-loglevel', 'error', '-rtsp_transport', 'tcp', '-i', `rtsp://127.0.0.1:${cfg.ports.rtsp}/${cfg.path}`,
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

// ── the pushes to Twitch / Kick (only with NANA_TWITCH_URL / NANA_KICK_URL; Kick is rtmps://…:443/app/<key>) ──────────────
// A separate ffmpeg (stream/twitch.js): reads `nana` back from MediaMTX, GPU decode + scale to 1080p, NVENC 6000k. It never touches the
// main encode: if it dies or Twitch refuses, only this loop backs off (5 s doubling to 60 s) and tries again. The URL is never logged.
async function socialLoop(job) {
  let wait = 5000;
  while (!stopping) {
    if (!(await pathState()).ready) { await sleep(2000); continue; }
    const e = { ...env }; delete e.RESIDENT_BRIDGE_KEY; delete e.CLAUDE_API_KEY; delete e.NANA_RTMP_URL; delete e.NANA_TWITCH_URL; delete e.NANA_KICK_URL;
    const t = Date.now();
    const p = spawn(cfg.ffmpeg, job.args, { env: e, stdio: ['ignore', 'ignore', 'pipe'] });
    kids.add(p);
    let last = ''; p.stderr.on('data', (d) => { for (const l of String(d).split('\n')) if (l.trim()) last = redact(l.split(job.url).join('<hidden>')).slice(0, 160); });
    p.on('error', (err) => { last = `spawn: ${err.code || err.message}`; });
    log(`pushing to ${job.name}`);
    const code = await new Promise((r) => p.on('exit', r));
    kids.delete(p);
    wait = nextTwitchWait(wait, Date.now() - t);
    log(`${job.name} push ended (${code})${last ? `: ${last}` : ''}; again in ${wait / 1000} s (the main output is not affected)`);
    await sleep(wait);
  }
}
function pushLoops() {
  for (const job of buildPushJobs({ rtspUrl: `rtsp://127.0.0.1:${cfg.ports.rtsp}/${cfg.path}`, twitchUrl: cfg.twitch, kickUrl: cfg.kick, fps: cfg.fps })) socialLoop(job);
}

// ── the push to YouTube in x11 mode (stream/push.js): its own ffmpeg, the finished path sent on as it is, opened again by itself ──
let youtube = null;
function youtubePush() {
  if (cfg.mode === 'whip' || !cfg.rtmp) return;
  const e = { ...env }; for (const k of ['RESIDENT_BRIDGE_KEY', 'CLAUDE_API_KEY', 'YT_API_KEY', ...PUSH_KEYS]) delete e[k];
  youtube = new Push({ name: 'YouTube', ffmpeg: cfg.ffmpeg, srcUrl: `rtmp://127.0.0.1:${cfg.ports.rtmp}/${cfg.path}`, url: cfg.rtmp, env: e, kids, log, ready: async () => (await pathState()).ready });
  const file = path.join(ROOT, 'logs', 'youtube-push.json'); // (read by the brain's /health)
  const note = () => { try { fs.writeFileSync(file, JSON.stringify({ at: Date.now(), ...youtube.status() })); } catch { /* the next one */ } };
  setInterval(note, 5000).unref(); youtube.run().catch((err) => log(`YouTube: the push loop ended: ${hideKey(err.message)}`));
}
const hideKey = (l) => redact(String(l).split(cfg.rtmp).join('<hidden>'));

// ── the stand-by slate ───────────────────────────────────────────
// While the camera is down (Chrome/ffmpeg restarting, ~30 s) a still picture (stream/slate.png, drawn by stream/make-slate.py) + silence
// is pushed to the same MediaMTX path `nana` (and to the RTMP address when set), so viewers see the slate, not "stream not found".
// Switching: MediaMTX lets a new publisher take over a path (overridePublisher), so the camera's ffmpeg simply replaces the slate on
// `nana`; YouTube allows one connection per key, so the slate's YouTube push is its own process and is stopped just before the camera's
// ffmpeg connects. The slate carries no music (silence): the camera's own sound sink is gone while it restarts.
const SLATE = path.join(HERE, 'slate.png');
const slates = new Map(); // 'mtx' | 'yt' -> child
function slateOn() {
  if (stopping || !fs.existsSync(SLATE)) return;
  const targets = { mtx: `rtmp://127.0.0.1:${cfg.ports.rtmp}/${cfg.path}` };
  if (cfg.rtmp && cfg.mode === 'whip') targets.yt = cfg.rtmp; // (x11: the YouTube push reads this path, so it carries the slate too)
  for (const [name, url] of Object.entries(targets)) {
    if (slates.has(name)) continue;
    const [w, h] = cfg.size;
    const a = ['-hide_banner', '-loglevel', 'error', '-re', '-loop', '1', '-framerate', String(cfg.fps), '-i', SLATE, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
      '-vf', `scale=${w}:${h},format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-profile:v', 'high', '-b:v', '1800k', '-maxrate', '1800k', '-bufsize', '3600k', '-g', String(cfg.fps * 2),
      '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', '-flvflags', 'no_duration_filesize', '-f', 'flv', url];
    const p = spawn(cfg.ffmpeg, a, { stdio: ['ignore', 'ignore', 'ignore'] });
    kids.add(p); slates.set(name, p);
    p.on('exit', () => { kids.delete(p); if (slates.get(name) === p) slates.delete(name); });
    log(`slate on (${name === 'yt' ? 'RTMP address' : 'MediaMTX'})`);
  }
}
function slateOff(name) {
  for (const [n, p] of [...slates]) if (!name || n === name) { slates.delete(n); try { p.kill('SIGTERM'); } catch { /* gone */ } log(`slate off (${n})`); }
}

// ── the login ─────────────────────────────────────────────────
function cameraLogin() {
  if (IS_APP) return Promise.resolve({ token: '', hours: 0, app: true });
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

// Old Chrome profiles of this launcher (a killed run leaves one, ~100 MB each): delete those no running process uses.
function sweepStaleProfiles() {
  const used = [];
  try { for (const pid of fs.readdirSync('/proc')) if (/^\d+$/.test(pid)) { try { used.push(fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8')); } catch { /* gone */ } } } catch { return; }
  const all = used.join('\0');
  let n = 0;
  for (const d of fs.readdirSync(os.tmpdir())) {
    if (!d.startsWith(cfg.chromePrefix)) continue;
    const dir = path.join(os.tmpdir(), d);
    if (all.includes(`--user-data-dir=${dir}`)) continue; // in use: never touch
    try { fs.rmSync(dir, { recursive: true, force: true }); n++; } catch { /* busy */ }
  }
  if (n) log(`removed ${n} stale chrome profile(s)`);
}

// ── Chrome ────────────────────────────────────────────────────
async function runChrome(login) {
  const [w, h] = cfg.size;
  sweepStaleProfiles();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), cfg.chromePrefix));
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
    if (!login.app) await cdp.send('Storage.setCookies', { cookies: [{ name: 'zoo_session', value: login.token, domain: game.hostname, path: '/', httpOnly: true, sameSite: 'Lax', secure: game.protocol === 'https:', expires: Math.floor(Date.now() / 1000) + login.hours * 3600 - 60 }] });
    login.token = '';
    const q = new URLSearchParams({ live: '1', gpu: '0', publish: `whip:http://127.0.0.1:${cfg.ports.whep}/${cfg.path}/whip`, kbps: String(cfg.kbps), fps: String(cfg.fps) });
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

// ── x11 mode: Xvfb + headful Chrome (GPU) + ffmpeg x11grab -> NVENC ────────
const run = (cmd, args, opts = {}) => new Promise((res) => { const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'ignore'], ...opts }); let o = ''; p.stdout.on('data', (d) => { o += d; }); p.on('error', () => res('')); p.on('exit', () => res(o.trim())); });
const redact = (l) => l.replace(/rtmps?:\/\/(?!127\.0\.0\.1)\S+/g, 'rtmp://<hidden>');
function procsWith(needle) { // pids whose command line holds `needle`, with their cpu ticks
  const out = [];
  for (const d of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    try {
      if (!fs.readFileSync(`/proc/${d}/cmdline`, 'latin1').includes(needle)) continue;
      const f = fs.readFileSync(`/proc/${d}/stat`, 'utf8').replace(/^.*\) /, '').split(' ');
      out.push(Number(f[11]) + Number(f[12]));
    } catch { /* gone */ }
  }
  return out;
}
const ticks = (needle) => procsWith(needle).reduce((a, b) => a + b, 0);

let activeSink = '';
async function runX11(login) {
  const [w, h] = cfg.size;
  const disp = `:${cfg.display}`;
  sweepStaleProfiles();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), cfg.chromePrefix));
  const mine = [];
  let dead = '';
  const spawnKid = (name, cmd, args, o = {}) => { const p = spawn(cmd, args, o); kids.add(p); mine.push(p); p.on('exit', (c) => { kids.delete(p); if (!dead) dead = `${name} exited (${c})`; }); return p; };
  let sinkId = '';
  const cleanup = async () => {
    for (const p of mine.slice().reverse()) { try { p.kill('SIGTERM'); } catch { /* gone */ } }
    await sleep(300); slateOn(); // the picture goes on while Chrome and ffmpeg are started again
    if (sinkId) { await run('pactl', ['unload-module', sinkId]); sinkId = ''; activeSink = ''; }
    await sleep(1500);
    for (const p of mine) { try { p.kill('SIGKILL'); } catch { /* gone */ } }
    fs.rmSync(profile, { recursive: true, force: true });
  };
  try {
    // the virtual screen
    try { fs.rmSync(`/tmp/.X11-unix/X${cfg.display}`, { force: true }); fs.rmSync(`/tmp/.X${cfg.display}-lock`, { force: true }); } catch { /* none */ }
    spawnKid('xvfb', 'Xvfb', [disp, '-screen', '0', `${w}x${h}x24`, '-nolisten', 'tcp', '-ac'], { stdio: 'ignore' });
    for (let i = 0; i < 50 && !fs.existsSync(`/tmp/.X11-unix/X${cfg.display}`) && !dead; i++) await sleep(100);
    if (dead) throw new Error(dead);
    // the audio: a virtual sink (Chrome plays into it, ffmpeg records its monitor); no pulse = silent track
    for (const l of (await run('pactl', ['list', 'short', 'modules'])).split('\n')) if (new RegExp(`module-null-sink\\s+sink_name=${cfg.sink}\\b`).test(l)) await run('pactl', ['unload-module', l.split('\t')[0]]); // a sink left by a killed run
    sinkId = await run('pactl', ['load-module', 'module-null-sink', `sink_name=${cfg.sink}`, `sink_properties=device.description=${cfg.sink}`]);
    const audio = /^\d+$/.test(sinkId); activeSink = sinkId;
    if (!audio) { sinkId = ''; log('no audio server: the stream carries a silent track'); }
    const xenv = { ...env, DISPLAY: disp, ...(audio ? { PULSE_SINK: cfg.sink } : {}) };
    delete xenv.RESIDENT_BRIDGE_KEY; delete xenv.CLAUDE_API_KEY; delete xenv.NANA_RTMP_URL; delete xenv.NANA_TWITCH_URL; delete xenv.NANA_KICK_URL;
    const args = [
      '--kiosk', '--app=about:blank', `--remote-debugging-port=${cfg.ports.cdp}`, `--user-data-dir=${profile}`, `--window-position=0,0`, `--window-size=${w},${h}`,
      `--use-angle=${cfg.angle}`, ...(cfg.angle === 'vulkan' ? ['--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE', '--disable-vulkan-surface'] : []), ...(env.NANA_CHROME_FLAGS ? env.NANA_CHROME_FLAGS.split(' ') : []),
      ...(PROFILE && !audio ? ['--mute-audio'] : []), // (a test stack with no sink of its own never plays to the speakers)
      '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-zero-copy',
      '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', '--disable-infobars', '--noerrdialogs', '--disable-session-crashed-bubble', '--hide-crash-restore-bubble',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion,Translate,TranslateUI,TranslateSubFrames', '--disable-translate', '--disable-component-update', '--disable-sync',
    ];
    fs.mkdirSync(path.join(profile, 'Default'), { recursive: true }); // no translate bubble over the picture
    fs.writeFileSync(path.join(profile, 'Default', 'Preferences'), JSON.stringify({ translate: { enabled: false }, translate_blocked_languages: ['vi', 'en'], intl: { selected_languages: 'vi,en' } }));
    spawnKid('chrome', cfg.chrome, args, { env: xenv, stdio: ['ignore', 'ignore', 'ignore'] });
    let ver = null;
    for (let i = 0; i < 75 && !ver && !dead; i++) { try { ver = await (await fetch(`http://127.0.0.1:${cfg.ports.cdp}/json/version`)).json(); } catch { await sleep(200); } }
    if (!ver) throw new Error(dead || 'chrome did not start');
    const cdp = new Cdp(ver.webSocketDebuggerUrl); await cdp.ready;
    const game = new URL(cfg.page);
    if (!login.app) await cdp.send('Storage.setCookies', { cookies: [{ name: 'zoo_session', value: login.token, domain: game.hostname, path: '/', httpOnly: true, sameSite: 'Lax', secure: game.protocol === 'https:', expires: Math.floor(Date.now() / 1000) + login.hours * 3600 - 60 }] });
    login.token = '';
    const { targetInfos } = await cdp.send('Target.getTargets');
    const tgt = targetInfos.find((t) => t.type === 'page');
    if (!tgt) throw new Error('chrome has no page');
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: tgt.targetId, flatten: true });
    // the app's world: NANA_STAGE=v2 films the new stage (Nana + home, ?stage=v2); default v1 = the old game-copy world
    const q = new URLSearchParams(IS_APP ? { ...(cfg.stage !== 'v1' ? { stage: cfg.stage } : {}), stream: '1' } : { live: '1', stream: '1', gpu: '0' });
    await cdp.send('Page.navigate', { url: `${cfg.page}/?${q}${cfg.extra ? `&${cfg.extra}` : ''}` }, sessionId);
    const gl = await cdp.send('Runtime.evaluate', { expression: `(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); if (!g) return 'no-webgl'; const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`, returnByValue: true }, sessionId).catch(() => ({ result: { value: '?' } }));
    const renderer = String(gl.result.value);
    log(`camera page open at ${cfg.page} on ${disp} (${w}x${h}, angle ${cfg.angle}); WebGL renderer: ${renderer}`);
    if (/swiftshader|llvmpipe|software|no-webgl/i.test(renderer)) throw new Error(`WebGL is software (${renderer}): refusing to stream it`);
    await sleep(6000); // let the world draw before the first frame goes out

    // ffmpeg: screen (+ the sink's monitor) -> NVENC -> MediaMTX (RTMP, AAC) [+ MediaMTX nana-web (RTSP, Opus)] [+ YouTube]
    const k = cfg.bitrateK;
    const a = ['-hide_banner', '-loglevel', 'warning', '-nostats', '-progress', 'pipe:1',
      '-f', 'x11grab', '-framerate', String(cfg.fps), '-video_size', `${w}x${h}`, '-draw_mouse', '0', '-i', disp];
    if (audio) a.push('-thread_queue_size', '1024', '-f', 'pulse', '-i', `${cfg.sink}.monitor`); else a.push('-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo');
    a.push('-map', '0:v', '-map', '1:a', '-map', '1:a',
      // (owner 21/12 "màu không tươi": untagged and BT.601 by default, but every player reads HD as BT.709: greens came out dull, reds orange)
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-c:v', 'h264_nvenc', '-preset', cfg.preset, '-tune', 'hq', '-rc', 'cbr', '-b:v', `${k}k`, '-maxrate', `${k}k`, '-bufsize', `${2 * k}k`, '-g', String(cfg.fps * 2), '-bf', '2', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-c:a:0', 'aac', '-b:a:0', '160k', '-c:a:1', 'libopus', '-b:a:1', '128k', '-ar', '48000', '-ac', '2', '-flags', '+global_header', '-flvflags', 'no_duration_filesize');
    const outs = [`[f=flv:select=\\'v:0,a:0\\']rtmp://127.0.0.1:${cfg.ports.rtmp}/${cfg.path}`, `[f=rtsp:rtsp_transport=tcp:select=\\'v:0,a:1\\']rtsp://127.0.0.1:${cfg.ports.rtsp}/${cfg.path}-web`];
    a.push('-f', 'tee', outs.join('|'));
    const ff = spawnKid('ffmpeg', cfg.ffmpeg, a, { env: xenv, stdio: ['ignore', 'pipe', 'pipe'] });
    let st = {}; let buf = '';
    ff.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); const m = /^(\w+)=(.*)$/.exec(l); if (m) st[m[1]] = m[2].trim(); } });
    let errs = ''; ff.stderr.on('data', (d) => { for (const l of String(d).split('\n')) if (l.trim()) { errs = redact(l).slice(0, 200); log(`ffmpeg: ${errs}`); } });
    for (let i = 0; i < 40 && !(Number(st.frame) > 0) && !dead; i++) await sleep(250);
    slateOff(); // the camera's frames are on the path: the slate is done
    log(`ffmpeg started (NVENC): MediaMTX (YouTube: ${youtube ? 'its own push' : 'off'})`);

    const t0 = Date.now(); let prev = { frame: 0, at: Date.now(), chrome: ticks(profile), ff: ticks(`-i\0${disp}\0`), enc: 0 }; let stuck = 0, dup0 = 0, bytes0 = (await pathState()).bytes;
    const hz = 100;
    while (!dead && !stopping && Date.now() - t0 < cfg.recycleH * 3600 * 1000) {
      for (let i = 0; i < 30 && !dead && !stopping; i++) await sleep(1000); // 30 s between reports, but a dead child is seen within a second (the slate goes on at once)
      if (dead) break;
      const now = Date.now(), dt = (now - prev.at) / 1000, frame = Number(st.frame) || 0;
      const fps = ((frame - prev.frame) / dt).toFixed(1);
      const c = ticks(profile), f = ticks(`-i\0${disp}\0`); // (this display's x11grab only: a test stack's ffmpeg is not counted)
      const cpuC = ((c - prev.chrome) / hz / dt * 100).toFixed(0), cpuF = ((f - prev.ff) / hz / dt * 100).toFixed(0);
      const bytes1 = (await pathState()).bytes, kbit = Math.round((bytes1 - bytes0) * 8 / dt / 1000); bytes0 = bytes1;
      const enc = await run('nvidia-smi', ['--query-gpu=utilization.encoder,utilization.gpu', '--format=csv,noheader,nounits']);
      log(`ffmpeg ${fps} fps (speed ${st.speed || '?'}, ${kbit} kbps out, dropped ${st.drop_frames || 0}, dup ${st.dup_frames || 0}) | NVENC/GPU % ${enc.replace(/\s/g, '')} | cpu % chrome ${cpuC} ffmpeg ${cpuF}${youtube ? ` | YouTube ${youtube.up ? 'on' : 'NOT ON AIR'} (opened ${youtube.opens}x)` : ''}`);
      // a start-up clock race between the audio and the screen makes ffmpeg repeat frames (~28/s = a picture that moves 2 times a second): start over
      const dupNow = Number(st.dup_frames) || 0, dupRate = (dupNow - dup0) / dt; dup0 = dupNow;
      if (dupRate > 5) { log(`ffmpeg repeats ${dupRate.toFixed(0)} frames/s (clock race): restarting`); break; }
      stuck = frame === prev.frame ? stuck + 1 : 0;
      prev = { frame, at: now, chrome: c, ff: f };
      if (stuck >= 2) { log('ffmpeg made no new frames for a minute: restarting'); break; }
    }
    if (dead) log(dead);
    cdp.close();
  } finally { await cleanup(); }
}

async function cameraLoop() {
  let wait = 3000;
  while (!stopping) {
    slateOn();
    try {
      const login = await cameraLogin();
      const t = Date.now();
      await (cfg.mode === 'whip' ? runChrome(login) : runX11(login));
      wait = Date.now() - t > 60000 ? 3000 : Math.min(wait * 2, 30000);
    } catch (err) { log(`camera: ${err.message}`); wait = Math.min(wait * 2, 30000); }
    if (!stopping) slateOn();
    if (!stopping) await sleep(wait);
  }
}

function stop() {
  if (stopping) return;
  stopping = true;
  log('stopping');
  youtube?.stop();
  for (const k of kids) { try { k.kill('SIGTERM'); } catch { /* gone */ } }
  if (activeSink) spawnSync('pactl', ['unload-module', activeSink]);
  setTimeout(() => process.exit(0), 3500).unref();
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);

startMediamtx();
for (let i = 0; i < 50; i++) { try { await api('/v3/config/global/get'); break; } catch { await sleep(200); } }
log(`mode ${cfg.mode}${PROFILE ? ` [profile ${PROFILE}: no platform push]` : ''}; media server up: WHEP http://<host>:${cfg.ports.whep}/${cfg.path}/whep  LL-HLS http://<host>:${cfg.ports.hls}/${cfg.path}/index.m3u8`);
pushLoop();
youtubePush();
pushLoops();
await cameraLoop();
