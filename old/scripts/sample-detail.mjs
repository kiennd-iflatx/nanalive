/** Second pass: tight face grids, animal and item sprites, region palettes. Uses launch(0). */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launch } from '/home/kiennd/Xhouse_proj/ZooOnline/scripts/qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/tmp/claude-1000/s/957643542785/scratchpad/nana/trial';
const PORT = 9877;

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><body><script>
function isBg(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const sat = mx === 0 ? 0 : (mx - mn) / mx;
  return mx / 255 > 0.92 && sat < 0.11;
}
function loadImage(url) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(url)); im.src = url; });
}
const hex = (r, g, b) => '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('');

function prepare(im) {
  const canvas = document.createElement('canvas');
  canvas.width = im.width; canvas.height = im.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(im, 0, 0);
  const image = ctx.getImageData(0, 0, im.width, im.height);
  const data = image.data, w = im.width, h = im.height;
  const ink = new Uint8Array(w * h);
  for (let p = 0, i = 0; p < ink.length; p++, i += 4) ink[p] = isBg(data[i], data[i + 1], data[i + 2]) ? 0 : 1;
  // Drop thin horizontal rules (the farm baseline, the iso grid): a pixel only counts
  // toward splitting when the column has ink in a tall window.
  const tall = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!ink[y * w + x]) continue;
      let n = 0;
      const y0 = Math.max(0, y - 8), y1 = Math.min(h - 1, y + 8);
      for (let yy = y0; yy <= y1; yy++) if (ink[yy * w + x]) n++;
      if (n >= 7) tall[y * w + x] = 1;
    }
  }
  return { canvas, data, w, h, ink, tall };
}

function spritesOf(S, gap) {
  const { w, h, tall } = S;
  const rows = new Uint16Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tall[y * w + x]) rows[y]++;
  const bands = [];
  let y = 0;
  while (y < h) {
    while (y < h && rows[y] < 6) y++;
    const y0 = y;
    while (y < h && rows[y] >= 6) y++;
    if (y - y0 > 50) bands.push([y0, y]);
  }
  const sprites = [];
  for (const [y0, y1] of bands) {
    const local = new Uint16Array(w);
    for (let yy = y0; yy < y1; yy += 2) for (let x = 0; x < w; x++) if (tall[yy * w + x]) local[x]++;
    let x = 0;
    while (x < w) {
      while (x < w && local[x] < 2) x++;
      if (x >= w) break;
      const x0 = x; let empty = 0;
      while (x < w) {
        if (local[x] < 2) { empty++; if (empty > gap) break; } else empty = 0;
        x++;
      }
      const x1 = x - empty;
      if (x1 - x0 > 36) sprites.push(tight(S, x0, y0, x1, y1));
    }
  }
  sprites.sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2) || a.x - b.x);
  return sprites;
}

