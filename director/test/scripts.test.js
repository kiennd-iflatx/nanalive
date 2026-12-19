// The stream camera's scripts (director/scripts.js + core.js script mode): pure rules, run with `node --test director/test/`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../core.js';
import { STREAM_STYLE } from '../shots.js';
import { kindOf, bpmOf, HAND_ACTS } from '../scripts.js';
import { azOf, facingAz, angleDeg } from '../frame.js';

const HARD = /^(exit-frame|hands-out|hidden|back|place:|event:|start|phase:|day)/;
/** Run the director over a made-up day: `script(t)` → her state at time t (s); music at `bpm`. */
function run({ seconds = 600, bpm = 56, script, sight = null, seed = 7, events = [] }) {
  const d = createDirector({ seed, sight, ...STREAM_STYLE });
  const dt = 1 / 30, rows = [], samples = [];
  let evI = 0;
  for (let t = 0; t <= seconds; t += dt) {
    const nana = { x: 0, y: 0, z: 0, heading: 0, height: 1.9, act: null, moving: false, talking: false, ...script(t) };
    while (evI < events.length && events[evI].t <= t) d.event(events[evI++].e);
    const out = d.tick({ nana, people: [], place: 'yard', indoor: false, room: null, spot: nana.spot || 'stove', day: 0, phase: 'morning', beat: { pos: t * bpm / 60, bpm, playing: true } }, dt);
    if (out.entry && out.entry.transition !== 'none') rows.push({ ...out.entry, beatPos: t * bpm / 60 });
    if (out.pose) samples.push({ t, back: angleDeg(azOf(nana, out.pose.pos), facingAz(nana.heading)), type: out.shot.type, act: nana.act });
  }
  return { d, rows, samples };
}
const cooking = (t) => ({ act: HAND_ACTS[Math.floor(t / 10) % 3] === 'life_cook' ? 'life_cook' : ['life_cook', 'home_stir', 'home_look'][Math.floor(t / 10) % 3], spot: 'stove' });

test('kindOf: act first, then spot; a kind read at the table stays', () => {
  assert.equal(kindOf('life_cook', 'porch', null), 'cook');
  assert.equal(kindOf('home_look', 'stove', null), 'cook');
  assert.equal(kindOf('home_look', 'teaNorth', 'read'), 'read');
  assert.equal(kindOf('home_look', 'teaNorth', 'water'), 'tea');
  assert.equal(kindOf(null, 'nowhere', 'hens'), 'hens');
});

test('bpmOf: by file name, 60 when unknown', () => {
  assert.equal(bpmOf('rain-paper-window-1-835de7e3.mp3'), 56);
  assert.equal(bpmOf('rain-paper-window-5.mp3'), 60);
  assert.equal(bpmOf('drifting-moonlight-sleep-1-22b22cb6.mp3'), 70);
  assert.equal(bpmOf('x.mp3'), 60);
});

test('cooking 10 min: cuts on the bar, holds in range, the hands every ~60 s, never her back', () => {
  const { rows, samples } = run({ script: cooking });
  const cuts = rows.slice(1);
  assert.ok(cuts.length >= 10, `cuts ${cuts.length}`);
  const onBar = cuts.filter(r => r.bar === 'y').length;
  assert.ok(onBar / cuts.length >= 0.9, `on bar ${onBar}/${cuts.length}`);
  for (const r of cuts) {
    const f = (r.beatPos % 4 + 4) % 4;
    if (r.bar === 'y') assert.ok(f <= 0.25 || f >= 3.95, `bar at ${f}`);
    if (!HARD.test(r.reason) && r.held != null) assert.ok(r.held >= r.range[0] - 0.01 && r.held <= r.range[1] + 0.01, `held ${r.held} out of ${r.range} (${r.from}, ${r.reason})`);
  }
  const ins = rows.filter(r => r.to === 'INSERT').map(r => r.t);
  assert.ok(ins.length >= 8, `inserts ${ins.length}`);
  let last = 0; for (const t of ins) { assert.ok(t - last <= 65, `insert gap ${t - last}`); last = t; }
  assert.ok(samples.every(s => s.back <= 120 || !s.act), 'a hand-work shot from behind');
  assert.ok(!rows.some(r => r.to === 'CLOSE' || r.to === 'OTS'), 'no head close-up, no over-the-shoulder');
});

test('she turns her back to the lens: a cut within 5 s', () => {
  // at 100 s she turns round (heading + 180°) and keeps working
  const { samples } = run({ seconds: 300, script: (t) => ({ ...cooking(t), heading: t > 100 ? Math.PI : 0 }) });
  let run_ = 0, worst = 0;
  for (let i = 1; i < samples.length; i++) {
    const s = samples[i];
    run_ = s.back > 120 && s.act ? run_ + (s.t - samples[i - 1].t) : 0;
    worst = Math.max(worst, run_);
  }
  assert.ok(worst <= 5, `back held ${worst.toFixed(1)} s`);
});

test('a hidden shot is left within 2 s, even in the middle of her line', () => {
  let wall = false; // from 120 s on, a wall stands on the +x side of her: cameras there are hidden
  const sight = (from) => wall && from.x > 0.5;
  const { d, rows } = run({ seconds: 300, sight, script: (t) => { wall = t > 120; return { ...cooking(t), talking: t > 115 && t < 140 }; } });
  const hid = rows.filter(r => r.hid != null).map(r => r.hid);
  assert.ok(Math.max(...hid) <= 2, `hidden held ${Math.max(...hid)} s`);
  assert.ok(d.stats().cuts > 3);
});

test('a new job opens on the establishing shot; a sip of tea mid-read does not', () => {
  const { rows } = run({ seconds: 400, script: (t) => (t < 150 ? cooking(t) : { act: t > 300 && t < 308 ? 'home_tea' : 'life_read', spot: 'teaNorth' }) });
  const job = rows.filter(r => /^job:/.test(r.reason));
  assert.equal(job.length, 1, JSON.stringify(job.map(r => r.reason)));
  assert.equal(job[0].reason, 'job:read');
  assert.equal(job[0].to, 'EST');
});

test('no music: cuts fall on a steady virtual bar; a chat line waits for the end of her line', () => {
  const d = createDirector({ seed: 3, ...STREAM_STYLE });
  let cutWhileTalking = 0;
  for (let t = 0; t < 200; t += 1 / 30) {
    const talking = t > 60 && t < 72;
    if (Math.abs(t - 61) < 0.02) d.event({ kind: 'chat', priority: 2 });
    const out = d.tick({ nana: { x: 0, y: 0, z: 0, heading: 0, height: 1.9, act: 'life_read', moving: false, talking }, people: [], place: 'yard', spot: 'teaNorth', day: 0, phase: 'morning', beat: null }, 1 / 30);
    if (out.cut && talking && t > 1) cutWhileTalking++;
  }
  assert.equal(cutWhileTalking, 0);
});
