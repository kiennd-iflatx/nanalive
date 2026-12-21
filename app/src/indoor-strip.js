// The yard's ground cover inside the new house (owner 20/12): the game's yard code scatters tufts and clumps for its own cabin; with the
// new, bigger house some lay inside it, 3 cm over the boards: green by day, white in snow (patches under the desk, along the walls).
import * as THREE from 'three';

/** Takes the small low triangles with a corner inside the house (y < 0.6) out of a yard mesh tree; returns how many.
 *  o: another place than the house: what stands between `from` and `top` m, checked once under its own `mark`. */
export function stripIndoor(root, h, m = 0.05, { from = -Infinity, top = 0.6, mark = 'indoorChecked' } = {}) {
  const x0 = h.x0 + m, x1 = h.x1 - m, z0 = h.z0 + m, z1 = h.z1 - m;
  let cut = 0; root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const g = o.isMesh && !o.isInstancedMesh && o.geometry; const pos = g && g.attributes.position;
    if (!pos || o.userData[mark]) return;
    o.userData[mark] = true;
    const idx = g.index; const nTri = (idx ? idx.count : pos.count) / 3;
    const at = (t, k) => { v.fromBufferAttribute(pos, idx ? idx.getX(t * 3 + k) : t * 3 + k).applyMatrix4(o.matrixWorld); return v; };
    const dead = new Uint8Array(nTri); let any = false;
    for (let t = 0; t < nTri; t++) {
      let my = -Infinity, inside = false, ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
      for (let k = 0; k < 3; k++) { at(t, k); my = Math.max(my, v.y); ax = Math.min(ax, v.x); bx = Math.max(bx, v.x); az = Math.min(az, v.z); bz = Math.max(bz, v.z); if (v.x > x0 && v.x < x1 && v.z > z0 && v.z < z1) inside = true; }
      if (my < top && my > from && inside && bx - ax < 3 && bz - az < 3) { dead[t] = 1; any = true; } // (small low pieces only: the lawn's own big triangles stay)
    }
    if (!any) return;
    const keep = []; for (let t = 0; t < nTri; t++) if (!dead[t]) for (let k = 0; k < 3; k++) keep.push(idx ? idx.getX(t * 3 + k) : t * 3 + k);
    cut += nTri - keep.length / 3;
    if (idx) g.setIndex(keep);
    else { // (not indexed: rebuild every attribute without the dead triangles)
      for (const name of Object.keys(g.attributes)) { const a = g.attributes[name]; const n = new a.array.constructor(keep.length * a.itemSize);
        keep.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) n[j * a.itemSize + c] = a.array[i * a.itemSize + c]; });
        g.setAttribute(name, new THREE.BufferAttribute(n, a.itemSize, a.normalized)); }
      g.clearGroups();
    }
    g.computeBoundingSphere(); g.computeBoundingBox();
  });
  return cut;
}
