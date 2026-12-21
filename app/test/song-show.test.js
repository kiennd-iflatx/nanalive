// The song show on the page (docs/SONG-SHOW.md, app/src/song/show.js): a whole show on a fake sound, every way it can end, and that it leaves NOTHING:
// the scene (objects, lights, geometry), her body and clothes, the visitors, the camera, the music are as before.
import './node-vite/dom-stub.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from 'three';
import { fakeScore } from '../../stage/test/song-fake.js';

register('./node-vite/hooks.mjs', import.meta.url);
const { createStage } = await import('../../stage/src/index.js'); const { zooHome } = await import('../src/zoo-layout.js'); const { createVisitors } = await import('../src/visitors.js'); const { createBodyV2 } = await import('../src/body-v2.js');
const { createSong, SONG } = await import('../src/song/show.js'); const { arcSlots } = await import('../src/song/audience.js'); const { startDirector } = await import('../../director/live.js'); const { wear, wornOf } = await import('../../stage/src/nana/wardrobe.js');
const { default: gameData } = await import('@shared/game-data').catch(() => ({ default: null }));
const { readFileSync } = await import('node:fs'); void readFileSync;
const RES = gameData ? gameData.resident : { idleSec: 1e9, gotoMaxSec: 45, stateEverySec: 1e9, seatReachM: 3, spawnSpots: ['porch'], postures: [], sitPostures: [], sitFallback: 'home_look', thingKinds: [], idleLoop: [], microActs: [], micro: {} };

const el = () => ({ style: {}, className: '', textContent: '', firstChild: { textContent: '' }, append() {}, prepend() {}, remove() { this.gone = true; }, clientHeight: 720, clientWidth: 1280 });
globalThis.document.createElement = undefined; Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: { createElement: el, createTextNode: (t) => ({ textContent: t }) } });
const flush = () => new Promise((r) => { setImmediate(r); });
const FILES = { 'info.json': { title: 'A Small Song', mood: 'warm', themes: ['love'], lang: 'en' }, 'score.json': fakeScore() };
globalThis.fetch = async (u) => { const f = String(u).split('/').pop(); return FILES[f] && !/none/.test(u) ? { ok: true, json: async () => structuredClone(FILES[f]) } : { ok: false, status: 404 }; };

const stage = await createStage(null, { home: zooHome(), library: false }); const clock = { t: 0 };
/** The scene as a list: every object with its place in the tree, its visibility and geometry; the lights with their numbers. */
function snap(scene) { const out = []; scene.traverse((o) => { if (/^nana:(face|prop|sticker|hat)/.test(o.name)) return; out.push([o.type, o.name, o.parent && o.parent.name, o.isLight ? [o.color.getHex(), o.distance] : null].join('|')); }); return out.join('\n'); }
function world({ sound = 'plays' } = {}) {
  const now = () => clock.t; const events = []; const body = createBodyV2({ stage, emit: () => {}, now, data: RES, clock: { hour: () => 20, night: () => true, weather: () => 'clear' }, brainNames: [] });
  const visitors = createVisitors({ stage, max: 10, now, rand: () => 0.4, warn: () => {} }); const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 200); const duck = []; const audio = [];
  const engine = { camera: cam, cameraKind: 'perspective', controls: { enabled: true, target: new THREE.Vector3() }, setCameraType() {}, resetOrbit() {}, renderer: { domElement: { parentElement: null } } };
  globalThis.performance.now = now;
  const n = stage.nana; const ctl = startDirector({ seed: 3, engine, world: { staticRoot: new THREE.Group() }, stage: { append() {} }, hook: false, wire: false, sightWrap: () => () => false, read: () => ({ nana: { id: 'nana', x: n.position.x, y: n.position.y, z: n.position.z, heading: 0, height: 1.3, act: null, moving: false, talking: false }, people: [], place: 'yard', indoor: false, room: null, openAz: 0, day: 1, phase: 'night' }) });
  const makeAudio = () => { const a = { currentTime: 0, volume: 1, paused: true, src: '', play() { if (sound === 'refused') return Promise.reject(new Error('NotAllowed')); a.paused = false; return Promise.resolve(); }, pause() { a.paused = true; }, removeAttribute() { a.src = ''; }, load() {} }; audio.push(a); return a; };
  const song = createSong({ stage, body, ctl: () => ctl, scene: stage.scene, camera: () => cam, root: el(), visitors, sight: () => null, emit: (e) => events.push(e), hour: () => 20, night01: () => 1, duck: (on) => duck.push(on), now, makeAudio, log: () => {} });
  const run = async (sec, { stall = null, dt = 1 / 30, each = null } = {}) => { for (let t = 0; t < sec; t += dt) { clock.t += dt * 1000; for (const a of audio) if (!a.paused && !(stall != null && a.currentTime >= stall)) a.currentTime += dt; song.pre(dt); body.tick(); stage.update(dt); visitors.tick(dt); ctl.step(dt); song.tick(dt); if (each) each(); await flush(); } };
  const cmd = (raw) => new Promise((r) => { song.run({ op: 'song', ...raw }, (ok, why) => r({ ok, why })); });
  return { body, visitors, ctl, cam, song, run, cmd, events, duck, audio };
}
const asBefore = (w, before, worn) => {
  assert.equal(snap(stage.scene), before, 'the scene is as before'); assert.equal(stage.nana.model.face.sing, null); assert.notEqual(stage.nana.motion, 'song_live'); assert.ok(!(w.body.state.hold && w.body.state.hold.act === 'sing_show')); assert.deepEqual(wornOf(stage.nana), worn); assert.equal(w.ctl.scripted, null);
  assert.ok(w.visitors.list.every((v) => !v.busy && !v.song && v.nana.object3d.rotation.z === 0)); assert.ok(w.audio.every((a) => a.paused)); assert.equal(w.duck.filter(Boolean).length, w.duck.filter((x) => !x).length, `the music: ${w.duck}`);
};

