// app-sound: the place's sound (src/sound-v2.js). What plays when (the hour, the season, the weather, inside or out),
// how loud by the camera's distance and through a wall, her steps on the foot the stage plants (and on what), the knife
// on her hand's own beat, the broom by her hand's speed, the voices (a stand-in AudioContext; a real offline render
// when node-web-audio-api is installed), ?sound=0.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../../stage/src/index.js';
import { createPlanner, createVoices, distanceGain, sense, surfaceAt, soundWanted, startSound, mulberry, REF, WALL, LEVEL, dB, toDb, humBeat, onBeat, HUM_LADDER, HUM_KEYS } from '../src/sound-v2.js';

const HOUSE = { x0: -6, z0: -8.6, x1: 6, z1: 0, porch: { x0: -4.6, x1: 4.6, z0: 0, z1: 2.3 } };
// a scene by hand: the camera at cam, her at the yard
const scene = (o = {}) => ({
  hour: 12, season: 'summer', weather: { kind: 'clear', rain: 0, snow: 0, wind: 0.2, cover: 0 },
  cam: { x: 2, y: 1.5, z: 6 }, right: { x: 1, z: 0 }, camIn: false, house: HOUSE, porch: HOUSE.porch,
  nana: { x: 2, y: 0, z: 5, in: false, motion: 'idle', walking: false }, plant: null, feet: { Left: { x: 2, y: 0, z: 5 }, Right: { x: 2.1, y: 0, z: 5 } },
  hand: { x: 2, y: 0.8, z: 5.2 }, steam: false, stove: { x: -4.2, y: 0.6, z: -6.6 }, basin: { x: -5.55, y: 0.6, z: -5.5 }, pond: { x: 10, y: 0.6, z: 13.8 },
  stones: [{ x: 0, z: 3.2 }], bridge: { x: 10, y: 0.6, z: 13.8 }, hens: [], cat: null, trees: [{ x: 3, z: 13 }, { x: -1, z: 14 }], pens: [{ x: 9, z: 7, animal: 'hen' }], ...o,
});
// out in the yard among the trees (the birds sing from the trees, never near the house: owner 20/12)
const YARD = { cam: { x: 2, y: 1.5, z: 12 }, nana: { x: 2, y: 0, z: 11, in: false, motion: 'idle', walking: false } };
// runs the planner over secs on a fixed scene: events by kind (per second), the beds at the end
function runPlan(sc, secs = 120, seed = 5) {
  const p = createPlanner({ rand: mulberry(seed) }); const kinds = {}; let last = null;
  for (let i = 0; i < secs * 30; i += 1) { last = p.step(sc, i / 30, 1 / 30); for (const e of last.events) kinds[e.kind] = (kinds[e.kind] || 0) + 1; }
  for (const k of Object.keys(kinds)) kinds[k] /= secs;
  return { rate: kinds, beds: last.beds, soft: last.soft };
}

