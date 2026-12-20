/**
 * Snow on the Zoo yard (owner 20/12: "tuyết là một mặt phẳng trắng"): blocky cells of snow over the island, each its own
 * height (soft rolling relief, deeper drifts against fences, the house and the water's banks), a little white-blue
 * variation per cell as the game's ground has, coming patchy first and closing up as the cover grows; tufts and stones
 * poke through. Reads the stage's snow cover (0..1, stage weather). In the stage's frame (the yard turned: zoo-layout.js).
 *
 *   const snow = createZooSnow({ scene, solids, data, toStage, footprint })   snow.update(cover)
 */
import * as THREE from 'three';
import { kit } from '../game-copy/client/src/engine/kit.js';

const CELL = 0.5;
const hash = (x, z, s = 1) => { const v = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
function noise(x, z, s) { // value noise, smooth
  const xi = Math.floor(x); const zi = Math.floor(z); const xf = x - xi; const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf); const v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi, s); const b = hash(xi + 1, zi, s); const c = hash(xi, zi + 1, s); const d = hash(xi + 1, zi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function createZooSnow({ scene, solids, data, toStage, footprint: F, heightAt = () => 0 }) {
  const water = data.pieces.filter((p) => p.kind === 'water').flatMap((p) => p.rects);
  const inR = (x, z, [x1, z1, x2, z2], m = 0) => x > x1 - m && x < x2 + m && z > z1 - m && z < z2 + m;
  const rectDist = (x, z, [x1, z1, x2, z2]) => Math.hypot(Math.max(x1 - x, 0, x - x2), Math.max(z1 - z, 0, z - z2));
  const fences = solids.filter((s) => s.rect && !s.water);
  const walls = [F.X0 + 0.2, F.Z0 + 0.2, F.X1 - 1.2, F.Z1 - 0.2];
  const ups = data.pieces.filter((p) => p.kind === 'stairs'); // (the hill's terraces get their snow on their top)
  const bridge = data.pieces.find((p) => p.kind === 'bridge');
  const cells = [];
  const [ax1, az1, ax2, az2] = data.area;
  for (let X = ax1; X < ax2; X += CELL) for (let Z = az1; Z < az2; Z += CELL) {
    const x = X + CELL / 2; const z = Z + CELL / 2;
    if (!data.slab.rects.some((r) => inR(x, z, r, -0.3))) continue;
    if (water.some((r) => inR(x, z, r, 0.1)) || inR(x, z, [F.X0, F.Z0, F.X1 - 1.0, F.Z1]) || ups.some((p) => inR(x, z, p.rect, 0.2))) continue;
    if (bridge && Math.abs(z - bridge.z) < bridge.w / 2 + 0.2 && Math.abs(x - bridge.x) < bridge.len / 2) continue;
    if (solids.some((s) => (s.rect ? !s.water && inR(x, z, s.rect, -0.05) && (s.rect[2] - s.rect[0]) > 0.4 && (s.rect[3] - s.rect[1]) > 0.4 : Math.hypot(x - s.x, z - s.z) < s.r * 0.6))) continue;
    // the relief: rolling hummocks; drifts against fences, the house's walls, the water's banks
    const near = Math.min(4, ...fences.map((f) => rectDist(x, z, f.rect)), rectDist(x, z, walls), ...water.map((w) => rectDist(x, z, w) + 0.6));
    const drift = Math.max(0, 1 - near / 1.6) ** 1.5;
    const roll = noise(x * 0.35, z * 0.35, 1) * 0.6 + noise(x * 1.1, z * 1.1, 2) * 0.4;
    const h = 0.035 + 0.07 * roll + 0.2 * drift + 0.015 * hash(x, z, 3);
    cells.push({ x, z, h, y: heightAt(x, z) - 0.03, order: noise(x * 0.5, z * 0.5, 4) * 0.75 + hash(x, z, 5) * 0.25 - drift * 0.4 });
  }
  cells.sort((a, b) => a.order - b.order); // (the first to show when it starts to settle: the drifts, then patches)
  const mat = kit.mat(0xffffff).clone();
  mat.name = 'yardSnow';
  const geo = new THREE.BoxGeometry(CELL * 1.02, 1, CELL * 1.02); geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, mat, cells.length);
  mesh.name = 'yardSnow'; mesh.receiveShadow = true; mesh.castShadow = false; mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(); const col = new THREE.Color();
  cells.forEach((c, i) => {
    const p = toStage(c.x, c.z);
    m4.makeScale(1, c.h, 1).setPosition(p.x, c.y, p.z);
    mesh.setMatrixAt(i, m4);
    const k = hash(c.x, c.z, 7); // (white, a touch of blue in the hollows, warm on the tops, as the game varies its blocks)
    col.setRGB(0.93 + 0.05 * k, 0.95 + 0.04 * k, 0.99);
    if (c.h < 0.06) col.multiplyScalar(0.96);
    mesh.setColorAt(i, col);
  });
  mesh.count = 0; mesh.visible = false;
  scene.add(mesh);
  const H = new Float32Array(cells.map((c) => c.h));
  let shown = -1;
  return {
    mesh, cells: cells.length,
    update(cover) {
      const k = Math.max(0, Math.min(1, (cover - 0.04) / 0.5)); // (patchy from 4 %, closed at ~55 %)
      const n = Math.round(cells.length * Math.min(1, k * 1.15));
      mesh.visible = n > 0;
      const depth = 0.35 + 0.65 * Math.max(0, Math.min(1, (cover - 0.2) / 0.6));
      const key = n * 1000 + Math.round(depth * 100);
      if (key === shown) return;
      shown = key; mesh.count = n;
      for (let i = 0; i < n; i += 1) { const p = toStage(cells[i].x, cells[i].z); m4.makeScale(1, H[i] * depth, 1).setPosition(p.x, cells[i].y, p.z); mesh.setMatrixAt(i, m4); }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