test('the crowd: mostly on one side, the middle and the other side are the lens\'s, nobody too near, the front row first', () => { for (const side of [1, -1]) { const L = arcSlots({ x: 0, z: 0 }, 0, 20, undefined, undefined, side); assert.equal(L.length, 20); for (const s of L) { assert.ok(Math.abs(Math.atan2(s.x, s.z)) > 0.6, 'the middle is open'); assert.ok(Math.hypot(s.x, s.z) > 2.2); } assert.ok(L.slice(0, 12).every((s) => Math.sign(s.x) === side)); assert.equal(L[0].row, 0); for (let i = 0; i < L.length; i += 1) for (let j = 0; j < i; j += 1) assert.ok(Math.hypot(L[i].x - L[j].x, L[i].z - L[j].z) > 0.5, `${i} ${j}`); } });

test('a whole show: she walks there, sings on the song\'s clock, bows; the camera, the music and the scene come back', async () => {
  const w = world(); wear(stage.nana, 'wool_hat'); const worn = wornOf(stage.nana); w.visitors.fake(5); await w.run(80); const before = snap(stage.scene); stage.nana.position.set(4, 0, 7);
  const p = w.cmd({ action: 'prepare', url: '/songs/a', for: 'Tom', forId: w.visitors.list[0].id, why: { en: 'for his birthday' }, show: { seed: 3, part: 'chorus', style: 'beat_cut', opening: 'hand_light', place: 'porch', palette: 'gold', outfit: 'flower_crown', company: 'pets' } }); let ready = null; p.then((r) => { ready = r; });
  for (let i = 0; i < 60 && !ready; i += 1) await w.run(1); assert.deepEqual(ready, { ok: true, why: undefined }); assert.ok(Math.hypot(stage.nana.position.x - 2.5, stage.nana.position.z - 6) < 0.3, 'she stands at the place'); assert.ok(w.song.audience.list.length >= 3, JSON.stringify(w.visitors.list.map((v) => [v.phase, v.busy, v.nana.position.z | 0])));
  assert.equal((await w.cmd({ action: 'start' })).ok, true); assert.equal(w.ctl.scripted, 'song'); const P = w.song.running.plan.part; let off = 0; let shots = new Set(); let near = Infinity; let nearIn = '';
  let jump = 0; let was = null; let gone = false; // (the picture from the song into what comes after it: the same lens, no cut)
  await w.run(60, { each: () => { const r = w.song.running; const c = w.cam.position; if (!r && !gone) { gone = true; jump = was ? was.distanceTo(c) : 9; assert.equal(w.ctl.scripted, 'song-after'); } was = c.clone(); if (!r || r.phase !== 'sing') return; if (r.t > P.t0 + 0.6 && r.t < P.t1 - 0.2) { off = Math.max(off, Math.abs(r.t - w.audio[0].currentTime)); const d = Math.hypot(w.cam.position.x - stage.nana.position.x, w.cam.position.z - stage.nana.position.z); if (d < near) { near = d; nearIn = r.shot.move; } } if (r.shot) shots.add(r.shot.t0); } });
  assert.ok(off < 0.05, `off the sound by ${off}`); assert.ok(shots.size >= 6, `${shots.size} shots`); assert.ok(near > 0.7, `lens at ${near} in ${nearIn}`); assert.equal(w.song.active, false); assert.deepEqual(w.events.map((e) => e.action), ['started', 'ended']); assert.equal(w.events[1].why, 'done');
  assert.ok(gone && jump < 0.06, `the lens jumped ${jump.toFixed(2)} m when the song was over`); await w.run(16); asBefore(w, before, worn); wear(stage.nana, null);
});

