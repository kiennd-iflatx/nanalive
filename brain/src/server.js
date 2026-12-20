// The brain's two doors. (1) A socket.io CLIENT of the game server: namespace /resident of cfg.game.url (default
// http://127.0.0.1:3600), handshake auth { key } = RESIDENT_BRIDGE_KEY (never logged); messages are the v1 JSON of event
// 'resident' (see protocol.js fromGame); reconnects with a growing wait. (2) A small http server on cfg.host:cfg.port ONLY for
// /health and the mp3 files of the music folder at /music/<file> (Range support): the camera page plays those URLs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { io as connect } from 'socket.io-client';
import { fromGame } from './protocol.js';

const MP3_RE = /^[A-Za-z0-9._-]+\.mp3$/;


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
</style></head><body><div class="wrap">
<div class="vid"><video id="v" muted autoplay playsinline controls></video><div class="off" id="off"><span id="offmsg"></span></div><button type="button" id="unm" class="gone">🔊 Bấm để bật tiếng</button></div>
<form id="f"><input id="name" value="Khách" maxlength="24"><input id="text" placeholder="Nhắn cho Nana…" maxlength="140" autocomplete="off"><button>Gửi</button></form>
<ul id="log"></ul></div><script>
(function () { // our own player (hls.js from /hls.min.js): no picture = a warm message in Nana's voice, retried by itself
const v = document.getElementById('v'), off = document.getElementById('off'), msg = document.getElementById('offmsg');
const lines = ['Nhà Nana đang mất điện một chút… Nana đi tìm nến, chờ xíu nha 🕯️', 'Gió to làm rung ăng-ten nhà Nana rồi, sắp có hình lại nè 📡', 'Nana đang nhóm lại bếp, đợi Nana một lát nhé 🔥', 'Nana pha tách trà nóng trong lúc chờ nhà sáng lại nha ☕', 'Mèo nhà bên làm đứt dây điện rồi, Nana nối lại liền đây 🐈', 'Chờ Nana xíu, Nana đang quét bụi cho màn hình sáng hơn ✨'];
let li = Math.floor(Math.random() * lines.length); msg.textContent = lines[li];
setInterval(function () { li = (li + 1) % lines.length; msg.textContent = lines[li]; }, 8000);
const src = location.protocol + '//' + location.hostname + ':8888/nana/index.m3u8';
let hls = null, last = 0, lastAt = Date.now(), timer = 0;
function show(on) { off.classList.toggle('hide', !on); }
function start() {
  clearTimeout(timer); if (hls) { hls.destroy(); hls = null; }
  if (window.Hls && Hls.isSupported()) {
    hls = new Hls({ lowLatencyMode: true, liveSyncDuration: 3, manifestLoadingMaxRetry: 0, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 3 });
    hls.on(Hls.Events.ERROR, function (e, d) { if (d.fatal) { show(true); timer = setTimeout(start, 4000); } });
    hls.loadSource(src); hls.attachMedia(v);
  } else if (v.canPlayType('application/vnd.apple.mpegurl')) { v.src = src; v.onerror = function () { show(true); timer = setTimeout(start, 4000); }; }
  v.play().catch(function () {});
}
v.addEventListener('playing', function () { show(false); });
setInterval(function () { // frozen picture for 10 s = the stream restarted: show the message and load again
  if (v.currentTime !== last) { last = v.currentTime; lastAt = Date.now(); return; }
  if (Date.now() - lastAt > 10000 && !v.paused) { show(true); lastAt = Date.now(); start(); }
}, 2000);
const sc = document.createElement('script'); sc.src = '/hls.min.js'; sc.onload = start; sc.onerror = function () { show(true); };
document.head.appendChild(sc);
})();
const f = document.getElementById('f'), t = document.getElementById('text'), n = document.getElementById('name'), log = document.getElementById('log');
f.onsubmit = async (e) => { e.preventDefault(); const text = t.value.trim(); if (!text) return; t.value = '';
  const li = document.createElement('li'); li.innerHTML = '<b></b>'; li.firstChild.textContent = n.value + ': '; li.append(text); log.prepend(li);
  try { const r = await fetch('/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: n.value, text }) }); if (!r.ok) li.append(' (lỗi)'); } catch { li.append(' (lỗi)'); } };
const vv = document.getElementById('v'), unm = document.getElementById('unm');
function chk() { unm.classList.toggle('gone', !(vv.muted && !vv.paused)); }
unm.addEventListener('click', function () { vv.muted = false; vv.volume = 1; vv.play(); try { localStorage.setItem('nanaUnmuted', '1'); } catch (e) {} chk(); });
['volumechange', 'playing', 'pause'].forEach(function (k) { vv.addEventListener(k, chk); });
setInterval(chk, 1000); chk();
</script></body></html>`;

function startTestPage({ cfg, brain, log }) {
  const port = Number(process.env.NANA_TEST_PORT || cfg.testPort || 7790);
  if (!port) return null;
  const srv = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/test')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(TEST_PAGE); return;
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
          brain.onEvent({ t: 'event', kind: 'chat', from, text, src: 'dev' }, Date.now());
          res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}');
        } catch { res.writeHead(400); res.end(); }
      });
      return;
    }
    res.writeHead(404); res.end();
  });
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
      res.end(JSON.stringify({ ok: true, link: !!brain.send, mind: brain.mind.kind, mood: brain.mood.snapshot(), costToday: Math.round(brain.cost.sum.usd * 1e4) / 1e4 }));
      return;
    }
    if (url.pathname.startsWith('/music/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const name = decodeURIComponent(url.pathname.slice('/music/'.length));
      if (!MP3_RE.test(name)) { res.writeHead(404); res.end(); return; }
      const file = path.join(musicDir, name);
      let st;
      try { st = fs.statSync(file); } catch { res.writeHead(404); res.end(); return; }
      const headers = { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=3600' };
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
