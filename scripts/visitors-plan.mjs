// A top view plan of the home (docs/VISITORS.md "Areas"): all visitor places coloured by area, and where 10 / 100 / 300 visitors
// stand after 3 simulated minutes. Drawn from the data and the real walk grid; SVG files in the output folder.
//   node scripts/visitors-plan.mjs [outDir=/tmp/claude-1000/areas]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv[2] || '/tmp/claude-1000/areas'; fs.mkdirSync(OUT, { recursive: true });
const { crowdWorld, positions } = await import(`${ROOT}/app/test/crowd-sim.js`);
const { zooHome, YARD_DATA, toStage } = await import(`${ROOT}/app/src/zoo-layout.js`);
const SPOTS = JSON.parse(fs.readFileSync(`${ROOT}/stage/data/visitor-spots.json`, 'utf8'));
const S = 12; const W0 = zooHome(); const B = W0.bounds;
const X = (x) => ((x - B.x0) * S).toFixed(1); const Z = (z) => ((z - B.z0) * S).toFixed(1);
const hue = (i, n) => `hsl(${Math.round((i * 137.5) % 360)},75%,${i % 2 ? 48 : 58}%)`;
const rect = (a, b, c, d, fill, extra = '') => `<rect x="${X(a)}" y="${Z(b)}" width="${((c - a) * S).toFixed(1)}" height="${((d - b) * S).toFixed(1)}" fill="${fill}" ${extra}/>`;

async function base() {
  const { createStage } = await import(`${ROOT}/stage/src/index.js`); const stage = await createStage(null, { home: W0, library: false });
  const o = [`<rect width="100%" height="100%" fill="#9cc27a"/>`];
  for (const r of YARD_DATA.paths) { const p = toStage(r[0], r[1]); const q = toStage(r[2], r[3]); o.push(rect(Math.min(p.x, q.x), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.z, q.z), '#d2b98a')); }
  const st = 0.5;
  for (let z = B.z0; z < B.z1; z += st) for (let x = B.x0; x < B.x1; x += st) if (stage.nav.blocked(x + st / 2, z + st / 2)) o.push(rect(x, z, x + st, z + st, '#6b6b6b'));
  for (const w of W0.solids.filter((s) => s.kind === 'water')) o.push(rect(w.x - w.w / 2, w.z - w.d / 2, w.x + w.w / 2, w.z + w.d / 2, '#5a98d4', 'opacity="0.85"'));
  const br = W0.passes[0]; o.push(rect(br.x - br.w / 2, br.z - br.d / 2, br.x + br.w / 2, br.z + br.d / 2, '#c9a56a'));
  for (const p of SPOTS.pens) o.push(rect(...p.rect, 'none', 'stroke="#a0a" stroke-width="1.2" stroke-dasharray="4 3"'));
  return { stage, svg: o.join('') };
}
const places = () => {
  const names = Object.keys(SPOTS.places); const pts = [];
  names.forEach((n, i) => {
    const P = SPOTS.places[n]; const col = hue(i, names.length);
    for (const s of P.spots) { const x = s.x ?? W0.spots[s.ref].x; const z = s.z ?? W0.spots[s.ref].z; pts.push(`<circle cx="${X(x)}" cy="${Z(z)}" r="5" fill="${col}" stroke="#000" stroke-width="0.8"/><line x1="${X(x)}" y1="${Z(z)}" x2="${(+X(x) + Math.sin(s.facing || 0) * 9).toFixed(1)}" y2="${(+Z(z) + Math.cos(s.facing || 0) * 9).toFixed(1)}" stroke="#000"/>`); }
    if (P.ring) for (let k = 0; k < P.ring.n; k += 1) { const a = (k / P.ring.n) * 2 * Math.PI + 0.2; pts.push(`<circle cx="${X(P.fire[0] + Math.sin(a) * P.ring.r)}" cy="${Z(P.fire[1] + Math.cos(a) * P.ring.r)}" r="5" fill="${col}" stroke="#000"/>`); }
    pts.push(`<text x="${X(P.at[0])}" y="${Z(P.at[1])}" font-size="14" font-family="sans-serif" fill="#111" stroke="#fff" stroke-width="0.4" text-anchor="middle">${n}</text>`);
  });
  return pts.join('');
};
const wrap = (inner, title) => `<svg xmlns="http://www.w3.org/2000/svg" width="${((B.x1 - B.x0) * S).toFixed(0)}" height="${((B.z1 - B.z0) * S).toFixed(0)}">${inner}<text x="12" y="26" font-size="22" font-family="sans-serif" fill="#000" stroke="#fff" stroke-width="0.6">${title}</text></svg>`;
const { svg } = await base();
fs.writeFileSync(`${OUT}/places.svg`, wrap(svg + places(), `visitor places by area (${Object.values(SPOTS.places).reduce((a, P) => a + P.spots.length + (P.ring ? P.ring.n - 1 : 0), 0)})`));
for (const n of [10, 100, 300]) {
  const sim = await crowdWorld({ n, max: n, fps: n > 100 ? 5 : 8 }); sim.vis.fake(n, { roles: ['wander', 'wander', 'chat'] });
  const T = n === 300 ? 400 : 180; // (300 take ~5 min to come in)
  await sim.run(T);
  const dots = positions(sim).map((p) => `<circle cx="${X(p.x)}" cy="${Z(p.z)}" r="${p.spot ? 4.5 : 4}" fill="${p.phase === 'queue' ? '#999' : p.spot ? '#e03' : p.stroll ? '#06c' : '#f90'}" stroke="#fff" stroke-width="1"/>`).join('');
  const c = sim.counts();
  fs.writeFileSync(`${OUT}/visitors-${n}.svg`, wrap(svg + places().replace(/r="5"/g, 'r="2.5"').replace(/<text[^>]*>[^<]*<\/text>/g, '') + dots, `${n} visitors after ${T / 60 | 0} min ${T % 60 ? T % 60 + ' s' : ''}: red on a place ${c.spot}, blue strolling ${c.stroll}, orange walking in ${c.enter}, grey at the gate ${c.queue}`));
  console.log(n, JSON.stringify(c), 'gate', sim.gateAt, 'maxStuck', sim.maxStuck.toFixed(1));
}
