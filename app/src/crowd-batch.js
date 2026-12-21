/**
 * All the visitors in ONE draw call (and one in the shadow pass), whatever their number: a visitor was ~38 meshes, 300 of
 * them ~13 000 calls a frame, all paid on the page's one thread (docs/VISITORS.md, the crowd measured). After the Zoo's
 * crowd-instanced.js (300 people posed each frame in one draw), with what this body needs:
 *  - a visitor is the stage's own Nana body and nothing but boxes (model.js bake): each box is one instance {centre, half,
 *    turn, colour, whose, on which bone}, copied once into a shared pool (crowd-rules.js ChunkPool). Its bones' matrices go
 *    to its row of a float texture at each pose; the shader (crowd-shader.js) puts the boxes on them. The same boxes, the
 *    same bones, the same material as its own meshes: the same picture, so there is no "far" copy and no tier to pop.
 *  - the face (mood, blink, the talking mouth), a thing in a hand and the zZ / notes are pieces of their own: shown = in
 *    the pool, hidden = its chunks free again.
 *  - a visitor may be posed only every few frames (visitors-crowd.js): `mix` runs from the pose before to the pose now.
 * The body itself stays the visitor's (all of nana.js works on its bones); it is only out of the scene graph, so three has
 * nothing to walk, sort or draw for it.
 *
 *   const batch = createCrowdBatch({ parent, max })   batch.add(nana)  batch.pose(nana)  batch.place(nana, u)  batch.flush()  batch.remove(nana)
 */
import * as THREE from 'three';
import { BONES } from '../../stage/src/nana/rig.js';
import { toonMaterial } from '../../stage/src/nana/model.js';
import { BOX_F, CHUNK, BOXES_EACH, PART_NODES, PROP_NODE, EXTRA_NODE, EXTRAS, TEXELS, nodeTexel, CASTS, TAKES, packRef, packColour, ChunkPool, Rows, chunksFor } from './crowd-rules.js';
import { crowdHook } from './crowd-shader.js';

const BONE_N = BONES.length; const BONE_I = new Map(BONES.map((b, i) => [b[0], i]));
const PARENT = BONES.map((b) => (b[1] ? BONE_I.get(b[1]) : -1));
const PART_BONE = PART_NODES.map((n) => BONE_I.get(n));
const HEAD_BONE = BONE_I.get('Head'); const HEAD_NODE = PART_NODES.indexOf('Head');
const HANDS = ['Right', 'Left']; const HAND_BONE = { Right: BONE_I.get('RightHand'), Left: BONE_I.get('LeftHand') };
const R = new Float64Array(BONE_N * 12); // every bone in the visitor's frame (affine rows), of the one being posed
const NONE = [];
const JUMP_M = 0.45; // m: more than anybody walks (1.8 m/s) or is pushed between two poses; a slot of the queue is more

/** The boxes a bake() made (24 vertices each, its six sides in its own order), back as boxes: a Float32Array of BOX_F each (ref left 0). */
export function boxesOf(geometry) {
  if (geometry.userData.boxes) return geometry.userData.boxes;
  const P = geometry.attributes.position.array, N = geometry.attributes.normal.array, C = geometry.attributes.color.array;
  const n = P.length / 72; if (!Number.isInteger(n)) throw new Error('boxesOf: not a bake() of boxes');
  const out = new Float32Array(n * BOX_F);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const mid = (b, s, k) => { let v = 0; for (let i = 0; i < 4; i += 1) v += P[(b * 24 + s * 4 + i) * 3 + k]; return v / 4; }; // the middle of side s
  const half = (b, s) => Math.hypot(mid(b, s, 0) - mid(b, s + 1, 0), mid(b, s, 1) - mid(b, s + 1, 1), mid(b, s, 2) - mid(b, s + 1, 2)) / 2;
  for (let b = 0; b < n; b += 1) {
    const o = b * BOX_F, v = b * 72;
    for (let k = 0; k < 3; k += 1) out[o + k] = (mid(b, 0, k) + mid(b, 1, k)) / 2;
    out[o + 3] = packColour(C[v], C[v + 1], C[v + 2]);
    out[o + 4] = half(b, 0); out[o + 5] = half(b, 2); out[o + 6] = half(b, 4);
    m.makeBasis(x.fromArray(N, v), y.fromArray(N, v + 24), z.fromArray(N, v + 48)); q.setFromRotationMatrix(m);
    out[o + 8] = q.x; out[o + 9] = q.y; out[o + 10] = q.z; out[o + 11] = q.w;
  }
  geometry.userData.boxes = out;
  return out;
}

