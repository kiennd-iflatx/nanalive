// The pug and the exotic shorthair (stage/src/home/pets): the shapes (no two faces in one plane), the bones, the leg IK, the four-legged
// gaits (the order the feet come down, a planted paw never slides, never under the ground), the faces, and that nothing ever snaps.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Pet, solveLeg } from '../src/home/pets/pet.js';
import { LOOKS } from '../src/home/pets/looks.js';
import { facesOf } from '../src/home/pets/geo.js';
import { POSES, FACES, FACE_NAMES, compile } from '../src/home/pets/poses.js';
import { GAITS, FEET, gaitFor } from '../src/home/pets/gaits.js';
import { BITS, bitLength } from '../src/home/pets/bits.js';
import { createPets } from '../src/home/pets/index.js';
import { createAnimals } from '../src/home/animals.js';
import { detectZFight, formatZFight } from './zfight-detect.js';

const KINDS = ['dog', 'cat']; const DT = 1 / 30;
export const seeded = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const _v = new THREE.Vector3();
/** A pet moved by hand: place(t) -> { x, z, heading }; each(t, pet) after every frame. */
function drive(kind, sec, place, each = null, { ground = () => 0, dt = DT, before = null } = {}) {
  const pet = new Pet(kind); const root = new THREE.Group(); root.add(pet.group);
  for (let i = 0; i <= Math.round(sec / dt); i += 1) {
    const t = i * dt; const f = place(t); const y = f.y ?? ground(f.x, f.z); before?.(t, pet); pet.update(dt, { x: f.x, y, z: f.z, heading: f.heading || 0, air: false, ride: !!f.ride, ground });
    pet.group.position.set(f.x, y, f.z); pet.group.rotation.y = f.heading || 0; root.updateMatrixWorld(true); each?.(t, pet);
  }
  return pet;
}
const sole = (pet, ft) => { ft.paw.getWorldPosition(_v); return { x: _v.x, y: _v.y - pet.ankle * pet.mesh.scale.y, z: _v.z }; };

test('every shape is drawn where the bones are; no two faces in one plane (no flicker)', () => {
  for (const kind of KINDS) {
    const L = LOOKS[kind]; const scene = new THREE.Scene(); const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const names = new Set(L.bones.map(([n]) => n));
    L.shapes.forEach((s, i) => {
      for (const b of typeof s.on === 'string' ? [s.on] : s.on.stops.map(([, n]) => n)) assert.ok(names.has(b), `${kind} shape ${i}: bone ${b}`);
      assert.ok(facesOf(s).every((f) => f.p.flat().every(Number.isFinite)));
      if (/lid|toy/.test(String(s.on))) return; // (the lids: only there when shut; the wool: a thing of its own)
      const k = L.palette[s.c]; const c = new THREE.Color(Array.isArray(k) ? k[0] : k);
      const size = s.box || (s.disc ? [s.disc * 1.6, s.disc * 1.6, s.depth] : [Math.max(...s.poly.map((p) => p[0])) - Math.min(...s.poly.map((p) => p[0])), Math.max(...s.poly.map((p) => p[1])) - Math.min(...s.poly.map((p) => p[1])), s.depth]);
      const g = new THREE.BoxGeometry(...size); g.deleteAttribute('uv'); const col = new Float32Array(72); for (let q = 0; q < 24; q += 1) col.set([c.r, c.g, c.b], q * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, mat); m.name = `${kind}:${i}:${s.c}`; m.position.set(...s.at);
      if (!s.box) { const cx = s.poly ? (Math.max(...s.poly.map((p) => p[0])) + Math.min(...s.poly.map((p) => p[0]))) / 2 : 0; const cy = s.poly ? (Math.max(...s.poly.map((p) => p[1])) + Math.min(...s.poly.map((p) => p[1]))) / 2 : 0; g.translate(cx, cy, s.depth / 2); }
      if (s.rot) m.rotation.set(...s.rot); scene.add(m);
    });
    assert.deepEqual(formatZFight(detectZFight(scene)), [], kind);
    const pet = new Pet(kind); const n = pet.mesh.geometry.attributes.position.count; assert.ok(n < 12000, `${kind}: ${n} vertices`);
    let meshes = 0; pet.group.traverse((o) => { if (o.isMesh) meshes += 1; }); assert.equal(meshes, 1, 'one draw call');
  }
});

