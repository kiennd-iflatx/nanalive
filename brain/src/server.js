// The brain's two doors. (1) A socket.io CLIENT of the game server: namespace /resident of cfg.game.url (default
// http://127.0.0.1:3600), handshake auth { key } = RESIDENT_BRIDGE_KEY (never logged); messages are the v1 JSON of event
// 'resident' (see protocol.js fromGame); reconnects with a growing wait. (2) A small http server on cfg.host:cfg.port ONLY for
// /health and the mp3 files of the music folder at /music/<file> (Range support): the camera page plays those URLs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { io as connect } from 'socket.io-client';
import { fromGame, parseTabMessage } from './protocol.js';

const SONG_RE = /^songs\/[a-z0-9][a-z0-9-]{0,63}\/(song\.m4a|info\.json|score\.json)$/; // (the song show's library, music/songs)
const MP3_RE = /^[A-Za-z0-9._-]+\.(mp3|m4a|wav)$/i; // (music files: mp3, m4a (Opus in MP4 plays in Chrome), wav)
const AUDIO_TYPE = { mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', json: 'application/json' };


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
var API = /*NANA_API*/'';
(function () { const df = document.getElementById('df'); if (!df) return; df.addEventListener('submit', async function (e) { e.preventDefault(); try { await fetch(API + '/donate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: document.getElementById('dname').value, amount: Number(document.getElementById('damt').value), currency: document.getElementById('dcur').value, text: document.getElementById('dmsg').value }) }); } catch (err) {} }); })();
NanaPlayer.start({ /*NANA_OPTS*/video: document.getElementById('v'), off: document.getElementById('off'), msg: document.getElementById('offmsg'), box: document.querySelector('.vid'), tap: document.getElementById('tap') });
const f = document.getElementById('f'), t = document.getElementById('text'), n = document.getElementById('name'), log = document.getElementById('log');
// (interact) the chat box shows every line as it happens: the viewers' and Nana's own (GET /feed, every 800 ms)
const mine = new Set(); let seq = 0;
function line(who, text, cls, at, src) { const li = document.createElement('li'); if (cls) li.className = cls; const b = document.createElement('b'); b.textContent = who + ': '; if (src === 'youtube' || src === 'twitch' || src === 'kick') { const y = document.createElement('span'); y.className = src === 'twitch' ? 'yt tw' : src === 'kick' ? 'yt kk' : 'yt'; y.textContent = src === 'twitch' ? 'TW' : src === 'kick' ? 'KICK' : 'YT'; li.append(y); } li.append(b, text); if (at) { const s = document.createElement('span'); s.className = 't'; s.textContent = new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); li.append(s); } log.prepend(li); while (log.children.length > 80) log.lastChild.remove(); return li; }
async function poll() {
  try {
    const r = await fetch(API + '/feed?after=' + seq, { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); for (const x of j.items) { if (!mine.delete(x.seq)) line(x.who, x.text, x.kind === 'nana' ? 'nana' : '', x.at, x.src); } seq = j.seq; }
  } catch (e) {}
  setTimeout(poll, 800);
}
poll();
f.onsubmit = async (e) => { e.preventDefault(); const text = t.value.trim(); if (!text) return; t.value = '';
  const li = line(n.value, text, '', Date.now());
  try { const r = await fetch(API + '/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: n.value, text }) }); if (!r.ok) li.append(' (lỗi)'); else { const j = await r.json(); if (j.seq > seq) mine.add(j.seq); } } catch { li.append(' (lỗi)'); } };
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
// MediaMTX HLS relayed through the owner's page port (sub = '/<path>/...', already checked); `prefix` maps MediaMTX's redirects
function relayHls(req, res, url, sub, port, prefix, errCode = 502) {
  const hdr = { host: `127.0.0.1:${port}` };
  if (req.headers.range) hdr.range = req.headers.range;
  const up = http.request({ host: '127.0.0.1', port, path: sub + url.search, method: 'GET', headers: hdr }, (ur) => {
    const h = {};
    if (ur.headers['content-type']) h['content-type'] = ur.headers['content-type'];
    if (ur.headers['content-length']) h['content-length'] = ur.headers['content-length'];
    if (ur.headers['content-range']) h['content-range'] = ur.headers['content-range'];
    if (ur.headers.location) h.location = ur.headers.location.startsWith('/') ? prefix + ur.headers.location : ur.headers.location; // MediaMTX's cookieCheck redirect
    h['cache-control'] = /\.m3u8$/.test(url.pathname) ? 'no-store' : (ur.headers['cache-control'] || 'no-cache');
    res.writeHead(ur.statusCode, h);
    ur.pipe(res);
  });
  up.on('error', () => { if (!res.headersSent) res.writeHead(errCode); res.end(); });
  res.on('close', () => up.destroy());
  up.end();
}

// (dev stack) The live brain's way to the TEST stack for the ONE owner page (:7790, LIVE | TEST switch): the dev brain's page port
// (localhost only) and the dev MediaMTX HLS, from brain/config.dev.json (cfg.devStack overrides, for tests). A test brain has none.
export function devTargetOf(cfg = {}) {
  if (!cfg || (cfg.profile && cfg.profile !== 'prod') || cfg.devStack === false) return null;
  let file = {};
  try { file = JSON.parse(fs.readFileSync(path.join(cfg.paths?.brain || path.join(path.dirname(new URL(import.meta.url).pathname), '..'), 'config.dev.json'), 'utf8')); } catch { /* no dev stack */ }
  const t = { port: Number(file.testPort) || 0, hlsPort: Number(file.hls?.port) || 0, path: file.hls?.path || 'nana-dev', ...(cfg.devStack || {}) };
  return t.port && t.hlsPort && /^[A-Za-z0-9-]+$/.test(t.path) ? t : null;
}
const SWITCH = `<style>#sw{display:flex;gap:6px;align-items:center;margin:0 0 8px}#sw a{padding:6px 16px;border-radius:8px;border:2px solid #7a5230;background:#2a1f16;color:#e8d8c0;font:800 15px system-ui;text-decoration:none;letter-spacing:.05em}#sw a.on{background:#6f9a3a;border-color:#4d6b2a;color:#fff}#sw a#swt.on{background:#f07c12;border-color:#b25600}#sw a.dis{opacity:.4;pointer-events:none}#swn{color:#c9b59c;font:13px system-ui}#tb{margin:0 0 8px;padding:10px;border-radius:10px;background:#f07c12;color:#fff;text-align:center;font:900 clamp(22px,4vw,40px)/1.1 system-ui;letter-spacing:.2em}#tb small{display:block;letter-spacing:0;font:600 13px system-ui;margin-top:4px}</style>
<div id="sw"><a href="/" id="swl">LIVE</a><a href="/?mode=test" id="swt" class="dis">TEST</a><span id="swn">…</span></div>`;
const MUSIC_BTN = `<style>#mus{display:flex;gap:10px;align-items:center;margin:0 0 8px}#musb{min-height:48px;min-width:170px;padding:10px 18px;font-size:18px;border:2px solid #4d6b2a;border-radius:10px;background:#6f9a3a;color:#fff;font-weight:800;cursor:pointer}#musb.mus0{background:#7a3a2a;border-color:#4a1f14}#musn{color:#e8d8c0;font-size:14px}</style>
<div id="mus"><button type="button" id="musb">🎵 Nhạc: bật</button><span id="musn">tiếng khác vẫn nghe</span></div>
<script>(function(){var b=document.getElementById('musb'),n=document.getElementById('musn'),on=true,hold=0;function show(){b.textContent=on?'🎵 Nhạc: bật':'🔇 Nhạc: tắt';b.classList.toggle('mus0',!on);}
window.nanaMusic=function(j){if(Date.now()<hold||!j||!j.music)return;on=j.music.on!==false;show();};
b.addEventListener('click',function(){var want=!on;on=want;show();hold=Date.now()+6000;n.textContent='vài giây sau mới nghe (hình trễ vài giây), đừng bấm lại';b.disabled=true;
fetch('/dev/music',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({on:want})}).then(function(r){if(!r.ok)throw 0}).catch(function(){hold=0;n.textContent='lỗi, thử lại';on=!want;show();}).then(function(){setTimeout(function(){b.disabled=false;},2500);});});show();})();</script>`;
const SWITCH_JS = `<script>(function(){var test=/*NANA_TEST*/false,t=document.getElementById('swt'),l=document.getElementById('swl'),n=document.getElementById('swn'),dd=document.getElementById('dd');(test?t:l).classList.add('on');
function st(){fetch('/dev/status',{cache:'no-store'}).then(function(r){return r.ok?r.json():{up:false}}).catch(function(){return{up:false}}).then(function(j){if(window.nanaMusic)window.nanaMusic(j);t.classList.toggle('dis',!j.up);n.textContent=j.up?(test?'đang xem TEST (dev stack)':'dev stack đang bật'):'dev stack off';if(test&&dd)dd.style.display=j.up&&j.donate?'':'none';});}
st();setInterval(st,5000);})();</script>`;

/** the owner's page for this brain: the donate box only when donate is on; a test profile gets its badge and its own HLS path.
 *  The live brain's page has the LIVE | TEST switch (when a dev stack is configured); mode 'test' = the dev stack through /dev/*. */
export function renderTestPage(cfg = {}, { mode = 'live' } = {}) {
  const dev = devTargetOf(cfg);
  const test = mode === 'test' && !!dev;
  let page = test || (cfg.donate?.enabled === true && cfg.donate?.fakeInput !== false) ? TEST_PAGE : TEST_PAGE.replace(/<details id="dd"[\s\S]*?<\/details>\n?/, '');
  const hls = hlsOf(cfg);
  if (test) {
    page = page.replace('/*NANA_OPTS*/', `path: ${JSON.stringify(dev.path)}, hlsBase: '/dev/hls', `).replace("/*NANA_API*/''", "'/dev'")
      .replace('<details id="dd"', '<details id="dd" style="display:none"')
      .replace('<title>Nana live – thử</title>', '<title>[TEST] Nana – thử</title>');
  } else if (hls.path !== 'nana' || hls.proxy) page = page.replace('/*NANA_OPTS*/', `path: ${JSON.stringify(hls.path)}, proxy: ${hls.proxy}, `);
  page = page.replace("/*NANA_API*/''", "''");
  if (dev) {
    page = page.replace('<!--NANA_BADGE-->', SWITCH + (test ? '<div id="tb">TEST<small>dev stack: không phải live, không lên nền tảng nào; chat ở đây đi vào brain TEST</small></div>' + MUSIC_BTN : '') + '<!--NANA_BADGE-->')
      .replace('</body></html>', SWITCH_JS.replace('/*NANA_TEST*/false', String(test)) + '</body></html>');
  }
  if (cfg.badge) {
    const b = String(cfg.badge).replace(/[<>&"]/g, '');
    page = page.replace('<!--NANA_BADGE-->', `<div id="badge" style="position:fixed;top:8px;left:8px;z-index:50;padding:6px 14px;border-radius:8px;background:#d4161c;color:#fff;font:800 18px/1.2 system-ui;letter-spacing:.06em;box-shadow:0 2px 12px #000a">${b}</div><div style="margin:0 0 8px;padding:6px 10px 6px 160px;border:2px dashed #d4161c;border-radius:8px;color:#ffb4b4;font:600 14px system-ui">${b}: không phải live; không đẩy lên nền tảng nào. Trang live thật là :${cfg.liveTestPort || 7790}.</div>`)
      .replace('<title>Nana live – thử</title>', `<title>[${b}] Nana – thử</title>`);
  }
  return page;
}

// (dev stack) /dev/status, /dev/feed, /dev/chat, /dev/donate -> the dev brain (127.0.0.1:dev.port); /dev/hls/<dev path>/* -> the dev
// MediaMTX. Inputs are checked here the same way as the live ones; only these paths; 503 when the dev stack does not answer.
const clean = (v, n, d = '') => String(v ?? d).replace(/\s+/g, ' ').trim().slice(0, n);
function readJson(req, cb) {
  let body = '', big = false;
  req.on('data', (c) => { body += c; if (body.length > 2000) { big = true; req.destroy(); } });
  req.on('end', () => { if (big) return cb(null); try { cb(JSON.parse(body || '{}')); } catch { cb(null); } });
}
function devCall(dev, method, p, body, res) {
  const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
  const up = http.request({ host: '127.0.0.1', port: dev.port, path: p, method, timeout: 4000, headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, (ur) => {
    res.writeHead(ur.statusCode, { 'content-type': ur.headers['content-type'] || 'application/json', 'cache-control': 'no-store' });
    ur.pipe(res);
  });
  const down = () => { if (!res.headersSent) { res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: false, up: false, err: 'dev stack off' })); } else res.end(); };
  up.on('timeout', () => up.destroy(new Error('timeout')));
  up.on('error', down);
  up.end(data || undefined);
}
export function devProxy(req, res, url, dev) {
  if (!dev) { res.writeHead(404); res.end(); return; }
  const p = url.pathname.slice(4);
  if (req.method === 'GET' && p === '/status') {
    const up = http.get({ host: '127.0.0.1', port: dev.port, path: '/status', timeout: 1500 }, (ur) => {
      let b = ''; ur.on('data', (c) => { b += c; }); ur.on('end', () => {
        let j = {}; try { j = JSON.parse(b); } catch { /* not the dev brain */ }
        const ok = ur.statusCode === 200 && j.ok === true && j.profile && j.profile !== 'prod';
        res.writeHead(ok ? 200 : 503, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify({ up: !!ok, donate: !!(ok && j.donate), ...(ok && j.music ? { music: { on: j.music.on !== false, title: clean(j.music.title, 80) || null } } : {}) }));
      });
    });
    up.on('timeout', () => up.destroy(new Error('timeout')));
    up.on('error', () => { if (!res.headersSent) { res.writeHead(503, { 'content-type': 'application/json' }); res.end(JSON.stringify({ up: false })); } });
    return;
  }
  if (req.method === 'GET' && p === '/feed') {
    const after = Math.max(0, Math.floor(Number(url.searchParams.get('after') || 0))) || 0;
    devCall(dev, 'GET', `/feed?after=${after}`, undefined, res); return;
  }
  if (req.method === 'POST' && p === '/chat') {
    readJson(req, (m) => {
      const text = m && clean(m.text, 140);
      if (!text) { res.writeHead(400); res.end(); return; }
      devCall(dev, 'POST', '/chat', { from: clean(m.from, 24, 'Khách') || 'Khách', text }, res);
    });
    return;
  }
  if (req.method === 'POST' && p === '/donate') {
    readJson(req, (m) => {
      const amount = Number(m?.amount);
      if (!m || !Number.isFinite(amount) || amount <= 0 || amount > 1e9) { res.writeHead(400); res.end(); return; }
      devCall(dev, 'POST', '/donate', { from: clean(m.from, 24, 'Khách') || 'Khách', amount, currency: clean(m.currency, 8, 'VND') || 'VND', text: clean(m.text, 140) }, res);
    });
    return;
  }
  if (req.method === 'POST' && p === '/music') {
    readJson(req, (m) => {
      if (!m || typeof m.on !== 'boolean') { res.writeHead(400); res.end(); return; }
      devCall(dev, 'POST', '/music', { on: m.on }, res);
    });
    return;
  }
  if (req.method === 'GET' && p.startsWith('/hls/')) {
    const sub = p.slice(4);
    if (!sub.startsWith(`/${dev.path}/`) || !/^\/[A-Za-z0-9-]+\/[A-Za-z0-9._\/-]*$/.test(sub) || sub.includes('..')) { res.writeHead(404); res.end(); return; }
    relayHls(req, res, url, sub, dev.hlsPort, '/dev/hls', 503); // (the dev MediaMTX down: 503)
    return;
  }
  res.writeHead(404); res.end();
}

/** (interact: exported for the tests) the test page's requests: /, /player.js, /hls.min.js, GET /feed, POST /chat */
export function testPageHandler({ brain }) {
  const hls = hlsOf(brain.cfg);
  const dev = devTargetOf(brain.cfg);
  return (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/test')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(renderTestPage(brain.cfg, { mode: url.searchParams.get('mode') === 'test' ? 'test' : 'live' })); return;
    }
    if (req.method === 'GET' && url.pathname === '/status') { // (dev stack) what the live page's switch asks the dev brain
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify({ ok: true, profile: brain.cfg?.profile || 'prod', donate: brain.cfg?.donate?.enabled === true && brain.cfg?.donate?.fakeInput !== false, music: { on: brain.musicOn !== false, title: brain.musicNow?.title || null } }));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/music') { // (test profile only) the owner's music switch; the live brain never has it
      if (!brain.cfg?.profile || brain.cfg.profile === 'prod') { res.writeHead(404); res.end(); return; }
      readJson(req, (m) => {
        if (!m || typeof m.on !== 'boolean') { res.writeHead(400); res.end(); return; }
        brain.setMusic(m.on, brain.now());
        res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, music: { on: brain.musicOn !== false, title: brain.musicNow?.title || null } }));
      });
      return;
    }
    if (url.pathname.startsWith('/dev/')) { devProxy(req, res, url, dev); return; }
    if (req.method === 'GET' && url.pathname === '/player.js') { // (interact) the low-latency player with its phone fallbacks
      try { res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-cache' }); res.end(fs.readFileSync(new URL('../static/player.js', import.meta.url))); } catch { res.writeHead(404); res.end(); }
      return;
    }
    if (req.method === 'GET' && url.pathname === '/feed') { // (interact) the chat box: viewers' lines and Nana's, after a seq
      const after = Number(url.searchParams.get('after') || 0);
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      const show = brain.cfg?.profile && brain.cfg.profile !== 'prod' ? brain.bt?.live?.show : null; // (a TEST brain: its songs, for the owner's "sing it now" box, static/player.js)
      res.end(JSON.stringify({ ...brain.feed.since(after), ...(show && url.searchParams.get('songs') !== '0' ? { songs: show.library().map((s) => ({ slug: s.slug, title: s.title })), song: show.st === 'off' ? null : { st: show.st, title: show.cur?.song?.title || '', part: show.cur?.part || '' } } : {}) }));
      return;
    }
    if (req.method === 'GET' && url.pathname.startsWith('/hls/')) { // the video through this port (ngrok tunnels only 7790): MediaMTX HLS, only /nana/
      const sub = url.pathname.slice(4);
      if (!sub.startsWith(`/${hls.path}/`) || !/^\/[A-Za-z0-9-]+\/[A-Za-z0-9._\/-]*$/.test(sub) || sub.includes('..')) { res.writeHead(404); res.end(); return; }
      relayHls(req, res, url, sub, hls.port, '/hls');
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
          const sing = /^!!sing ([a-z0-9][a-z0-9-]{0,63})$/.exec(text); // (the owner's box on the TEST page: never a chat line, never on the live)
          if (sing && brain.cfg?.profile && brain.cfg.profile !== 'prod') { const err = brain.bt?.live?.show?.play(sing[1], brain.now()) ?? null; res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: !err, err })); return; }
          const live = /^!!live (\S{5,200})$/.exec(text); // (the owner's page: the link of a new YouTube session, for an unlisted one that no public list shows)
          if (live) { const err = brain.youtube ? brain.youtube.setLive(live[1]) : 'no YouTube reader'; res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: !err, err })); return; }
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
  const host = cfg.testHost || '0.0.0.0'; // (dev stack: 127.0.0.1, the owner sees it through the live page's TEST switch)
  srv.listen(port, host, () => log(`test page: http://${host === '0.0.0.0' ? '<this machine>' : host}:${port}/ (video + chat)`));
  return srv;
}

/** the YouTube push of the stream beside this brain (stream/push.js writes it every 5 s), null: none, or its note is old */
function pushNote() { try { const n = JSON.parse(fs.readFileSync(new URL('../../logs/youtube-push.json', import.meta.url), 'utf8')); return Date.now() - n.at < 20e3 ? n : null; } catch { return null; } }

export function startServer({ cfg, brain, log = () => {}, key = process.env.RESIDENT_BRIDGE_KEY, gameUrl = process.env.NANA_GAME_URL || cfg.game?.url }) {
  const musicDir = cfg.paths.music;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, link: !!brain.send, ...(brain.bt?.live?.show ? { show: brain.bt.live.show.health() } : {}), mind: brain.mind.kind, mood: brain.mood.snapshot(), costToday: Math.round(brain.cost.sum.usd * 1e4) / 1e4, wear: brain.bt?.wear ? brain.bt.wear.current() : null, youtube: brain.youtube ? { ...brain.youtube.health(), push: pushNote() } : { on: false }, twitch: brain.twitch ? brain.twitch.health() : { on: false }, kick: brain.kick ? brain.kick.health() : { on: false }, visitors: brain.bt?.live?.visitorsOn() ? brain.bt.live.visitors.health() : { on: false }, plan: brain.bt?.director ? brain.bt.director.health() : null, i18n: brain.i18n ? brain.i18n.health() : null, intent: brain.bt?.intent ? brain.bt.intent.health() : { mode: 'off' }, spamDropped: brain.spamDay === new Date(brain.now()).toISOString().slice(0, 10) ? brain.spamDropped : 0 }));
      return;
    }
    if (url.pathname.startsWith('/music/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const name = decodeURIComponent(url.pathname.slice('/music/'.length));
      if (!MP3_RE.test(name) && !SONG_RE.test(name)) { res.writeHead(404); res.end(); return; }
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
