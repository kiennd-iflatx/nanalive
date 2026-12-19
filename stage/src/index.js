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
import { lookAt as liveLookAt, liveRenderer, SUN_DIR } from './live-light.js';

export { createNana } from './nana/nana.js';
export { ACT_MAP, POSTURE_MAP, createActor } from './act-map.js';
export { CLIPS, CLIP_NAMES } from './nana/clips.js';
export { FACES } from './nana/faces.js';
export { PROPS } from './nana/props.js';
export { loadUAL, UAL_PICK } from './nana/ual.js';
export { LOOK, liveLights, liveRenderer } from './live-light.js';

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
  // the live's renderer (engine/engine.js + look.js): with colour management off, as the live (and src/live-look.js) has it
  if (renderer) { if (!THREE.ColorManagement.enabled) liveRenderer(renderer); else { renderer.shadowMap.enabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace; } }

  const scene = new THREE.Scene();
  // the live's light of the day (game/ambience.js LOOK, src/live-light.js), the sun from the live's direction
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.6);
  const sun = new THREE.DirectionalLight(0xffffff, 0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 40 });
  scene.add(hemi, sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshToonMaterial({ color: 0x8cbf5f }));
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
    const d = liveLookAt(hour);
    scene.background = d.sky;
    sun.color.copy(d.sun); sun.intensity = d.sunI;
    hemi.color.copy(d.hemiSky); hemi.groundColor.copy(d.hemiGround); hemi.intensity = d.hemiI;
    sun.position.copy(SUN_DIR).multiplyScalar(12);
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
