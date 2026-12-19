// Bridge server: WebSocket at ws://<host>:<port>/bridge (one tab at a time) and the mp3 files
// of the music folder at http://<host>:<port>/music/<file> (with Range support for seeking).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { WebSocketServer } from 'ws';

const MP3_RE = /^[A-Za-z0-9._-]+\.mp3$/;

export function startServer({ cfg, brain, log = () => {} }) {
  const musicDir = cfg.paths.music;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') {
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, tab: !!brain.send, mind: brain.mind.kind, mood: brain.mood.snapshot(), costToday: Math.round(brain.cost.sum.usd * 1e4) / 1e4 }));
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

  const wss = new WebSocketServer({ server, path: '/bridge', maxPayload: 64 * 1024 });
  wss.on('error', () => {}); // listen errors are reported by server.listen below
  let current = null;
  wss.on('connection', (ws) => {
    if (current && current.readyState === current.OPEN) { log('new tab connected: closing the old one'); current.close(4000, 'replaced'); }
    current = ws;
    brain.attach((cmd) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(cmd)); });
    log('tab connected');
    ws.on('message', (data) => {
      try { brain.onMessage(data.toString()); } catch (err) { log(`message error: ${err.message}`); }
    });
    ws.on('close', () => {
      if (current === ws) { current = null; brain.detach(); log('tab disconnected'); }
    });
    ws.on('error', () => {});
  });

  let stepping = false;
  const timer = setInterval(async () => {
    if (stepping) return;
    stepping = true;
    try { await brain.step(); } catch (err) { log(`step error: ${err.stack || err.message}`); } finally { stepping = false; }
  }, 250);

  return new Promise((resolve, reject) => {
    server.once('error', (err) => { clearInterval(timer); reject(err); });
    server.listen(cfg.port, cfg.host, () => {
      resolve({
        server, wss,
        port: server.address().port,
        close: () => new Promise((r) => { clearInterval(timer); for (const c of wss.clients) c.terminate(); wss.close(); server.close(() => r()); }),
      });
    });
  });
}
