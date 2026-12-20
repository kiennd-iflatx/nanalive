// Nana's wardrobe (donations, owner 20/12: "mình có sẵn cả kho tủ đồ, chọn hoặc làm thêm"): hats, scarves and outfits
// she can put on and take off. Shapes after the game's wardrobe (ZooOnline client/src/game/outfits.js PIECES: beanie,
// hat_papercrown, hat_chef, hat_fox …) and look.js's own straw hat, re-made in HER frame and size: the game's pieces fit
// a person's 0.56 m head facing +x; hers is 1.24 drawing units (0.45 m) facing +z, with two buns on top, so each piece is
// boxes here, in look.js's units (rest pose's world frame, soles at y 0, facing +z, her left +x), glued to one bone.
//   hat     on the Head bone; her own cap hides while a hat is on (and the hat hides when the cap goes to the nightstand)
//   neck    on the Spine2 bone (the chest): scarves
//   outfit  a repaint of her own clothes (look.js palette keys), with the hat / scarf that go with it
// wear(nana, id) puts an item on (null | 'default': all off); the page calls wardrobeTick(nana, dt) each frame (the pop-in,
// the cap, and the worn things again after nana.build() makes a new model).
import * as THREE from 'three';
import { bake } from './model.js';
import { restWorld, SCALE } from './rig.js';
import { lookData } from './look.js';

const H0 = 2.33; const hy = (y) => H0 + y; // the head's bottom (look.js)
const sides = (fn) => [fn(1), fn(-1)];
const C = { // the wardrobe's colours (hex numbers: bake takes them as they are)
  straw: 0xe8c77c, strawDark: 0xc9a258, strawLight: 0xf6dc9b, ribbon: 0xd9534f,
  red: 0xc8423a, redDark: 0x9c2a24, redLight: 0xe25a4e, cream: 0xf4efe2, white: 0xfbf8f0,
  yellow: 0xf2c230, yellowDark: 0xd09a1a, yellowLight: 0xf8d860,
  leaf: 0x5c9a46, pink: 0xf27fa0, lilac: 0xb48ee0, peach: 0xf6a96b, sun: 0xffd23f,
  blue: 0x4a7cc8, navy: 0x2f5ea8, gold: 0xf2c335, goldDark: 0xc99a1e, ruby: 0xc8322f,
  fur: 0x8e5e3e, furDark: 0x6f4630, earPink: 0xf0a3b0, green: 0x5c9a46, greenDark: 0x3f7431,
};

