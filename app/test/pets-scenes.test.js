// The new pets (stage/src/home/pets) in every scene that uses the cat and the dog, on the live layout: the swap flag; the ride (her seat on
// the pug's back, her hands on its ears' roots), petting, the bed, the roof, the butterfly's chase, the squabble with its fly-out, the flop
// after the ride, the pets' dance, a bit; and through all of it: no snap, no paw under the floor, a planted paw where it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import './node-vite/dom-stub.mjs';
import { register } from 'node:module';

register('./node-vite/hooks.mjs', import.meta.url);
const THREE = await import('three');
const { gameLooks, PETS_LOOK } = await import('../src/zoo-world.js');
const { animalIds } = await import('../src/ui-names.js');
const { zooHome } = await import('../src/zoo-layout.js');
const { createStage } = await import('../../stage/src/index.js');
const { createAnimals } = await import('../../stage/src/home/animals.js');
const { createBodyV2 } = await import('../src/body-v2.js');
const RES = JSON.parse(fs.readFileSync(new URL('../game-copy/shared/game-data/resident.json', import.meta.url), 'utf8')).resident;
const _v = new THREE.Vector3(); const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const meshes = (o) => { let n = 0; o.traverse((m) => { let on = m.isMesh; for (let q = m; q && on; q = q.parent) if (!q.visible) on = false; if (on && !(m.boundingSphere && m.boundingSphere.center.y < -1e8)) n += 1; }); return n; };

test('the flag: the new pets by default, one draw call each; ?pets=old (look: old): the game\'s models as before; the hens the same in both', () => {
  assert.equal(PETS_LOOK, 'new');
  const zoo = () => createAnimals({ pen: { x0: -5, x1: -1, z0: -5, z1: -1 }, yard: { x0: 0, x1: 6, z0: 0, z1: 6 }, rand: rnd(3) });
  const a = zoo(); const run = gameLooks(a, { rand: rnd(4) }); assert.ok(run.pets && run.pets.dog && run.pets.cat); run(1 / 30);
  for (const k of ['dog', 'cat']) { assert.equal(meshes(a[k].object3d), 1, k); assert.ok(a[k].object3d.getObjectByName(k === 'dog' ? 'pet:pug' : 'pet:cat')); }
  const b = zoo(); const old = gameLooks(b, { look: 'old' }); assert.equal(old.pets, null); old(1 / 30); assert.ok(!b.dog.object3d.getObjectByName('pet:pug')); assert.equal(meshes(b.dog.object3d), 1);
  assert.equal(meshes(a.hens[0].object3d), meshes(b.hens[0].object3d));
  const ids = animalIds({ stageAnimals: a }); assert.ok(ids.find((x) => x.id === 'dog').top > 0.7, 'the name over its head'); assert.equal(animalIds({ stageAnimals: b }).find((x) => x.id === 'dog').top, undefined);
});

