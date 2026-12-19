import '@zoo/engine/look.js';
import * as THREE from 'three';
import { kit } from '@zoo/engine/kit.js';
import { oldLook } from '@zoo/engine/look.js';
import { modelFromPack } from './build-model.js';

const q = new URLSearchParams(location.search);
const shot = q.get('shot') === '1';
const sceneMode = q.get('scene') === '1';
const modelName = q.get('model') || 'nana';
const viewName = q.get('view') || (sceneMode ? 'iso' : 'front');
const faceId = q.get('face') || '';
const bg = q.get('bg');

const hud = document.getElementById('hud');
if (shot) hud.style.display = 'none';

const renderer = oldLook(new THREE.WebGLRenderer({ antialias: true, alpha: false }));
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(bg ? parseInt(bg, 16) : 0xdce5ef);

// Daylight, the same numbers as game/ambience.js LOOK.day and engine.js.
const hemi = new THREE.HemisphereLight(0xffffff, 0x9fae94, 0.62);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff6e6, 0.95);
sun.position.set(-18, 40, -6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.015;
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
scene.add(sun, sun.target);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -30, 80);
const root = new THREE.Group();
scene.add(root);

const NAMES = ['nana', 'hen', 'shiba', 'bed', 'stove'];

function grass() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(8, 0.08, 8), kit.mat(0x8cc24e));
  m.position.y = -0.04;
  m.receiveShadow = true;
  m.castShadow = false;
  scene.add(m);
}

/** Game orbit: engine.js orbitPosition. polar 0.97 is the ortho tilt. yaw π·3/4 puts the camera on +x, −z. */
function orbitPosition(target, yaw, polar, d) {
  return new THREE.Vector3(
    target.x + d * Math.sin(polar) * Math.sin(yaw),
    target.y + d * Math.cos(polar),
    target.z + d * Math.sin(polar) * Math.cos(yaw));
}

function viewPose(name, target) {
  const y = target.y;
  if (name === 'front') return { pos: new THREE.Vector3(target.x, y, target.z - 4), target };
  if (name === 'back') return { pos: new THREE.Vector3(target.x, y, target.z + 4), target };
  if (name === 'side') return { pos: new THREE.Vector3(target.x - 4, y, target.z), target };
  if (name === 'three-quarter') return { pos: new THREE.Vector3(target.x - 2.6, y + 0.15, target.z - 2.6), target };
  const polar = 0.97, yaw = Math.PI * 0.75, dist = sceneMode ? 9 : 4;
  return { pos: orbitPosition(target, yaw, polar, dist), target };
}

