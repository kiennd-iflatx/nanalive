// What each thing of the home looks like, as DATA builders (blocky, the game's style): kind(params) ->
//   { boxes: [[w, h, d, colour, x, y, z, rot?] | { pos, rot, boxes }], size: [w, d] (its footprint, metres, for walking
//     round it), walk: true (rugs, stones: no obstacle), hooks: { name: [x, y, z] }, lights: [{ at: [x, y, z], colour,
//     power, range, kind }], parts: { stateName: [boxes per state…] } (things that change: crops, eggs, laundry…) }
// Units: metres, y up from the floor, the thing's front faces +z. Sized for Nana (1.3 m with her cap): her hands work
// at 0.5–0.65 m, a seat is 0.24 m, a table 0.45 m, the stove top 0.5 m (the pot's rim 0.65, ngang ngực).

export const HOME_COLOURS = {
  wood: 0xb07a4a, woodDark: 0x7d5232, woodLight: 0xd2a273, plank: 0xc8955f, plankDark: 0xa87848, log: 0x8a5a36,
  stone: 0xb6b2a6, stoneDark: 0x8f8b80, stoneLight: 0xd4d0c4, brick: 0xb8644a, iron: 0x4f555c, ironDark: 0x34383d, metal: 0xb9c3cc,
  copper: 0xc98a52, cream: 0xf3e6c8, white: 0xf6f3ec, paper: 0xfaf3df, red: 0xd9534f, redDark: 0xa83a37, rose: 0xe88aa0,
  blue: 0x6a8fd6, blueDark: 0x4a6aa8, teal: 0x4fb3a9, yellow: 0xf2d24b, orange: 0xef9a3c, purple: 0x9a7cc8, mint: 0x9fd8b8,
  green: 0x6da34d, greenDark: 0x4d7d35, leaf: 0x7cb456, leafDark: 0x5a8f3c, leafLight: 0xa3cf74, grass: 0x8cbf5f, grassDark: 0x76a84f,
  soil: 0x7a5236, soilDark: 0x5e3e28, straw: 0xe3c26e, strawDark: 0xb99442, roof: 0xb4553f, roofDark: 0x8e3f2f,
  wall: 0xf1e4c8, wallDark: 0xd9c8a4, wallTrim: 0x9a6a42, floor: 0xd3a874, floorDark: 0xb98d5c, glass: 0xcfe6f2, glow: 0xffd89a,
  flame: 0xffb347, ember: 0xe0602a, water: 0x6fb6d6, waterDark: 0x4f93b8, fabric: 0x7fa8d8, fabricRed: 0xd77a6a, fabricCream: 0xefe2c4,
  yarnPink: 0xe58fb0, yarnBlue: 0x7fb0e0, yarnYellow: 0xf2d27a, honey: 0xe8a93a, egg: 0xf4e4cf, hen: 0xf6f1e6, comb: 0xd9473f,
  curtain: 0xead6b4, curtainDark: 0xd6bc92, // (stage-night)
  feather: 0xc98a52, hill: 0x9cc77a, hillFar: 0xb4d39a, hillFarther: 0xc9dfb2, trunk: 0x7a5232, sky: 0xe8ecd2, mail: 0x4f8fc9,
};

const B = (w, h, d, c, x = 0, y = h / 2, z = 0, rot) => (rot ? [w, h, d, c, x, y, z, rot] : [w, h, d, c, x, y, z]);
const G = (pos, boxes, rot) => (rot ? { pos, rot, boxes } : { pos, boxes });
const legs4 = (w, d, h, c = 'woodDark', t = 0.06) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => B(t, h, t, c, sx * (w / 2 - t / 2), h / 2, sz * (d / 2 - t / 2))));