async function world(seed, { hour = 10 } = {}) {
  const rand = rnd(seed); const stage = await createStage(null, { library: false, home: zooHome(), rand, timeOfDay: hour }); let t = 0;
  const body = createBodyV2({ stage, now: () => t, data: RES, clock: { hour: () => hour, night: () => false, weather: () => 'clear' }, brainNames: [], rand, warn: () => {} });
  body.spawn('porch'); await new Promise((r) => body.run('body', { on: false }, r));
  const Z = stage.animals; const her = { x: 0, y: 0, z: 0, act: '' };
  const looks = gameLooks(Z, { rand: rnd(seed + 1), hour: () => hour, her: () => { const p = stage.nana.position; her.x = p.x; her.y = p.y; her.z = p.z; her.act = stage.nana.actor.current || ''; return her; } }); const pets = looks.pets;
  const stats = { slide: 0, under: 0, snap: 0, snapAt: '', turn: 0, turnAt: '', nan: 0 }; const mem = new Map(); const each = [];
  const step = async (sec) => {
    for (let i = 0; i < Math.round(sec * 30); i += 1) {
      t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); looks(1 / 30); body.followRide(); for (const f of each) f(t);
      for (const k of ['cat', 'dog']) {
        const a = Z[k]; const P = pets[k]; a.object3d.updateWorldMatrix(true, true); const M = mem.get(k) || {}; mem.set(k, M); const what = `${k} ${a.state} ${P.pose}/${P.face} ${pets.actors[k].bit?.name || ''} t${(t / 1000).toFixed(1)}`;
        // (its body, through the whole scene: from frame to frame no part goes farther than something running does)
        const jumpOf = Math.hypot(a.pos.x - (M.px ?? a.pos.x), a.pos.z - (M.pz ?? a.pos.z)); const lift = Math.abs(a.pos.y - (M.py ?? a.pos.y)); M.px = a.pos.x; M.pz = a.pos.z; M.py = a.pos.y;
        for (const b of ['hips', 'chest', 'head']) {
          P.bones[b].getWorldPosition(_v); if (!Number.isFinite(_v.x + _v.y + _v.z)) stats.nan += 1; const m = M[b];
          if (m && !(jumpOf > 1.5 || lift > 0.45) && a.state !== 'fly') { const d = Math.hypot(_v.x - m[0], _v.y - m[1], _v.z - m[2]); if (d > stats.snap) { stats.snap = d; stats.snapAt = `${b} ${what}`; } } M[b] = [_v.x, _v.y, _v.z];
        }
        for (const ft of P.feet) {
          ft.paw.getWorldPosition(_v); const y = _v.y - P.ankle * P.mesh.scale.y; const g = pets.actors[k].f.ground(_v.x, _v.z);
          if (ft.planted && !P.up) { stats.under = Math.max(stats.under, g - y); const m = M[ft.f]; if (m) stats.slide = Math.max(stats.slide, Math.hypot(_v.x - m[0], _v.z - m[1])); M[ft.f] = M[ft.f] || [_v.x, _v.z]; if (jumpOf > 1.5) M[ft.f] = [_v.x, _v.z]; } else M[ft.f] = null;
        }
      }
      if (i % 30 === 0) await new Promise(setImmediate);
    }
  };
  const act = (name, sec) => new Promise((r) => body.run('act', { name, sec }, r));
  const put = (a, x, z, h = 0) => { a.object3d.position.set(x, stage.home.heightAt(x, z), z); a.object3d.rotation.y = h; a.points = []; a.onArrive = null; a.rest(1e5); a.hold = true; a.decideAt = a.t + 9000; a.nextLick = 1e9; a.lick = 0; };
  return { stage, body, Z, pets, stats, step, act, put, each, nana: stage.nana };
}
const smooth = (W, what, snap = 0.16) => { const s = W.stats; assert.equal(s.nan, 0); assert.ok(s.snap < snap, `${what}: ${(s.snap * 100).toFixed(1)} cm in a frame (${s.snapAt})`); assert.ok(s.slide < 0.01, `${what}: a planted paw slid ${(s.slide * 1000).toFixed(1)} mm`); assert.ok(s.under < 0.01, `${what}: a paw ${(s.under * 1000).toFixed(1)} mm under the ground`); };

test('two minutes of their own life in the yard: walks, rests, bits; smooth, no paw slides or sinks', { timeout: 600000 }, async () => {
  const W = await world(5); const seen = new Set(); W.each.push(() => { for (const k of ['cat', 'dog']) { seen.add(`${k}:${W.pets[k].moving ? 'go' : W.pets[k].pose}`); if (W.pets.actors[k].bit) seen.add(`${k}:bit`); } });
  await W.step(120); smooth(W, 'their own life'); console.log(`# slide ${(W.stats.slide * 1000).toFixed(2)} mm, under ${(W.stats.under * 1000).toFixed(1)} mm, most in a frame ${(W.stats.snap * 100).toFixed(1)} cm (${W.stats.snapAt}); ${[...seen].join(' ')}`);
  assert.ok(seen.has('dog:go') && seen.has('cat:go') && (seen.has('dog:sit') || seen.has('dog:lie')));
});

