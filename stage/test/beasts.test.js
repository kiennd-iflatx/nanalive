// The legendary baby beasts (stage/src/home/beasts): the shapes, the shared skeleton, every pose with every face (nothing under the
// ground, nothing torn off, nothing sunk into another), no snap, the feet that do not slide, the sneeze and its fire, what it costs, and
// that nothing of it reaches the live page unless it is asked for.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createBeast, BEASTS, POSES, FACES, FACE_NAMES, PLAYS, playLength, CHANNELS } from '../src/home/beasts/index.js';
import { facesOf } from '../src/home/pets/geo.js';
import { Pet } from '../src/home/pets/pet.js';
import { detectZFight, formatZFight } from './zfight-detect.js';

const IDS = Object.keys(BEASTS); const DT = 1 / 30; const _v = new THREE.Vector3(); const seeded = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const make = (id, o = {}) => createBeast(id, { rand: seeded(3), ...o }); const run = (b, sec, dt = DT, each = null) => { for (let i = 0, n = Math.round(sec / dt); i < n; i += 1) { b.update(dt); each?.(i * dt); } };
const POSE_NAMES = Object.keys(POSES(1)); const AIR = /leap|choo/;
/** The drawn corners now, in the beast's space, by shape: [{ i, s, bone, p: [[x, y, z]…] }]. */
function drawn(b) {
  b.object3d.updateMatrixWorld(true); const mesh = b.rig.mesh; mesh.skeleton.update(); const S = mesh.geometry.attributes.skinIndex; let at = 0;
  return b.look.shapes.map((s, i) => { const n = facesOf(s).reduce((k, f) => k + f.p.length, 0); const p = []; for (let k = at; k < at + n; k += 1) { mesh.getVertexPosition(k, _v); _v.applyMatrix4(mesh.matrixWorld); p.push([_v.x, _v.y, _v.z]); } const bone = mesh.skeleton.bones[S.getX(at)].name.split(':')[1]; at += n; return { i, s, bone, p }; });
}
/** How deep a point is in a drawn box (0: outside): the box taken to its bone's own space. */
const into = (b, s, bone, inv = new Map()) => { const B = b.rig.bones[bone]; const M = new THREE.Matrix4().makeTranslation(...b.rig.rest[bone].map((x) => -x)).premultiply(B.matrixWorld); if (s.rot) M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...s.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...s.rot)), new THREE.Vector3(1, 1, 1))); else M.multiply(new THREE.Matrix4().makeTranslation(...s.at)); M.invert(); return (p) => { _v.set(...p).applyMatrix4(M); return Math.max(0, Math.min(s.box[0] / 2 - Math.abs(_v.x), s.box[1] / 2 - Math.abs(_v.y), s.box[2] / 2 - Math.abs(_v.z))); }; };

test('the shapes: every one on a bone that is there, no two faces in one plane, one draw call, at most 24000 corners (a pet: 12000); the joints of the brief', () => {
  for (const id of IDS) {
    const L = BEASTS[id]; const names = new Set(L.bones.map(([n]) => n)); const scene = new THREE.Scene(); const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const n of ['hips', 'spine', 'chest', 'neck', 'head', 'jaw', 'snout', ...['L', 'R'].flatMap((s) => [`brow${s}`, `lidU${s}`, `lidD${s}`, `pupil${s}`, `arm${s}`, `fore${s}`, `hand${s}`, `fing${s}3`, `leg${s}`, `shin${s}`, `foot${s}`, ...(L.m.wing || id === 'hoa-long' ? [`wing${s}1`, `wing${s}2`] : [])]), 'tail1', 'tail2', 'tail3', 'tail4']) assert.ok(names.has(n), `${id}: ${n}`); // (wings and ears: only who has them; the dragon must)
    if (L.m.ear || id === 'hoa-long') for (const n of ['earL1', 'earL2', 'earR1', 'earR2']) assert.ok(names.has(n), `${id}: ${n}`);
    L.shapes.forEach((s, i) => {
      for (const n of typeof s.on === 'string' ? [s.on] : s.on.stops.map(([, x]) => x)) assert.ok(names.has(n), `${id} shape ${i}: bone ${n}`); assert.ok(facesOf(s).every((f) => f.p.flat().every(Number.isFinite)), `${id} shape ${i}`);
      if (!s.box || /lid|flush|heart|tear|drop|maw/.test(String(s.on))) return; // (what is only there at times)
      const k = L.palette[s.c]; const c = new THREE.Color(Array.isArray(k) ? k[0] : k); const g = new THREE.BoxGeometry(...s.box); g.deleteAttribute('uv'); const col = new Float32Array(72); for (let q = 0; q < 24; q += 1) col.set([c.r, c.g, c.b], q * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const m = new THREE.Mesh(g, mat); m.name = `${id}:${i}:${s.on}:${s.c}`; m.position.set(...s.at); if (s.rot) m.rotation.set(...s.rot); scene.add(m);
    });
    assert.deepEqual(formatZFight(detectZFight(scene)), [], id); const b = make(id); const n = b.rig.mesh.geometry.attributes.position.count; assert.ok(n < 24000, `${id}: ${n} corners`); let meshes = 0; b.object3d.traverse((o) => { if (o.isMesh) meshes += 1; }); let pug = 0; new Pet('dog').group.traverse((o) => { if (o.isMesh) pug += 1; }); assert.equal(meshes, pug, 'one draw call, as the pug'); console.log(`# ${id}: ${n} corners, ${L.bones.length} bones, ${meshes} mesh`); b.dispose();
  }
});