test('the hour, the season and the weather: birds in the morning, insects and frogs at night, rain on the roof inside and on the leaves outside, snow nearly silent', (t) => {
  const morning = runPlan(scene({ ...YARD, hour: 6.8, season: 'spring' }));
  assert.ok(morning.rate.bird + (morning.rate.coo || 0) > 0.8 && morning.rate.bird < 2, `a morning: ${morning.rate.bird.toFixed(2)} songs/s`);
  assert.equal(morning.beds.insects.g, 0, 'no insects by day');
  const noon = runPlan(scene({ ...YARD, hour: 13 }));
  assert.ok(noon.rate.bird > 0.1 && noon.rate.bird < morning.rate.bird / 2, `fewer at noon: ${noon.rate.bird.toFixed(2)}/s`);
  const night = runPlan(scene({ ...YARD, hour: 23, cam: { x: 9, y: 1.5, z: 11 } }));
  assert.ok(!night.rate.bird && !night.rate.coo, 'no birds at night');
  assert.ok(night.beds.insects.g > 0.9, `insects on a summer night: ${night.beds.insects.g.toFixed(2)}`);
  assert.ok(night.rate.frog > 0.3, `frogs by the pond: ${night.rate.frog?.toFixed(2)}/s`);
  const winter = runPlan(scene({ ...YARD, hour: 23, season: 'winter', cam: { x: 9, y: 1.5, z: 11 } }));
  assert.ok(Math.abs(winter.beds.insects.g - 0.5) < 0.01 && !winter.rate.frog, 'winter: the crickets sing on (half), no frogs');
  const rainOut = runPlan(scene({ ...YARD, hour: 7, weather: { kind: 'rain', rain: 0.8, snow: 0, wind: 0.4, cover: 0 } }));
  const rainIn = runPlan(scene({ ...YARD, hour: 7, camIn: true, cam: { x: 0, y: 1.5, z: -4 }, weather: { kind: 'rain', rain: 0.8, snow: 0, wind: 0.4, cover: 0 } }));
  assert.ok(rainOut.beds.rainLeaves.g > 0.7 && rainOut.beds.rainRoof.g === 0, 'outside: on the leaves');
  assert.ok(rainIn.beds.rainRoof.g > 0.7 && rainIn.beds.rainLeaves.g === 0, 'inside: on the roof');
  assert.ok(rainOut.rate.drop > 8, `drops: ${rainOut.rate.drop.toFixed(1)}/s`);
  assert.ok((rainOut.rate.bird || 0) < morning.rate.bird * 0.25, 'few birds in the rain');
  assert.ok(rainIn.beds.wind.m === 1 && rainIn.beds.room.g === 1, 'inside: the wind through the walls, the room');
  const snow = runPlan(scene({ ...YARD, hour: 8, season: 'winter', weather: { kind: 'snow', rain: 0, snow: 0.8, wind: 0.3, cover: 0.6 } }));
  assert.ok(!snow.rate.bird && snow.beds.insects.g === 0 && snow.beds.hush.g > 0.7, 'snow: no birds, no insects, a soft hush');
  t.diagnostic(`songs/s: morning ${(morning.rate.bird + (morning.rate.coo || 0)).toFixed(2)}, noon ${noon.rate.bird.toFixed(2)}, rain ${(rainOut.rate.bird || 0).toFixed(2)}, snow 0; insects night ${night.beds.insects.g.toFixed(2)}; frogs ${night.rate.frog.toFixed(2)}/s; drops ${rainOut.rate.drop.toFixed(1)}/s; snow soft ${snow.soft.toFixed(2)}`);
  assert.ok(snow.soft < 0.6 && morning.soft === 1, `snow: duller (${snow.soft.toFixed(2)})`);
  assert.ok(snow.beds.wind.g < runPlan(scene({ ...YARD, hour: 8, weather: { kind: 'clear', rain: 0, snow: 0, wind: 0.3, cover: 0 } })).beds.wind.g, 'the wind softer in the snow');
});

test('the birds: the magpie robin most at dawn, the sparrows by day; a few birds that sing their own phrase again', () => {
  const count = (hour) => { const p = createPlanner({ rand: mulberry(8) }); const by = [0, 0, 0, 0]; const seeds = [new Set(), new Set(), new Set(), new Set()];
    for (let i = 0; i < 600 * 30; i += 1) for (const e of p.step(scene({ ...YARD, hour, season: 'spring' }), i / 30, 1 / 30).events) if (e.kind === 'bird') { by[e.song] += 1; seeds[e.song].add(e.seed); }
    return { by, seeds }; };
  const dawn = count(6.5); const day = count(13);
  assert.ok(dawn.by[0] > dawn.by[1] && day.by[1] > day.by[0], `robin, sparrow, bulbul, flock: dawn ${dawn.by.join('/')}, noon ${day.by.join('/')}`);
  assert.ok(dawn.seeds.every((x) => x.size <= 3), 'three birds of each kind, each its own phrase');
});

test('near and far by the camera: full within 1.5 m, -6 dB a doubling, gone by 32 m; a wall between: lower and dull', () => {
  assert.equal(distanceGain(1), 1); assert.equal(distanceGain(REF), 1);
  assert.ok(Math.abs(20 * Math.log10(distanceGain(2 * REF)) + 6.02) < 0.1 && Math.abs(20 * Math.log10(distanceGain(4 * REF)) + 12.04) < 0.1);
  assert.equal(distanceGain(40), 0);
  const steam = { steam: true, nana: { x: -4.2, y: 0, z: -7.2, in: true, motion: 'idle' } };
  const near = runPlan(scene({ ...steam, camIn: true, cam: { x: -3.4, y: 1.2, z: -5.9 } }), 4);
  const far = runPlan(scene({ ...steam, camIn: true, cam: { x: 4, y: 1.5, z: -2 } }), 4);
  const out = runPlan(scene({ ...steam, camIn: false, cam: { x: -3.4, y: 1.5, z: 2.5 } }), 4);
  assert.ok(near.beds.boil.g > 0.85, `the pot near: ${near.beds.boil.g.toFixed(2)}`);
  assert.ok(far.beds.boil.g < near.beds.boil.g / 4, `the pot from across the room: ${far.beds.boil.g.toFixed(2)}`);
  assert.ok(out.beds.boil.m === 1 && Math.abs(out.beds.boil.g - distanceGain(Math.hypot(-3.4 + 4.2, 1.5 - 0.75, 2.5 + 6.6)) * WALL) < 1e-6, `from outside: through the wall (${toDb(out.beds.boil.g).toFixed(1)} dB)`);
});

