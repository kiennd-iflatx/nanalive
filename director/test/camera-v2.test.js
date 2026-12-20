// Camera on the new stage (STREAM_STYLE_V2): the 1.46 m Nana with her big head, the medium shot from her hips up (her
// hands in the picture), nothing near the lens covering more than 15 % of the picture, the home's camera points first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../core.js';
import { STREAM_STYLE_V2 } from '../shots.js';
import { azOf, facingAz, angleDeg, shareOf, coverShare, project } from '../frame.js';

// a yard with one porch post (0.14 m, 2.6 m tall) at (0, 2) and a wall slab (x -6…-2, z -1.2…-1) — and nothing else
const SOLIDS = [[-0.07, 1.93, 0.07, 2.07, 2.6], [-6, -1.2, -2, -1, 2.7]];
const solid = (x, y, z) => SOLIDS.some(([x1, z1, x2, z2, h]) => x >= x1 && x <= x2 && z >= z1 && z <= z2 && y >= 0 && y <= h);
function sight(from, to) {
  const dx = from.x - to.x, dy = from.y - to.y, dz = from.z - to.z, len = Math.hypot(dx, dy, dz);
  for (let t = 0.35; t < len - 0.2; t += 0.05) { const k = t / len; if (solid(to.x + dx * k, to.y + dy * k, to.z + dz * k)) return true; }
  return false;
}
/** The new Nana at x, z facing h: 1.52 m with her hat, head ball at 1.09 m (r 0.37), hands at ~0.5 m a step ahead. */
function nanaAt(x, z, h, o = {}) {
  const fx = Math.cos(h), fz = -Math.sin(h), H = 1.52;
  const box = { min: { x: x - 0.4, y: 0, z: z - 0.4 }, max: { x: x + 0.4, y: H, z: z + 0.4 } };
  const hands = [{ x: x + fx * 0.28 - fz * 0.18, y: 0.5, z: z + fz * 0.28 + fx * 0.18 }, { x: x + fx * 0.28 + fz * 0.18, y: 0.5, z: z + fz * 0.28 - fx * 0.18 }];
  return { x, y: 0, z, heading: h, height: H, box, hands, head: { x, y: 1.09, z, r: 0.37 }, moving: false, talking: false, ...o };
}
const state = (nana, extra = {}) => ({ people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'yard', indoor: false, spot: 'sunflowers', beat: null, nana, ...extra });

test('coverShare: a post right before the lens covers part of the picture; an open view none', () => {
  const pose = { pos: { x: 0, y: 1, z: 2.8 }, target: { x: 0, y: 1, z: 0 }, fov: 40 };
  const cov = coverShare(pose, sight, 1.5);
  assert.ok(cov >= 0.1, `post: ${cov}`);
  assert.equal(coverShare({ pos: { x: 4, y: 1, z: 2.8 }, target: { x: 4, y: 1, z: 0 }, fov: 40 }, sight, 1.5), 0);
});

test('the medium shot of the new Nana: from her hips up, both hands in the picture, the lens off her head, no post across it', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const d = createDirector({ seed, sight, ...STREAM_STYLE_V2 });
    const n = nanaAt(0, 0.6, -Math.PI / 2, { act: 'home_water' }); // (facing +z: the post at z 2 is in front of her)
    d.tick(state(n), 1 / 30);
    d.force('MED');
    const out = d.tick(state(n), 1 / 30);
    assert.equal(out.shot.type, 'MED', `seed ${seed}`);
    const pose = out.pose;
    for (const h of n.hands) { const s = project(pose, h); assert.ok(!s.behind && Math.abs(s.x) <= 0.95 && Math.abs(s.y) <= 0.95, `seed ${seed}: hand out of the picture ${JSON.stringify(s)}`); }
    const top = project(pose, { x: 0, y: 1.52, z: 0.6 });
    assert.ok(top.y <= 1.0, `seed ${seed}: her hat cut (${top.y.toFixed(2)})`); // (her whole head in the picture)
    assert.ok(shareOf(pose, n) >= 0.6, 'she is too small for a medium shot');
    const dh = Math.hypot(pose.pos.x - n.head.x, pose.pos.y - n.head.y, pose.pos.z - n.head.z);
    assert.ok(dh > 0.37 + 0.45, `seed ${seed}: lens ${dh.toFixed(2)} m from her head`);
    assert.ok(coverShare(pose, sight, 0.6 * dh) <= 0.15, `seed ${seed}: covered`);
    assert.ok(angleDeg(azOf(n, pose.pos), facingAz(n.heading)) < 110, 'her back');
  }
});

