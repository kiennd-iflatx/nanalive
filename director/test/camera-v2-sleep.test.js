// The night camera (asleep in bed): the night home's own pictures most of the time (the house with its lit windows, the
// high farm view, the sky, the yard), the bedroom wide sometimes, a short close rarely; never a medium shot or an insert
// (the blanket) while she sleeps; the night pictures glide and keep the house whole (cutAt); the cat's beat in the house.
// And the day's high wide of the farm (the Zoo game's angle): it opens a job, never on hand work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDirector, houseShareOf } from '../core.js';
import { STREAM_STYLE_V2 } from '../shots.js';
import { nightFrames, farmHigh } from '../live-v2.js';

const DT = 1 / 30;
const DATA = JSON.parse(readFileSync(new URL('../../stage/data/home.json', import.meta.url)));
const HOUSE = { ...DATA.house };
const sight = Object.assign(() => false, { seg: () => false, near: () => false });
/** Her asleep in the bed (lying along z, her head at the pillow). */
function asleep(x, z) {
  return { id: 'nana', x, y: 0.45, z, heading: Math.PI / 2, walkHeading: Math.PI / 2, height: 0.5, act: 'home_sleep', moving: false, talking: false, lying: true,
    box: { min: { x: x - 0.35, y: 0.3, z: z - 0.8 }, max: { x: x + 0.35, y: 0.8, z: z + 0.8 } }, head: { x, y: 0.62, z: z - 0.6, r: 0.37 }, hands: [] };
}

test('asleep: ≥ 60 % of the cuts are the night home (outside), no MED / INSERT, a close ≤ 15 s and ≥ 4 min apart; every night picture keeps the house whole and glides', () => {
  const bed = DATA.spots.bed || { x: 3, z: -6 };
  for (const seed of [1, 2, 3]) {
    const d = createDirector({ seed, sight, ...STREAM_STYLE_V2 });
    const n = asleep(bed.x, bed.z);
    const st = { people: [], room: null, openAz: null, day: 0, phase: 'night', place: 'house', indoor: true, house: HOUSE, spot: 'bed', beat: null, nana: n, nightFrames: nightFrames(DATA, 'clear'), highFrame: farmHigh(DATA) };
    const shots = []; let last = null, moved = 0;
    for (let i = 0; i < 30 * 60 * 25; i++) {
      const o = d.tick(st, DT);
      if (o.cut && o.shot) { shots.push({ t: o.t, type: o.shot.type, world: o.entry && o.entry.world, cutAt: !!o.pose.cutAt, pose: o.pose }); last = o.pose.pos; }
      else if (last && o.pose && shots.length && shots[shots.length - 1].world) { if (Math.hypot(o.pose.pos.x - last.x, o.pose.pos.z - last.z) > 0.5) moved++; }
    }
    const cuts = shots.slice(1);
    const ext = s => s.world && s.world !== 'bedroom';
    const outside = cuts.filter(ext).length / cuts.length;
    assert.ok(cuts.length >= 15, `seed ${seed}: ${cuts.length} cuts in 25 min`);
    assert.ok(outside >= 0.6, `seed ${seed}: outside ${Math.round(outside * 100)} %`);
    assert.ok(cuts.every(s => s.type !== 'MED' && s.type !== 'INSERT'), `seed ${seed}: ${cuts.map(s => s.type).join(' ')}`);
    assert.ok(cuts.filter(ext).every(s => s.cutAt), 'the night pictures keep the house whole');
    assert.ok(cuts.some(s => s.world === 'bedroom'), `seed ${seed}: a bedroom wide among them`);
    const closes = shots.map((s, i) => ({ ...s, len: (shots[i + 1] ? shots[i + 1].t : Infinity) - s.t })).filter(s => s.type === 'CLOSE');
    for (const c of closes) assert.ok(c.len <= 16, `close held ${c.len.toFixed(1)} s`);
    for (let i = 1; i < closes.length; i++) assert.ok(closes[i].t - closes[i - 1].t >= 240, 'closes minutes apart');
    assert.ok(moved > 0, 'the night pictures glide');
    assert.ok(cuts.some(s => s.world === 'farmHigh'), `seed ${seed}: the high farm view among them`);
    for (const s of shots.filter(s => s.world === 'farmHigh')) assert.ok(houseShareOf(s.pose, HOUSE, 16 / 9) <= 0.2, 'the night high view: the house small');
  }
});

