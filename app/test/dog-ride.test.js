// Owner 20/12: "nana có thể cưỡi chó chạy vòng vòng. cưỡi 1 đoạn chó sẽ mệt. nằm bẹt, thở phì phò. nana mắng nó …" and "cảnh chó
// mèo lâu lâu cắn nhau". On the live layout (zooHome): she walks to the dog, climbs on, it runs loops of the yard (the same act
// again rides on, never past 60 s), then slows, flops flat on its belly (panting), she gets off beside it and scolds it with
// her hands on her hips; it gets up ~20 s after the flop. The dog's body (0.42 m) never touches a standing piece of the yard,
// the furniture or another animal on its loop; her place on its back moves smoothly (no jitter). The squabble: a chase, the
// cloud (both hidden by the page), thrown apart; she runs over.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { createBodyV2, DOG } from '../src/body-v2.js';
import { zooHome } from '../src/zoo-layout.js';
import { yardTruth } from './yard-truth.js';

const RES = JSON.parse(fs.readFileSync(new URL('../game-copy/shared/game-data/resident.json', import.meta.url), 'utf8')).resident;
const distTo = (p, s) => (s.r != null ? Math.hypot(p.x - s.x, p.z - s.z) - s.r : Math.hypot(Math.max(0, s.x0 - p.x, p.x - s.x1), Math.max(0, s.z0 - p.z, p.z - s.z1)));

async function world(seed0 = 5) {
  let seed = seed0; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stage = await createStage(null, { library: false, home: zooHome(), rand });
  let t = 0; const warns = [];
  const body = createBodyV2({ stage, now: () => t, data: RES, clock: { hour: () => 10, night: () => false, weather: () => 'clear' }, brainNames: [], rand, warn: (m) => warns.push(m) });
  body.spawn('porch'); await new Promise((r) => body.run('body', { on: false }, r));
  const each = [];
  const step = async (sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); body.followRide(); for (const f of each) f(t); if (i % 30 === 0) await new Promise(setImmediate); } };
  const act = (name, sec) => new Promise((r) => body.run('act', { name, sec }, r));
  return { stage, body, step, act, each, warns, now: () => t };
}

test('the dog ride: to the dog, on its back, loops of the yard, tired -> flop (panting) -> off beside it -> scolded -> up ~20 s later; no overlap, no jitter', { timeout: 600000 }, async () => {
  const W = await world();
  const { stage, body } = W; const Z = stage.animals; const dog = Z.dog; const n = stage.nana;
  const truth = yardTruth(); const furn = stage.home.obstacles.filter((o) => !o.toggle);
  const edge = (p, o) => { const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = p.x - o.x; const dz = p.z - o.z; const u = dx * c - dz * si; const v = dx * si + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), Math.max(0, Math.abs(v) - o.d / 2)); };
  const bad = []; let runFrames = 0; const ys = []; let worstAnimal = Infinity;
  W.each.push((t) => {
    const D = body.state.dog;
    if (!(dog.ride && D && D.phase === 'run')) return;
    runFrames += 1; const p = dog.object3d.position;
    for (const s of truth) if (!s.water && distTo(p, s) < 0.42 - 0.12) { bad.push(`${s.id} ${distTo(p, s).toFixed(2)}`); break; }
    for (const o of furn) if (edge(p, o) < 0.42 - 0.12) { bad.push(`${o.id}`); break; }
    for (const a of Z.list) if (a !== dog && a.object3d.visible !== false) worstAnimal = Math.min(worstAnimal, Math.hypot(a.object3d.position.x - p.x, a.object3d.position.z - p.z) - 0.42 - (a.kind === 'cat' ? 0.22 : 0.2));
    if (ys.length < 150 && body.state.ride && body.state.dog.phase === 'run' && t - D.runStart > 2000) ys.push(n.position.y);
  });
  await W.act('life_ride_dog', 15);
  assert.equal(body.state.dog.phase, 'approach');
  await W.step(25);
  assert.equal(body.state.dog?.phase, 'run', 'on its back and running after the walk');
  assert.ok(Math.hypot(n.position.x - dog.object3d.position.x, n.position.z - dog.object3d.position.z) < 0.25, 'she sits on the dog');
  const runStart = body.state.dog.runStart;
  // the brain's next acts ride on (3 x 15 s ~ 45 s), then the scolding
  for (let k = 0; k < 2; k += 1) { await W.act('life_ride_dog', 15); await W.step(15); assert.equal(body.state.dog?.phase, 'run', `still riding after act ${k + 2}`); }
  await W.act('life_scold_dog', 8);
  const rode = (W.now() - runStart) / 1000;
  assert.ok(rode >= 30 && rode <= 60, `rode ${rode.toFixed(1)} s`);
  await W.step(0.5); assert.ok(dog.tiredT || dog.flop, 'it slows and flops');
  await W.step(2.5);
  assert.ok(dog.flop, 'flat on its belly');
  assert.equal(body.state.dog, null, 'she is off it'); assert.equal(body.state.ride, null);
  assert.ok(dog.rig.position.y < -0.2, `the belly on the ground (rig ${dog.rig.position.y.toFixed(2)})`);
  assert.ok(dog.tongue.visible, 'panting, the tongue out');
  const dd = Math.hypot(n.position.x - dog.object3d.position.x, n.position.z - dog.object3d.position.z); assert.ok(dd > 0.6 && dd < 1.5, `beside it ${dd.toFixed(2)} m`);
  await W.step(1.5); assert.equal(n.motion, 'scold_hips', `hands on hips (${n.motion})`);
  const toDog = Math.atan2(dog.object3d.position.x - n.position.x, dog.object3d.position.z - n.position.z); assert.ok(Math.abs(Math.atan2(Math.sin(toDog - n.heading), Math.cos(toDog - n.heading))) < 0.3, 'facing it');
  // heaving: the body's scale breathes
  const sc = []; for (let i = 0; i < 10; i += 1) { await W.step(0.05); sc.push(dog.body.scale.y); } assert.ok(Math.max(...sc) - Math.min(...sc) > 0.04, 'the body heaves');
  await W.step(DOG.flopSec - 6); assert.ok(dog.flop, 'still flat before ~20 s');
  await W.step(5); assert.equal(dog.flop, null, 'up again after ~20 s'); assert.ok(dog.rig.position.y > -0.05);
  // the loop: clear of every piece, of the other animals; her seat smooth
  assert.ok(runFrames > 30 * 28, `${runFrames} run frames`);
  assert.deepEqual(bad.slice(0, 10), []);
  assert.ok(worstAnimal > -0.05, `the nearest animal ${worstAnimal.toFixed(2)} m into the dog`);
  assert.ok(ys.length >= 150, `${ys.length} samples`);
  let jerk = 0; for (let i = 2; i < ys.length; i += 1) jerk = Math.max(jerk, Math.abs(ys[i] - 2 * ys[i - 1] + ys[i - 2]));
  assert.ok(jerk < 0.004, `her height's 2nd difference over 5 s ${(jerk * 1000).toFixed(2)} mm/frame²`);
  console.log(`# rode ${rode.toFixed(1)} s, laps ${'-'}, worst animal gap ${worstAnimal.toFixed(2)} m, jerk ${(jerk * 1000).toFixed(2)} mm/frame², bob ${((Math.max(...ys) - Math.min(...ys)) * 100).toFixed(1)} cm`);
});