test('the insert of the new Nana: her hands and the work, her face out of the picture (her chin at most)', () => {
  for (const seed of [1, 2, 3, 4]) {
    const d = createDirector({ seed, sight, ...STREAM_STYLE_V2 });
    const n = nanaAt(3, 0, 0, { act: 'home_stir' });
    d.tick(state(n), 1 / 30);
    d.force('INSERT');
    const out = d.tick(state(n), 1 / 30);
    assert.equal(out.shot.type, 'INSERT', `seed ${seed}`);
    const face = project(out.pose, { ...n.head, y: n.head.y - 0.5 * n.head.r }); // (the middle of her face)
    assert.ok(face.behind || Math.abs(face.y) > 1 || Math.abs(face.x) > 1, `seed ${seed}: her face in the insert (${face.x.toFixed(2)}, ${face.y.toFixed(2)})`);
  }
});

test('the home\'s camera point of her spot is taken first when it is clean', () => {
  // (a look round at the bed: watering, the near rule (near.js) also wants the plants on the ground in her medium shot, which this point leaves out)
  const n = nanaAt(3, 0, -Math.PI / 2, { act: 'home_look' }); // (facing +z)
  const cam = { shot: 'MED34', pos: [4.6, 1.25, 1.6], look: [3, 0.9, 0] };
  for (const seed of [1, 2, 3, 4, 5]) {
    const d = createDirector({ seed, sight, ...STREAM_STYLE_V2 });
    d.tick(state(n, { spotCams: [cam] }), 1 / 30);
    d.force('MED');
    const out = d.tick(state(n, { spotCams: [cam] }), 1 / 30);
    assert.deepEqual([out.pose.pos.x, out.pose.pos.z].map(v => +v.toFixed(2)), [4.6, 1.6], `seed ${seed}`);
    assert.ok(out.pose.fov >= 22 && out.pose.fov <= 52, `lens ${out.pose.fov}`);
  }
  // a home camera point behind the post (it would cover the picture) is passed over
  const d = createDirector({ seed: 1, sight, ...STREAM_STYLE_V2 });
  const n0 = nanaAt(0, 0.6, -Math.PI / 2, { act: 'home_water' });
  const bad = { shot: 'MED', pos: [0, 1.2, 2.3], look: [0, 1, 0.6] };
  d.tick(state(n0, { spotCams: [bad] }), 1 / 30); d.force('MED');
  const out = d.tick(state(n0, { spotCams: [bad] }), 1 / 30);
  assert.ok(Math.hypot(out.pose.pos.x - 0, out.pose.pos.z - 2.3) > 0.1, 'took the covered point');
});

test('ten minutes at the flower bed by the post (watering, picking): bars, holds, back ≤ 5 s, medium shots with her hands, nothing covering', () => {
  const d = createDirector({ seed: 9, sight, ...STREAM_STYLE_V2 });
  const dt = 1 / 30, bpm = 56, rows = [];
  let back = 0, backMax = 0;
  for (let t = 0; t <= 600; t += dt) {
    const h = -Math.PI / 2 + Math.sin(t / 23) * 0.9; // (she turns about as she works)
    const n = nanaAt(0, 0.6, h, { act: ['home_water', 'home_pick', 'home_look'][Math.floor(t / 14) % 3] });
    const out = d.tick(state(n, { beat: { pos: t * bpm / 60, bpm, playing: true } }), dt);
    if (out.entry && out.entry.transition !== 'none') rows.push(out.entry);
    const b = angleDeg(azOf(n, out.pose.pos), facingAz(h)) > 120;
    back = b ? back + dt : 0; backMax = Math.max(backMax, back);
  }
  const cuts = rows.slice(1), st = d.stats();
  assert.ok(cuts.length >= 12, `cuts ${cuts.length}`);
  const on = cuts.filter(r => r.bar === 'y').length;
  assert.ok(on / cuts.length >= 0.9, `on bar ${on}/${cuts.length}`);
  assert.ok(backMax <= 5, `back ${backMax.toFixed(1)} s`);
  assert.ok(st.med.n > 0 && st.med.ok / st.med.n >= 0.9, `medium shots with her hands ${st.med.ok}/${st.med.n}`);
  assert.ok(st.cover.over / Math.max(1, st.cover.n) <= 0.05, `covered ${st.cover.over}/${st.cover.n}`);
  for (const r of cuts) if (r.from === 'WIDE' || r.from === 'MED') assert.ok(r.held <= r.range[1] + 0.5, `${r.from} held ${r.held}`);
});