test('every pose with every face: nothing under the ground, nothing torn off, no hand in the head or the belly', () => {
  for (const id of IDS) {
    let under = 0; let deep = 0; let arm = 0; let leg = 0; let gap = 0; let where = ''; let whereA = ''; let whereG = ''; const L = BEASTS[id]; const solid = L.shapes.map((s, i) => [s, i]).filter(([s]) => s.box && (/^(head|snout)$/.test(s.on) || (typeof s.on !== 'string' && s.on.axis === 'y' && s.box[0] > 0.1)) && Math.min(...s.box) > 0.06);
    const pairs = [['head', 'chest'], ['snout', 'head'], ['handL', 'foreL'], ['handR', 'foreR'], ['footL', 'shinL'], ['footR', 'shinR'], ['shinL', 'legL'], ['shinR', 'legR'], ['legL', 'hips'], ['legR', 'hips'], ['armL', 'chest'], ['armR', 'chest'], ['tail1', 'hips'], ['tail2', 'tail1'], ['tail3', 'tail2'], ['tail4', 'tail3'], ['tail5', 'tail4'], ['wingL2', 'wingL1'], ['wingR2', 'wingR1'], ['wingL1', 'chest'], ['wingR1', 'chest'], ...(L.m.chains || []).flatMap((c) => c.points.slice(2).map((_, i) => [`${c.id}${i + 2}`, `${c.id}${i + 1}`])), ...(L.m.heads || []).flatMap((h) => [[`${h.id}_head`, 'chest'], [`${h.id}_snout`, `${h.id}_head`]])].filter(([x, y]) => [x, y].every((n) => L.shapes.some((s) => (typeof s.on === 'string' ? s.on === n : s.on.stops.some(([, b]) => b === n))))); // (only the parts this one has)
    for (const pose of POSE_NAMES) for (const face of pose === 'stand' ? Object.keys(FACES) : ['neutral', 'choo', 'shocked', 'crying']) {
      const b = make(id); Object.assign(b.dir, { pose, face, still: true, breath: 0, up: AIR.test(pose) ? 0.15 : 0 }); run(b, 2.5); const D = drawn(b); const tag = `${pose}/${face}`;
      for (const d of D) { if (/^(tear|drop|heart|lid|flush|maw)/.test(d.bone)) continue; for (const p of d.p) if (-p[1] > under) { under = -p[1]; where = `${tag} ${d.bone}`; } }
      for (const A of b.rig.arms) if (A.stretch > arm) { arm = A.stretch; whereA = tag; } for (const f of b.rig.feet) leg = Math.max(leg, f.stretch);
      const hands = D.filter((d) => /^(hand|fing)/.test(d.bone)); for (const [s, i] of solid) { const bone = typeof s.on === 'string' ? s.on : s.at[1] > 0.29 ? 'chest' : s.at[1] > 0.2 ? 'spine' : 'hips'; const f = into(b, s, bone); for (const h of hands) for (const p of h.p) { const k = f(p); if (k > deep) { deep = k; whereG = `${tag} ${h.bone} in ${bone} ${i}`; } } }
      // two parts that meet: some drawn corner of the one is nearer to the other's than 2.6 cm (they overlap at rest)
      const by = (n) => D.filter((d) => (typeof d.s.on === 'string' ? d.s.on === n : d.s.on.stops.some(([, x]) => x === n))).flatMap((d) => d.p); for (const [x, y] of pairs) { const P = by(x); const Q = by(y); let near = 9; for (const p of P) for (const q of Q) { const k = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]); if (k < near) near = k; if (near < 0.02) break; } if (near > gap) { gap = near; if (near > 0.045) assert.fail(`${tag}: ${x} off ${y}: ${(near * 1000).toFixed(0)} mm`); } }
      b.dispose();
    }
    console.log(`# ${id}: under the ground ${(under * 1000).toFixed(1)} mm (${where}), a hand in a body ${(deep * 1000).toFixed(1)} mm (${whereG}), arm x${arm.toFixed(2)} (${whereA}), leg x${leg.toFixed(2)}, parts apart ${(gap * 1000).toFixed(0)} mm at most`);
    assert.ok(under < 0.016, where); assert.ok(deep < 0.02, whereG); assert.ok(arm < 1.4, whereA); assert.ok(leg < 1.3);
  }
});