test('it always ends: stopped, no sound, a stall, a missing song, a time-out, replaced; each time all is as before', async () => {
  const worn = wornOf(stage.nana); const go = { action: 'prepare', now: true, url: '/songs/a', show: { seed: 2, part: 'v1', place: 'meadow', outfit: 'sailor' } };
  for (const [name, o] of Object.entries({ stopped: {}, sound: { sound: 'refused' }, stall: { stall: 9 }, loop: {} })) {
    const w = world(o); w.visitors.fake(3); await w.run(3); const before = snap(stage.scene); assert.equal((await w.cmd(go)).ok, true, name); await w.cmd({ action: 'start' });
    if (name === 'stopped') { await w.run(5); await w.cmd({ action: 'stop', why: 'asked' }); } else if (name === 'loop') { await w.run(5); w.song.running.perf.pose = () => { throw new Error('broken'); }; await w.run(1); assert.equal(w.events.at(-1).why, 'error'); } else await w.run(16, { stall: o.stall ?? null });
    assert.equal(w.song.active, false, name); assert.equal(w.events.at(-1).action, 'ended'); await w.run(1); asBefore(w, before, worn);
  }
  const w = world(); assert.equal((await w.cmd({ ...go, url: '/songs/none' })).ok, false); assert.equal(w.song.active, false);
  await w.cmd(go); await w.run(SONG.waitMs / 1000 + 2, { dt: 0.05 }); assert.equal(w.song.active, false, 'never started: let go'); assert.equal((await w.cmd({ action: 'start' })).ok, false);
  await w.cmd(go); const second = await w.cmd({ ...go, show: { ...go.show, place: 'lawn' } }); assert.equal(second.ok, true); assert.equal(w.song.state().show.place, 'lawn'); await w.cmd({ action: 'stop' }); assert.equal(w.song.active, false);
});

test('the director comes back whatever the script does', async () => {
  const w = world(); await w.run(0.5); const pose = (dt) => ({ pos: { x: 1, y: 1, z: 1 }, target: { x: 0, y: 1, z: 0 }, fov: 30, dt }); const ends = [];
  w.ctl.script({ name: 'a', until: clock.t + 1000, pose, onEnd: (y) => ends.push(y) }); await w.run(0.4); assert.equal(w.cam.position.x, 1); await w.run(1); assert.equal(w.ctl.scripted, null, 'its hard end'); assert.notEqual(w.cam.position.x, 1);
  w.ctl.script({ name: 'b', until: clock.t + 9000, pose: () => { throw new Error('x'); }, onEnd: (y) => ends.push(y) }); await w.run(0.2); assert.equal(w.ctl.scripted, null); w.ctl.script({ name: 'c', until: clock.t + 9000, pose: () => ({ pos: { x: NaN, y: 0, z: 0 }, target: { x: 0, y: 0, z: 0 }, fov: 30 }), onEnd: (y) => ends.push(y) }); await w.run(0.2); assert.equal(w.ctl.scripted, null);
  w.ctl.script({ name: 'd', until: clock.t + 9000, pose, onEnd: (y) => ends.push(y) }); await w.run(0.2); w.ctl.script(null); await w.run(0.2); assert.equal(w.ctl.scripted, null); assert.deepEqual(ends, ['time', 'done', 'done', 'time']);
});

test('the chat lights up the stage: sticks run through the crowd, a lantern for who is not there, the level warms and falls, the big moment once with safe names; the countdown', async () => {
  const w = world(); w.visitors.fake(5); for (let i = 0; i < 12 && w.visitors.list.some((v) => v.phase !== 'stay'); i += 1) await w.run(20); const before = snap(stage.scene); await w.cmd({ action: 'soon', sec: 75, for: 'Tom' }); assert.equal(w.song.strip().en, '🎤 Nana sings in 1:15 · for Tom'); await w.run(10); assert.match(w.song.strip().en, /1:05/); await w.cmd({ action: 'soon', sec: 0 }); assert.equal(w.song.strip(), null);
  assert.equal((await w.cmd({ action: 'react', level: 1, items: [] })).ok, false, 'not before she sings');
  await w.cmd({ action: 'prepare', now: true, url: '/songs/a', show: { seed: 2, part: 'chorus', place: 'porch' } }); await w.cmd({ action: 'start' }); await w.run(8); const L = w.song.audience.list; assert.ok(L.length >= 4); const lit = () => L.filter((v) => v.song.lit > 0.5).length; assert.equal(lit(), 0);
  await w.cmd({ action: 'react', level: 0, items: [{ kind: 'heart', vid: L[0].id, name: 'Tom' }, { kind: 'fire', name: 'Far Away' }] }); await w.run(0.3); const first = lit(); await w.run(1.6); assert.ok(lit() >= 2 && lit() <= 3 && lit() >= first, `a wave: ${lit()}`); assert.equal(L[0].nana.motion, 'dance_arms_wave'); await w.run(9); assert.equal(lit(), 0, 'it goes out');
  await w.cmd({ action: 'react', level: 3, items: [{ kind: 'heart', name: 'Mai' }] }); await w.run(6); const r = w.song.running; assert.ok(r.bigDone && r.warm > 0.6 && lit() === L.length); assert.deepEqual(r.named.map((x) => x.name).sort(), ['Far Away', 'Mai', 'Tom']); const big = r.big; await w.run(3); assert.equal(w.song.running.big, big, 'once');
  await w.cmd({ action: 'react', level: 0, items: [] }); await w.run(12); assert.ok(w.song.running.warm < 0.25); await w.cmd({ action: 'stop' }); await w.run(1); asBefore(w, before, wornOf(stage.nana));
});