test('the dog ride capped at 60 s; another command meanwhile: it flops at once and she stands beside it', { timeout: 300000 }, async () => {
  const W = await world(9); const { body, stage } = W; const dog = stage.animals.dog;
  await W.act('life_ride_dog', 15); await W.step(25); assert.equal(body.state.dog?.phase, 'run');
  const t0 = body.state.dog.runStart;
  let longest = 0; W.each.push(() => { if (body.state.dog?.phase === 'run' && body.state.dog.runStart === t0) longest = Math.max(longest, W.now() - t0); });
  for (let k = 0; k < 5; k += 1) { await W.act('life_ride_dog', 15); await W.step(14); }
  assert.ok(longest <= 60100 && longest > 55000, `rode ${longest} ms: never past 60 s`);
  for (let i = 0; i < 60 && (body.state.dog || dog.flop); i += 1) await W.step(1); // (it gets up)
  assert.equal(dog.flop, null);
  await W.act('life_ride_dog', 15); const ph = [];
  for (let i = 0; i < 40 && body.state.dog?.phase !== 'run'; i += 1) { await W.step(1); ph.push(body.state.dog?.phase || '-'); }
  assert.equal(body.state.dog?.phase, 'run', `${ph.join(',')} ${W.warns.slice(-3).join('|')} dog ${stage.animals.dog.state}`);
  body.run('goto', { spot: 'porch' }, () => {}); // (cut off: a walk)
  await W.step(0.3);
  assert.equal(body.state.ride, null); assert.ok(dog.flop, 'it flops at once');
  // a new ride while it lies flat: no ride (a scolding instead)
  await W.act('life_ride_dog', 10); assert.equal(body.state.dog, null); await W.step(1.5); assert.equal(stage.nana.motion, 'scold_hips');
});

