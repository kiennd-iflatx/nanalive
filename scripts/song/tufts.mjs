#!/usr/bin/env node
// node scripts/song/tufts.mjs : the tall things (grass, flowers, bushes) round each place of the show that the director's sight does not hold, read from the drawn page into
// stage/data/song-tufts.json as [x, z, height] cells of 0.5 m within 9 m. Run it after a place is added or moved in stage/data/song-show.json.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, build, serve, openPage } from './page.mjs';

const dist = fs.mkdtempSync('/tmp/nana-song-dist-'); build(dist); const s = await serve(dist, dist, 24701);
const p = await openPage({ url: 'http://127.0.0.1:24701/?stage=v2&hour=12&weather=clear&sound=0&clean=1', width: 640, height: 360, cdp: 24923 });
try {
  await p.until('window.__nana && __nana.ready && __nana.director', 120000); await new Promise((r) => { setTimeout(r, 6000); });
  const occ = await p.ev(`(() => { const N = __nana, g = {}, V = N.nana.position.constructor, v = new V();
    N.engine.scene.traverse((o) => { if (!o.isMesh || !o.visible || !(o.layers.mask & 1) || !o.geometry?.attributes?.position) return; for (let q = o; q; q = q.parent) if (q === N.nana.object3d || q.visible === false || /nana|cat|dog|pet|fpvSky|songFx/.test(q.name)) return;
      const P = o.geometry.attributes.position, M = o.matrixWorld.clone(), I = o.isInstancedMesh ? Math.min(o.count, 5000) : 1;
      for (let i = 0; i < I; i++) { if (o.isInstancedMesh) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld); } for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(M); if (v.y < 0.28 || v.y > 3.2 || Math.abs(v.x) > 45 || Math.abs(v.z) > 45) continue; const key = Math.round(v.x * 2) + ',' + Math.round(v.z * 2); if (!g[key] || g[key] < v.y) g[key] = v.y; } } });
    return Object.entries(g).map(([k, y]) => [...k.split(',').map((n) => n / 2), +y.toFixed(1)]); })()`);
  const { places } = JSON.parse(fs.readFileSync(path.join(ROOT, 'stage/data/song-show.json'), 'utf8')); const out = {};
  for (const q of places) out[q.id] = q.indoor ? [] : occ.filter(([x, z]) => Math.hypot(x - q.x, z - q.z) < 9);
  fs.writeFileSync(path.join(ROOT, 'stage/data/song-tufts.json'), JSON.stringify(out)); console.log(Object.entries(out).map(([k, l]) => `${k} ${l.length}`).join(', '));
} finally { await p.close(); s.close(); fs.rmSync(dist, { recursive: true, force: true }); }
