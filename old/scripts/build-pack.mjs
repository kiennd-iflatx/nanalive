/**
 * Stamp sampled grids and swatches into the five trial models.
 * Box layout is in metres, facing −z. Run: node scripts/build-pack.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as THREE from 'three';
import { buildBox } from '../viewer/bevel-box.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sampled = JSON.parse(fs.readFileSync(path.join(ROOT, 'pack', 'sampled.json'), 'utf8'));

const r3 = (n) => Math.round(n * 1000) / 1000;
const r4 = (n) => Math.round(n * 10000) / 10000;

function sampledGrid(id) {
  const g = sampled.grids[id];
  if (!g) throw new Error('missing grid ' + id);
  return { id, w: g.w, h: g.h, palette: g.palette, rows: g.rows };
}

/** Local +y points along `dir`. Centre sits `along` metres from `from`. */
function aim(from, dir, along, len) {
  const v = new THREE.Vector3(...dir).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  const c = new THREE.Vector3(...from).addScaledVector(v, along);
  return {
    at: [r3(c.x), r3(c.y), r3(c.z)],
    rot: [r4(e.x), r4(e.y), r4(e.z)],
    len,
  };
}

function box(size, at, color, opt = {}) {
  const o = {
    size: size.map(r3),
    at: at.map(r3),
    color,
  };
  if (opt.rot) o.rot = opt.rot.map(r4);
  if (opt.bevel) o.bevel = opt.bevel;
  if (opt.faces) o.faces = opt.faces;
  return o;
}

const SKIN = '#f9d3ae';
const HAIR = '#744933';
const HAIR_L = '#936443';
const CAP = '#829c5e';
const CAP_L = '#a3b57a';
const SHIRT = '#f5eacc';
const SHORTS = '#e5d6b2';
const SHORTS_L = '#ebdbba';
const BOOT = '#946a49';
const BOOT_L = '#9c7252';
const BOOT_D = '#5b3a23';
const BELT = '#7c5d43';
const CORD = '#4c3222';
const SILVER = '#bcbfbe';

/** Side plane of the head. Nose is on the left; `flip` mirrors it for the +x face. Colours are the sampled face palette. */
function profileGrid(id, flip) {
  const rows = [
    'GGGGGGGGGGGGGGGG',
    'EEEEEAGGGGGGGGLL',
    'AAEEEAAAGGGGGGLL',
    'AAAAAAAHGGGGGGLL',
    'AAHHHAAHGGGGGGLL',
    'ARCCCAAHGGGGGGLL',
    'ACCCCCAHGGGGGGLL',
    'ACCCDAAHGGGGGGLL',
    'AAAAAAAHGGGGGGLL',
    'AAAAHHAAHGGGGGLL',
    'AAAAAAAAHGGGGGLL',
    'AAAAAAAAHGGGGGLL',
    'AAAAAAAAAHGGGGLL',
    'AAAAAAAAAHGGGGLL',
    'AAAAAAAAAAHGGGLL',
    'AAAAAAAAAAHGGGLL',
    'AAAAAAAAAAAAGGLL',
    'AAAAAAAAAAAAGGLL',
    'AAAAAAAAAAAAGGLL',
    'AAAAAAAAAAAAGGLL',
  ].map((row) => (flip ? [...row].reverse().join('') : row));
  return {
    id, w: 16, h: 20,
    palette: {
      A: '#f9d2ae', E: '#926241', G: '#744634', L: '#80553b',
      C: '#442a1c', D: '#3d2315', R: '#dad5d4', H: '#f5b498',
    },
    rows,
  };
}

