// Shapes as data -> ONE skinned geometry with vertex colours (the cat and the pug: one draw call each). Every shape is
// written in the pet's rest space (metres, y up, facing +z, its left = +x); every bone's rest turn is none, so a bone is
// only a point. A shape hangs on one bone (`on: 'head'`) or on a row of bones along an axis (`on: { axis: 'z',
// stops: [[z, bone]…] }`: the skin bends smoothly between two stops: the back, the legs, the tail).
//   { box: [w, h, d], at, bevel, cells: [nx, ny, nz], paint: { front, side, back, top, bottom } }   a block with cut edges;
//        cells: its faces in a grid (the two outer lines of cells are the cut edge), paint: rows of letters (palette keys),
//        top row first; front: from -x to +x; side: from the front to the back (both sides the same); top: from the front
//   { disc: r, n, depth, front, at }   a round (n sides) button, its small front face (front × r) at `at` + depth in z
//   { poly: [[x, y]…], depth, at }     a flat convex outline with a thickness, from `at` z forward
//   common: c (palette key: a hex, or [hex, k]: brighter than 1, so the live's white taming leaves an eye's white white), rot [x, y, z] (about at), taper [kx, kz] (a box's lower end against its upper one)
import * as THREE from 'three';

const _v = new THREE.Vector3(); const _q = new THREE.Quaternion(); const _e = new THREE.Euler(); const _c = new THREE.Color();
const _a = new THREE.Vector3(); const _b = new THREE.Vector3(); const _n = new THREE.Vector3();

const lines = (len, n, bevel) => { // the grid lines along one axis: the cut edge's cell, even cells, the cut edge's cell
  const h = len / 2; if (n <= 2 || !bevel) { const o = []; for (let i = 0; i <= Math.max(1, n); i += 1) o.push(-h + (len * i) / Math.max(1, n)); return o; }
  const o = [-h]; for (let i = 0; i <= n - 2; i += 1) o.push(-h + bevel + ((len - 2 * bevel) * i) / (n - 2)); o.push(h); return o;
};

/** The quads (and triangles) of one shape: [{ p: [[x,y,z]…], c: key }], in the rest space. */
export function facesOf(s) {
  const out = []; const at = s.at || [0, 0, 0];
  if (s.rot) _q.setFromEuler(_e.set(...s.rot));
  const place = (x, y, z) => { _v.set(x, y, z); if (s.rot) _v.applyQuaternion(_q); return [_v.x + at[0], _v.y + at[1], _v.z + at[2]]; };
  if (s.box) {
    const [w, h, d] = s.box; const b = s.bevel || 0; const cells = s.cells || (b ? [3, 3, 3] : [1, 1, 1]);
    const L = [lines(w, cells[0], b), lines(h, cells[1], b), lines(d, cells[2], b)]; const H = [w / 2, h / 2, d / 2];
    const tp = s.taper || [1, 1]; const pull = b * (s.round == null ? 0.42 : s.round);
    const pt = (x, y, z) => { // (an edge: both its sides drawn in; a corner: all three)
      const ex = Math.abs(x) > H[0] - 1e-9; const ey = Math.abs(y) > H[1] - 1e-9; const ez = Math.abs(z) > H[2] - 1e-9;
      const n = ex + ey + ez; const k = b && n > 1 ? pull * (n > 2 ? 1.35 : 1) : 0;
      let X = ex ? x - Math.sign(x) * k : x; const Y = ey ? y - Math.sign(y) * k : y; let Z = ez ? z - Math.sign(z) * k : z;
      const u = (y + H[1]) / h; X *= tp[0] + (1 - tp[0]) * u; Z *= tp[1] + (1 - tp[1]) * u;
      return place(X, Y, Z);
    };
    const P = s.paint || {}; const key = (rows, r, c) => { const row = rows && rows[Math.min(rows.length - 1, r)]; const k = row && row[Math.min(row.length - 1, c)]; return k && k !== '.' && k !== ' ' ? k : s.c; };
    const [nx, ny, nz] = L.map((l) => l.length - 1);
    for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
      const [x0, x1, y0, y1] = [L[0][i], L[0][i + 1], L[1][j], L[1][j + 1]];
      out.push({ p: [pt(x0, y0, H[2]), pt(x1, y0, H[2]), pt(x1, y1, H[2]), pt(x0, y1, H[2])], c: key(P.front, ny - 1 - j, i) });
      out.push({ p: [pt(x1, y0, -H[2]), pt(x0, y0, -H[2]), pt(x0, y1, -H[2]), pt(x1, y1, -H[2])], c: key(P.back, ny - 1 - j, i) });
    }
    for (let j = 0; j < ny; j += 1) for (let k = 0; k < nz; k += 1) {
      const [z0, z1, y0, y1] = [L[2][k], L[2][k + 1], L[1][j], L[1][j + 1]]; const c = key(P.side, ny - 1 - j, nz - 1 - k);
      out.push({ p: [pt(H[0], y0, z1), pt(H[0], y0, z0), pt(H[0], y1, z0), pt(H[0], y1, z1)], c });
      out.push({ p: [pt(-H[0], y0, z0), pt(-H[0], y0, z1), pt(-H[0], y1, z1), pt(-H[0], y1, z0)], c });
    }
    for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
      const [x0, x1, z0, z1] = [L[0][i], L[0][i + 1], L[2][k], L[2][k + 1]];
      out.push({ p: [pt(x0, H[1], z1), pt(x1, H[1], z1), pt(x1, H[1], z0), pt(x0, H[1], z0)], c: key(P.top, nz - 1 - k, i) });
      if (!s.open) out.push({ p: [pt(x0, -H[1], z0), pt(x1, -H[1], z0), pt(x1, -H[1], z1), pt(x0, -H[1], z1)], c: key(P.bottom, nz - 1 - k, i) });
    }
  } else if (s.disc) {
    const n = s.n || 8; const r1 = s.disc * (s.front || 0.75); const z0 = 0; const z1 = s.depth; const zm = z0 + (z1 - z0) * 0.45; const sy = s.sy || 1;
    const ring = (r, z) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r * sy, z]; });
    const A = ring(s.disc, z0); const M = ring(s.disc, zm); const F = ring(r1, z1);
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      out.push({ p: [place(...A[i]), place(...A[j]), place(...M[j]), place(...M[i])], c: s.c }, { p: [place(...M[i]), place(...M[j]), place(...F[j]), place(...F[i])], c: s.c });
    }
    for (let i = 1; i < n - 1; i += 2) out.push({ p: [F[0], F[i], F[i + 1], ...(i + 2 < n ? [F[i + 2]] : [])].map((q) => place(...q)), c: s.c });
  } else if (s.poly) {
    const P = s.poly; const n = P.length; const z1 = s.depth; const f = s.front || 1; let cx = 0; let cy = 0; for (const p of P) { cx += p[0] / n; cy += p[1] / n; }
    const F = P.map(([x, y]) => [cx + (x - cx) * f, cy + (y - cy) * f, z1]);
    for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; out.push({ p: [place(P[i][0], P[i][1], 0), place(P[j][0], P[j][1], 0), place(...F[j]), place(...F[i])], c: s.side || s.c }); }
    for (let i = 1; i < n - 1; i += 1) out.push({ p: [place(...F[0]), place(...F[i]), place(...F[i + 1])], c: s.c });
    if (!s.open) for (let i = 1; i < n - 1; i += 1) out.push({ p: [place(P[0][0], P[0][1], 0), place(P[i + 1][0], P[i + 1][1], 0), place(P[i][0], P[i][1], 0)], c: s.back || s.c });
  }
  return out;
}