test('the bones: hips, a back of three, neck, head, jaw, a tongue of two, two ears of two, eyes with lids and pupils, a tail of five, four legs of three', () => {
  for (const kind of KINDS) {
    const n = LOOKS[kind].bones.map(([b]) => b);
    for (const b of ['hips', 'spine1', 'spine2', 'chest', 'neck', 'head', 'jaw', 'tongue1', 'tongue2', 'earL1', 'earL2', 'earR1', 'earR2', 'eyeL', 'eyeR', 'pupilL', 'pupilR', 'lidUL', 'lidDR', 'browL', 'tail1', 'tail5', ...FEET.flatMap((f) => [`leg${f}`, `shin${f}`, `paw${f}`])]) assert.ok(n.includes(b), `${kind}: ${b}`);
  }
});

test('the leg IK: the ankle where it is asked, the joint bent toward the pole, both bones their length; too far: stretched, still there', () => {
  const J = new THREE.Vector3(0, 0.24, 0); const K = new THREE.Vector3(); const pole = new THREE.Vector3(0, 0, 1);
  for (const [x, y, z] of [[0, 0.045, 0], [0.03, 0.06, 0.09], [-0.02, 0.1, -0.08], [0, 0.2, 0.05]]) {
    const A = new THREE.Vector3(x, y, z); const k = solveLeg(J, A, 0.105, 0.095, pole, K); const near = (a, b, w) => assert.ok(Math.abs(a - b) < 2e-3, `${w}: ${a} ${b}`);
    near(K.distanceTo(J), 0.105 * k, 'upper'); near(K.distanceTo(A), 0.095 * k, 'lower'); assert.ok(k < 1.02);
    const mid = J.clone().lerp(A, 0.5); assert.ok(K.clone().sub(mid).dot(pole) > -1e-6, 'bent forward');
  }
  assert.ok(solveLeg(J, new THREE.Vector3(0, 0, 0.3), 0.105, 0.095, pole, K) > 1.5);
});

/** Where each paw is planted: [t, foot] of every landing, the worst slide of a standing paw, how deep any paw went. */
function watch(kind, sec, place, opts) {
  const land = []; let slide = 0; let deep = 0; let stretch = 0; const at = {}; const ground = opts?.ground || (() => 0);
  const pet = drive(kind, sec, place, (t, p) => {
    for (const ft of p.feet) {
      const s = sole(p, ft); const g = ground(s.x, s.z); if (t > 0.5) { deep = Math.max(deep, g - s.y); stretch = Math.max(stretch, ft.stretch); }
      if (ft.planted) { if (!at[ft.f]) { at[ft.f] = { x: s.x, z: s.z }; land.push([t, ft.f]); } else if (t > 0.5) { const d = Math.hypot(s.x - at[ft.f].x, s.z - at[ft.f].z); slide = Math.max(slide, d); } } else at[ft.f] = null;
    }
  }, opts);
  return { land, slide, deep, stretch, pet };
}
const straight = (v) => (t) => ({ x: 0, z: v * t, heading: 0 });
const round = (v, r) => (t) => ({ x: r - r * Math.cos((v / r) * t), z: r * Math.sin((v / r) * t), heading: (v / r) * t });

test('gaits: the feet come down in a four-legged order; a planted paw does not slide (< 1 cm; it is < 1 mm), none goes under the ground', () => {
  assert.equal(gaitFor('dog', 0.3), 'walk'); assert.equal(gaitFor('dog', 0.8), 'trot'); assert.equal(gaitFor('dog', 2), 'gallop'); assert.equal(gaitFor('cat', 0.55), 'soft'); assert.equal(gaitFor('cat', 1.8), 'gallop');
  for (const g of Object.values(GAITS)) assert.equal(new Set(FEET).size, g.off.length);
  const orders = [['dog', 0.35, 'HL,FL,HR,FR'], ['cat', 0.55, 'HL,FL,HR,FR']]; // (the walk: 4 beats, hind then the fore of the same side)
  for (const [kind, v, want] of orders) {
    const w = watch(kind, 8, straight(v)); const seq = w.land.filter(([t]) => t > 3).map(([, f]) => f); const i = seq.indexOf('HL');
    for (let k = i; k + 4 <= seq.length; k += 4) assert.equal(seq.slice(k, k + 4).join(','), want, `${kind} ${v} m/s: ${seq.join(' ')}`);
  }
  { const w = watch('dog', 6, straight(0.8)); const L = w.land.filter(([t]) => t > 2.5); const near = (a, b) => L.filter(([, f]) => f === a).every(([t]) => t > 5.7 || L.some(([u, f]) => f === b && Math.abs(u - t) < 0.07)); assert.ok(near('HL', 'FR') && near('HR', 'FL'), 'the trot: the diagonal pairs come down together'); }
  { const w = watch('dog', 6, straight(2.0)); const L = w.land.filter(([t]) => t > 2.5 && t < 5.5).map(([, f]) => f[0]).join(''); assert.match(L, /(HHFF){3}/, `the gallop: hind, hind, fore, fore (${L})`); }
  const rows = [];
  for (const kind of KINDS) for (const [name, sec, p] of [['walk', 8, straight(0.35)], ['stroll', 8, straight(0.6)], ['trot', 6, straight(1.0)], ['run', 6, straight(1.76)], ['fast', 6, straight(2.3)], ['circle', 8, round(0.7, 0.8)], ['tight run', 8, round(1.6, 1.1)]]) {
    const w = watch(kind, sec, p); rows.push(`${kind} ${name}: slide ${(w.slide * 1000).toFixed(2)} mm, under ${(w.deep * 1000).toFixed(1)} mm, leg x${w.stretch.toFixed(2)}`);
    assert.ok(w.slide < 0.001, rows.at(-1)); assert.ok(w.deep < 0.004, rows.at(-1)); 
  }
  console.log(`# ${rows.join('\n# ')}`);
});

