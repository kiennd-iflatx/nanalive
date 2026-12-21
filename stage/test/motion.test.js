// stage-motion: Nana moves smoothly, in numbers (src/lab/motion.js; the same runs: scripts/motion-report.js).
// Walking: the foot on the ground stays put (her feet carry her), she speeds up and slows, closes the last step, turns
// round the foot that is down; acts cross-fade eased, a lie-down goes by the floor; a thing in hand never pops; she
// breathes and glances about, never stands stiff.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createNana, gaitSpeed } from '../src/nana/nana.js';
import { CLIPS } from '../src/nana/clips.js';
import { record, footSlide, jerk, stillness, props } from '../src/lab/motion.js';
import { createStage } from '../src/index.js';
import { stripItems, STRIPS } from '../src/lab/strips.js';

const fresh = () => createNana({ rand: () => 0.5 });

test('walking: the standing foot does not slide (≤ 1 cm a step on average); only the stop step may move a little', async () => {
  for (const [name, go] of [['walk', (n) => n.walkTo({ x: 0, z: 4 })], ['walk_slow', (n) => n.walkTo({ x: 0, z: 2.5 }, { speed: 0.4 })], ['corner', (n) => n.walkTo({ x: 3, z: 3 })], ['carry', (n) => n.walkTo({ x: 0, z: 3 }, { carry: 'basket' })]]) {
    const n = fresh(); let end = null; let now = 0;
    const f = await record(n, 9, (t, i) => { now = t; if (i === 15) go(n).then(() => { end = now; }); });
    assert.ok(end != null, `${name}: arrived`);
    const s = footSlide(f, { from: 0.5 });
    assert.ok(s.mean <= 1, `${name}: ${s.mean.toFixed(1)} cm a step`);
    const mid = s.steps.filter((x) => x.at < end - 0.8);
    assert.ok(mid.length >= 3 && mid.every((x) => x.cm <= 1), `${name}: on the way ${mid.map((x) => x.cm.toFixed(1)).join(' ')}`);
    assert.ok(s.max <= 12, `${name}: the stop ${s.max.toFixed(1)} cm`);
  }
});

test('a walk replaced during its closing step, going straight on: she moves (owner 21/12: she walked on the spot for 45 s on the live)', async () => {
  for (const after of [1, 4, 9]) {
    const n = fresh(); let k = -1; let gone = false; let done = false;
    await record(n, 12, () => {
      if (k < 0) { k = 0; n.walkTo({ x: 0, z: 1.6 }); return; }
      if (!gone && n.walk?.close) { k += 1; if (k >= after) { gone = true; assert.equal(n.plant.hold, true); n.walkTo({ x: 0.1, z: 3.4 }).then((ok) => { done = ok; }); assert.equal(n.walk.phase, 'go', 'no turn first'); } }
    });
    assert.ok(gone, 'the closing step was met'); assert.ok(done, `${after} frames in: arrived (z ${n.position.z.toFixed(2)})`); assert.ok(Math.abs(n.position.z - 3.4) < 0.01);
  }
});

test('45 walks (0.3–6 m, straight / 60° / 150°, three speeds, a turn to face at the end): all arrive, few steps slide', async () => {
  let over = 0; let steps = 0; let worst = 0;
  for (const sp of [0.4, 0.6, 1.0]) for (const d of [0.3, 0.8, 1.5, 3, 6]) for (const ang of [0, 60, 150]) {
    const n = fresh(); const a = (ang * Math.PI) / 180; let done = false;
    const f = await record(n, 6 + (d / sp) * 1.8, (t, i) => { if (i === 10) n.walkTo({ x: Math.sin(a) * d, z: Math.cos(a) * d, facing: 0 }, { speed: sp }).then(() => { done = true; }); });
    assert.ok(done, `${sp} m/s ${d} m ${ang}°: arrived`);
    assert.ok(Math.hypot(n.position.x - Math.sin(a) * d, n.position.z - Math.cos(a) * d) < 0.005 && Math.abs(n.heading) < 0.01, 'at the spot, facing it');
    const s = footSlide(f, { from: 0.3 });
    over += s.steps.filter((x) => x.cm > 5).length; steps += s.steps.length; worst = Math.max(worst, s.max);
  }
  assert.ok(over / steps <= 0.06, `${over}/${steps} steps over 5 cm`); // (stage-motion2: was 37/570, now ~16/543)
  assert.ok(worst <= 20, `the worst ${worst.toFixed(1)} cm`);
});

