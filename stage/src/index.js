// stage: Nana + her home, as a library for the live app (NANA-V2-DEV §4).
// Part A (this delivery): the character, a plain ground and the light. Part B (the cottage, the garden, setCrop for real)
// comes as its own task and fills in the same object; the app's calls stay the same.
//
//   const stage = await createStage(canvasOrRenderer, { home, timeOfDay: 9.5 });
//   stage.spots  stage.setTimeOfDay(h)  stage.setCrop(bedId, i)  stage.nana  stage.update(dt)
// Extra (named in the NOP): stage.hooks / stage.addHook(name, point | Object3D) (for nana.reach), stage.scene, stage.renderer, stage.render(camera), stage.obstacles, stage.dispose(),
// stage.nana.actor (act-map.js: the brain's act names).
import * as THREE from 'three';
import { createNana } from './nana/nana.js';
import { loadUAL } from './nana/ual.js';

export { createNana } from './nana/nana.js';
export { ACT_MAP, POSTURE_MAP, createActor } from './act-map.js';
export { CLIPS, CLIP_NAMES } from './nana/clips.js';
export { FACES } from './nana/faces.js';
export { PROPS } from './nana/props.js';
export { loadUAL, UAL_PICK } from './nana/ual.js';

// Until part B: a few named places on open ground (metres; facing = heading, 0 looks toward +z)
export const DEFAULT_SPOTS = {
  door: { x: 0, z: -2, facing: 0 },
  stove: { x: -2.5, z: -3, facing: Math.PI },
  table: { x: 1.5, z: -1, facing: 0 },
  chair: { x: 1.5, z: -1.6, facing: 0 },
  bed: { x: 3, z: -3.5, facing: 0 },
  garden: { x: -2, z: 2.5, facing: 0 },
  well: { x: 3, z: 2, facing: -Math.PI / 2 },
  porch: { x: 0, z: 0, facing: 0 },
  hens: { x: -3.5, z: 1, facing: Math.PI / 2 },
};

// Light through the day: [hour, sky colour, sun colour, sun strength, ambient strength]
const DAY = [
  [0, 0x101830, 0x6a7fc0, 0.15, 0.25], [5.5, 0x2a3050, 0x8a90c0, 0.2, 0.3], [7, 0xf2b98a, 0xffc890, 0.9, 0.5],
  [10, 0xbfe3f2, 0xfff4e0, 1.5, 0.7], [16, 0xc9e6f0, 0xfff0d8, 1.4, 0.7], [18.3, 0xf0a070, 0xffb070, 0.9, 0.5],
  [19.5, 0x403a60, 0x9a8ac0, 0.3, 0.35], [24, 0x101830, 0x6a7fc0, 0.15, 0.25],
];
function dayLight(h) {
  h = ((h % 24) + 24) % 24;
  let i = 0;
  while (i < DAY.length - 2 && DAY[i + 1][0] <= h) i++;
  const [h0, s0, c0, k0, a0] = DAY[i];
  const [h1, s1, c1, k1, a1] = DAY[i + 1];
  const t = (h - h0) / (h1 - h0 || 1);
  const col = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  return { sky: col(s0, s1), sun: col(c0, c1), sunK: k0 + (k1 - k0) * t, amb: a0 + (a1 - a0) * t };
}

// canvasOrRenderer: a <canvas>, a THREE.WebGLRenderer, or null (no drawing: node tests, a renderer the app keeps)
// library: load the UAL motions (assets/ual, 7.6 MB) before returning: true (default in a browser), false, or the .glb
// as a URL / ArrayBuffer. Without it every motion is the hand-made one.
export async function createStage(canvasOrRenderer = null, { home = null, timeOfDay = 9.5, look = 'ranger', rand = Math.random, library = typeof window !== 'undefined' } = {}) {
  if (library) { try { await (library === true ? loadUAL() : loadUAL(library)); } catch (e) { console.warn('stage: UAL motions not loaded', e); } }
  let renderer = null;
  if (canvasOrRenderer && canvasOrRenderer.isWebGLRenderer) renderer = canvasOrRenderer;
  else if (canvasOrRenderer) {
    renderer = new THREE.WebGLRenderer({ canvas: canvasOrRenderer, antialias: true });
    renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  }
  if (renderer) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.ColorManagement.enabled ? THREE.SRGBColorSpace : THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; } // (the live's look turns colour management off: colours as written)

  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x7a6a50, 0.6);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40 });
  scene.add(hemi, sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x8cbf5f, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.name = 'ground';
  scene.add(ground);

  const spots = { ...DEFAULT_SPOTS, ...(home?.spots || {}) };
  const obstacles = [...(home?.obstacles || [])];
  const nana = createNana({ look, spots, obstacles, rand });
  // hooks a hand can reach for (nana.reach): name -> point or Object3D; part B adds the cottage's (pot handles, doors…)
  const hooks = { ...(home?.hooks || {}) };
  nana.hooks = hooks;
  nana.object3d.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(nana.object3d);

  const crops = {};
  let hour = timeOfDay;
  let hourTo = timeOfDay;
  let hourRate = 1;
  const applyLight = () => {
    const d = dayLight(hour);
    scene.background = d.sky;
    sun.color.copy(d.sun);
    sun.intensity = d.sunK;
    hemi.intensity = d.amb;
    const a = ((hour - 6) / 12) * Math.PI; // the sun crosses from east to west
    sun.position.set(Math.cos(a) * 10, Math.max(2, Math.sin(a) * 12), 6);
  };
  applyLight();

  const stage = {
    scene, renderer, nana, spots, obstacles, hooks,
    addHook(name, pointOrObject) { hooks[name] = pointOrObject; },
    get timeOfDay() { return hour; },
    // smooth: the light moves there over about 3 s (a jump of a whole day goes the short way round)
    setTimeOfDay(h) { hourTo = ((h % 24) + 24) % 24; hourRate = Math.max(0.5, Math.abs((((hourTo - hour) % 24) + 36) % 24 - 12) / 3); },
    setCrop(bedId, stageIndex) { crops[bedId] = stageIndex; }, // part B draws the beds; the value is kept now
    crops,
    update(dt) {
      if (hour !== hourTo) {
        const d = (((hourTo - hour) % 24) + 36) % 24 - 12; // the short way round
        hour = Math.abs(d) <= hourRate * dt + 1e-6 ? hourTo : (((hour + Math.sign(d) * hourRate * dt) % 24) + 24) % 24;
        applyLight();
      }
      nana.update(dt);
    },
    render(camera) { if (renderer) renderer.render(scene, camera); },
    dispose() { renderer?.dispose(); scene.traverse((o) => { o.geometry?.dispose?.(); }); },
  };
  return stage;
}