function nana() {
  const parts = { head: [], hairBuns: [], cap: [], torso: [], vest: [], armL: [], armR: [], legL: [], legR: [], bootL: [], bootR: [], whistle: [] };
  const leg = (sign, partLeg, partBoot) => {
    parts[partLeg].push(
      box([0.15, 0.13, 0.17], [sign * 0.09, 0.305, 0], SHORTS),
      box([0.16, 0.04, 0.18], [sign * 0.09, 0.25, -0.005], SHORTS_L),
      box([0.11, 0.07, 0.12], [sign * 0.09, 0.20, 0.01], SKIN),
    );
    parts[partBoot].push(
      box([0.15, 0.145, 0.22], [sign * 0.095, 0.085, -0.02], BOOT, { bevel: 0.01 }),
      box([0.155, 0.04, 0.16], [sign * 0.095, 0.15, 0.0], BOOT_L),
      box([0.15, 0.03, 0.23], [sign * 0.095, 0.015, -0.02], BOOT_D),
    );
  };
  leg(-1, 'legL', 'bootL');
  leg(1, 'legR', 'bootR');

  parts.torso.push(
    box([0.38, 0.14, 0.22], [0, 0.40, 0.01], SHORTS, { bevel: 0.01 }),
    box([0.36, 0.032, 0.23], [0, 0.475, 0.01], BELT),
    box([0.32, 0.24, 0.18], [0, 0.62, 0.02], SHIRT),
    box([0.13, 0.10, 0.12], [0, 0.80, -0.02], SKIN),
  );
  parts.vest.push(
    box([0.42, 0.32, 0.24], [0, 0.62, 0.01], CAP, { bevel: 0.012 }),
    box([0.15, 0.24, 0.025], [0, 0.61, -0.125], SHIRT),
  );

  const arm = (sign, name) => {
    const shoulder = [sign * 0.18, 0.74, 0.0];
    const dir = [sign * 0.48, -0.78, -0.02];
    const sleeve = aim(shoulder, dir, 0.12, 0.22);
    const cuff = aim(shoulder, dir, 0.20, 0.08);
    const fore = aim(shoulder, dir, 0.28, 0.22);
    const hand = aim(shoulder, dir, 0.40, 0.16);
    parts[name].push(
      box([0.14, 0.12, 0.13], [sign * 0.20, 0.73, 0], SHIRT),
      box([0.13, sleeve.len, 0.13], sleeve.at, SHIRT, { rot: sleeve.rot }),
      box([0.15, cuff.len, 0.15], cuff.at, SHIRT, { rot: cuff.rot }),
      box([0.11, fore.len, 0.11], fore.at, SKIN, { rot: fore.rot }),
      box([0.12, hand.len, 0.13], hand.at, SKIN, { rot: hand.rot }),
    );
  };
  arm(-1, 'armL');
  arm(1, 'armR');

  parts.head.push(
    box([0.40, 0.36, 0.36], [0, 0.99, 0], SKIN, {
      bevel: 0.014,
      faces: { front: 'face', left: 'profile-l', right: 'profile-r' },
    }),
    box([0.04, 0.06, 0.03], [-0.21, 0.92, -0.04], SKIN),
    box([0.04, 0.06, 0.03], [0.21, 0.92, -0.04], SKIN),
  );
  parts.hairBuns.push(
    box([0.38, 0.28, 0.10], [0, 1.02, 0.16], HAIR),
    box([0.055, 0.22, 0.12], [-0.21, 1.00, 0.10], HAIR),
    box([0.055, 0.22, 0.12], [0.21, 1.00, 0.10], HAIR),
    box([0.13, 0.12, 0.13], [-0.26, 1.13, 0.05], HAIR, { bevel: 0.012 }),
    box([0.13, 0.12, 0.13], [0.26, 1.13, 0.05], HAIR, { bevel: 0.012 }),
  );
  parts.cap.push(
    box([0.46, 0.11, 0.40], [0, 1.20, -0.01], CAP, { bevel: 0.012 }),
    box([0.08, 0.035, 0.08], [0, 1.275, -0.01], CAP_L),
    box([0.52, 0.03, 0.30], [0, 1.145, -0.13], CAP),
    box([0.11, 0.10, 0.012], [0, 1.22, -0.215], '#ead5ac', { faces: { front: 'badge' } }),
  );
  parts.whistle.push(
    box([0.012, 0.16, 0.012], [0, 0.70, -0.15], CORD),
    box([0.05, 0.06, 0.02], [0, 0.60, -0.16], SILVER, { faces: { front: 'whistle' } }),
  );

  return {
    name: 'nana', unit: 'm', forward: '-z', right: '+x', up: '+y', ground: 0,
    grids: ['face', 'face-happy', 'face-annoyed', 'face-sad', 'face-love', 'face-scared', 'face-sleepy', 'badge', 'whistle'].map(sampledGrid)
      .concat([profileGrid('profile-l', false), profileGrid('profile-r', true)]),
    parts,
  };
}

