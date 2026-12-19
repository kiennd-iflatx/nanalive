// A small software renderer (no GPU, no browser): draws the meshes of a scene into an RGB buffer with a z-buffer and
// simple light, and writes a PNG. For checking poses, faces and things in hand from node (scripts/snap.js, the tests);
// the real pictures come from the character lab on the GPU.
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';

export function makeImage(w, h, bg = [236, 232, 222]) {
  const px = new Uint8Array(w * h * 3);
  for (let i = 0; i < w * h; i += 1) px.set(bg, i * 3);
  return { w, h, px, z: new Float32Array(w * h).fill(Infinity) };
}

// Draws `root` (an Object3D) seen by `camera` (a PerspectiveCamera) into the image's rectangle [x0, y0, w, h].
export function draw(img, root, camera, rect = [0, 0, img.w, img.h]) {
  const [rx, ry, rw, rh] = rect;
  root.updateMatrixWorld(true);
  camera.aspect = rw / rh;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  const vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  // the live's day light, roughly (src/live-light.js): sky 0.69 (ground 0xe0e0d0 .. sky 0xf6f6ff), sun 0.5 in toon bands
  const light = new THREE.Vector3(28, 30, 12).normalize();
  const fill = null;
  const v = new THREE.Vector3(); const n = new THREE.Vector3(); const N = new THREE.Matrix3();
  // one mesh drawn with the world matrix W (an instanced mesh: once per instance)
  const drawMesh = (m, W) => {
    const g = m.geometry;
    const P = g.attributes.position; const C = g.attributes.color; const NO = g.attributes.normal;
    const I = g.index ? g.index.array : null;
    N.getNormalMatrix(W);
    if (m.material.transparent && m.material.opacity < 0.5) return; // (glass: see through it)
    const sx = []; const sy = []; const sz = []; const sh = []; const cl = [];
    for (let i = 0; i < P.count; i += 1) {
      const c4 = new THREE.Vector4().fromBufferAttribute(P, i); c4.w = 1; c4.applyMatrix4(W).applyMatrix4(vp); cl.push(c4);
      v.set(c4.x / c4.w, c4.y / c4.w, c4.z / c4.w);
      sx.push(rx + (v.x * 0.5 + 0.5) * rw); sy.push(ry + (-v.y * 0.5 + 0.5) * rh); sz.push(v.z);
      n.fromBufferAttribute(NO, i).applyMatrix3(N).normalize();
      const band = [0.45, 0.78, 1][Math.min(2, Math.floor((n.dot(light) * 0.5 + 0.5) * 3))];
      sh.push(0.69 * (0.9 + 0.06 * (0.5 + 0.5 * n.y)) + 0.5 * band);
    }
    // a triangle crossing the camera's near plane: cut it there (in clip space) and draw the part in front
    const NEAR = 1e-3;
    const tri = (a, b, c) => {
      const ws = [cl[a].z + cl[a].w, cl[b].z + cl[b].w, cl[c].z + cl[c].w];
      if (ws[0] > NEAR && ws[1] > NEAR && ws[2] > NEAR) return tri2(a, b, c, null);
      if (ws[0] <= NEAR && ws[1] <= NEAR && ws[2] <= NEAR) return;
      const idx = [a, b, c]; const poly = [];
      for (let k = 0; k < 3; k += 1) {
        const i = idx[k]; const j = idx[(k + 1) % 3]; const di = ws[k]; const dj = ws[(k + 1) % 3];
        if (di > NEAR) poly.push(cl[i]);
        if ((di > NEAR) !== (dj > NEAR)) { const t = (di - NEAR) / (di - dj); poly.push(cl[i].clone().lerp(cl[j], t)); }
      }
      const pts = poly.map((q) => [rx + (q.x / q.w * 0.5 + 0.5) * rw, ry + (-q.y / q.w * 0.5 + 0.5) * rh, q.z / q.w]);
      for (let k = 1; k + 1 < pts.length; k += 1) tri2(a, b, c, [pts[0], pts[k], pts[k + 1]]);
    };
    const tri2 = (a, b, c, P3) => {
      const [A, Bp, Cp] = P3 || [[sx[a], sy[a], sz[a]], [sx[b], sy[b], sz[b]], [sx[c], sy[c], sz[c]]];
      const ax = A[0]; const ay = A[1]; const bx = Bp[0]; const by = Bp[1]; const cx = Cp[0]; const cy = Cp[1];
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (area >= 0 && !(m.material.side === THREE.DoubleSide)) return; // back face (screen y down)
      const minX = Math.max(rx, Math.floor(Math.min(ax, bx, cx))); const maxX = Math.min(rx + rw - 1, Math.ceil(Math.max(ax, bx, cx)));
      const minY = Math.max(ry, Math.floor(Math.min(ay, by, cy))); const maxY = Math.min(ry + rh - 1, Math.ceil(Math.max(ay, by, cy)));
      // (colour management off, linear output: the colour as written × the light; whites tamed, lit colours rolled off)
      let rgb = C ? [C.getX(a), C.getY(a), C.getZ(a)] : [m.material.color.r, m.material.color.g, m.material.color.b];
      const hi0 = Math.max(...rgb); const sat = hi0 > 0 ? (hi0 - Math.min(...rgb)) / hi0 : 0;
      if (hi0 > 0.55) { const k = (0.55 + (hi0 - 0.55) * 0.38) / hi0; const u = Math.min(1, Math.max(0, (sat - 0.12) / 0.26)); const f = k + (1 - k) * u * u * (3 - 2 * u); rgb = rgb.map((v) => v * f); }
      rgb = rgb.map((v) => v * sh[a]);
      const hi = Math.max(...rgb); if (hi > 0.7) { const to = 0.7 + 0.3 * (1 - Math.exp(-(hi - 0.7) / 0.3)); rgb = rgb.map((v) => v * to / hi); }
      const col = rgb.map((x) => Math.min(255, Math.round(255 * x)));
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          const px = x + 0.5; const py = y + 0.5;
          const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
          const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * A[2] + w1 * Bp[2] + w2 * Cp[2];
          const k = y * img.w + x;
          if (z >= img.z[k]) continue;
          img.z[k] = z;
          img.px.set(col, k * 3);
        }
      }
    };
    if (I) for (let i = 0; i < I.length; i += 3) tri(I[i], I[i + 1], I[i + 2]);
    else for (let i = 0; i < P.count; i += 3) tri(i, i + 1, i + 2);
  };
  const IM = new THREE.Matrix4(); const WM = new THREE.Matrix4();
  root.traverse((m) => {
    if (!m.isMesh || !visibleChain(m)) return;
    if (m.isInstancedMesh) { for (let i = 0; i < m.count; i += 1) { m.getMatrixAt(i, IM); drawMesh(m, WM.multiplyMatrices(m.matrixWorld, IM)); } return; }
    drawMesh(m, m.matrixWorld);
  });
}

const visibleChain = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (buf) => { let c = -1; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };

export function writePng(file, img) {
  const raw = Buffer.alloc((img.w * 3 + 1) * img.h);
  for (let y = 0; y < img.h; y += 1) { raw[y * (img.w * 3 + 1)] = 0; Buffer.from(img.px.buffer, y * img.w * 3, img.w * 3).copy(raw, y * (img.w * 3 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(img.w, 0); ihdr.writeUInt32BE(img.h, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
