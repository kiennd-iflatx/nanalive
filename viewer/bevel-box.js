/**
 * Chamfered box. Local centre at the origin, size is the outer size in metres.
 * Front is −z, right is +x, top is +y (same frame as the pack).
 * A bevel of 0 is a sharp 12-triangle box. A bevel cuts the 12 edges and 8 corners:
 * 6 octagon faces + 12 edge quads + 8 corner triangles.
 *
 * Winding is not trusted from the corner order. Each triangle is flipped so its
 * geometric normal points the same way as the outward direction passed in.
 */

const TAG = { right: 0, left: 1, top: 2, bottom: 3, back: 4, front: 5, bevel: 6 };

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(a) {
  const L = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / L, a[1] / L, a[2] / L];
}

function pushTri(dst, tri, outward, tag) {
  const e1 = sub(tri[1], tri[0]), e2 = sub(tri[2], tri[0]);
  let n = cross(e1, e2);
  const area = Math.hypot(n[0], n[1], n[2]);
  if (area < 1e-10) return;
  if (dot(n, outward) < 0) tri = [tri[0], tri[2], tri[1]];
  n = norm(dot(n, outward) < 0 ? [-n[0], -n[1], -n[2]] : n);
  // recompute after possible swap so the stored normal matches the winding
  const f1 = sub(tri[1], tri[0]), f2 = sub(tri[2], tri[0]);
  n = norm(cross(f1, f2));
  for (const p of tri) {
    dst.pos.push(p[0], p[1], p[2]);
    dst.nor.push(n[0], n[1], n[2]);
    dst.tag.push(tag);
  }
}

function sharpBox(w, h, d) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const dst = { pos: [], nor: [], tag: [] };
  const faces = [
    { tag: TAG.right, n: [1, 0, 0], pts: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
    { tag: TAG.left, n: [-1, 0, 0], pts: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
    { tag: TAG.top, n: [0, 1, 0], pts: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { tag: TAG.bottom, n: [0, -1, 0], pts: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { tag: TAG.back, n: [0, 0, 1], pts: [[hx, -hy, hz], [-hx, -hy, hz], [-hx, hy, hz], [hx, hy, hz]] },
    { tag: TAG.front, n: [0, 0, -1], pts: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz]] },
  ];
  for (const f of faces) {
    pushTri(dst, [f.pts[0], f.pts[1], f.pts[2]], f.n, f.tag);
    pushTri(dst, [f.pts[0], f.pts[2], f.pts[3]], f.n, f.tag);
  }
  return pack(dst);
}

function pack(dst) {
  return {
    position: new Float32Array(dst.pos),
    normal: new Float32Array(dst.nor),
    tag: new Uint8Array(dst.tag),
  };
}

/**
 * @param {number} w
 * @param {number} h
 * @param {number} d
 * @param {number} bevel metres. 0 → sharp box.
 */
export function buildBox(w, h, d, bevel = 0) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const b = Math.min(bevel || 0, hx * 0.45, hy * 0.45, hz * 0.45);
  if (b < 1e-5) return sharpBox(w, h, d);

  const dst = { pos: [], nor: [], tag: [] };
  // Three vertices per corner. Keys are 'x'|'y'|'z' = which axis the vertex was pulled along.
  const C = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const key = `${sx},${sy},${sz}`;
    C[key] = {
      x: [sx * (hx - b), sy * hy, sz * hz],
      y: [sx * hx, sy * (hy - b), sz * hz],
      z: [sx * hx, sy * hy, sz * (hz - b)],
    };
  }
  const signs = [-1, 1];

  // Main faces: octagon of the two vertices that sit on that plane.
  const main = [
    { axis: 0, sign: 1, tag: TAG.right, pull: ['y', 'z'] },
    { axis: 0, sign: -1, tag: TAG.left, pull: ['y', 'z'] },
    { axis: 1, sign: 1, tag: TAG.top, pull: ['x', 'z'] },
    { axis: 1, sign: -1, tag: TAG.bottom, pull: ['x', 'z'] },
    { axis: 2, sign: 1, tag: TAG.back, pull: ['x', 'y'] },
    { axis: 2, sign: -1, tag: TAG.front, pull: ['x', 'y'] },
  ];
  const half = [hx, hy, hz];
  for (const face of main) {
    const pts = [];
    for (const sx of signs) for (const sy of signs) for (const sz of signs) {
      const s = [sx, sy, sz];
      if (s[face.axis] !== face.sign) continue;
      const c = C[`${sx},${sy},${sz}`];
      for (const k of face.pull) pts.push(c[k]);
    }
    const n = [0, 0, 0];
    n[face.axis] = face.sign;
    const centre = [0, 0, 0];
    centre[face.axis] = face.sign * half[face.axis];
    // u × v = +axis, so atan2(v, u) is CCW for the +axis normal. Negative faces flip the sort.
    const u = [0, 0, 0]; u[(face.axis + 1) % 3] = 1;
    const v = [0, 0, 0]; v[(face.axis + 2) % 3] = 1;
    const ang = (p) => Math.atan2(dot(sub(p, centre), v), dot(sub(p, centre), u));
    pts.sort((p, q) => (face.sign > 0 ? ang(p) - ang(q) : ang(q) - ang(p)));
    for (let i = 1; i < pts.length - 1; i++) pushTri(dst, [pts[0], pts[i], pts[i + 1]], n, face.tag);
  }

  // Edge quads. Edge runs along `axis`; the other two signs pick which edge.
  const axes = [0, 1, 2];
  const pullName = ['x', 'y', 'z'];
  for (const axis of axes) {
    const a = (axis + 1) % 3, c = (axis + 2) % 3;
    for (const sa of signs) for (const sc of signs) {
      const ends = [];
      for (const se of signs) {
        const s = [0, 0, 0];
        s[axis] = se; s[a] = sa; s[c] = sc;
        const corner = C[`${s[0]},${s[1]},${s[2]}`];
        // The quad uses the two vertices pulled along the OTHER axes (they lie on this edge's two faces).
        ends.push([corner[pullName[a]], corner[pullName[c]]]);
      }
      const outward = [0, 0, 0];
      outward[a] = sa; outward[c] = sc;
      // ends[0] is se=-1, ends[1] is se=+1. Quad: A.pullA, A.pullC, B.pullC, B.pullA.
      const q = [ends[0][0], ends[0][1], ends[1][1], ends[1][0]];
      pushTri(dst, [q[0], q[1], q[2]], outward, TAG.bevel);
      pushTri(dst, [q[0], q[2], q[3]], outward, TAG.bevel);
    }
  }

  // Corner triangles.
  for (const sx of signs) for (const sy of signs) for (const sz of signs) {
    const c = C[`${sx},${sy},${sz}`];
    pushTri(dst, [c.x, c.y, c.z], [sx, sy, sz], TAG.bevel);
  }

  return pack(dst);
}

export const FACE = TAG;

/** Outward check used by the node self-test. Returns a list of failing triangle indexes. */
export function outwardFailures(built) {
  const bad = [];
  const p = built.position, n = built.normal;
  for (let i = 0; i < p.length; i += 9) {
    const cx = (p[i] + p[i + 3] + p[i + 6]) / 3;
    const cy = (p[i + 1] + p[i + 4] + p[i + 7]) / 3;
    const cz = (p[i + 2] + p[i + 5] + p[i + 8]) / 3;
    const nx = n[i], ny = n[i + 1], nz = n[i + 2];
    if (cx * nx + cy * ny + cz * nz <= 0) bad.push(i / 9);
  }
  return bad;
}