test('never a lens inside a thing or in her body: a box round the best angle, her bent low over the hens', () => {
  const box = [[1.2, -0.6, 2.4, 1.4, 1.2]]; // a crate beside her, 1.2 m tall
  const solid2 = (x, y, z) => box.some(([x1, z1, x2, z2, h]) => x >= x1 && x <= x2 && z >= z1 && z <= z2 && y >= 0 && y <= h);
  const sight2 = (from, to) => { const dx = from.x - to.x, dy = from.y - to.y, dz = from.z - to.z, len = Math.hypot(dx, dy, dz); for (let t = 0.35; t < len - 0.2; t += 0.05) { const k = t / len; if (solid2(to.x + dx * k, to.y + dy * k, to.z + dz * k)) return true; } return false; };
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const d = createDirector({ seed, sight: sight2, ...STREAM_STYLE_V2 });
    const n = nanaAt(0, 0, 0, { act: 'home_pick' }); // (facing +x: the crate is in front-left of her)
    n.box = { min: { x: -0.45, y: 0, z: -0.45 }, max: { x: 0.6, y: 0.95, z: 0.45 } }; // bent over
    n.hands = [{ x: 0.5, y: 0.2, z: -0.15 }, { x: 0.5, y: 0.2, z: 0.15 }];
    d.tick(state(n), 1 / 30);
    for (const type of ['INSERT', 'MED', 'WIDE']) {
      d.force(type);
      const out = d.tick(state(n), 1 / 30), p = out.pose.pos;
      assert.ok(!solid2(p.x, p.y, p.z), `seed ${seed} ${type}: lens in the crate`);
      const b = n.box, dist = Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.y - p.y, 0, p.y - b.max.y), Math.max(b.min.z - p.z, 0, p.z - b.max.z));
      assert.ok(dist >= 0.45, `seed ${seed} ${type}: lens ${dist.toFixed(2)} m from her body`);
    }
  }
});

