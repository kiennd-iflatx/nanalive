// Nana's look as DATA: boxes per bone, a palette. Box: [w, h, d, paletteKey, x, y, z, [rx, ry, rz]?] in the rest
// pose's world frame (drawing units, soles on y = 0, facing +z, her left = +x); a group { pos, rot, boxes } nests.
// The builder (model.js) moves each box into its bone's frame: every block is glued to one bone (rigid, no skinning).
//
// Source: the shapes and proportions come from the game's approved blocky Nana
// (app/game-copy/client/src/game/characters/nana.js, "the park keeper girl", ~80 boxes; copied and re-cut per bone,
// more boxes in the hair, sleeves, clothes and boots). Two looks (NANA-V2-DEV §2.1 vs the turnaround pictures):
//   farm:  teal hair in two buns, a straw hat, a cream shirt and green overalls (docs/pictures/01-live-frame-recipe.png, the brief's text)
//   ranger (default, the owner's choice): the game's Nana, the one viewers see on the live: brown hair in two buns, the green cap with the paw badge, a green vest, tan shorts
//           (docs/pictures/turnaround.png, expressions.png)

const PALETTES = {
  farm: {
    skin: 0xf0c09a, skinShade: 0xdca783, cheek: 0xf09a8a, ear: 0xe9b38f,
    hair: 0x2fb5ad, hairDark: 0x1f8c86, hairLight: 0x5fd3c8, clip: 0xf27fa0,
    shirt: 0xf1e2c2, shirtCuff: 0xd9c49c,
    cloth: 0x5c9a46, clothDark: 0x3f7431, clothLight: 0x7bb85d, button: 0xd9b25a, lace: 0x6b4426,
    belt: 0x6b4426, buckle: 0xd9b25a,
    sock: 0xf3e7cf, boot: 0x8a5a33, bootDark: 0x5e3b1f, bootLace: 0xd8c39a,
    hat: 0xe8c77c, hatDark: 0xc9a258, hatLight: 0xf6dc9b, ribbon: 0xd9534f, badge: 0xf3e7cf, badgeMark: 0x8a5a33,
  },
  ranger: {
    skin: 0xe9b38a, skinShade: 0xd29d77, cheek: 0xe68c77, ear: 0xdca783,
    hair: 0x6e4124, hairDark: 0x543019, hairLight: 0x87522e, clip: 0x87522e,
    shirt: 0xe8d5ae, shirtCuff: 0xcfb88c,
    cloth: 0x558b3b, clothDark: 0x3d6b29, clothLight: 0x75a84e, button: 0x9ba3ab, lace: 0x4a321f,
    belt: 0x5c3d24, buckle: 0xb88956,
    sock: 0xdfc9a6, boot: 0x7d4e2d, bootDark: 0x59361e, bootLace: 0xcfb88c,
    hat: 0x558b3b, hatDark: 0x3d6b29, hatLight: 0x75a84e, ribbon: 0x3d6b29, badge: 0xeedbb2, badgeMark: 0x7a4b2a,
  },
};
// the face's own colours (both looks)
const FACE_COLOURS = {
  eye: 0x2b1810, eyeWhite: 0xffffff, eyeIris: 0x6b3a1e, brow: 0x3a2418, mouth: 0x4a2a1c, mouthIn: 0x9c2f44, tongue: 0xe8667a,
  heart: 0xe8587a, heartLight: 0xffb3c2, tear: 0x9fd2ee, blush: 0xf08080, zz: 0x6a7fb5, sparkle: 0xffe27a,
};

const sides = (fn) => [fn(1), fn(-1)];           // s = +1 her left (+x), -1 her right
const L = (s) => (s > 0 ? 'Left' : 'Right');

