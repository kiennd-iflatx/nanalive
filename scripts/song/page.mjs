// The live page in a headless Chrome of its own, on a clock this file steps (the offline render, the QA strips): a small static
// server for a build of the app + the song folders, Chrome over DevTools, and a page whose performance.now / Date / timers / animation
// frames stand still until step(ms). Nothing here touches the live (own ports, own profile, always --mute-audio).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.glb': 'model/gltf-binary' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function build(out) {
  const r = spawnSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'], { cwd: path.join(ROOT, 'app'), stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error('vite build failed');
}

export function serve(dist, songs, port) {
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const [base, rel] = p.startsWith('/songs/') ? [songs, p.slice(7)] : [dist, p === '/' ? 'index.html' : p.slice(1)];
    const f = path.normalize(path.join(base, rel));
    if (!f.startsWith(path.normalize(base)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); r.end(); return; }
    const size = fs.statSync(f).size; const rg = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''); // (a song is started in its middle: the sound asks for a part)
    if (rg) { const from = Number(rg[1]); const to = rg[2] ? Math.min(size - 1, Number(rg[2])) : size - 1; r.writeHead(206, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-range': `bytes ${from}-${to}/${size}`, 'accept-ranges': 'bytes', 'content-length': to - from + 1 }); fs.createReadStream(f, { start: from, end: to }).pipe(r); return; }
    r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-length': fs.statSync(f).size }); fs.createReadStream(f).pipe(r);
  });
  return new Promise((ok, no) => { s.on('error', no); s.listen(port, '127.0.0.1', () => ok(s)); });
}

/* the page's clocks: real until __clock.freeze(), then only step(ms) moves them (timers due in between run in order) */
const CLOCK = `(() => {
  const P = performance, rn = P.now.bind(P), RD = Date, rAF = window.requestAnimationFrame.bind(window), ST = window.setTimeout.bind(window), CT = window.clearTimeout.bind(window), SI = window.setInterval.bind(window), CI = window.clearInterval.bind(window);
  let frozen = false, now = 0, dt0 = 0, id = 1e6; const timers = new Map(); let frames = [];
  const real = RD.now.bind(RD);
  P.now = () => (frozen ? now : rn());
  class D extends RD { constructor(...a) { if (a.length) super(...a); else super(frozen ? dt0 + now : real()); } static now() { return frozen ? Math.round(dt0 + now) : real(); } }
  window.Date = D;
  window.requestAnimationFrame = (f) => { if (!frozen) return rAF((t) => { if (frozen) frames.push(f); else f(t); }); frames.push(f); return ++id; };
  window.setTimeout = (f, ms = 0, ...a) => { if (!frozen) return ST(f, ms, ...a); timers.set(++id, { at: now + (+ms || 0), f, a }); return id; };
  window.clearTimeout = (i) => { if (!timers.delete(i)) CT(i); };
  window.setInterval = (f, ms = 0, ...a) => { if (!frozen) return SI(f, ms, ...a); timers.set(++id, { at: now + Math.max(1, +ms || 0), f, a, every: Math.max(1, +ms || 0) }); return id; };
  window.clearInterval = (i) => { if (!timers.delete(i)) CI(i); };
  window.__clock = {
    freeze() { now = rn(); dt0 = real() - now; frozen = true; }, get now() { return P.now(); },
    step(ms) {
      const end = now + ms;
      for (;;) { let best = null; for (const [i, t] of timers) if (t.at <= end && (!best || t.at < best[1].at)) best = [i, t]; if (!best) break; now = Math.max(now, best[1].at); if (best[1].every) best[1].at += best[1].every; else timers.delete(best[0]); try { best[1].f(...best[1].a); } catch (e) { console.error(e); } }
      now = end; const run = frames; frames = []; for (const f of run) f(now); return now;
    },
  };
})();`;

const CHROMES = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/opt/google/chrome/chrome'];
export async function openPage({ url, width = 1280, height = 720, cdp = 24922, log = false }) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nana-song-chrome-'));
  const child = spawn(process.env.NANA_CHROME || CHROMES.find((c) => fs.existsSync(c)), [
    '--headless=new', `--remote-debugging-port=${cdp}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`, '--use-angle=vulkan', '--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE', '--disable-vulkan-surface',
    '--ignore-gpu-blocklist', '--enable-gpu', '--enable-gpu-rasterization', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-component-update', '--disable-sync', 'about:blank'], { stdio: 'ignore' });
  const close = async () => { try { child.kill('SIGKILL'); } catch { /* gone */ } await sleep(400); fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); };
  try {
    let t = null;
    for (let i = 0; i < 60 && !t; i += 1) { await sleep(250); t = await fetch(`http://127.0.0.1:${cdp}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page')).catch(() => null); }
    if (!t) throw new Error('Chrome did not start');
    const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let n = 0; const wait = new Map();
    const send = (method, params = {}) => new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
    const lines = [];
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id) { const w = wait.get(d.id); wait.delete(d.id); if (d.error) w.no(new Error(d.error.message)); else w.ok(d.result); return; }
      if (d.method === 'Runtime.consoleAPICalled') { const s = d.params.args.map((a) => a.value ?? a.description ?? '').join(' '); lines.push(`${d.params.type}: ${s}`); if (log || d.params.type === 'error') console.log(`[page] ${s}`.slice(0, 600)); }
      if (d.method === 'Runtime.exceptionThrown') { const s = d.params.exceptionDetails; console.log('[page] exception', (s.exception?.description || s.text || '').slice(0, 800)); }
    };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK });
    await send('Page.navigate', { url });
    const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    const until = async (cond, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await ev(`!!(${cond})`).catch(() => false)) return true; await sleep(250); } throw new Error(`waited for ${cond}`); };
    const shot = async (type = 'jpeg', quality = 92) => Buffer.from((await send('Page.captureScreenshot', { format: type, ...(type === 'jpeg' ? { quality } : {}), optimizeForSpeed: true })).data, 'base64');
    return { ev, until, shot, send, close, lines, pid: child.pid };
  } catch (e) { await close(); throw e; }
}