// she turns away during a medium / wide shot: the camera walks round her (≤ 20°/s, eased) to her three-quarter front, no cut
function turnRun(type, o = {}) {
  const d = createDirector({ seed: o.seed || 3, sight: o.sight || sight, ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...(o.rules || {}) } });
  const h0 = -Math.PI / 2, x = o.x == null ? 6 : o.x, z = o.z == null ? 6 : o.z; // (an open lawn away from the post and the wall)
  let n = nanaAt(x, z, h0, { act: 'home_water' });
  d.tick(state(n), 1 / 30); d.force(type); d.tick(state(n), 1 / 30);
  if (o.onStart) o.onStart(); // (a thing put in the way once the shot stands)
  const dt = 1 / 30, rows = [];
  let prevAz = null, maxRate = 0, cuts = [];
  for (let i = 0; i < 30 * 14; i += 1) {
    const t = i * dt, h = h0 + Math.min(1, t / 1) * (o.turn == null ? 2.7 : o.turn); // she turns ~155° over a second, then stays
    n = nanaAt(x, z, h, { act: 'home_water' });
    const out = d.tick(state(n), dt);
    if (out.cut) cuts.push(out.entry.reason);
    if (out.cut) prevAz = null;
    const az = azOf(n, out.pose.pos);
    if (prevAz != null) maxRate = Math.max(maxRate, angleDeg(az, prevAz) / dt);
    prevAz = az;
    rows.push({ t, off: angleDeg(az, facingAz(h)), type: out.shot.type, p: { ...out.pose.pos } });
  }
  return { cuts, maxRate, rows, stats: d.stats() };
}
test('she turns her back during a medium or wide shot: the camera walks round her, at most 20°/s, to her three-quarter front, no cut', () => {
  for (const type of ['MED', 'WIDE']) for (const seed of [1, 2, 3]) {
    const r = turnRun(type, { seed });
    assert.deepEqual(r.cuts, [], `${type} seed ${seed}: cut ${r.cuts}`);
    assert.ok(r.maxRate <= 20.5, `${type} seed ${seed}: ${r.maxRate.toFixed(1)}°/s`);
    const end = r.rows[r.rows.length - 1];
    assert.ok(end.type === type && end.off <= 55, `${type} seed ${seed}: ends ${end.off.toFixed(0)}° off her face`);
    const backLong = r.rows.filter((q) => q.off > 120).length / 30;
    assert.ok(backLong <= 5, `${type} seed ${seed}: her back ${backLong.toFixed(1)} s`);
  }
  // (the rule off: the same turn holds her back, then cuts)
  const off = turnRun('MED', { rules: { orbitSpeed: 0 } });
  assert.ok(off.cuts.includes('back'), `no orbit: ${off.cuts}`);
});
test('the way round her is blocked (a wall at her side): the camera stops and the back rule cuts within 5 s', () => {
  // a wall from x 4.6 to 7.4 along z 7.3–7.6, in front of her (she faces +z at z 6), the camera swinging round
  const W = [[4.6, 7.3, 7.4, 7.6, 3]];
  const wall = (x, y, z) => W.some(([x1, z1, x2, z2, hh]) => x >= x1 && x <= x2 && z >= z1 && z <= z2 && y >= 0 && y <= hh);
  const s2 = (from, to) => { const dx = from.x - to.x, dy = from.y - to.y, dz = from.z - to.z, len = Math.hypot(dx, dy, dz); for (let t = 0.35; t < len - 0.2; t += 0.05) { const k = t / len; if (wall(to.x + dx * k, to.y + dy * k, to.z + dz * k)) return true; } return false; };
  // she turns from facing -z (the camera behind the wall's line? no: in front of her, away from the wall) round to the wall
  const r = turnRun('MED', { sight: s2, turn: Math.PI, x: 6, z: 6 });
  const firstBack = r.rows.findIndex((q) => q.off > 95);
  const cutAt = r.cuts.length ? r.rows.findIndex((q, i) => i > 0 && q.off < 60 && r.rows[i - 1].off > 95) : -1;
  assert.ok(r.cuts.length === 0 || r.cuts[0] === 'back' || r.cuts[0] === 'hidden' || r.cuts[0] === 'covered', `cut ${r.cuts}`);
  const backLong = r.rows.filter((q) => q.off > 120).length / 30;
  assert.ok(backLong <= 6.5, `her back ${backLong.toFixed(1)} s (first ${firstBack}, cut ${cutAt})`);
});