function frameOrtho(object, pose) {
  camera.position.copy(pose.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(pose.target);
  camera.updateMatrixWorld();
  const box = new THREE.Box3().setFromObject(object);
  const inv = camera.matrixWorldInverse;
  let maxX = 0.2, maxY = 0.2;
  const c = new THREE.Vector3();
  const xs = [box.min.x, box.max.x], ys = [box.min.y, box.max.y], zs = [box.min.z, box.max.z];
  for (const x of xs) for (const y of ys) for (const z of zs) {
    c.set(x, y, z).applyMatrix4(inv);
    maxX = Math.max(maxX, Math.abs(c.x));
    maxY = Math.max(maxY, Math.abs(c.y));
  }
  const aspect = window.innerWidth / window.innerHeight;
  const pad = 1.08;
  const halfH = Math.max(maxY, maxX / aspect) * pad;
  camera.left = -halfH * aspect; camera.right = halfH * aspect;
  camera.top = halfH; camera.bottom = -halfH;
  camera.near = -40; camera.far = 80;
  camera.updateProjectionMatrix();
  sun.position.set(pose.target.x - 18, 40, pose.target.z - 6);
  sun.target.position.copy(pose.target);
  sun.target.updateMatrixWorld();
  const sc = sun.shadow.camera;
  sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6;
  sc.updateProjectionMatrix();
}

/** Nose (−z) is in front of the tail (+z) on the front camera, and on the left in the side camera. */
function frameOk(view) {
  const ndc = (x, y, z) => new THREE.Vector3(x, y, z).project(camera);
  const nose = ndc(0, 0.8, -1), tail = ndc(0, 0.8, 1);
  if (view === 'front') return nose.z < tail.z;
  if (view === 'back') return tail.z < nose.z;
  if (view === 'side') return nose.x < tail.x;
  if (view === 'three-quarter') return nose.z < tail.z;
  return true;
}

function contentRect(object) {
  const box = new THREE.Box3().setFromObject(object);
  const xs = [box.min.x, box.max.x], ys = [box.min.y, box.max.y], zs = [box.min.z, box.max.z];
  let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
  const p = new THREE.Vector3();
  const w = window.innerWidth, h = window.innerHeight;
  for (const x of xs) for (const y of ys) for (const z of zs) {
    p.set(x, y, z).project(camera);
    const sx = (p.x * 0.5 + 0.5) * w, sy = (-p.y * 0.5 + 0.5) * h;
    l = Math.min(l, sx); r = Math.max(r, sx);
    t = Math.min(t, sy); b = Math.max(b, sy);
  }
  return { l, t, r, b, w, h };
}

const built = {};

async function loadOne(name, position, yaw) {
  const pack = await fetch(`/pack/${name}.json`).then((r) => {
    if (!r.ok) throw new Error(`${name} ${r.status}`);
    return r.json();
  });
  const made = await modelFromPack(pack, THREE, (props) => kit.toonMat(props), name === 'nana' ? faceId : '');
  made.mesh.position.set(position[0], position[1], position[2]);
  if (yaw) made.mesh.rotation.y = yaw;
  root.add(made.mesh);
  built[name] = made;
  return made;
}

async function boot() {
  try {
    if (sceneMode) {
      grass();
      await loadOne('nana', [0, 0, 0.55], 0.15);
      await loadOne('hen', [-1.25, 0, -0.05], 0.35);
      await loadOne('shiba', [1.2, 0, 0.15], -0.45);
      await loadOne('bed', [-0.35, 0, -1.65], 0.15);
      await loadOne('stove', [1.45, 0, -1.45], -0.2);
      const target = new THREE.Vector3(0.15, 0.45, -0.35);
      frameOrtho(root, viewPose('iso', target));
    } else {
      const made = await loadOne(modelName, [0, 0, 0], 0);
      const box = new THREE.Box3().setFromObject(made.mesh);
      const target = box.getCenter(new THREE.Vector3());
      frameOrtho(made.mesh, viewPose(viewName, target));
    }
    renderer.info.reset();
    renderer.render(scene, camera);
    const calls = renderer.info.render.calls;
    const tris = Object.values(built).map((b) => `${b.mesh.name} ${b.triangles}`).join(' · ');
    const ok = frameOk(viewName);
    const lines = sceneMode
      ? NAMES.map((n) => `${n}: ${built[n].triangles} tris, ${built[n].boxes} boxes`)
      : [`${modelName} / ${viewName}`, `${built[modelName].triangles} triangles`, `${calls} draw calls (shadows on)`, frameOk(viewName) ? 'frame ok' : 'FRAME MISMATCH'];
    hud.innerHTML = lines.join('<br>');
    const focus = sceneMode ? root : built[modelName].mesh;
    window.__shot = {
      scene: sceneMode,
      model: modelName,
      view: viewName,
      triangles: sceneMode ? Object.fromEntries(NAMES.map((n) => [n, built[n].triangles])) : built[modelName].triangles,
      boxes: sceneMode ? Object.fromEntries(NAMES.map((n) => [n, built[n].boxes])) : built[modelName].boxes,
      drawCalls: calls,
      frameOk: ok,
      rect: contentRect(focus),
      label: tris,
    };
  } catch (err) {
    hud.style.display = 'block';
    hud.textContent = err.stack || err.message;
    window.__shot = { error: String(err) };
    console.error(err);
  }
}

boot();
if (!shot) {
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (window.__shot && !window.__shot.error) location.reload();
  });
}