// ---------- the kitchen ----------
function cookstove() { // a wood cookstove standing free in the room, its pipe up through the roof; she works from behind it
  return {
    size: [1.0, 0.7],
    boxes: [
      B(1.0, 0.46, 0.7, 'iron'), B(1.04, 0.05, 0.74, 'ironDark', 0, 0.485), B(0.36, 0.22, 0.02, 'ironDark', -0.2, 0.22, 0.36),
      B(0.26, 0.12, 0.02, 'ember', -0.2, 0.2, 0.365), B(0.3, 0.2, 0.02, 'ironDark', 0.24, 0.24, 0.36), B(0.04, 0.04, 0.06, 'metal', 0.36, 0.24, 0.39),
      B(0.16, 2.6, 0.16, 'ironDark', 0.44, 1.75, -0.26), // the pipe (at the right end, clear of her face from the front)
      // a pot (the soup) and a kettle on top
      B(0.26, 0.14, 0.26, 'iron', -0.12, 0.58, 0.05), B(0.2, 0.02, 0.2, 'orange', -0.12, 0.655, 0.05), B(0.06, 0.03, 0.04, 'ironDark', 0.03, 0.62, 0.05),
      B(0.2, 0.14, 0.2, 'redDark', 0.3, 0.58, 0.12), B(0.06, 0.05, 0.14, 'redDark', 0.3, 0.6, 0.25),
    ],
    hooks: { pot: [-0.12, 0.6, 0.05], 'pot.handle': [0.04, 0.63, 0.05], kettle: [0.3, 0.68, 0.12] },
    lights: [{ at: [-0.2, 0.2, 0.45], colour: 'flame', power: 0.6, range: 2.2, kind: 'fire' }],
    steam: [-0.12, 0.7, 0.05],
  };
}
function counter({ len = 1.4 } = {}) {
  return {
    size: [len, 0.6],
    boxes: [B(len, 0.48, 0.6, 'wood'), B(len + 0.06, 0.05, 0.64, 'woodLight', 0, 0.505), B(len - 0.1, 0.36, 0.02, 'woodDark', 0, 0.22, 0.305),
      ...[-0.35, 0.35].map((x) => B(0.04, 0.04, 0.03, 'metal', x * len, 0.4, 0.32)),
      B(0.12, 0.16, 0.12, 'cream', len / 2 - 0.15, 0.61, -0.15), B(0.1, 0.2, 0.1, 'blue', len / 2 - 0.3, 0.63, -0.18)],
  };
}
function cuttingBoard() {
  return { size: [0.01, 0.01], walk: true, boxes: [B(0.4, 0.03, 0.26, 'woodLight', 0, 0.545), B(0.06, 0.04, 0.05, 'green', -0.08, 0.58, 0.02), B(0.05, 0.04, 0.05, 'orange', 0.02, 0.58, -0.03),
    B(0.18, 0.01, 0.03, 'metal', 0.12, 0.565, 0.06)], hooks: { board: [0, 0.57, 0] } };
}
function basin() { // a washstand with a basin and a jug, under the window (stage-fix3: no mirror, she looks out over it)
  return {
    size: [0.8, 0.5],
    boxes: [B(0.8, 0.46, 0.5, 'woodDark'), B(0.84, 0.04, 0.54, 'wood', 0, 0.48), B(0.44, 0.1, 0.34, 'white', 0, 0.55, 0.02), B(0.36, 0.02, 0.26, 'water', 0, 0.595, 0.02),
      B(0.1, 0.2, 0.1, 'blue', 0.3, 0.6, -0.12)],
    hooks: { water: [0, 0.6, 0.02], jug: [0.3, 0.68, -0.12] },
  };
}
function spiceShelf() {
  const jars = [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((x, i) => B(0.1, 0.13, 0.1, ['yellow', 'red', 'green', 'honey', 'cream', 'orange'][i], x, 1.36, 0));
  return { size: [1.3, 0.2], boxes: [B(1.3, 0.04, 0.22, 'woodDark', 0, 1.28), B(1.3, 0.04, 0.22, 'woodDark', 0, 1.62), ...jars,
    ...[-0.4, 0, 0.4].map((x, i) => B(0.1, 0.12, 0.1, ['honey', 'white', 'red'][i], x, 1.7, 0))] };
}
function potRack() { // pots and pans hanging over the stove and the counter
  const pans = [-0.7, -0.35, 0, 0.35, 0.7].map((x, i) => G([x, 1.5, 0], [B(0.02, 0.24, 0.02, 'ironDark', 0, 0.12), i % 2 ? B(0.2, 0.12, 0.2, 'copper', 0, -0.06) : B(0.24, 0.04, 0.24, 'iron', 0, -0.02)]));
  return { size: [0.01, 0.01], walk: true, boxes: [B(1.8, 0.04, 0.04, 'ironDark', 0, 1.78), B(0.02, 0.9, 0.02, 'ironDark', -0.9, 2.25), B(0.02, 0.9, 0.02, 'ironDark', 0.9, 2.25), ...pans] };
}
function table({ w = 1.2, dd = 0.8 } = {}) {
  return { size: [w, dd], boxes: [B(w, 0.05, dd, 'wood', 0, 0.45), ...legs4(w - 0.06, dd - 0.06, 0.43),
    B(0.3, 0.02, 0.3, 'fabricCream', 0, 0.485), B(0.12, 0.1, 0.12, 'white', 0.4, 0.52, 0.1), B(0.14, 0.12, 0.14, 'leaf', -0.3, 0.53, -0.1)] };
}
function chair() { // a small wooden chair, seat 0.24 m (as her sit), back on the far side (-z)
  return { size: [0.4, 0.4], sit: [0, 0.24, 0.04], boxes: [B(0.4, 0.05, 0.38, 'plank', 0, 0.22), ...legs4(0.36, 0.34, 0.2, 'woodDark', 0.05),
    B(0.4, 0.5, 0.05, 'plank', 0, 0.47, -0.17), B(0.34, 0.06, 0.06, 'woodDark', 0, 0.66, -0.17)] };
}
function stool() { return { size: [0.36, 0.32], sit: [0, 0.24, 0], boxes: [B(0.36, 0.05, 0.32, 'plank', 0, 0.215), ...legs4(0.31, 0.28, 0.19, 'woodDark', 0.05)] }; }
function hangingLamp() {
  return { size: [0.01, 0.01], walk: true, boxes: [B(0.02, 0.7, 0.02, 'ironDark', 0, 2.35), B(0.34, 0.12, 0.34, 'copper', 0, 1.98), B(0.24, 0.1, 0.24, 'glow', 0, 1.88)],
    lights: [{ at: [0, 1.82, 0], colour: 'glow', power: 1.0, range: 5.5, kind: 'lamp' }] };
}

// ---------- the craft corner ----------
function workbench() {
  return { size: [1.3, 0.62], boxes: [B(1.3, 0.06, 0.62, 'woodLight', 0, 0.5), ...legs4(1.24, 0.56, 0.47), B(1.2, 0.04, 0.5, 'woodDark', 0, 0.16),
    B(0.3, 0.12, 0.2, 'red', -0.4, 0.59, -0.1), B(0.2, 0.06, 0.14, 'woodDark', 0.1, 0.56, 0.05), B(0.06, 0.18, 0.06, 'metal', 0.4, 0.62, -0.15),
    B(0.24, 0.1, 0.18, 'yarnBlue', 0.35, 0.58, 0.12)], hooks: { work: [0, 0.56, 0.05] } };
}
function toolRack() {
  const tools = [-0.4, -0.15, 0.1, 0.35].map((x, i) => G([x, 1.2, 0.04], [B(0.04, 0.5, 0.03, 'woodDark', 0, -0.1), B(0.12, 0.1, 0.04, ['metal', 'iron', 'copper', 'metal'][i], 0, -0.38)]));
  return { size: [1.1, 0.12], boxes: [B(1.1, 0.5, 0.04, 'plank', 0, 1.15), ...tools] };
}
function sewingTable() {
  return { size: [0.9, 0.55], boxes: [B(0.9, 0.05, 0.55, 'woodLight', 0, 0.45), ...legs4(0.84, 0.5, 0.43), B(0.34, 0.2, 0.2, 'white', 0.1, 0.57, -0.08),
    B(0.08, 0.12, 0.1, 'white', -0.02, 0.73, -0.08), B(0.3, 0.02, 0.24, 'fabricRed', -0.2, 0.485, 0.08), B(0.08, 0.06, 0.08, 'yarnYellow', 0.35, 0.5, 0.15)],
  hooks: { cloth: [-0.2, 0.5, 0.08], sewLeft: [0.17, 0.5, -0.22], sewRight: [-0.12, 0.5, -0.22] } }; // (sewLeft/Right: where her hands rest on the table's near side: clips.js knit)
}
function yarnShelf() {
  const balls = [];
  ['yarnPink', 'yarnBlue', 'yarnYellow', 'fabricRed', 'mint', 'purple'].forEach((c, i) => balls.push(B(0.16, 0.16, 0.16, c, -0.3 + (i % 3) * 0.3, i < 3 ? 0.64 : 1.04, 0.02)));
  return { size: [1.0, 0.35], boxes: [B(0.92, 1.4, 0.04, 'wood', 0, 0.7, -0.16), ...[0.06, 0.55, 0.95, 1.36].map((y) => B(0.92, 0.04, 0.34, 'woodDark', 0, y)), // (between the side panels: their ends stop at the panels' inner faces, never in the panels' own plane)
    B(0.04, 1.4, 0.34, 'wood', -0.48, 0.7), B(0.04, 1.4, 0.34, 'wood', 0.48, 0.7), ...balls,
    B(0.4, 0.1, 0.24, 'fabric', 0, 0.12), B(0.4, 0.1, 0.24, 'fabricRed', 0, 0.22)] };
}

// ---------- the sitting corner, the desk, the bed ----------
function rug({ w = 2.0, dd = 1.5 } = {}) { return { size: [w, dd], walk: true, boxes: [B(w, 0.02, dd, 'fabricRed', 0, 0.035), B(w - 0.2, 0.025, dd - 0.2, 'fabricCream', 0, 0.0375), B(w - 0.5, 0.03, dd - 0.5, 'fabricRed', 0, 0.04)] }; } // (map-zoo: on the floor's top (0.025), not in it: the rug flickered with the boards)
function armchair() {
  return { size: [0.8, 0.75], sit: [0, 0.28, 0.05], boxes: [B(0.8, 0.22, 0.56, 'fabric', 0, 0.13, -0.08), B(0.6, 0.06, 0.46, 'fabricCream', 0, 0.25, -0.02), // (21/12: a seat as deep as her thigh: her shins hung inside the old one, 0.36 m before its middle)
   
    B(0.8, 0.6, 0.16, 'fabric', 0, 0.5, -0.3), B(0.14, 0.24, 0.52, 'blueDark', -0.36, 0.34, -0.08), B(0.14, 0.24, 0.52, 'blueDark', 0.36, 0.34, -0.08),
    ...legs4(0.72, 0.64, 0.04, 'woodDark', 0.06), B(0.3, 0.2, 0.08, 'yarnYellow', 0.15, 0.4, -0.18, [0.2, 0, 0.1])] };
}
function floorLamp() {
  return { size: [0.3, 0.3], boxes: [B(0.3, 0.04, 0.3, 'woodDark', 0, 0.02), B(0.04, 1.4, 0.04, 'woodDark', 0, 0.72), B(0.36, 0.26, 0.36, 'fabricCream', 0, 1.5), B(0.2, 0.04, 0.2, 'glow', 0, 1.38)],
    lights: [{ at: [0, 1.42, 0], colour: 'glow', power: 0.7, range: 3.2, kind: 'lamp' }] };
}
function sideTable() { return { size: [0.4, 0.4], boxes: [B(0.4, 0.04, 0.4, 'wood', 0, 0.36), ...legs4(0.36, 0.36, 0.34), B(0.16, 0.1, 0.12, 'white', 0.05, 0.43), B(0.2, 0.04, 0.14, 'blue', -0.08, 0.4, 0.06)] }; }
function bookshelf() {
  const books = [];
  [0.3, 0.75, 1.2].forEach((y, r) => { for (let i = 0; i < 9; i += 1) books.push(B(0.08, 0.26 + ((i * 7 + r * 3) % 5) * 0.02, 0.22, ['red', 'blue', 'green', 'yellow', 'cream', 'purple', 'orange', 'teal', 'redDark'][(i + r * 4) % 9], -0.45 + i * 0.11, y + 0.15, 0.02)); });
  return { size: [1.1, 0.36], boxes: [B(0.96, 1.62, 0.036, 'woodDark', 0, 0.83, -0.15), B(0.05, 1.66, 0.36, 'wood', -0.53, 0.83), B(0.05, 1.66, 0.36, 'wood', 0.53, 0.83),
    ...[0.05, 0.28, 0.73, 1.18, 1.64].map((y) => B(1.0, 0.04, 0.36, 'wood', 0, y)), ...books, B(0.14, 0.14, 0.14, 'leaf', 0.35, 1.73)], hooks: { book: [0, 0.85, 0.18] } };
}
function windowSeat() { // a cushioned bench under the big front window (she sits on it facing out: the camera outside sees her)
  return { size: [1.5, 0.5], sit: [0, 0.36, 0.02], boxes: [B(1.5, 0.28, 0.5, 'wood'), B(1.44, 0.08, 0.44, 'fabricRed', 0, 0.32), B(0.3, 0.24, 0.12, 'fabricCream', -0.5, 0.45, -0.16, [0.2, 0, 0]),
    B(0.3, 0.24, 0.12, 'yarnYellow', 0.5, 0.45, -0.16, [0.2, 0, 0])] };
}
function pottedPlant() { return { size: [0.36, 0.36], boxes: [B(0.3, 0.28, 0.3, 'brick', 0, 0.14), B(0.34, 0.04, 0.34, 'roofDark', 0, 0.29), B(0.36, 0.3, 0.36, 'leaf', 0, 0.48), B(0.24, 0.22, 0.24, 'leafLight', 0.05, 0.64, 0.02), B(0.2, 0.2, 0.2, 'leafDark', -0.07, 0.6, -0.06)] }; }
function desk() { // under the back window, her chair on the room side: she looks out of the window (the camera outside sees her face)
  return { size: [1.2, 0.6], boxes: [B(1.2, 0.05, 0.6, 'wood', 0, 0.45), B(0.05, 0.43, 0.56, 'woodDark', -0.55, 0.215), B(0.38, 0.43, 0.56, 'woodDark', 0.39, 0.215),
    B(0.3, 0.02, 0.22, 'paper', -0.1, 0.485, 0.14), B(0.2, 0.04, 0.28, 'blue', -0.35, 0.49, -0.1), B(0.04, 0.1, 0.04, 'ink', 0.12, 0.52, -0.12)],
  hooks: { paper: [-0.1, 0.49, 0.14], deskLeft: [-0.3, 0.49, 0.18] } }; // (20/12: the paper and the hands' marks at the front, where her hands reach from the chair: clips.js sit_write)
}
function deskLamp() {
  return { size: [0.01, 0.01], walk: true, boxes: [B(0.12, 0.03, 0.12, 'copper', 0, 0.49), B(0.03, 0.26, 0.03, 'copper', 0, 0.62, 0, [0.3, 0, 0]), B(0.16, 0.08, 0.14, 'copper', 0, 0.74, 0.08), B(0.1, 0.02, 0.08, 'glow', 0, 0.7, 0.08)],
    lights: [{ at: [0, 0.68, 0.1], colour: 'glow', power: 0.6, range: 2.0, kind: 'lamp', state: 'deskLamp' }] };
}
function bed() { // head against the wall (-z), 1.7 m long: she lies with her head on the pillow
  // (stage-night: the blanket is the stage's own, it moves: folded back, pulled up over her, made by day; edgeSit: the
  // mattress's top where she sits on its edge, the spot's seat height)
  return { size: [1.0, 1.8], boxes: [B(1.0, 0.22, 1.8, 'woodDark', 0, 0.11), B(0.96, 0.12, 1.72, 'white', 0, 0.28), B(0.98, 0.7, 0.08, 'wood', 0, 0.35, -0.88),
    B(0.98, 0.36, 0.08, 'wood', 0, 0.18, 0.88), B(0.6, 0.12, 0.34, 'white', 0, 0.4, -0.62)],
  lie: [0, 0.4, -0.15], edgeSit: 0.35, blanket: { x0: -0.47, x1: 0.47, foot: 0.86, base: 0.34 } };
}
// stage-night: wide enough for her lamp and her cap (the cap's rim on hook hat: its visor over the front edge)
function nightstand() {
  return { size: [0.5, 0.46], boxes: [B(0.5, 0.4, 0.46, 'wood', 0, 0.2), B(0.54, 0.03, 0.5, 'woodDark', 0, 0.415), B(0.42, 0.12, 0.02, 'woodDark', 0, 0.26, 0.235), B(0.06, 0.04, 0.03, 'metal', 0, 0.26, 0.255)],
    hooks: { hat: [-0.18, 0.43, -0.06] } };
}
function tableLamp({ y = 0.42, state = null } = {}) {
  return { size: [0.01, 0.01], walk: true, boxes: [B(0.1, 0.16, 0.1, 'cream', 0, y + 0.08), B(0.24, 0.16, 0.24, 'fabricCream', 0, y + 0.24), B(0.12, 0.03, 0.12, 'glow', 0, y + 0.17)],
    lights: [{ at: [0, y + 0.2, 0], colour: 'glow', power: 1.1, range: 3.2, kind: 'lamp', ...(state ? { state } : {}) }], hooks: { switch: [-0.06, y + 0.1, -0.02] }, shade: { y: y + 0.24, w: 0.24, h: 0.16 } }; // (stage-night: the switch on its base, on the side toward the bed; polish-1: the shade, where night.js lights it up, power 0.5 -> 1.1)
}
function foldedBlanket() { return { size: [0.01, 0.01], walk: true, boxes: [B(0.9, 0.08, 0.3, 'fabricRed', 0, 0.44), B(0.88, 0.04, 0.28, 'fabricCream', 0, 0.5)] }; }

// ---------- the porch ----------
function rocker() {
  return { size: [0.6, 0.7], sit: [0, 0.33, 0.04], boxes: [B(0.5, 0.05, 0.46, 'wood', 0, 0.26), B(0.5, 0.6, 0.05, 'wood', 0, 0.56, -0.22, [-0.15, 0, 0]),
    B(0.05, 0.08, 0.8, 'woodDark', -0.24, 0.05), B(0.05, 0.08, 0.8, 'woodDark', 0.24, 0.05), ...[-1, 1].flatMap((s) => [B(0.04, 0.22, 0.04, 'woodDark', 0.24 * s, 0.16, 0.16), B(0.04, 0.22, 0.04, 'woodDark', 0.24 * s, 0.16, -0.16)]),
    B(0.06, 0.05, 0.4, 'woodDark', -0.27, 0.42), B(0.06, 0.05, 0.4, 'woodDark', 0.27, 0.42), B(0.42, 0.06, 0.4, 'yarnBlue', 0, 0.3)] };
}
function teaTable() { return { size: [0.6, 0.5], boxes: [B(0.6, 0.04, 0.5, 'wood', 0, 0.36), ...legs4(0.56, 0.46, 0.34), B(0.18, 0.14, 0.18, 'redDark', 0.1, 0.45), B(0.1, 0.08, 0.1, 'white', -0.12, 0.42, 0.05)], hooks: { cup: [-0.12, 0.44, 0.05] } }; }
function lantern({ y = 2.0 } = {}) {
  return { size: [0.01, 0.01], walk: true, boxes: [B(0.02, 0.3, 0.02, 'ironDark', 0, y + 0.3), B(0.18, 0.04, 0.18, 'ironDark', 0, y + 0.14), B(0.14, 0.2, 0.14, 'glow', 0, y), B(0.18, 0.04, 0.18, 'ironDark', 0, y - 0.12)],
    lights: [{ at: [0, y, 0.05], colour: 'glow', power: 1.2, range: 6.5, kind: 'lantern' }] }; // (stage-fix1: 0.8 / 4.5 was too dim on the stream)
}
function bench() { return { size: [1.2, 0.4], sit: [0, 0.29, 0], boxes: [B(1.2, 0.06, 0.38, 'plank', 0, 0.26), B(0.06, 0.23, 0.32, 'woodDark', -0.5, 0.115), B(0.06, 0.23, 0.32, 'woodDark', 0.5, 0.115)] }; }

// ---------- the yard ----------
function vegBed({ crop = 'carrot' } = {}) { // 2.0 × 1.0 m, a wooden frame; the crop is drawn by crops.js (setCrop)
  return { size: [1.0, 2.0], crop, boxes: [B(1.0, 0.16, 2.0, 'soil', 0, 0.08), B(1.08, 0.18, 0.08, 'plankDark', 0, 0.09, 1.0), B(1.08, 0.18, 0.08, 'plankDark', 0, 0.09, -1.0),
    B(0.08, 0.18, 2.0, 'plankDark', 0.5, 0.09), B(0.08, 0.18, 2.0, 'plankDark', -0.5, 0.09), B(0.84, 0.02, 0.1, 'soilDark', 0, 0.165, 0.45), B(0.84, 0.02, 0.1, 'soilDark', 0, 0.165, -0.45)],
  hooks: { soil: [0.3, 0.18, 0] } };
}
function flowerBed() { return { size: [2.2, 0.8], crop: 'flowers', boxes: [B(2.2, 0.14, 0.8, 'soil', 0, 0.07), ...[-1.1, 1.1].map((x) => B(0.08, 0.16, 0.86, 'stoneDark', x, 0.08)), B(2.26, 0.16, 0.08, 'stoneDark', 0, 0.08, 0.4), B(2.26, 0.16, 0.08, 'stoneDark', 0, 0.08, -0.4)] }; }
function compost() { return { size: [1.2, 1.0], boxes: [B(1.2, 0.5, 0.06, 'plankDark', 0, 0.25, -0.47), B(0.06, 0.5, 1.0, 'plankDark', -0.57, 0.25), B(0.06, 0.5, 1.0, 'plankDark', 0.57, 0.25), B(1.1, 0.36, 0.9, 'soilDark', 0, 0.18), B(0.4, 0.12, 0.4, 'leafDark', -0.2, 0.4, 0.1), B(0.3, 0.1, 0.3, 'straw', 0.25, 0.38, -0.1)] }; }
function shed() {
  return { size: [2.2, 1.8], boxes: [B(2.2, 1.7, 1.8, 'plank', 0, 0.85), B(0.8, 1.4, 0.04, 'woodDark', 0, 0.7, 0.91), B(0.05, 0.05, 0.05, 'metal', 0.3, 0.7, 0.95),
    B(0.08, 1.1, 0.08, 'woodDark', 0.85, 0.55, 0.95), B(0.06, 0.6, 0.06, 'woodDark', 0.7, 0.4, 0.95, [0, 0, 0.3])],
    roof: [B(2.4, 0.12, 2.1, 'roof', 0, 1.8, 0, [0.12, 0, 0])] }; // (stage-fix3: the roof its own mesh, it fades when it stands before the lens: roofs.js)
}
function fruitTree({ fruit = 'apple' } = {}) {
  const c = { apple: 'red', pear: 'yellow', orange: 'orange' }[fruit] || 'red';
  const fruits = [[0.6, 2.0, 0.5], [-0.5, 2.3, 0.4], [0.3, 2.6, -0.6], [-0.6, 1.9, -0.3], [0.1, 1.8, 0.7], [0.7, 2.4, -0.2]].map(([x, y, z]) => B(0.14, 0.14, 0.14, c, x, y, z));
  return { size: [0.5, 0.5], boxes: [B(0.34, 1.5, 0.34, 'trunk', 0, 0.75), B(1.9, 1.2, 1.9, 'leaf', 0, 2.2), B(1.3, 0.6, 1.3, 'leafLight', 0.1, 2.95, -0.1), B(1.4, 0.8, 1.4, 'leafDark', -0.3, 1.9, 0.3), ...fruits],
    hooks: { fruit: [0.5, 1.75, 0.6], fruitHigh: [0.3, 1.95, 0.7] } };
}
function bigTree() { return { size: [0.7, 0.7], boxes: [B(0.6, 2.6, 0.6, 'trunk', 0, 1.3), B(0.3, 0.2, 1.6, 'trunk', 0, 2.5, 0.6), B(3.4, 1.8, 3.4, 'leaf', 0, 3.6), B(2.4, 1.0, 2.4, 'leafLight', 0.3, 4.6), B(2.6, 1.2, 2.6, 'leafDark', -0.6, 3.2, -0.3)] }; }
function swing() { return { size: [0.7, 0.4], sit: [0, 0.4, 0], boxes: [B(0.02, 2.0, 0.02, 'strawDark', -0.3, 1.45), B(0.02, 2.0, 0.02, 'strawDark', 0.3, 1.45), B(0.7, 0.06, 0.34, 'plank', 0, 0.42)] }; }
function well() {
  return { size: [1.3, 1.3], boxes: [B(1.3, 0.6, 1.3, 'stone', 0, 0.3), B(1.0, 0.04, 1.0, 'water', 0, 0.55), B(1.36, 0.08, 1.36, 'stoneLight', 0, 0.62), B(0.1, 1.5, 0.1, 'woodDark', -0.58, 1.2), B(0.1, 1.5, 0.1, 'woodDark', 0.58, 1.2),
    B(1.2, 0.12, 0.12, 'log', 0, 1.3), B(0.06, 0.3, 0.06, 'iron', 0.66, 1.3, 0.15),
    B(0.26, 0.24, 0.26, 'wood', 0.2, 0.9), B(0.02, 0.4, 0.02, 'strawDark', 0.2, 1.1)],
    roof: [B(1.5, 0.08, 1.0, 'roof', 0, 2.0, 0.25, [0.5, 0, 0]), B(1.5, 0.08, 1.0, 'roof', 0, 2.0, -0.25, [-0.5, 0, 0])], hooks: { crank: [0.66, 1.3, 0.25], bucket: [0.2, 0.95, 0] } };
}
function coop() { // a little hen house on legs with a ramp; nest box on its side
  return { size: [2.0, 1.6], boxes: [B(2.0, 1.1, 1.6, 'red', 0, 1.0), ...legs4(1.9, 1.5, 0.45, 'woodDark', 0.1),
    B(0.4, 0.5, 0.04, 'redDark', 0.3, 0.8, 0.81), B(0.36, 0.06, 1.0, 'plank', 0.3, 0.25, 1.2, [0.45, 0, 0]), B(0.6, 0.4, 0.5, 'plankDark', -1.2, 0.85, 0.2), B(0.5, 0.06, 0.4, 'straw', -1.2, 1.06, 0.2),
    B(2.04, 0.06, 1.64, 'white', 0, 1.56)],
    roof: [B(2.3, 0.12, 1.0, 'roofDark', 0, 1.76, 0.42, [0.45, 0, 0]), B(2.3, 0.12, 1.0, 'roofDark', 0, 1.76, -0.42, [-0.45, 0, 0])], hooks: { nest: [-1.2, 1.1, 0.35], door: [0.3, 0.8, 0.85] },
    // eggs in the nest box: 0..4 (setState('eggs', n))
    parts: { eggs: [0, 1, 2, 3, 4].map((n) => [[-0.12, 0.08], [0.1, 0.1], [-0.05, -0.08], [0.14, -0.06]].slice(0, n).map(([x, z]) => B(0.09, 0.11, 0.09, 'egg', -1.2 + x, 1.13, 0.2 + z))) } };
}
// stage-fix1: a light, low fence (the live's cameras were in a forest of posts and boards round her): a post every
// ~1.6 m, 0.5 m high, one rail; the gate leaf swung right back against the fence, out of the way
function pen({ w = 5, dd = 4.4, gate = 0 } = {}) { // a low fence round the hens' yard, a gate in its front side
  const posts = []; const rails = [];
  const side = (x0, z0, x1, z1, gap) => {
    const len = Math.hypot(x1 - x0, z1 - z0); const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i += 1) { const t = i / n; const x = x0 + (x1 - x0) * t; const z = z0 + (z1 - z0) * t; if (gap && Math.abs(x - gap[0]) < gap[1] / 2 && Math.abs(z - gap[2]) < 0.05) continue; posts.push(B(0.07, 0.5, 0.07, 'woodLight', x, 0.25, z)); }
    const ang = Math.atan2(z1 - z0, x1 - x0);
    rails.push(B(len, 0.05, 0.04, 'woodLight', (x0 + x1) / 2, 0.4, (z0 + z1) / 2, [0, -ang, 0]));
  };
  const X = w / 2; const Z = dd / 2;
  side(-X, -Z, X, -Z); side(-X, -Z, -X, Z); side(X, -Z, X, Z);
  side(-X, Z, gate - 0.6, Z); side(gate + 0.6, Z, X, Z);
  return { size: [w, dd], fence: { x0: -X, z0: -Z, x1: X, z1: Z, gate: [gate, Z, 1.2] }, boxes: [...posts, ...rails, B(1.1, 0.45, 0.04, 'woodLight', gate - 0.6 - 0.55, 0.28, Z + 0.06)] };
}
function feedBin() { return { size: [0.6, 0.5], boxes: [B(0.6, 0.5, 0.5, 'wood', 0, 0.25), B(0.64, 0.06, 0.54, 'woodDark', 0, 0.53), B(0.4, 0.04, 0.3, 'straw', 0, 0.57)], hooks: { scoop: [0, 0.56, 0.1] } }; }
function laundryPost() { return { size: [0.15, 0.15], boxes: [B(0.12, 1.5, 0.12, 'woodDark', 0, 0.75), B(0.5, 0.08, 0.08, 'woodDark', 0, 1.45)] }; }
function laundryLine() { // the line between its posts (4 m along z); clothes on it in state 1 (setState('laundry', 1))
  const clothes = [-1.2, -0.5, 0.3, 1.1].map((z, i) => B(0.04, 0.4 + (i % 2) * 0.1, 0.36, ['white', 'fabric', 'fabricRed', 'yarnYellow'][i], 0, 1.18 - (i % 2) * 0.05, z));
  // wheat 3 (P3 "phơi bó lúa"): three sheaves hung upside down to dry, between the clothes
  const sheaves = [-1.72, -0.1, 1.68].map((z) => G([0, 1.42, z], [B(0.03, 0.06, 0.03, 'strawDark', 0, -0.03, 0), B(0.16, 0.42, 0.16, 'wheatGold', 0, -0.27, 0), B(0.22, 0.14, 0.22, 'wheatGold', 0, -0.52, 0), B(0.18, 0.04, 0.18, 'strawDark', 0, -0.12, 0)]));
  return { size: [0.01, 0.01], walk: true, boxes: [B(0.02, 0.02, 4.0, 'white', 0, 1.42)], parts: { laundry: [[], clothes], wheat: [[], [], [], sheaves, []] }, hooks: { lineA: [0, 1.4, -1.6], lineB: [0, 1.4, 1.6], line: [0, 1.4, 0] } };
}
function pond({ w = 5, dd = 3.4 } = {}) {
  return { size: [w - 0.6, dd - 0.6], boxes: [B(w, 0.04, dd, 'water', 0, -0.0), B(w - 1.0, 0.05, dd - 1.0, 'waterDark', 0, 0.0),
    ...[[-w / 2, 0], [w / 2, 0], [0, -dd / 2], [0, dd / 2]].map(([x, z], i) => B(i < 2 ? 0.3 : w, 0.12, i < 2 ? dd : 0.3, 'stone', x, 0.06, z)),
    B(0.5, 0.06, 0.5, 'leaf', -1.2, 0.03, 0.6), B(0.4, 0.06, 0.4, 'leafLight', 1.0, 0.03, -0.7), B(0.08, 0.08, 0.08, 'rose', -1.2, 0.08, 0.6)] };
}
function plankBridge() { return { size: [0.01, 0.01], walk: true, pass: [4.2, 0.9], floors: [[3.2, 0.9, 0.18]], boxes: [...[-1.4, -0.7, 0, 0.7, 1.4].map((x) => B(0.62, 0.06, 0.9, 'plank', x, 0.15 + (1.4 - Math.abs(x)) * 0.04)), B(3.4, 0.06, 0.06, 'woodDark', 0, 0.5, 0.45), B(3.4, 0.06, 0.06, 'woodDark', 0, 0.5, -0.45)] }; }
// a honey frame: a wooden frame with golden comb (standing on its edge, its face toward +z, base at y = 0)
const honeyFrame = (x, z, rot = 0, lean = 0, y = 0) => G([x, y, z], [B(0.42, 0.03, 0.04, 'woodDark', 0, 0.015), B(0.42, 0.03, 0.04, 'woodDark', 0, 0.3), B(0.03, 0.3, 0.04, 'woodDark', -0.2, 0.15), B(0.03, 0.3, 0.04, 'woodDark', 0.2, 0.15),
  B(0.37, 0.26, 0.025, 'comb2', 0, 0.155), ...[-0.1, 0.08].map((cx) => B(0.12, 0.08, 0.04, 'honey', cx, 0.13 + (cx > 0 ? 0.06 : 0), 0))], [lean, rot, 0]);