test('lying is low, sitting has the rump down and the head up; he is about as high as the pug (a little higher: the dragon) or smaller (look.scale)', () => {
  for (const id of IDS) {
    const low = (pose) => { const b = make(id); Object.assign(b.dir, { pose, still: true, breath: 0 }); run(b, 2.5); const o = {}; let top = 0; for (const d of drawn(b)) for (const p of d.p) { o[d.bone] = Math.min(o[d.bone] ?? 9, p[1]); top = Math.max(top, p[1]); } o.top = top; return o; };
    assert.ok(low('sit').hips < 0.03 && low('sit').head > (BEASTS[id].sitHead || 0.2) * (BEASTS[id].scale || 1)); for (const p of ['lie', 'sleep']) assert.ok(low(p).hips < 0.03 && low(p).jaw < (BEASTS[id].lowJaw || 0.05), p); /* (lowJaw: a mouth in the middle of a big head, as the kraken's) */ const t = low('stand').top; console.log(`# ${id}: ${t.toFixed(2)} m high (the pug: 0.69)`); assert.ok(t > 0.42 && t < 0.85);
  }
});

test('from any pose to any other, any face: no snap (body < 5 cm, 0.35 rad; a hand < 7 cm in a frame)', () => {
  for (const id of IDS) {
    const b = make(id); const r = seeded(5); const names = POSE_NAMES.filter((n) => !AIR.test(n)); let worst = 0; let hand = 0; let turn = 0; const was = {}; const wq = {}; let at = '';
    for (let k = 0; k < 90; k += 1) {
      b.dir.pose = names[Math.floor(r() * names.length)]; b.dir.face = FACE_NAMES[k % FACE_NAMES.length]; run(b, 0.7, DT, () => { b.object3d.updateMatrixWorld(true);
        for (const n of ['hips', 'chest', 'head', 'handL', 'handR', 'footL', 'footR', 'tail5'].filter((x) => b.rig.bones[x])) { const o = b.rig.bones[n]; o.getWorldPosition(_v); if (was[n] && k) { const d = _v.distanceTo(was[n]); if (/hand|foot|tail/.test(n)) { if (d > hand) { hand = d; at = `${n} -> ${b.dir.pose}`; } } else worst = Math.max(worst, d); } was[n] = _v.clone(); if (/hips|chest|head/.test(n)) { if (wq[n] && k) turn = Math.max(turn, o.quaternion.angleTo(wq[n])); wq[n] = o.quaternion.clone(); } } });
    }
    console.log(`# ${id}: body ${(worst * 100).toFixed(1)} cm, ${turn.toFixed(2)} rad, hands and feet ${(hand * 100).toFixed(1)} cm (${at}) in a frame at most`); assert.ok(worst < 0.05 && turn < 0.35 && hand < 0.07);
  }
});

