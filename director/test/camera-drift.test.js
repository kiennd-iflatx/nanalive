// Held shots never freeze (core.js holdDrift); the night's high farm view ~40 % with 60-90 s holds; the day's whole-farm overview.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDirector } from '../core.js';
import { STREAM_STYLE_V2 } from '../shots.js';
import { nightFrames, farmHigh, farmOverview } from '../live-v2.js';

const DT = 1 / 30;
const DATA = JSON.parse(readFileSync(new URL('../../stage/data/home.json', import.meta.url)));
const HOUSE = { ...DATA.house };
const free = Object.assign(() => false, { seg: () => false, near: () => false });
const walled = Object.assign(() => false, { seg: () => false, near: () => true }); // every step ahead is next to a trunk
const day = (x, z, act = null) => ({ id: 'nana', x, y: 0, z, heading: Math.PI / 2, walkHeading: Math.PI / 2, height: 1.46, act, moving: false, talking: false,
  box: { min: { x: x - 0.35, y: 0, z: z - 0.35 }, max: { x: x + 0.35, y: 1.46, z: z + 0.35 } }, head: { x, y: 1.05, z, r: 0.37 }, hands: [{ x: x - 0.1, y: 0.62, z: z - 0.3 }, { x: x + 0.1, y: 0.62, z: z - 0.3 }] });
const dayState = (n) => ({ people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'yard', indoor: false, house: HOUSE, spot: 'well', beat: null, nana: n, highFrame: farmHigh(DATA), overviewFrame: farmOverview(DATA) });
const sleeper = (x, z) => ({ id: 'nana', x, y: 0.45, z, heading: Math.PI / 2, walkHeading: Math.PI / 2, height: 0.5, act: 'home_sleep', moving: false, talking: false, lying: true,
  box: { min: { x: x - 0.35, y: 0.3, z: z - 0.8 }, max: { x: x + 0.35, y: 0.8, z: z + 0.8 } }, head: { x, y: 0.62, z: z - 0.6, r: 0.37 }, hands: [] });

