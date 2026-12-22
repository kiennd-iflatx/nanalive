// The beasts' lab (stage/src/home/beasts): ?beast=hoa-long, then
//   ?sheet=all (as it opens: every face, every pose) | views (front, low, side, back) | faces | poses | sneeze (12 frames of the scene) | porch (between the pug and the cat, before the porch) | lineup (all of them in a row, the pug and the cat at the ends)
// and ?cell=<px>. A test run may call window.__lab itself. When drawn: document.title = 'sheet ready', window.__sheetReady.
import '../live-look.js'; // FIRST: the live's colours, lights and toon shading
import * as THREE from 'three';
import { liveRenderer, liveLights } from '../live-light.js';
import { createStage } from '../index.js';
import { createPets } from '../home/pets/index.js';
import { createBeast, BEASTS, POSES, FACES, FACE_NAMES, PLAYS, playLength } from '../home/beasts/index.js';

const qs = new URLSearchParams(location.search); const id = qs.get('beast') || 'hoa-long'; const DT = 1 / 60;
const canvas = document.getElementById('view'); const labels = document.getElementById('labels');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); liveRenderer(renderer);
const SUN = new THREE.Vector3(28, 30, 12).normalize().multiplyScalar(6);
const seeded = (k) => () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
/** cells: [{ scene | draw(cam), L, eye, at, fov, label, before() }] in one picture. */
function sheet(cells, { cols = 4, w = 300, h = 300 } = {}) {
  renderer.setSize(cols * w, Math.ceil(cells.length / cols) * h); renderer.setScissorTest(true); labels.textContent = ''; const H = Math.ceil(cells.length / cols) * h; const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 260);
  cells.forEach((c, i) => {
    c.before?.(); cam.fov = c.fov || 24; cam.updateProjectionMatrix(); cam.position.set(...c.eye); cam.lookAt(...c.at); cam.updateMatrixWorld(); if (c.L) { c.L.sun.target.position.set(c.at[0], 0, c.at[2]); c.L.sun.position.copy(c.L.sun.target.position).add(SUN); }
    const x = (i % cols) * w; const y = H - (Math.floor(i / cols) + 1) * h; renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); if (c.draw) c.draw(cam); else renderer.render(c.scene, cam);
    if (c.label) { const d = document.createElement('div'); d.textContent = c.label; d.style.left = `${x + 6}px`; d.style.top = `${Math.floor(i / cols) * h + 4}px`; labels.append(d); }
  });
}
/** A beast alone on flat ground: { scene, L, b, run(sec, each) } */
function alone(beast = id, { seed = 7, ground = 0x9cc44c, light = 'day' } = {}) {
  const scene = new THREE.Scene(); const L = liveLights(light, { dist: 6, box: 1.4 }); scene.add(L.hemi, L.sun, L.sun.target); scene.background = L.sky; const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshToonMaterial({ color: ground })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  const b = createBeast(beast, { rand: seeded(seed) }); scene.add(b.object3d); const o = { scene, L, b, t: 0 }; o.run = (sec, each) => { for (let i = 0, n = Math.round(sec / DT); i < n; i += 1) { o.t += DT; each?.(o.t); b.update(DT); } }; return o;
}
const VIEW = { front: { eye: [0.55, 0.62, 3.0], at: [0, 0.4, 0] }, side: { eye: [2.9, 0.6, 0.7], at: [0, 0.4, -0.05] }, back: { eye: [-1.4, 0.8, -2.7], at: [0, 0.4, -0.05] }, face: { eye: [0.45, 0.66, 2.0], at: [0, 0.52, 0.05] }, low: { eye: [1.1, 0.75, 2.7], at: [0, 0.32, 0.06] } };
const cell = (o, view, label, before, fov = 20) => ({ scene: o.scene, L: o.L, ...VIEW[view], fov, label, before });
/** One in a pose and a face, settled. */
const held = (pose, face, { view = 'front', sec = 2.2, look = null, fov, extra = {} } = {}) => { const o = alone(); return cell(o, view, `${pose} · ${face}`, () => { Object.assign(o.b.dir, { pose, face, look, still: true, ...extra }); o.run(sec); }, fov); };
const faceCells = () => { const L = BEASTS[id]; const dy = ((L.scale || 1) - 1) * L.m.H[1]; return FACE_NAMES.map((f) => { const c = held('stand', f, { view: 'face', fov: 19 }); return { ...c, eye: [c.eye[0], c.eye[1] + dy, c.eye[2]], at: [c.at[0], c.at[1] + dy, c.at[2]], label: f }; }); }; // (a smaller beast: the camera as low as his face)
const POSE_FACE = { stand: 'neutral', sit: 'happy', lie: 'sleepy', sleep: 'asleep', crouch: 'happy', leap: 'happy', wave: 'happy', hide: 'ashamed', peek: 'surprised', point: 'surprised', clap: 'happy', carry: 'proud', bottom: 'shocked', tickle: 'tickled', inhale: 'ahh', choo: 'choo', stagger: 'shocked', oops: 'ashamed', shy: 'ashamed', proud: 'proud', sob: 'crying' };
const poseCells = () => [...Object.keys(POSES(1)).map((p) => ({ ...held(p, POSE_FACE[p] || 'neutral', { view: 'low', fov: 23, extra: p === 'leap' ? { up: 0.09 } : {} }), label: p })), ...[['đi', 0.3], ['chạy', 0.9]].map(([label, v]) => { const o = alone(); return cell(o, 'side', label, () => { const p = o.b.object3d.position; p.z = -v * 1.73; o.b.dir.face = 'happy'; o.run(1.73, () => { p.z += v * DT; }); }, 23); })];
const sneezeCells = (n = 12, len = 3.6) => { const o = alone(); o.run(1); let t = 0; return Array.from({ length: n }, (_, i) => { const at = n === 12 ? [0.3, 0.62, 0.78, 1.0, 1.42, 1.54, 1.66, 1.8, 2.05, 2.35, 2.9, 4.4][i] : ((i + 0.5) * len) / n; return { scene: o.scene, L: o.L, eye: [2.05, 0.72, 2.45], at: [0, 0.38, 0.06], fov: 22, label: `${at.toFixed(2)} s`, before: () => { if (!o.b.playing) o.b.sneeze(); o.run(at - t); t = at; } }; }); };

