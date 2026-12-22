// A short breath of fire in little squares (the owner's picture): a wisp from the mouth, a ball with a pale heart and a red
// edge, embers, a little smoke. No light in the scene (a new light makes every shader again): its own bright colours and one
// soft square glow. Its smoke (and a puff of smoke alone: fire.smoke, the failed try) is SOFT: round, see-through, growing, fading (owner 22/12:
// the grey squares of smoke read as a block floating by the head). 3 draw calls at most while it burns (squares, glow, soft smoke), nothing
// before, nothing after (the shaders are kept until dispose()).
//   const fire = createFire(parent, { breath: { core: [5 hex], smoke: [3 hex], glow: [r, g, b] } });  fire.puff({ x, y, z }, { x, y, z } (its way), size)
//   fire.smoke({ x, y, z }, { x, y, z } (its way), size): a little sad puff of smoke only (from the nostrils)   fire.update(dt)   fire.dispose()
import * as THREE from 'three';

const MAX = 320; const colours = (core, smoke) => { const COL = core.map((h) => new THREE.Color(h)); return { COL, EMBER: [COL[1], COL[2], COL[3]], SMOKE: smoke.map((h) => new THREE.Color(h)) }; };
const FIRE = { core: [0xfff6c4, 0xffe070, 0xffb43a, 0xf98226, 0xe5491d], smoke: [0x8d8480, 0xa39a94, 0x776f6d] }; // (the dragon's; another beast gives its own: look.breath, from the hot heart to the edge, and its smoke)
export const BURN = 1.25; // (s: how long there is anything to see)
const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const noise = (i, j, k, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + s * 53.3) * 43758.5453; return v - Math.floor(v); };

