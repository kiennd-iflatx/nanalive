// Camera round 2 (the stream): inside the cabin, her size in the picture, inserts only on her hands, place changes on the bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../core.js';
import { STREAM_STYLE } from '../shots.js';
import { azOf, facingAz, angleDeg, shareOf } from '../frame.js';

// the cabin of homestead.json: inner room, far walls on the -x and -z sides (3 m), the near (+x, +z) walls sunk; the stove
const ROOM = [-15.6, -2.6, -9.4, 4.6];
const SOLIDS = [[-16, -3, -15.6, 5, 3], [-16, -3, -9, -2.6, 3], [-15.55, -2.0, -14.25, -0.6, 1.0], [-12.45, 0.55, -10.35, 1.85, 0.75]];
const solid = (x, y, z) => SOLIDS.some(([x1, z1, x2, z2, h]) => x >= x1 && x <= x2 && z >= z1 && z <= z2 && y >= 0 && y <= h);
function sight(from, to) {
  const dx = from.x - to.x, dy = from.y - to.y, dz = from.z - to.z, len = Math.hypot(dx, dy, dz);
  for (let t = 0.35; t < len - 0.2; t += 0.1) { const k = t / len; if (solid(to.x + dx * k, to.y + dy * k, to.z + dz * k)) return true; }
  return false;
}
/** Nana standing (or lying) at x, z facing heading h: her box, hands and head as the app measures them. */
function nanaAt(x, z, h, o = {}) {
  const fx = Math.cos(h), fz = -Math.sin(h), H = o.lying ? 0.8 : 1.9;
  const box = o.lying ? { min: { x: x - 0.4, y: 0.5, z: z - 1 }, max: { x: x + 0.4, y: 1.3, z: z + 1 } } : { min: { x: x - 0.45, y: 0, z: z - 0.45 }, max: { x: x + 0.45, y: H, z: z + 0.45 } };
  const hands = [{ x: x + fx * 0.3 - fz * 0.2, y: 0.8, z: z + fz * 0.3 + fx * 0.2 }, { x: x + fx * 0.3 + fz * 0.2, y: 0.8, z: z + fz * 0.3 - fx * 0.2 }];
  return { x, y: 0, z, heading: h, height: H, box, hands, head: { x, y: 1.45, z, r: 0.4 }, moving: false, talking: false, ...o };
}
function run({ seconds = 600, bpm = 56, at, seed = 5 }) {
  const d = createDirector({ seed, sight, ...STREAM_STYLE });
  const dt = 1 / 30, rows = [], samples = [];
  for (let t = 0; t <= seconds; t += dt) {
    const s = at(t);
    const out = d.tick({ people: [], room: ROOM, openAz: Math.PI / 4, day: 0, phase: 'night', beat: { pos: t * bpm / 60, bpm, playing: true }, ...s }, dt);
    if (out.entry && out.entry.transition !== 'none') rows.push({ ...out.entry });
    if (out.pose && !out.transition) samples.push({ t, type: out.shot.type, pose: out.pose, nana: s.nana, back: angleDeg(azOf(s.nana, out.pose.pos), facingAz(s.nana.heading)) });
  }
  return { d, rows, samples };
}
const MIN = STREAM_STYLE.rules.minShare;
const cookingInside = (t) => ({ place: 'cabin', indoor: true, spot: 'stove', nana: nanaAt(-13.6, -1.3, Math.PI, { act: ['life_cook', 'home_stir', 'home_look'][Math.floor(t / 10) % 3] }) });

test('cooking at the stove inside (she faces the inner wall): she fills the picture, never her back, the camera never behind a far wall', () => {
  const { rows, samples, d } = run({ at: cookingInside });
  const cuts = rows.slice(1);
  assert.ok(cuts.length >= 10, `cuts ${cuts.length}`);
  const est = rows.filter(r => r.to === 'EST').length;
  assert.ok(est / rows.length <= 0.25, `EST ${est}/${rows.length}`);
  assert.ok(rows.some(r => r.to === 'MED') && rows.some(r => r.to === 'INSERT'), JSON.stringify(d.stats().byType));
  let low = 0, n = 0, back = 0;
  for (const s of samples) {
    const min = MIN[s.type];
    if (min != null) { n++; if (shareOf(s.pose, s.nana) < min) low++; }
    if (s.back > 120) back += 1 / 30;
    const p = s.pose.pos, inRoom = p.x > ROOM[0] && p.x < ROOM[2] && p.z > ROOM[1] && p.z < ROOM[3];
    assert.ok(inRoom || p.x > ROOM[2] || p.z > ROOM[3], `camera behind a far wall at ${p.x.toFixed(1)},${p.z.toFixed(1)} (${s.type})`);
  }
  assert.ok(low / n <= 0.05, `small ${low}/${n}`);
  assert.ok(back <= 5, `back ${back.toFixed(1)} s`);
  const ins = d.stats().insert;
  assert.ok(ins.n > 0 && ins.ok / ins.n >= 0.95, `insert hands ${ins.ok}/${ins.n}`);
  assert.ok(rows.filter(r => r.to === 'INSERT').every(r => ['life_cook', 'home_stir'].includes(r.act)), 'an insert on no hand work');
});

test('asleep (no hand work): no insert at all, the establishing shot not back to back, holds in range', () => {
  const { rows } = run({ at: () => ({ place: 'cabin', indoor: true, spot: 'bedSide', nana: nanaAt(-13, 1.6, -1.42, { act: 'sleep', lying: true }) }) });
  assert.ok(!rows.some(r => r.to === 'INSERT'), 'an insert while asleep');
  for (let i = 1; i < rows.length; i++) assert.ok(!(rows[i].to === 'EST' && rows[i - 1].to === 'EST'), 'EST twice');
  for (const r of rows) if (r.from === 'EST') assert.ok(r.held <= 25.01, `EST held ${r.held}`);
});

test('in from the yard: the place change cuts on the bar; a calm change to or from EST dissolves', () => {
  const { rows } = run({ seconds: 400, at: (t) => (t < 130
    ? { place: 'yard', indoor: false, spot: 'porch', nana: nanaAt(-6, -0.2, 0, { act: 'life_sit_porch' }) }
    : t < 140 ? { place: t < 135 ? 'yard' : 'cabin', indoor: t >= 135, spot: null, nana: nanaAt(-6 - (t - 130) * 0.8, -0.2, Math.PI, { moving: true }) }
      : cookingInside(t)) });
  const cuts = rows.slice(1);
  const on = cuts.filter(r => r.bar === 'y').length;
  assert.ok(on / cuts.length >= 0.9, `on bar ${on}/${cuts.length}: ${JSON.stringify(cuts.filter(r => r.bar !== 'y').map(r => r.reason))}`);
  assert.ok(rows.some(r => r.dissolve), 'no dissolve');
  assert.ok(rows.filter(r => r.dissolve).every(r => r.from === 'EST' || r.to === 'EST' || /^phase:/.test(r.reason)), 'a dissolve on a busy change');
});
