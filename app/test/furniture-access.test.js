// Owner 20/12 (5-7 fixes before): "Nana đứng XUYÊN bàn ăn" in the tea job. The root: a spot that names a piece of furniture
// with a seat (teaNorth -> diningTable: the chair) resolved a STANDING act to the seat's front, and up from that seat the
// actor stepped forward: inside the table. This walks EVERY spot the brain can send (trees, the planner, the vocab, the old
// yard names, the house aliases) on the live's real layout (zooHome) through every kind of act there (a standing act, a
// sitting act, a standing act after sitting, a lying act at the bed) and checks her body (0.2 m round her hips) is never in a
// piece of furniture, a wall or a yard solid while she stands, and her hips never inside a solid while she sits.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { createBodyV2 } from '../src/body-v2.js';
import { zooHome } from '../src/zoo-layout.js';
import { pose, actEntry } from '../../stage/src/act-map.js';

const read = (u) => JSON.parse(fs.readFileSync(new URL(u, import.meta.url), 'utf8'));
const txt = (u) => fs.readFileSync(new URL(u, import.meta.url), 'utf8');
const RES = read('../game-copy/shared/game-data/resident.json').resident;
// (app/src/body.js OLD_YARD: the old yard's names for the new home's things; body.js imports the game's packages)
const OLD_YARD = Object.fromEntries([...txt('../src/body.js').match(/OLD_YARD = \{([^}]*)\}/)[1].matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));
const BRAIN_SPOTS = Object.keys(read('../../brain/src/scene/homestead-spots.json').spots);
/** Every spot name the brain can send. */
export function brainSpots() {
  const out = new Set(BRAIN_SPOTS);
  for (const f of fs.readdirSync(new URL('../../brain/trees/', import.meta.url)).filter((f) => f.endsWith('.json'))) {
    for (const m of txt(`../../brain/trees/${f}`).matchAll(/"spot":\s*"([A-Za-z_0-9]+)"/g)) out.add(m[1]);
  }
  for (const m of txt('../../brain/src/scene/planner.js').matchAll(/goto: '([A-Za-z_0-9]+)'/g)) out.add(m[1]);
  for (const m of txt('../../brain/src/scene/vocab.js').matchAll(/: '([a-z][A-Za-z_0-9]+)'/g)) out.add(m[1]);
  for (const [k, v] of Object.entries(OLD_YARD)) { out.add(k); out.add(v); }
  for (const k of ['rocker', 'bedSide', 'teaNorth', 'teaSouth', 'bench']) out.add(k);
  return [...out];
}

let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const edge = (p, o) => { const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = p.x - o.x; const dz = p.z - o.z; const u = dx * c - dz * si; const v = dx * si + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), Math.max(0, Math.abs(v) - o.d / 2)); };

test('every brain spot x every act kind: never standing in furniture, never sitting inside a solid (the live layout)', { timeout: 600000 }, async () => {
  const stage = await createStage(null, { library: false, home: zooHome(), rand });
  let t = 0; const warns = [];
  const body = createBodyV2({ stage, emit: () => {}, now: () => t, data: RES, clock: { hour: () => 10, night: () => false, weather: () => 'clear' }, brainNames: BRAIN_SPOTS, rand, warn: (m) => warns.push(m) });
  // (the actor's ways in are promise chains: the microtasks run between frames, as in the page)
  const step = async (sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); await new Promise(setImmediate); } };
  const cmd = (op, args) => new Promise((res) => body.run(op, args, (ok, why) => res({ ok, why })));
  const until = async (p, max = 60) => { let r = null; p.then((x) => { r = x; }); for (let s = 0; s < max && !r; s += 0.5) await step(0.5); return r; };
  // the furniture boxes as the stage builds them (not the seats she sits on), the house walls, the yard's solids (no water: the jetty)
  const solid = stage.home.obstacles.filter((o) => !o.sit && !o.toggle);
  const seats = stage.home.obstacles.filter((o) => o.sit && !o.toggle); // (standing: never inside a chair either)
  const yardSolid = (stage.data.solids || []).filter((o) => o.kind === 'yard' && !o.toggle);
  const bad = [];
  const check = (n, what) => {
    const nana = stage.nana; const k = pose(nana.motion);
    if (nana.walk || body.state.ride || /^(sit_down|stand_up|sit_floor_down|stand_up_floor|ual_sit_enter|ual_sit_exit|sit_up_bed|bed_out|lie_down)/.test(nana.motion || '')) return; // (the seat moves: feet under the table)
    const h = nana.hipPoint();
    if (k === 'stand' || k === 'low') { // (her back to the bed's edge or a seat, not in it: about to sit down onto it)
      const f = body.access?.seatFront?.(); const atFront = f && Math.hypot(f.x - h.x, f.z - h.z) < 0.12; // (at a seat's front, about to sit: its own seat is where she goes)
      for (const o of [...solid, ...(atFront ? [] : seats), ...yardSolid]) { const e = edge(h, o); if (e < 0.2 && !(e > 0.03 && body.access?.behind?.(h.x, h.z, o, nana.heading))) { bad.push(`${n} ${what}: stands ${e.toFixed(2)} m in ${o.id} (${h.x.toFixed(2)}, ${h.z.toFixed(2)})`); break; } }
    } else if (k === 'sit' || k === 'floor') {
      for (const o of solid) if (edge(h, o) <= 0 && !/^bed$/.test(o.id)) { bad.push(`${n} ${what}: sits inside ${o.id}`); break; }
    }
  };
  const spots = brainSpots().filter((n) => stage.spots[n]);
  assert.ok(spots.length >= 60, `${spots.length} spots`);
  body.spawn('porch'); await cmd('body', { on: false });
  let n = 0;
  for (const name of spots) {
    const r = await until(cmd('goto', { spot: name }));
    if (!r || !r.ok) continue; // (reached or not: goto-every-spot is body-v2.test.js's)
    await step(0.5); check(name, 'goto');
    cmd('act', { name: 'home_look', sec: 4 }); await step(2.5); check(name, 'stand act'); n += 1;
    // a sitting act there (a seat in reach, else the standing one instead), then a standing act from the seat
    cmd('act', { name: 'sit_chair', sec: 30 }); await step(9); check(name, 'sit act'); n += 1;
    cmd('act', { name: 'home_look', sec: 6 }); for (let i = 0; i < 12; i += 1) { await step(0.5); check(name, 'stand after sit'); } n += 1;
    cmd('act', { name: 'home_tea', sec: 30 }); await step(9); check(name, 'tea'); n += 1;
    cmd('act', { name: 'life_read', sec: 6 }); for (let i = 0; i < 12; i += 1) { await step(0.5); check(name, 'read after tea'); } n += 1;
  }
  assert.ok(n >= 250, `${n} cases`);
  assert.ok(actEntry('home_tea'));
  assert.deepEqual([...new Set(bad)].slice(0, 40), []);
  assert.deepEqual(warns, [], 'the data and the access rules put her right: the runtime guard never had to snap');
});