// ---------- hats (Head bone)
const HATS = {
  // look.js's farm straw hat: a wide brim, a red ribbon with a bow, the weave
  straw_hat: [{ pos: [0, hy(1.3), 0.02], rot: [-0.06, 0, 0], boxes: [
    [2.0, 0.07, 1.96, C.straw, 0, 0.02, 0], [1.9, 0.04, 1.86, C.strawDark, 0, -0.03, 0],
    [1.38, 0.42, 1.38, C.straw, 0, 0.26, 0], [1.4, 0.12, 1.4, C.ribbon, 0, 0.12, 0], [1.2, 0.07, 1.2, C.strawLight, 0, 0.5, 0],
    [0.18, 0.22, 0.06, C.ribbon, 0.45, 0.02, 0.7, [0, 0, 0.4]], [0.18, 0.22, 0.06, C.ribbon, 0.62, 0.02, 0.7, [0, 0, -0.4]],
    ...[-0.75, -0.35, 0.35, 0.75].map((x) => [0.2, 0.025, 0.2, C.strawLight, x, 0.065, 0.75]),
    ...[-0.45, 0, 0.45].map((x) => [0.18, 0.12, 0.02, C.strawDark, x, 0.32, 0.695]),
  ] }],
  // the game's beanie: a knitted red hat with a folded cuff and a cream pompom (the buns peep out under it)
  wool_hat: [{ pos: [0, hy(1.08), 0], boxes: [
    [1.42, 0.46, 1.42, C.red, 0, 0.28, 0], [1.48, 0.18, 1.48, C.redDark, 0, 0.08, 0], [1.44, 0.06, 1.44, C.cream, 0, 0.36, 0],
    [1.12, 0.14, 1.12, C.red, 0, 0.56, 0], [0.4, 0.34, 0.4, C.cream, 0, 0.76, 0], [0.5, 0.22, 0.3, C.cream, 0, 0.76, 0], [0.3, 0.22, 0.5, C.cream, 0, 0.76, 0],
    ...[-0.5, -0.17, 0.17, 0.5].map((x) => [0.06, 0.18, 0.02, C.redDark, x, 0.08, 0.745]),
  ] }],
  // Christmas: a red hat flopping over to her left, white fur cuff and pompom
  santa_hat: [{ pos: [0, hy(1.08), 0], boxes: [
    [1.5, 0.24, 1.5, C.white, 0, 0.08, 0], [1.34, 0.3, 1.34, C.red, 0, 0.34, 0], [1.02, 0.26, 1.02, C.red, 0.08, 0.6, -0.06],
    [0.72, 0.22, 0.72, C.red, 0.22, 0.8, -0.16], [0.48, 0.2, 0.48, C.redDark, 0.4, 0.95, -0.24], [0.34, 0.3, 0.34, C.red, 0.62, 0.92, -0.3],
    [0.36, 0.36, 0.36, C.white, 0.84, 0.78, -0.32],
  ] }],
  // a fisherman's yellow sou'wester: the crown, a short front brim, a long back brim sloping down over the buns
  rain_hat: [{ pos: [0, hy(1.1), 0], boxes: [
    [1.38, 0.44, 1.38, C.yellow, 0, 0.24, 0], [1.12, 0.1, 1.12, C.yellowLight, 0, 0.5, 0], [1.4, 0.06, 1.4, C.yellowDark, 0, 0.1, 0],
    [1.6, 0.07, 0.42, C.yellow, 0, 0.04, 0.84, [-0.25, 0, 0]], [2.0, 0.07, 0.86, C.yellow, 0, -0.08, -1.0, [-0.35, 0, 0]],
    ...sides((s) => [0.46, 0.07, 1.5, C.yellow, 0.88 * s, -0.02, -0.06, [0, 0, -0.3 * s]]),
  ] }],
  // a ring of little flowers on her hair
  flower_crown: [{ pos: [0, hy(1.32), 0.02], boxes: [
    [1.42, 0.08, 0.1, C.leaf, 0, 0, 0.68], [1.42, 0.08, 0.1, C.leaf, 0, 0, -0.68], ...sides((s) => [0.1, 0.08, 1.42, C.leaf, 0.68 * s, 0, 0]),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2; const x = Math.sin(a) * 0.74; const z = Math.cos(a) * 0.74; const c = [C.pink, C.white, C.lilac, C.peach][i % 4];
      return { pos: [x, 0.06, z], rot: [0, a, 0], boxes: [[0.24, 0.2, 0.12, c, 0, 0, 0], [0.12, 0.3, 0.12, c, 0, 0, 0], [0.1, 0.1, 0.14, C.sun, 0, 0, 0.02]] };
    }),
  ] }],
  // a striped party cone, tipped a little, a yellow pompom
  party_hat: [{ pos: [0.1, hy(1.3), 0], rot: [0, 0, -0.2], boxes: [
    [0.84, 0.2, 0.84, C.pink, 0, 0.1, 0], [0.68, 0.2, 0.68, C.blue, 0, 0.3, 0], [0.52, 0.2, 0.52, C.pink, 0, 0.5, 0],
    [0.38, 0.2, 0.38, C.blue, 0, 0.7, 0], [0.24, 0.18, 0.24, C.pink, 0, 0.89, 0], [0.26, 0.26, 0.26, C.sun, 0, 1.08, 0],
  ] }],
  // the game's paper crown, in gold, a ruby in front
  crown: [{ pos: [0, hy(1.2), 0], boxes: [
    [1.44, 0.3, 0.08, C.gold, 0, 0.15, 0.7], [1.44, 0.3, 0.08, C.gold, 0, 0.15, -0.7], ...sides((s) => [0.08, 0.3, 1.44, C.gold, 0.7 * s, 0.15, 0]),
    ...[-0.5, 0, 0.5].flatMap((x) => [[0.24, 0.24, 0.08, C.gold, x, 0.42, 0.7], [0.12, 0.12, 0.08, C.gold, x, 0.6, 0.7], [0.24, 0.24, 0.08, C.gold, x, 0.42, -0.7]]),
    ...sides((s) => [0.08, 0.24, 0.24, C.gold, 0.7 * s, 0.42, 0]),
    [1.46, 0.05, 1.46, C.goldDark, 0, 0.02, 0], [0.16, 0.16, 0.05, C.ruby, 0, 0.16, 0.75], ...sides((s) => [0.1, 0.1, 0.05, C.blue, 0.4 * s, 0.16, 0.75]),
  ] }],
  // the game's chef's toque: a band and a puffed top
  chef_hat: [{ pos: [0, hy(1.12), 0], boxes: [
    [1.4, 0.32, 1.4, C.white, 0, 0.16, 0], [1.5, 0.12, 1.5, C.cream, 0, 0.3, 0], [1.62, 0.5, 1.62, C.white, 0, 0.6, 0], [1.3, 0.12, 1.3, C.cream, 0, 0.9, 0],
  ] }],
  // a headband with cat's ears (stepped triangles, pink inside)
  cat_ears: [{ pos: [0, hy(1.3), 0.06], boxes: [
    [1.36, 0.08, 0.14, C.furDark, 0, 0, 0],
    ...sides((s) => ({ pos: [0.42 * s, 0.06, 0], rot: [0, 0, -0.18 * s], boxes: [
      [0.38, 0.16, 0.16, C.fur, 0, 0.08, 0], [0.26, 0.14, 0.16, C.fur, 0.02 * s, 0.22, 0], [0.14, 0.12, 0.16, C.fur, 0.04 * s, 0.34, 0],
      [0.18, 0.14, 0.04, C.earPink, 0.01 * s, 0.14, 0.07]] })),
  ] }],
  // a headband with tall white bunny ears, one bent
  bunny_ears: [{ pos: [0, hy(1.3), 0.06], boxes: [
    [1.36, 0.08, 0.14, C.pink, 0, 0, 0],
    { pos: [0.3, 0.04, 0], rot: [0, 0, -0.12], boxes: [[0.26, 0.8, 0.14, C.white, 0, 0.4, 0], [0.13, 0.62, 0.04, C.earPink, 0, 0.4, 0.07]] },
    { pos: [-0.3, 0.04, 0], rot: [0, 0, 0.16], boxes: [[0.26, 0.46, 0.14, C.white, 0, 0.23, 0], [0.13, 0.36, 0.04, C.earPink, 0, 0.23, 0.07],
      { pos: [0, 0.46, 0], rot: [0.9, 0, 0], boxes: [[0.26, 0.4, 0.14, C.white, 0, 0.2, 0], [0.13, 0.3, 0.04, C.earPink, 0, 0.2, 0.07]] }] },
  ] }],
};

