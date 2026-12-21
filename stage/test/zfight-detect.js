// The z-fight detector (not a test file: stage/test/zfight.test.js and app/test/zfight-zoo.test.js run it).
// Flicker = two faces in one plane, facing the same way, overlapping, with different colours: the depth buffer cannot say
// which is nearer, and which wins changes with every frame the camera moves. This reads the REAL, baked, placed
// geometry of a three scene (every box the builders made, with the matrices of the groups that carry it) and lists
// every such pair that is not hidden inside a third solid.
//   const found = detectZFight(scene, { skip, tag })  -> [{ a, b, gap, area, at, colours }]
//   formatZFight(found)                               -> text lines
import * as THREE from 'three';

export const GAP = 0.003;          // planes nearer than 3 mm: one depth step for the camera at any normal distance (24-bit depth, near 1 m, far 400 m: ~0.1 mm at 50 m; margin for float noise)
export const MIN_AREA = 4e-4;      // overlap under 4 cm2 is a sliver, not a flicker
export const COLOUR_DIFF = 0.08;   // a channel (0..1) apart: the eye tells them apart (the 4% jitter of two boxes of one palette key, up to 0.06, is not)
const NDOT = 0.9998;               // normals within ~1 degree
const CELL = 1.0;
const ck = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512); // (a cell of the grid, one number)

const SKIP_NAME = /glass|smoke|firefly|moonshaft|moon$|lampGlow|streak|gap$|splash|drip|paneRun|leaf|rain|snowfall|pool|halo|shadow/i;

/** The name chain of a mesh, outermost first: "wall:front > curtains:front:3 > curtains:front:panel". */
function chain(o) { const out = []; for (let p = o; p; p = p.parent) if (p.name) out.unshift(p.name); return out; }
/** A short name of the thing a mesh belongs to: item:yarnShelf, wall:front, curtains:left:-1.2, roof … */
export function thingOf(o) {
  const ch = chain(o);
  const it = ch.find((n) => n.startsWith('item:')); if (it) return it.split(':').slice(0, 2).join(':') + (/:(?!mesh$)/.test(it.split(':').slice(2).join(':')) && it.split(':')[2] !== 'mesh' ? `(${it.split(':').slice(2, 4).join(':')})` : '');
  const cu = ch.find((n) => n.startsWith('curtains:')); if (cu) return cu.split(':').slice(0, 3).join(':');
  const w = ch.find((n) => n.startsWith('wall:')); if (w) return w.split(':').slice(0, 2).join(':');
  return ch.filter((n) => !/:mesh$/.test(n)).pop() || ch.pop() || o.type;
}

const srgb = (c) => { const k = new THREE.Color(c[0], c[1], c[2]); const o = {}; k.getRGB(o, THREE.SRGBColorSpace); return [o.r, o.g, o.b]; }; // (the eye's space: dark colours differ less in linear)
const hex = (c) => '#' + srgb(c).map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');

