// Hand-held things as DATA (NANA-V2-DEV §2.7): boxes in the thing's own frame (drawing units, upright: +y up, +z away
// from her), glued to a hand bone. `at` = where the grip sits in the hand's frame, `rot` = how the thing turns in the
// hand. Two kinds of grip:
//   front (rot [π/2, 0, 0]): held in front with the elbow bent (cup, bowl, book, kettle…): upright when the forearm
//     points forward (clips hold them that way)
//   down  (rot [0, 0, 0]):   hanging from a hand at her side (basket, watering can, lantern) or a shaft through the fist
//     (broom, shovel, ladle: the shaft runs along the arm)
// hooks: named points on the thing (its own frame, drawing units) a hand can reach for: nana.reach('Left', 'book.spine').
// Colours: the palette keys of the thing (PROP_COLOURS).

export const PROP_COLOURS = {
  wood: 0xa8743e, woodDark: 0x7a5230, metal: 0xb9c3cc, metalDark: 0x7f8a94, tin: 0x7fb6c9, tinDark: 0x5a8ea3,
  straw: 0xe3c26e, strawDark: 0xb99442, white: 0xf6f3ec, cream: 0xf1e2c2, teaBrown: 0x9c5a2a, red: 0xd9534f, redDark: 0xa83a37,
  green: 0x5c9a46, greenDark: 0x3f7431, leaf: 0x6fb04f, yellow: 0xf2d24b, pink: 0xf27fa0, blue: 0x6a8fd6, paper: 0xfaf3df,
  ink: 0x2b2b38, yarn: 0xd77fa1, flame: 0xffc95a, glass: 0xfff1c1, egg: 0xf4e4cf, seed: 0xc9a25a, soil: 0x6e4a2c, ribbon: 0xe85a7a,
  // stage-polish
  snow: 0xf7f9fc, snowShade: 0xdfe8f0, honey: 0xe8a93a, honeyDark: 0xc98420, wheat: 0xe6c25a, wheatDark: 0xb99442, scarf: 0xd9473f,
};

const FRONT = [Math.PI / 2, 0, 0];
const DOWN = [0, 0, 0];
const GRIP = [0, -0.16, 0.06]; // the fist, in the hand's frame (the hand box hangs below the wrist)