test('the squabble: a chase, the cloud (brawl 3-5 s), thrown apart onto free ground; she runs over waving', { timeout: 300000 }, async () => {
  const W = await world(13); const { body, stage } = W; const Z = stage.animals; const n = stage.nana;
  await W.step(3);
  const phases = []; let waved = 0; let gapEnd = null; W.each.push(() => { if (n.motion === 'stop_fight') waved += 1; const f = Z.fight; const ph = f ? f.phase : null; if (phases.at(-1)?.[0] !== ph) { if (ph === null && phases.at(-1)?.[0] === 'apart') gapEnd = Math.hypot(Z.cat.object3d.position.x - Z.dog.object3d.position.x, Z.cat.object3d.position.z - Z.dog.object3d.position.z); phases.push([ph, W.now()]); } });
  await W.act('life_stop_fight', 10);
  // (follow-up 20/12: far from the pets she walks out to them first; the squabble starts as she gets there)
  for (let i = 0; i < 40 && body.state.fights === 0; i += 1) await W.step(1);
  assert.equal(body.state.fights, 1);
  await W.step(24);
  const names = phases.map((p) => p[0]);
  assert.deepEqual(names.filter((x) => x && x !== 'approach'), ['stare', 'chase', 'brawl', 'apart'], names.join(','));
  const brawl = (phases[names.indexOf('apart')][1] - phases[names.indexOf('brawl')][1]) / 1000;
  assert.ok(brawl >= 3 && brawl <= 5.1, `brawl ${brawl} s`);
  for (const a of [Z.cat, Z.dog]) assert.ok(!stage.nav.blocked(a.object3d.position.x, a.object3d.position.z), `${a.kind} on free ground`);
  assert.ok(gapEnd > 1.2, `apart ${gapEnd} m as the squabble ends`); // (measured as it ends: after it they wander freely again)
  assert.ok(waved > 30, `she waved at them (${waved} frames)`);
  // not while she rides the dog: no squabble starts
  await W.step(5); await W.act('life_ride_dog', 15); await W.step(25);
  assert.equal(Z.startFight(), null, 'the dog is busy');
});

// (follow-up 20/12, live: indoors / far off she came > 10 s late, the cloud over) far (> 12 m) or in the house: she walks out to
// the pets first; the squabble starts only once she is out and near, and she stands waving at them before the cloud is over.
test('the squabble waits for her: from the house (and from the far end of the yard) she walks out first; it starts within ~7 m of her (~3 s away), outdoors; she is there waving before the cloud ends', { timeout: 300000 }, async () => {
  for (const [seed, spot] of [[13, 'stove'], [17, 'bed'], [21, 'jettyEnd']]) {
    const W = await world(seed); const { body, stage } = W; const Z = stage.animals; const n = stage.nana; const H = stage.data.house;
    const inHouse = (q) => q.x > H.x0 && q.x < H.x1 && q.z > H.z0 && q.z < H.z1;
    body.run('goto', { spot }, () => {}); await W.step(1); for (let i = 0; i < 40 && body.state.walk; i += 1) await W.step(1);
    await W.step(2);
    const p0 = { x: n.position.x, z: n.position.z }; const far0 = Math.hypot(Z.dog.object3d.position.x - p0.x, Z.dog.object3d.position.z - p0.z);
    let startAt = null, startFar = null, startIn = null, brawlEnd = null, brawlAt = null, wavingAt = null, gapAtEnd = null;
    W.each.push((t) => {
      const f = Z.fight;
      if (f && startAt == null) { startAt = t; startFar = Math.hypot(Z.dog.object3d.position.x - n.position.x, Z.dog.object3d.position.z - n.position.z); startIn = inHouse(n.position); }
      if (f && f.phase === 'brawl') { if (brawlAt == null) brawlAt = t; brawlEnd = t; gapAtEnd = Math.hypot(f.x - n.position.x, f.z - n.position.z); }
      if (n.motion === 'stop_fight' && wavingAt == null) wavingAt = t;
    });
    await W.act('life_stop_fight', 12);
    await W.step(60);
    console.log(`# from ${spot} (${inHouse(p0) ? 'in the house' : 'outdoors'}, dog ${far0.toFixed(1)} m): started ${startAt == null ? '-' : ((startAt) / 1000).toFixed(1)} s, she ${startFar?.toFixed(1)} m off, ${startIn ? 'indoors' : 'outdoors'}; waving at ${wavingAt == null ? '-' : (wavingAt / 1000).toFixed(1)} s, cloud from ${brawlAt == null ? '-' : (brawlAt / 1000).toFixed(1)} s, cloud ended ${brawlEnd == null ? '-' : (brawlEnd / 1000).toFixed(1)} s, she ${gapAtEnd?.toFixed(1)} m from it`);
    assert.ok(startAt != null, `${spot}: a squabble`);
    assert.equal(startIn, false, `${spot}: it starts with her outdoors`);
    assert.ok(startFar <= 7.5, `${spot}: it starts ${startFar.toFixed(1)} m from her (she gets there in ~3 s)`);
    assert.ok(wavingAt != null && wavingAt - brawlAt <= 3000, `${spot}: waving ${((wavingAt - brawlAt) / 1000).toFixed(1)} s after the cloud came`);
    assert.ok(wavingAt != null && wavingAt <= brawlEnd, `${spot}: she waves before the cloud is over`);
    assert.ok(gapAtEnd < 3.5, `${spot}: she stands ${gapAtEnd.toFixed(1)} m from the cloud`);
  }
});