// ---------- scarves (Spine2 bone: round the neck, a knot and an end hanging in front)
const scarf = (c, dark, stripe) => [
  [0.86, 0.2, 0.9, c, 0, 2.3, 0.02], [0.9, 0.05, 0.94, dark, 0, 2.21, 0.02],
  [0.26, 0.2, 0.14, c, 0.22, 2.22, 0.47], [0.24, 0.6, 0.1, c, 0.26, 1.96, 0.46, [0.08, 0, 0.06]],
  [0.25, 0.06, 0.11, stripe, 0.26, 1.86, 0.465, [0.08, 0, 0.06]], [0.25, 0.06, 0.11, stripe, 0.26, 1.74, 0.47, [0.08, 0, 0.06]],
  ...[-0.06, 0.02, 0.1].map((dx) => [0.04, 0.1, 0.1, stripe, 0.26 + dx, 1.62, 0.475]), // the fringe
];
const NECK = {
  scarf_red: scarf(C.red, C.redDark, C.cream),
  scarf_green: scarf(C.green, C.greenDark, C.cream),
  // (live check 20/12: the polls' colours map 1:1) yellow, blue, pink, white, brown
  scarf_yellow: scarf(C.yellow, C.yellowDark, C.white),
  scarf_blue: scarf(C.blue, C.navy, C.cream),
  scarf_pink: scarf(C.pink, 0xd9668f, C.white),
  scarf_white: scarf(C.white, 0xd9d3c6, C.red),
  scarf_brown: scarf(C.fur, C.furDark, C.cream),
};

