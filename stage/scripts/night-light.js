// The stage's lights for the CPU sketches at night (stage-night, scripts/snap-home.js): the light at a point of a
// surface, as the GPU's toon shading gives it (intensity × colour × band: the lights × π and the Lambert ÷ π cancel), roughly: the hemisphere, the sun (the moon at night) in its three bands
// but only where it gets in (outside, or inside the house through a window's glass, the curtains open), the lamps and
// the bed lamp (point lights: falloff, bands), the moon's light through the bedroom window (the spot), her fill light.
// Not drawn: the shadows of things inside the house (the headboard, her own); the glass's glow.
import * as THREE from 'three';
import { SUN_DIR } from '../src/live-light.js';

const BANDS = [0.45, 0.78, 1];
const band = (d) => BANDS[Math.min(2, Math.max(0, Math.floor((d * 0.5 + 0.5) * 3)))];

// -> (point, normal) -> [r, g, b]
export function nightLight(stage) {
  const h = stage.data.house; const sc = stage.scene;
  const lights = []; sc.updateMatrixWorld(true);
  sc.traverseVisible((o) => { if (o.isLight) lights.push(o); });
  const hemi = lights.find((l) => l.isHemisphereLight); const sun = lights.find((l) => l.isDirectionalLight);
  const points = lights.filter((l) => l.isPointLight && l.intensity > 0);
  const spots = lights.filter((l) => l.isSpotLight && l.intensity > 0);
  const curtains = stage.home?.curtains || [];
  const drawnOver = (wall, at) => { const c = curtains.find((k) => k.wall === wall && Math.abs(k.at - at) < 1e-3); return c && !c.fixed && stage.states.curtains > 0.5; };
  // does the light coming from direction D (toward the light) reach P? (the house: only through a window)
  const inside = (P) => P.x > h.x0 && P.x < h.x1 && P.z > h.z0 && P.z < h.z1 && P.y < h.ridge;
  const through = (P, D) => {
    if (!inside(P)) return true;
    let best = Infinity; let hit = null;
    const tryWall = (name, ax, v) => { const t = ((ax === 'x' ? v - P.x : v - P.z) / (ax === 'x' ? D.x : D.z)); if (t > 1e-4 && t < best) { best = t; hit = { name, ax }; } };
    if (D.x > 0) tryWall('right', 'x', h.x1); if (D.x < 0) tryWall('left', 'x', h.x0);
    if (D.z > 0) tryWall('front', 'z', h.z1); if (D.z < 0) tryWall('back', 'z', h.z0);
    const tRoof = D.y > 0 ? (h.wallH - P.y) / D.y : Infinity;
    if (!hit || tRoof < best) return false;
    const Q = P.clone().addScaledVector(D, best); const u = hit.ax === 'x' ? Q.z : Q.x;
    return (h.windows || []).some((w) => w.wall === hit.name && Math.abs(u - w.at) < w.w / 2 - 0.06 && Q.y > (w.sill ?? 0) + 0.04 && Q.y < (w.sill ?? 0) + w.h - 0.04 && !drawnOver(w.wall, w.at));
  };
  const L = new THREE.Vector3(); const tmp = new THREE.Vector3();
  return (P, N) => {
    const out = [0, 0, 0];
    if (hemi) { const k = N.y * 0.5 + 0.5; for (const [i, ch] of [[0, 'r'], [1, 'g'], [2, 'b']]) out[i] += hemi.intensity * (hemi.groundColor[ch] + (hemi.color[ch] - hemi.groundColor[ch]) * k); }
    if (sun && sun.intensity > 0) {
      const d = N.dot(SUN_DIR); const b = d > 0 && through(P, SUN_DIR) ? band(d) : BANDS[0] * 0.55;
      out[0] += sun.intensity * sun.color.r * b; out[1] += sun.intensity * sun.color.g * b; out[2] += sun.intensity * sun.color.b * b;
    }
    for (const l of points) {
      l.getWorldPosition(L); tmp.subVectors(L, P); const dist = tmp.length(); tmp.normalize();
      if (l.distance > 0 && dist >= l.distance) continue;
      if (inside(L) !== inside(P)) continue; // (a lamp indoors lights nothing outdoors, and the other way round)
      const att = l.distance > 0 ? Math.pow(Math.max(0, 1 - dist / l.distance), l.decay) : 1; const d = N.dot(tmp);
      const k = l.intensity * att * (d > 0 ? band(d) : 0);
      out[0] += l.color.r * k; out[1] += l.color.g * k; out[2] += l.color.b * k;
    }
    for (const l of spots) {
      l.getWorldPosition(L); tmp.subVectors(L, P).normalize(); const axis = l.target.getWorldPosition(new THREE.Vector3()).sub(L).normalize();
      const cos = -tmp.dot(axis); const c0 = Math.cos(l.angle); const c1 = Math.cos(l.angle * (1 - l.penumbra));
      if (cos <= c0 || !through(P, tmp)) continue;
      const cone = Math.min(1, (cos - c0) / Math.max(1e-4, c1 - c0)); const d = N.dot(tmp);
      const k = l.intensity * cone * (d > 0 ? band(d) : 0);
      out[0] += l.color.r * k; out[1] += l.color.g * k; out[2] += l.color.b * k;
    }
    return out;
  };
}
