/**
 * The live's rain (owner 21/12: "Ko thấy hạt mưa"): streaks with a real width, splashes where they land (ground, paths,
 * roofs), round rings on the stream and the pond. Numbers: LIVE_RAIN in ./live-look.js.
 *
 *   createRainSim({ cfg, topAt, waters, dry, rand })   the drops, no drawing (node tests run it): world-space drops that keep
 *       their place while the camera moves (the game's precip-wrap.js), each stopped by the highest thing under the sky at
 *       its place (topAt), never inside a `dry` box (the house, the porch)
 *   bakeTops(renderer, scene, area, hide)   that "highest thing" as a picture from above, read back once
 *   createLiveRain({ ... })   the sim drawn: three instanced quads (drops facing the lens along their fall, splashes, rings)
 */
import * as THREE from 'three';
import { RING_GLSL } from '../../stage/src/home/puddles.js';
import { wrapNear } from '../game-copy/client/src/game/precip-wrap.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
/** Picture height the pixel sizes are meant for. */
export const PICTURE_H = 1440;

/** Width (px of a 1440-line picture) a drop of `layer` is drawn with at `depth` m for a lens of `fov` degrees (the shader's rule). */
export function dropWidthPx(layer, depth, fov) {
  const px = layer.widthM * PICTURE_H / (2 * Math.tan(fov * Math.PI / 360) * depth);
  return Math.min(layer.maxPx, Math.max(layer.minPx, px));
}

/** Is a point under one of the dry roofs? */
export const inDry = (dry, x, y, z) => dry.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.top);

export function createRainSim({ cfg, topAt = () => 0, waters = [], dry = [], rand = Math.random }) {
  const layers = cfg.layers.map((L) => {
    const cap = Math.ceil(L.n * cfg.stormN), pos = new Float32Array(cap * 4); // x, y, z of the drop's head; shown 0 / 1
    const speed = new Float32Array(cap), wet = new Uint8Array(cap);
    for (let i = 0; i < cap; i++) { pos[i * 4] = (rand() - 0.5) * L.box; pos[i * 4 + 1] = rand() * L.height; pos[i * 4 + 2] = (rand() - 0.5) * L.box; speed[i] = 0.88 + rand() * 0.24; }
    return { L, cap, pos, speed, wet, count: 0 };
  });
  const S = cfg.splash, R = cfg.ring;
  const pool = (n) => ({ n, data: new Float32Array(n * 4), seed: new Float32Array(n), life: new Float32Array(n), top: 0, next: 0 }); // x, y, z, age 0..1 (>= 1: free)
  const splashes = pool(S.max), rings = pool(R.max);
  for (const p of [splashes, rings]) for (let i = 0; i < p.n; i++) p.data[i * 4 + 3] = 2;
  const vel = { x: 0, y: -cfg.fall, z: 0 };
  let ringDue = 0;
  const isWater = (x, z) => waters.some((w) => x > w[0] && x < w[2] && z > w[1] && z < w[3]);
  function put(p, x, y, z, life) {
    for (let k = 0; k < p.n; k++) {
      const i = (p.next + k) % p.n;
      if (p.data[i * 4 + 3] < 1) continue;
      p.data.set([x, y, z, 0], i * 4); p.seed[i] = rand(); p.life[i] = life * (0.8 + rand() * 0.4); p.next = i + 1;
      return;
    }
  }
  function age(p, dt) { for (let i = 0; i < p.n; i++) if (p.data[i * 4 + 3] < 1) p.data[i * 4 + 3] += dt / p.life[i]; }

  /** One frame. cam: the lens; dir: where it looks (unit); k: intensity 0..1; storm 0..1; wind 0..1. */
  function step(dt, { cam, dir, k, storm = 0, wind = 0 }) {
    age(splashes, dt); age(rings, dt);
    const slant = cfg.slant + cfg.windSlant * clamp01(wind) + cfg.stormSlant * storm;
    vel.x = cfg.fall * slant * 0.94; vel.z = cfg.fall * slant * 0.35; vel.y = -cfg.fall; // (the wind blows from the hills to the pond: stage/home/weather.js)
    const h = Math.hypot(dir.x, dir.z) || 1e-6;
    layers.forEach((Y, li) => {
      const { L, pos, speed, wet } = Y;
      Y.count = k <= 0.01 ? 0 : Math.min(Y.cap, Math.round(L.n * (cfg.lightN + (1 - cfg.lightN) * k) * Math.min(1, k * 4) * (1 + (cfg.stormN - 1) * storm)));
      const cx = cam.x + dir.x * L.ahead, cz = cam.z + dir.z * L.ahead, cy = Math.max(cam.y + dir.y * L.ahead, L.height / 2 - 1.5);
      for (let i = 0; i < Y.count; i++) {
        const o = i * 4, v = speed[i] * dt;
        let x = pos[o] + vel.x * v, y = pos[o + 1] + vel.y * v, z = pos[o + 2] + vel.z * v;
        const y1 = wrapNear(y, cy, L.height);
        if (Math.abs(y1 - y) > 1e-3) { x = cx + (rand() - 0.5) * L.box; z = cz + (rand() - 0.5) * L.box; wet[i] = 0; y = y1; }
        const x1 = wrapNear(x, cx, L.box), z1 = wrapNear(z, cz, L.box);
        if (Math.abs(x1 - x) > 1e-3 || Math.abs(z1 - z) > 1e-3) { wet[i] = 0; x = x1; z = z1; }
        const top = topAt(x, z), free = y > top && !inDry(dry, x, y, z);
        // it was falling and has just met the ground, a path or a roof (not the side of a thing: the wind blew it in there)
        if (!free && wet[i] && top - y < cfg.fall * 0.06 + 0.1 && !inDry(dry, x, top - 0.01, z)) {
          const d = Math.hypot(x - cam.x, top - cam.y, z - cam.z);
          if (isWater(x, z) && top < 0.08) { if (d < R.far && rand() < R.share) put(rings, x, top, z, R.life); }
          else if (d < S.far && rand() < S.share[li]) put(splashes, x, top, z, S.life);
        }
        wet[i] = free ? 1 : 0;
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; pos[o + 3] = free ? 1 : 0;
      }
    });
    // more rings on the water in sight (the drops alone are too few for a stream)
    ringDue += k > 0.02 ? dt * R.perSec * k * (1 + storm * 0.6) : 0;
    for (; ringDue >= 1; ringDue -= 1) {
      const r = 3 + Math.sqrt(rand()) * 30, a = (rand() - 0.5) * 1.5, c = Math.cos(a), s = Math.sin(a);
      const x = cam.x + (dir.x / h * c - dir.z / h * s) * r, z = cam.z + (dir.z / h * c + dir.x / h * s) * r;
      if (!isWater(x, z)) continue;
      const top = topAt(x, z); if (top < 0.08) put(rings, x, top, z, R.life);
    }
  }
  return { layers, splashes, rings, vel, step };
}