// ---------- the head (bone Head; head cube 1.24, its bottom at y 2.33) ----------
const H0 = 2.33;
const FZ = 0.632; // the face plate (z), as the game's face-kit
function head(o) {
  const hy = (y) => H0 + y;
  const boxes = [
    [1.24, 1.24, 1.24, 'skin', 0, hy(0.62), 0],
    [0.08, 0.24, 0.18, 'ear', 0.65, hy(0.6), 0.04], [0.08, 0.24, 0.18, 'ear', -0.65, hy(0.6), 0.04],
    // hair: the crown, a stepped fringe, locks along the face, the back, the sides, a few lighter strands
    [1.3, 0.14, 1.3, 'hair', 0, hy(1.27), 0],
    [1.3, 0.28, 0.08, 'hair', 0, hy(1.08), 0.65], [0.26, 0.2, 0.08, 'hair', -0.5, hy(0.88), 0.65], [0.22, 0.12, 0.08, 'hair', -0.25, hy(0.92), 0.65],
    [0.16, 0.24, 0.08, 'hair', -0.03, hy(0.86), 0.65], [0.22, 0.13, 0.08, 'hair', 0.2, hy(0.915), 0.65], [0.26, 0.2, 0.08, 'hair', 0.5, hy(0.88), 0.65],
    [0.1, 0.06, 0.085, 'hairLight', -0.25, hy(1.15), 0.655], [0.12, 0.06, 0.085, 'hairLight', 0.3, hy(1.12), 0.655],
    [0.14, 0.7, 0.24, 'hair', -0.66, hy(0.55), 0.52], [0.14, 0.7, 0.24, 'hair', 0.66, hy(0.55), 0.52],
    [0.1, 0.16, 0.2, 'hairDark', -0.66, hy(0.17), 0.54], [0.1, 0.16, 0.2, 'hairDark', 0.66, hy(0.17), 0.54],
    [1.3, 1.16, 0.18, 'hair', 0, hy(0.66), -0.67], [1.1, 0.2, 0.12, 'hairDark', 0, hy(0.08), -0.66],
    [0.07, 0.98, 1.06, 'hairDark', -0.64, hy(0.74), -0.06], [0.07, 0.98, 1.06, 'hairDark', 0.64, hy(0.74), -0.06],
    [0.06, 0.4, 0.5, 'hairLight', -0.675, hy(0.95), -0.2], [0.06, 0.4, 0.5, 'hairLight', 0.675, hy(0.95), -0.2],
    // two square buns, turned a little, with a lighter top and a darker side
    // (ranger: bigger buns, up at the cap's corners, as turnaround.png)
    ...sides((s) => { const b = o.bun || { x: 0.8, y: 0.94, k: 1, rz: 0.22 }; return { pos: [b.x * s, hy(b.y), -0.06], rot: [0, 0, -b.rz * s], boxes: [
      [0.42 * b.k, 0.42 * b.k, 0.42 * b.k, 'hair', 0, 0, 0], [0.28 * b.k, 0.28 * b.k, 0.28 * b.k, 'hairDark', 0.16 * s * b.k, 0, 0],
      [0.26 * b.k, 0.1, 0.26 * b.k, 'hairLight', -0.02 * s, 0.23 * b.k, 0.02], [0.12, 0.3 * b.k, 0.44 * b.k, 'clip', -0.24 * s * b.k, -0.02, 0]] }; }),
  ];
  if (o.hat === 'straw') {
    boxes.push({ pos: [0, hy(1.3), 0.02], rot: [-0.06, 0, 0], boxes: [
      [2.0, 0.07, 1.96, 'hat', 0, 0.02, 0], [1.9, 0.04, 1.86, 'hatDark', 0, -0.03, 0],
      [1.38, 0.42, 1.38, 'hat', 0, 0.26, 0], [1.4, 0.12, 1.4, 'ribbon', 0, 0.12, 0], [1.2, 0.07, 1.2, 'hatLight', 0, 0.5, 0],
      [0.18, 0.22, 0.06, 'ribbon', 0.45, 0.02, 0.7, [0, 0, 0.4]], [0.18, 0.22, 0.06, 'ribbon', 0.62, 0.02, 0.7, [0, 0, -0.4]],
      // the weave: lighter and darker squares on the brim and the crown
      ...[-0.75, -0.35, 0.35, 0.75].map((x) => [0.2, 0.025, 0.2, 'hatLight', x, 0.065, 0.75]),
      ...[-0.45, 0, 0.45].map((x) => [0.18, 0.12, 0.02, 'hatDark', x, 0.32, 0.695]),
    ] });
  } else if (o.hat === 'cap') { // the game's ranger cap (nana.js hat), its frame at the head's top
    boxes.push({ pos: [0, hy(1.18), 0.02], boxes: [
      [1.34, 0.38, 1.34, 'hat', 0, 0.19, 0], [1.02, 0.11, 1.02, 'hatLight', 0, 0.42, 0], [0.34, 0.07, 0.34, 'hatLight', 0, 0.5, 0],
      [1.44, 0.09, 0.42, 'hat', 0, 0.04, 0.78], [1.46, 0.045, 0.06, 'hatDark', 0, 0.015, 0.99],
      [0.46, 0.12, 0.07, 'hatDark', 0, 0.08, -0.69], [0.36, 0.34, 0.045, 'badge', 0, 0.21, 0.685],
      [0.15, 0.12, 0.055, 'badgeMark', 0, 0.16, 0.685], [0.055, 0.065, 0.055, 'badgeMark', -0.095, 0.255, 0.685],
      [0.055, 0.075, 0.055, 'badgeMark', 0, 0.275, 0.685], [0.055, 0.065, 0.055, 'badgeMark', 0.095, 0.255, 0.685],
    ] });
  }
  return boxes;
}

