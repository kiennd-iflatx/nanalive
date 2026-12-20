/**
 * Nana Live's page server (this machine only, 127.0.0.1:NANA_APP_PORT, default 7792): serves the built page (dist/) and
 * relays between the brain and the page. In place of the game server 3600:
 *   /resident  the brain (socket.io-client, auth { key } = RESIDENT_BRIDGE_KEY, the same v1 JSON of event 'resident')
 *   /page      the live page: the body. It checks and runs the brain's commands and answers them (done, state).
 * One brain and one page at a time (a newer one replaces the older, which is told and does not reconnect).
 * A command while no page is up is answered done ok:false 'no page'. The key is read from the env or nana-live/.env, never logged.
 *   node app/server.js            (npm run build in app/ first)
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(process.env.NANA_APP_DIST || path.join(HERE, 'dist')); // (a test instance serves its own build: NANA_APP_DIST)
const PORT = Number(process.env.NANA_APP_PORT) || 7792;
const HOST = process.env.NANA_APP_HOST || '127.0.0.1';
const log = (s) => console.log(`${new Date().toTimeString().slice(0, 8)} [app] ${s}`);

// The bridge key: the environment, else the .env file the brain reads (only this one variable is taken; nothing printed)
if (!process.env.RESIDENT_BRIDGE_KEY) {
  try {
    const file = process.env.NANA_ENV_FILE || path.join(HERE, '..', '.env');
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = /^\s*RESIDENT_BRIDGE_KEY\s*=\s*(.*)\s*$/.exec(line);
      if (m) process.env.RESIDENT_BRIDGE_KEY = m[1].replace(/^(['"])(.*)\1$/, '$2');
    }
  } catch { /* no file: no brain can connect */ }
}
function keyOk(given, want = process.env.RESIDENT_BRIDGE_KEY) {
  if (typeof want !== 'string' || !want || typeof given !== 'string' || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, brain: !!brain, page: !!page }));
    return;
  }
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.normalize(path.join(DIST, rel));
  if (!file.startsWith(DIST + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end(); return; }
    const ext = path.extname(file);
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'content-length': st.size, 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=86400' });
    fs.createReadStream(file).pipe(res);
  });
});

const io = new Server(server, { serveClient: false, maxHttpBufferSize: 64 * 1024 });
let brain = null, page = null;
// the brain's last music, played again to a page that (re)connects (the stream's page reloads; the brain sends music only
// when a scene picks a new track, and the stream's audio clock and the camera's cuts on the bar need it): kept in logs/
const MUSIC_FILE = path.join(path.resolve(HERE, '..', process.env.NANA_LOG_DIR || 'logs'), 'app-last-music.json'); // (dev stack: NANA_LOG_DIR=logs/dev)
let lastMusic = null;
try { lastMusic = JSON.parse(fs.readFileSync(MUSIC_FILE, 'utf8')); } catch { /* none yet */ }

const toBrain = (msg) => { if (brain && brain.connected) brain.emit('resident', msg); };
const toPage = (msg) => { if (page && page.connected) { page.emit('resident', msg); return true; } return false; };

const B = io.of('/resident');
B.use((socket, next) => (keyOk(socket.handshake && socket.handshake.auth && socket.handshake.auth.key) ? next() : next(new Error('unauthorized'))));
B.on('connection', (socket) => {
  if (brain && brain !== socket) { brain.emit('resident', { t: 'event', kind: 'replaced' }); brain.disconnect(true); }
  brain = socket;
  log('brain connected');
  if (!toPage({ t: 'brain' })) socket.emit('resident', { t: 'event', kind: 'hello', v: 1 }); // (the page sends hello + its full state; none yet: hello alone)
  socket.on('disconnect', () => { if (brain === socket) { brain = null; log('brain left'); toPage({ t: 'cmd', id: 'srv-body', op: 'body', on: true }); } }); // (no brain: she lives on her own)
  socket.on('resident', (cmd) => {
    if (!cmd || typeof cmd !== 'object') return;
    if (cmd.t === 'cmd' && cmd.op === 'music') {
      lastMusic = cmd.url ? { t: 'cmd', op: 'music', url: cmd.url, title: cmd.title ?? null, volume: cmd.volume ?? null } : null;
      try { fs.writeFileSync(MUSIC_FILE, JSON.stringify(lastMusic)); } catch { /* logs/ missing: memory only */ }
    }
    if (!toPage(cmd) && cmd.t === 'cmd') socket.emit('resident', { t: 'event', kind: 'done', id: cmd.id ?? null, ok: false, err: 'no page' });
  });
});

const P = io.of('/page');
P.use((socket, next) => { // the page is this machine's (the stream's Chrome, a dev's browser through an ssh tunnel)
  const a = socket.handshake.address || '';
  return /^(::1|127\.|::ffff:127\.)/.test(a) ? next() : next(new Error('local only'));
});
P.on('connection', (socket) => {
  if (page && page !== socket) { page.emit('resident', { t: 'replaced' }); page.disconnect(true); }
  page = socket;
  log('page connected');
  if (lastMusic) setTimeout(() => { if (page === socket) toPage({ ...lastMusic, id: 'srv-music' }); }, 2000);
  socket.on('disconnect', () => { if (page === socket) { page = null; log('page left'); } });
  socket.on('resident', (msg) => { if (page === socket && msg && typeof msg === 'object') toBrain(msg); });
});

server.listen(PORT, HOST, () => log(`page http://${HOST}:${PORT}/ (stream: /?stream=1)  brain: /resident  key: ${process.env.RESIDENT_BRIDGE_KEY ? 'set' : 'NOT SET (no brain can connect)'}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { io.close(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 1500).unref(); });