/** Before the porch, between the pug and the cat: the real home. */
async function porch({ hour = 9.5, place = [2.6, 5.2] } = {}) {
  const rand = seeded(11); const stage = await createStage(renderer, { library: qs.get('ual') === '1', rand, timeOfDay: hour }); const pets = createPets(stage.animals, { rand, noBits: true, her: () => null, hour: () => hour }); const b = createBeast(id, { rand, ground: stage.home?.heightAt }); stage.scene.add(b.object3d);
  const [x, z] = place; const pin = (a, px, pz, h) => { a.points = []; a.rest(1e6); a.hold = true; a.state = 'rest'; a.object3d.position.set(px, a.heightAt ? a.heightAt(px, pz) : 0, pz); a.object3d.rotation.y = h; };
  const o = { stage, pets, b, x, z, run(sec) { for (let i = 0, n = Math.round(sec * 30); i < n; i += 1) { pin(stage.animals.dog, x - 0.72, z - 0.05, 0.2); pin(stage.animals.cat, x + 0.7, z - 0.05, -0.2); stage.update?.(1 / 30); pets.update(1 / 30); b.object3d.position.set(x, stage.animals.dog.heightAt ? stage.animals.dog.heightAt(x, z + 0.12) : 0, z + 0.12); b.update(1 / 30); } } }; return o;
}
/** All the beasts in a row before the porch, the pug at the left end, the cat at the right: their sizes side by side. */
async function lineup({ hour = 9.5, place = [2.6, 5.2] } = {}) {
  const rand = seeded(11); const stage = await createStage(renderer, { library: qs.get('ual') === '1', rand, timeOfDay: hour }); const pets = createPets(stage.animals, { rand, noBits: true, her: () => null, hour: () => hour }); const [x, z] = place;
  const ids = Object.keys(BEASTS); const all = ids.map((k, i) => { const b = createBeast(k, { rand: seeded(3 + i), ground: stage.home?.heightAt }); stage.scene.add(b.object3d); Object.assign(b.dir, { pose: 'stand', face: 'happy' }); return b; });
  const at = (i) => x - 1.4 + i * 0.56; const gy = (px, pz) => (stage.animals.dog.heightAt ? stage.animals.dog.heightAt(px, pz) : 0);
  const pin = (a, px, pz, h) => { a.points = []; a.rest(1e6); a.hold = true; a.state = 'rest'; a.object3d.position.set(px, a.heightAt ? a.heightAt(px, pz) : 0, pz); a.object3d.rotation.y = h; };
  for (let k = 0, n = 75; k < n; k += 1) { pin(stage.animals.dog, at(-1.4), z - 0.05, 0.25); pin(stage.animals.cat, at(ids.length + 0.4), z - 0.05, -0.25); stage.update?.(1 / 30); pets.update(1 / 30); all.forEach((b, i) => { b.object3d.position.set(at(i), gy(at(i), z + 0.12), z + 0.12); b.update(1 / 30); }); }
  return { stage, x: x + 0.05, z };
}
const porchCell = (o, { eye = [0.1, 0.85, 3.4], at = [0, 0.42, 0], fov = 30, label, before } = {}) => ({ eye: [o.x + eye[0], eye[1], o.z + eye[2]], at: [o.x + at[0], at[1], o.z + at[2]], fov, label, before, draw: (cam) => o.stage.render(cam, null) });

window.__lab = { THREE, renderer, sheet, alone, held, cell, VIEW, faceCells, poseCells, sneezeCells, porch, porchCell, createBeast, BEASTS, POSES, FACES, FACE_NAMES, PLAYS, playLength };
const px = Number(qs.get('cell') || 260); const which = qs.get('sheet') || 'all';
(async () => {
  if (which === 'views') sheet(['front', 'low', 'side', 'back'].map((v) => held(qs.get('pose') || 'stand', qs.get('face') || 'happy', { view: v, fov: 21 })), { cols: 4, w: px, h: px }); // (as the picture's three views)
  else if (which === 'faces') sheet(faceCells(), { cols: 4, w: px, h: px }); else if (which === 'poses') sheet(poseCells(), { cols: 6, w: px, h: px }); else if (which === 'sneeze') sheet(sneezeCells(), { cols: 6, w: px, h: px });
  else if (which === 'lineup') { const o = await lineup({ hour: Number(qs.get('time') || 9.5) }); sheet([porchCell(o, { eye: [0.0, 0.95, 4.6], at: [0, 0.36, 0], fov: 36 })], { cols: 1, w: px * 4, h: px * 2 }); }
  else if (which === 'porch') { const o = await porch({ hour: Number(qs.get('time') || 9.5) }); Object.assign(o.b.dir, { pose: qs.get('pose') || 'shy', face: qs.get('face') || 'ashamed' }); o.run(2.5); sheet([porchCell(o)], { cols: 1, w: px * 3, h: px * 2 }); } else if (which !== 'none') sheet([...faceCells(), ...poseCells()], { cols: 7, w: px, h: px });
  document.title = 'sheet ready'; window.__sheetReady = true;
})().catch((e) => { console.error(e); document.title = `error: ${e.message}`; });