/** how far the lens moved during each held shot (first 12 s past the cut and the whole hold) */
function holds(seed, st, sight, rules, secs) {
  const d = createDirector({ seed, sight, ...STREAM_STYLE_V2, ...(rules ? { rules: { ...STREAM_STYLE_V2.rules, ...rules } } : {}) });
  const out = []; let cur = null;
  for (let i = 0; i < 30 * secs; i++) {
    const o = d.tick(st, DT);
    if (o.cut && o.shot) { if (cur) out.push(cur); cur = { type: o.shot.type, world: o.entry && o.entry.world, t0: o.t, p0: { ...o.pose.pos }, p: { ...o.pose.pos }, n: 0 }; }
    else if (cur && o.pose) { cur.p = { ...o.pose.pos }; cur.t1 = o.t; cur.n++; }
  }
  return out;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('day: a held EST / WIDE / world shot moves a little (not a still), within a few degrees; off with holdDrift:false', () => {
  const st = dayState(day(6.2, 6.6));
  const on = holds(7, st, free, null, 300).filter(h => h.t1 - h.t0 >= 15 && h.type !== 'INSERT');
  assert.ok(on.length >= 4, `${on.length} long holds`);
  const moving = on.filter(h => dist(h.p0, h.p) > 0.05);
  assert.ok(moving.length / on.length >= 0.6, `${moving.length}/${on.length} moved: ${on.map(h => h.type + (h.world || '') + ' ' + (h.t1 - h.t0).toFixed(0) + 's ' + dist(h.p0, h.p).toFixed(2)).join(', ')}`);
  for (const h of on) assert.ok(dist(h.p0, h.p) < 6, `${h.type} moved ${dist(h.p0, h.p).toFixed(2)} m`);
  const off = holds(7, st, free, { holdDrift: null }, 300).filter(h => h.t1 - h.t0 >= 15 && h.type !== 'INSERT' && !h.world);
  assert.ok(off.filter(h => dist(h.p0, h.p) < 0.5).length >= off.length - 1, // (one shot may move by the stream's own walk round her)
     'flag off: no drift on the plain shots: ' + off.map(h => h.type + ' ' + dist(h.p0, h.p).toFixed(2)).join(', '));
});

test('a blocked way stops the drift (the lens never walks into a trunk)', () => {
  const st = dayState(day(6.2, 6.6));
  const hs = holds(7, st, walled, null, 200).filter(h => h.t1 - h.t0 >= 12);
  assert.ok(hs.every(h => dist(h.p0, h.p) < 0.3), hs.map(h => dist(h.p0, h.p).toFixed(2)).join(' '));
});

test('night: the high farm view is ~40 % of the night pictures, held 60-90 s; no well / yard beds', () => {
  const fr = nightFrames(DATA, 'clear', { bed_2: { x: 5, z: 8 }, pond: { x: 9, z: 12 }, well: { x: -3, z: 8 } });
  assert.ok(!fr.some(f => f.key === 'well' || f.key === 'yardBeds'));
  assert.deepEqual(fr.find(f => f.key === 'farmHigh').hold, [60, 90]);
  let hi = 0, all = 0;
  for (const seed of [1, 2, 3, 4]) {
    const st = { people: [], room: null, openAz: null, day: 0, phase: 'night', place: 'house', indoor: true, house: HOUSE, spot: 'bed', beat: null, nana: sleeper(3, -6), nightFrames: fr, highFrame: farmHigh(DATA) };
    const hs = holds(seed, st, free, null, 3600).slice(1).filter(h => h.world && h.world !== 'bedroom');
    all += hs.length; hi += hs.filter(h => h.world === 'farmHigh').length;
  }
  assert.ok(all >= 20, `${all} night pictures`);
  assert.ok(hi / all >= 0.3 && hi / all <= 0.55, `farmHigh ${hi}/${all}`);
});

test('day: the whole-farm overview comes every 3-5 min at a natural moment (a lull / a walk), 20-30 s', () => {
  const n = day(6.2, 6.6); const st = dayState(n);
  const d = createDirector({ seed: 3, sight: free, ...STREAM_STYLE_V2 });
  const ev = [];
  const acts = ['life_sit_porch', 'home_crank', 'life_sit_porch', null, 'home_crank'];
  for (let i = 0; i < 30 * 1800; i++) { if (i % 3000 === 0) n.act = acts[(i / 3000) % acts.length]; const o = d.tick(st, DT); if (o.cut && o.entry && o.entry.world === 'farmOverview') ev.push(o.t); }
  assert.ok(ev.length >= 3, `${ev.length} overviews in 30 min`);
  for (let i = 1; i < ev.length; i++) assert.ok(ev[i] - ev[i - 1] >= 170, `gap ${ev[i] - ev[i - 1]}`);
});

// the swing / rocker beats (scripts.js `beats`): side view of the arc, soft close, low wide with the sky; 20-40 s
const swinger = (x, z, act) => ({ id: 'nana', x, y: 0.55, z, heading: 0, walkHeading: 0, height: 1.1, act, moving: false, talking: false,
  box: { min: { x: x - 0.35, y: 0.1, z: z - 0.35 }, max: { x: x + 0.35, y: 1.3, z: z + 0.35 } }, head: { x, y: 1.0, z, r: 0.37 }, hands: [{ x: x - 0.25, y: 1.1, z }, { x: x + 0.25, y: 1.1, z }] });
function swingRun(seed, act, rules, secs = 900) {
  const st = dayState(swinger(-8.6, -10.6, act)); st.house = HOUSE;
  const d = createDirector({ seed, sight: free, ...STREAM_STYLE_V2, ...(rules ? { rules: { ...STREAM_STYLE_V2.rules, ...rules } } : {}) });
  const out = []; let cur = null;
  for (let i = 0; i < 30 * secs; i++) {
    const o = d.tick(st, DT);
    if (o.cut && o.shot) { if (cur) out.push(cur); cur = { beat: o.entry.beat || null, type: o.shot.type, t0: o.t, y0: o.pose.pos.y, ymin: o.pose.pos.y, ymax: o.pose.pos.y, pos: o.pose.pos }; }
    else if (cur && o.pose) { cur.t1 = o.t; cur.ymin = Math.min(cur.ymin, o.pose.pos.y); cur.ymax = Math.max(cur.ymax, o.pose.pos.y); }
  }
  return out;
}
for (const act of ['life_swing', 'life_rock_chair']) test(`${act}: beats side / face / sky in turn, held 20-40 s, the lens breathes a few cm; off with beats:false`, () => {
  const hs = swingRun(4, act).slice(2).filter(h => h.t1);
  const beats = hs.filter(h => h.beat);
  assert.ok(beats.length >= 8, `${beats.length} beats of ${hs.length} shots`);
  assert.ok(new Set(beats.map(h => h.beat)).size === 3, 'all three beats come');
  for (let i = 1; i < hs.length; i++) assert.ok(!(hs[i].beat && hs[i].beat === hs[i - 1].beat), 'never the same beat twice in a row');
  assert.ok(beats.every(h => h.t1 - h.t0 >= 14 && h.t1 - h.t0 <= 60), beats.map(h => (h.t1 - h.t0).toFixed(0)).join(','));
  assert.ok(beats.filter(h => h.ymax - h.ymin > 0.01 && h.ymax - h.ymin < 0.3).length >= beats.length * 0.8, 'the lens breathes');
  assert.ok(swingRun(4, act, { beats: false }).every(h => !h.beat), 'flag off: no beats');
});