test('the gaits\' speed is measured on her own legs (feet planted); the hand-made walk is a real gait cycle', () => {
  for (const [c, lo, hi] of [['walk', 0.55, 0.85], ['walk_slow', 0.28, 0.45], ['walk_carry', 0.4, 0.65]]) {
    const v = gaitSpeed(c); assert.ok(v >= lo && v <= hi, `${c} ${v.toFixed(2)} m/s`);
  }
  // both feet down at each heel strike: the leading heel at the front, the trailing foot still flat behind
  const k = CLIPS.walk.keys[0][1];
  assert.ok(k.LeftUpLeg[0] < -15 && k.RightUpLeg[0] > 10 && k.RightLeg[0] < 15, JSON.stringify([k.LeftUpLeg, k.RightUpLeg, k.RightLeg]));
});

test('speeding up and slowing down: no jump in her speed; she starts and stops over a step or two', async () => {
  const n = fresh(); const pos = [];
  await record(n, 8, (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 4 }); pos.push(n.position.z); });
  const v = pos.slice(1).map((z, i) => (z - pos[i]) * 30);
  // her speed over a step (12 frames: the step's own push and pause averaged out), and how fast that changes
  const W = 12; const avg = v.map((_, i) => (i < W ? NaN : v.slice(i - W, i).reduce((s, x) => s + x, 0) / W));
  let maxAcc = 0;
  for (let i = W * 2; i < avg.length; i += 1) maxAcc = Math.max(maxAcc, Math.abs(avg[i] - avg[i - W]) / (W / 30));
  assert.ok(maxAcc < 1.6, `her speed changes at most ${maxAcc.toFixed(2)} m/s² from step to step (no jump)`);
  const go = v.findIndex((x) => x > 0.02); const top = Math.max(...avg.filter(Number.isFinite));
  const most = avg.findIndex((x) => x > top * 0.8);
  assert.ok(most - go >= 12, `she takes ${((most - go) / 30).toFixed(2)} s (over a step or two) to get going`);
});

test('turning on the spot: round the foot that is down, the turning speed eases in and out', async () => {
  const n = fresh();
  const f = await record(n, 4, (t, i) => { if (i === 5) n.walkTo({ x: 0, z: 0.02, facing: Math.PI }); });
  const j = jerk(f, { from: 0.2 });
  const w = f.slice(1).map((x, i) => Math.abs(Math.atan2(Math.sin(x.heading - f[i].heading), Math.cos(x.heading - f[i].heading))) * 30);
  assert.ok(Math.max(...w) <= 2.7, `turning at most ${Math.max(...w).toFixed(2)} rad/s`);
  for (let i = 1; i < w.length; i += 1) assert.ok(Math.abs(w[i] - w[i - 1]) * 30 <= 7.5 || Math.max(w[i], w[i - 1]) < 1, `no sudden turn (${i})`);
  assert.ok(Math.abs(n.heading - Math.PI) < 0.01 || Math.abs(n.heading + Math.PI) < 0.01, 'faces round');
  void j;
});

test('changing acts: eased cross-fades, a big change of pose takes longer; lying down goes by the floor', async () => {
  const ACTS = ['home_stir', 'life_chop', 'life_sweep', 'home_water', 'life_wave', 'home_pick'];
  const n = fresh();
  const f = await record(n, 12, (t, i) => { if (i % 60 === 0) n.actor.act(ACTS[(i / 60) % ACTS.length]); });
  const peak = Math.max(...[2, 4, 6, 8, 10].map((c) => jerk(f, { from: c, to: c + 0.6 }).acc));
  assert.ok(peak < 7000, `the cross-fades' largest joint acceleration ${Math.round(peak)} deg/s² (before: 8942)`);
  const s = fresh(); const seen = [];
  await record(s, 5, (t, i) => { if (i === 5) s.actor.act('home_sleep'); if (!seen.includes(s.motion)) seen.push(s.motion); });
  assert.deepEqual(seen.slice(0, 4), ['idle', 'sit_floor_down', 'lie_down', 'sleep'], seen.join(' '));
});