test('the ride: her seat on the pug\'s low back, the hands at its ears, smooth; the flop with the tongue out, then up again', { timeout: 600000 }, async () => {
  const W = await world(5); const { body, Z, nana, pets } = W; const ys = []; let gap = 0; let hands = 0; let n = 0;
  W.each.push(() => { if (body.state.dog?.phase !== 'run') return; n += 1; ys.push(nana.position.y); Z.dog.mount.getWorldPosition(_v); gap = Math.max(gap, _v.distanceTo(nana.position)); Z.dog.grips[0].at.getWorldPosition(_v); hands = Math.max(hands, _v.distanceTo(nana.position)); });
  await W.act('life_ride_dog', 15); await W.step(25); assert.equal(body.state.dog?.phase, 'run'); assert.ok(n > 100);
  assert.ok(gap < 0.02, `she is where the seat is (${gap})`); assert.ok(hands < 1.0, `the ears within her reach (${hands.toFixed(2)})`);
  const top = nana.position.y + 0.24; assert.ok(top > 0.28 && top < 0.42, `a low back: ${top.toFixed(2)} m`);
  let jerk = 0; const L = ys.slice(60); for (let i = 2; i < L.length; i += 1) jerk = Math.max(jerk, Math.abs(L[i] - 2 * L[i - 1] + L[i - 2])); assert.ok(jerk < 0.004, `her height's 2nd difference ${(jerk * 1000).toFixed(2)} mm/frame²`);
  assert.equal(pets.dog.gait, 'gallop');
  await W.act('life_scold_dog', 8); await W.step(4); assert.ok(Z.dog.flop); assert.equal(pets.dog.pose, 'flop'); assert.equal(pets.dog.face, 'pant'); assert.ok(pets.dog.bones.tongue2.scale.y > 0.9, 'the tongue out');
  pets.dog.bones.hips.getWorldPosition(_v); assert.ok(_v.y - W.stage.home.heightAt(_v.x, _v.z) < 0.16, 'flat on its belly'); await W.step(20); assert.equal(Z.dog.flop, null); assert.notEqual(pets.dog.pose, 'flop'); smooth(W, 'the ride');
});

test('the squabble: the arched cat and the growling pug, the chase, thrown apart head over heels and landing the right way up, dizzy', { timeout: 600000 }, async () => {
  const W = await world(13); const { Z, pets } = W; W.put(Z.dog, 1.2, 6.2); W.put(Z.cat, -0.7, 6.4); await W.step(1); Z.dog.wait = Z.cat.wait = 1; assert.ok(Z.startFight({ brawlSec: 3, chaseSec: 2, stareSec: 2 }));
  const got = { arch: 0, growl: 0, tumble: 0, dizzy: 0 }; W.each.push(() => { if (pets.cat.pose === 'arch') got.arch += 1; if (pets.dog.pose === 'growl') got.growl += 1; if (Math.abs(pets.cat.tumble) > 2.5) got.tumble += 1; if (pets.cat.face === 'dizzy') got.dizzy += 1; });
  await W.step(16); for (const [k, v] of Object.entries(got)) assert.ok(v > 1, `${k}: ${v} frames`); assert.equal(Z.fight, null); assert.equal(pets.cat.mesh.rotation.x, 0); smooth(W, 'the squabble', 0.3);
});

test('petted: it sits, leans to her, the eyes shut; feeding: the head down; the bed: curled asleep on the blanket, the head up when it answers; the roof: wide-eyed, on the roof', { timeout: 600000 }, async () => {
  const W = await world(9); const { Z, pets, nana, stage } = W;
  nana.position.set(-0.2, 0, 6.2); nana.heading = 1.57; W.put(Z.dog, 0.85, 6.2, -1.57); W.put(Z.cat, -4, 8); Object.defineProperty(nana.actor, 'current', { configurable: true, get: () => W.hers || null, set() {} });
  W.hers = 'life_hug_pet'; await W.step(2); assert.equal(pets.dog.pose, 'petted'); assert.equal(pets.dog.face, 'squint'); assert.notEqual(pets.cat.pose, 'petted', 'only the one by her'); assert.ok(pets.dog.bones.lidUL.scale.y > 0.45);
  W.hers = 'life_pour_honey'; await W.step(1.5); assert.equal(pets.dog.pose, 'eat'); W.hers = null;
  const t = Z.bed.top(); const c = Z.cat; c.object3d.position.set(t.x, t.y, t.z); c.perch = () => Z.bed.top().y; c.rest(1e9, true); c.hold = true; nana.bed = { phase: 'in', spot: 'bed' }; W.pets.actors.cat.step(1 / 30, { zoo: Z, cat: W.pets.actors.cat, dog: W.pets.actors.dog, her: null }); await W.step(3);
  assert.equal(pets.cat.pose, 'sleep'); assert.equal(pets.cat.face, 'closed'); pets.cat.bones.pawFL.getWorldPosition(_v); assert.ok(_v.y > t.y - 0.01, 'on the blanket, not under it');
  const y0 = pets.cat.bones.head.getWorldPosition(_v).y; pets.perk(3); await W.step(1); assert.ok(pets.cat.bones.head.getWorldPosition(_v).y > y0 + 0.05, 'its head up'); nana.bed = null; c.perch = null;
  for (let i = 0; i < 45; i += 1) { c.object3d.position.set(3.2, 3.4, 1); c.state = 'rest'; c.wait = 1e9; c.hold = true; c.lying = false; W.pets.update(1 / 30); } assert.equal(pets.cat.face, 'astonished'); pets.cat.group.updateWorldMatrix(true, true); pets.cat.bones.pawFL.getWorldPosition(_v); assert.ok(Math.abs(_v.y - 3.4) < 0.1, 'its paws on the roof'); assert.ok(stage);
});