export const PROPS = {
  // (owner 20/12 "cầm sai": hung DOWN from the forward-raised arm of the 'water' clip the can lay on its back, the spout to the
  // sky and the handle off the fist) turned 1.65 rad about the hand's side axis: upright with the spout tipped down at the bed,
  // the pour following the arm's swing; `at` puts the handle in the fist (GRIP) after that turn
  watering_can: { hooks: { handle: [0, 0.06, 0.05], spout: [0, -0.17, 0.78] }, rot: [1.65, 0, 0], at: [0, -0.105, 0.004], boxes: [
    [0.42, 0.34, 0.6, 'tin', 0, -0.38, 0.05], [0.44, 0.05, 0.62, 'tinDark', 0, -0.2, 0.05], [0.07, 0.07, 0.5, 'tin', 0, -0.32, 0.55, [-0.6, 0, 0]],
    [0.16, 0.16, 0.06, 'tinDark', 0, -0.17, 0.78], [0.06, 0.26, 0.06, 'tinDark', 0, -0.06, 0.05], [0.06, 0.06, 0.44, 'tinDark', 0, 0.06, 0.05]] },
  // (held low on the shaft, the other hand on top: two-handed sweeping, the broom close to her)
  broom: { hooks: { top: [0, 0.72, 0], shaft: [0, -0.3, 0], head: [0, -1.66, 0] }, rot: DOWN, at: GRIP, boxes: [
    [0.07, 2.1, 0.07, 'wood', 0, -0.15, 0], [0.5, 0.12, 0.14, 'strawDark', 0, -1.22, 0], [0.56, 0.4, 0.12, 'straw', 0, -1.46, 0], [0.5, 0.05, 0.13, 'red', 0, -1.3, 0]] },
  shovel: { hooks: { shaft: [0, -0.7, 0] }, rot: DOWN, at: GRIP, boxes: [[0.07, 1.6, 0.07, 'wood', 0, -0.5, 0], [0.26, 0.1, 0.07, 'woodDark', 0, 0.3, 0], [0.3, 0.38, 0.05, 'metal', 0, -1.45, 0.02], [0.2, 0.1, 0.05, 'metalDark', 0, -1.66, 0.02]] },
  ladle: { hooks: { handle: [0, 0, 0.1], bowl: [0, -0.04, 0.7] }, rot: FRONT, at: GRIP, boxes: [[0.05, 0.05, 0.7, 'woodDark', 0, 0, 0.3], [0.2, 0.12, 0.2, 'wood', 0, -0.04, 0.7]] },
  spoon: { rot: FRONT, at: GRIP, boxes: [[0.04, 0.04, 0.46, 'wood', 0, 0, 0.2], [0.12, 0.05, 0.16, 'wood', 0, 0, 0.48]] },
  knife: { scale: 1.5, rot: FRONT, at: GRIP, boxes: [[0.07, 0.08, 0.22, 'woodDark', 0, 0, 0.06], [0.03, 0.12, 0.34, 'metal', 0, -0.02, 0.32]] },
  pan: { hooks: { handle: [0, 0, 0.1], rim: [0.3, 0.06, 0.72] }, rot: FRONT, at: GRIP, boxes: [[0.07, 0.06, 0.46, 'woodDark', 0, 0, 0.2], [0.6, 0.1, 0.6, 'metalDark', 0, 0.02, 0.72], [0.52, 0.03, 0.52, 'metal', 0, 0.07, 0.72]] },
  bowl: { hooks: { rim: [0.24, 0.08, 0.12] }, rot: FRONT, at: [0, -0.24, 0.16], boxes: [[0.46, 0.16, 0.46, 'cream', 0, 0, 0.12], [0.36, 0.04, 0.36, 'yellow', 0, 0.07, 0.12], [0.5, 0.04, 0.5, 'white', 0, 0.08, 0.12]] },
  teacup: { hooks: { handle: [0.13, 0.05, 0.06], rim: [0, 0.13, 0.06] }, rot: FRONT, at: [0, -0.24, 0.12], boxes: [[0.2, 0.18, 0.2, 'white', 0, 0.04, 0.06], [0.15, 0.03, 0.15, 'teaBrown', 0, 0.12, 0.06], [0.05, 0.1, 0.07, 'white', 0.13, 0.05, 0.06], [0.3, 0.03, 0.3, 'white', 0, -0.05, 0.06]] },
  kettle: { hooks: { handle: [0, 0.06, 0.1], spout: [0, -0.02, 0.7], lid: [0, 0.12, 0.24] }, rot: FRONT, at: [0, -0.22, 0.1], boxes: [[0.4, 0.34, 0.4, 'redDark', 0, -0.1, 0.24], [0.3, 0.06, 0.3, 'red', 0, 0.1, 0.24], [0.06, 0.06, 0.34, 'redDark', 0, -0.02, 0.56, [-0.6, 0, 0]], [0.06, 0.2, 0.06, 'woodDark', 0, 0.06, 0.1]] },
  book: { hooks: { corner: [0.27, 0.07, -0.02], page: [0.12, 0.07, 0.12], spine: [-0.27, 0.04, 0.18] }, rot: FRONT, at: [0, -0.24, 0.14], boxes: [[0.54, 0.08, 0.4, 'blue', 0, 0, 0.18], [0.5, 0.06, 0.37, 'paper', 0, 0.045, 0.18], [0.02, 0.07, 0.38, 'ink', 0, 0.05, 0.18]] },
  // (owner 21/12: the pen poked straight ahead) `upright`: whatever the hand's turn, the nib points down at the paper, 10 degrees off
  // the plumb line (model.js upright); it stands at the front of her fist, half over it
  // the open notebook under the nib where she writes with no paper of a desk before her (the porch chair, the table, standing): not in a
  // hand, model.js pad() lays it there
  notebook: { rot: DOWN, at: [0, 0, 0], boxes: [[1.16, 0.05, 0.76, 'red', 0, 0, 0], [0.53, 0.05, 0.68, 'paper', -0.275, 0.045, 0], [0.53, 0.05, 0.68, 'paper', 0.275, 0.045, 0], [0.03, 0.03, 0.7, 'cream', 0, 0.05, 0],
    ...[-0.22, -0.11, 0, 0.11, 0.22].map((z) => [0.4, 0.006, 0.02, 'metal', 0.275, 0.073, z]), ...[-0.22, -0.11].map((z) => [0.4, 0.006, 0.02, 'ink', -0.275, 0.073, z])] },
  diary_pen: { rot: FRONT, upright: 78, at: [0, -0.28, 0.04], boxes: [[0.05, 0.05, 0.4, 'ink', 0, 0, -0.13], [0.054, 0.054, 0.04, 'yellow', 0, 0, 0.0], [0.04, 0.04, 0.07, 'metal', 0, 0, 0.1]] },
  needle: { scale: 1.5, rot: FRONT, at: GRIP, boxes: [[0.015, 0.015, 0.16, 'metal', 0, 0, 0.08], [0.012, 0.012, 0.4, 'red', 0.04, 0, 0.2, [0, 0.3, 0]]] },
  knitting: { scale: 1.5, hooks: { needle: [0.1, 0, 0.3] }, rot: FRONT, at: [0, -0.22, 0.12], boxes: [[0.02, 0.02, 0.5, 'woodDark', -0.1, 0, 0.2, [0, 0.4, 0]], [0.02, 0.02, 0.5, 'woodDark', 0.1, 0, 0.2, [0, -0.4, 0]], [0.36, 0.16, 0.06, 'yarn', 0, -0.12, 0.2], [0.18, 0.18, 0.18, 'yarn', 0.3, -0.3, 0.1]] },
  basket: { hooks: { handle: [0, 0.06, 0] }, rot: DOWN, at: [0, -0.16, 0.05], boxes: [[0.05, 0.36, 0.05, 'strawDark', 0, -0.12, -0.2], [0.05, 0.36, 0.05, 'strawDark', 0, -0.12, 0.2], [0.05, 0.05, 0.44, 'strawDark', 0, 0.06, 0],
    [0.5, 0.3, 0.5, 'straw', 0, -0.45, 0], [0.52, 0.05, 0.52, 'strawDark', 0, -0.3, 0], [0.12, 0.12, 0.12, 'egg', -0.1, -0.27, 0.05], [0.12, 0.12, 0.12, 'red', 0.1, -0.27, -0.05]] },
  feed_scoop: { rot: FRONT, at: GRIP, boxes: [[0.06, 0.06, 0.2, 'woodDark', 0, 0, 0.08], [0.24, 0.14, 0.26, 'tin', 0, 0.02, 0.3], [0.2, 0.03, 0.22, 'seed', 0, 0.09, 0.3]] },
  egg: { rot: FRONT, at: [0, -0.22, 0.12], boxes: [[0.12, 0.16, 0.12, 'egg', 0, 0.06, 0.04]] },
  flower: { rot: FRONT, at: GRIP, boxes: [[0.03, 0.03, 0.4, 'greenDark', 0, 0, 0.16], [0.16, 0.16, 0.06, 'pink', 0, 0, 0.38], [0.06, 0.06, 0.07, 'yellow', 0, 0, 0.39], [0.1, 0.04, 0.06, 'leaf', 0.06, 0, 0.2]] },
  lantern: { rot: DOWN, at: [0, -0.16, 0.05], boxes: [[0.05, 0.2, 0.05, 'metalDark', 0, -0.06, 0], [0.3, 0.06, 0.3, 'metalDark', 0, -0.2, 0], [0.26, 0.32, 0.26, 'glass', 0, -0.39, 0], [0.12, 0.16, 0.12, 'flame', 0, -0.4, 0], [0.3, 0.06, 0.3, 'metalDark', 0, -0.58, 0]] },
  balloon: { rot: DOWN, at: GRIP, boxes: [[0.012, 1.4, 0.012, 'white', 0, 0.7, 0], [0.5, 0.6, 0.5, 'red', 0, 1.65, 0], [0.38, 0.1, 0.38, 'redDark', 0, 1.3, 0], [0.1, 0.12, 0.04, 'white', -0.12, 1.8, 0.25]] },
  rag: { rot: FRONT, at: [0, -0.24, 0.1], boxes: [[0.3, 0.06, 0.26, 'cream', 0, -0.02, 0.1], [0.32, 0.02, 0.06, 'blue', 0, 0.02, 0.05]] },
  dough: { rot: FRONT, at: [0, -0.26, 0.12], boxes: [[0.3, 0.16, 0.26, 'cream', 0, -0.02, 0.1]] },
  rod: { hooks: { shaft: [0, 0, 0.5], reel: [0, -0.06, 0.12] }, rot: FRONT, at: GRIP, boxes: [[0.06, 0.06, 0.3, 'woodDark', 0, 0, 0.05], [0.035, 0.035, 2.2, 'wood', 0, 0, 1.3], [0.1, 0.1, 0.08, 'metalDark', 0, -0.06, 0.12],
    [0.01, 1.2, 0.01, 'white', 0, -0.6, 2.38], [0.07, 0.1, 0.07, 'red', 0, -1.22, 2.38]] },
  comb: { rot: FRONT, at: GRIP, boxes: [[0.06, 0.05, 0.16, 'woodDark', 0, 0, 0.06], [0.24, 0.05, 0.08, 'wood', 0, 0, 0.18], [0.22, 0.04, 0.06, 'woodDark', 0, -0.04, 0.24]] },
  cloth: { rot: FRONT, at: [0, -0.24, 0.12], boxes: [[0.5, 0.06, 0.36, 'white', 0, 0, 0.16], [0.5, 0.02, 0.06, 'pink', 0, 0.04, 0.02]] },
  bucket: { hooks: { handle: [0, 0.05, 0] }, rot: DOWN, at: [0, -0.16, 0.05], boxes: [[0.04, 0.3, 0.04, 'metalDark', 0, -0.1, -0.2], [0.04, 0.3, 0.04, 'metalDark', 0, -0.1, 0.2], [0.04, 0.04, 0.44, 'metalDark', 0, 0.05, 0],
    [0.46, 0.4, 0.46, 'wood', 0, -0.46, 0], [0.48, 0.05, 0.48, 'woodDark', 0, -0.36, 0], [0.48, 0.05, 0.48, 'woodDark', 0, -0.58, 0], [0.38, 0.02, 0.38, 'tin', 0, -0.28, 0]] },
  // stage-polish: the new jobs' things
  // a sickle: a short wooden handle in the fist, the curved blade (in three pieces) bending to her left
  sickle: { scale: 1.5, hooks: { blade: [-0.3, 0, 0.5] }, rot: FRONT, at: GRIP, boxes: [[0.06, 0.06, 0.3, 'woodDark', 0, 0, 0.1], [0.04, 0.05, 0.2, 'metal', 0, 0, 0.34],
    [0.04, 0.05, 0.2, 'metal', -0.08, 0, 0.5, [0, 0.7, 0]], [0.04, 0.05, 0.2, 'metal', -0.24, 0, 0.56, [0, 1.6, 0]], [0.04, 0.05, 0.14, 'metalDark', -0.36, 0, 0.5, [0, 2.3, 0]]] },
  // a sheaf of wheat held upright against her front, its straw band round the middle
  sheaf: { rot: FRONT, at: [0, -0.24, 0.18], boxes: [[0.3, 0.7, 0.26, 'wheat', 0.7, 0.05, 0.16], [0.4, 0.24, 0.34, 'wheat', 0.7, 0.5, 0.16], [0.32, 0.06, 0.28, 'wheatDark', 0.7, 0.06, 0.16], [0.26, 0.14, 0.22, 'wheatDark', 0.7, -0.34, 0.16]] },
  // the snowball she rolls (in front of her hands, near the ground)
  snowball: { rot: FRONT, at: [0, -0.3, 0.3], boxes: [[0.72, 0.66, 0.72, 'snow', 0.4, -0.12, 0.26], [0.6, 0.74, 0.6, 'snow', 0.4, -0.12, 0.26], [0.76, 0.1, 0.62, 'snowShade', 0.4, -0.44, 0.26]] },
  // a honey pot with a lip, tipped by the hand's turn (pour_honey); the honey shows at its mouth
  honey_pot: { hooks: { lip: [0.18, 0.12, 0.24] }, rot: FRONT, at: [0, -0.22, 0.1], boxes: [[0.32, 0.34, 0.32, 'honeyDark', 0, -0.06, 0.22], [0.26, 0.04, 0.26, 'honey', 0, 0.12, 0.22], [0.1, 0.06, 0.12, 'honeyDark', 0.18, 0.1, 0.22], [0.06, 0.04, 0.08, 'honey', 0.2, 0.13, 0.22]] },
  // acts-kitchen
  veg: { rot: FRONT, at: [0, -0.24, 0.12], boxes: [[0.16, 0.12, 0.2, 'yellow', 0, 0.02, 0.1], [0.12, 0.1, 0.1, 'cream', 0.02, 0.03, 0.2]] },
  plate: { rot: FRONT, at: [0, -0.24, 0.14], boxes: [[0.6, 0.05, 0.6, 'white', 0, 0, 0.26], [0.42, 0.02, 0.42, 'cream', 0, 0.03, 0.26], [0.62, 0.03, 0.06, 'blue', 0, 0.025, -0.02]] },
  tray: { rot: FRONT, at: [0, -0.24, 0.2], boxes: [[0.9, 0.04, 0.5, 'wood', 0.32, 0, 0.24], [0.9, 0.08, 0.04, 'woodDark', 0.32, 0.03, 0.0], [0.9, 0.08, 0.04, 'woodDark', 0.32, 0.03, 0.48],
    [0.18, 0.12, 0.18, 'white', 0.12, 0.08, 0.24], [0.14, 0.04, 0.14, 'yellow', 0.12, 0.13, 0.24], [0.18, 0.12, 0.18, 'white', 0.5, 0.08, 0.24], [0.14, 0.04, 0.14, 'green', 0.5, 0.13, 0.24]] },
  dipper: { rot: FRONT, at: GRIP, boxes: [[0.05, 0.05, 0.5, 'woodDark', 0, 0, 0.22], [0.26, 0.14, 0.26, 'wood', 0, -0.02, 0.56], [0.2, 0.03, 0.2, 'tin', 0, 0.04, 0.56]] },
  small_broom: { rot: DOWN, at: GRIP, boxes: [[0.05, 0.5, 0.05, 'wood', 0, -0.1, 0], [0.3, 0.1, 0.1, 'strawDark', 0, -0.38, 0], [0.34, 0.24, 0.08, 'straw', 0, -0.52, 0]] },
  firewood: { rot: FRONT, at: GRIP, boxes: [[0.12, 0.12, 0.6, 'woodDark', 0, 0, 0.24], [0.1, 0.1, 0.02, 'wood', 0, 0, 0.55], [0.04, 0.04, 0.12, 'woodDark', 0.06, 0.05, 0.2, [0, 0.6, 0]]] },
};

// The game's prop names (the brain's vocab, scene/vocab.js) and the brief's list -> ours.
export const PROP_ALIAS = { 'bình tưới': 'watering_can', 'chổi': 'broom', 'muôi': 'ladle', 'bát': 'bowl', 'sách': 'book', 'bút': 'diary_pen', pen: 'diary_pen',
  'kim chỉ': 'needle', 'tách trà': 'teacup', 'giỏ': 'basket', 'xẻng': 'shovel', cup: 'teacup', 'cần câu': 'rod', fishing_rod: 'rod', 'lược': 'comb', 'khăn': 'cloth', towel: 'cloth', 'đèn': 'lantern', 'xô': 'bucket', 'chậu': 'bucket', 'trứng': 'egg', 'hoa': 'flower', 'liềm': 'sickle', 'bó lúa': 'sheaf', 'cầu tuyết': 'snowball', 'hũ mật': 'honey_pot' };
export const propName = (n) => (n == null ? null : PROPS[n] ? n : PROPS[PROP_ALIAS[n]] ? PROP_ALIAS[n] : null);
