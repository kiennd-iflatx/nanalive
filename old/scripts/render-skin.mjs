/**
 * Reference | skin model, same framing as scripts/render-trial.mjs.
 * Writes compare-<view>.png under the skin2 scratchpad.
 */
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launch } from '/home/kiennd/Xhouse_proj/ZooOnline/scripts/qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REF = '/tmp/claude-1000/s/957643542785/scratchpad/nana/trial';
const OUT = '/tmp/claude-1000/s/957643542785/scratchpad/nana/skin2';
const PORT = 5199;

const SHOTS = [
  ['front', 'crop-turnaround-1.png'],
  ['three-quarter', 'crop-turnaround-0.png'],
  ['side', 'crop-turnaround-3.png'],
  ['back', 'crop-turnaround-2.png'],
];

function startVite() {
  const bin = path.join(ROOT, 'node_modules', '.bin', 'vite');
  const child = spawn(bin, ['--host', '127.0.0.1', '--port', String(PORT)], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  return { child, log: () => log };
}

async function waitFor(url, ms = 20000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch { /* not up */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('vite did not start');
}

fs.mkdirSync(OUT, { recursive: true });
const vite = startVite();
const browser = await launch(0);
try {
  await waitFor(`http://127.0.0.1:${PORT}/viewer/index.html`);
  const page = await browser.newPage({ viewport: { width: 1000, height: 1100 } });
  page.on('pageerror', (e) => console.error('PAGE', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });

  for (const [view, refName] of SHOTS) {
    const url = `http://127.0.0.1:${PORT}/viewer/index.html?model=nana.skin&view=${view}&shot=1&bg=ffffff`;
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shot, null, { timeout: 20000 });
    const shot = await page.evaluate(() => window.__shot);
    if (shot.error) throw new Error(shot.error);
    const png = await page.locator('canvas').screenshot();
    const ref = fs.readFileSync(path.join(REF, refName)).toString('base64');
    const dataUrl = await page.evaluate(async ({ ref, shotPng, rect }) => {
      const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
      const refImg = await load('data:image/png;base64,' + ref);
      const rnd = await load('data:image/png;base64,' + shotPng);
      const l = Math.max(0, Math.floor(rect.l)), t = Math.max(0, Math.floor(rect.t));
      const r = Math.min(rect.w, Math.ceil(rect.r)), b = Math.min(rect.h, Math.ceil(rect.b));
      const cw = Math.max(1, r - l), ch = Math.max(1, b - t);
      const scale = refImg.height / ch;
      const dw = Math.round(cw * scale), dh = refImg.height;
      const gap = 28;
      const c = document.createElement('canvas');
      c.width = refImg.width + gap + dw; c.height = Math.max(refImg.height, dh);
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(refImg, 0, 0);
      g.drawImage(rnd, l, t, cw, ch, refImg.width + gap, c.height - dh, dw, dh);
      return c.toDataURL('image/png');
    }, { ref, shotPng: png.toString('base64'), rect: shot.rect });
    const outName = `compare-${view}.png`;
    fs.writeFileSync(path.join(OUT, outName), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(outName, shot.triangles, 'tris', shot.boxes, 'boxes', shot.drawCalls, 'calls', shot.frameOk ? 'frame-ok' : 'FRAME-BAD');
  }
} catch (err) {
  console.error('VITE LOG\n', vite.log().slice(-2000));
  throw err;
} finally {
  await browser.close();
  vite.child.kill('SIGTERM');
}