/** quads and boxes of every usable mesh, in world space */
export function collect(scene, { skip = null } = {}) {
  scene.updateMatrixWorld(true);
  const quads = []; const boxes = []; let meshes = 0; let skipped = 0;
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) { if (o.isMesh) skipped += 1; return; }
    const g = o.geometry; const pos = g.attributes.position; if (!pos) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (mat && (mat.transparent || mat.opacity < 1)) return;
    const names = chain(o).join('>');
    if (SKIP_NAME.test(o.name) || (skip && skip(o, names))) return;
    const isBox = g.type === 'BoxGeometry' || (g.attributes.color && pos.count % 24 === 0 && !g.attributes.uv);
    if (!isBox || pos.count % 24 !== 0) { skipped += 1; return; }
    meshes += 1;
    const col = g.attributes.color; const M = o.matrixWorld; const thing = thingOf(o); const nm = new THREE.Matrix3().getNormalMatrix(M);
    const matCol = mat?.color || { r: 1, g: 1, b: 1 };
    const tag = o.userData.zTag || null; // (alternates of one state: never shown together)
    const boxId0 = boxes.length;
    for (let b = 0; b < pos.count / 24; b += 1) {
      const pts = []; const bq = [];
      for (let f = 0; f < 6; f += 1) {
        const i0 = b * 24 + f * 4; const P = [];
        for (let k = 0; k < 4; k += 1) P.push(v.fromBufferAttribute(pos, i0 + k).applyMatrix4(M).toArray());
        const nrm = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, i0).applyMatrix3(nm).normalize().toArray();
        const c = col && mat?.vertexColors ? [col.getX(i0), col.getY(i0), col.getZ(i0)] : [matCol.r, matCol.g, matCol.b];
        const cen = [0, 1, 2].map((a) => (P[0][a] + P[1][a] + P[2][a] + P[3][a]) / 4);
        // order the corners round the centre (BoxGeometry's are a zigzag)
        const au = new THREE.Vector3(...P[1]).sub(new THREE.Vector3(...P[0])).normalize(); const nv = new THREE.Vector3(...nrm);
        const av = new THREE.Vector3().crossVectors(nv, au);
        const ang = P.map((p) => Math.atan2(new THREE.Vector3(...p).sub(new THREE.Vector3(...cen)).dot(av), new THREE.Vector3(...p).sub(new THREE.Vector3(...cen)).dot(au)));
        const order = [0, 1, 2, 3].sort((x, y) => ang[x] - ang[y]);
        const poly = order.map((i) => P[i]);
        if (Math.hypot(...[0, 1, 2].map((a) => P[2][a] - P[0][a])) < 1e-3 || Math.hypot(...[0, 1, 2].map((a) => P[3][a] - P[1][a])) < 1e-3) { bq.degenerate = true; }
        const q = { mesh: o, thing, tag, boxId: boxes.length, n: nrm, d: nrm[0] * cen[0] + nrm[1] * cen[1] + nrm[2] * cen[2], poly, cen, c, area: 0 };
        bq.push(q); pts.push(...P);
      }
      if (bq.degenerate) continue; // (scaled to nothing: a blossom out of season)
      quads.push(...bq);
      // the box: centre, three axes, half sizes
      const ctr = [0, 1, 2].map((a) => pts.reduce((s, p) => s + p[a], 0) / pts.length);
      const ax = [bq[0].n]; for (const q of bq) { if (ax.length === 1 && Math.abs(q.n[0] * ax[0][0] + q.n[1] * ax[0][1] + q.n[2] * ax[0][2]) < 0.01) ax.push(q.n); }
      if (ax.length === 2) { const a = ax[0]; const bb = ax[1]; ax.push([a[1] * bb[2] - a[2] * bb[1], a[2] * bb[0] - a[0] * bb[2], a[0] * bb[1] - a[1] * bb[0]]); }
      const half = ax.map((a) => pts.reduce((m, p) => Math.max(m, Math.abs((p[0] - ctr[0]) * a[0] + (p[1] - ctr[1]) * a[1] + (p[2] - ctr[2]) * a[2])), 0));
      const lo = [0, 1, 2].map((a) => Math.min(...pts.map((p) => p[a]))); const hi = [0, 1, 2].map((a) => Math.max(...pts.map((p) => p[a])));
      boxes.push({ ctr, ax, half, lo, hi, mesh: o, tag, thing });
    }
    void boxId0;
  });
  return { quads, boxes, meshes, skipped };
}

