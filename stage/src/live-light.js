// The live's light, as data (no side effects: the library may import it). Copied from the game:
//   game/ambience.js LOOK (the light of the day), engine/engine.js (the renderer, the sun's direction 28, 30, 12).
// The shading rules that go with it (colour management off, lights ×π, toon taming) are src/live-look.js (pages only).
import * as THREE from 'three';

export const LOOK = {
  dawn: { sky: 0xf1d3c2, sun: 0xffc896, sunI: 0.62, hemiSky: 0xffe6d2, hemiGround: 0x9a9f8c, hemiI: 0.5 },
  day: { sky: 0xe8ecd2, sun: 0xffeed8, sunI: 0.5, hemiSky: 0xf6f6ff, hemiGround: 0xe0e0d0, hemiI: 0.69 },
  warm: { sky: 0xeaeccc, sun: 0xffeacc, sunI: 0.5, hemiSky: 0xf6f6ff, hemiGround: 0xe0e0d0, hemiI: 0.69 },
  golden: { sky: 0xf4d8b0, sun: 0xffc890, sunI: 0.66, hemiSky: 0xffe4cc, hemiGround: 0xd8c8a8, hemiI: 0.78 },
  dusk: { sky: 0x8d7fae, sun: 0xff9466, sunI: 0.38, hemiSky: 0xb9a8d6, hemiGround: 0x5e6474, hemiI: 0.44 },
  night: { sky: 0x2a3658, sun: 0xa9bcff, sunI: 0.24, hemiSky: 0x7a8cc4, hemiGround: 0x343c52, hemiI: 0.36 },
};
// hours -> LOOK (the game's keys sit at points of its day phases; here on a 24 h clock)
export const DAY_KEYS = [[0, 'night'], [4.5, 'night'], [6, 'dawn'], [8, 'day'], [15, 'warm'], [17.5, 'golden'], [19, 'dusk'], [20.5, 'night'], [24, 'night']];
export const SUN_DIR = new THREE.Vector3(28, 30, 12).normalize();

// stage-fix1: the stage's own night (the game's LOOK above stays word for word): the yard at night was too dark on the
// stream to see her. The night look is lifted toward a pale blue moonlight by how deep in the night the hour is.
export const STAGE_NIGHT = { sun: 0xb8cbf4, sunI: 0.44, hemiSky: 0x8c9ed6, hemiGround: 0x4a5674, hemiI: 0.52 };
// 0 by day .. 1 at night (from dusk at 19 to full night at 20.5; back to day from 4.5 to 6)
export function nightness(h) {
  h = ((h % 24) + 24) % 24;
  if (h >= 20.5 || h < 4.5) return 1;
  if (h >= 19) return (h - 19) / 1.5;
  if (h < 6) return 1 - (h - 4.5) / 1.5;
  return 0;
}
// the look of the hour (lookAt) with the stage's night lift
export function stageLookAt(hours) {
  const d = lookAt(hours); const k = nightness(hours);
  if (k <= 0) return d;
  for (const key of ['sun', 'hemiSky', 'hemiGround']) d[key].lerp(new THREE.Color(STAGE_NIGHT[key]), k);
  d.sunI += (STAGE_NIGHT.sunI - d.sunI) * k; d.hemiI += (STAGE_NIGHT.hemiI - d.hemiI) * k;
  return d;
}

export function lookAt(hours) {
  const h = ((hours % 24) + 24) % 24;
  let i = 0;
  while (i < DAY_KEYS.length - 2 && DAY_KEYS[i + 1][0] <= h) i += 1;
  const [h0, a] = DAY_KEYS[i]; const [h1, b] = DAY_KEYS[i + 1];
  const t = (h - h0) / (h1 - h0 || 1);
  const A = LOOK[a]; const B = LOOK[b];
  const col = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t);
  return { sky: col(A.sky, B.sky), sun: col(A.sun, B.sun), hemiSky: col(A.hemiSky, B.hemiSky), hemiGround: col(A.hemiGround, B.hemiGround),
    sunI: A.sunI + (B.sunI - A.sunI) * t, hemiI: A.hemiI + (B.hemiI - A.hemiI) * t };
}

export function liveRenderer(renderer) {
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}

// The live's lights for one look ('day' by default) -> { hemi, sun, sky }; the sun at SUN_DIR × dist, shadows on
export function liveLights(name = 'day', { dist = 6, box = 2 } = {}) {
  const L = LOOK[name] || LOOK.day;
  const hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiI);
  const sun = new THREE.DirectionalLight(L.sun, L.sunI);
  sun.position.copy(SUN_DIR).multiplyScalar(dist);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -box, right: box, top: box, bottom: -box, near: 0.5, far: dist * 3 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  return { hemi, sun, sky: new THREE.Color(L.sky) };
}