/** The highest drawn thing at every place of `area` { x0, z0, x1, z1 } (metres), as a function (x, z) -> y. `hide`: objects left out. */
export function bakeTops(renderer, scene, area, hide = [], N = 1024) {
  const w = area.x1 - area.x0, d = area.z1 - area.z0;
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, 1, 80);
  cam.position.set((area.x0 + area.x1) / 2, 60, (area.z0 + area.z1) / 2); cam.up.set(0, 0, -1); cam.lookAt(cam.position.x, 0, cam.position.z);
  const rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying float vTop; void main() { vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; vTop = p.y; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'varying float vTop; void main() { gl_FragColor = vec4(vTop, 0.0, 0.0, 1.0); }',
  });
  const was = hide.filter(Boolean).map((o) => [o, o.visible]), bg = scene.background, om = scene.overrideMaterial, fog = scene.fog, rt0 = renderer.getRenderTarget();
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.autoUpdate;
  const buf = new Float32Array(N * N * 4);
  try {
    for (const [o] of was) o.visible = false;
    scene.background = null; scene.fog = null; scene.overrideMaterial = mat; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf);
  } finally {
    for (const [o, v] of was) o.visible = v;
    scene.background = bg; scene.fog = fog; scene.overrideMaterial = om; renderer.shadowMap.autoUpdate = sh;
    renderer.setRenderTarget(rt0); renderer.setClearColor(cc, ca); rt.dispose(); mat.dispose();
  }
  const top = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) top[i] = buf[i * 4 + 3] > 0 ? buf[i * 4] : -1;
  return (x, z) => { // (row 0 is the picture's bottom: +z)
    const c = Math.floor((x - area.x0) / w * N), r = Math.floor((area.z1 - z) / d * N);
    return c < 0 || r < 0 || c >= N || r >= N ? -0.6 : top[r * N + c];
  };
}

