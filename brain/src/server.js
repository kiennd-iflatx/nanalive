// The brain's two doors. (1) A socket.io CLIENT of the game server: namespace /resident of cfg.game.url (default
// http://127.0.0.1:3600), handshake auth { key } = RESIDENT_BRIDGE_KEY (never logged); messages are the v1 JSON of event
// 'resident' (see protocol.js fromGame); reconnects with a growing wait. (2) A small http server on cfg.host:cfg.port ONLY for
// /health and the mp3 files of the music folder at /music/<file> (Range support): the camera page plays those URLs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { io as connect } from 'socket.io-client';
import { fromGame, parseTabMessage } from './protocol.js';

const MP3_RE = /^[A-Za-z0-9._-]+\.(mp3|m4a|wav)$/i; // (music files: mp3, m4a (Opus in MP4 plays in Chrome), wav)
const AUDIO_TYPE = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav' };


// The owner's test page (LAN, port cfg.testPort, default 7790): the live video on top (MediaMTX's HLS player, port 8888,
// path nana) and a chat box under it. A line typed here goes straight into the brain as a viewer chat (src 'dev').
const TEST_PAGE = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Nana live – thử</title><style>
*{box-sizing:border-box}body{margin:0;background:#1d1a16;color:#3b2a1a;font:16px system-ui,sans-serif}
.wrap{max-width:1280px;margin:0 auto;padding:12px}
.vid{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden}
.vid video{position:absolute;inset:0;width:100%;height:100%;background:#000}
.off{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:8%;background:radial-gradient(ellipse at 50% 60%,#4a2f1a 0%,#2a1b10 55%,#150e08 100%);color:#ffe2b0;font:600 clamp(16px,2.6vw,30px)/1.5 system-ui,sans-serif;transition:opacity .6s}
.off.hide{opacity:0;pointer-events:none;visibility:hidden;transition:opacity .6s,visibility 0s .6s}#unm{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:5;padding:18px 28px;font-size:clamp(18px,3vw,32px);border-radius:14px;box-shadow:0 4px 24px #000a}#unm.gone{display:none}.off span{max-width:30em;text-shadow:0 0 18px #ff9a3c88}
form{display:flex;gap:8px;margin-top:10px}
input{min-width:0;padding:10px;border:2px solid #7a5230;border-radius:8px;font:16px system-ui;background:#fff8ec}
#name{flex:0 0 28%}#text{flex:1 1 auto}
button{flex:none;padding:10px 14px;border:2px solid #4d6b2a;border-radius:8px;background:#6f9a3a;color:#fff;font-weight:700;cursor:pointer}
ul:empty{display:none}ul{list-style:none;margin:10px 0 0;padding:10px;background:#fff8ec;border-radius:8px;max-height:30vh;overflow:auto}
li{margin:2px 0}b{color:#8a3b1a}
#tap{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:6;padding:18px 28px;font-size:clamp(18px,3vw,32px);border-radius:14px}#tap.gone{display:none}
li .yt{display:inline-block;margin-right:5px;padding:0 4px;border-radius:4px;background:#e0261b;color:#fff;font:700 10px/16px system-ui;vertical-align:1px}li .tw{background:#9146ff}li .kk{background:#53fc18;color:#0b0e0f}li.nana{background:#ffe9d6;border-radius:6px;padding:2px 6px}li.nana b{color:#c2457a}li .t{color:#9a8a78;font-size:12px;margin-left:6px}
</style><script src="/player.js"></script></head><body><div class="wrap"><!--NANA_BADGE-->
<div class="vid"><video id="v" muted autoplay playsinline controls></video><div class="off" id="off"><span id="offmsg"></span></div><button type="button" id="unm" class="gone">🔊 Bấm để bật tiếng</button><button type="button" id="tap" class="gone">▶ Bấm để xem Nana</button></div>
<form id="f"><input id="name" value="Khách" maxlength="24"><input id="text" placeholder="Nhắn cho Nana…" maxlength="140" autocomplete="off"><button>Gửi</button></form>
<details id="dd" style="margin-top:8px;color:#e8d8c0"><summary>Thử donate (chỉ để thử, không có tiền thật)</summary><form id="df" style="flex-wrap:wrap"><input id="dname" value="Bin" maxlength="24" style="flex:0 0 22%"><input id="damt" value="50000" inputmode="decimal" style="flex:0 0 18%"><select id="dcur" style="padding:10px;border-radius:8px"><option>VND</option><option>USD</option><option>EUR</option><option>JPY</option></select><input id="dmsg" placeholder="Lời nhắn (#hat len, #scarf do, #dance robot, #cook canh chua)" maxlength="140" style="flex:1 1 40%"><button>Donate</button></form></details>
<ul id="log"></ul></div><script>
(function () { const df = document.getElementById('df'); if (!df) return; df.addEventListener('submit', async function (e) { e.preventDefault(); try { await fetch('/donate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: document.getElementById('dname').value, amount: Number(document.getElementById('damt').value), currency: document.getElementById('dcur').value, text: document.getElementById('dmsg').value }) }); } catch (err) {} }); })();
NanaPlayer.start({ /*NANA_OPTS*/video: document.getElementById('v'), off: document.getElementById('off'), msg: document.getElementById('offmsg'), box: document.querySelector('.vid'), tap: document.getElementById('tap') });
const f = document.getElementById('f'), t = document.getElementById('text'), n = document.getElementById('name'), log = document.getElementById('log');
// (interact) the chat box shows every line as it happens: the viewers' and Nana's own (GET /feed, every 800 ms)
const mine = new Set(); let seq = 0;
function line(who, text, cls, at, src) { const li = document.createElement('li'); if (cls) li.className = cls; const b = document.createElement('b'); b.textContent = who + ': '; if (src === 'youtube' || src === 'twitch' || src === 'kick') { const y = document.createElement('span'); y.className = src === 'twitch' ? 'yt tw' : src === 'kick' ? 'yt kk' : 'yt'; y.textContent = src === 'twitch' ? 'TW' : src === 'kick' ? 'KICK' : 'YT'; li.append(y); } li.append(b, text); if (at) { const s = document.createElement('span'); s.className = 't'; s.textContent = new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); li.append(s); } log.prepend(li); while (log.children.length > 80) log.lastChild.remove(); return li; }
async function poll() {
  try {
    const r = await fetch('/feed?after=' + seq, { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); for (const x of j.items) { if (!mine.delete(x.seq)) line(x.who, x.text, x.kind === 'nana' ? 'nana' : '', x.at, x.src); } seq = j.seq; }
  } catch (e) {}
  setTimeout(poll, 800);
}
poll();
f.onsubmit = async (e) => { e.preventDefault(); const text = t.value.trim(); if (!text) return; t.value = '';
  const li = line(n.value, text, '', Date.now());
  try { const r = await fetch('/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: n.value, text }) }); if (!r.ok) li.append(' (lỗi)'); else { const j = await r.json(); if (j.seq > seq) mine.add(j.seq); } } catch { li.append(' (lỗi)'); } };
const vv = document.getElementById('v'), unm = document.getElementById('unm');
function chk() { unm.classList.toggle('gone', !(vv.muted && !vv.paused)); }
unm.addEventListener('click', function () { vv.muted = false; vv.volume = 1; vv.play(); try { localStorage.setItem('nanaUnmuted', '1'); } catch (e) {} chk(); });
['volumechange', 'playing', 'pause'].forEach(function (k) { vv.addEventListener(k, chk); });
setInterval(chk, 1000); chk();
</script></body></html>`;

// (dev stack) the HLS path / port the page plays: config hls { path, port, proxy } (dev: nana-dev on the dev MediaMTX); default nana :8888
export function hlsOf(cfg = {}) {
  const path = /^[A-Za-z0-9-]+$/.test(cfg.hls?.path || '') ? cfg.hls.path : 'nana';
  return { path, port: Number(process.env.NANA_HLS_PORT || cfg.hls?.port || 8888), proxy: cfg.hls?.proxy === true };
}
/** the owner's page for this brain: the donate box only when donate is on; a test profile gets its badge and its own HLS path */
export function renderTestPage(cfg = {}) {
  let page = cfg.donate?.enabled === true && cfg.donate?.fakeInput !== false ? TEST_PAGE : TEST_PAGE.replace(/<details id="dd"[\s\S]*?<\/details>\n?/, '');
  const hls = hlsOf(cfg);
  if (hls.path !== 'nana' || hls.proxy) page = page.replace('/*NANA_OPTS*/', `path: ${JSON.stringify(hls.path)}, proxy: ${hls.proxy}, `);
  if (cfg.badge) {
    const b = String(cfg.badge).replace(/[<>&"]/g, '');
    page = page.replace('<!--NANA_BADGE-->', `<div id="badge" style="position:fixed;top:8px;left:8px;z-index:50;padding:6px 14px;border-radius:8px;background:#d4161c;color:#fff;font:800 18px/1.2 system-ui;letter-spacing:.06em;box-shadow:0 2px 12px #000a">${b}</div><div style="margin:0 0 8px;padding:6px 10px 6px 160px;border:2px dashed #d4161c;border-radius:8px;color:#ffb4b4;font:600 14px system-ui">${b}: không phải live; không đẩy lên nền tảng nào. Trang live thật là :${cfg.liveTestPort || 7790}.</div>`)
      .replace('<title>Nana live – thử</title>', `<title>[${b}] Nana – thử</title>`);
  }
  return page;
}

/** (interact: exported for the tests) the test page's requests: /, /player.js, /hls.min.js, GET /feed, POST /chat */
export function testPageHandler({ brain }) {
  const hls = hlsOf(brain.cfg);
  return (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/test')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(renderTestPage(brain.cfg)); return;
    }
    if (req.method === 'GET' && url.pathname === '/player.js') { // (interact) the low-latency player with its phone fallbacks
      try { res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-cache' }); res.end(fs.readFileSync(new URL('../static/player.js', import.meta.url))); } catch { res.writeHead(404); res.end(); }
      return;
    }
    if (req.method === 'GET' && url.pathname === '/feed') { // (interact) the chat box: viewers' lines and Nana's, after a seq
      const after = Number(url.searchParams.get('after') || 0);
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      res.end(JSON.stringify(brain.feed.since(after)));
      return;
    }
    if (req.method === 'GET' && url.pathname.startsWith('/hls/')) { // the video through this port (ngrok tunnels only 7790): MediaMTX HLS, only /nana/
      const sub = url.pathname.slice(4);
      if (!sub.startsWith(`/${hls.path}/`) || !/^\/[A-Za-z0-9-]+\/[A-Za-z0-9._\/-]*$/.test(sub) || sub.includes('..')) { res.writeHead(404); res.end(); return; }
      const hdr = { host: `127.0.0.1:${hls.port}` };
      if (req.headers.range) hdr.range = req.headers.range;
      const up = http.request({ host: '127.0.0.1', port: hls.port, path: sub + url.search, method: 'GET', headers: hdr }, (ur) => {
        const h = {};
        if (ur.headers['content-type']) h['content-type'] = ur.headers['content-type'];
        if (ur.headers['content-length']) h['content-length'] = ur.headers['content-length'];
        if (ur.headers['content-range']) h['content-range'] = ur.headers['content-range'];
        if (ur.headers.location) h.location = ur.headers.location.startsWith('/') ? '/hls' + ur.headers.location : ur.headers.location; // MediaMTX's cookieCheck redirect
        h['cache-control'] = /\.m3u8$/.test(url.pathname) ? 'no-store' : (ur.headers['cache-control'] || 'no-cache');
        res.writeHead(ur.statusCode, h);
        ur.pipe(res);
      });
      up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end(); });
      res.on('close', () => up.destroy());
      up.end();
      return;
    }
    if (req.method === 'GET' && url.pathname === '/hls.min.js') { // vendored hls.js (Apache-2.0), no CDN
      try { res.writeHead(200, { 'content-type': 'application/javascript', 'cache-control': 'max-age=86400' }); res.end(fs.readFileSync(new URL('../static/hls.min.js', import.meta.url))); } catch { res.writeHead(404); res.end(); }
      return;
    }
    if (req.method === 'POST' && url.pathname === '/chat') {
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 2000) req.destroy(); });
      req.on('end', () => {
        try {
          const m = JSON.parse(body || '{}');
          const text = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
          const from = String(m.from || 'Khách').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Khách';
          if (!text) { res.writeHead(400); res.end(); return; }
          const before = brain.feed.seq;
          brain.onEvent({ t: 'event', kind: 'chat', from, text, src: 'dev' }, brain.now());
          const mine = brain.feed.items.find((x) => x.seq > before && x.kind === 'viewer' && x.text === text);
          res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, seq: mine ? mine.seq : null }));
        } catch { res.writeHead(400); res.end(); }
      });
      return;
    }
    // (donate) a fake donation from the owner's page (dev only: config donate.fakeInput, default on; no money, src 'dev')
    if (req.method === 'POST' && url.pathname === '/donate') {
      if (brain.cfg?.donate?.enabled !== true || brain.cfg?.donate?.fakeInput === false) { res.writeHead(404); res.end(); return; }
      let body = '';
      req.on('data', (c) => { body += c; if (body.length > 2000) req.destroy(); });
      req.on('end', () => {
        try {
          const m = JSON.parse(body || '{}');
          const amount = Number(m.amount);
          if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) { res.writeHead(400); res.end(); return; }
          const p = parseTabMessage({ t: 'event', kind: 'donate', from: String(m.from || 'Khách').replace(/\s+/g, ' ').trim().slice(0, 24) || 'Khách', amount, currency: String(m.currency || 'VND'), text: String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 140), src: 'dev' });
          if (!p.ok) { res.writeHead(400); res.end(); return; }
          brain.onEvent(p.msg, brain.now());
          res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true }));
        } catch { res.writeHead(400); res.end(); }
      });
      return;
    }
    res.writeHead(404); res.end();
  };
}

function startTestPage({ cfg, brain, log }) {
  const port = Number(process.env.NANA_TEST_PORT || cfg.testPort || 7790);
  if (!port) return null;
  const srv = http.createServer(testPageHandler({ brain }));
  srv.on('error', (err) => log(`test page: ${err.message}`));
  srv.listen(port, '0.0.0.0', () => log(`test page: http://<this machine>:${port}/ (video + chat)`));
  return srv;
}

export function startServer({ cfg, brain, log = () => {}, key = process.env.RESIDENT_BRIDGE_KEY, gameUrl = process.env.NANA_GAME_URL || cfg.game?.url }) {
  const musicDir = cfg.paths.music;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, link: !!brain.send, mind: brain.mind.kind, mood: brain.mood.snapshot(), costToday: Math.round(brain.cost.sum.usd * 1e4) / 1e4, wear: brain.bt?.wear ? brain.bt.wear.current() : null, youtube: brain.youtube ? brain.youtube.health() : { on: false }, twitch: brain.twitch ? brain.twitch.health() : { on: false }, kick: brain.kick ? brain.kick.health() : { on: false }, spamDropped: brain.spamDay === new Date(brain.now()).toISOString().slice(0, 10) ? brain.spamDropped : 0 }));
      return;
    }
    if (url.pathname.startsWith('/music/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const name = decodeURIComponent(url.pathname.slice('/music/'.length));
      if (!MP3_RE.test(name)) { res.writeHead(404); res.end(); return; }
      const file = path.join(musicDir, name);
      let st;
      try { st = fs.statSync(file); } catch { res.writeHead(404); res.end(); return; }
      const headers = { 'content-type': AUDIO_TYPE[name.split('.').pop().toLowerCase()] || 'audio/mpeg', 'accept-ranges': 'bytes', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' };
      const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
      if (m && (m[1] || m[2])) {
        let start = m[1] ? Number(m[1]) : st.size - Number(m[2]);
        let end = m[1] && m[2] ? Number(m[2]) : st.size - 1;
        start = Math.max(0, start); end = Math.min(st.size - 1, end);
        if (start > end) { res.writeHead(416, { 'content-range': `bytes */${st.size}` }); res.end(); return; }
        res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${st.size}`, 'content-length': end - start + 1 });
        if (req.method === 'HEAD') { res.end(); return; }
        fs.createReadStream(file, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, { ...headers, 'content-length': st.size });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file).pipe(res);
      return;
    }
    res.writeHead(404); res.end();
  });

  // The link to the game server. No key = no connection (the namespace would refuse it anyway).
  let sock = null, closing = false;
  if (!gameUrl || !key) {
    log(!key ? 'RESIDENT_BRIDGE_KEY is not set: not connecting to the game server (set it in the environment or in the .env file)' : 'no game url: not connecting');
  } else {
    sock = connect(`${gameUrl.replace(/\/+$/, '')}/resident`, {
      auth: { key }, transports: ['websocket'], reconnection: true,
      reconnectionDelay: cfg.game?.reconnectMinMs ?? 1000, reconnectionDelayMax: cfg.game?.reconnectMaxMs ?? 15000, randomizationFactor: 0.3,
    });
    let refused = null, replaced = false, wait = cfg.game?.reconnectMinMs ?? 1000, retry = null;
    // socket.io retries a lost transport by itself, but not a refusal (wrong key) nor a drop by the game: we do, with a growing wait.
    // Not when another brain took over this body (that one is the live one; two brains would fight for it).
    const again = () => {
      if (sock.active || retry || replaced) return;
      retry = setTimeout(() => { retry = null; if (!sock.connected && !closing) sock.connect(); }, wait);
      wait = Math.min(wait * 2, cfg.game?.reconnectMaxMs ?? 15000);
    };
    sock.on('connect', () => {
      refused = null; replaced = false; wait = cfg.game?.reconnectMinMs ?? 1000;
      brain.attach((cmd) => { if (sock.connected) sock.emit('resident', cmd); });
      log(`connected to the game server ${gameUrl}`);
    });
    sock.on('resident', (msg) => {
      try {
        const m = fromGame(msg);
        if (m) brain.onMessage(m);
        else if (msg?.kind === 'replaced') { replaced = true; log('another brain took over this body: not reconnecting'); }
      } catch (err) { log(`message error: ${err.message}`); }
    });
    sock.on('disconnect', (why) => { brain.detach(); log(`disconnected from the game server (${why})`); again(); });
    sock.on('connect_error', (err) => {
      if (refused !== err.message) { refused = err.message; log(`cannot reach the game server ${gameUrl}: ${err.message} (trying again)`); }
      again();
    });
  }

  let stepping = false;
  const timer = setInterval(async () => {
    if (stepping) return;
    stepping = true;
    try { await brain.step(); } catch (err) { log(`step error: ${err.stack || err.message}`); } finally { stepping = false; }
  }, 250);

  const testSrv = startTestPage({ cfg, brain, log });
  return new Promise((resolve, reject) => {
    server.once('error', (err) => { clearInterval(timer); reject(err); });
    server.listen(cfg.port, cfg.host, () => {
      resolve({
        server, sock,
        port: server.address().port,
        close: () => new Promise((r) => { clearInterval(timer); if (testSrv) testSrv.close(); closing = true; if (sock) sock.close(); server.closeAllConnections?.(); server.close(() => r()); }),
      });
    });
  });
}