test('walking and running: a planted foot does not slide (< 1 mm), none under the ground, one foot after the other; he walks carrying', () => {
  for (const id of IDS) for (const [name, sec, v, r] of [['walk', 8, 0.25, 0], ['stroll', 8, 0.42, 0], ['run', 6, 0.9, 0], ['round', 8, 0.4, 0.6]]) {
    const b = make(id); const at = [null, null]; let slide = 0; let deep = 0; let stretch = 0; const land = []; const o = b.object3d; if (name === 'stroll') b.dir.pose = 'carry';
    run(b, sec, DT, (t) => {
      o.updateMatrixWorld(true); for (const f of b.rig.feet) { f.paw.getWorldPosition(_v); const y = _v.y - b.rig.ankle * b.rig.mesh.scale.y * (b.look.scale || 1); if (t > 0.6) { deep = Math.max(deep, -y); stretch = Math.max(stretch, f.stretch); } if (f.planted) { if (!at[f.i]) { at[f.i] = { x: _v.x, z: _v.z }; land.push(f.i); } else if (t > 0.6) slide = Math.max(slide, Math.hypot(_v.x - at[f.i].x, _v.z - at[f.i].z)); } else at[f.i] = null; }
      const u = t + DT; if (r) { o.position.set(r - r * Math.cos((v / r) * u), 0, r * Math.sin((v / r) * u)); o.rotation.y = (v / r) * u; } else o.position.z = v * u;
    });
    console.log(`# ${id} ${name}: slide ${(slide * 1000).toFixed(2)} mm, under ${(deep * 1000).toFixed(1)} mm, leg x${stretch.toFixed(2)}, ${land.length} steps`); assert.ok(slide < 0.001); assert.ok(deep < 0.004); assert.ok(land.length > sec * 1.6); for (let i = 4; i < land.length; i += 1) assert.notEqual(land[i], land[i - 1]);
  }
});

test('faces: what each one does is seen; he blinks; his eyes go before his head', () => {
  for (const id of IDS) {
    for (const f of FACE_NAMES) assert.ok(FACES[f], f); const at = (face) => { const b = make(id); Object.assign(b.dir, { face, still: true }); run(b, 1.5); return b.rig.bones; };
    assert.ok(at('asleep').lidUL.scale.y > 0.95); assert.ok(at('neutral').lidUL.scale.y < 0.1); assert.ok(at('ashamed').tearL.scale.y > 0.9 && at('ashamed').flushL.scale.x > 0.9 && at('neutral').flushL.scale.x < 0.01); assert.ok(at('inlove').heartL.scale.x > 0.9 && at('inlove').pupilL.scale.x < 0.05); assert.ok(at('shocked').maw.scale.y > 0.4); assert.ok(at('angry').browL.rotation.z > 0.4 && at('ashamed').browL.rotation.z < -0.1); assert.ok(at('sly').pupilL.position.x > 0.007);
    for (const h of BEASTS[id].m.heads || []) { const B = at('asleep'); assert.ok(B[`${h.id}_lidUL`].scale.y > 0.95 && at('inlove')[`${h.id}_heartL`].scale.x > 0.9, `${id} ${h.id}: the same face`); const t = make(id); const q = []; for (let k = 0; k < 3; k += 1) { run(t, 0.7); q.push(t.rig.bones[`${h.id}_head`].quaternion.clone()); } assert.ok(q[0].angleTo(q[1]) + q[1].angleTo(q[2]) > 0.02, `${id} ${h.id}: alive of its own`); } // (more heads)
    for (const c of BEASTS[id].m.chains || []) { const t = make(id); const q = []; for (let k = 0; k < 3; k += 1) { run(t, 0.6); q.push(t.rig.bones[`${c.id}2`].quaternion.clone()); } assert.ok(q[0].angleTo(q[1]) + q[1].angleTo(q[2]) > 0.02, `${id} ${c.id}: it sways`); } // (more tails)
    const b = make(id); b.dir.look = { x: 1.5, y: 0.5, z: 0.6 }; run(b, 0.13); assert.ok(b.rig.P[CHANNELS.indexOf('px')] > 0.4 && b.rig.lookY < 0.6, 'the eyes first'); run(b, 2); assert.ok(b.rig.lookY > 0.9, 'then the head');
    const c = make(id); let n = 0; let shut = false; run(c, 20, DT, () => { const s = c.rig.bones.lidUL.scale.y > 0.6; if (s && !shut) n += 1; shut = s; }); assert.ok(n >= 3 && n <= 14, `${n} blinks in 20 s`);
  }
});