const stageP = createStage(null, { library: false, rand: () => 0.5 });
const flush = async () => { for (let k = 0; k < 8; k += 1) await null; };
// runs the stage with the planner (the camera beside her): the events with the frame, her feet each frame
async function runStage(s, secs, { cam, until, each } = {}) {
  const n = s.nana; const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.15, 400);
  const p = createPlanner({ rand: mulberry(2) }); const ev = []; const F = [];
  for (let i = 0; i < secs * 30; i += 1) {
    each?.(i); await flush(); s.update(1 / 30); n.object3d.updateMatrixWorld(true);
    const hp = n.hipPoint(new THREE.Vector3());
    if (cam) camera.position.set(...cam); else camera.position.set(hp.x + 2, 1.5, hp.z + 0.5);
    camera.lookAt(hp.x, 0.6, hp.z); camera.updateMatrixWorld(true);
    const sc = sense(s, camera); const plan = p.step(sc, i / 30, 1 / 30);
    F.push({ i, L: sc.feet.Left, R: sc.feet.Right, hand: sc.hand, motion: sc.nana.motion, beds: plan.beds });
    for (const e of plan.events) ev.push({ ...e, i });
    if (until?.()) break;
  }
  return { ev, F };
}

test('her steps: one on each foot the stage plants, as it comes down; on the grass, the stepping stones, the porch and the floor', async (t) => {
  const s = await stageP; const n = s.nana;
  s.setWeather({ kind: 'clear', intensity: 0, wind: 0.2, instant: true });
  const sp = s.spots.path; n.position.set(sp.x, 0, sp.z); n.heading = Math.PI;
  let done = false; n.walkTo('doorInside').then(() => { done = true; });
  const { ev, F } = await runStage(s, 30, { until: () => done });
  const steps = ev.filter((e) => e.kind === 'step');
  assert.ok(done, 'she got in');
  assert.ok(steps.length > 18, `steps: ${steps.length}`);
  const kinds = new Set(steps.map((e) => e.surface));
  for (const k of ['grass', 'stone', 'wood']) assert.ok(kinds.has(k), `${k} (${[...kinds]})`);
  // each step is its foot coming down: within 2 frames of its touchdown (falling 1.5 cm a frame or more, then still)
  let ok = 0;
  for (const e of steps) {
    const y = (j) => (e.foot === 'Left' ? F[j]?.L.y : F[j]?.R.y);
    for (let j = e.i - 2; j <= e.i + 2; j += 1) {
      const fell = [1, 2, 3].some((k) => y(j - k) - y(j - k + 1) > 0.015); const still = Math.abs(y(j) - y(j + 1)) < 0.007;
      if (y(j + 1) != null && fell && still) { ok += 1; break; }
    }
  }
  t.diagnostic(`steps ${steps.length}, on a touchdown ${ok}, surfaces ${[...kinds].join('/')}`);
  assert.ok(ok / steps.length > 0.9, `steps on a foot coming down: ${ok}/${steps.length}`);
  // left, right, left: no foot twice running (a closing step aside)
  let twice = 0; for (let k = 1; k < steps.length; k += 1) if (steps[k].foot === steps[k - 1].foot) twice += 1;
  assert.ok(twice <= 2, `same foot twice running: ${twice}`);
  // the floor inside, the porch's boards: wood; the end on wood
  assert.equal(steps.at(-1).surface, 'wood');
  assert.equal(surfaceAt(scene({ weather: { kind: 'snow', rain: 0, snow: 0.6, wind: 0, cover: 0.6 } }), 3, 8), 'snow');
});

