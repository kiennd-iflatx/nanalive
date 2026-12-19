// Round 6 of the new stage's camera: asleep, never from her feet's end and never the same angle twice in a row; a world
// state that starts (the chimney smokes, the washing on the line, a snowman) gets a wide beat that holds it.
// Each rule is also turned off once: the same scene must then show the fault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../core.js';
import { STREAM_STYLE_V2 } from '../shots.js';
import { project } from '../frame.js';

const sight = () => false;
/** Asleep on her back: head at (0, 0.5, 0), her body along +x (her feet at x 1.3), the box round her. */
function asleep() {
  return { id: 'nana', x: 0.6, y: 0, z: 0, heading: 0, height: 0.6, lying: true, act: 'sleep', moving: false, talking: false,
    box: { min: { x: -0.3, y: 0.3, z: -0.35 }, max: { x: 1.4, y: 0.75, z: 0.35 } }, head: { x: 0, y: 0.55, z: 0, r: 0.35 },
    hands: [{ x: 0.5, y: 0.6, z: -0.25 }, { x: 0.5, y: 0.6, z: 0.25 }] };
}
const state = (nana) => ({ people: [], room: null, openAz: null, day: 0, phase: 'night', place: 'yard', indoor: false, spot: 'bed', beat: null, nana });
// round her head, 0 = her feet's end
const feetDeg = (p) => { const a = Math.atan2(p.z, p.x) * 180 / Math.PI; return Math.abs(((a + 540) % 360) - 180); };

function sleepShots(rules = {}, seeds = 8) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const d = createDirector({ seed, sight, ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
    const st = state(asleep());
    d.tick(st, 1 / 30);
    for (const type of ['MED', 'WIDE', 'MED', 'WIDE', 'MED']) {
      d.force(type);
      for (let i = 0; i < 3; i++) { const o = d.tick(st, 1 / 30); if (o.cut) { out.push({ seed, type: o.shot.type, pos: o.pose.pos }); break; } }
    }
  }
  return out;
}

test('asleep: no shot from her feet\'s end (her boots before her face); with the rule off there are', () => {
  const on = sleepShots().filter(s => s.type === 'MED');
  assert.ok(on.length >= 8, `MED shots ${on.length}`);
  assert.deepEqual(on.filter(s => feetDeg(s.pos) < 70).map(s => `${s.seed}:${feetDeg(s.pos).toFixed(0)}`), []);
  const off = sleepShots({ lieFeetDeg: 0, lieYaw: null }).filter(s => s.type === 'MED');
  assert.ok(off.some(s => feetDeg(s.pos) < 50), 'rule off: the old yaws round her facing (her feet) give feet-end shots');
});

test('asleep: the medium shot after the wide one stands elsewhere (≥ 1 m from the one before); with the rule off it repeats', () => {
  const run = (rules) => {
    const s = sleepShots(rules), same = [];
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) if (s[i].seed === s[j].seed && s[i].type === 'MED' && s[j].type === 'MED' && !s.slice(i + 1, j).some(x => x.type === 'MED')) {
      if (Math.hypot(s[i].pos.x - s[j].pos.x, s[i].pos.y - s[j].pos.y, s[i].pos.z - s[j].pos.z) < 1.0) same.push(s[i].seed);
    }
    return same;
  };
  assert.deepEqual(run({}), []);
  assert.ok(run({ repeatM: 0 }).length > 0, 'rule off: the best angle comes again');
});

test('a world state starts: the next cut is a wide picture holding its point (the snowman at 6 m), in sight', () => {
  const n = { id: 'nana', x: 0, y: 0, z: 0, heading: 0, height: 1.52, act: 'home_water', moving: false, talking: false,
    box: { min: { x: -0.4, y: 0, z: -0.4 }, max: { x: 0.4, y: 1.52, z: 0.4 } }, head: { x: 0, y: 1.09, z: 0, r: 0.37 },
    hands: [{ x: 0.28, y: 0.5, z: -0.18 }, { x: 0.28, y: 0.5, z: 0.18 }] };
  const point = { x: -3, y: 0.6, z: 5 };
  let held = 0;
  for (const seed of [1, 2, 3, 4]) {
    const d = createDirector({ seed, sight, ...STREAM_STYLE_V2 });
    const st = { ...state(n), phase: 'day' };
    d.tick(st, 1 / 30);
    assert.equal(d.event({ kind: 'world', priority: 2, point }), true);
    let cut = null;
    for (let i = 0; i < 30 * 40 && !cut; i++) { const o = d.tick(st, 1 / 30); if (o.cut && o.entry && o.entry.reason === 'event:world') cut = o; }
    if (cut) { const q = project(cut.pose, point); assert.ok(/^(EST|WIDE)$/.test(cut.shot.type) && !q.behind && Math.abs(q.x) <= 0.8 && Math.abs(q.y) <= 0.8, `seed ${seed}: ${cut.shot.type} ${JSON.stringify(q)}`); }
    if (cut) held++;
  }
  assert.equal(held, 4, `world beats: ${held}/4`);
});
