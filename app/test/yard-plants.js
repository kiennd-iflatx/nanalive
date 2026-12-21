// The Zoo yard's plants in the stage's frame (a mirror of game-copy/client/src/game/homestead/crops.js buildCrops: same random numbers,
// same grid), for the tests of where she may stand (work-spots.test.js, spawn-places.test.js).
import { YARD_DATA, toStage } from '../src/zoo-layout.js';

// (copies of homestead/paint.js rng and hash2: that file pulls three and the browser's modules, node cannot load it)
function rng(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash2 = (a, b, s = 0) => { let n = (Math.imul(Math.round(a * 1000), 73856093) ^ Math.imul(Math.round(b * 1000), 19349663) ^ Math.imul(s + 1, 83492791)) >>> 0; n = (n ^ (n >>> 13)) >>> 0; return (n % 10000) / 10000; };

// how far each plant's leaves / head reach from its root at full size (m; the plant's boxes in crops.js plantGeo, turned any way)
export const REACH = { carrot: 0.36, cabbage: 0.57, beet: 0.4, pumpkin: 0.51, wheat: 0.15, maize: 0.55, sunflower: 0.5 };
export const STAGES = [0.1, 0.3, 0.55, 0.8, 1]; // the growth: a plant's size as a part of full size
export const DENSITIES = [1, 0.78, 0.5];

/** Every plant of the yard in the stage's frame: { id, crop, x, z } (a mirror of buildCrops: crops.js). */
export function plants(density = 1) {
  const out = [];
  for (const p of YARD_DATA.pieces) {
    if (p.kind === 'veg_bed') {
      const r = rng(Math.floor(p.x * 31 + p.z * 17) + 7); const cols = Math.max(3, Math.floor(p.w / 1.1)); const rows = Math.max(3, Math.floor(p.d / 1.1));
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const X = p.x - p.w / 2 + (i + 0.5) * p.w / cols + (r() - 0.5) * 0.15; const Z = p.z - p.d / 2 + (j + 0.5) * p.d / rows + (r() - 0.5) * 0.15; r();
        out.push({ id: p.id, crop: p.veg, ...toStage(X, Z) });
      }
    } else if (p.kind === 'field') {
      const [x1, z1, x2, z2] = p.rect; const gap = { wheat: 0.34, maize: 0.8, sunflower: 1.15 }[p.crop]; const step = gap / Math.sqrt(Math.max(0.3, density));
      for (let z = z1 + 0.5; z < z2 - 0.4; z += p.crop === 'wheat' ? 0.9 : step * (p.crop === 'sunflower' ? 1.3 : 1)) {
        for (let x = x1 + 0.4; x < x2 - 0.3; x += step) {
          const jx = (hash2(x, z, 21) - 0.5) * 0.12; const jz = p.crop === 'wheat' ? (hash2(x, z, 22) - 0.5) * 0.3 : (hash2(x, z, 22) - 0.5) * 0.1;
          out.push({ id: p.id, crop: p.crop, ...toStage(x + jx, z + jz) });
        }
      }
    }
  }
  return out;
}