test('the knife on the board on her hand\'s own beat (each stroke\'s lowest point); the broom by her hand\'s speed; water while she rinses', async (t) => {
  const s = await stageP; const n = s.nana;
  let at = false; n.walkTo('kitchenCounter').then(() => { at = true; n.actor.act('life_chop', 30); });
  await runStage(s, 40, { until: () => at });
  const cam = [-1.6, 1.4, -5.9];
  const { ev, F } = await runStage(s, 8, { cam });
  const knocks = ev.filter((e) => e.kind === 'knock');
  assert.ok(F.every((f) => f.motion === 'chop_board'), 'chopping');
  assert.ok(knocks.length >= 12 && knocks.length <= 14, `knocks in 8 s: ${knocks.length}`);
  const gaps = knocks.slice(1).map((k, j) => (k.i - knocks[j].i) / 30);
  assert.ok(gaps.every((g) => Math.abs(g - 0.6) < 0.05), `every 0.6 s (the stroke): ${gaps.map((g) => g.toFixed(2)).join(' ')}`);
  t.diagnostic(`knocks in 8 s: ${knocks.length}, gaps ${Math.min(...gaps).toFixed(2)}..${Math.max(...gaps).toFixed(2)} s`);
  for (const k of knocks) { const y = F[k.i].hand.y; const prev = F[k.i - 1]?.hand.y; const prev2 = F[k.i - 2]?.hand.y; assert.ok(prev != null && prev <= y && prev <= prev2, 'at the stroke\'s lowest point'); }
  assert.ok(knocks[0].g > 0.5, `near: ${knocks[0].g.toFixed(2)}`);
  // sweeping: the broom's sound follows her hand (none while she stands)
  n.actor.act('life_sweep', 30);
  const sw = await runStage(s, 6, { cam });
  const g = sw.F.slice(60).map((f) => f.beds.sweep.g);
  assert.ok(Math.max(...g) > 0.3 && Math.min(...g) < Math.max(...g) * 0.7, `the broom by the stroke: ${Math.min(...g).toFixed(2)}..${Math.max(...g).toFixed(2)}`);
  n.actor.act('life_rinse', 30);
  const wa = await runStage(s, 4, { cam });
  assert.ok(wa.F.at(-1).beds.water.g > 0.1 && wa.F.at(-1).beds.sweep.g === 0, 'water while she rinses');
  assert.ok(sw.F.at(-1).beds.water.g === 0, 'no water while she sweeps');
});

test('the hens cluck when fed, the cat now and then, the stove: a little fire always, more while the pot steams', () => {
  const hens = [{ x: 3, z: 6.5, cluck: 1, shown: true }, { x: 3.5, z: 6, cluck: 1, shown: true }];
  const fed = runPlan(scene({ hour: 9, hens }), 10);
  assert.ok(fed.rate.cluck > 3, `clucks while fed: ${fed.rate.cluck.toFixed(1)}/s`);
  const quiet = runPlan(scene({ hour: 9, hens: hens.map((h) => ({ ...h, cluck: 0 })) }), 300);
  assert.ok(!quiet.rate.cluck && quiet.rate.tuk > 1 / 30 && quiet.rate.tuk < 1 / 6, `a quiet tuk now and then: one in ${(1 / quiet.rate.tuk).toFixed(0)} s`);
  const cat = runPlan(scene({ hour: 15, cat: { x: 2.5, y: 0, z: 6, shown: true } }), 1800);
  const meows = cat.rate.meow * 1800;
  assert.ok(meows >= 3 && meows <= 8, `the cat: ${meows} meows in 30 min`);
  const kitchen = { camIn: true, cam: { x: -3.4, y: 1.2, z: -5.9 } };
  const cold = runPlan(scene(kitchen), 20); const cooking = runPlan(scene({ ...kitchen, steam: true }), 20);
  assert.ok(cold.beds.fire.g > 0.2 && cooking.beds.fire.g > 2 * cold.beds.fire.g * 0.9, `the fire: ${cold.beds.fire.g.toFixed(2)} → ${cooking.beds.fire.g.toFixed(2)}`);
  assert.ok(cooking.rate.bubble > 6.5 && !cold.rate.bubble && cold.beds.boil.g === 0, `the pot boils only while it steams: ${cooking.rate.bubble} ${cold.rate.bubble} ${cold.beds.boil.g}`);
});

