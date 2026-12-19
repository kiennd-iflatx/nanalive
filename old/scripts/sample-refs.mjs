/**
 * Sample reference sheets in headless Chrome (ZooOnline scripts/qa/lib.mjs launch(0)).
 * Palette and face grids come from canvas getImageData, not from guesses.
 *
 * Writes pack/sampled.json and preview PNGs under the trial scratchpad.
 */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launch } from '/home/kiennd/Xhouse_proj/ZooOnline/scripts/qa/lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = '/tmp/claude-1000/s/957643542785/scratchpad/nana/trial';
const PORT = 9876;

const PAGE = `<!DOCTYPE html><meta charset="utf-8"><body><script>
const SHEETS = [
  { id: 'turnaround', url: '/ref/turnaround.png', gap: 36 },
  { id: 'expressions', url: '/ref/expressions.png', gap: 36 },
  { id: 'animals', url: '/ref/animals-farm.png', gap: 28 },
  { id: 'items', url: '/ref/items-indoor.png', gap: 18 },
];

function isBg(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const sat = mx === 0 ? 0 : (mx - mn) / mx;
  const v = mx / 255;
  return v > 0.90 && sat < 0.10;
}

function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error(url));
    im.src = url;
  });
}

function hex(r, g, b) {
  const h = (n) => n.toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
}

function quantizeGrid(cells) {
  // cells: array of [r,g,b] or null (empty). Merge near colours into a palette.
  const cols = [];
  for (const c of cells) {
    if (!c) continue;
    let hit = null;
    for (const p of cols) {
      if (Math.abs(p.r - c[0]) + Math.abs(p.g - c[1]) + Math.abs(p.b - c[2]) < 36) { hit = p; break; }
    }
    if (!hit) cols.push({ r: c[0], g: c[1], b: c[2], n: 1, sr: c[0], sg: c[1], sb: c[2] });
    else { hit.n++; hit.sr += c[0]; hit.sg += c[1]; hit.sb += c[2]; }
  }
  cols.sort((a, b) => b.n - a.n);
  const palette = {};
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyz';
  const entries = cols.slice(0, CH.length).map((p, i) => {
    const ch = CH[i];
    const r = Math.round(p.sr / p.n), g = Math.round(p.sg / p.n), b = Math.round(p.sb / p.n);
    palette[ch] = hex(r, g, b);
    return { ch, r, g, b };
  });
  const nearest = (c) => {
    if (!c) return '.';
    let best = entries[0], bd = 1e9;
    for (const e of entries) {
      const d = Math.abs(e.r - c[0]) + Math.abs(e.g - c[1]) + Math.abs(e.b - c[2]);
      if (d < bd) { bd = d; best = e; }
    }
    return best ? best.ch : '.';
  };
  if (!palette['.']) palette['.'] = '#00000000';
  return { palette, map: cells.map(nearest) };
}

function cellOf(data, w, x0, y0, x1, y1) {
  const buckets = new Map();
  let darkN = 0, n = 0, darkR = 0, darkG = 0, darkB = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (isBg(r, g, b)) continue;
      n++;
      const luma = r + g + b;
      if (luma < 150) { darkN++; darkR += r; darkG += g; darkB += b; }
      const key = (r >> 3) + ',' + (g >> 3) + ',' + (b >> 3);
      let bk = buckets.get(key);
      if (!bk) buckets.set(key, bk = { n: 0, r: 0, g: 0, b: 0 });
      bk.n++; bk.r += r; bk.g += g; bk.b += b;
    }
  }
  if (n < 2) return null;
  if (darkN > n * 0.22) return [Math.round(darkR / darkN), Math.round(darkG / darkN), Math.round(darkB / darkN)];
  let best = null;
  for (const bk of buckets.values()) if (!best || bk.n > best.n) best = bk;
  return [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
}

function downsample(data, w, box, cols, rows) {
  const cells = [];
  for (let j = 0; j < rows; j++) {
    const y0 = box.y + Math.floor(box.h * j / rows);
    const y1 = Math.max(y0 + 1, box.y + Math.floor(box.h * (j + 1) / rows));
    for (let i = 0; i < cols; i++) {
      const x0 = box.x + Math.floor(box.w * i / cols);
      const x1 = Math.max(x0 + 1, box.x + Math.floor(box.w * (i + 1) / cols));
      cells.push(cellOf(data, w, x0, y0, x1, y1));
    }
  }
  const q = quantizeGrid(cells);
  const lines = [];
  for (let j = 0; j < rows; j++) lines.push(q.map.slice(j * cols, (j + 1) * cols).join(''));
  return { w: cols, h: rows, palette: q.palette, rows: lines };
}

function dominant(data, w, box, ignoreDark) {
  const buckets = new Map();
  let n = 0;
  const y1 = Math.min(box.y + box.h, data.length / 4 / w);
  const x1 = Math.min(box.x + box.w, w);
  for (let y = box.y; y < y1; y += 2) {
    for (let x = box.x; x < x1; x += 2) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (isBg(r, g, b)) continue;
      if (ignoreDark && r + g + b < 160) continue;
      n++;
      const key = (r >> 3) + ',' + (g >> 3) + ',' + (b >> 3);
      let bk = buckets.get(key);
      if (!bk) buckets.set(key, bk = { n: 0, r: 0, g: 0, b: 0 });
      bk.n++; bk.r += r; bk.g += g; bk.b += b;
    }
  }
  const top = [...buckets.values()].sort((a, b) => b.n - a.n).slice(0, 6).map(bk => ({
    hex: hex(Math.round(bk.r / bk.n), Math.round(bk.g / bk.n), Math.round(bk.b / bk.n)),
    n: bk.n,
  }));
  return { n, top };
}

function slicesOf(data, w, box, nSlice) {
  const out = [];
  for (let s = 0; s < nSlice; s++) {
    const y0 = box.y + Math.floor(box.h * s / nSlice);
    const y1 = box.y + Math.floor(box.h * (s + 1) / nSlice);
    let minX = 1e9, maxX = -1, n = 0;
    const buckets = new Map();
    for (let y = y0; y < y1; y++) {
      for (let x = box.x; x < box.x + box.w; x++) {
        const i = (y * w + x) * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        if (isBg(r, g, b)) continue;
        n++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (r + g + b < 150) continue;
        const key = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4);
        let bk = buckets.get(key);
        if (!bk) buckets.set(key, bk = { n: 0, r: 0, g: 0, b: 0 });
        bk.n++; bk.r += r; bk.g += g; bk.b += b;
      }
    }
    let best = null;
    for (const bk of buckets.values()) if (!best || bk.n > best.n) best = bk;
    out.push({
      t: +(s / nSlice).toFixed(3),
      width: n ? +((maxX - minX + 1) / box.w).toFixed(3) : 0,
      cx: n ? +(((minX + maxX) / 2 - box.x) / box.w).toFixed(3) : 0.5,
      color: best ? hex(Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)) : '',
    });
  }
  return out;
}

function findSprites(data, w, h, gap) {
  const cols = new Uint16Array(w);
  const rows = new Uint16Array(h);
  // sample every pixel; images are 2720×1530
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (isBg(data[i], data[i + 1], data[i + 2])) continue;
      cols[x]++; rows[y]++;
    }
  }
  const bands = [];
  let y = 0;
  while (y < h) {
    while (y < h && rows[y] < 8) y++;
    if (y >= h) break;
    const y0 = y;
    while (y < h && rows[y] >= 8) y++;
    if (y - y0 > 60) bands.push([y0, y]);
  }
  const sprites = [];
  for (const [y0, y1] of bands) {
    let x = 0;
    while (x < w) {
      while (x < w && cols[x] === 0) x++;
      // a column counts only if this band has ink. Recompute a local run with the gap.
      // Use full-image cols as a hint, then tighten to the band.
      if (x >= w) break;
      // walk with band-local emptiness
      break;
    }
    // band-local column counts
    const local = new Uint16Array(w);
    for (let yy = y0; yy < y1; yy += 2) {
      for (let xx = 0; xx < w; xx += 1) {
        const i = (yy * w + xx) * 4;
        if (!isBg(data[i], data[i + 1], data[i + 2])) local[xx]++;
      }
    }
    let xx = 0;
    while (xx < w) {
      while (xx < w && local[xx] < 2) xx++;
      if (xx >= w) break;
      const x0 = xx;
      let empty = 0;
      while (xx < w) {
        if (local[xx] < 2) { empty++; if (empty > gap) break; }
        else empty = 0;
        xx++;
      }
      const x1 = xx - empty;
      if (x1 - x0 > 40) sprites.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
  }
  return sprites;
}

function skinBox(data, w, sprite) {
  // Warm skin inside the upper 62% of the sprite (the head).
  let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, n = 0;
  const yLimit = sprite.y + Math.floor(sprite.h * 0.62);
  for (let y = sprite.y; y < yLimit; y++) {
    for (let x = sprite.x; x < sprite.x + sprite.w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r > 175 && g > 120 && b > 90 && r > g && g > b + 8 && r - b > 35 && g < 220 && r < 255) {
        n++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  }
  if (n < 40) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, n };
}

function regionBox(data, w, sprite, pred) {
  let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1, n = 0;
  for (let y = sprite.y; y < sprite.y + sprite.h; y++) {
    for (let x = sprite.x; x < sprite.x + sprite.w; x++) {
      const i = (y * w + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (isBg(r, g, b)) continue;
      if (!pred(r, g, b, (x - sprite.x) / sprite.w, (y - sprite.y) / sprite.h)) continue;
      n++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (n < 20) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, n };
}

function tight(data, w, box) {
  let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = box.y; y < box.y + box.h; y++) {
    for (let x = box.x; x < box.x + box.w; x++) {
      const i = (y * w + x) * 4;
      if (isBg(data[i], data[i + 1], data[i + 2])) continue;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return box;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function cropURL(canvas, data, w, box, scale) {
  const c = document.createElement('canvas');
  c.width = box.w; c.height = box.h;
  const g = c.getContext('2d');
  g.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  return c.toDataURL('image/png');
}

function gridPreview(grid, scale) {
  const c = document.createElement('canvas');
  c.width = grid.w * scale; c.height = grid.h * scale;
  const g = c.getContext('2d');
  const pal = grid.palette;
  for (let y = 0; y < grid.h; y++) {
    const row = grid.rows[y];
    for (let x = 0; x < grid.w; x++) {
      const col = pal[row[x]] || '#ffffff';
      g.fillStyle = col.length > 7 ? '#ffffff' : col;
      g.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c.toDataURL('image/png');
}

window.runSample = async () => {
  const out = { sheets: {}, crops: {}, previews: {} };
  for (const sheet of SHEETS) {
    const im = await loadImage(sheet.url);
    const canvas = document.createElement('canvas');
    canvas.width = im.width; canvas.height = im.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(im, 0, 0);
    const image = ctx.getImageData(0, 0, im.width, im.height);
    const data = image.data;
    const sprites = findSprites(data, im.width, im.height, sheet.gap).map(s => tight(data, im.width, s));
    sprites.sort((a, b) => a.y - b.y || a.x - b.x);
    out.sheets[sheet.id] = sprites.map((s, i) => ({
      i, box: s,
      slices: slicesOf(data, im.width, s, 24),
      palette: dominant(data, im.width, s, true).top,
    }));
    out._ctx = out._ctx || {};
    // stash pixels by hanging the canvas on window for the second pass
    window['__c_' + sheet.id] = { canvas, data, w: im.width, h: im.height, sprites };
  }
  return { counts: Object.fromEntries(Object.entries(out.sheets).map(([k, v]) => [k, v.length])) };
};

window.detail = (sheetId, index, kind) => {
  const S = window['__c_' + sheetId];
  const sprite = S.sprites[index];
  const data = S.data, w = S.w;
  if (kind === 'crop') return { box: sprite, url: cropURL(S.canvas, data, w, sprite) };
  if (kind === 'skin') {
    const box = skinBox(data, w, sprite);
    if (!box) return null;
    const grid = downsample(data, w, box, 24, 24);
    return { box, grid, preview: gridPreview(grid, 10) };
  }
  if (kind === 'patch') {
    // kind encoded as patch:fx,fy,fw,fh,cols,rows
    return null;
  }
  return null;
};

window.patch = (sheetId, index, fx, fy, fw, fh, cols, rows) => {
  const S = window['__c_' + sheetId];
  const sprite = S.sprites[index];
  const box0 = {
    x: sprite.x + Math.floor(sprite.w * fx),
    y: sprite.y + Math.floor(sprite.h * fy),
    w: Math.floor(sprite.w * fw),
    h: Math.floor(sprite.h * fh),
  };
  const box = tight(S.data, S.w, box0);
  const grid = downsample(S.data, S.w, box, cols, rows);
  return { box, grid, preview: gridPreview(grid, 8), palette: dominant(S.data, S.w, box, true).top };
};

window.byPred = (sheetId, index, name) => {
  const S = window['__c_' + sheetId];
  const sprite = S.sprites[index];
  const preds = {
    badge: (r, g, b, fx, fy) => fy < 0.28 && fx > 0.32 && fx < 0.68 && r > 150 && g > 120 && b < 140 && r - b > 40 && !(g > r + 10),
    whistle: (r, g, b, fx, fy) => fy > 0.38 && fy < 0.62 && fx > 0.38 && fx < 0.62 && Math.max(r, g, b) - Math.min(r, g, b) < 28 && r > 120 && r < 210,
    silver: (r, g, b, fx, fy) => fy > 0.40 && fy < 0.70 && Math.max(r, g, b) - Math.min(r, g, b) < 22 && r > 140 && r < 230,
  };
  const box = regionBox(S.data, S.w, sprite, preds[name]);
  if (!box) return null;
  const cols = name === 'badge' ? 12 : 8;
  const rows = name === 'badge' ? 12 : 10;
  const grid = downsample(S.data, S.w, box, cols, rows);
  return { box, grid, preview: gridPreview(grid, 12) };
};
</script>`;

