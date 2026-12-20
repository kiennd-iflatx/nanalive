/**
 * The yard as the director's camera sees it: every drawn piece of the Zoo yard (the tree-house's deck, railing, hut and
 * roof, the hill's terraces and stairs, the fences, the bridge's rails, the jetty, the shed, the coop, the windmill, the
 * trees' trunks and crowns, the toys…) as boxes, read from the REAL meshes the game's builders made (./zoo-yard.js,
 * before its meshes are merged), not from a hand-made list (owner 20/12 17:16 "cam soi hơi lạ": up on the tree-house the
 * whole frame was flat orange: the lens stood in the hut, which the old hand-made list had as a 2.4 m box on the ground
 * under the 3 m deck; the deck, the railing, the roof, the hill and the fences were in no list at all).
 *
 *   meshBoxes(objects)        -> [{ c: [x, y, z], u: [[ux], [uy], [uz]], h: [hx, hy, hz] }] oriented boxes in the world
 *                                (each mesh's own bounding box through its world matrix: exact for the game's box parts)
 *   sightMesh(boxes, THREE)   -> one never-drawn mesh (layer 31) of 24 corners per box, the shape director/live-v2.js
 *                                boxSight reads (it is put under the home's root: the director's sight then holds the yard)
 *   boxDist(box, p)           -> metres from p to the box (0 inside)
 *   segHits(box, a, b)        -> does the segment a→b cross the box
 */

const MAX_SPAN = 24;   // a box wider than this is ground, not a thing (the slab, a field's earth)
const MIN_HALF = 0.04; // a box thinner than this everywhere is a leaf, a flower: no thing for the lens
const THIN = 0.01;     // a flat part (a sign's face, a roof sheet) gets this half thickness

/** The oriented world boxes of every visible mesh under `objects` (an array of Object3D, matrixWorld up to date). */
export function meshBoxes(objects) {
  const out = [];
  for (const root of objects) {
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.visible === false) return;
      const g = o.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox; if (!b || !Number.isFinite(b.min.x)) return;
      const e = o.matrixWorld.elements;
      const lc = [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2];
      const lh = [(b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2];
      const c = [e[0] * lc[0] + e[4] * lc[1] + e[8] * lc[2] + e[12], e[1] * lc[0] + e[5] * lc[1] + e[9] * lc[2] + e[13], e[2] * lc[0] + e[6] * lc[1] + e[10] * lc[2] + e[14]];
      const u = [], h = [];
      for (let i = 0; i < 3; i += 1) {
        const col = [e[i * 4], e[i * 4 + 1], e[i * 4 + 2]], l = Math.hypot(...col);
        if (!(l > 1e-9)) return;
        u.push(col.map((v) => v / l)); h.push(Math.max(THIN, lh[i] * l));
      }
      if (Math.max(...h) < MIN_HALF) return;
      let sx = 0, sz = 0; for (let i = 0; i < 3; i += 1) { sx += Math.abs(u[i][0]) * h[i]; sz += Math.abs(u[i][2]) * h[i]; }
      if (2 * sx > MAX_SPAN || 2 * sz > MAX_SPAN) return;
      out.push({ c, u, h, name: o.name || (o.parent && o.parent.name) || '' });
    });
  }
  return out;
}

/** The boxes as one never-drawn mesh: 24 corners per box (6 faces of 4), as director/live-v2.js boxSight reads them. */
export function sightMesh(boxes, THREE, name = 'yardSight') {
  const pos = new Float32Array(boxes.length * 24 * 3);
  const FACES = [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]];
  let k = 0;
  for (const b of boxes) {
    const corner = (i) => { const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]; return [0, 1, 2].map((a) => b.c[a] + s[0] * b.u[0][a] * b.h[0] + s[1] * b.u[1][a] * b.h[1] + s[2] * b.u[2][a] * b.h[2]); };
    const C = Array.from({ length: 8 }, (_, i) => corner(i));
    for (const f of FACES) for (const i of f) { pos[k++] = C[i][0]; pos[k++] = C[i][1]; pos[k++] = C[i][2]; }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial()); m.name = name; m.layers.set(31); m.castShadow = false; m.frustumCulled = false;
  m.matrixAutoUpdate = false;
  return m;
}

const local = (b, p) => { const d = [p.x - b.c[0], p.y - b.c[1], p.z - b.c[2]]; return b.u.map((u) => u[0] * d[0] + u[1] * d[1] + u[2] * d[2]); };
/** Metres from p to box b (0 inside). */
export function boxDist(b, p) { const L = local(b, p); return Math.hypot(...L.map((v, i) => Math.max(0, Math.abs(v) - b.h[i]))); }
/** Does the segment a→b cross box k (slab test in its own frame)? */
export function segHits(k, a, b) {
  const P = local(k, a), Q = local(k, b); let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i += 1) {
    const d = Q[i] - P[i], h = k.h[i];
    if (Math.abs(d) < 1e-9) { if (Math.abs(P[i]) > h) return false; continue; }
    let s = (-h - P[i]) / d, t = (h - P[i]) / d; if (s > t) [s, t] = [t, s];
    t0 = Math.max(t0, s); t1 = Math.min(t1, t); if (t0 > t1) return false;
  }
  return true;
}

/** The yard's solids put where the director's sight reads them (under the home's root), once. Returns the mesh. */
export function installYardSight(stage, yard, THREE) {
  const old = stage.home.root.getObjectByName('yardSight'); if (old) old.parent.remove(old);
  const m = sightMesh(yard.sightBoxes || [], THREE);
  stage.home.root.add(m);
  return m;
}
