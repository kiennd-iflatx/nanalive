// Bug (owner 21/12 "đứng xuyên cây"): Nana stood INSIDE the pumpkins when she worked in the garden (and in the maize, the vegetable rows…):
// the Zoo yard's spots for the beds and fields (game-data homestead.spots) sit at the CENTRE of the bed or field. Her body (0.25 m round
// her) must be clear of every plant, at every growth stage of the crops (the game's crops.js: a picked plant grows back from nothing to full
// size), and of every solid thing of the yard and the house; the way to the spot exists. The plant model below mirrors
// game-copy/client/src/game/homestead/crops.js (same random numbers, same grid) with each plant's footprint (its widest reach round its root).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../../stage/src/index.js';
import { zooHome } from '../src/zoo-layout.js';
const BODY = 0.25;
import { plants, REACH, STAGES, DENSITIES } from './yard-plants.js';

const edgeOf = (x, z, o) => { const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = x - o.x; const dz = z - o.z; const u = dx * c - dz * si; const v = dx * si + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), Math.max(0, Math.abs(v) - o.d / 2)); };

// a spot that stands ON a thing on purpose (she sits on it, rides it, goes through it): name -> why. Nothing else may be in a solid.
const ON_PURPOSE = {};

test('Nana\'s spots: her body is clear of every plant (all crops, all growth stages, all densities) and of every solid', async () => {
  const home = zooHome();
  const stage = await createStage(null, { home, library: false });
  const bad = [];
  const P = DENSITIES.map((d) => ({ density: d, list: plants(d) }));
  for (const [name, s] of Object.entries(stage.spots)) {
    let worst = null;
    for (const { density, list } of P) for (const k of STAGES) for (const pl of list) {
      const d = Math.hypot(pl.x - s.x, pl.z - s.z) - REACH[pl.crop] * k - BODY;
      if (d < 0 && (!worst || d < worst.d)) worst = { d, msg: `${name}: in the ${pl.crop} of ${pl.id} (growth ${k}, density ${density}): ${d.toFixed(2)} m` };
    }
    if (worst) bad.push(worst.msg);
  }
  for (const [name, s] of Object.entries(stage.spots)) {
    if (ON_PURPOSE[name] || s.seat || s.lie || s.item) continue; // (a seat, a bed or a thing's own spot: the furniture tests (furniture-access) look at those)
    const o = (stage.home.obstacles || []).filter((x) => !x.toggle && !x.sit).find((x) => edgeOf(s.x, s.z, x) < BODY);
    if (o) bad.push(`${name}: inside the solid ${o.id} (${edgeOf(s.x, s.z, o).toFixed(2)} m)`);
  }
  assert.deepEqual(bad.slice(0, 40), []);
});

test('every spot of the garden and the fields: she can walk there from the porch, and the plants are within her hands\' reach', async () => {
  const stage = await createStage(null, { home: zooHome(), library: false });
  const P = plants(1);
  const work = { bedCarrot: 'bed_carrot', bedCabbage: 'bed_cabbage', bedPumpkin: 'bed_pumpkin', bedBeet: 'bed_beet', vegRows: 'veg_row_b', maize: 'field_maize', sunflowers: 'field_sun' };
  const from = stage.spots.porch;
  for (const [name, piece] of Object.entries(work)) {
    const s = stage.spots[name]; assert.ok(s, `no spot ${name}`);
    assert.ok(!stage.nav.blocked(s.x, s.z), `${name} is in the walk grid's blocked cells`);
    const path = stage.nav.path(from.x, from.z, s.x, s.z); assert.ok(path && path.length, `no way to ${name}`);
    const mine = P.filter((p) => p.id === piece);
    const near = mine.map((p) => Math.hypot(p.x - s.x, p.z - s.z)).sort((a, b) => a - b);
    assert.ok(near[0] <= 1.5, `${name}: the nearest plant is ${near[0].toFixed(2)} m away (hands reach ~1.5)`);
    // she faces the plants
    const c = mine.reduce((a, p) => ({ x: a.x + p.x / mine.length, z: a.z + p.z / mine.length }), { x: 0, z: 0 });
    const want = Math.atan2(c.x - s.x, c.z - s.z); let df = Math.abs(((s.facing - want) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
    assert.ok(df < 0.6, `${name}: faces ${s.facing} but the plants are toward ${want.toFixed(2)}`);
  }
});