/* ── Drawing ── */
// a view into the house (its roof or walls cut away for the lens): no drop is drawn over the room, wherever it falls
const DRY_VIEW = `
uniform float uCut; uniform vec3 uHouse0, uHouse1;
bool overRoom(vec3 wp) {
  if (uCut < 0.5) return false;
  vec3 d = wp - cameraPosition; vec3 a = (uHouse0 - cameraPosition) / d, b = (uHouse1 - cameraPosition) / d;
  vec3 lo = min(a, b), hi = max(a, b); float t0 = max(lo.x, max(lo.y, lo.z)), t1 = min(hi.x, min(hi.y, hi.z));
  return t1 > max(t0, 0.0) && t1 > 1.0;
}`;
const DROP_VS = `
attribute vec4 aDrop;
uniform vec3 uDir; uniform float uLen, uMinLen, uMaxLen, uWidth, uMinPx, uMaxPx; uniform vec2 uNear, uFar;
varying vec2 vUv; varying float vA; varying vec3 vWp;
void main() {
  vUv = uv;
  vec4 h = viewMatrix * vec4(aDrop.xyz, 1.0);
  float depth = -h.z;
  vA = aDrop.w * smoothstep(uNear.x, uNear.y, depth) * (1.0 - smoothstep(uFar.x, uFar.y, depth));
  if (vA <= 0.003) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float px = 2.0 * depth / (projectionMatrix[1][1] * ${PICTURE_H}.0); // metres a picture pixel covers at the drop
  float len = clamp(uLen, uMinLen * px, uMaxLen * px);
  vec3 tailW = aDrop.xyz - uDir * len;
  vec4 t = viewMatrix * vec4(tailW, 1.0);
  if (t.z > -0.3) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 along = t.xy / -t.z - h.xy / -h.z; float al = length(along);
  along = al > 1e-5 ? along / al : vec2(0.0, 1.0);
  float w = clamp(uWidth, uMinPx * px, uMaxPx * px);
  vec4 q = mix(h, t, uv.y); q.xy += vec2(-along.y, along.x) * (uv.x - 0.5) * w * (q.z / h.z);
  vWp = mix(aDrop.xyz, tailW, uv.y);
  gl_Position = projectionMatrix * q;
}`;
const DROP_FS = `
uniform vec3 uColour; uniform float uAlpha; varying vec2 vUv; varying float vA; varying vec3 vWp;
${DRY_VIEW}
void main() {
  if (overRoom(vWp)) discard;
  float x = abs(vUv.x - 0.5) * 2.0;
  float body = 1.0 - smoothstep(0.55, 1.0, x);
  float a = body * smoothstep(0.0, 0.04, vUv.y) * pow(1.0 - vUv.y, 0.8); // the head bright, the tail thin
  gl_FragColor = vec4(uColour, a * vA * uAlpha);
}`;
const SPL_VS = `
attribute vec4 aAt; attribute float aSeed; uniform float uSize, uMinPx, uMaxPx; varying vec2 vP; varying float vAge, vSeed; varying vec3 vWp;
void main() {
  vAge = aAt.w; vSeed = aSeed;
  if (vAge >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 c = viewMatrix * vec4(aAt.xyz + vec3(0.0, 0.015, 0.0), 1.0);
  float px = 2.0 * -c.z / (projectionMatrix[1][1] * ${PICTURE_H}.0);
  float s = clamp(uSize * (0.75 + 0.5 * aSeed), uMinPx * px, uMaxPx * px);
  vP = vec2((uv.x - 0.5) * 2.0, uv.y * 1.3 - 0.3);
  vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; up = normalize(vec3(up.x, max(up.y, 0.35), 0.0));
  c.xyz += (vec3(1.0, 0.0, 0.0) * vP.x * 0.5 + up * vP.y * 0.5) * s;
  c.z += 0.03; vWp = aAt.xyz;
  gl_Position = projectionMatrix * c;
}`;
// a little splash: four short strokes of water thrown up and out, uneven, and a thin flat ring at their foot
const SPL_FS = `
uniform vec3 uColour; uniform float uAlpha; varying vec2 vP; varying float vAge, vSeed; varying vec3 vWp;
${DRY_VIEW}
float stroke(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return 1.0 - smoothstep(w * 0.45, w, length(p - a - d * t)); }
void main() {
  if (vAge >= 1.0 || overRoom(vWp)) discard;
  float a = 0.0, u = vAge, out1 = 1.0 - (1.0 - u) * (1.0 - u);
  for (int i = 0; i < 4; i++) {
    float f = float(i), h = fract(vSeed * (7.3 + f * 3.1)), ang = (f - 1.5) * 0.62 + (h - 0.5) * 0.45, l = 0.5 + 0.5 * fract(vSeed * (3.7 + f * 5.3));
    vec2 d = vec2(sin(ang), cos(ang)), drop = vec2(0.0, -0.45 * u * u);
    a = max(a, stroke(vP, d * l * out1 * 0.45 + drop, d * l * (0.2 + 0.8 * out1) + drop, 0.085 * (1.0 - 0.4 * u)));
  }
  float r = length(vec2(vP.x, vP.y * 3.4)), w = 0.15 + 0.6 * sqrt(u);
  a = max(a, 0.4 * (1.0 - smoothstep(0.05, 0.14, abs(r - w))));
  gl_FragColor = vec4(uColour, a * (1.0 - u * u) * uAlpha);
}`;
const RING_VS = `
attribute vec4 aAt; attribute float aSeed; uniform float uSize; varying vec2 vP; varying float vAge; varying vec3 vWp;
void main() {
  vAge = aAt.w; vP = position.xy * 2.0;
  if (vAge >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float s = uSize * (0.7 + 0.6 * aSeed) * 2.0;
  vWp = aAt.xyz + vec3(position.x * s, 0.02, position.y * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWp, 1.0);
}`;
const RING_FS = `
uniform vec3 uColour; uniform float uAlpha; varying vec2 vP; varying float vAge; varying vec3 vWp;
${DRY_VIEW}
${RING_GLSL}
void main() {
  if (vAge >= 1.0 || overRoom(vWp)) discard;
  gl_FragColor = vec4(uColour, ringOf(vP, vAge) * uAlpha);
}`;

