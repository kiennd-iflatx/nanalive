// The pets' lab (the pug and the exotic shorthair, stage/src/home/pets): the page only sets up the light and the cells;
// the shots are asked for by the test runs through window.__lab (sheet(cells): one picture in cells, each with its own
// lens and its own step before it).
import '../live-look.js'; // FIRST: the live's colours, lights and toon shading
import * as THREE from 'three';
import { liveRenderer, liveLights } from '../live-light.js';
import { buildPet } from '../home/pets/build.js';
import { LOOKS } from '../home/pets/looks.js';
import { createAnimals } from '../home/animals.js';
import { createPets } from '../home/pets/index.js';
import { BITS, bitLength } from '../home/pets/bits.js';

const canvas = document.getElementById('view'); const labels = document.getElementById('labels');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); liveRenderer(renderer);
function world(light = 'day', ground = 0xd9d5c9) {
  const scene = new THREE.Scene(); const L = liveLights(light, { dist: 6, box: 2 }); scene.add(L.hemi, L.sun, L.sun.target); scene.background = L.sky;
  const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshToonMaterial({ color: ground })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  return { scene, L };
}
/** cells: [{ scene, sun, eye: [x, y, z], at: [x, y, z], fov, label, before() }], cols, cell size [w, h] */
function sheet(cells, { cols = 4, w = 300, h = 300 } = {}) {
  const rows = Math.ceil(cells.length / cols); renderer.setSize(cols * w, rows * h); renderer.setScissorTest(true); labels.textContent = '';
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 60);
  cells.forEach((c, i) => {
    c.before?.();
    const at = typeof c.at === 'function' ? c.at() : c.at; const eye = typeof c.eye === 'function' ? c.eye() : c.eye;
    cam.fov = c.fov || 30; cam.updateProjectionMatrix(); cam.position.set(...eye); cam.lookAt(...at);
    if (c.L) { c.L.sun.target.position.set(at[0], 0, at[2]); c.L.sun.position.copy(c.L.sun.target.position).add(_sun); }
    const x = (i % cols) * w; const y = (rows - 1 - Math.floor(i / cols)) * h;
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(c.scene, cam);
    if (c.label) { const d = document.createElement('div'); d.textContent = c.label; d.style.left = `${x + 6}px`; d.style.top = `${Math.floor(i / cols) * h + 4}px`; labels.append(d); }
  });
}
const _sun = new THREE.Vector3(28, 30, 12).normalize().multiplyScalar(6);
/** The two animals alone on flat ground, moved by hand: { scene, L, zoo, pets, cat, dog, run(sec, f): the time goes on } */
function farm({ light = 'day', ground, seed = 7, heightAt = null, her = null, hour = 12, noBits = true } = {}) {
  let k = seed; const rand = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  const { scene, L } = world(light, ground); const zoo = createAnimals({ pen: { x0: -5, x1: -1, z0: -5, z1: -1 }, yard: { x0: 0, x1: 6, z0: 0, z1: 6 }, hens: 0, rand, heightAt }); scene.add(zoo.group);
  const pets = createPets(zoo, { rand, noBits, her: () => her, hour: () => hour }); const o = { scene, L, zoo, pets, cat: zoo.cat, dog: zoo.dog, her, t: 0 };
  const still = (a, x, z, h = 0) => { a.object3d.position.set(x, heightAt ? heightAt(x, z) : 0, z); a.object3d.rotation.y = h; a.points = []; a.rest(1e6); a.hold = true; a.state = 'rest'; a.nextLick = 1e9; a.lick = 0; };
  still(zoo.cat, 3, 0); still(zoo.dog, 0, 0); o.still = still;
  o.run = (sec, f = null, dt = 1 / 60) => { for (let i = 0, n = Math.round(sec / dt); i < n; i += 1) { o.t += dt; f?.(o.t); for (const a of [zoo.dog, zoo.cat]) a.update(dt); pets.update(dt); } };
  o.run(1.5); return o;
}
window.__lab = { BITS, bitLength, farm, THREE, world, sheet, buildPet, LOOKS, renderer };
document.title = 'ready';