/** The shapes of a pet -> one BufferGeometry: position, normal, colour, skinIndex, skinWeight. bones: [{ name, at }]. */
export function buildGeometry(shapes, palette, bones) {
  const id = Object.fromEntries(bones.map((b, i) => [b.name, i]));
  const pos = []; const nor = []; const col = []; const si = []; const sw = []; const idx = [];
  const weigh = (on, p) => {
    if (typeof on === 'string') { if (!(on in id)) throw new Error(`no bone ${on}`); return [id[on], 0, 1, 0]; }
    const x = p[{ x: 0, y: 1, z: 2 }[on.axis]]; const S = on.stops;
    if ((x - S[0][0]) * (S.at(-1)[0] - S[0][0]) <= 0) return [id[S[0][1]], 0, 1, 0];
    for (let i = 0; i < S.length - 1; i += 1) {
      const u = (x - S[i][0]) / (S[i + 1][0] - S[i][0]);
      if (u >= 0 && u <= 1) { const k = u * u * (3 - 2 * u); return [id[S[i][1]], id[S[i + 1][1]], 1 - k, k]; }
    }
    return [id[S.at(-1)[1]], 0, 1, 0];
  };
  for (const s of shapes) for (const f of facesOf(s)) {
    const pc = palette[f.c]; if (pc == null) throw new Error(`no colour "${f.c}"`);
    if (Array.isArray(pc)) _c.setHex(pc[0]).multiplyScalar(pc[1]); else _c.setHex(pc); const base = pos.length / 3;
    _a.set(...f.p[1]).sub(_b.set(...f.p[0])); _n.set(...f.p[2]).sub(_b); _n.crossVectors(_a, _n).normalize();
    for (const p of f.p) { pos.push(...p); nor.push(_n.x, _n.y, _n.z); col.push(_c.r, _c.g, _c.b); const w = weigh(s.on, p); si.push(w[0], w[1], 0, 0); sw.push(w[2], w[3], 0, 0); }
    idx.push(base, base + 1, base + 2); if (f.p.length > 3) idx.push(base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(idx);
  return g;
}