const CREAM = '#fbebcc';
const CREAM_D = '#ead2ab';
const COMB = '#e95546';
const BEAK = '#fee16c';
const LEG_Y = '#f9c554';

function hen() {
  const wings = [];
  for (const s of [-1, 1]) {
    wings.push(box([0.07, 0.22, 0.28], [s * 0.27, 0.34, 0.04], CREAM_D, { bevel: 0.008 }));
    wings.push(box([0.05, 0.14, 0.18], [s * 0.31, 0.32, 0.10], '#fceed3'));
    wings.push(box([0.04, 0.08, 0.14], [s * 0.28, 0.42, 0.16], CREAM));
  }
  const legs = [];
  for (const s of [-1, 1]) {
    legs.push(box([0.05, 0.20, 0.05], [s * 0.09, 0.10, 0.02], LEG_Y));
    legs.push(box([0.035, 0.025, 0.13], [s * 0.09, 0.015, -0.05], LEG_Y));
    legs.push(box([0.14, 0.025, 0.05], [s * 0.09, 0.014, 0.02], LEG_Y));
  }
  return {
    name: 'hen', unit: 'm', forward: '-z', right: '+x', up: '+y', ground: 0,
    grids: [sampledGrid('hen-face')],
    parts: {
      body: [
        box([0.48, 0.40, 0.42], [0, 0.36, 0.02], CREAM, { bevel: 0.02 }),
      ],
      wings,
      head: [
        box([0.32, 0.26, 0.28], [0, 0.64, -0.04], CREAM, { bevel: 0.014, faces: { front: 'hen-face' } }),
        box([0.07, 0.12, 0.08], [0, 0.82, -0.04], COMB),
        box([0.05, 0.07, 0.06], [0.05, 0.78, -0.01], COMB),
        box([0.10, 0.06, 0.12], [0, 0.62, -0.22], BEAK),
        box([0.055, 0.10, 0.04], [0, 0.54, -0.16], COMB),
        box([0.018, 0.05, 0.045], [-0.165, 0.66, -0.10], '#3d2315'),
        box([0.018, 0.05, 0.045], [0.165, 0.66, -0.10], '#3d2315'),
      ],
      legs,
      tail: [
        box([0.18, 0.20, 0.16], [0, 0.50, 0.26], CREAM_D, { rot: [-0.7, 0, 0] }),
        box([0.12, 0.16, 0.14], [0.10, 0.56, 0.30], CREAM, { rot: [-0.9, 0.35, 0.15] }),
        box([0.12, 0.16, 0.14], [-0.10, 0.56, 0.30], CREAM, { rot: [-0.9, -0.35, -0.15] }),
        box([0.08, 0.14, 0.12], [0, 0.62, 0.32], '#fceed3', { rot: [-1.05, 0, 0] }),
      ],
    },
  };
}

const COAT = '#e5aa61';
const COAT_D = '#c5844c';
const CREAM_F = '#fae5bc';
const NOSE = '#5b4435';