// a jar: the honey's height of amber, pale glass above it, a red cloth lid
const jar = (x, y, z, fill = 1) => [...(fill > 0 ? [B(0.1, 0.12 * fill, 0.1, 'honey', x, y + 0.06 * fill, z)] : []), ...(fill < 1 ? [B(0.1, 0.12 * (1 - fill), 0.1, 'glassJar', x, y + 0.12 * fill + 0.06 * (1 - fill), z)] : []), B(0.112, 0.025, 0.112, 'fabricRed', x, y + 0.132, z), B(0.07, 0.02, 0.07, 'glassJar', x, y + 0.125, z)];
// honey (mật ong, P5): 0 the hive closed, 1 a frame of comb out (leaning on the hive's left side), 2 the frame on a crate
// beside it and a jar being filled, 3 the frames back in (the jars are on the kitchen counter: honeyJars)
function beehive() { return { size: [0.6, 0.6], boxes: [B(0.5, 0.2, 0.5, 'woodDark', 0, 0.1), B(0.5, 0.24, 0.5, 'honey', 0, 0.32), B(0.5, 0.24, 0.5, 'yellow', 0, 0.56), B(0.6, 0.06, 0.6, 'white', 0, 0.71), B(0.14, 0.04, 0.02, 'ironDark', 0, 0.25, 0.26)],
  parts: { honey: [[], [honeyFrame(-0.33, 0.12, Math.PI / 2, 0.28), B(0.62, 0.04, 0.62, 'white', -0.02, 0.76, 0.08, [0, 0, 0.35])],
    [B(0.4, 0.26, 0.3, 'plank', -0.62, 0.13, 0.32), honeyFrame(-0.68, 0.26, 0, -0.5, 0.26), ...jar(-0.5, 0.26, 0.4, 0.5)],
    []] },
  hooks: { frame: [-0.33, 0.3, 0.12] } };
}
// honey jars on the kitchen counter (the end of P5); honey state 3; y on the counter's top (0.53)
function honeyJars() { return { size: [0.01, 0.01], walk: true, boxes: [], parts: { honey: [[], [], [], [...jar(-0.08, 0.53, 0, 1), ...jar(0.06, 0.53, 0.04, 1), B(0.03, 0.12, 0.03, 'woodLight', 0.18, 0.59, -0.02, [0, 0, 0.5])]] } }; }

