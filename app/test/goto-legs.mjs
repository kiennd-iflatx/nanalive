// Measures how long goto legs take on the live layout (no GPU, simulated 30 fps): seconds, metres, stuck.
// usage: node goto-legs.mjs [partIndex partCount]   (exports measure() for the test)
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { createBodyV2 } from '../src/body-v2.js';
import { zooHome } from '../src/zoo-layout.js';

const RES = JSON.parse(fs.readFileSync(new URL('../game-copy/shared/game-data/resident.json', import.meta.url), 'utf8')).resident;
const HOUSE = ['stove', 'desk', 'bedSideSpot', 'doorInside'];
const FAR = ['hutch', 'jettyEnd', 'pond', 'porch', 'treehouse', 'swing', 'appleTree'];

export async function measure({ part = 0, parts = 1, maxSec = 150, only = null } = {}) {
  let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stage = await createStage(null, { library: false, home: zooHome(), rand });
  let t = 0;
  const body = createBodyV2({ stage, emit: () => {}, now: () => t, data: RES, clock: { hour: () => 10, night: () => false, weather: () => 'clear' }, brainNames: [], rand, warn: () => {} });
  const outdoor = Object.keys(stage.spots).filter((n) => !stage.spots[n].indoor && /^[A-Za-z0-9_]+$/.test(n)).sort();
  const pairs = [];
  for (const a of HOUSE) for (const b of outdoor) pairs.push([a, b]);
  for (const a of FAR) for (const b of FAR) if (a !== b) pairs.push([a, b]);
  const mine = (only || pairs).filter((_, i) => i % parts === part).filter(([a, b]) => stage.spots[a] && stage.spots[b]);
  const rows = [];
  for (const [a, b] of mine) {
    body.spawn(a); await new Promise((r) => body.run('body', { on: false }, r));
    let res = null; const t0 = t; let m = 0; let last = { x: stage.nana.position.x, z: stage.nana.position.z };
    body.run('goto', { spot: b }, (ok, why) => { res = { ok, why }; });
    while (!res && (t - t0) / 1000 < maxSec) {
      t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30);
      await null; const p = stage.nana.position; m += Math.hypot(p.x - last.x, p.z - last.z); last = { x: p.x, z: p.z };
    }
    rows.push({ from: a, to: b, sec: +((t - t0) / 1000).toFixed(1), m: +m.toFixed(1), ok: res ? res.ok : false, why: res ? res.why : 'never arrived (> ' + maxSec + ' s)' });
  }
  return rows;
}

if (process.argv[1] && process.argv[1].endsWith('goto-legs.mjs')) {
  const [p, n] = [Number(process.argv[2] || 0), Number(process.argv[3] || 1)];
  const rows = await measure({ part: p, parts: n });
  for (const r of rows) console.log(JSON.stringify(r));
  process.exit(0);
}