/** The lowest point of the drawn skin (its real, skinned corners), by bone. */
function lows(pet) {
  pet.group.updateMatrixWorld(true); const m = pet.mesh; const S = m.geometry.attributes.skinIndex; m.skeleton.update(); const low = {};
  for (let i = 0; i < S.count; i += 1) { m.getVertexPosition(i, _v); _v.applyMatrix4(m.matrixWorld); const b = m.skeleton.bones[S.getX(i)].name.split(':')[1]; if (!(b in low) || _v.y < low[b]) low[b] = _v.y; }
  return low;
}
const AT = { x: 0, y: 0, z: 0, heading: 0, air: false, ground: () => 0 };

test('every pose: nothing through the ground (the fur\'s last centimetre and a hidden lower ear aside), lying is low, sitting has its rump down and its head up', () => {
  for (const kind of KINDS) for (const n of Object.keys(POSES[kind])) {
    const pet = new Pet(kind); pet.pose = n; pet.breath = 0; const air = /leap|fall|splay/.test(n); for (let i = 0; i < 90; i += 1) pet.update(DT, { ...AT, air }); const low = lows(pet);
    for (const [b, y] of Object.entries(low)) if (!/toy|ear/.test(b)) assert.ok(y > -0.016, `${kind} ${n}: ${b} ${(y * 100).toFixed(1)} cm`);
    if (/^(lie|flop|sleep)$/.test(n)) assert.ok(low.hips < 0.02 && low.chest < 0.02, `${kind} ${n} is down`);
    if (n === 'sit') assert.ok(low.hips < 0.02 && low.chest > 0.12 && low.head > 0.25, `${kind} sits`);
  }
});

test('from any pose to any other: no snap (the body < 5 cm and 0.35 rad in a frame), all faces reachable, blinking', () => {
  for (const kind of KINDS) {
    const pet = new Pet(kind); const names = Object.keys(POSES[kind]).filter((n) => !/leap|fall|splay/.test(n)); let r = seeded(5); let worst = 0; let turn = 0; const was = {}; const wq = {};
    for (let k = 0; k < 60; k += 1) {
      pet.pose = names[Math.floor(r() * names.length)]; pet.face = FACE_NAMES[k % FACE_NAMES.length];
      for (let i = 0; i < 20; i += 1) {
        pet.update(DT, AT); pet.group.updateMatrixWorld(true);
        for (const b of ['hips', 'chest', 'head']) { const o = pet.bones[b]; o.getWorldPosition(_v); if (was[b] && k) worst = Math.max(worst, _v.distanceTo(was[b])); was[b] = _v.clone(); if (wq[b] && k) turn = Math.max(turn, o.quaternion.angleTo(wq[b])); wq[b] = o.quaternion.clone(); }
      }
    }
    assert.ok(worst < 0.05, `${kind}: ${(worst * 100).toFixed(1)} cm in a frame`); assert.ok(turn < 0.35, `${kind}: ${turn.toFixed(2)} rad in a frame`);
  }
});