function tight(S, x0, y0, x1, y1) {
  const { w, ink } = S;
  let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!ink[y * w + x]) continue;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function topColors(S, box, pred, n = 5) {
  const buckets = new Map();
  const { data, w } = S;
  for (let y = box.y; y < box.y + box.h; y += 2) for (let x = box.x; x < box.x + box.w; x += 2) {
    const i = (y * w + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (isBg(r, g, b)) continue;
    if (pred && !pred(r, g, b)) continue;
    const key = (r >> 3) + ',' + (g >> 3) + ',' + (b >> 3);
    let bk = buckets.get(key);
    if (!bk) buckets.set(key, bk = { n: 0, r: 0, g: 0, b: 0 });
    bk.n++; bk.r += r; bk.g += g; bk.b += b;
  }
  return [...buckets.values()].sort((a, b) => b.n - a.n).slice(0, n).map(bk => ({
    hex: hex(Math.round(bk.r / bk.n), Math.round(bk.g / bk.n), Math.round(bk.b / bk.n)), n: bk.n,
  }));
}

function fracBox(sprite, fx, fy, fw, fh) {
  return {
    x: sprite.x + Math.floor(sprite.w * fx),
    y: sprite.y + Math.floor(sprite.h * fy),
    w: Math.max(2, Math.floor(sprite.w * fw)),
    h: Math.max(2, Math.floor(sprite.h * fh)),
  };
}

function cellOf(S, x0, y0, x1, y1) {
  const { data, w } = S;
  const buckets = new Map();
  let n = 0, darkN = 0, dr = 0, dg = 0, db = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * w + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (isBg(r, g, b)) continue;
    n++;
    if (r + g + b < 140) { darkN++; dr += r; dg += g; db += b; }
    const key = (r >> 3) + ',' + (g >> 3) + ',' + (b >> 3);
    let bk = buckets.get(key);
    if (!bk) buckets.set(key, bk = { n: 0, r: 0, g: 0, b: 0 });
    bk.n++; bk.r += r; bk.g += g; bk.b += b;
  }
  if (n < 2) return null;
  if (darkN > n * 0.20) return [Math.round(dr / darkN), Math.round(dg / darkN), Math.round(db / darkN)];
  let best = null;
  for (const bk of buckets.values()) if (!best || bk.n > best.n) best = bk;
  return [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
}

function downsample(S, box, cols, rows) {
  const cells = [];
  for (let j = 0; j < rows; j++) {
    const y0 = box.y + Math.floor(box.h * j / rows);
    const y1 = Math.max(y0 + 1, box.y + Math.floor(box.h * (j + 1) / rows));
    for (let i = 0; i < cols; i++) {
      const x0 = box.x + Math.floor(box.w * i / cols);
      const x1 = Math.max(x0 + 1, box.x + Math.floor(box.w * (i + 1) / cols));
      cells.push(cellOf(S, x0, y0, x1, y1));
    }
  }
  const colsPal = [];
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (const c of cells) {
    if (!c) continue;
    let hit = null;
    for (const p of colsPal) if (Math.abs(p.r - c[0]) + Math.abs(p.g - c[1]) + Math.abs(p.b - c[2]) < 22) { hit = p; break; }
    if (!hit) colsPal.push({ r: c[0], g: c[1], b: c[2], n: 1, sr: c[0], sg: c[1], sb: c[2] });
    else { hit.n++; hit.sr += c[0]; hit.sg += c[1]; hit.sb += c[2]; }
  }
  colsPal.sort((a, b) => b.n - a.n);
  const palette = { '.': '#00000000' };
  const entries = colsPal.slice(0, 40).map((p, i) => {
    const ch = CH[i];
    const r = Math.round(p.sr / p.n), g = Math.round(p.sg / p.n), b = Math.round(p.sb / p.n);
    palette[ch] = hex(r, g, b);
    return { ch, r, g, b };
  });
  const nearest = (c) => {
    if (!c || !entries.length) return '.';
    let best = entries[0], bd = 1e9;
    for (const e of entries) {
      const d = Math.abs(e.r - c[0]) + Math.abs(e.g - c[1]) + Math.abs(e.b - c[2]);
      if (d < bd) { bd = d; best = e; }
    }
    return best.ch;
  };
  const lines = [];
  for (let j = 0; j < rows; j++) lines.push(cells.slice(j * cols, (j + 1) * cols).map(nearest).join(''));
  return { w: cols, h: rows, palette, rows: lines };
}

function skinBox(S, sprite) {
  const { data, w } = S;
  let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, n = 0;
  const x0 = sprite.x + Math.floor(sprite.w * 0.22), x1 = sprite.x + Math.floor(sprite.w * 0.78);
  const y0 = sprite.y + Math.floor(sprite.h * 0.16), y1 = sprite.y + Math.floor(sprite.h * 0.50);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * w + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    // Sampled face fill is about #f8d2ae. Khaki and hair fail r−g and the floor on r.
    if (r > 220 && g > 165 && g < 230 && b > 130 && b < 210 && (r - g) > 22 && (r - b) > 45) {
      n++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (n < 30) return null;
  const padX = Math.round((maxX - minX) * 0.04), padY = Math.round((maxY - minY) * 0.06);
  return {
    x: minX - padX, y: minY - padY,
    w: maxX - minX + 1 + padX * 2, h: maxY - minY + 1 + padY * 2, n,
  };
}

function gridPreview(grid, scale) {
  const c = document.createElement('canvas');
  c.width = grid.w * scale; c.height = grid.h * scale;
  const g = c.getContext('2d');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const col = grid.palette[grid.rows[y][x]] || '#fff';
    g.fillStyle = col.length > 7 ? '#fff' : col;
    g.fillRect(x * scale, y * scale, scale, scale);
  }
  return c.toDataURL('image/png');
}
function cropURL(S, box) {
  const c = document.createElement('canvas');
  c.width = box.w; c.height = box.h;
  c.getContext('2d').drawImage(S.canvas, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return c.toDataURL('image/png');
}

window.go = async () => {
  const turn = prepare(await loadImage('/ref/turnaround.png'));
  const expr = prepare(await loadImage('/ref/expressions.png'));
  const animals = prepare(await loadImage('/ref/animals-farm.png'));
  const items = prepare(await loadImage('/ref/items-indoor.png'));
  window.__S = { turn, expr, animals, items };
  const ts = spritesOf(turn, 30);
  const es = spritesOf(expr, 30);
  const as = spritesOf(animals, 22);
  const is = spritesOf(items, 16);
  window.__sp = { turn: ts, expr: es, animals: as, items: is };
  return {
    turn: ts.map(s => ({ ...s })),
    expr: es.map(s => ({ ...s })),
    animals: as.map(s => ({ ...s })),
    items: is.map(s => ({ ...s })),
  };
};

window.face = (sheet, index) => {
  const S = window.__S[sheet], sprite = window.__sp[sheet][index];
  const box = skinBox(S, sprite);
  if (!box) return null;
  const grid = downsample(S, box, 24, 24);
  return { box, grid, preview: gridPreview(grid, 10) };
};
window.region = (sheet, index, fx, fy, fw, fh) => {
  const S = window.__S[sheet], sprite = window.__sp[sheet][index];
  const box = fracBox(sprite, fx, fy, fw, fh);
  return { box, top: topColors(S, box, null, 6) };
};
window.grid = (sheet, index, fx, fy, fw, fh, cols, rows) => {
  const S = window.__S[sheet], sprite = window.__sp[sheet][index];
  const box = tight(S, ...['x', 'y', 'w', 'h'].length && [0, 0, 0, 0]);
  const raw = fracBox(sprite, fx, fy, fw, fh);
  const t = tight(S, raw.x, raw.y, raw.x + raw.w, raw.y + raw.h);
  const grid = downsample(S, t, cols, rows);
  return { box: t, grid, preview: gridPreview(grid, 8), top: topColors(S, t, null, 5) };
};
window.crop = (sheet, index) => {
  const S = window.__S[sheet], sprite = window.__sp[sheet][index];
  return cropURL(S, sprite);
};
</script>`;

function serve() {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/s.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
    const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      const ext = path.extname(f);
      res.writeHead(200, { 'content-type': ext === '.png' ? 'image/png' : 'text/html' });
      res.end(buf);
    });
  });
  return new Promise((r) => server.listen(PORT, '127.0.0.1', () => r(server)));
}
function save(file, url) { fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); }

const server = await serve();
fs.mkdirSync(OUT, { recursive: true });
const browser = await launch(0);
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('PAGE', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/s.html`);
  const layout = await page.evaluate(() => window.go());
  console.log('counts', Object.fromEntries(Object.entries(layout).map(([k, v]) => [k, v.length])));
  console.log('turn', layout.turn);
  console.log('animals', layout.animals);
  console.log('items', layout.items.map(s => ({ x: s.x, y: s.y, w: s.w, h: s.h })));

  const faces = {};
  for (const [sheet, key] of [['turn', 'turn'], ['expr', 'expr']]) {
    const n = layout[sheet].length;
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(({ sheet, i }) => window.face(sheet, i), { sheet, i });
      if (!r) { console.log('no face', sheet, i); continue; }
      faces[`${sheet}-${i}`] = r.grid;
      save(path.join(OUT, `v2-face-${sheet}-${i}.png`), r.preview);
      console.log('face', sheet, i, r.box.w, r.box.h, 'n', r.box.n);
    }
  }

  // Named colour regions on the front Nana (leftmost turn sprite — sorted by x within the row).
  const regions = {
    cap: [0.30, 0.02, 0.40, 0.12],
    hair: [0.30, 0.18, 0.40, 0.10],
    skin: [0.36, 0.26, 0.28, 0.14],
    vest: [0.40, 0.48, 0.20, 0.14],
    shirt: [0.30, 0.50, 0.12, 0.10],
    shorts: [0.36, 0.70, 0.28, 0.10],
    boot: [0.34, 0.90, 0.14, 0.08],
    belt: [0.38, 0.66, 0.24, 0.04],
  };
  const colors = {};
  for (const [name, f] of Object.entries(regions)) {
    const r = await page.evaluate((f) => window.region('turn', 0, f[0], f[1], f[2], f[3]), f);
    colors[name] = r.top;
    console.log(name, r.top.map(t => t.hex + ':' + t.n).join(' '));
  }

  const grids = { ...faces };
  // Badge on the cap, whistle on the chest, and a few material patches once indexes are known.
  const badge = await page.evaluate(() => window.grid('turn', 0, 0.42, 0.045, 0.16, 0.10, 12, 12));
  save(path.join(OUT, 'v2-badge.png'), badge.preview);
  grids.badge = badge.grid;
  console.log('badge top', badge.top);

  const whistle = await page.evaluate(() => window.grid('turn', 0, 0.44, 0.50, 0.12, 0.08, 8, 10));
  save(path.join(OUT, 'v2-whistle.png'), whistle.preview);
  grids.whistle = whistle.grid;

  // Crops for animals and the first two item rows, for identification.
  for (let i = 0; i < layout.animals.length; i++) {
    const url = await page.evaluate((i) => window.crop('animals', i), i);
    save(path.join(OUT, `v2-animal-${i}.png`), url);
  }
  for (let i = 0; i < Math.min(layout.items.length, 8); i++) {
    const url = await page.evaluate((i) => window.crop('items', i), i);
    save(path.join(OUT, `v2-item-${i}.png`), url);
  }

  const sampled = { layout: { turn: layout.turn, animals: layout.animals, items: layout.items }, colors, grids };
  fs.writeFileSync(path.join(ROOT, 'pack', 'sampled.json'), JSON.stringify(sampled));
  console.log('grids', Object.keys(grids).length, 'bytes', fs.statSync(path.join(ROOT, 'pack', 'sampled.json')).size);
} finally {
  await browser.close();
  server.close();
}