/** The unit box with bake()'s own sides, corners and triangles; `position` stays zero (any other material draws nothing). */
function unitBox() {
  const g = new THREE.InstancedBufferGeometry();
  const SIDES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  const corner = [], normal = [], index = [];
  for (const [n, u, v] of SIDES) {
    const b = corner.length / 3;
    for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(n[0] + u[0] * p + v[0] * q, n[1] + u[1] * p + v[1] * q, n[2] + u[2] * p + v[2] * q); normal.push(...n); }
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(72), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

export function createCrowdBatch({ parent, max = 300 } = {}) {
  const ROWS = max + 1;
  const pool = new ChunkPool(max * chunksFor(BOXES_EACH)); const rows = new Rows(max);
  const data = new Float32Array(TEXELS * 4 * ROWS);
  const tex = new THREE.DataTexture(data, TEXELS, ROWS, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const boxes = new THREE.InstancedInterleavedBuffer(new Float32Array(pool.size * CHUNK * BOX_F), BOX_F, 1);
  boxes.setUsage(THREE.DynamicDrawUsage);
  const B = boxes.array;
  const geo = unitBox();
  geo.setAttribute('aBoxC', new THREE.InterleavedBufferAttribute(boxes, 4, 0));
  geo.setAttribute('aBoxH', new THREE.InterleavedBufferAttribute(boxes, 4, 4));
  geo.setAttribute('aBoxQ', new THREE.InterleavedBufferAttribute(boxes, 4, 8));
  geo.instanceCount = 0;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1e6, -1e6, -1e6), new THREE.Vector3(1e6, 1e6, 1e6));
  const uniforms = { uCrowd: { value: tex } };
  const mat = toonMaterial();
  mat.onBeforeCompile = (sh) => crowdHook(sh, uniforms); mat.customProgramCacheKey = () => 'visitorCrowd';
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (sh) => crowdHook(sh, uniforms, true); depth.customProgramCacheKey = () => 'visitorCrowdDepth';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'visitors:crowd'; mesh.customDepthMaterial = depth;
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false;
  mesh.raycast = () => {}; // (nothing asks the batch where it is hit: the visitors are in none of the page's ray lists)
  // the last lens of the picture (a perspective one): who is how big in it (visitors-crowd.js)
  const lens = { on: false, frustum: new THREE.Frustum(), pos: new THREE.Vector3(), k: 1 };
  const _pm = new THREE.Matrix4(), _inv = new THREE.Matrix4();
  mesh.onBeforeRender = (r, s, cam) => {
    if (!cam.isPerspectiveCamera) return;
    _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(mesh.matrixWorld);
    lens.frustum.setFromProjectionMatrix(_pm); lens.pos.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(_inv.copy(mesh.matrixWorld).invert());
    lens.k = cam.projectionMatrix.elements[5] * 540; lens.on = true; // (px of a 1080-line picture per metre at 1 m)
  };
  if (parent) parent.add(mesh);
  // the visitors' bodies hang here, outside the scene
  const holder = new THREE.Group(); holder.name = 'visitors:bodies';
  const slots = new Map(); // nana -> slot
  const stats = { added: 0, removed: 0, full: 0, poses: 0 };

  /* ── the pool ── */
  // (three empties updateRanges after an upload; before the first one, or with no renderer at all (node), the whole buffer goes up)
  let whole = true; boxes.onUpload(() => { whole = false; });
  function touch(c, n) {
    boxes.needsUpdate = true;
    if (whole) return;
    if (boxes.updateRanges.length > 600) { boxes.clearUpdateRanges(); whole = true; return; }
    boxes.addUpdateRange(c * CHUNK * BOX_F, n * CHUNK * BOX_F);
  }
  function touchAll(chunks) { for (let i = 0; i < chunks.length;) { let j = i; while (j + 1 < chunks.length && chunks[j + 1] === chunks[j] + 1) j += 1; touch(chunks[i], j - i + 1); i = j + 1; } }
  /** Boxes into the pool on a node of a row: true when they fit. */
  function show(piece, src, row, node, flags) {
    const n = src.length / BOX_F;
    if (!pool.alloc(chunksFor(n), piece.chunks)) { stats.full += 1; return false; }
    fill(piece.chunks, 0, src, packRef(row, node, flags)); piece.n = n;
    touchAll(piece.chunks); geo.instanceCount = pool.top * CHUNK;
    return true;
  }
  /** `src` from box `at` of the chunks on, and the rest of the last chunk emptied. */
  function fill(chunks, at, src, ref) {
    const n = src.length / BOX_F;
    for (let i = 0; i < n; i += 1) {
      const k = at + i, o = (chunks[(k / CHUNK) | 0] * CHUNK + (k % CHUNK)) * BOX_F, s = i * BOX_F;
      for (let f = 0; f < BOX_F; f += 1) B[o + f] = src[s + f];
      B[o + 7] = ref;
    }
    for (let k = at + n; k % CHUNK; k += 1) { const o = (chunks[(k / CHUNK) | 0] * CHUNK + (k % CHUNK)) * BOX_F; B.fill(0, o, o + BOX_F); }
    return at + n;
  }
  function hide(piece) {
    if (!piece.chunks.length) return;
    for (const c of piece.chunks) B.fill(0, c * CHUNK * BOX_F, (c + 1) * CHUNK * BOX_F);
    touchAll(piece.chunks); pool.free(piece.chunks); piece.chunks.length = 0; piece.n = 0;
    geo.instanceCount = pool.top * CHUNK;
  }
  const flagsOf = (m) => (m.castShadow ? CASTS : 0) | (m.receiveShadow ? TAKES : 0);

  /* ── a visitor ── */
  /** Its body into the batch, its meshes out of the bone tree (what reads them, director/live-v2.js stageShape, still finds them). False: no room (it keeps its own meshes in the scene). */
  function add(nana) {
    if (slots.has(nana)) return true;
    const M = nana.model, row = rows.take(); if (row < 0) { stats.full += 1; return false; }
    const s = { row, bank: 0, posed: false, body: { chunks: [], n: 0 }, dyn: [], face: M.face, faceNew: true, bones: BONES.map(([n]) => M.bones[n]), from: { x: 0, y: 0, z: 0, h: 0 }, at: { x: 0, y: 0, z: 0 }, head: new Float64Array(6), h: nana.heading, u: 1, ease: false, nana };
    // the body: every part's boxes on its bone, the hat with the head
    const list = []; let n = 0;
    const put = (mesh, node) => { if (!mesh) return; const src = boxesOf(mesh.geometry); list.push([src, packRef(row, node, flagsOf(mesh))]); n += src.length / BOX_F; };
    PART_NODES.forEach((name, i) => put(M.parts[name], i)); put(M.hat, HEAD_NODE);
    if (Object.keys(M.parts).some((k) => !PART_NODES.includes(k)) || !pool.alloc(chunksFor(n), s.body.chunks)) { rows.give(row); stats.full += 1; return false; }
    let at = 0; for (const [src, ref] of list) at = fill(s.body.chunks, at, src, ref);
    s.body.n = n; touchAll(s.body.chunks); geo.instanceCount = pool.top * CHUNK;
    // the parts leave the bones (fewer matrices at every step): each keeps its box and stands where its bone stands
    for (const [name, m] of Object.entries(M.parts)) { lighten(m); m.removeFromParent(); m.matrixWorld = M.bones[name].matrixWorld; }
    if (M.hat) { lighten(M.hat); M.hat.removeFromParent(); M.hat.matrixWorld = M.bones.Head.matrixWorld; M.hat.userData.seatObj?.removeFromParent(); }
    M.face.root.removeFromParent();
    const refresh = M.face.refresh; M.face.refresh = function crowdRefresh() { refresh.call(this); s.faceNew = true; };
    // (the bones' Euler angles are read by nobody: not worked out at every turn)
    for (const b of s.bones) b.quaternion._onChange(() => {});
    // the name tag's anchor is where the visitor is DRAWN (between two poses its own bones are a little ahead)
    M.bones.HeadTop_End.getWorldPosition = (out) => headTop(s, out);
    slots.set(nana, s); nana.object3d.removeFromParent(); holder.add(nana.object3d);
    const p = nana.position; s.from.x = s.at.x = p.x; s.from.y = s.at.y = p.y; s.from.z = s.at.z = p.z; s.from.h = nana.heading;
    stats.added += 1; mesh.visible = true;
    return true;
  }
  /** Its vertices are in the pool: only the box round them stays. */
  function lighten(m) {
    const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const l = new THREE.BufferGeometry(); l.boundingBox = g.boundingBox; l.boundingSphere = g.boundingSphere; m.geometry = l; g.dispose();
  }
  function remove(nana) {
    const s = slots.get(nana); if (!s) return;
    slots.delete(nana); hide(s.body); for (const d of s.dyn) if (d) hide(d);
    data.fill(0, s.row * TEXELS * 4, (s.row + 1) * TEXELS * 4); rows.give(s.row); dirty(s.row);
    holder.remove(nana.object3d); delete nana.model.bones.HeadTop_End.getWorldPosition;
    stats.removed += 1; if (!slots.size) { mesh.visible = false; lens.on = false; }
  }

  /** The pieces that come and go: `k` in the slot's list shows `m` (a mesh of bake(), null = nothing) on `node`. */
  function piece(s, k, m, node) {
    let d = s.dyn[k]; if (!d) { if (!m) return; d = s.dyn[k] = { chunks: [], n: 0, m: null }; }
    if (d.m === m) return;
    hide(d); d.m = m; if (m) { if (!show(d, boxesOf(m.geometry), s.row, node, flagsOf(m))) d.m = null; }
  }
  const PROP_K = 4, EXTRA_K = 6; // dyn: 0–3 the face, 4–5 the hands, 6… the zZ / notes
  function pieces(s, nana) {
    if (s.faceNew) {
      s.faceNew = false; let k = 0;
      // (hidden ones first: their chunks are free for the shown)
      for (let i = 0; i < 4; i += 1) { const d = s.dyn[i]; if (d && d.m && !d.m.visible) { hide(d); d.m = null; } }
      for (const m of s.face.cache.values()) if (m.visible && !on(s, m)) { while (s.dyn[k] && s.dyn[k].m) k += 1; piece(s, k, m, HEAD_NODE); }
    }
    const P = nana.model.props;
    for (let i = 0; i < 2; i += 1) { const sh = P.shown[HANDS[i]], m = sh.name && sh.s > 0.001 ? P.cache.get(`${sh.name}:${HANDS[i]}`) : null; piece(s, PROP_K + i, m && m.visible ? m : null, PROP_NODE[HANDS[i]]); }
    const X = nana.zz && nana.zz.visible ? nana.zz.children : nana.notes && nana.notes.visible ? nana.notes.children : NONE;
    if (X.length || s.dyn.length > EXTRA_K) for (let i = 0; i < EXTRAS; i += 1) piece(s, EXTRA_K + i, X[i] && X[i].visible ? X[i] : null, EXTRA_NODE + i);
  }
  const on = (s, m) => { for (let i = 0; i < 4; i += 1) if (s.dyn[i] && s.dyn[i].m === m) return true; return false; };

  /** A row's texels of a node: `R` at bone `b`, times the thing's own matrix `m` (a prop, a zZ). */
  function write(row, bank, node, b, m) {
    let o = (row * TEXELS + nodeTexel(bank, node)) * 4;
    if (!m) { const r = b * 12; for (let k = 0; k < 12; k += 1) data[o + k] = R[r + k]; return; }
    const e = m.elements;
    for (let i = 0; i < 3; i += 1, o += 4) {
      const r = b < 0 ? -1 : b * 12 + i * 4, a0 = b < 0 ? (i === 0 ? 1 : 0) : R[r], a1 = b < 0 ? (i === 1 ? 1 : 0) : R[r + 1], a2 = b < 0 ? (i === 2 ? 1 : 0) : R[r + 2], t = b < 0 ? 0 : R[r + 3];
      data[o] = a0 * e[0] + a1 * e[1] + a2 * e[2]; data[o + 1] = a0 * e[4] + a1 * e[5] + a2 * e[6]; data[o + 2] = a0 * e[8] + a1 * e[9] + a2 * e[10]; data[o + 3] = a0 * e[12] + a1 * e[13] + a2 * e[14] + t;
    }
  }
  /** Its bones as they stand now into the texture: the pose it had becomes the one before. `ease`: between the two over the next frames (place's u). */
  function pose(nana, ease = false) {
    const s = slots.get(nana); if (!s) return;
    stats.poses += 1;
    for (let i = 0; i < BONE_N; i += 1) {
      const b = s.bones[i], q = b.quaternion, t = b.position, x = q._x, y = q._y, z = q._z, w = q._w;
      const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      const m0 = 1 - (yy + zz), m1 = xy - wz, m2 = xz + wy, m4 = xy + wz, m5 = 1 - (xx + zz), m6 = yz - wx, m8 = xz - wy, m9 = yz + wx, m10 = 1 - (xx + yy);
      const o = i * 12, p = PARENT[i] * 12;
      if (p < 0) { R[o] = m0; R[o + 1] = m1; R[o + 2] = m2; R[o + 3] = t.x; R[o + 4] = m4; R[o + 5] = m5; R[o + 6] = m6; R[o + 7] = t.y; R[o + 8] = m8; R[o + 9] = m9; R[o + 10] = m10; R[o + 11] = t.z; continue; }
      for (let r = 0; r < 12; r += 4) {
        const a = R[p + r], c = R[p + r + 1], d = R[p + r + 2];
        R[o + r] = a * m0 + c * m4 + d * m8; R[o + r + 1] = a * m1 + c * m5 + d * m9; R[o + r + 2] = a * m2 + c * m6 + d * m10; R[o + r + 3] = a * t.x + c * t.y + d * t.z + R[p + r + 3];
      }
    }
    pieces(s, nana);
    const bank = s.bank = 1 - s.bank;
    for (let i = 0; i < PART_BONE.length; i += 1) write(s.row, bank, i, PART_BONE[i], null);
    for (let i = 0; i < 2; i += 1) {
      const d = s.dyn[PROP_K + i]; if (!d || !d.m) continue;
      d.m.updateMatrix(); write(s.row, bank, PROP_NODE[HANDS[i]], HAND_BONE[HANDS[i]], d.m.matrix);
      if (d.shown !== d.m) { d.shown = d.m; write(s.row, 1 - bank, PROP_NODE[HANDS[i]], HAND_BONE[HANDS[i]], d.m.matrix); } // (new in the hand: not from where the last thing was)
    }
    for (let i = 0; i < EXTRAS; i += 1) { const d = s.dyn[EXTRA_K + i]; if (d && d.m) { d.m.updateMatrix(); write(s.row, bank, EXTRA_NODE + i, -1, d.m.matrix); write(s.row, 1 - bank, EXTRA_NODE + i, -1, d.m.matrix); } }
    // the top of the head, before and now
    const H = s.head, T = s.bones[BONE_N_TOP].position, h = HEAD_BONE * 12;
    for (let k = 0; k < 3; k += 1) { H[k] = H[k + 3]; H[k + 3] = R[h + k * 4] * T.x + R[h + k * 4 + 1] * T.y + R[h + k * 4 + 2] * T.z + R[h + k * 4 + 3]; }
    if (!s.posed) { // (the first pose: nothing before it)
      s.posed = true; for (let k = 0; k < 3; k += 1) H[k] = H[k + 3];
      const a = (s.row * TEXELS + nodeTexel(bank, 0)) * 4, b = (s.row * TEXELS + nodeTexel(1 - bank, 0)) * 4, n = nodeTexel(1, 0) * 4 - nodeTexel(0, 0) * 4;
      data.copyWithin(b, a, a + n);
    }
    s.ease = ease;
  }
  /** Where the next stretch between two poses starts: where it is drawn now. */
  function mark(nana) { const s = slots.get(nana); if (s) { s.from.x = s.at.x; s.from.y = s.at.y; s.from.z = s.at.z; s.from.h = s.h; } }
  /** Its place this frame: `u` of the way (0..1) from the last mark to where it stands, and the same mix of the two poses. */
  function place(nana, u = 1) {
    const s = slots.get(nana); if (!s) return;
    const g = nana.object3d, o = s.row * TEXELS * 4, p = g.position;
    if (!g.visible) { data.fill(0, o, o + 12); return; }
    // (put somewhere else at once, the queue outside the gate moving up: there at once, never drawn on a way across the yard)
    if (s.ease && Math.hypot(p.x - s.from.x, p.z - s.from.z) > JUMP_M) s.ease = false;
    if (u >= 1 || !s.ease) { s.at.x = p.x; s.at.y = p.y; s.at.z = p.z; s.h = g.rotation.y; s.u = u = 1; } else {
      const f = s.from, dh = g.rotation.y - f.h; s.u = u;
      s.at.x = f.x + (p.x - f.x) * u; s.at.y = f.y + (p.y - f.y) * u; s.at.z = f.z + (p.z - f.z) * u; s.h = f.h + Math.atan2(Math.sin(dh), Math.cos(dh)) * u;
    }
    const c = Math.cos(s.h) * g.scale.x, n = Math.sin(s.h) * g.scale.x;
    if (g.rotation.x || g.rotation.z) { // (leaning: its whole matrix)
      g.updateMatrix(); const e = g.matrix.elements;
      for (let r = 0; r < 3; r += 1) { data[o + r * 4] = e[r]; data[o + r * 4 + 1] = e[4 + r]; data[o + r * 4 + 2] = e[8 + r]; }
    } else { data[o] = c; data[o + 1] = 0; data[o + 2] = n; data[o + 4] = 0; data[o + 5] = g.scale.y; data[o + 6] = 0; data[o + 8] = -n; data[o + 9] = 0; data[o + 10] = c; }
    data[o + 3] = s.at.x; data[o + 7] = s.at.y; data[o + 11] = s.at.z;
    data[o + 12] = u; data[o + 13] = s.bank;
  }
  function headTop(s, out) {
    const o = s.row * TEXELS * 4, H = s.head, u = s.u ?? 1, x = H[0] + (H[3] - H[0]) * u, y = H[1] + (H[4] - H[1]) * u, z = H[2] + (H[5] - H[2]) * u;
    out.set(data[o] * x + data[o + 1] * y + data[o + 2] * z + data[o + 3], data[o + 4] * x + data[o + 5] * y + data[o + 6] * z + data[o + 7], data[o + 8] * x + data[o + 9] * y + data[o + 10] * z + data[o + 11]);
    return parent ? out.applyMatrix4(parent.matrixWorld) : out;
  }
  /* ── the texture ── */
  const FEW = 24; // (a few visitors: their rows alone go up; more: the whole picture in one go)
  let first = true, cleared = 0; tex.onUpdate = () => { first = false; };
  function dirty(row) { if (row > cleared) cleared = row; }
  const rowRange = Array.from({ length: FEW + 1 }, (_, r) => ({ start: r * TEXELS * 4, count: TEXELS * 4 }));
  function flush() {
    const top = Math.max(rows.top, cleared); if (!top) return;
    tex.clearUpdateRanges(); if (!first && top <= FEW) for (let r = 1; r <= top; r += 1) tex.updateRanges.push(rowRange[r]);
    tex.needsUpdate = true; cleared = 0;
  }
  return {
    add, remove, pose, mark, place, flush, mesh, holder, lens, slots, stats, data,
    has: (nana) => slots.has(nana),
    /** Counts for the tests and the lab: visitors, boxes in the pool, boxes drawn at most (the drawn range). */
    count: () => { let n = 0; for (const s of slots.values()) { n += s.body.n; for (const d of s.dyn) if (d) n += d.n; } return { visitors: slots.size, boxes: n, range: geo.instanceCount, chunks: pool.count, rows: rows.top }; },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); depth.dispose(); tex.dispose(); slots.clear(); },
  };
}
const BONE_N_TOP = BONE_I.get('HeadTop_End');