// ---------- the season's things (stage-season): the snowman, the scarf, the wheat, the flour, the bread ----------
// the little snowman in the yard (snowman 0..3: nothing, the big ball, the second ball, the head with its face, arms, scarf)
function snowman() {
  const base = [B(0.6, 0.5, 0.6, 'snow', 0, 0.25), B(0.5, 0.56, 0.5, 'snow', 0, 0.28), B(0.66, 0.08, 0.66, 'snowShade', 0, 0.04)];
  const mid = [B(0.42, 0.36, 0.42, 'snow', 0, 0.68), B(0.34, 0.4, 0.34, 'snow', 0, 0.7), ...[0.62, 0.74].map((y) => B(0.04, 0.04, 0.03, 'ink', 0, y, 0.21))];
  const head = [B(0.3, 0.26, 0.28, 'snow', 0, 1.0), B(0.24, 0.3, 0.24, 'snow', 0, 1.01), B(0.04, 0.04, 0.03, 'ink', -0.06, 1.05, 0.145), B(0.04, 0.04, 0.03, 'ink', 0.06, 1.05, 0.145),
    B(0.04, 0.04, 0.14, 'orange', 0, 1.0, 0.2), ...[-0.06, -0.02, 0.02, 0.06].map((x, i) => B(0.025, 0.025, 0.02, 'ink', x, 0.95 - (i === 1 || i === 2 ? 0.015 : 0), 0.145)),
    B(0.38, 0.06, 0.36, 'red', 0, 0.86), B(0.08, 0.2, 0.05, 'red', 0.1, 0.74, 0.2), B(0.32, 0.03, 0.32, 'ironDark', 0, 1.15), B(0.2, 0.12, 0.2, 'ironDark', 0, 1.22),
    B(0.36, 0.025, 0.025, 'woodDark', 0.32, 0.78, 0, [0, 0, 0.5]), B(0.36, 0.025, 0.025, 'woodDark', -0.32, 0.78, 0, [0, 0, -0.5]), B(0.1, 0.02, 0.02, 'woodDark', 0.47, 0.88, 0, [0, 0, 1.1])];
  // (a thing in the way only while it stands: toggle, stage.setState('snowman') sets it)
  return { size: [0.6, 0.6], toggle: { snowman: (i) => i > 0 }, boxes: [], parts: { snowman: [[], base, [...base, ...mid], [...base, ...mid, ...head]] }, hooks: { snow: [0, 0.5, 0.3] } };
}
// the knitting on the desk (knit 0..1, 6 steps): yarn and needles, the red scarf longer each day (it hangs over the
// desk's front edge), at 1 the scarf is done and hangs by the door (scarfHook); y on the desk's top (0.47)
function knitting() {
  const y = 0.475;
  const yarn = [B(0.13, 0.12, 0.13, 'red', 0.12, y + 0.06, -0.06), B(0.1, 0.1, 0.1, 'fabricCream', -0.02, y + 0.05, -0.1)];
  const needles = (z) => [B(0.012, 0.012, 0.3, 'metal', -0.06, y + 0.025, z, [0, 0.5, 0]), B(0.012, 0.012, 0.3, 'metal', -0.02, y + 0.03, z, [0, -0.4, 0])];
  const scarf = (len) => { // flat on the desk up to its front edge (z +0.12), then down over it
    const flat = Math.min(len, 0.2); const drop = Math.max(0, len - flat); const out = [];
    for (let k = 0; k * 0.05 < flat - 1e-6; k += 1) out.push(B(0.13, 0.015, 0.05, k % 3 === 2 ? 'fabricCream' : 'red', -0.04, y + 0.008, -0.08 + k * 0.05 + 0.025));
    for (let k = 0; k * 0.05 < drop - 1e-6; k += 1) out.push(B(0.13, 0.05, 0.015, (k + 4) % 3 === 2 ? 'fabricCream' : 'red', -0.04, y - 0.02 - k * 0.05, 0.128));
    return out;
  };
  const steps = [0, 0.15, 0.3, 0.45, 0.6].map((len) => [...yarn, ...needles(len > 0 ? 0.0 : -0.05), ...scarf(len)]);
  steps.push([B(0.08, 0.07, 0.08, 'red', 0.12, y + 0.035, -0.06), B(0.1, 0.1, 0.1, 'fabricCream', -0.02, y + 0.05, -0.1)]); // (done: a little yarn left)
  return { size: [0.01, 0.01], walk: true, boxes: [], parts: { knit: steps }, units: { knit: true }, hooks: { needles: [-0.04, y + 0.03, 0] } };
}
// a peg by the door inside (knit 1: the finished scarf hangs on it, "Khăn len đỏ treo cạnh cửa")
function scarfHook() {
  const scarf = [];
  for (let k = 0; k < 12; k += 1) scarf.push(B(0.14, 0.06, 0.02, k % 3 === 2 ? 'fabricCream' : 'red', -0.05, 1.4 - k * 0.06, 0.05));
  for (let k = 0; k < 9; k += 1) scarf.push(B(0.14, 0.06, 0.02, k % 3 === 2 ? 'fabricCream' : 'red', 0.07, 1.4 - k * 0.06, 0.06));
  scarf.push(...[-0.1, -0.05, 0, 0.05, 0.1].map((x) => B(0.015, 0.08, 0.015, 'red', x - 0.05 + (x > 0 ? 0.12 : 0), 0.66 + (x > 0 ? 0.18 : 0), 0.05)));
  return { size: [0.01, 0.01], walk: true, boxes: [B(0.4, 0.08, 0.03, 'woodDark', 0, 1.5, 0.015), ...[-0.12, 0.12].map((x) => B(0.03, 0.03, 0.08, 'woodLight', x, 1.48, 0.05))],
    parts: { knit: [[], [], [], [], [], scarf] }, units: { knit: true } };
}
// a small wheat field by the scarecrow (P3 lúa thành bánh): wheat 0 green, 1 ripe gold, 2 cut: stubble and sheaves
// standing, 3 stubble (the sheaves drying on the laundry line), 4 stubble only
function wheatPatch({ w = 3.0, dd = 2.2 } = {}) {
  const frame = [B(w + 0.1, 0.1, 0.08, 'woodDark', 0, 0.05, dd / 2), B(w + 0.1, 0.1, 0.08, 'woodDark', 0, 0.05, -dd / 2), B(0.08, 0.1, dd, 'woodDark', w / 2, 0.05), B(0.08, 0.1, dd, 'woodDark', -w / 2, 0.05), B(w, 0.06, dd, 'soil', 0, 0.03)];
  const stalks = (c, head, h) => {
    const out = [];
    for (let i = 0; i < 9; i += 1) for (let j = 0; j < 6; j += 1) {
      const x = -w / 2 + 0.2 + i * ((w - 0.4) / 8) + ((j % 2) * 0.08); const z = -dd / 2 + 0.2 + j * ((dd - 0.4) / 5);
      const hh = h * (0.85 + ((i * 7 + j * 3) % 5) * 0.06);
      out.push(B(0.03, hh, 0.03, c, x, 0.06 + hh / 2, z), ...(head ? [B(0.06, 0.16, 0.06, head, x, 0.06 + hh + 0.06, z, [0.15 * ((i + j) % 3 - 1), 0, 0.12])] : []));
    }
    return out;
  };
  const stubble = []; for (let i = 0; i < 12; i += 1) for (let j = 0; j < 8; j += 1) stubble.push(B(0.025, 0.07, 0.025, 'strawDark', -w / 2 + 0.15 + i * ((w - 0.3) / 11), 0.095, -dd / 2 + 0.15 + j * ((dd - 0.3) / 7)));
  const sheaf = (x, z) => [B(0.2, 0.55, 0.2, 'wheatGold', x, 0.33, z), B(0.28, 0.16, 0.28, 'wheatGold', x, 0.66, z), B(0.22, 0.05, 0.22, 'strawDark', x, 0.36, z)];
  return { size: [w, dd], toggle: { wheat: (i) => i <= 2 }, boxes: frame, // (in the way while the wheat or the sheaves stand: wheat 0..2)
    parts: { wheat: [stalks('wheatGreen', 'leafLight', 0.5), stalks('wheatGold', 'wheatGold', 0.62), [...stubble, ...sheaf(-0.7, 0.3), ...sheaf(0, -0.2), ...sheaf(0.75, 0.25)], stubble, stubble] },
    hooks: { wheat: [0, 0.6, dd / 2 - 0.3] } };
}
// a sack of flour by the kitchen counter (P3): flour 0 none, 1 a full sack, 2 opened, a scoop in it and a little heap
function flourSack() {
  const sack = [B(0.36, 0.46, 0.3, 'burlap', 0, 0.23), B(0.3, 0.08, 0.24, 'burlap', 0, 0.5), B(0.1, 0.06, 0.02, 'redDark', 0, 0.3, 0.16), B(0.32, 0.04, 0.26, 'strawDark', 0, 0.47)];
  const open = [B(0.36, 0.42, 0.3, 'burlap', 0, 0.21), B(0.3, 0.04, 0.24, 'flour', 0, 0.42), B(0.1, 0.06, 0.02, 'redDark', 0, 0.28, 0.16), B(0.4, 0.08, 0.34, 'burlap', 0, 0.42, 0, [0.2, 0, 0]),
    B(0.06, 0.04, 0.12, 'woodLight', 0.06, 0.47, 0.02, [0.5, 0, 0]), B(0.2, 0.04, 0.16, 'flour', 0.05, 0.02, 0.26)];
  return { size: [0.4, 0.36], boxes: [], parts: { flour: [[], sack, open] }, hooks: { flour: [0, 0.45, 0] } };
}
// the bread (P3): on the counter 1 dough in a bowl, 2 a shaped loaf on a tray, 3 the baked loaf on its board; 4 the loaf
// on the dining table, two slices cut (breadTable). y on the counter's top (0.53)
function breadBoard() {
  const y = 0.53;
  const bowl = [B(0.26, 0.1, 0.26, 'cream', 0, y + 0.05, 0), B(0.2, 0.06, 0.2, 'dough', 0, y + 0.11, 0)];
  const tray = [B(0.34, 0.02, 0.22, 'iron', 0, y + 0.01, 0), B(0.24, 0.08, 0.12, 'dough', 0, y + 0.06, 0), B(0.2, 0.04, 0.08, 'dough', 0, y + 0.11, 0)];
  const baked = [B(0.36, 0.025, 0.24, 'woodLight', 0, y + 0.012, 0), B(0.26, 0.1, 0.13, 'bread', 0, y + 0.075, 0), B(0.22, 0.04, 0.09, 'breadTop', 0, y + 0.14, 0), ...[-0.07, 0, 0.07].map((x) => B(0.015, 0.012, 0.1, 'bread', x, y + 0.165, 0))];
  return { size: [0.01, 0.01], walk: true, boxes: [], parts: { bread: [[], bowl, tray, baked, []] }, hooks: { dough: [0, y + 0.1, 0] } };
}
function breadTable() {
  const y = 0.475;
  const loaf = [B(0.36, 0.025, 0.24, 'woodLight', 0, y + 0.012, 0), B(0.2, 0.1, 0.13, 'bread', -0.03, y + 0.075, 0), B(0.16, 0.04, 0.09, 'breadTop', -0.03, y + 0.14, 0),
    B(0.03, 0.09, 0.12, 'crumb', 0.1, y + 0.07, 0, [0, 0, -0.5]), B(0.03, 0.09, 0.12, 'crumb', 0.15, y + 0.06, 0.02, [0, 0, -0.9])];
  return { size: [0.01, 0.01], walk: true, boxes: [], parts: { bread: [[], [], [], [], loaf] } };
}
function hillMound() { // a low hill in gentle steps (her feet follow them: floors), the telescope and a bench on top
  const steps = [[10, 8, 0.22], [8.4, 6.6, 0.44], [6.8, 5.2, 0.66], [5.2, 3.8, 0.88], [3.6, 2.6, 1.1]];
  return { size: [0, 0], walk: true, floors: steps.map(([w, d, top]) => [w, d, top]), boxes: steps.map(([w, d, top], i) => B(w, top, d, i % 2 ? 'grass' : 'hill', 0, top / 2)) };
}
function telescope() { return { size: [0.5, 0.5], boxes: [B(0.04, 0.7, 0.04, 'woodDark', -0.15, 1.5, 0.1, [0.2, 0, 0.2]), B(0.04, 0.7, 0.04, 'woodDark', 0.15, 1.5, 0.1, [0.2, 0, -0.2]), B(0.04, 0.7, 0.04, 'woodDark', 0, 1.5, -0.15, [-0.3, 0, 0]),
  B(0.12, 0.12, 0.7, 'copper', 0, 1.95, 0, [-0.6, 0, 0]), B(0.14, 0.14, 0.06, 'ironDark', 0, 2.15, -0.3, [-0.6, 0, 0])], hooks: { eye: [0, 1.75, 0.3] } }; }
