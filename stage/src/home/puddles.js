// The puddles of a rainy home (owner 21/12: "mấy vũng nước nhưng nó lại hình vuông"): each its own rounded, uneven outline
// (the same one every time: seeded by its place), thin see-through water holding the sky's colour, more of it at a flat
// look, with a soft bright edge. ./weather.js grows and dries them and puts the rain's rings on them.
//   puddleOutline(x, z, w, d)  -> [[dx, dz], …] inside w x d round (x, z)    makePuddle({ x, z, w, d, y }, material) -> mesh
//   puddleMaterial() -> { material, tint(skyColour), wet(0..1) }
import * as THREE from 'three';

const SEG = 64;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** The outline: three slow waves round an ellipse; every puddle's own (from its place), never past w x d. */
export function puddleOutline(x, z, w, d, seg = SEG) {
  const s = x * 12.9898 + z * 78.233; const ph = [0, 1, 2, 3].map((i) => hash(s + i) * 6.283);
  const amp = [0.13 + 0.07 * hash(s + 4), 0.09 + 0.07 * hash(s + 5), 0.03 + 0.02 * hash(s + 6), 0.008];
  const r = (a) => 1 + amp[0] * Math.sin(2 * a + ph[0]) + amp[1] * Math.sin(3 * a + ph[1]) + amp[2] * Math.sin(5 * a + ph[2]) + amp[3] * Math.sin(8 * a + ph[3]);
  const raw = Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; return [Math.cos(a) * r(a), Math.sin(a) * r(a)]; });
  const mx = Math.max(...raw.map((p) => Math.abs(p[0]))); const mz = Math.max(...raw.map((p) => Math.abs(p[1])));
  return raw.map(([px, pz]) => [(px / mx) * (w / 2), (pz / mz) * (d / 2)]);
}

const RINGS_AT = [0.55, 0.78, 0.9, 1]; // (the shares of the way out where the edge's look changes)
export function puddleGeometry(x, z, w, d) {
  const line = puddleOutline(x, z, w, d); const n = line.length;
  const pos = [0, 0, 0]; const edge = [0]; const idx = [];
  RINGS_AT.forEach((k) => line.forEach(([px, pz]) => { pos.push(px * k, 0, pz * k); edge.push(k); }));
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n; idx.push(0, 1 + j, 1 + i);
    for (let r = 0; r + 1 < RINGS_AT.length; r += 1) { const a = 1 + r * n; const b = a + n; idx.push(a + i, a + j, b + i, a + j, b + j, b + i); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setIndex(idx);
  return g;
}

export function puddleMaterial() {
  const u = { uSky: { value: new THREE.Color(0xb9c4cc) }, uWet: { value: 1 }, uTime: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute float aEdge; varying float vEdge; varying vec3 vWp; void main() { vEdge = aEdge; vec4 p = modelMatrix * vec4(position, 1.0); vWp = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform vec3 uSky; uniform float uWet, uTime; varying float vEdge; varying vec3 vWp;
void main() {
  vec3 v = normalize(cameraPosition - vWp);
  float flatLook = pow(1.0 - clamp(v.y, 0.0, 1.0), 2.0);                       // the flatter the look, the more sky
  vec3 deep = uSky * vec3(0.34, 0.44, 0.54);
  vec3 col = mix(deep, uSky * vec3(0.93, 0.98, 1.04), 0.25 + 0.65 * flatLook);
  float s = vWp.x * 0.9 + vWp.z * 2.1 + 0.12 * sin(vWp.x * 5.0 + uTime * 1.3);  // slow pale bands: the clouds in it
  col += uSky * 0.13 * smoothstep(0.25, 0.9, sin(s * 2.2 + uTime * 0.15));
  float rim = smoothstep(0.8, 0.92, vEdge) * (1.0 - smoothstep(0.95, 1.0, vEdge));
  col = mix(col, uSky * 1.12 + 0.04, 0.55 * rim);
  gl_FragColor = vec4(min(col, vec3(1.0)), (0.7 + 0.12 * flatLook) * (1.0 - smoothstep(0.93, 1.0, vEdge)) * uWet);
}`,
  });
  return { material, tint: (c) => u.uSky.value.copy(c), wet: (k) => { u.uWet.value = k; }, time: (t) => { u.uTime.value = t; } };
}

/** A round ring on water, for a fragment shader: vP -1..1 over its square, u its age 0..1 -> its strength (used by ../../../app/src/live-rain.js too). */
export const RING_GLSL = `
float ringBand(float r, float at, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(r - at)); }
float ringOf(vec2 p, float u) {
  float r = length(p), w = max(0.07, fwidth(r) * 2.2), e = sqrt(u) * 0.88;
  return min(1.0, ringBand(r, e, w) + 0.45 * ringBand(r, e * 0.55, w) * step(0.15, u)) * (1.0 - u);
}`;
/** The rings on the pond and the puddles: one instanced square a ring (aRing = x, y, z, its full radius; aAge 0..1). */
export function makeRings(n) {
  const q = new THREE.PlaneGeometry(2, 2); const g = new THREE.InstancedBufferGeometry();
  g.index = q.index; g.setAttribute('position', q.attributes.position);
  g.setAttribute('aRing', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aAge', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Color(0xeaf2fa) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'attribute vec4 aRing; attribute float aAge; varying vec2 vP; varying float vAge; void main() { vP = position.xy; vAge = aAge; gl_Position = projectionMatrix * viewMatrix * vec4(aRing.xyz + vec3(position.x, 0.0, position.y) * aRing.w, 1.0); }',
    fragmentShader: `uniform vec3 uColour; varying vec2 vP; varying float vAge;${RING_GLSL}\nvoid main() { gl_FragColor = vec4(uColour, 0.8 * ringOf(vP, vAge)); }`,
  });
  const m = new THREE.Mesh(g, material); m.frustumCulled = false; m.renderOrder = 3; m.name = 'ripples';
  return m;
}

/** How far (m) a point (dx, dz) off the puddle's middle is from its outline. */
export function toEdge(line, dx, dz) {
  let best = Infinity;
  for (let i = 0; i < line.length; i += 1) {
    const [ax, az] = line[i]; const [bx, bz] = line[(i + 1) % line.length]; const vx = bx - ax; const vz = bz - az;
    const t = Math.min(1, Math.max(0, ((dx - ax) * vx + (dz - az) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(dx - ax - vx * t, dz - az - vz * t));
  }
  return best;
}

export function makePuddle({ x, z, w, d, y = 0.018 }, material) {
  const m = new THREE.Mesh(puddleGeometry(x, z, w, d), material);
  m.position.set(x, y, z); m.name = 'puddle'; m.renderOrder = 2; m.visible = false; // (weather.js shows it once it is wet)
  return m;
}
