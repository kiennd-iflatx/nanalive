/**
 * Turn one pack JSON into a single mesh.
 * A pack with `shading: "unlit"` draws the atlas as painted (no toon shade),
 * and `material.color` is only a day/night tint. Any other pack keeps one
 * MeshToonMaterial: textured faces use a white-to-grey vertex colour as shade.
 * Untextured faces sample a white atlas texel, so the vertex colour is the paint.
 *
 * Frame (same as pack/README.md): y up, ground y = 0, model faces −z, its right is +x.
 * `at` is the box centre. `rot` is Euler XYZ in radians, Three.js order.
 * Rotation is about the box centre, then the box is moved to `at`.
 */
import { buildBox, FACE } from './bevel-box.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

const TAG_NAME = ['right', 'left', 'top', 'bottom', 'back', 'front', 'bevel'];

function rgbOf(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}

function shadeOf(nx, ny, nz) {
  const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
  if (ay >= ax && ay >= az) return ny > 0 ? 1.12 : 0.68;
  if (az >= ax) return nz < 0 ? 1.0 : 0.84;
  return 0.9;
}

/** 1 at a face centre, darker where a vertex sits on a cut corner. */
function cornerOf(x, y, z, hx, hy, hz, bevel) {
  if (bevel < 1e-5) {
    const e = Math.abs(x) / hx + Math.abs(y) / hy + Math.abs(z) / hz;
    return 1 - 0.14 * Math.max(0, (e - 2.15) / 0.85);
  }
  const near = [Math.abs(Math.abs(x) - hx), Math.abs(Math.abs(y) - hy), Math.abs(Math.abs(z) - hz)];
  const outer = near.filter((v) => v < bevel * 0.45).length;
  if (outer >= 2) return 0.78;
  if (outer === 1) return 0.9;
  return 1;
}

function face01(tag, x, y, z, hx, hy, hz) {
  // 0..1 across the outer face. Front: image-left is the model's +x (viewer's left).
  switch (tag) {
    case FACE.front: return [(hx - x) / (2 * hx), (y + hy) / (2 * hy)];
    case FACE.back: return [(x + hx) / (2 * hx), (y + hy) / (2 * hy)];
    case FACE.right: return [(hz - z) / (2 * hz), (y + hy) / (2 * hy)];
    case FACE.left: return [(z + hz) / (2 * hz), (y + hy) / (2 * hy)];
    case FACE.top: return [(x + hx) / (2 * hx), (hz - z) / (2 * hz)];
    case FACE.bottom: return [(x + hx) / (2 * hx), (z + hz) / (2 * hz)];
    default: return [0, 0];
  }
}

function isAtlasFace(value) {
  return !!value && typeof value === 'object' && Array.isArray(value.rect) && value.rect.length === 4;
}

function atlasKey(face) {
  const [x, y, w, h] = face.rect;
  return `${face.atlas || ''}:${x}:${y}:${w}:${h}`;
}

function loadHtmlImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`atlas ${url}`));
    img.src = url;
  });
}

function atlasFaces(pack) {
  const out = [];
  for (const list of Object.values(pack.parts || {})) {
    for (const spec of list) {
      for (const face of Object.values(spec.faces || {})) {
        if (isAtlasFace(face)) out.push(face);
      }
    }
  }
  return out;
}