// ---------- outfits: her own clothes repainted (look.js palette keys), with what goes with them
const OUTFITS = {
  raincoat: { hat: 'rain_hat', palette: { shirt: C.yellow, shirtCuff: C.yellowDark, cloth: C.yellow, clothDark: C.yellowDark, clothLight: C.yellowLight,
    shorts: 0x3d5a80, shortsCuff: 0x2c4466, boot: 0x3f7fbf, bootDark: 0x2f5f9a, bootLace: 0x8fb7e0, button: 0xf4efe2 } },
  holiday_red: { hat: 'santa_hat', palette: { shirt: C.white, shirtCuff: 0xe2dccd, cloth: C.ruby, clothDark: C.redDark, clothLight: C.redLight,
    shorts: C.ruby, shortsCuff: C.white, belt: 0x2b2220, buckle: C.gold, boot: 0x2b2220, bootDark: 0x1a1412, bootLace: 0x4a3a30, sock: C.white } },
  winter_sweater: { hat: 'wool_hat', neck: 'scarf_green', palette: { shirt: C.red, shirtCuff: C.cream, cloth: 0x3f5f8f, clothDark: 0x2f4a73, clothLight: 0x5a7fb0,
    shorts: 0x6b5442, shortsCuff: 0x54402f, sock: C.red } },
  sailor: { palette: { shirt: 0xf7f4ec, shirtCuff: C.navy, cloth: C.navy, clothDark: 0x22467e, clothLight: 0x4a7cc8, shorts: 0xf7f4ec, shortsCuff: C.navy, belt: C.ruby } },
  party_dress: { hat: 'party_hat', palette: { shirt: 0xfde3ec, shirtCuff: 0xf6c1d3, cloth: 0xf28fb3, clothDark: 0xd9668f, clothLight: 0xf8b4cd,
    shorts: 0xf28fb3, shortsCuff: 0xd9668f, sock: 0xfde3ec } },
};

const NAMES = {
  straw_hat: ['Mũ rơm', 'Straw hat'], wool_hat: ['Mũ len', 'Wool hat'], santa_hat: ['Mũ Noel', 'Santa hat'], rain_hat: ['Mũ đi mưa', 'Rain hat'],
  flower_crown: ['Vòng hoa', 'Flower crown'], party_hat: ['Mũ tiệc', 'Party hat'], crown: ['Vương miện', 'Crown'], chef_hat: ['Mũ đầu bếp', "Chef's hat"],
  cat_ears: ['Băng đô tai mèo', 'Cat ears'], bunny_ears: ['Băng đô tai thỏ', 'Bunny ears'],
  scarf_red: ['Khăn len đỏ', 'Red scarf'], scarf_green: ['Khăn len xanh lá', 'Green scarf'],
  scarf_yellow: ['Khăn len vàng', 'Yellow scarf'], scarf_blue: ['Khăn len xanh dương', 'Blue scarf'], scarf_pink: ['Khăn len hồng', 'Pink scarf'],
  scarf_white: ['Khăn len trắng', 'White scarf'], scarf_brown: ['Khăn len nâu', 'Brown scarf'],
  raincoat: ['Áo mưa vàng', 'Yellow raincoat'], holiday_red: ['Đồ Noel đỏ', 'Red holiday outfit'], winter_sweater: ['Áo len mùa đông', 'Winter sweater'],
  sailor: ['Đồ thủy thủ', 'Sailor outfit'], party_dress: ['Đồ tiệc hồng', 'Pink party outfit'],
};
const slotOf = (id) => (HATS[id] ? 'hat' : NECK[id] ? 'neck' : OUTFITS[id] ? 'outfit' : null);
// The list the brain reads (stage/data/perform.json): id, slot, names, what comes with an outfit
export const WARDROBE = Object.keys(NAMES).map((id) => ({ id, slot: slotOf(id), vi: NAMES[id][0], en: NAMES[id][1],
  ...(OUTFITS[id] ? { with: [OUTFITS[id].hat, OUTFITS[id].neck].filter(Boolean) } : {}) }));
export const WEAR_IDS = WARDROBE.map((w) => w.id);
export const isWearItem = (id) => id == null || id === 'default' || WEAR_IDS.includes(id);