// ---- 2D helpers in a plane
function basis(n) { const a = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; const u = cross(n, a); const l = Math.hypot(...u); const U = u.map((x) => x / l); return [U, cross(n, U)]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function polyArea(p) { let s = 0; for (let i = 0; i < p.length; i += 1) { const a = p[i]; const b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function clip(subject, clipper) { // Sutherland–Hodgman, clipper convex, both counter-clockwise
  let out = subject;
  for (let i = 0; i < clipper.length && out.length; i += 1) {
    const a = clipper[i]; const b = clipper[(i + 1) % clipper.length]; const inp = out; out = [];
    const side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    for (let j = 0; j < inp.length; j += 1) {
      const p = inp[j]; const q = inp[(j + 1) % inp.length]; const sp = side(p); const sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
}

const inBox = (b, p, pad) => {
  for (let k = 0; k < 3; k += 1) { const a = b.ax[k]; if (Math.abs((p[0] - b.ctr[0]) * a[0] + (p[1] - b.ctr[1]) * a[1] + (p[2] - b.ctr[2]) * a[2]) > b.half[k] - pad) return false; }
  return true;
};

export function detectZFight(scene, opts = {}) {
  const { quads, boxes, meshes, skipped } = collect(scene, opts);
  const tol = opts.gap ?? GAP;
  // grid of boxes (for "hidden inside a third solid") and of quads (candidate pairs)
  const cellsOf = (lo, hi) => { const out = []; const a = lo.map((x) => Math.floor((x - 0.05) / CELL)); const b = hi.map((x) => Math.floor((x + 0.05) / CELL)); if ((b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1) > 600) return null; for (let x = a[0]; x <= b[0]; x += 1) for (let y = a[1]; y <= b[1]; y += 1) for (let z = a[2]; z <= b[2]; z += 1) out.push(ck(x, y, z)); return out; };
  const bgrid = new Map(); const big = [];
  boxes.forEach((b, i) => { const cs = cellsOf(b.lo, b.hi); if (!cs) { big.push(i); return; } for (const c of cs) { if (!bgrid.has(c)) bgrid.set(c, []); bgrid.get(c).push(i); } });
  const qgrid = new Map();
  const bb = (q) => { const lo = [Infinity, Infinity, Infinity]; const hi = [-Infinity, -Infinity, -Infinity]; for (const p of q.poly) for (let k = 0; k < 3; k += 1) { if (p[k] < lo[k]) lo[k] = p[k]; if (p[k] > hi[k]) hi[k] = p[k]; } q.lo = lo; q.hi = hi; };
  const covered = (p, n, exceptA, exceptB) => { // is the point a hair in front of the face inside another solid?
    const q = [p[0] + n[0] * tol * 2, p[1] + n[1] * tol * 2, p[2] + n[2] * tol * 2];
    const c = ck(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL), Math.floor(q[2] / CELL));
    for (const i of [...(bgrid.get(c) || []), ...big]) { if (i === exceptA || i === exceptB) continue; if (inBox(boxes[i], q, 0)) return true; }
    return false;
  };
  const seen = new Set(); const found = [];
  const test = (ia, ib) => {
    const a = quads[ia]; const b = quads[ib];
    if (a.boxId === b.boxId) return;
    if (a.n[1] < -0.99 && a.cen[1] < 0.2) return; // (faces down at ground level: on the soil, the floor, the bed: under the thing, never seen)
    if (dot(a.n, b.n) < NDOT) return;
    if (a.tag && b.tag && a.tag.state === b.tag.state && a.tag.variant !== b.tag.variant) return;
    // near planes: some corner of b within a hair of a's plane (the exact depth is read at the overlap's middle below)
    if (Math.min(...b.poly.map((p) => Math.abs(dot(a.n, p) - a.d))) > 0.05) return;
    const [U, V] = basis(a.n);
    const to2 = (p) => [dot(p, U), dot(p, V)];
    let A = a.poly.map(to2); let Bp = b.poly.map(to2);
    if (polyArea(A) < 0) A = A.reverse(); if (polyArea(Bp) < 0) Bp = Bp.reverse();
    const inter = clip(A, Bp); if (inter.length < 3) return;
    const area = Math.abs(polyArea(inter)); if (area < MIN_AREA) return;
    const sa = srgb(a.c); const sb = srgb(b.c); const dc = Math.max(Math.abs(sa[0] - sb[0]), Math.abs(sa[1] - sb[1]), Math.abs(sa[2] - sb[2])); if (dc < COLOUR_DIFF) return;
    // where (world): the overlap's middle; a few samples to see if a third solid hides it all
    const cx = inter.reduce((s, p) => s + p[0], 0) / inter.length; const cy = inter.reduce((s, p) => s + p[1], 0) / inter.length;
    const back = ([x, y]) => [0, 1, 2].map((k) => U[k] * x + V[k] * y + a.n[k] * a.d);
    const gap = Math.abs(dot(b.n, back([cx, cy])) - b.d); if (gap > tol) return;
    const samples = [[cx, cy], ...inter.map(([x, y]) => [cx + (x - cx) * 0.8, cy + (y - cy) * 0.8])];
    if (samples.every((s) => covered(back(s), a.n, a.boxId, b.boxId))) return;
    const key = `${a.boxId}:${b.boxId}:${a.n.map((x) => Math.round(x)).join()}`; if (seen.has(key)) return; seen.add(key);
    const bx = (i) => ({ lo: boxes[i].lo.map((x) => +x.toFixed(3)), hi: boxes[i].hi.map((x) => +x.toFixed(3)) });
    found.push({ boxes: [bx(a.boxId), bx(b.boxId)], a: a.thing, b: b.thing, ma: a.mesh.name, mb: b.mesh.name, boxA: a.boxId, boxB: b.boxId, gap, area, at: back([cx, cy]).map((x) => +x.toFixed(2)), n: a.n.map((x) => +x.toFixed(2)), colours: [hex(a.c), hex(b.c)] });
  };
  // pairs. Faces of boxes standing square (nearly all) are bucketed by their plane (axis, side, depth); the few tilted ones
  // (a roof, a leaning thing) are tried against every face near them.
  const SQ = 0.9998; const Q = tol * 2;
  const planes = new Map(); const tilted = [];
  quads.forEach((q, i) => {
    const ax = q.n.findIndex((x) => Math.abs(x) > SQ);
    if (ax < 0) { tilted.push(i); return; }
    q.ax = ax; const k = `${ax}${q.n[ax] > 0 ? '+' : '-'}${Math.round(q.d / Q)}`;
    if (!planes.has(k)) planes.set(k, []); planes.get(k).push(i);
  });
  const done = new Set();
  for (const [k, list] of planes) {
    const dq = Number(k.slice(2)); const nxt = planes.get(`${k.slice(0, 2)}${dq + 1}`) || [];
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) test(list[i], list[j]);
      for (const j of nxt) test(list[i], j);
    }
  }
  if (tilted.length) {
    for (let i = 0; i < quads.length; i += 1) { const q = quads[i]; bb(q); const cs = cellsOf(q.lo, q.hi); if (!cs) { (qgrid.get(-1) || qgrid.set(-1, []).get(-1)).push(i); continue; } for (const c of cs) (qgrid.get(c) || qgrid.set(c, []).get(c)).push(i); }
    for (const ia of tilted) {
      const q = quads[ia]; const cs = cellsOf(q.lo, q.hi); const near = new Set(cs ? [...cs.flatMap((c) => qgrid.get(c) || []), ...(qgrid.get(-1) || [])] : quads.keys());
      for (const ib of near) { if (ib === ia) continue; const k = ia < ib ? ia * 1e7 + ib : ib * 1e7 + ia; if (done.has(k)) continue; done.add(k); test(ia, ib); }
    }
  }
  return Object.assign(found, { stats: { quads: quads.length, boxes: boxes.length, meshes, skipped } });
}

/** group by the pair of things */
export function groupZFight(found) {
  const m = new Map();
  for (const f of found) { const k = f.a === f.b ? f.a : [f.a, f.b].sort().join(' x '); const e = m.get(k) || { key: k, n: 0, area: 0, ex: f }; e.n += 1; e.area += f.area; m.set(k, e); }
  return [...m.values()].sort((x, y) => y.area - x.area);
}
export function formatZFight(found) {
  return groupZFight(found).map((e) => `${e.key}: ${e.n} faces, ${(e.area * 1e4).toFixed(0)} cm2, e.g. ${e.ex.colours.join(' / ')} at (${e.ex.at.join(', ')}) facing (${e.ex.n.join(', ')}), gap ${(e.ex.gap * 1000).toFixed(1)} mm`);
}

/** Things running through each other: two boxes of DIFFERENT things (a curtain and a shelf, a shelf and a window frame) whose
 *  volumes overlap by more than `depth` on every axis (a seat cushion's touch, a lamp standing on a table, do not count). */
export function detectOverlaps(scene, opts = {}) {
  const { boxes } = collect(scene, opts); const depth = opts.depth ?? 0.03;
  const grid = new Map(); const big = [];
  boxes.forEach((b, i) => {
    const a = b.lo.map((x) => Math.floor(x / CELL)); const c = b.hi.map((x) => Math.floor(x / CELL));
    if ((c[0] - a[0] + 1) * (c[1] - a[1] + 1) * (c[2] - a[2] + 1) > 600) { big.push(i); return; }
    for (let x = a[0]; x <= c[0]; x += 1) for (let y = a[1]; y <= c[1]; y += 1) for (let z = a[2]; z <= c[2]; z += 1) { const k = ck(x, y, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  });
  const pen = (A, B) => { // least overlap over the 15 separating axes (A, B: centre, three axes, half sizes)
    const axes = [...A.ax, ...B.ax];
    for (const u of A.ax) for (const v of B.ax) { const c = cross(u, v); const l = Math.hypot(...c); if (l > 1e-6) axes.push(c.map((x) => x / l)); }
    const d = [B.ctr[0] - A.ctr[0], B.ctr[1] - A.ctr[1], B.ctr[2] - A.ctr[2]]; let least = Infinity;
    for (const ax of axes) {
      const ra = A.ax.reduce((s, u, i) => s + A.half[i] * Math.abs(dot(u, ax)), 0); const rb = B.ax.reduce((s, u, i) => s + B.half[i] * Math.abs(dot(u, ax)), 0);
      least = Math.min(least, ra + rb - Math.abs(dot(d, ax))); if (least <= 0) return 0;
    }
    return least;
  };
  const found = []; const done = new Set();
  const check = (i, j) => {
    const A = boxes[i]; const B = boxes[j]; if (A.thing === B.thing) return;
    if (A.tag && B.tag && A.tag.state === B.tag.state && A.tag.variant !== B.tag.variant) return;
    const k = i < j ? i * 1e7 + j : j * 1e7 + i; if (done.has(k)) return; done.add(k);
    if (A.lo.some((x, a) => x > B.hi[a]) || B.lo.some((x, a) => x > A.hi[a])) return;
    const p = pen(A, B); if (p > depth) found.push({ a: A.thing, b: B.thing, ma: A.mesh.name, mb: B.mesh.name, depth: p, boxes: [{ lo: A.lo.map((x) => +x.toFixed(3)), hi: A.hi.map((x) => +x.toFixed(3)) }, { lo: B.lo.map((x) => +x.toFixed(3)), hi: B.hi.map((x) => +x.toFixed(3)) }] });
  };
  for (const list of grid.values()) for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) check(list[i], list[j]);
  for (const i of big) for (let j = 0; j < boxes.length; j += 1) if (i !== j) check(i, j);
  return found;
}
export function formatOverlaps(found) {
  const m = new Map(); for (const f of found) { const k = [f.a, f.b].sort().join(' x '); const e = m.get(k) || { k, n: 0, depth: 0, ex: f }; e.n += 1; e.depth = Math.max(e.depth, f.depth); m.set(k, e); }
  return [...m.values()].sort((x, y) => y.depth - x.depth).map((e) => `${e.k}: ${e.n} box pairs, deepest ${(e.depth * 100).toFixed(1)} cm, e.g. ${JSON.stringify(e.ex.boxes)}`);
}

// ---- what the two tests share (stage/test/zfight.test.js, app/test/zfight-zoo.test.js)

// Flickers left as they are: 'thing' or 'a x b' (the names formatZFight prints) -> the reason in words. Nothing is left.
export const ZFIGHT_ALLOW = {};

// Things that run through each other on purpose: [thing, thing, why]; '*' ends a prefix. Everything else must keep apart.
export const OVERLAP_ALLOW = [
  ['item:bedLamp', 'item:nightstand', 'the lamp\'s foot sinks 1 cm into the nightstand\'s top'],
  ['item:rug', 'item:*', 'furniture stands on the rug: its feet sink into the rug\'s 2-3 cm pile'],
  ['item:bedRug', 'item:*', 'the bed\'s feet sink into the rug\'s pile'],
  ['item:laundryLine', 'item:laundryPost*', 'the line is tied to the posts\' tops: a rope through a post'],
  ['item:breadTable', 'item:diningTable', 'the loaf stands on the table: the cloth under it is 2 cm thick'],
  ['porch*', '*', 'the porch deck is one slab under the posts and the door: things stand in it, the front wall stands on it'],
  ['floor', '*', 'the floor boards are 4 cm thick, the walls and things stand in them'],
  ['roof', '*', 'the gable of the walls goes up into the roof; the chimney comes out through it'],
  ['snowRoof', '*', 'snow on the roof: a slab over the shingles, the gable and the chimney go through it'],
  ['porchRoof', '*', 'the porch roof lies on the porch posts'],
  ['chimney', '*', 'the chimney comes out through the roof'],
  ['door', 'wall:front', 'the open door leaf swings in: its hinge edge is in the jamb'],
  ['item:fence', 'item:hill', 'the fence posts stand in the hill\'s foot'],
  ['item:coop', 'item:coopFence', 'the coop\'s legs stand in the fence rail'],
  ['item:bridge', 'item:pond', 'the bridge boards lie on the pond\'s rim'],
  ['item:distant', 'item:*', 'the far ground is one big slab under the whole yard'],
  ['wall:*', 'wall:*', 'walls meet at the corners: the plank of one is 1 cm into the next'],
];
const matchName = (pat, n) => (pat === '*' ? true : pat.endsWith('*') ? n.startsWith(pat.slice(0, -1)) : n === pat);
export const overlapAllowed = (a, b) => OVERLAP_ALLOW.some(([p, q]) => (matchName(p, a) && matchName(q, b)) || (matchName(p, b) && matchName(q, a)));

export const SKIP = (o, names) => /nana|animal|butterfly|hen\b|cat\b|dog\b/i.test(names);

/** every scene state the live shows (the first, the stage's own: spring, blanket made, curtains open, door open, is the caller's): calls fn(label) in each */
export async function eachState(stage, fn) {
  const settle = (n = 40) => { for (let i = 0; i < n; i += 1) stage.update(1); };
  for (const season of ['summer', 'autumn', 'winter']) { stage.setSeason(season); settle(); await fn(`season ${season}`); }
  stage.setSeason('spring'); settle();
  for (const b of [0, 1]) { stage.setState('blanket', b); settle(); await fn(`blanket ${b}`); }
  stage.setState('blanket', 'made'); stage.setState('curtains', 1); settle();
  const door = stage.home.door; const rot = door.rotation.y; door.rotation.y = 0; // (shut)
  await fn('curtains drawn, door shut');
  door.rotation.y = rot; stage.setState('curtains', 0); settle();
}