test('her hum (docs-hum): 5–8 notes a phrase on the music\'s beat, the five-note scale in a middle voice, coming home; quiet; none while she speaks or walks', (t) => {
  const humming = (o = {}) => scene({ nana: { x: 2, y: 0, z: 5, in: false, motion: 'hum', walking: false, talking: false, mouth: false, head: { x: 2, y: 1.2, z: 5 }, ...o } });
  const run = (sc, secs, beatOf) => { const p = createPlanner({ rand: mulberry(6) }); const notes = []; let hum = null;
    for (let i = 0; i < secs * 30; i += 1) { const tt = i / 30; const plan = p.step({ ...sc, beat: beatOf?.(tt) ?? null }, tt, 1 / 30); hum = plan.hum ?? hum; for (const e of plan.events) if (e.kind === 'humNote') notes.push(e); }
    return { notes, hum }; };
  // a song at 84 bpm started 3.3 s ago: the notes fall on its beats
  const bpm = 84; const B = 60 / bpm; const beatOf = (tt) => ({ pos: (tt + 3.3) / B, bpm });
  const { notes, hum } = run(humming(), 40, beatOf);
  const phrases = []; let cur = [];
  for (const n of notes) { if (n.rest) { phrases.push(cur); cur = []; } else cur.push(n); }
  assert.ok(phrases.length >= 4, `phrases in 40 s: ${phrases.length}`);
  for (const ph of phrases) {
    assert.ok(ph.length >= 5 && ph.length <= 8, `notes in a phrase: ${ph.length}`);
    assert.ok(Math.abs(ph.at(-1).d - 2 * B) < 1e-9, 'the last note held two beats');
  }
  const off = notes.map((n) => { const pos = (n.t + 3.3) / B * 2; return Math.abs(pos - Math.round(pos)); });
  assert.ok(Math.max(...off) < 1e-6, `on the beat (or its half): ${Math.max(...off).toExponential(1)}`);
  const firstNotes = phrases.map((ph) => (ph[0].t + 3.3) / B); assert.ok(firstNotes.every((x) => Math.abs(x - Math.round(x)) < 1e-6), 'each phrase starts on a beat');
  const lo = Math.min(...HUM_KEYS) * 2 ** (HUM_LADDER[0] / 12); const hi = Math.max(...HUM_KEYS) * 2 ** (HUM_LADDER.at(-1) / 12);
  assert.ok(notes.every((n) => n.rest || (n.f >= lo - 1e-6 && n.f <= hi + 1e-6)), `in a middle voice: ${lo.toFixed(0)}..${hi.toFixed(0)} Hz`);
  const key = phrases[0].at(-1).f; assert.ok(phrases.every((ph) => [key, key * 2 ** (4 / 12)].some((f) => Math.abs(ph.at(-1).f - f) < 1e-6)), 'each phrase comes home (the key, or its third)');
  assert.ok(hum.g > 0.9 && hum.mouth === false, `near her: full (${hum.g.toFixed(2)})`);
  t.diagnostic(`84 bpm: ${phrases.length} phrases, ${phrases.map((p) => p.length).join('/')} notes, ${Math.min(...notes.filter((n) => !n.rest).map((n) => n.f)).toFixed(0)}..${Math.max(...notes.map((n) => n.f)).toFixed(0)} Hz`);
  // the mouth: as the stage opens and closes it
  assert.equal(run(humming({ mouth: true }), 1).hum.mouth, true);
  // no music: her own slow beat; a fast song at half time
  assert.ok(Math.abs(humBeat(undefined) - 60 / 66) < 1e-9 && Math.abs(humBeat(140) - 60 / 70) < 1e-9 && Math.abs(humBeat(84) - B) < 1e-9);
  assert.equal(onBeat(null, 0, 1.23, 1), 1.23);
  const free = run(humming(), 12).notes; assert.ok(free.length >= 6, `without music: ${free.length} notes in 12 s`);
  // none while she speaks, walks or does something else; it stops when she stops
  for (const o of [{ talking: true }, { walking: true }, { motion: 'idle' }]) assert.equal(run(humming(o), 10).notes.length, 0, JSON.stringify(o));
  const p = createPlanner({ rand: mulberry(1) }); p.step(humming(), 0, 1 / 30); const after = p.step(humming({ motion: 'idle' }), 1 / 30, 1 / 30);
  assert.equal(after.hum.g, 0, 'stopped: silent');
  // under the music: her level well below a song's (a song plays at about -14 LUFS × the page's 0.6)
  assert.ok(LEVEL.hum <= -22, `level ${LEVEL.hum} dB`);
});

