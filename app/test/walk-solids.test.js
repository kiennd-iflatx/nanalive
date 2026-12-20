// Owner 20/12 (live): "đi lại còn xuyên cầu. xuyên nhiều thứ" (her legs in the arched bridge's deck and railings; before:
// through the open door, the well, the animals). On the live's real layout (zooHome) she walks a chain through every
// outdoor spot the brain can send and across the arched bridge both ways; her body (0.2 m round her) is sampled every frame
// (~3 cm at walking speed) against EVERY standing piece of the yard (its own data: the solids, the benches, the scarecrow, the
// telescope, the laundry posts, the logs, the birdhouse, the sign, the gate posts), the house's furniture and the water; on the
// bridge her feet follow the deck's arch and she stays inside the railings.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { createBodyV2 } from '../src/body-v2.js';
import { zooHome, YARD_DATA, yardSolids, toStage } from '../src/zoo-layout.js';

const read = (u) => JSON.parse(fs.readFileSync(new URL(u, import.meta.url), 'utf8'));
const RES = read('../game-copy/shared/game-data/resident.json').resident;
const BODY = 0.2;
/** Every piece of the yard that stands up, in the stage's frame: { id, x, z, w, d } boxes (axis-aligned) or { id, x, z, r } rounds. */
export function yardTruth() {
  const out = [];
  for (const s of yardSolids(YARD_DATA, true)) {
    if (s.rect) { const [x1, z1, x2, z2] = s.rect; const a = toStage(x1, z1); const b = toStage(x2, z2); out.push({ id: s.id, x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), water: !!s.water }); } else { const c = toStage(s.x, s.z); out.push({ id: s.id, x: c.x, z: c.z, r: s.r }); }
  }
  const round = (id, X, Z, r) => { const c = toStage(X, Z); out.push({ id, x: c.x, z: c.z, r }); };
  for (const p of YARD_DATA.pieces) {
    if (p.kind === 'scarecrow') round(p.id, p.x, p.z, 0.3);
    if (p.kind === 'telescope') round(p.id, p.x, p.z, 0.35);
    if (p.kind === 'birdhouse') round(p.id, p.x, p.z, 0.2);
    if (p.kind === 'sign') round(p.id, p.x, p.z, 0.25);
    if (p.kind === 'logs' && !p.solid) round(p.id, p.x, p.z, 0.55);
    if (p.kind === 'laundry') { round(`${p.id}:a`, p.x, p.z - p.len / 2, 0.12); round(`${p.id}:b`, p.x, p.z + p.len / 2, 0.12); }
    if (p.kind === 'gate') { round(`${p.id}:a`, p.x, p.z - p.w / 2 - 0.1, 0.15); round(`${p.id}:b`, p.x, p.z + p.w / 2 + 0.1, 0.15); }
  }
  return out;
}
const distTo = (p, s) => (s.r != null ? Math.hypot(p.x - s.x, p.z - s.z) - s.r : Math.hypot(Math.max(0, s.x0 - p.x, p.x - s.x1), Math.max(0, s.z0 - p.z, p.z - s.z1)));
const edge = (p, o) => { const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = p.x - o.x; const dz = p.z - o.z; const u = dx * c - dz * si; const v = dx * si + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), Math.max(0, Math.abs(v) - o.d / 2)); };

test('walking on the live layout: never through a standing piece, the water or the furniture; over the bridge on its deck, inside the railings', { timeout: 900000 }, async () => {
  let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const home = zooHome();
  const stage = await createStage(null, { library: false, home, rand });
  let t = 0;
  const warns = [];
  const body = createBodyV2({ stage, emit: () => {}, now: () => t, data: RES, clock: { hour: () => 10, night: () => false, weather: () => 'clear' }, brainNames: [], rand, warn: (m) => warns.push(m) });
  const truth = yardTruth();
  const furn = stage.home.obstacles.filter((o) => !o.toggle);
  const BR = YARD_DATA.pieces.find((p) => p.kind === 'bridge'); const bc = toStage(BR.x, BR.z); // (the deck runs along the stage's z, its width along x)
  const RAIL_IN = BR.w / 2 - 0.15; // (the side rails stand 0.08 m in from the deck's edge, 0.14 m thick)
  const deckY = (z) => { const lx = z - bc.z; const n = Math.round(BR.len / 0.45); const seg = BR.len / n; const i = Math.min(n - 1, Math.max(0, Math.floor((lx + BR.len / 2) / seg))); const xc = -BR.len / 2 + (i + 0.5) * seg; return 0.55 * (1 - (xc / (BR.len / 2)) ** 2) + 0.10; }; // (the game's own feet height on the planks: ground-height.js)
  const bad = new Map(); const note = (k, v) => { if (!bad.has(k)) bad.set(k, v); };
  let frames = 0; let onDeck = 0; let label = '';
  const sample = () => {
    const n = stage.nana; if (!n.walk) return;
    const p = n.position; frames += 1;
    const onBridge = Math.abs(p.z - bc.z) < BR.len / 2 - 0.3 && Math.abs(p.x - bc.x) < BR.w / 2 + 0.4;
    if (onBridge) {
      onDeck += 1;
      if (Math.abs(p.x - bc.x) > RAIL_IN - BODY) note(`bridge rails ${label}`, `${(Math.abs(p.x - bc.x)).toFixed(2)} m off the centre line (room ${(RAIL_IN - BODY).toFixed(2)})`);
      if (Math.abs(p.y - deckY(p.z)) > 0.1) note(`bridge deck ${label}`, `feet ${p.y.toFixed(2)} deck ${deckY(p.z).toFixed(2)}`);
      return;
    }
    for (const s of truth) { const d = distTo(p, s); if (d < (s.water ? 0.05 : BODY - 0.05)) { note(`${s.id} ${label}`, `${d.toFixed(2)} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`); break; } }
    for (const o of furn) { const d = edge(p, o); if (d < BODY - 0.05) { note(`${o.id} ${label}`, `${d.toFixed(2)} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`); break; } }
  };
  const step = async (sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); sample(); await new Promise(setImmediate); } };
  const walk = async (goal, max = 90) => { let r = null; stage.nana.walkTo(goal).then((x) => { r = x; }); for (let s = 0; s < max && r == null; s += 0.5) await step(0.5); return r; };
  body.spawn('porch'); await new Promise((r) => body.run('body', { on: false }, r));
  // across the bridge, both ways, from the banks before its two ends
  for (const k of [0, 1, 2]) {
    label = `cross ${k}`;
    assert.equal(await walk({ x: bc.x + 1.5, z: bc.z - BR.len / 2 - 2.5 }), true, 'to the near bank');
    assert.equal(await walk({ x: bc.x - 1.5, z: bc.z + BR.len / 2 + 2.5 }), true, 'over the bridge');
  }
  assert.ok(onDeck > 60, `on the deck ${onDeck} frames`);
  // a chain through the yard's spots (outdoor, as the brain names them)
  const names = Object.keys(stage.spots).filter((n) => !stage.spots[n].indoor && /^[A-Za-z0-9_]+$/.test(n)).sort();
  for (let i = 0; i < names.length; i += 1) { label = `-> ${names[i]}`; await walk(names[i]); }
  assert.ok(frames > 3000, `${frames} frames`);
  assert.deepEqual([...bad.entries()].map(([k, v]) => `${k}: ${v}`).slice(0, 30), []);
});