test('the cat\'s beat in the house (a frame at the cat on her bed): the lens in the house, not refused', () => {
  const bed = DATA.spots.bed || { x: 3, z: -6 };
  const d = createDirector({ seed: 4, sight, ...STREAM_STYLE_V2 });
  const n = asleep(bed.x, bed.z);
  const st = { people: [], room: null, openAz: null, day: 0, phase: 'night', place: 'house', indoor: true, house: HOUSE, spot: 'bed', beat: null, nana: n, nightFrames: nightFrames(DATA, 'clear') };
  d.tick(st, DT);
  for (let i = 0; i < 30 * 3; i++) d.tick(st, DT);
  const at = { x: bed.x, y: 0.8, z: bed.z + 0.6 };
  d.event({ kind: 'world', priority: 2, point: at, frame: { key: 'cat', at, look: at, pts: [at, { x: at.x, y: 1.1, z: at.z }], dist: [2.2, 4], heights: [0.9, 1.5], fov: 42, free: true, hold: [7, 9] } });
  let got = null;
  for (let i = 0; i < 30 * 70 && !got; i++) { const o = d.tick(st, DT); if (o.cut && o.entry && o.entry.reason === 'event:world') got = o; }
  assert.ok(got, 'cut to the cat');
  assert.equal(got.entry.world, 'cat');
  const p = got.pose.pos;
  assert.ok(p.x > HOUSE.x0 && p.x < HOUSE.x1 && p.z > HOUSE.z0 && p.z < HOUSE.z1, 'the lens in the house');
  assert.ok(!got.pose.cutAt, 'the walls cut for it as for her');
});

test('day: a job opens on the high wide round her (lens ≥ 6 m up, the house ≤ 20 % of the picture); never while she works with her hands', () => {
  const hi = farmHigh(DATA);
  const run = (act) => {
    const d = createDirector({ seed: 5, sight, ...STREAM_STYLE_V2 });
    const n = { id: 'nana', x: 6.2, y: 0, z: 6.6, heading: Math.PI / 2, walkHeading: Math.PI / 2, height: 1.46, act: null, moving: false, talking: false,
      box: { min: { x: 5.85, y: 0, z: 6.25 }, max: { x: 6.55, y: 1.46, z: 6.95 } }, head: { x: 6.2, y: 1.05, z: 6.6, r: 0.37 }, hands: [{ x: 6.1, y: 0.62, z: 6.3 }, { x: 6.3, y: 0.62, z: 6.3 }] };
    const st = { people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'yard', indoor: false, house: HOUSE, spot: 'well', beat: null, nana: n, highFrame: hi };
    for (let i = 0; i < 30 * 30; i++) d.tick(st, DT);
    n.act = act; // a new job: 20 s to settle, then its opening
    for (let i = 0; i < 30 * 90; i++) { const o = d.tick(st, DT); if (o.cut && o.entry && /^job:/.test(o.entry.reason)) return o; }
    return null;
  };
  const o = run('life_sit_porch');
  assert.ok(o && o.entry.world === 'high' && o.pose.pos.y >= 6, `opened on ${o && o.shot.type} ${o && o.entry.world}`);
  assert.ok(houseShareOf(o.pose, HOUSE, 16 / 9) <= 0.2, 'the house small');
  const h = run('home_crank');
  assert.ok(!h || h.entry.world !== 'farmHigh', 'hand work: not the high view');
});