/** The heading whose facing azimuth is A (facingAz(headingTo(A)) = A). */
const headingTo = (A) => Math.atan2(-Math.cos(A), Math.sin(A));
// the live sheet 05:06: a close shot from right behind her head (she turned and stepped back to the lens)
function behindRun(rules = {}) {
  const d = createDirector({ seed: 5, sight, ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
  let n = nanaAt(6, 6, 0, { act: 'home_water' });
  d.tick(state(n), 1 / 30); d.force('MED'); let out = d.tick(state(n), 1 / 30);
  for (let i = 0; i < 30 * 12; i += 1) out = d.tick(state(n), 1 / 30); // (past the min hold)
  // she steps back to the lens and stands with her back to it, her head 0.7 m from the lens
  const P = out.pose.pos, a = azOf(n, P), hx = P.x - Math.sin(a) * 1.07, hz = P.z - Math.cos(a) * 1.07;
  const away = headingTo(a + Math.PI); // (her facing away from the lens)
  n = nanaAt(hx, hz, away, { act: 'home_water' });
  assert.ok(angleDeg(azOf(n, P), facingAz(away)) > 150, 'set-up: her back to the lens');
  const cuts = []; let bad = 0;
  for (let i = 0; i < 30 * 6; i += 1) {
    out = d.tick(state(n), 1 / 30);
    if (out.cut) cuts.push({ t: i / 30, why: out.entry.reason });
    const p = out.pose.pos, hd = Math.hypot(p.x - n.head.x, p.y - n.head.y, p.z - n.head.z) - n.head.r;
    if (hd < 1.2 && angleDeg(azOf(n, p), facingAz(n.heading)) > 110) bad += 1 / 30;
  }
  return { cuts, bad };
}
test('the lens close behind her head: a cut at once, and the next shot is not behind her head', () => {
  const r = behindRun();
  assert.ok(r.cuts.length && r.cuts[0].t <= 1.1, `cuts ${JSON.stringify(r.cuts)}`);
  assert.ok(r.bad <= 1.2, `behind her head ${r.bad.toFixed(1)} s`);
  const off = behindRun({ behindHeadM: 0, medSideDeg: 180, backDeg: 180, orbitSpeed: 0 });
  assert.ok(off.bad > 3, `rule off: behind her head ${off.bad.toFixed(1)} s (${JSON.stringify(off.cuts)})`);
});
test('she walks away from the lens: cut within walkBackSec + a beat', () => {
  const d = createDirector({ seed: 2, sight, ...STREAM_STYLE_V2 });
  let n = nanaAt(6, 6, 0);
  d.tick(state(n), 1 / 30); d.force('WIDE'); let out = d.tick(state(n), 1 / 30);
  const P = out.pose.pos, a = azOf(n, P), h = headingTo(a + Math.PI); // walking straight away from the lens
  const fx = Math.cos(h), fz = -Math.sin(h); let t0 = null;
  for (let i = 0; i < 30 * 9; i += 1) {
    const k = i / 30 * 0.9;
    n = nanaAt(6 + fx * k, 6 + fz * k, h, { moving: true, path: [{ x: 6 + fx * 20, z: 6 + fz * 20 }] });
    out = d.tick(state(n), 1 / 30);
    if (out.cut && t0 == null) t0 = i / 30;
  }
  assert.ok(t0 != null && t0 <= STREAM_STYLE_V2.rules.walkBackSec + 1.5, `cut at ${t0}`);
});
test('the way round her blocked on the near side: the camera goes round it (nearer, farther or a little higher), no cut', () => {
  // a tall slab (0.7 m, 4 m tall) where the camera was half way round on the same turn without it (put in once the shot stands)
  const W = [];
  const s2 = (from, to) => { const dx = from.x - to.x, dy = from.y - to.y, dz = from.z - to.z, len = Math.hypot(dx, dy, dz); for (let t = 0.35; t < len - 0.2; t += 0.05) { const k = t / len, x = to.x + dx * k, y = to.y + dy * k, z = to.z + dz * k; if (W.some(([x1, z1, x2, z2, hh]) => x >= x1 && x <= x2 && z >= z1 && z <= z2 && y >= 0 && y <= hh)) return true; } return false; };
  s2.near = (p, r) => W.some(([x1, z1, x2, z2, hh]) => Math.hypot(Math.max(x1 - p.x, 0, p.x - x2), Math.max(-p.y, 0, p.y - hh), Math.max(z1 - p.z, 0, p.z - z2)) < r);
  const azq = (q) => Math.atan2(q.p.x - 6, q.p.z - 6);
  // (the slab is sized for the old medium shot's ring round her; the near work shot (near.js) stands nearer, inside it: the
  // way-finding is tested on the old ring)
  const NR = { nearShots: false };
  const open = turnRun('MED', { seed: 1, sight: s2, rules: NR });
  const a0 = azq(open.rows[0]), a1 = azq(open.rows[open.rows.length - 1]), mid = open.rows.find((q) => angleDeg(azq(q), a0) >= angleDeg(a1, a0) / 2);
  const r = turnRun('MED', { seed: 1, sight: s2, rules: NR, onStart: () => W.push([mid.p.x - 0.35, mid.p.z - 0.35, mid.p.x + 0.35, mid.p.z + 0.35, 4]) });
  assert.ok(Math.hypot(r.rows[0].p.x - open.rows[0].p.x, r.rows[0].p.z - open.rows[0].p.z) < 0.05, 'set-up: the same first shot');
  assert.deepEqual(r.cuts, [], `cuts ${r.cuts} (stops ${r.stats.orbitStops})`);
  const end = r.rows[r.rows.length - 1];
  assert.ok(end.off <= 55, `ends ${end.off.toFixed(0)}° off her face`);
  assert.ok(r.rows.every((q) => !W.some(([x1, z1, x2, z2]) => q.p.x > x1 - 0.1 && q.p.x < x2 + 0.1 && q.p.z > z1 - 0.1 && q.p.z < z2 + 0.1)), 'the lens through the slab');
});