function mailbox() { return { size: [0.3, 0.3], boxes: [B(0.08, 1.0, 0.08, 'woodDark', 0, 0.5), B(0.3, 0.26, 0.44, 'mail', 0, 1.1), B(0.04, 0.18, 0.04, 'red', 0.17, 1.2, 0.1)], hooks: { lid: [0, 1.1, 0.24] } }; }
function lampPost() { return { size: [0.25, 0.25], boxes: [B(0.12, 2.4, 0.12, 'ironDark', 0, 1.2), B(0.3, 0.06, 0.3, 'ironDark', 0, 2.42), B(0.22, 0.3, 0.22, 'glow', 0, 2.6), B(0.3, 0.06, 0.3, 'ironDark', 0, 2.78)],
  lights: [{ at: [0, 2.6, 0], colour: 'glow', power: 1.6, range: 10, kind: 'lantern' }] }; } // (stage-fix1: was 1.1 / 7)
function gate() { return { size: [0.01, 0.01], walk: true, boxes: [B(0.14, 1.3, 0.14, 'woodDark', -0.9, 0.65), B(0.14, 1.3, 0.14, 'woodDark', 0.9, 0.65), B(1.6, 0.12, 0.08, 'wood', 0, 1.35), G([-0.8, 0, 0], [B(0.75, 0.08, 0.04, 'woodLight', 0.37, 0.8), B(0.75, 0.08, 0.04, 'woodLight', 0.37, 0.4), B(0.08, 0.8, 0.04, 'woodLight', 0.7, 0.6)], [0, 1.2, 0])] }; }
function fenceLoop({ x0, z0, x1, z1, gates = [] }) { // the property's low fence (a rectangle), with gate gaps
  const boxes = [];
  const run = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az); const n = Math.round(len / 2);
    const ang = Math.atan2(bz - az, bx - ax);
    for (let i = 0; i <= n; i += 1) { const t = i / n; const x = ax + (bx - ax) * t; const z = az + (bz - az) * t; if (gates.some(([gx, gz, gw]) => Math.hypot(x - gx, z - gz) < gw / 2 + 0.2)) continue; boxes.push(B(0.12, 0.9, 0.12, 'woodDark', x, 0.45, z)); }
    // rails in pieces, skipping the gates
    const steps = Math.ceil(len / 0.5);
    for (let i = 0; i < steps; i += 1) {
      const t0 = i / steps; const t1 = (i + 1) / steps; const mx = ax + (bx - ax) * (t0 + t1) / 2; const mz = az + (bz - az) * (t0 + t1) / 2;
      if (gates.some(([gx, gz, gw]) => Math.hypot(mx - gx, mz - gz) < gw / 2 + 0.1)) continue;
      const l = len / steps;
      boxes.push(B(l, 0.07, 0.05, 'wood', mx, 0.72, mz, [0, -ang, 0]), B(l, 0.07, 0.05, 'wood', mx, 0.38, mz, [0, -ang, 0]));
    }
  };
  run(x0, z0, x1, z0); run(x1, z0, x1, z1); run(x1, z1, x0, z1); run(x0, z1, x0, z0);
  return { size: [0, 0], walk: true, absolute: true, fence: { x0, z0, x1, z1, gates }, boxes };
}
function stepStone() { return { size: [0.01, 0.01], walk: true, boxes: [B(0.7, 0.05, 0.6, 'stoneLight', 0, 0.02, 0, [0, 0.2, 0]), B(0.5, 0.055, 0.4, 'stone', 0.05, 0.025, -0.02, [0, 0.2, 0])] }; }
function scarecrow() { return { size: [0.4, 0.4], boxes: [B(0.1, 1.7, 0.1, 'woodDark', 0, 0.85), B(1.2, 0.08, 0.08, 'woodDark', 0, 1.3), B(0.5, 0.5, 0.26, 'fabricRed', 0, 1.25), B(0.34, 0.34, 0.3, 'straw', 0, 1.7), B(0.6, 0.06, 0.6, 'strawDark', 0, 1.9), B(0.36, 0.14, 0.36, 'strawDark', 0, 1.98)] }; }
function distantHills() { // far away all round: hills and trees for the wide shots (no obstacle: outside the fence)
  const boxes = [];
  const ring = [[0, -48, 60, 9, 'hillFarther'], [-46, -20, 30, 7, 'hillFar'], [46, -18, 34, 8, 'hillFar'], [-50, 26, 30, 6, 'hillFarther'], [52, 30, 28, 6, 'hillFarther'], [0, 50, 70, 5, 'hillFarther']];
  for (const [x, z, w, h, c] of ring) { boxes.push(B(w, h, w * 0.35, c, x, h / 2 - 1, z), B(w * 0.6, h * 0.5, w * 0.25, c === 'hillFar' ? 'hill' : 'hillFar', x + w * 0.1, h + h * 0.2 - 1, z)); }
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2 + 0.3; const r = 24 + (i % 4) * 3;
    const x = Math.cos(a) * r; const z = Math.sin(a) * r;
    boxes.push(B(0.4, 1.4, 0.4, 'trunk', x, 0.7, z), B(2.0, 1.8, 2.0, i % 3 ? 'leafDark' : 'leaf', x, 2.2, z), B(1.2, 1.0, 1.2, 'leafLight', x, 3.4, z));
  }
  boxes.push(B(140, 0.05, 140, 'grassDark', 0, -0.03, 0));
  return { size: [0, 0], walk: true, absolute: true, boxes };
}

