// stage-season: the seasons of the home (NANA-SCRIPT §2.4).   stage.setSeason('spring'|'summer'|'autumn'|'winter'|null)
//   spring: fresh light green, blossoms (pink and white) on the trees, no fruit yet, the flower bed in bud
//   summer: deep green, fruit on the trees, many butterflies
//   autumn: the crowns yellow / orange / red, leaves coming down and lying round the trees, the grass and hills tawny
//   winter: bare trees (a few dry leaves left), dull grass; the snow itself stays with setWeather
// It comes in softly (~6 s; { instant: true } at once). null = the home's own colours (as before stage-season).
// The trees' crowns are recoloured and resized box by box in their baked meshes (24 vertices a box: bake()); blossoms,
// winter branches and the leaf litter are meshes of their own.
import * as THREE from 'three';
import { bake } from '../nana/model.js';
import { HOME_COLOURS } from './kinds.js';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const KEYS = ['base', ...SEASONS];
const CROWN = ['leaf', 'leafDark', 'leafLight'];
const GROUND = ['grass', 'grassDark', 'hill', 'hillFar', 'hillFarther'];
const FRUIT = ['red', 'yellow', 'orange'];

// the colours by season (base = the home's own, HOME_COLOURS)
export const SEASON_COLOURS = {
  spring: { leaf: 0x8cc860, leafDark: 0x6aa646, leafLight: 0xbfe286, grass: 0x98cc66, grassDark: 0x84bb57, hill: 0xa6d283, hillFar: 0xbadc9e, hillFarther: 0xcde6b6 },
  summer: { leaf: 0x5c9b38, leafDark: 0x3e7829, leafLight: 0x84bf4c, grass: 0x79b44e, grassDark: 0x62993f, hill: 0x88bc66, hillFar: 0xa1c883, hillFarther: 0xb9d59f },
  autumn: { leaf: 0xde8a2c, leafDark: 0xbb4a2b, leafLight: 0xf0c449, grass: 0xaaae5e, grassDark: 0x95934c, hill: 0xb8b66c, hillFar: 0xc5be87, hillFarther: 0xd3caa1 },
  winter: { leaf: 0x8a7458, leafDark: 0x6d5b47, leafLight: 0xa18d6d, grass: 0xa5ab8c, grassDark: 0x909779, hill: 0xb1b49b, hillFar: 0xc1c3af, hillFarther: 0xd0d2c3 },
};
// how much of each part shows (a scale on each box about its own centre; 0 = gone)
const SHAPE = {
  base: { crown: 1, crownDark: 1, fruit: 1, blossom: 0 },
  spring: { crown: 1, crownDark: 1, fruit: 0, blossom: 1 },
  summer: { crown: 1.04, crownDark: 1.04, fruit: 1, blossom: 0 },
  autumn: { crown: 0.92, crownDark: 0.95, fruit: 1, blossom: 0 },
  winter: { crown: 0, crownDark: 0.42, fruit: 0, blossom: 0 },
};
const LIFE = { // butterflies flying by day, leaves coming down, leaves lying on the grass
  base: { butterflies: 6, fall: 0, litter: 0 }, spring: { butterflies: 6, fall: 0, litter: 0 }, summer: { butterflies: 14, fall: 0, litter: 0 },
  autumn: { butterflies: 3, fall: 1, litter: 1 }, winter: { butterflies: 0, fall: 0, litter: 0.25 },
};
export const AUTUMN_LEAVES = [0xde8a2c, 0xbb4a2b, 0xf0c449, 0xd4682a];
// the beds' stages and the wheat field at the start of each season (setSeason sets them unless { crops: false })
export const SEASON_CROPS = {
  spring: { veg: 1, flowers: 3, wheat: 0 }, summer: { veg: 3, flowers: 4, wheat: 0 },
  autumn: { veg: 4, flowers: 2, wheat: 1 }, winter: { veg: 0, flowers: 0, wheat: 4 },
};

const B = (w, h, d, c, x, y, z, rot) => (rot ? [w, h, d, c, x, y, z, rot] : [w, h, d, c, x, y, z]);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const PER_BOX = 24;