// ---------- the body ----------
function torso(o) {
  const upper = [ // Spine2: chest, shoulders, collar
    [0.96, 0.42, 0.56, 'shirt', 0, 2.04, 0], [0.62, 0.06, 0.6, 'shirtCuff', 0, 2.25, 0],
  ];
  const lower = [ // Spine1: belly
    [0.96, 0.4, 0.56, 'shirt', 0, 1.68, 0],
  ];
  const hips = [[1.0, 0.18, 0.6, 'cloth', 0, 1.47, 0]];
  if (o.outfit === 'overalls') {
    upper.push(
      [0.64, 0.34, 0.08, 'cloth', 0, 1.99, 0.3], [0.3, 0.18, 0.02, 'clothDark', 0, 1.96, 0.345], [0.3, 0.03, 0.025, 'clothLight', 0, 2.05, 0.35],
      ...sides((s) => [0.12, 0.34, 0.07, 'cloth', 0.27 * s, 2.12, 0.29]), ...sides((s) => [0.12, 0.07, 0.6, 'cloth', 0.27 * s, 2.27, 0]),
      ...sides((s) => [0.09, 0.09, 0.03, 'button', 0.27 * s, 2.15, 0.335]),
      [0.66, 0.36, 0.07, 'cloth', 0, 2.0, -0.3], [0.5, 0.06, 0.03, 'clothDark', 0, 2.1, -0.34, [0, 0, 0.5]], [0.5, 0.06, 0.03, 'clothDark', 0, 2.1, -0.34, [0, 0, -0.5]],
      // the laced neckline of the picture: two short crossing laces
      [0.14, 0.03, 0.02, 'lace', 0, 2.2, 0.285, [0, 0, 0.6]], [0.14, 0.03, 0.02, 'lace', 0, 2.2, 0.285, [0, 0, -0.6]],
    );
    lower.push([1.0, 0.26, 0.6, 'cloth', 0, 1.62, 0], [0.62, 0.16, 0.08, 'cloth', 0, 1.8, 0.3],
      ...sides((s) => [0.2, 0.16, 0.03, 'clothDark', 0.3 * s, 1.6, 0.31]), ...sides((s) => [0.2, 0.03, 0.035, 'clothLight', 0.3 * s, 1.68, 0.315]));
  } else { // the ranger vest (nana.js body), cut at the bone line
    upper.push([1.01, 0.42, 0.14, 'cloth', 0, 2.04, -0.24], ...sides((s) => [0.33, 0.42, 0.1, 'cloth', 0.33 * s, 2.04, 0.255]),
      ...sides((s) => [0.045, 0.42, 0.11, 'clothDark', 0.17 * s, 2.04, 0.258]),
      ...sides((s) => [0.045, 0.3, 0.045, 'lace', 0.13 * s, 2.06, 0.295]), [0.3, 0.045, 0.045, 'lace', 0, 1.92, 0.305],
      [0.14, 0.17, 0.1, 'button', 0, 1.82, 0.35]);
    lower.push([1.01, 0.4, 0.14, 'cloth', 0, 1.68, -0.24], ...sides((s) => [0.33, 0.4, 0.1, 'cloth', 0.33 * s, 1.68, 0.255]),
      ...sides((s) => [0.22, 0.18, 0.05, 'clothDark', 0.34 * s, 1.62, 0.305]));
    hips[0][3] = 'shirt';
  }
  hips.push([1.02, 0.11, 0.62, 'belt', 0, 1.57, 0], [0.14, 0.13, 0.04, 'buckle', 0, 1.57, 0.31]);
  return { Hips: hips, Spine1: lower, Spine2: upper, Neck: [[0.44, 0.2, 0.44, 'skin', 0, 2.27, 0]] };
}