function packAtlas(grids) {
  const list = grids.filter((g) => g && g.w && g.h && g.rows);
  const pad = 1;
  let x = 1, y = 0, rowH = 0, usedW = 1;
  const maxW = 256;
  const placed = [];
  for (const g of list) {
    if (x + g.w + pad > maxW) { x = 1; y += rowH + pad; rowH = 0; }
    placed.push({ g, x, y });
    x += g.w + pad;
    rowH = Math.max(rowH, g.h);
    usedW = Math.max(usedW, x);
  }
  const tw = 256, th = Math.max(32, 1 << Math.ceil(Math.log2(y + rowH + 2)));
  const canvas = document.createElement('canvas');
  canvas.width = tw; canvas.height = th;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, tw, th);
  const rects = {};
  for (const { g, x: px, y: py } of placed) {
    const fallback = Object.entries(g.palette).find(([, c]) => c && c.length === 7);
    if (fallback) {
      ctx.fillStyle = fallback[1];
      ctx.fillRect(px, py, g.w, g.h);
    }
    for (let row = 0; row < g.h; row++) {
      const line = g.rows[row] || '';
      for (let col = 0; col < g.w; col++) {
        const ch = line[col] || '.';
        const colr = g.palette[ch];
        if (!colr || colr.length !== 7) continue;
        ctx.fillStyle = colr;
        ctx.fillRect(px + col, py + row, 1, 1);
      }
    }
    rects[g.id] = { px, py, w: g.w, h: g.h };
  }
  return { canvas, tw, th, rects };
}

function atlasUV(rect, u, v, tw, th) {
  // u,v in 0..1 on the face. v grows upward. Canvas row 0 is the top of the grid.
  // flipY is on, so texture v = 1 is the top of the canvas.
  const du = 0.5 / tw, dv = 0.5 / th;
  const u0 = (rect.px + du) / tw, u1 = (rect.px + rect.w - du) / tw;
  const vTop = 1 - (rect.py + dv) / th;
  const vBot = 1 - (rect.py + rect.h - dv) / th;
  return [u0 + (u1 - u0) * u, vBot + (vTop - vBot) * v];
}

/**
 * Grid atlas, or external PNGs named by a face's `atlas` field.
 * One PNG and no grids is sampled directly so the pixels are not redrawn.
 * Grids and PNGs together are copied onto one canvas; PNG rects are shifted.
 */
async function buildTextureSource(pack) {
  const grids = pack.grids || [];
  const faces = atlasFaces(pack);
  const names = [...new Set(faces.map((f) => f.atlas).filter(Boolean))];
  const gridAtlas = packAtlas(grids);
  const rects = { ...gridAtlas.rects };
  if (names.length === 0) {
    return { canvas: gridAtlas.canvas, tw: gridAtlas.tw, th: gridAtlas.th, rects, cutout: false };
  }
  const images = [];
  for (const name of names) images.push([name, await loadHtmlImage(`/pack/${name}`)]);
  if (names.length === 1 && grids.length === 0) {
    const img = images[0][1];
    for (const face of faces) {
      const [x, y, w, h] = face.rect;
      rects[atlasKey(face)] = { px: x, py: y, w, h };
    }
    const tw = img.naturalWidth || img.width;
    const th = img.naturalHeight || img.height;
    return { image: img, tw, th, rects, cutout: true };
  }
  let th = gridAtlas.th;
  const layers = images.map(([name, img]) => {
    const layer = { name, img, y: th };
    th += (img.naturalHeight || img.height) + 2;
    return layer;
  });
  const tw = Math.max(gridAtlas.tw, ...images.map(([, img]) => img.naturalWidth || img.width));
  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, tw, th);
  ctx.drawImage(gridAtlas.canvas, 0, 0);
  for (const layer of layers) ctx.drawImage(layer.img, 0, layer.y);
  for (const face of faces) {
    const layer = layers.find((l) => l.name === face.atlas);
    const [x, y, w, h] = face.rect;
    rects[atlasKey(face)] = { px: x, py: layer.y + y, w, h };
  }
  return { canvas, tw, th, rects, cutout: true };
}

/**
 * @param {object} pack
 * @param {typeof import('three')} THREE
 * @param {ReturnType<import('@zoo/engine/kit.js')['kit']['toonMat']> extends never ? Function : Function} toonMat
 * @param {string} [faceId] swap the head's front grid (expression sheets)
 */