// One baked mesh whose boxes change: per box its key (a colour name), its class (crown, crownDark, fruit, ground,
// blossom) and its centre; the original positions and colours are kept.
function tracked(mesh, classify) {
  const g = mesh.geometry;
  const pos = g.attributes.position; const col = g.attributes.color;
  const orig = { pos: Float32Array.from(pos.array), col: Float32Array.from(col.array) };
  const boxes = [];
  const c = new THREE.Color();
  const byRGB = new Map();
  for (const k of Object.keys(HOME_COLOURS)) { c.setHex(HOME_COLOURS[k]); byRGB.set(`${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)}`, k); }
  for (let b = 0; b * PER_BOX < pos.count; b += 1) {
    const i0 = b * PER_BOX;
    const key = byRGB.get(`${col.array[i0 * 3].toFixed(4)},${col.array[i0 * 3 + 1].toFixed(4)},${col.array[i0 * 3 + 2].toFixed(4)}`);
    const cls = key ? classify(key, b) : null;
    if (!cls) continue;
    let cx = 0; let cy = 0; let cz = 0;
    for (let v = i0; v < i0 + PER_BOX; v += 1) { cx += orig.pos[v * 3]; cy += orig.pos[v * 3 + 1]; cz += orig.pos[v * 3 + 2]; }
    boxes.push({ i0, key, cls, c: [cx / PER_BOX, cy / PER_BOX, cz / PER_BOX] });
  }
  return { mesh, orig, boxes };
}