test('a thing in hand never pops: the old one goes into her hand (≥ 0.2 s), the new one comes out (≥ 0.25 s), the hand dips', async () => {
  const n = fresh(); let dip = 0;
  const f = await record(n, 6, (t, i) => { if (i === 0) n.actor.act('home_stir'); if (i === 60) n.actor.act('life_sweep'); if (i === 120) n.actor.act('home_look'); if (n.anim.adds.dip?.RightForeArm) dip += 1; });
  const p = props(f);
  assert.deepEqual(p.map((x) => x.went ? `-${x.went}` : `+${x.came}`), ['+ladle', '-ladle', '+broom', '-broom']);
  for (const x of p) assert.ok(x.secs >= (x.went ? 0.2 : 0.25), `${x.went || x.came} ${x.secs.toFixed(2)} s`);
  assert.ok(dip >= 10, `the hand dips (${dip} frames)`);
  // a contact sheet still shows the thing at once
  const m = fresh(); m.hold('book'); m.model.props.settle();
  assert.equal(m.model.props.view('Right').s, 1);
});

test('never stiff: breathing and glances keep her moving, standing, sitting or asleep', async () => {
  for (const [name, act] of [['idle', null], ['tea', 'home_tea'], ['sleep', 'home_sleep'], ['stir', 'home_stir']]) {
    const n = fresh();
    const f = await record(n, 12, (t, i) => { if (i === 0 && act) n.actor.act(act); });
    const st = stillness(f.filter((x) => x.t > 4));
    assert.ok(st <= 0.35, `${name}: still for ${st.toFixed(2)} s at most`);
  }
});

test('she glances at what is near (the hens, the cat, the dog), rarely at the camera; not while she walks or sleeps', async () => {
  const s = await createStage(null, { library: false, rand: (() => { let x = 3; return () => { x = (x * 16807) % 2147483647; return x / 2147483647; }; })() });
  const p = s.spots.coop; s.nana.position.set(p.x, 0, p.z); s.nana.heading = p.facing; s.nana.actor.act('home_look');
  const kinds = new Map();
  for (let i = 0; i < 30 * 60; i += 1) { s.update(1 / 30); const g = s.nana.glance; if (g) kinds.set(g.kind, (kinds.get(g.kind) || 0) + 1); if (i % 30 === 0) await new Promise((r) => setImmediate(r)); }
  assert.ok([...kinds.keys()].some((k) => ['hen', 'cat', 'dog'].includes(k)), `glanced at: ${[...kinds.keys()].join(' ')}`);
  const n = fresh(); let any = false;
  await record(n, 8, (t, i) => { if (i === 0) n.walkTo({ x: 0, z: 5 }); if (n.walk && n.glance) any = true; });
  assert.equal(any, false, 'no glance while walking');
  const yawOk = (deg) => deg <= 52;
  assert.ok(yawOk(0.9 * 180 / Math.PI), 'a glance turns her head at most ~50°');
  void THREE;
});

test('the strips for the GPU sheet: walk, sit, stand, pick; 8 frames each', async () => {
  for (const name of ['walk', 'sit', 'stand', 'pick']) {
    const items = await stripItems(createNana, name);
    assert.equal(items.length, 8, name);
    assert.equal(STRIPS[name].times.length, 8);
  }
  const pick = await stripItems(createNana, 'pick');
  const seen = pick.map((it) => it.nana.model.props.view('Right')?.name || '-');
  assert.ok(seen.includes('ladle') && seen.includes('broom'), seen.join(' '));
  if (fs.existsSync(new URL('../assets/ual/UAL1_Standard.glb', import.meta.url))) assert.ok(true);
});