test('the sneeze: tickle, ah, ah, AHH, CHOO with its fire, thrown back, hands on the mouth, wet eyes within 3 s; 2-3 draw calls more while it burns (squares, glow, soft smoke), all gone after', () => {
  for (const id of IDS) {
    const heard = []; const b = make(id, { said: (n) => heard.push(n) }); const scene = new THREE.Scene(); scene.add(b.object3d); run(b, 1); const count = () => { let n = 0; let lights = 0; b.object3d.traverse((o) => { if (o.isMesh && o.visible) n += 1; if (o.isLight) lights += 1; }); assert.equal(lights, 0); return n; }; const base = count(); let most = 0; let burnt = 0; let shame = null; let worst = 0; let was = null; let t = 0; let cubes = 0;
    const len = b.sneeze(); while (b.playing) { b.update(DT); t += DT; most = Math.max(most, count()); if (b.fire.burning) { burnt += DT; b.object3d.traverse((o) => { if (o.isInstancedMesh) cubes = Math.max(cubes, o.count); }); } b.object3d.updateMatrixWorld(true); b.rig.bones.hips.getWorldPosition(_v); if (was) worst = Math.max(worst, _v.distanceTo(was)); was = _v.clone();
      if (shame == null && b.rig.pose === 'oops' && b.rig.bones.tearL.scale.y > 0.8 && b.rig.bones.flushL.scale.x > 0.8) { const h = ['handL', 'handR'].map((n) => b.rig.bones[n].getWorldPosition(new THREE.Vector3())); const m = new THREE.Vector3(...b.look.mouthAt.map((x, i) => x - b.rig.rest.head[i])); b.rig.bones.head.localToWorld(m); if (h.every((p) => p.distanceTo(m) < 0.13)) shame = t; } }
    assert.deepEqual(heard, ['tickle', 'ah', 'ah', 'ahh', 'choo', 'end']); assert.ok(most - base >= 2 && most - base <= 3, `${most - base} draw calls more`); assert.equal(count(), base, 'nothing left'); assert.ok(burnt > 0.8 && burnt < 1.5); assert.ok(shame && shame < 3.05, `ashamed at ${shame}`); assert.ok(b.back > 0.15, 'thrown back'); assert.ok(worst < 0.07, `${(worst * 100).toFixed(1)} cm in a frame`); assert.ok(cubes < 320, `${cubes} squares`);
    console.log(`# ${id}: ashamed ${shame.toFixed(2)} s after the first tickle, the scene ${len.toFixed(1)} s, the fire ${burnt.toFixed(2)} s, ${cubes} squares, body ${(worst * 100).toFixed(1)} cm in a frame`); run(b, 4); assert.equal(b.back, 0, 'back at his place'); b.dispose(); assert.equal(scene.children.length, 0);
    for (const [n, list] of Object.entries(PLAYS)) { assert.ok(playLength(list) > 1); for (const s of list) { assert.ok(POSE_NAMES.includes(s.pose), `${n}: ${s.pose}`); assert.ok(FACES[s.face], `${n}: ${s.face}`); } const c = make(id); c.play(n, { hold: true }); run(c, playLength(list) + 1); assert.equal(c.playing, n, 'held in its last moment'); c.stop(); }
  }
});

test('what it costs: an update under 0.2 ms, also while it burns', () => {
  for (const id of IDS) for (const burning of [false, true]) { const b = make(id); b.dir.pose = 'wave'; run(b, 1); let t = Infinity; for (let k = 0; k < 14; k += 1) { if (burning) b.fire.puff({ x: 0, y: 0.4, z: 0.3 }, { x: 0, y: 0, z: 1 }); const n = burning ? 30 : 200; const t0 = process.hrtime.bigint(); for (let i = 0; i < n; i += 1) b.update(DT); t = Math.min(t, Number(process.hrtime.bigint() - t0) / 1e6 / n); } console.log(`# ${id}${burning ? ', burning' : ''}: ${t.toFixed(3)} ms a frame`); assert.ok(t < 0.2, `${t.toFixed(3)} ms`); }
});

test('the live page loads no beast by itself: no file it imports brings one in; the one door (loadBeasts, a file loaded on demand) is opened by nobody but the clips', () => {
  const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '..', '..'); const seen = new Set(); const walk = (f) => { if (seen.has(f) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return; seen.add(f); for (const [, a, b] of fs.readFileSync(f, 'utf8').matchAll(/(?:import|export)\b[^;'"]*?from\s*['"](\.[^'"]+)['"]|import\s*['"](\.[^'"]+)['"]/g)) { const p = path.resolve(path.dirname(f), a || b); walk(p); walk(`${p}.js`); } };
  for (const f of ['stage/src/index.js', 'app/src/main-v2.js', 'app/src/main.js']) walk(path.join(root, f)); assert.ok(seen.size > 60, `${seen.size} files read`); assert.ok([...seen].some((f) => f.includes('/home/pets/'))); assert.deepEqual([...seen].filter((f) => f.includes('/beasts/')), []); assert.equal([...seen].reduce((n, f) => n + (fs.readFileSync(f, 'utf8').match(/loadBeasts\s*\(/g) || []).length, 0), 0, 'nobody calls it'); console.log(`# ${seen.size} files of the live read, none of them a beast's`);
});