// a stand-in AudioContext: every node and every scheduled value is counted
function fakeCtx() {
  const made = {}; let peak = 0;
  const param = (v = 0) => ({ value: v, setValueAtTime(x) { peak = Math.max(peak, x); return this; }, linearRampToValueAtTime(x) { return this; }, exponentialRampToValueAtTime(x) { assert.ok(x > 0); return this; }, setTargetAtTime(x) { return this; } });
  const node = (kind, extra = {}) => { made[kind] = (made[kind] || 0) + 1; return { connect(o) { return o; }, ...extra }; };
  return {
    made, peak: () => peak, sampleRate: 8000, currentTime: 0,
    createBuffer(ch, n, sr) { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { duration: n / sr, getChannelData: (c) => d[c] }; },
    createGain: () => node('gain', { gain: param(1) }),
    createBiquadFilter: () => node('filter', { frequency: param(350), Q: param(1), gain: param(0), type: '' }),
    createDynamicsCompressor: () => node('limiter', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createStereoPanner: () => node('pan', { pan: param() }),
    createOscillator: () => node('osc', { frequency: param(440), type: '', start() {}, stop() {} }),
    createBufferSource: () => node('src', { playbackRate: param(1), buffer: null, loop: false, start() {}, stop() {} }),
    destination: {},
  };
}

test('the voices: every sound plays without a fault, nothing louder than its level, all under a limiter', () => {
  const ctx = fakeCtx(); const v = createVoices(ctx, ctx.destination, { rand: mulberry(1) });
  const kinds = ['bird', 'coo', 'frog', 'drop', 'crackle', 'bubble', 'splash', 'knock', 'step', 'tuk', 'cluck', 'meow', 'farm'];
  const events = []; for (const k of kinds) events.push({ kind: k, t: 1, g: 1.5, pan: 0.4, m: 0, song: 1, seed: 0.3, f: 500, n: 3, surface: 'wood', roof: true });
  for (const s of ['grass', 'stone', 'snow']) events.push({ kind: 'step', t: 1, g: 1, pan: 0, m: 1, surface: s, seed: 0.5 });
  events.push({ kind: 'humNote', t: 1, g: 1, f: 294, d: 0.7 }, { kind: 'humNote', t: 1.7, g: 1, f: 0, d: 0.7, rest: true });
  v.apply({ beds: { wind: { g: 1, m: 0, f: 400 }, rainRoof: { g: 1, m: 0 }, pond: { g: 1, m: 0 }, insects: { g: 1, m: 1 } }, events, soft: 0.5, hum: { g: 1, m: 0, pan: 0.2, mouth: true } }, 1);
  v.apply({ beds: {}, events: [], soft: 0.5, hum: { g: 0.5, m: 1, pan: 0, mouth: false } }, 1.1);
  assert.ok(ctx.made.osc > 10 && ctx.made.src > 10 && ctx.made.limiter === 1, JSON.stringify(ctx.made));
  const loudest = Math.max(...Object.values(LEVEL));
  assert.ok(loudest <= -15, `the loudest sound's level: ${loudest} dB`);
  assert.ok(dB(loudest) < 0.2, 'a step, a knock: well under full scale before the distance');
});

test('?sound=0 turns it off; node has no AudioContext (no sound, no fault)', () => {
  assert.equal(soundWanted('?stage=v2&sound=0'), false); assert.equal(soundWanted('?stage=v2'), true); assert.equal(soundWanted(''), true);
  assert.equal(startSound({ stage: {}, camera: {}, search: '?sound=0' }), null);
  assert.equal(startSound({ stage: {}, camera: {}, search: '' }), null); // (node: no AudioContext)
});

test('a real render (node-web-audio-api, when installed): 3 s of a kitchen, soft and never sharp', async (t) => {
  let WA; try { WA = await import('node-web-audio-api'); } catch { t.skip('node-web-audio-api is not installed (npm i --no-save node-web-audio-api)'); return; }
  const SR = 48000; const ctx = new WA.OfflineAudioContext({ numberOfChannels: 2, length: SR * 3, sampleRate: SR });
  const v = createVoices(ctx, ctx.destination, { rand: mulberry(4) }); const p = createPlanner({ rand: mulberry(9) });
  const sc = scene({ camIn: true, cam: { x: -3.4, y: 1.2, z: -5.9 }, steam: true, nana: { x: -2.4, y: 0, z: -7.2, in: true, motion: 'chop_board' }, hand: { x: -2.4, y: 0.6, z: -6.9 } });
  for (let i = 0; i < 90; i += 1) { const y = 0.6 + 0.018 * Math.cos((i / 30) * 2 * Math.PI / 0.6); v.apply(p.step({ ...sc, hand: { ...sc.hand, y } }, i / 30, 1 / 30), i / 30); }
  const b = await ctx.startRendering(); const L = b.getChannelData(0);
  let pk = 0; let ms = 0; for (const x of L) { pk = Math.max(pk, Math.abs(x)); ms += x * x; }
  const peak = 20 * Math.log10(pk); const rms = 10 * Math.log10(ms / L.length);
  t.diagnostic(`kitchen 3 s: peak ${peak.toFixed(1)} dBFS, rms ${rms.toFixed(1)} dBFS`);
  assert.ok(peak < -8 && peak > -40, `peak ${peak.toFixed(1)} dBFS`);
  assert.ok(rms > -60 && rms < -22, `rms ${rms.toFixed(1)} dBFS`);
});

test('live ambience: no breeze bed; wind only with real wind; crickets at night in every season; farm calls few; winter rain share', async () => {
  const { createPlanner } = await import('../src/sound-v2.js');
  const { liveWeatherAt } = await import('../src/live-weather.js');
  const scene = (hour, beat, kind = 'clear') => ({ hour, season: 'summer', weather: { kind, rain: 0, snow: 0, wind: 0, cover: 0 }, cam: { x: 0, y: 1, z: 0 }, right: { x: 1, z: 0 }, camIn: false, house: null, porch: null, nana: { x: 5, y: 0, z: 5, motion: '', walking: false, talking: false }, beat, plant: null, feet: {}, hand: { x: 5, y: 1, z: 5 }, hens: [], cat: null, stones: [], pens: [{ x: 9, z: 7, animal: 'hen' }] });
  const p = createPlanner({ rand: mulberry(3) }); let farm = 0;
  assert.equal(p.step(scene(13, null), 0, 0.05).beds.breeze, undefined, 'the synthetic breeze is gone');
  assert.equal(p.step(scene(13, null), 0.05, 0.05).beds.wind.g, 0, 'a calm day: no wind bed');
  const windy = { ...scene(13, null), weather: { kind: 'clear', rain: 0, snow: 0, wind: 0.6, cover: 0 } };
  assert.ok(createPlanner({ rand: mulberry(3) }).step(windy, 0, 0.05).beds.wind.g > 0.2, 'a windy day: the wind is heard');
  for (const season of ['spring', 'summer', 'autumn', 'winter']) assert.ok(createPlanner({ rand: mulberry(3) }).step({ ...scene(1, null), season }, 0, 0.05).beds.insects.g > 0.4, `crickets at night in ${season}`);
  const asleep = { ...windy, hour: 1, season: 'winter', camIn: true, house: HOUSE, nana: { ...windy.nana, motion: 'sleep' } };
  const pa = createPlanner({ rand: mulberry(3) }); let ev = 0; let plan;
  for (let i = 0; i < 6000; i += 1) { plan = pa.step(asleep, i / 30, 1 / 30); ev += plan.events.length; }
  assert.equal(ev, 0, 'asleep: no events');
  assert.ok(plan.beds.insects.g > 0.05 && plan.beds.room.g === 1, 'asleep: the crickets and the room tone');
  assert.deepEqual(Object.entries(plan.beds).filter(([k, b]) => k !== 'insects' && k !== 'room' && b.g !== 0).map(([k]) => k), [], 'asleep: no other bed');
  for (let t = 0; t < 600; t += 0.1) farm += p.step(scene(13, null), t, 0.1).events.filter((e) => e.kind === 'farm').length;
  assert.ok(farm > 5 && farm < 40, `farm calls in 10 min: ${farm}`);
  let rain = 0, snow = 0, prev = 'clear';
  for (let d = 0; d < 90; d += 1) for (let m = 0; m < 1440; m += 5) { const k = liveWeatherAt(Date.UTC(2026, 11, 1) + d * 864e5 + m * 6e4).kind; if (k !== prev && k !== 'clear') (k === 'rain' ? rain++ : snow++); prev = k; }
  assert.ok(rain / (rain + snow) > 0.3 && rain / (rain + snow) < 0.5, `winter rain share ${rain}/${snow}`);
});

test('a real render: the four states (winter night awake, asleep, windy day, calm day) in RMS', async (t) => {
  let WA; try { WA = await import('node-web-audio-api'); } catch { t.skip('node-web-audio-api is not installed'); return; }
  const SR = 48000; const SEC = 8;
  const base = scene({ nana: { x: 2, y: 0, z: 5, in: false, motion: 'idle', walking: false }, season: 'winter', stove: null, pond: null, basin: null, bridge: null, stones: [] }); // (only the place's beds)
  const states = {
    'winter night awake': { ...base, hour: 1, weather: { kind: 'clear', rain: 0, snow: 0, wind: 0, cover: 0 } },
    'winter night asleep': { ...base, hour: 1, weather: { kind: 'clear', rain: 0, snow: 0, wind: 0.5, cover: 0 }, nana: { ...base.nana, motion: 'sleep' } },
    'windy day': { ...base, hour: 13, season: 'summer', weather: { kind: 'clear', rain: 0, snow: 0, wind: 0.6, cover: 0 } },
    'calm day': { ...base, hour: 13, season: 'summer', weather: { kind: 'clear', rain: 0, snow: 0, wind: 0, cover: 0 } },
  };
  const out = {};
  for (const [name, sc0] of Object.entries(states)) {
    const ctx = new WA.OfflineAudioContext({ numberOfChannels: 2, length: SR * SEC, sampleRate: SR });
    const v = createVoices(ctx, ctx.destination, { rand: mulberry(4) }); const p = createPlanner({ rand: mulberry(9) });
    const sc = sc0;
    // the page's own filter (startSound): the game's engine owns wind/hush/insects/rain beds there; here our planner alone is rendered
    for (let i = 0; i < SEC * 30; i += 1) { const plan = p.step(sc, i / 30, 1 / 30); plan.events = plan.events.filter((e) => e.kind !== 'bird' && e.kind !== 'farm'); v.apply(plan, i / 30); }
    const L = (await ctx.startRendering()).getChannelData(0);
    let ms = 0; for (let i = SR; i < L.length; i += 1) ms += L[i] * L[i];
    out[name] = 10 * Math.log10(ms / (L.length - SR) + 1e-20);
  }
  t.diagnostic('RMS dBFS ' + Object.entries(out).map(([k, x]) => `${k}: ${x.toFixed(1)}`).join(' | '));
  assert.ok(out['calm day'] < -90, `calm day: no bed (${out['calm day']})`);
  assert.ok(out['windy day'] > out['calm day'] + 20, 'windy day: the wind is there');
  assert.ok(out['winter night awake'] > -70 && out['winter night asleep'] > -70, 'the crickets sing awake and asleep');
  assert.ok(out['winter night asleep'] < out['winter night awake'] + 1, 'asleep: no wind added to the crickets');
});

// owner 20/12: "tắt tiếng chim khi Nana ở trong nhà hoặc gần nhà, chỉ khi đi gần cây cối thì mới nghe": the birds' loudness
// (songs per second x their gain, the LEVEL in dB) at four places on a spring morning
test('the birds sing from the trees: none indoors or by the house (porch too), few mid-yard far from trees, clear under a tree', () => {
  const at = (o) => { const p = createPlanner({ rand: mulberry(9) }); let e = 0; let n = 0; for (let i = 0; i < 300 * 30; i += 1) for (const ev of p.step(scene({ hour: 7, season: 'spring', ...o }), i / 30, 1 / 30).events) if (ev.kind === 'bird' || ev.kind === 'coo') { e += ev.g ** 2; n += 1; } return { n, energy: e / 300 }; };
  const trees = [{ x: 3, z: 14 }, { x: 14, z: 16 }];
  const indoors = at({ camIn: true, cam: { x: 0, y: 1.5, z: -4 }, nana: { x: 0, y: 0, z: -4, in: true }, trees });
  const porch = at({ cam: { x: 1, y: 1.5, z: 3.5 }, nana: { x: 0, y: 0, z: 1.5, in: false }, trees });
  const far = at({ cam: { x: -16, y: 1.5, z: 26 }, nana: { x: -16, y: 0, z: 25, in: false }, trees });
  const under = at({ cam: { x: 4, y: 1.5, z: 16 }, nana: { x: 3, y: 0, z: 15, in: false }, trees });
  const db = (x) => (x.energy > 0 ? 10 * Math.log10(x.energy) : -Infinity);
  assert.equal(indoors.n, 0, 'indoors: no birds'); assert.equal(porch.n, 0, 'on the porch, by the house: no birds');
  assert.ok(under.n > 100, `under a tree: ${under.n} songs in 5 min`);
  assert.ok(db(under) - db(far) > 10, `far from the trees ${db(far).toFixed(1)} dB, under one ${db(under).toFixed(1)} dB`);
  console.log(`# birds (songs in 5 min, energy dB re one full song/s): indoors ${indoors.n}, porch ${porch.n}, far ${far.n} ${db(far).toFixed(1)} dB, under a tree ${under.n} ${db(under).toFixed(1)} dB`);
});

test('the stove and broom noises are off on the page (owner 21/12), the steps stay', async () => {
  const { OFF_SOUNDS } = await import('../src/sound-v2.js');
  for (const k of ['fire', 'crackle', 'boil', 'bubble', 'sweep', 'knock', 'water', 'splash', 'pond']) assert.ok(OFF_SOUNDS.has(k), k);
  assert.ok(!OFF_SOUNDS.has('step'));
  const src = (await import('node:fs')).readFileSync(new URL('../src/sound-v2.js', import.meta.url), 'utf8');
  assert.match(src, /\.\.\.GAME_HAS_BEDS, \.\.\.OFF_SOUNDS/); assert.match(src, /!OFF_SOUNDS\.has\(e\.kind\)/);
});