const INFLATE = 0.00005 / SCALE; // (model.js: a hair bigger per box, no fighting faces)
const geoCache = new Map();
function pieceGeo(id) {
  if (!geoCache.has(id)) {
    const bone = HATS[id] ? 'Head' : 'Spine2';
    geoCache.set(id, bake(HATS[id] || NECK[id], {}, restWorld(bone), SCALE, INFLATE, 400));
  }
  return geoCache.get(id);
}

// what she wears: nana.worn = { hat, neck, outfit } (ids or null)
const stateOf = (nana) => (nana.wardrobe ||= { worn: { hat: null, neck: null, outfit: null }, model: null, meshes: {}, pop: {} });

/** Put an item on (its slot's old one off), or take everything off (null / 'default'), or one slot off ({ slot }). */
export function wear(nana, id, { slot = null } = {}) {
  const S = stateOf(nana);
  if (id == null || id === 'default') {
    if (slot && slot in S.worn) S.worn[slot] = null; else S.worn = { hat: null, neck: null, outfit: null };
  } else {
    const sl = slotOf(id); if (!sl) return { ok: false, why: `no item "${id}"` };
    if (sl === 'outfit') { S.worn.outfit = id; S.worn.hat = OUTFITS[id].hat || S.worn.hat; S.worn.neck = OUTFITS[id].neck || S.worn.neck; } else S.worn[sl] = id;
  }
  apply(nana, true);
  return { ok: true, worn: { ...S.worn } };
}
export const wornOf = (nana) => ({ ...stateOf(nana).worn });

function apply(nana, pop) {
  const S = stateOf(nana); const m = nana.model;
  const mat = m.parts.Head?.material || m.material;
  for (const sl of ['hat', 'neck']) {
    const id = S.worn[sl]; const old = S.meshes[sl];
    if (old && (old.userData.id !== id || S.model !== m)) { old.parent?.remove(old); S.meshes[sl] = null; }
    if (id && !S.meshes[sl]) {
      const mesh = new THREE.Mesh(pieceGeo(id), mat);
      mesh.name = `nana:wear:${id}`; mesh.userData.id = id; mesh.castShadow = true; mesh.receiveShadow = sl !== 'hat'; mesh.userData.noSelfShadow = sl === 'hat';
      m.bones[sl === 'hat' ? 'Head' : 'Spine2'].add(mesh); S.meshes[sl] = mesh;
      if (pop) S.pop[sl] = 0;
    }
  }
  // the outfit: each body part baked again with the outfit's colours (the bare look's geometry kept to go back to)
  const key = S.worn.outfit || '';
  if (S.model !== m || S.outfitKey !== key) {
    const data = lookData(nana.lookName || 'ranger', { hat: nana.hatOn !== false });
    const pal = { ...data.palette, ...(OUTFITS[key]?.palette || {}) };
    for (const [bone, mesh] of Object.entries(m.parts)) {
      mesh.userData.bareGeo ||= mesh.geometry;
      mesh.geometry = key && data.parts[bone] ? bake(data.parts[bone], pal, restWorld(bone), SCALE, INFLATE) : mesh.userData.bareGeo;
    }
    S.outfitKey = key;
  }
  S.model = m;
}

/** Every frame: worn things back on a new model (nana.build), the pop-in of a new piece, her cap hidden under a hat (the
 * hat hidden with the cap when she takes it off for bed). */
export function wardrobeTick(nana, dt) {
  const S = nana.wardrobe; if (!S) return;
  if (S.model !== nana.model) apply(nana, false);
  const capOn = !nana.hatAt || nana.hatAt === 'head';
  const hat = S.meshes.hat;
  if (nana.model.hat) nana.model.hat.visible = !(hat && capOn);
  if (hat) hat.visible = capOn;
  for (const sl of ['hat', 'neck']) {
    const mesh = S.meshes[sl]; if (!mesh || S.pop[sl] == null) continue;
    const u = Math.min(1, (S.pop[sl] += dt) / 0.4);
    const k = u >= 1 ? 1 : Math.max(0.001, u < 0.7 ? (u / 0.7) * 1.12 : 1.12 - 0.12 * ((u - 0.7) / 0.3));
    mesh.geometry.boundingSphere || mesh.geometry.computeBoundingSphere();
    mesh.scale.setScalar(k); mesh.position.copy(mesh.geometry.boundingSphere.center).multiplyScalar(1 - k); // (grows from its own middle)
    if (u >= 1) delete S.pop[sl];
  }
}