function instanced(n, attrs) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
  g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  for (const [name, arr, size] of attrs) g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, size).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0; g.userData.cap = n;
  return g;
}

export function createLiveRain({ cfg, house, porch, topAt, waters, rand }) {
  const dry = [{ x0: house.x0, z0: house.z0, x1: house.x1, z1: house.z1, top: house.wallH }];
  if (porch) dry.push({ x0: porch.x0, z0: porch.z0, x1: porch.x1, z1: porch.z1, top: house.wallH - 0.5 });
  const sim = createRainSim({ cfg, topAt, waters, dry, rand });
  const group = new THREE.Group(); group.name = 'liveRain';
  const shared = { uColour: { value: new THREE.Color(cfg.day) }, uCut: { value: 0 }, uDir: { value: new THREE.Vector3(0, -1, 0) },
    uHouse0: { value: new THREE.Vector3(house.x0, -0.05, house.z0) }, uHouse1: { value: new THREE.Vector3(house.x1, house.wallH, house.z1) } };
  const make = (geo, vs, fs, uniforms, order, name) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...uniforms }, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.name = name; m.frustumCulled = false; m.renderOrder = order; m.castShadow = m.receiveShadow = false; group.add(m);
    return m;
  };
  const drops = sim.layers.map((Y, i) => make(instanced(Y.cap, [['aDrop', Y.pos, 4]]), DROP_VS, DROP_FS, {
    uAlpha: { value: 0 }, uLen: { value: cfg.lenM }, uMinLen: { value: cfg.minLenPx }, uMaxLen: { value: cfg.maxLenPx }, uWidth: { value: Y.L.widthM },
    uMinPx: { value: Y.L.minPx }, uMaxPx: { value: Y.L.maxPx }, uNear: { value: new THREE.Vector2(...Y.L.near) }, uFar: { value: new THREE.Vector2(...Y.L.far) },
  }, 52, `liveRain:drops${i}`));
  const splash = make(instanced(cfg.splash.max, [['aAt', sim.splashes.data, 4], ['aSeed', sim.splashes.seed, 1]]), SPL_VS, SPL_FS,
    { uAlpha: { value: 0 }, uSize: { value: cfg.splash.sizeM }, uMinPx: { value: cfg.splash.minPx }, uMaxPx: { value: cfg.splash.maxPx } }, 51, 'liveRain:splashes');
  const ring = make(instanced(cfg.ring.max, [['aAt', sim.rings.data, 4], ['aSeed', sim.rings.seed, 1]]), RING_VS, RING_FS, { uAlpha: { value: 0 }, uSize: { value: cfg.ring.sizeM } }, 50, 'liveRain:rings');
  const day = new THREE.Color(cfg.day), night = new THREE.Color(cfg.night), dir = new THREE.Vector3();
  /** One frame: k intensity 0..1, storm 0..1, wind 0..1, night 0..1, cut: the house is open to this lens. */
  function update(dt, { camera, k = 0, storm = 0, wind = 0, night: nt = 0, cut = false }) {
    group.visible = k > 0.01;
    if (!group.visible) return;
    camera.getWorldDirection(dir);
    sim.step(dt, { cam: camera.position, dir, k, storm, wind });
    shared.uColour.value.copy(day).lerp(night, nt);
    shared.uDir.value.set(sim.vel.x, sim.vel.y, sim.vel.z).normalize();
    shared.uCut.value = cut ? 1 : 0;
    const a = (cfg.lightAlpha + (1 - cfg.lightAlpha) * k) * Math.min(1, k * 4) * (1 + (cfg.nightAlpha - 1) * nt);
    sim.layers.forEach((Y, i) => { const g = drops[i].geometry; g.instanceCount = Y.count; g.attributes.aDrop.needsUpdate = true; drops[i].material.uniforms.uAlpha.value = Y.L.alpha * a; });
    for (const [m, C] of [[splash, cfg.splash], [ring, cfg.ring]]) { m.geometry.instanceCount = C.max; m.geometry.attributes.aAt.needsUpdate = true; m.geometry.attributes.aSeed.needsUpdate = true; m.material.uniforms.uAlpha.value = C.alpha * a; }
  }
  return { group, sim, update };
}