// -> { setSeason(s, { instant }), update(dt) -> changed?, state, butterflies(), fall(), leafTones(), grass() }
export function createSeason({ scene, built, data, rand = Math.random }) {
  const group = new THREE.Group(); group.name = 'season';
  scene.add(group);
  const mat = built.root.getObjectByProperty('isMesh', true)?.material;
  const meshes = [];
  const trees = Object.values(built.items).filter((it) => it.kind === 'fruitTree' || it.kind === 'bigTree');
  // the crowns, the fruit of the trees in the yard, the far trees, the grass and the hills
  for (const it of Object.values(built.items)) {
    const m = it.group.getObjectByName(`item:${it.id}:mesh`);
    if (!m) continue;
    if (it.kind === 'fruitTree' || it.kind === 'bigTree') {
      meshes.push(tracked(m, (key) => (CROWN.includes(key) ? (key === 'leafDark' ? 'crownDark' : 'crown') : it.kind === 'fruitTree' && FRUIT.includes(key) ? 'fruit' : null)));
    } else if (it.kind === 'distantHills' || it.kind === 'hillMound') {
      meshes.push(tracked(m, (key) => (CROWN.includes(key) ? (key === 'leafDark' ? 'crownDark' : 'crown') : GROUND.includes(key) ? 'ground' : null)));
    }
  }
  // blossoms on the crowns (spring), branches in the crowns (seen when the leaves are gone), per tree
  const branchSnow = new THREE.MeshLambertMaterial({ color: 0xf6f8fc, emissive: 0x1a1e26 }); // (lit like the snow layers)
  const branchSnows = [];
  for (const it of trees) {
    const fruit = it.kind === 'fruitTree';
    const [w, h, cy] = fruit ? [1.9, 1.2, 2.2] : [3.4, 1.8, 3.6];
    const bl = [];
    const n = fruit ? 26 : 40;
    const planes = [[], [], []]; // (every plane of the crown's boxes and of the blossoms so far, per axis)
    for (const e of it.def.boxes) if (Array.isArray(e) && !e[7]) for (let a = 0; a < 3; a += 1) planes[a].push(e[4 + a] - e[a] / 2, e[4 + a] + e[a] / 2);
    for (let i = 0; i < n; i += 1) {
      const side = Math.floor(rand() * 5); const u = (rand() - 0.5) * w * 0.9; const v = (rand() - 0.5) * (side === 4 ? w : h) * 0.9;
      const o = 0.03;
      const p = side === 4 ? [u, cy + h / 2 + o, v] : side < 2 ? [(side ? 1 : -1) * (w / 2 + o), cy + v, u] : [u, cy + v, (side === 2 ? 1 : -1) * (w / 2 + o)];
      // (no face of a blossom in the plane of another's or of the crown's: nudged apart; the z-fight test)
      for (let t = 0; t < 40; t += 1) {
        let moved = false;
        for (let a = 0; a < 3; a += 1) for (const q of planes[a]) if (Math.abs(p[a] - 0.055 - q) < 0.008 || Math.abs(p[a] + 0.055 - q) < 0.008) { p[a] += 0.011; moved = true; }
        if (!moved) break;
      }
      for (let a = 0; a < 3; a += 1) planes[a].push(p[a] - 0.055, p[a] + 0.055);
      bl.push(B(0.11, 0.11, 0.11, rand() < 0.6 ? 'blossomPink' : 'blossomWhite', ...p));
    }
    const bm = new THREE.Mesh(bake(bl, HOME_COLOURS, [0, 0, 0], 1), mat); bm.name = `blossom:${it.id}`; bm.castShadow = true; it.group.add(bm);
    meshes.push(tracked(bm, () => 'blossom'));
    const top = fruit ? 1.5 : 2.6; const len = fruit ? 0.85 : 1.5;
    const br = [];
    for (let k = 0; k < 7; k += 1) {
      const a = (k / 7) * Math.PI * 2 + 0.4; const up = 0.5 + (k % 3) * 0.18; const l = len * (0.7 + (k % 2) * 0.3);
      const dx = Math.cos(a) * Math.cos(up) * l / 2; const dz = Math.sin(a) * Math.cos(up) * l / 2; const dy = Math.sin(up) * l / 2;
      br.push(B(0.06, l, 0.06, 'bark', dx, top + dy, dz, [Math.sin(a) * (Math.PI / 2 - up), 0, -Math.cos(a) * (Math.PI / 2 - up)]));
      br.push(B(0.04, l * 0.45, 0.04, 'bark', dx * 1.6, top + dy * 1.7, dz * 1.6, [Math.sin(a + 0.6) * 0.6, 0, -Math.cos(a + 0.6) * 0.6]));
    }
    const brm = new THREE.Mesh(bake(br, HOME_COLOURS, [0, 0, 0], 1), mat); brm.name = `branches:${it.id}`; brm.castShadow = true; it.group.add(brm);
    // snow lying on the bare branches (winter, the ground under snow): a white strip on top of each (stage-polish)
    const sn = br.map(([w, l, d, , x, y, z, rot]) => B(w + 0.024, l * 0.84, d + 0.024, 'snow', x, y, z, rot) /* (a coat 1.2 cm thick all round: no face in a bark face's plane) */);
    sn.push(...br.filter((_, k) => k % 2 === 0).map(([, l, , , x, y, z]) => B(0.1, 0.05, 0.1, 'snow', x * 2, y + (l / 2) * 0.9 + 0.02, z * 2)));
    const snm = new THREE.Mesh(bake(sn, HOME_COLOURS, [0, 0, 0], 1), branchSnow); snm.name = `branchSnow:${it.id}`; snm.visible = false; snm.receiveShadow = true; it.group.add(snm);
    branchSnows.push(snm);
  }
  // fallen leaves lying round the trees and on the lawn (autumn; a few in winter)
  const LITTER = 260;
  const litter = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.008, 0.075), new THREE.MeshToonMaterial({ color: 0xffffff }), LITTER);
  litter.name = 'leafLitter'; litter.receiveShadow = true; litter.frustumCulled = false;
  const spots = [...trees.map((it) => ({ x: it.at[0], z: it.at[1], r: it.kind === 'bigTree' ? 2.4 : 1.5 })), { x: 1.5, z: 6.5, r: 5 }, { x: -3, z: 9, r: 4 }];
  const lp = [];
  const dummy = new THREE.Object3D(); const lc = new THREE.Color();
  const blocked = (x, z) => { const h = data.house; return (x > h.x0 - 0.2 && x < h.x1 + 0.2 && z > h.z0 - 0.2 && z < (h.porch ? h.porch.z1 : h.z1) + 0.2); };
  for (let i = 0; i < LITTER; i += 1) {
    let x = 0; let z = 0;
    for (let t = 0; t < 8; t += 1) { const s = spots[i % spots.length]; const a = rand() * Math.PI * 2; const r = Math.sqrt(rand()) * s.r; x = s.x + Math.cos(a) * r; z = s.z + Math.sin(a) * r; if (!blocked(x, z)) break; }
    lp.push({ x, z, ry: rand() * Math.PI, y: 0.012 + rand() * 0.006 });
    litter.setColorAt(i, lc.setHex(AUTUMN_LEAVES[i % AUTUMN_LEAVES.length]));
  }
  group.add(litter);

  const w = Object.fromEntries(KEYS.map((k) => [k, k === 'base' ? 1 : 0]));
  let want = null;
  let dirty = true;
  const tmp = new THREE.Color(); const mix = new THREE.Color();
  const blend = (table) => KEYS.reduce((s, k) => s + w[k] * table[k], 0);
  function apply() {
    const pals = KEYS.map((k) => [k, k === 'base' ? null : SEASON_COLOURS[k]]);
    const shape = Object.fromEntries(['crown', 'crownDark', 'fruit', 'blossom'].map((cls) => [cls, KEYS.reduce((s, k) => s + w[k] * SHAPE[k][cls], 0)]));
    for (const t of meshes) {
      const pos = t.mesh.geometry.attributes.position; const col = t.mesh.geometry.attributes.color;
      for (const b of t.boxes) {
        // the colour
        if (b.cls !== 'blossom' && b.cls !== 'fruit') {
          mix.setRGB(0, 0, 0);
          for (const [k, pal] of pals) {
            if (!w[k]) continue;
            if (pal) tmp.setHex(pal[b.key]); else tmp.setRGB(t.orig.col[b.i0 * 3], t.orig.col[b.i0 * 3 + 1], t.orig.col[b.i0 * 3 + 2]);
            mix.r += tmp.r * w[k]; mix.g += tmp.g * w[k]; mix.b += tmp.b * w[k];
          }
          for (let v = b.i0; v < b.i0 + PER_BOX; v += 1) col.setXYZ(v, mix.r, mix.g, mix.b);
        }
        // the size
        if (b.cls === 'ground') continue;
        const s = shape[b.cls];
        for (let v = b.i0; v < b.i0 + PER_BOX; v += 1) {
          const o = v * 3;
          pos.setXYZ(v, b.c[0] + (t.orig.pos[o] - b.c[0]) * s, b.c[1] + (t.orig.pos[o + 1] - b.c[1]) * s, b.c[2] + (t.orig.pos[o + 2] - b.c[2]) * s);
        }
      }
      pos.needsUpdate = true; col.needsUpdate = true;
    }
    const lit = blend(Object.fromEntries(KEYS.map((k) => [k, LIFE[k].litter])));
    let shown = 0;
    for (let i = 0; i < LITTER; i += 1) {
      const on = i < lit * LITTER;
      const p = lp[i];
      dummy.position.set(p.x, on ? p.y : -5, p.z); dummy.rotation.set(0, p.ry, 0); dummy.scale.setScalar(on ? 1 : 0.001); dummy.updateMatrix();
      litter.setMatrixAt(i, dummy.matrix); if (on) shown += 1;
    }
    litter.instanceMatrix.needsUpdate = true; litter.instanceColor.needsUpdate = true;
    litter.visible = shown > 0;
  }

  apply(); // (the home's own look: no blossoms)

  const state = {
    get season() { return want; },
    get weights() { return { ...w }; },
    get branchSnow() { return branchSnows.some((m) => m.visible); },
    get litter() { return litter.visible ? Math.round(blend(Object.fromEntries(KEYS.map((k) => [k, LIFE[k].litter]))) * LITTER) : 0; },
  };
  return {
    group, state,
    set(s, { instant = false } = {}) {
      if (s != null && !SEASONS.includes(s)) throw new Error(`setSeason: no season "${s}" (${SEASONS.join(', ')})`);
      want = s ?? null;
      if (instant) { for (const k of KEYS) w[k] = k === (want || 'base') ? 1 : 0; apply(); dirty = false; return; }
      dirty = true;
    },
    // -> true when the picture changed (the lawn's colour too)
    update(dt, { cover = 0 } = {}) {
      const snowy = w.winter > 0.6 && cover > 0.3;
      for (const m of branchSnows) m.visible = snowy;
      if (!dirty) return false;
      const k = 1 - Math.exp(-dt / 2);
      let left = 0;
      for (const key of KEYS) { const t = key === (want || 'base') ? 1 : 0; w[key] += (t - w[key]) * k; left = Math.max(left, Math.abs(t - w[key])); }
      if (left < 0.01) { for (const key of KEYS) w[key] = key === (want || 'base') ? 1 : 0; dirty = false; }
      apply();
      return true;
    },
    butterflies: () => blend(Object.fromEntries(KEYS.map((k) => [k, LIFE[k].butterflies]))),
    fall: () => blend(Object.fromEntries(KEYS.map((k) => [k, LIFE[k].fall]))),
    leafTones: () => (w.autumn > 0.3 ? AUTUMN_LEAVES : w.winter > 0.5 ? [0x8a7458, 0x6d5b47] : null),
    // the lawn's colour now (for the wet and snow layers)
    grass() { mix.setRGB(0, 0, 0); for (const k of KEYS) { if (!w[k]) continue; tmp.setHex(k === 'base' ? HOME_COLOURS.grassDark : SEASON_COLOURS[k].grassDark); mix.r += tmp.r * w[k]; mix.g += tmp.g * w[k]; mix.b += tmp.b * w[k]; } return mix.clone(); },
  };
}