function arms() {
  const out = {};
  for (const s of [1, -1]) {
    const x = 0.64 * s;
    out[`${L(s)}Shoulder`] = [[0.3, 0.3, 0.5, 'shirt', 0.46 * s, 2.06, 0]];
    out[`${L(s)}Arm`] = [
      [0.4, 0.28, 0.48, 'shirt', x, 2.0, 0], [0.42, 0.08, 0.5, 'shirtCuff', x, 1.84, 0],
      [0.32, 0.26, 0.32, 'skin', x, 1.72, 0],
    ];
    out[`${L(s)}ForeArm`] = [[0.3, 0.4, 0.3, 'skin', x, 1.48, 0], [0.31, 0.06, 0.31, 'skinShade', x, 1.32, 0]];
    out[`${L(s)}Hand`] = [[0.3, 0.22, 0.32, 'skin', x, 1.18, 0.01], [0.1, 0.12, 0.12, 'skin', x - 0.12 * s, 1.24, 0.12]];
  }
  return out;
}

function legs(o) {
  const out = {};
  for (const s of [1, -1]) {
    const x = 0.25 * s;
    const pants = o.outfit === 'overalls' ? 'cloth' : 'shirt';
    out[`${L(s)}UpLeg`] = o.outfit === 'overalls'
      ? [[0.48, 0.46, 0.56, 'cloth', x, 1.2, 0], [0.5, 0.09, 0.58, 'clothDark', x, 0.96, 0], [0.36, 0.1, 0.36, 'skin', x, 0.88, 0]]
      : [[0.46, 0.44, 0.54, 'shirt', x, 1.2, 0], [0.49, 0.09, 0.57, 'shirtCuff', x, 1.0, 0], [0.36, 0.14, 0.36, 'skin', x, 0.9, 0]];
    void pants;
    out[`${L(s)}Leg`] = [
      [0.36, 0.3, 0.36, 'skin', x, 0.7, 0], [0.4, 0.14, 0.4, 'sock', x, 0.52, 0],
      [0.43, 0.36, 0.44, 'boot', x, 0.27, 0], [0.45, 0.06, 0.46, 'bootDark', x, 0.46, 0], [0.2, 0.12, 0.03, 'bootLace', x, 0.33, 0.225],
    ];
    out[`${L(s)}Foot`] = [[0.45, 0.08, 0.62, 'bootDark', x, 0.04, 0.07], [0.43, 0.14, 0.2, 'boot', x, 0.14, 0.26]];
  }
  return out;
}

export const LOOKS = {
  farm: { palette: PALETTES.farm, hat: 'straw', outfit: 'overalls' },
  ranger: { palette: PALETTES.ranger, hat: 'cap', outfit: 'vest', bun: { x: 0.86, y: 1.2, k: 1.22, rz: 0.12 } },
};

// -> { palette, parts: { boneName: boxes } , faceY0, faceZ }
export function lookData(name = 'ranger', { hat = true } = {}) {
  const o = { ...(LOOKS[name] || LOOKS.ranger) };
  if (!hat) o.hat = null;
  return {
    name: LOOKS[name] ? name : 'ranger',
    palette: { ...o.palette, ...FACE_COLOURS },
    parts: { Head: head(o), ...torso(o), ...arms(), ...legs(o) },
    face: { y0: H0, z: FZ },
  };
}