export async function modelFromPack(pack, THREE, toonMat, faceId) {
  const atlas = await buildTextureSource(pack);
  const geos = [];
  let boxes = 0;
  const white = { px: 0, py: 0, w: 1, h: 1 };
  const unlit = pack.shading === 'unlit';

  for (const [part, list] of Object.entries(pack.parts || {})) {
    for (const spec of list) {
      boxes++;
      const [w, h, d] = spec.size;
      const bevel = spec.bevel || 0;
      const built = buildBox(w, h, d, bevel);
      const hx = w / 2, hy = h / 2, hz = d / 2;
      const base = rgbOf(spec.color || '#888888');
      const faces = { ...(spec.faces || {}) };
      if (faceId && part === 'head' && typeof faces.front === 'string') faces.front = faceId;
      const n = built.position.length / 3;
      const keep = [];
      for (let i = 0; i < n; i += 3) {
        const name = TAG_NAME[built.tag[i]];
        const raw = faces[name];
        const textured = typeof raw === 'string' || isAtlasFace(raw);
        // No source view: leave the quad out. A flat colour would invent that face.
        if (unlit && !textured) continue;
        keep.push(i, i + 1, i + 2);
      }
      const uv = new Float32Array(keep.length * 2);
      const col = new Float32Array(keep.length * 3);
      const pos = new Float32Array(keep.length * 3);
      const nor = new Float32Array(keep.length * 3);
      for (let k = 0; k < keep.length; k++) {
        const i = keep[k];
        const x = built.position[i * 3], y = built.position[i * 3 + 1], z = built.position[i * 3 + 2];
        const nx = built.normal[i * 3], ny = built.normal[i * 3 + 1], nz = built.normal[i * 3 + 2];
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        nor[k * 3] = nx; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = nz;
        const tag = built.tag[i];
        const name = TAG_NAME[tag];
        const raw = faces[name];
        let rect = null;
        let flipX = false;
        if (typeof raw === 'string') rect = atlas.rects[raw];
        else if (isAtlasFace(raw)) {
          rect = atlas.rects[atlasKey(raw)];
          flipX = !!raw.flipX;
        }
        const shade = unlit ? 1 : shadeOf(nx, ny, nz) * cornerOf(x, y, z, hx, hy, hz, bevel);
        if (rect) {
          const [u, v] = face01(tag, x, y, z, hx, hy, hz);
          const st = atlasUV(rect, flipX ? 1 - u : u, v, atlas.tw, atlas.th);
          uv[k * 2] = st[0]; uv[k * 2 + 1] = st[1];
          col[k * 3] = shade; col[k * 3 + 1] = shade; col[k * 3 + 2] = shade;
        } else {
          const st = atlasUV(white, 0.5, 0.5, atlas.tw, atlas.th);
          uv[k * 2] = st[0]; uv[k * 2 + 1] = st[1];
          col[k * 3] = base[0] * shade; col[k * 3 + 1] = base[1] * shade; col[k * 3 + 2] = base[2] * shade;
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const [px, py, pz] = spec.at || [0, 0, 0];
      const [rx, ry, rz] = spec.rot || [0, 0, 0];
      const euler = new THREE.Euler(rx, ry, rz, 'XYZ');
      const m = new THREE.Matrix4().makeRotationFromEuler(euler);
      m.setPosition(px, py, pz);
      g.applyMatrix4(m);
      g.userData.part = part;
      geos.push(g);
    }
  }

  const geometry = geos.length === 1 ? geos[0] : BufferGeometryUtils.mergeGeometries(geos, false);
  // Linear output (oldLook). The atlas is stored in that same space, so the
  // drawing's bytes are not gamma-decoded a second time. Nearest, no mipmaps.
  const tex = atlas.image ? new THREE.Texture(atlas.image) : new THREE.CanvasTexture(atlas.canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.premultiplyAlpha = false;
  tex.needsUpdate = true;
  const material = unlit
    ? new THREE.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: tex,
      alphaTest: atlas.cutout ? 0.5 : 0,
      toneMapped: false,
    })
    : toonMat({
      color: 0xffffff,
      vertexColors: true,
      map: tex,
      alphaTest: atlas.cutout ? 0.5 : 0,
    });
  if (unlit) material.userData.unlit = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = pack.name || 'model';
  const triangles = geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
  return { mesh, triangles, boxes, material, atlas: atlas.canvas };
}