export const KINDS = {
  cookstove, counter, cuttingBoard, basin, spiceShelf, potRack, table, chair, stool, hangingLamp, workbench, toolRack, sewingTable, yarnShelf,
  rug, armchair, floorLamp, sideTable, bookshelf, windowSeat, pottedPlant, desk, deskLamp, bed, nightstand, tableLamp, foldedBlanket,
  rocker, teaTable, lantern, bench, vegBed, flowerBed, compost, shed, fruitTree, bigTree, swing, well, coop, pen, feedBin, laundryPost,
  laundryLine, pond, plankBridge, beehive, hillMound, telescope, mailbox, lampPost, gate, fenceLoop, stepStone, scarecrow, distantHills,
  // stage-season
  snowman, knitting, scarfHook, wheatPatch, flourSack, breadBoard, breadTable, honeyJars,
};
HOME_COLOURS.ink = 0x2b2b38;
Object.assign(HOME_COLOURS, { // stage-season
  snow: 0xf7f9fc, snowShade: 0xdfe8f0, wheatGreen: 0x9cc26a, wheatGold: 0xe6c25a, burlap: 0xc9b083, flour: 0xfbf6ea,
  dough: 0xf1dfb8, bread: 0xc98a45, breadTop: 0xa9662f, crumb: 0xf3dcae, comb2: 0xf0b84a, glassJar: 0xe9f0ee,
  blossomPink: 0xf5b9cb, blossomWhite: 0xfbf1f4, bark: 0x6c5847,
});