function shiba() {
  const legs = [];
  const paws = [[-0.09, -0.14], [0.09, -0.14], [-0.09, 0.16], [0.09, 0.16]];
  for (const [x, z] of paws) {
    legs.push(box([0.09, 0.18, 0.09], [x, 0.09, z], COAT));
    legs.push(box([0.10, 0.045, 0.11], [x, 0.025, z - 0.01], CREAM_F));
  }
  const ear = (s) => ([
    box([0.10, 0.10, 0.04], [s * 0.10, 0.62, -0.22], COAT, { rot: [-0.15, 0, s * -0.5] }),
    box([0.055, 0.06, 0.012], [s * 0.10, 0.63, -0.235], CREAM_F, { rot: [-0.15, 0, s * -0.5] }),
  ]);
  return {
    name: 'shiba', unit: 'm', forward: '-z', right: '+x', up: '+y', ground: 0,
    grids: [sampledGrid('shiba-face')],
    parts: {
      body: [
        box([0.30, 0.26, 0.46], [0, 0.28, 0.02], COAT, { bevel: 0.016 }),
        box([0.22, 0.14, 0.16], [0, 0.26, -0.16], CREAM_F),
        box([0.22, 0.08, 0.28], [0, 0.16, 0.02], CREAM_F),
      ],
      head: [
        box([0.28, 0.24, 0.26], [0, 0.48, -0.24], COAT, { bevel: 0.014, faces: { front: 'shiba-face' } }),
        box([0.14, 0.10, 0.12], [0, 0.40, -0.38], CREAM_F),
        box([0.06, 0.045, 0.04], [0, 0.41, -0.45], NOSE),
        box([0.02, 0.045, 0.04], [-0.145, 0.50, -0.30], '#3a2a22'),
        box([0.02, 0.045, 0.04], [0.145, 0.50, -0.30], '#3a2a22'),
        ...ear(-1), ...ear(1),
      ],
      legs,
      tail: [
        // Curl in the YZ plane. Each segment's long axis follows the spiral and overlaps the next.
        ...[
          [[0, 0.38, 0.28], [0, 0.75, 0.55], 0.18, 0.11, COAT],
          [[0, 0.50, 0.34], [0, 0.55, -0.15], 0.16, 0.10, COAT_D],
          [[0, 0.58, 0.24], [0, -0.15, -0.85], 0.16, 0.09, COAT],
          [[0, 0.50, 0.16], [0, -0.75, -0.35], 0.14, 0.08, CREAM_F],
        ].map(([at, dir, len, thick, color]) => {
          const a = aim(at, dir, 0, len);
          return box([thick, a.len, thick], a.at, color, { rot: a.rot });
        }),
      ],
    },
  };
}

const WOOD = '#b37a4c';
const WOOD_L = '#f6dca6';
const WOOD_D = '#623a1c';
const CLOTH = '#feefd3';
const BLANKET = '#f6dca5';

function plankGrid() {
  return {
    id: 'plank', w: 16, h: 8,
    palette: { L: '#f6dca6', H: '#efd19d', M: '#daa46c', D: WOOD, K: WOOD_D },
    rows: [
      'HHHHLLLLLLLLLLLH',
      'LLLLLLLLLLLLLLLL',
      'KKKKKKKKKKKKKKKK',
      'MLLLLLHLLLLLLLLL',
      'LLLLLLLLLLLLLLLL',
      'KKKKKKKKKKKKKKKK',
      'HLLLLLLLLLLLHLLL',
      'LLLLLLLLLLLLLLLL',
    ],
  };
}
function blanketGrid() {
  return {
    id: 'blanket', w: 16, h: 10,
    palette: { C: CLOTH, F: BLANKET, D: '#d1b489' },
    rows: [
      'CCCCCCCCCCCCCCCC',
      'CCFFCCCCCCFFCCCC',
      'CCCCCCCCCCCCCCCC',
      'CCDDDCCCCCCDDDCC',
      'CCCCCCCCCCCCCCCC',
      'CCCCCCCCCCFFCCCC',
      'CCFFCCCCCCCCCCCC',
      'CCCCCCDDDDCCCCCC',
      'FFCCCCCCCCCCFFCC',
      'CCCCCCCCCCCCCCCC',
    ],
  };
}

function bed() {
  const parts = [];
  for (const x of [-0.44, 0.44]) for (const z of [-0.86, 0.86]) {
    parts.push(box([0.08, 0.32, 0.08], [x, 0.16, z], WOOD));
  }
  parts.push(
    box([0.07, 0.12, 1.64], [-0.44, 0.34, 0], WOOD, { faces: { left: 'plank' } }),
    box([0.07, 0.12, 1.64], [0.44, 0.34, 0], WOOD, { faces: { right: 'plank' } }),
    box([0.96, 0.50, 0.07], [0, 0.40, 0.88], WOOD_L, { bevel: 0.01, faces: { front: 'plank', back: 'plank' } }),
    box([0.96, 0.28, 0.07], [0, 0.32, -0.88], WOOD_L, { bevel: 0.008, faces: { front: 'plank', back: 'plank' } }),
    box([0.82, 0.10, 1.60], [0, 0.40, 0], CLOTH),
    box([0.80, 0.08, 1.05], [0, 0.48, -0.18], BLANKET, { bevel: 0.01, faces: { top: 'blanket' } }),
    box([0.48, 0.12, 0.34], [0.02, 0.52, 0.55], CLOTH, { bevel: 0.016 }),
  );
  return {
    name: 'bed', unit: 'm', forward: '-z', right: '+x', up: '+y', ground: 0,
    grids: [plankGrid(), blanketGrid()],
    parts: { bed: parts },
  };
}