export function createFire(parent, { rand = Math.random, breath = FIRE } = {}) {
  const { COL, EMBER, SMOKE } = colours(breath.core, breath.smoke); const G = breath.glow || [235, 92, 22]; let mats = null; let b = null; const m = new THREE.Matrix4(); const el = m.elements;
  const end = () => { if (!b) return; b.group.removeFromParent(); b.mesh.dispose(); b.mesh.geometry.dispose(); b.glow.geometry.dispose(); b = null; };
  const materials = () => {
    if (mats) return mats; const n = 16; const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i += 1) { const r = Math.hypot((i % n) - 7.5, Math.floor(i / n) - 7.5) / 7.5; const a = Math.max(0, 1 - r) ** 1.6; d.set([G[0] * a, G[1] * a, G[2] * a, 255], i * 4); }
    const map = new THREE.DataTexture(d, n, n); map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
    const m = 32; const e = new Uint8Array(m * m * 4); for (let i = 0; i < m * m; i += 1) { const x = (i % m) - 15.5; const y = Math.floor(i / m) - 15.5; const r = Math.hypot(x, y) / 15.5; const a = 1 - smooth(0.55, 1, r); const lit = 1 - 0.16 * smooth(-0.6, 0.9, (x - y) / 15.5); e.set([255 * lit, 255 * lit, 255 * lit, 255 * a], i * 4); } // (a round soft puff, lighter at its upper left)
    const puffMap = new THREE.DataTexture(e, m, m); puffMap.magFilter = THREE.LinearFilter; puffMap.minFilter = THREE.LinearFilter; puffMap.needsUpdate = true;
    const soft = new THREE.MeshBasicMaterial({ map: puffMap, transparent: true, depthWrite: false, fog: false }); soft.customProgramCacheKey = () => 'beast-soft-smoke';
    soft.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute float aAlpha;\nvarying float vAlpha;\nvoid main() {\n vAlpha = aAlpha;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying float vAlpha;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a *= vAlpha;'); };
    return (mats = { cube: new THREE.MeshBasicMaterial({ fog: false }), glow: new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), map, soft, puffMap });
  };
  // the soft smoke: one instanced mesh of round puffs that face the lens, each its own see-through (aAlpha); there while any puff lives
  const SOFT = [new THREE.Color(0xf4f2ef), new THREE.Color(0xe4e1dd), new THREE.Color(0xd2cecb)]; const SM = 48; let sm = null; const _q = new THREE.Quaternion(); const _p = new THREE.Quaternion(); const _s = new THREE.Vector3(); const _x = new THREE.Vector3(); const _m = new THREE.Matrix4();
  const endSoft = () => { if (!sm) return; sm.mesh.removeFromParent(); sm.mesh.dispose(); sm.mesh.geometry.dispose(); sm = null; };
  const add = (q) => {
    if (!sm) { const M = materials(); const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(new Float32Array(SM), 1)); const mesh = new THREE.InstancedMesh(g, M.soft, SM); mesh.name = 'beast:fire:smoke'; mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 4; mesh.raycast = () => {}; mesh.setColorAt(0, SOFT[0]);
      mesh.onBeforeRender = (r, sc, cam) => { // (every puff turned to the lens: the camera's turn in the parent's space)
        if (mesh.parent) mesh.parent.getWorldQuaternion(_p).invert(); else _p.identity(); cam.getWorldQuaternion(_q); _q.premultiply(_p); const A = mesh.instanceMatrix.array;
        for (let i = 0; i < mesh.count; i += 1) { const P = sm.list[sm.drawn[i]]; _s.setScalar(P.now); _x.fromArray(P.p); _m.compose(_x, _q, _s); A.set(_m.elements, i * 16); } mesh.instanceMatrix.needsUpdate = true; };
      parent.add(mesh); sm = { mesh, list: [], drawn: [] }; }
    q.t = 0; q.now = 0; if (sm.list.length < SM) sm.list.push(q);
  };
  const softUpdate = (dt) => {
    if (!sm) return; const { mesh, list } = sm; const al = mesh.geometry.getAttribute('aAlpha'); let n = 0; sm.drawn.length = 0;
    for (let i = list.length - 1; i >= 0; i -= 1) { const q = list[i]; q.t += dt; const a = q.t - q.t0; if (a > q.life) { list.splice(i, 1); continue; } }
    for (let i = 0; i < list.length; i += 1) { const q = list[i]; const a = q.t - q.t0; if (a < 0) continue; const u = a / q.life; const d = Math.exp(-1.6 * dt); q.v[0] *= d; q.v[2] *= d; q.v[1] *= Math.exp(-0.5 * dt); q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt;
      q.now = q.s0 + (q.s1 - q.s0) * Math.sqrt(u); al.array[n] = q.a * smooth(0, 0.12, u) * (1 - smooth(0.35, 1, u)); mesh.setColorAt(n, q.c); sm.drawn.push(i); n += 1; }
    mesh.count = n; al.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; if (!list.length) endSoft();
  };
  return {
    get burning() { return !!b; }, get ball() { return b ? b.at : null; }, // (where its ball is, in the parent's space)
    puff(from, way, size = 1) {
      end(); const M = materials(); const group = new THREE.Group(); group.name = 'beast:fire'; const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.cube, MAX); mesh.frustumCulled = false; mesh.count = 0; mesh.name = 'beast:fire:squares'; mesh.setColorAt(0, COL[0]); mesh.raycast = () => {};
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.glow); glow.name = 'beast:fire:glow'; glow.raycast = () => {}; glow.frustumCulled = false; glow.renderOrder = 5; glow.onBeforeRender = (r, s, cam) => { const w = glow.matrixWorld; const e = w.elements; const c = cam.matrixWorld.elements; const k = glow.userData.k; for (let i = 0; i < 3; i += 1) { e[i] = c[i] * k; e[4 + i] = c[4 + i] * k; e[8 + i] = c[8 + i]; } glow.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, w); }; // (it faces the camera)
      group.add(mesh, glow); parent.add(group); const L = Math.hypot(way.x, way.y, way.z) || 1; const f = new THREE.Vector3(from.x, from.y, from.z); const w = new THREE.Vector3(way.x / L, way.y / L, way.z / L);
      const embers = Array.from({ length: 18 }, () => ({ t0: 0.04 + rand() * 0.28, life: 0.45 + rand() * 0.4, s: 0.008 + rand() * 0.009, v: [w.x * (0.5 + rand() * 0.9) + (rand() - 0.5) * 0.8, 0.15 + rand() * 0.75, w.z * (0.5 + rand() * 0.9) + (rand() - 0.5) * 0.8], c: EMBER[Math.floor(rand() * 3)] }));
      b = { t: 0, group, mesh, glow, f, w, size, seed: rand() * 99, at: new THREE.Vector3().copy(f), embers }; this.update(0.0001);
      for (let i = 0; i < 7; i += 1) { const go = (0.3 + 0.12 * i / 6) * size; add({ t0: 0.32 + rand() * 0.3, life: 0.9 + rand() * 0.5, p: [f.x + w.x * go + (rand() - 0.5) * 0.1 * size, f.y + w.y * go + 0.02 * size, f.z + w.z * go + (rand() - 0.5) * 0.1 * size], v: [(rand() - 0.5) * 0.12, 0.22 + rand() * 0.14, (rand() - 0.5) * 0.12], s0: 0.05 * size, s1: (0.12 + rand() * 0.05) * size, a: 0.55, c: SMOKE[Math.floor(rand() * 3)] }); } // (what the fire leaves: grey, soft)
    },
    update(dt) {
      softUpdate(dt); if (!b) return; b.t += dt; const { t, f, w, mesh, size: k } = b; if (t >= BURN) { end(); return; } const A = mesh.instanceMatrix.array; let n = 0;
      const put = (x, y, z, s, c) => { if (n >= MAX || s < 0.0015) return; el[0] = el[5] = el[10] = s; el[12] = x; el[13] = y; el[14] = z; A.set(el, n * 16); mesh.setColorAt(n, c); n += 1; };
      const go = (0.11 + 0.22 * (1 - Math.exp(-t * 9))) * k; b.at.copy(f).addScaledVector(w, go); b.at.y += 0.05 * t * k; const g = 0.021 * k; const tick = Math.floor(t * 15); // (it flickers 15 times a second)
      const big = (0.35 + 0.65 * smooth(0, 0.11, t)) * (1 - smooth(0.3, 0.72, t)); const R = 0.096 * k * big; const c = Math.ceil(R / g);
      if (big > 0.02) for (let i = -c; i <= c; i += 1) for (let j = -c; j <= c; j += 1) for (let l = -c; l <= c; l += 1) {
        const r = Math.sqrt(i * i + j * j * 1.1 + l * l) * g / R; const q = noise(i, j, l, tick + b.seed); if (r + q * 0.34 > 1.06 || r < 0.42) continue; // (its inside is never seen)
        const hot = r + q * 0.3 - (l > 0 || i || j ? 0 : 0.2) + smooth(0.15, 0.6, t) * 0.3 - j * 0.02; put(b.at.x + i * g, b.at.y + j * g, b.at.z + l * g, g * 1.02, COL[hot < 0.72 ? 0 : hot < 0.86 ? 1 : hot < 1.0 ? 2 : hot < 1.14 ? 3 : 4]);
      }
      const wisp = 1 - smooth(0.16, 0.36, t); if (wisp > 0.02) for (let i = 0; i < 12; i += 1) { const u = i / 11; const q = noise(i, 3, 5, tick + b.seed) - 0.5; const q2 = noise(i, 7, 1, tick + b.seed) - 0.5; const s = (0.01 + u * 0.024) * k * wisp; const a = u * (go - R * 0.6); put(f.x + w.x * a + q * u * 0.03, f.y + w.y * a + q2 * u * 0.03 + 0.05 * t * u, f.z + w.z * a, s, COL[u < 0.4 ? 0 : u < 0.75 ? 1 : 2]); }
      for (const e of b.embers) { const a = t - e.t0; if (a < 0 || a > e.life) continue; const d = (1 - Math.exp(-a * 2.4)) / 2.4; put(f.x + w.x * 0.12 * k + e.v[0] * d, f.y + w.y * 0.12 * k + e.v[1] * d - 0.9 * a * a * 0.5, f.z + w.z * 0.12 * k + e.v[2] * d, e.s * (1 - (a / e.life) ** 2), e.c); }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; b.glow.position.copy(b.at); b.glow.visible = big > 0.02; b.glow.userData.k = 0.46 * k * big * (0.94 + 0.06 * Math.sin(t * 60));
    },
    smoke(from, way, size = 1) { // a little puff of smoke only: 7 soft round clouds out of the nostrils along its way, a little up, growing, fading
      const L = Math.hypot(way.x, way.y, way.z) || 1; const w = [way.x / L, Math.max(0.1, way.y / L), way.z / L]; // (never down into the ground: out, then up)
      for (let i = 0; i < 9; i += 1) { const sp = (0.22 + rand() * 0.16) * size; add({ t0: i * 0.05, life: 1.5 + rand() * 0.7, p: [from.x, from.y, from.z], v: [w[0] * sp + (rand() - 0.5) * 0.1, w[1] * sp + 0.14 + rand() * 0.1, w[2] * sp + (rand() - 0.5) * 0.1], s0: 0.04 * size, s1: (0.16 + rand() * 0.08) * size, a: 0.75, c: SOFT[Math.floor(rand() * 3)] }); }
    },
    get smoking() { return !!sm; },
    end() { end(); endSoft(); }, dispose() { end(); endSoft(); if (mats) { mats.cube.dispose(); mats.glow.dispose(); mats.map.dispose(); mats.soft.dispose(); mats.puffMap.dispose(); mats = null; } },
  };
}
