/**
 * Orbit preview. One camera placement: yaw 0 and polar π/2 puts the camera
 * on −z, in front of a model that faces −z. Drag and the turntable both
 * write `yaw` / `polar`; nothing else builds a view direction.
 */
import '@zoo/engine/look.js';
import * as THREE from 'three';
import { kit } from '@zoo/engine/kit.js';
import { oldLook } from '@zoo/engine/look.js';
import { modelFromPack } from './build-model.js';

const MODELS = [
  { id: 'nana.skin', label: 'Skin', button: 'm-skin' },
  { id: 'nana', label: 'Nana', button: 'm-nana' },
  { id: 'nana.gemini', label: 'Gemini', button: 'm-gemini' },
];
const DAY = 0xffffff;
const NIGHT = 0x9eb0cc;
const HOME = { yaw: 0.45, polar: 1.15, dist: 2.7 };

const status = document.getElementById('status');
const renderer = oldLook(new THREE.WebGLRenderer({ antialias: true, alpha: false }));
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdce5ef);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9fae94, 0.62);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff6e6, 0.95);
sun.position.set(-4, 8, -3);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 40);
const target = new THREE.Vector3(0, 0.55, 0);
const state = { ...HOME, turn: false, night: false, model: 'nana.skin' };

const grassMat = kit.toonMat({ color: 0x8cc24e });
const grass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 1.8), grassMat);
grass.position.y = -0.04;
grass.receiveShadow = true;
scene.add(grass);

let mesh = null;
let made = null;

/** Camera offset from the look-at target. yaw 0, polar π/2 → (0, 0, −dist). */
function cameraOffset(yaw, polar, dist) {
  return new THREE.Vector3(
    dist * Math.sin(polar) * Math.sin(yaw),
    dist * Math.cos(polar),
    -dist * Math.sin(polar) * Math.cos(yaw),
  );
}

function placeCamera() {
  camera.position.copy(target).add(cameraOffset(state.yaw, state.polar, state.dist));
  camera.up.set(0, 1, 0);
  camera.lookAt(target);
}

function applyTint() {
  const night = state.night;
  scene.background.setHex(night ? 0x1c2433 : 0xdce5ef);
  grassMat.color.setHex(night ? 0x3d5c32 : 0x8cc24e);
  const unlit = !!(made && made.material.userData.unlit);
  if (unlit) {
    made.material.color.setHex(night ? NIGHT : DAY);
    hemi.intensity = 0.62;
    sun.intensity = 0.95;
  } else {
    if (made) made.material.color.setHex(DAY);
    hemi.intensity = night ? 0.18 : 0.62;
    sun.intensity = night ? 0.22 : 0.95;
  }
}

function refreshHud() {
  const tint = state.night ? 'đêm' : 'ngày';
  const tris = made ? made.triangles : 0;
  const boxes = made ? made.boxes : 0;
  status.textContent = `${state.model} · ${boxes} hộp · ${tris} tam giác · ${tint}`;
  document.getElementById('turn').textContent = state.turn ? 'Xoay tự động: bật' : 'Xoay tự động: tắt';
  document.getElementById('turn').classList.toggle('on', state.turn);
  document.getElementById('tint').textContent = state.night ? 'Đêm' : 'Ngày';
  document.getElementById('tint').classList.toggle('on', state.night);
  for (const item of MODELS) {
    document.getElementById(item.button).classList.toggle('on', item.id === state.model);
  }
  const off = cameraOffset(0, Math.PI / 2, state.dist);
  window.__preview = {
    ready: !!made,
    model: state.model,
    triangles: tris,
    boxes,
    tint: state.night ? 'night' : 'day',
    turntable: state.turn,
    unlit: !!(made && made.material.userData.unlit),
    yaw: state.yaw,
    polar: state.polar,
    dist: state.dist,
    // yaw 0 on the horizon is in front (−z). cameraZ is the camera after placeCamera.
    frontOffsetZ: off.z,
    cameraZ: camera.position.z,
    targetZ: target.z,
  };
}

async function loadModel(id) {
  const pack = await fetch(`/pack/${id}.json`).then((r) => {
    if (!r.ok) throw new Error(`${id} ${r.status}`);
    return r.json();
  });
  const next = await modelFromPack(pack, THREE, (props) => kit.toonMat(props), '');
  if (mesh) scene.remove(mesh);
  mesh = next.mesh;
  made = next;
  scene.add(mesh);
  const box = new THREE.Box3().setFromObject(mesh);
  box.getCenter(target);
  target.y = Math.max(0.4, target.y);
  state.model = id;
  applyTint();
  placeCamera();
  refreshHud();
}

document.getElementById('turn').addEventListener('click', () => {
  state.turn = !state.turn;
  refreshHud();
});
document.getElementById('tint').addEventListener('click', () => {
  state.night = !state.night;
  applyTint();
  refreshHud();
});
document.getElementById('reset').addEventListener('click', () => {
  state.yaw = HOME.yaw;
  state.polar = HOME.polar;
  state.dist = HOME.dist;
  state.turn = false;
  placeCamera();
  refreshHud();
});
for (const item of MODELS) {
  document.getElementById(item.button).addEventListener('click', () => {
    loadModel(item.id).catch((err) => {
      status.textContent = err.message;
      console.error(err);
    });
  });
}

const canvas = renderer.domElement;
let dragging = false;
let lastX = 0;
let lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', () => { dragging = false; });
canvas.addEventListener('pointercancel', () => { dragging = false; });
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  state.yaw -= dx * 0.01;
  state.polar = Math.min(1.45, Math.max(0.25, state.polar + dy * 0.008));
  placeCamera();
  refreshHud();
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.dist = Math.min(8, Math.max(0.7, state.dist * Math.exp(e.deltaY * 0.001)));
  placeCamera();
  refreshHud();
}, { passive: false });

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.turn && !dragging) {
    state.yaw += dt * 0.55;
    placeCamera();
    if (window.__preview) {
      window.__preview.yaw = state.yaw;
      window.__preview.cameraZ = camera.position.z;
      window.__preview.targetZ = target.z;
    }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

loadModel('nana.skin').catch((err) => {
  status.textContent = err.message;
  window.__preview = { ready: false, error: String(err) };
  console.error(err);
});
requestAnimationFrame(frame);