test('faces: the nine of the brief for both; what they do is seen: shut eyes, a wide mouth, the tongue, the look aside; the pupils follow; they blink', () => {
  for (const kind of KINDS) {
    for (const f of FACE_NAMES) assert.ok(FACES[kind][f], `${kind} ${f}`);
    const at = (face, look = null) => { const p = new Pet(kind, { rand: seeded(3) }); p.face = face; p.blinkOff = true; p.look = look; for (let i = 0; i < 40; i += 1) p.update(DT, AT); return p.bones; };
    assert.ok(at('closed').lidUL.scale.y > 0.95); assert.ok(at('neutral').lidUL.scale.y < 0.25); assert.ok(at('sulky').lidUL.scale.y > 0.35); assert.ok(at('astonished').eyeL.scale.x > 1.1); assert.ok(at('astonished').jaw.rotation.x > 0.3); assert.ok(at('blep').tongue2.scale.y > 0.7); assert.ok(at('squint').lidDL.scale.y > 0.3);
    const rest = LOOKS[kind].bones.find(([n]) => n === 'pupilL'); assert.ok(rest); assert.ok(at('sideeye').pupilR.position.x > at('neutral').pupilR.position.x + 0.008, 'the pupils aside');
    const p = new Pet(kind, { rand: seeded(3) }); p.look = { x: 2, y: 0.5, z: 0.6, fast: false }; for (let i = 0; i < 4; i += 1) p.update(DT, AT); const early = p.lookY; assert.ok(p.T[p.C.px] > 0.5, 'the eyes go first'); for (let i = 0; i < 60; i += 1) p.update(DT, AT); assert.ok(p.lookY > early + 0.3, 'then the head');
    let blinks = 0; let shut = false; const q = new Pet(kind, { rand: seeded(9) }); for (let i = 0; i < 30 * 20; i += 1) { q.update(DT, AT); const s = q.bones.lidUL.scale.y > 0.6; if (s && !shut) blinks += 1; shut = s; } assert.ok(blinks >= 3 && blinks <= 14, `${blinks} blinks in 20 s`);
  }
});

test('steps and slopes: the paws on the ground under them, the body with the slope', () => {
  const stairs = (x, z) => (z > 1 ? Math.min(0.6, Math.floor((z - 1) / 0.3) * 0.1) : 0);
  for (const kind of KINDS) { const w = watch(kind, 6, straight(0.6), { ground: stairs }); assert.ok(w.slide < 0.001 && w.deep < 0.03, `${kind}: slide ${w.slide}, under ${w.deep}`); }
  const pet = drive('dog', 4, straight(0.6), null, { ground: (x, z) => z * 0.25 }); assert.ok(pet.slope < -0.15 && pet.slope > -0.35, `nose up the slope (${pet.slope.toFixed(2)})`);
});

test('the ears and the cheeks swing after the body and come to rest; a landing squashes it and lets it go', () => {
  const pet = new Pet('dog', { rand: seeded(2) }); for (let i = 0; i < 60; i += 1) pet.update(DT, AT); pet.bump(-2.4); let lo = 0; let hi = 0; for (let i = 0; i < 20; i += 1) { pet.update(DT, AT); lo = Math.min(lo, pet.sqNow); hi = Math.max(hi, pet.sqNow); } assert.ok(lo < -0.06 && lo > -0.31 && hi > 0.01, `${lo} ${hi}`); for (let i = 0; i < 60; i += 1) pet.update(DT, AT); assert.ok(Math.abs(pet.sqNow) < 0.01);
  const run = drive('dog', 4, straight(1.8)); assert.ok(Math.abs(run.earL.v) + Math.abs(run.earR.v) > 0.1, 'the ears flap in a run');
  assert.ok(compile('cat').poses.arch && Object.values(BITS).every((b) => Object.values(b).every((x) => bitLength(x) > 1.5)));
  const zoo = createAnimals({ pen: { x0: -5, x1: -1, z0: -5, z1: -1 }, yard: { x0: 0, x1: 6, z0: 0, z1: 6 }, hens: 0, rand: seeded(3) }); const pets = createPets(zoo, { rand: seeded(4) }); let t = Infinity; for (let k = 0; k < 12; k += 1) { const t0 = process.hrtime.bigint(); for (let i = 0; i < 200; i += 1) pets.update(DT); t = Math.min(t, Number(process.hrtime.bigint() - t0) / 1e6 / 200); } // (the best of 12: the other tests run at the same time)
  assert.ok(t < 0.5, `${t.toFixed(3)} ms a frame for both`); console.log(`# both pets: ${t.toFixed(3)} ms a frame`);
});