function serve() {
  const types = { '.html': 'text/html', '.png': 'image/png', '.js': 'text/javascript', '.mjs': 'text/javascript' };
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    if (u === '/sample.html') {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(PAGE);
      return;
    }
    const f = path.join(ROOT, u);
    if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(f, (err, buf) => {
      if (err) { res.writeHead(404); res.end(u); return; }
      res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function writeDataURL(file, url) {
  const b64 = url.split(',')[1];
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
}

const server = await serve();
fs.mkdirSync(OUT_DIR, { recursive: true });
const browser = await launch(0);
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', (e) => console.error('page error', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/sample.html`, { waitUntil: 'load' });
  const counts = await page.evaluate(() => window.runSample());
  console.log('sprite counts', counts);

  const jobs = [];
  // Turnaround is one band of 4. Expressions: title band may be dropped (short) then 2 bands of 3.
  const turn = counts.counts.turnaround;
  const expr = counts.counts.expressions;
  const animals = counts.counts.animals;
  const items = counts.counts.items;
  console.log({ turn, expr, animals, items });

  // Pull slice tables for the sprites we care about, and crops.
  const summary = await page.evaluate(() => {
    const pick = (id) => window['__c_' + id] && null;
    const sheets = {};
    for (const id of ['turnaround', 'expressions', 'animals', 'items']) {
      const S = window['__c_' + id];
      sheets[id] = S.sprites.map((s, i) => ({
        i,
        box: { x: s.x, y: s.y, w: s.w, h: s.h },
      }));
    }
    return sheets;
  });
  fs.writeFileSync('/tmp/nana-sprites.json', JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2).slice(0, 4000));

  // Save crops of every sprite (they are the compare references). Limit items to stove + bed once we know layout.
  const cropIds = [];
  for (const id of ['turnaround', 'expressions', 'animals', 'items']) {
    const n = summary[id].length;
    for (let i = 0; i < n; i++) {
      if (id === 'items' && i > 8 && i !== 4) {
        // still save all for now if few; if many, save all under a cap
      }
      const r = await page.evaluate(({ id, i }) => window.detail(id, i, 'crop'), { id, i });
      const name = `${id}-${i}.png`;
      writeDataURL(path.join(OUT_DIR, 'crop-' + name), r.url);
      cropIds.push({ id, i, file: 'crop-' + name, box: r.box });
    }
  }

  // Slices for likely Nana / hen / shiba / bed / stove. We'll print them.
  const sliceDump = await page.evaluate(() => {
    const out = {};
    for (const id of ['turnaround', 'expressions', 'animals', 'items']) {
      const S = window['__c_' + id];
      out[id] = S.sprites.map((s) => ({
        box: s,
        slices: (function slices(data, w, box) {
          const nSlice = 18;
          const rows = [];
          for (let k = 0; k < nSlice; k++) {
            const y0 = box.y + Math.floor(box.h * k / nSlice);
            const y1 = box.y + Math.floor(box.h * (k + 1) / nSlice);
            let minX = 1e9, maxX = -1;
            const buckets = new Map();
            for (let y = y0; y < y1; y += 1) {
              for (let x = box.x; x < box.x + box.w; x += 2) {
                const i4 = (y * w + x) * 4;
                const r = data[i4], g = data[i4 + 1], b = data[i4 + 2];
                const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
                const sat = mx === 0 ? 0 : (mx - mn) / mx;
                if (mx / 255 > 0.90 && sat < 0.10) continue;
                if (x < minX) minX = x; if (x > maxX) maxX = x;
                if (r + g + b < 150) continue;
                const key = (r >> 4) * 256 + (g >> 4) * 16 + (b >> 4);
                let bk = buckets.get(key);
                if (!bk) buckets.set(key, bk = { n: 0, r: 0, g: 0, b: 0 });
                bk.n++; bk.r += r; bk.g += g; bk.b += b;
              }
            }
            let best = null;
            for (const bk of buckets.values()) if (!best || bk.n > best.n) best = bk;
            const hh = (n) => n.toString(16).padStart(2, '0');
            rows.push({
              t: Math.round(100 * k / nSlice),
              width: maxX > 0 ? +((maxX - minX + 1) / box.w).toFixed(2) : 0,
              cx: maxX > 0 ? +(((minX + maxX) / 2 - box.x) / box.w).toFixed(2) : 0,
              color: best ? '#' + hh(Math.round(best.r / best.n)) + hh(Math.round(best.g / best.n)) + hh(Math.round(best.b / best.n)) : '',
            });
          }
          return rows;
        })(S.data, S.w, s),
      }));
    }
    return out;
  });
  fs.writeFileSync('/tmp/nana-slices.json', JSON.stringify(sliceDump));
  console.log('slices written', Object.fromEntries(Object.entries(sliceDump).map(([k, v]) => [k, v.length])));

  // Faces: turnaround sprite 0 if it is the front (leftmost of the character band).
  // Caller prints boxes so we can pick. Sample skin on every turnaround and expression sprite.
  const faces = {};
  for (const id of ['turnaround', 'expressions']) {
    const n = summary[id].length;
    for (let i = 0; i < n; i++) {
      const r = await page.evaluate(({ id, i }) => window.detail(id, i, 'skin'), { id, i });
      if (!r) { console.log('no skin', id, i); continue; }
      faces[`${id}-${i}`] = r.grid;
      writeDataURL(path.join(OUT_DIR, `face-${id}-${i}.png`), r.preview);
      console.log('face', id, i, 'box', r.box.w, r.box.h);
    }
  }
  const badge = await page.evaluate(() => window.byPred('turnaround', 0, 'badge'));
  const whistle = await page.evaluate(() => window.byPred('turnaround', 0, 'whistle'));
  if (badge) writeDataURL(path.join(OUT_DIR, 'badge.png'), badge.preview);
  if (whistle) writeDataURL(path.join(OUT_DIR, 'whistle.png'), whistle.preview);
  console.log('badge', !!badge, 'whistle', !!whistle);

  const sampled = { faces, badge: badge && badge.grid, whistle: whistle && whistle.grid, summary };
  fs.mkdirSync(path.join(ROOT, 'pack'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'pack', 'sampled.json'), JSON.stringify(sampled, null, 2));
  console.log('wrote pack/sampled.json');
} finally {
  await browser.close();
  server.close();
}