function brickGrid() {
  return {
    id: 'brick', w: 16, h: 12,
    palette: { A: '#b9694b', B: '#8c4d3b', D: '#7c4333', M: '#b3a99e', H: '#d2a486' },
    rows: [
      'AAAHAAAAMAAAHAAA',
      'AAAHAAAAMAAAHAAA',
      'MMMMMMMMMMMMMMMM',
      'BBBBBMHBBBBBMHBB',
      'BBBBBMHBBBBBMHBB',
      'MMMMMMMMMMMMMMMM',
      'HAAAAMAAAHAAAAMA',
      'HAAAAMAAAHAAAAMA',
      'MMMMMMMMMMMMMMMM',
      'BBMHBBBBBBMHBBBB',
      'DBMHBBBBBBMHBBBB',
      'MMMMMMMMMMMMMMMM',
    ],
  };
}

const IRON = '#7a6b63';
const IRON_D = '#43342c';
const FIRE = '#fbc472';
const FIRE_D = '#e29353';
const LOG = '#6d4b33';

function stove() {
  const bars = [];
  for (let i = 0; i < 5; i++) bars.push(box([0.22, 0.012, 0.02], [-0.16, 0.575, -0.12 + i * 0.05], IRON_D));
  const logs = [
    box([0.30, 0.07, 0.07], [-0.02, 0.11, -0.38], LOG),
    box([0.28, 0.07, 0.07], [0.05, 0.12, -0.36], '#854c3a', { rot: [0, 0.2, 0.08] }),
    box([0.26, 0.06, 0.06], [-0.02, 0.17, -0.39], WOOD_L, { rot: [0.08, -0.15, 0.1] }),
    box([0.22, 0.06, 0.06], [0.02, 0.18, -0.36], LOG, { rot: [0, 0.35, -0.12] }),
  ];
  return {
    name: 'stove', unit: 'm', forward: '-z', right: '+x', up: '+y', ground: 0,
    grids: [brickGrid()],
    parts: {
      stove: [
        box([0.74, 0.50, 0.56], [0, 0.25, 0], '#b9694b', { bevel: 0.012, faces: { front: 'brick', left: 'brick', right: 'brick' } }),
        box([0.82, 0.06, 0.64], [0, 0.53, 0], IRON, { bevel: 0.006 }),
        box([0.38, 0.30, 0.06], [0, 0.18, -0.32], '#3c2317'),
        ...logs,
        ...bars,
        box([0.20, 0.025, 0.20], [0.16, 0.568, -0.06], IRON_D),
        box([0.14, 0.035, 0.14], [0.16, 0.59, -0.06], FIRE_D),
        box([0.08, 0.05, 0.08], [0.16, 0.63, -0.06], FIRE),
      ],
    },
  };
}

function count(model) {
  let tris = 0, boxes = 0;
  for (const list of Object.values(model.parts)) for (const spec of list) {
    boxes++;
    const [w, h, d] = spec.size;
    tris += buildBox(w, h, d, spec.bevel || 0).position.length / 9;
  }
  return { tris, boxes };
}

const models = [nana(), hen(), shiba(), bed(), stove()];
const limits = { nana: 1500, hen: 600, shiba: 600, bed: 800, stove: 800 };
for (const m of models) {
  const c = count(m);
  console.log(m.name, c.tris, 'tris', c.boxes, 'boxes', c.tris <= limits[m.name] ? 'ok' : 'OVER');
  if (c.tris > limits[m.name]) process.exitCode = 1;
  fs.writeFileSync(path.join(ROOT, 'pack', m.name + '.json'), JSON.stringify(m, null, 2) + '\n');
}
if (process.exitCode) console.error('triangle budget exceeded');