test('the bits: each plays through and gives the pet back; one is dropped at once when it has to go; the pug\'s sneeze makes the cat jump', { timeout: 600000 }, async () => {
  const { BITS, bitLength } = await import('../../stage/src/home/pets/bits.js'); const n = Object.values(BITS).reduce((s, b) => s + Object.keys(b).length, 0); assert.ok(n >= 8);
  const W = await world(21); const { Z, pets } = W; W.put(Z.dog, 0.6, 6.4); W.put(Z.cat, -1.2, 6.4); await W.step(3); pets.actors.dog.quiet = pets.actors.cat.quiet = 1e9; // (none of its own meanwhile)
  for (const k of ['dog', 'cat']) for (const [name, b] of Object.entries(BITS[k])) { assert.ok(bitLength(b) >= 1.9 && bitLength(b) <= 8, `${name} ${bitLength(b)} s`); assert.ok(pets.play(k, name)); await W.step(bitLength(b) + 1.2); assert.equal(pets.actors[k].bit, null, name); assert.ok(Math.abs(pets.actors[k].spin) < 0.01, `${name}: facing its own way again`); }
  smooth(W, 'the bits', 0.2);
  W.put(Z.dog, 0.6, 6.4); W.put(Z.cat, -1.2, 6.4); await W.step(3); pets.actors.cat.lastBit = null; pets.play('dog', 'sneeze'); let startled = false; W.each.push(() => { if (pets.actors.cat.bit?.name === 'startle') startled = true; }); await W.step(3); assert.ok(startled, 'the cat jumps');
  pets.actors.dog.play('nod'); await W.step(1); Z.dog.goTo(2, 8); await W.step(0.5); assert.equal(pets.actors.dog.bit, null, 'called away: no more joke');
});

test('the two at the same place: drawn side by side, no head in the other; far apart: each where its animal is', () => {
  const zoo = createAnimals({ pen: { x0: -5, x1: -1, z0: -5, z1: -1 }, yard: { x0: 0, x1: 6, z0: 0, z1: 6 }, hens: 0, rand: rnd(3) }); const run = gameLooks(zoo, { rand: rnd(4) }); const at = (a, x, z) => { a.object3d.position.set(x, 0, z); a.rest(1e5); };
  const gap = () => { zoo.group.updateMatrixWorld(true); const p = run.pets.dog.group.getWorldPosition(new THREE.Vector3()); return p.distanceTo(run.pets.cat.group.getWorldPosition(_v)); };
  at(zoo.dog, 3, 3); at(zoo.cat, 3.2, 3.1); for (let i = 0; i < 90; i += 1) run(1 / 30); assert.ok(gap() > 0.68, `${gap().toFixed(2)} m`); at(zoo.cat, 5, 5); for (let i = 0; i < 90; i += 1) run(1 / 30); assert.ok(Math.abs(gap() - Math.hypot(2, 2)) < 0.02);
});

test('far off or out of the picture: fewer frames of it; ridden: every one', () => {
  const zoo = createAnimals({ pen: { x0: -5, x1: -1, z0: -5, z1: -1 }, yard: { x0: 0, x1: 6, z0: 0, z1: 6 }, hens: 0, rand: rnd(3) }); const run = gameLooks(zoo, { rand: rnd(4) }); const P = run.pets.dog; const cam = new THREE.PerspectiveCamera(40, 1.7, 0.1, 100);
  const count = (z, look) => { cam.position.set(zoo.dog.pos.x, 1, zoo.dog.pos.z + z); cam.lookAt(zoo.dog.pos.x, look, zoo.dog.pos.z); if (look > 50) cam.lookAt(zoo.dog.pos.x, 1, zoo.dog.pos.z + z * 2); cam.updateMatrixWorld(true); let n = 0; const u = P.update; P.update = function (...a) { n += 1; return u.apply(this, a); }; for (let i = 0; i < 60; i += 1) run(1 / 60, cam); P.update = u; return n; };
  assert.equal(count(4, 0.3), 60); assert.ok(count(25, 0.3) <= 21); assert.ok(count(4, 99) <= 31, 'behind the lens');
});
