// Builds the home from data/home.json: the house (floor, walls with their doors and windows, roof, porch, chimney), every
// item (kinds.js), the lights, the things that change (crops, eggs, laundry, steam, lamps), the floors her feet follow.
// Walls and the roof are separate meshes so the camera can cut them away (cutaway.js).
import * as THREE from 'three';
import { bake, toonMaterial } from '../nana/model.js';
import { KINDS, HOME_COLOURS } from './kinds.js';

const box = (w, h, d, c, x, y, z, rot) => (rot ? [w, h, d, c, x, y, z, rot] : [w, h, d, c, x, y, z]);

// ---------- the house ----------
// A wall: a run along x (front/back) or z (left/right) with openings; -> boxes in the wall's own frame (u along it,
// y up, v across: + = outside) plus the openings for cutaway's window test.
// map-zoo (owner 20/12: the house must match the Zoo yard): the walls are built as the Zoo game's cabin is
// (game-copy homestead/cabin.js): a dark core, rows of planks of their own length and tone outside (a stone row at the
// foot) and lighter planks inside, a dark gap between them; never flush with the core or a frame (no flicker)
const ZOO = { wood: [0xb7803f, 0xa87038, 0xc28a4a, 0x9e6a36], plankIn: [0xf0dfba, 0xe8d6ad, 0xf4e5c4, 0xe3d0a5], stone: [0xa39d90, 0x948e82, 0xb0aa9c, 0x8a857a], core: 0x5b3a21 };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** A tone of a list, a little varied (paint.js vary): every plank its own. */
export function zooTone(list, k = 0.05) {
  const c = list[Math.floor(rnd() * list.length)]; const f = 1 + (rnd() * 2 - 1) * k;
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (ch((c >> 16) & 255) << 16) | (ch((c >> 8) & 255) << 8) | ch(c & 255);
}
const ZOO_ROOF = [0x7e4a29, 0x88532f, 0x74432a, 0x8e5b35];
const shade = (c, k) => (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);
const ZOO_FLOOR = [0x9b6b3e, 0x936434, 0xa4733f, 0x8a5c31]; // (owner 20/12: inside was one orange: walls pale cream, floor darker, the furniture its own tones)
// the furniture's own wood by item, so a room is not one colour: a pale painted kitchen, a walnut workshop, honey dining set,
// cherry bedroom; a key not named keeps the home's colour
const K = (a, b, c, d, e) => ({ wood: a, woodDark: b, woodLight: c, plank: d, plankDark: e });
const PAINT = K(0xece4d2, 0xb4a78c, 0xf5efe0, 0xe2d8c0, 0xc4b79c); const WALNUT = K(0x77492b, 0x54331d, 0x8f5d38, 0x82522f, 0x64401f);
const HONEY = K(0xd39a55, 0x9a6a3a, 0xe6b878, 0xc98d4b, 0xa87238); const CHERRY = K(0xa65a3c, 0x7a3e28, 0xc2754f, 0x9a5236, 0x7a3e28);
const OAK = K(0xc9a46e, 0x8b6a40, 0xdcbc8a, 0xbf9a62, 0x9a7a4a);
export const ITEM_PALETTE = { counter: PAINT, cuttingBoard: PAINT, spiceShelf: PAINT, potRack: WALNUT, breadTable: HONEY, breadBoard: HONEY, diningTable: HONEY, diningChairN: HONEY, diningChairS: HONEY,
  workbench: WALNUT, toolRack: WALNUT, sewingTable: OAK, sewingStool: OAK, yarnShelf: OAK, sideTable: OAK, bookshelf: WALNUT, windowSeat: PAINT,
  desk: CHERRY, deskChair: CHERRY, bed: CHERRY, nightstand: CHERRY, flourSack: PAINT, honeyJars: PAINT };
const ROW = 0.3;
function wallBoxes(len, H, T, openings, colours) {
  const out = [];
  const ops = [...openings].sort((a, b) => a.at - b.at);
  let u = -len / 2;
  const piece = (u0, u1, y0, y1) => {
    if (!(u1 - u0 > 0.01 && y1 - y0 > 0.01)) return;
    out.push(box(u1 - u0, y1 - y0 - 0.008, T - 0.04, ZOO.core, (u0 + u1) / 2, (y0 + y1) / 2, 0)); // (4 mm short of a sill or a lintel: never flush with it)
    for (let r = Math.floor(y0 / ROW + 1e-6); r * ROW < y1 - 0.02; r += 1) {
      const a = Math.max(y0, r * ROW); const b = Math.min(y1, (r + 1) * ROW);
      if (b - a < 0.05) continue;
      for (const side of [1, -1]) {
        let x = u0;
        while (x < u1 - 0.02) {
          let w = Math.min(u1 - x, 1.0 + rnd() * 1.5); if (u1 - (x + w) < 0.35) w = u1 - x;
          const tone = side > 0 ? zooTone(r === 0 ? ZOO.stone : ZOO.wood, r === 0 ? 0.07 : 0.05) : zooTone(ZOO.plankIn, 0.045);
          out.push(box(w - 0.03, b - a - 0.025, 0.05, tone, x + w / 2, (a + b) / 2, side * (T / 2 - 0.013)));
          x += w;
        }
      }
    }
  };
  for (const o of ops) {
    const a = o.at - o.w / 2; const b = o.at + o.w / 2;
    piece(u, a, 0, H);
    const y0 = o.sill ?? 0; const y1 = y0 + o.h;
    piece(a, b, 0, y0); piece(a, b, y1, H);
    // frame (trim) and sill
    out.push(box(o.w + 0.12, 0.08, T + 0.06, colours.trim, o.at, y1 + 0.04, 0));
    if (y0 > 0) out.push(box(o.w + 0.16, 0.06, T + 0.14, colours.trim, o.at, y0 - 0.03, 0.03));
    out.push(box(0.06, o.h, T + 0.06, colours.trim, a + 0.03, y0 + o.h / 2, 0), box(0.06, o.h, T + 0.06, colours.trim, b - 0.03, y0 + o.h / 2, 0));
    if (y0 > 0) out.push(box(o.w - 0.06, 0.04, T * 0.5, colours.trim, o.at, y0 + o.h / 2, 0), box(0.04, o.h - 0.04, T * 0.5, colours.trim, o.at, y0 + o.h / 2, 0)); // the cross bars
    u = b;
  }
  piece(u, len / 2, 0, H);
  // a skirting board outside and the corner trim
  out.push(box(len, 0.16, 0.04, colours.wallDark, 0, 0.08, T / 2 + 0.02));
  return out;
}

function houseParts(h) {
  const T = h.wallT; const H = h.wallH;
  const W = h.x1 - h.x0; const D = h.z1 - h.z0;
  const cx = (h.x0 + h.x1) / 2; const cz = (h.z0 + h.z1) / 2;
  const colours = { wall: 'wall', wallDark: 'wallDark', trim: 'wallTrim' };
  const open = (wall) => [...(h.door.wall === wall ? [{ at: h.door.at, w: h.door.w, h: h.door.h, sill: 0, door: true }] : []), ...h.windows.filter((w) => w.wall === wall)];
  // each wall: where it stands, its outward normal, its axis; u runs along +x (front/back) or +z (left/right)
  const walls = {
    front: { pos: [cx, 0, h.z1], rotY: 0, len: W + T, normal: [0, 0, 1], axis: 'x', centre: cx },
    back: { pos: [cx, 0, h.z0], rotY: Math.PI, len: W + T, normal: [0, 0, -1], axis: 'x', centre: cx },
    left: { pos: [h.x0, 0, cz], rotY: -Math.PI / 2, len: D + T, normal: [-1, 0, 0], axis: 'z', centre: cz },
    right: { pos: [h.x1, 0, cz], rotY: Math.PI / 2, len: D + T, normal: [1, 0, 0], axis: 'z', centre: cz },
  };
  const out = {};
  for (const [name, w] of Object.entries(walls)) {
    // openings in the wall's own u (its local +x): front: u = x - cx; back (turned π): u = -(x - cx); left (-π/2): u = z - cz;
    // right (+π/2): u = -(z - cz)
    const sign = name === 'back' || name === 'right' ? -1 : 1;
    const ops = open(name).map((o) => ({ ...o, at: sign * (o.at - w.centre) }));
    // (the side walls stop at the inner faces of the front and back walls: their ends were inside them, two planks' tops in one plane at the corner)
    const boxes = wallBoxes(name === 'left' || name === 'right' ? w.len - 2 * T - 0.024 : w.len, H, T, ops, colours);
    if (name === 'left' || name === 'right') { // the gable above it, in steps
      const n = 8;
      for (let i = 0; i < n; i += 1) {
        const y0 = H + ((h.ridge - H) * i) / n; const y1 = H + ((h.ridge - H) * (i + 1)) / n;
        boxes.push(box((w.len - 2 * T - 0.024) * (1 - (i + 0.5) / n), y1 - y0, T, zooTone(ZOO.wood, 0.05), 0, (y0 + y1) / 2, 0));
      }
    }
    out[name] = { ...w, boxes, openings: open(name).map((o) => ({ ...o })), glass: ops.filter((o) => !o.door).map((o) => box(o.w - 0.08, o.h - 0.06, 0.02, 'glass', o.at, (o.sill ?? 0) + o.h / 2, 0)) };
  }
  // the door itself (open a little), in the front wall
  out.front.door = box(h.door.w - 0.1, h.door.h - 0.05, 0.06, 'woodDark', 0, 0, 0);
  // roof: two slopes along x with eaves, the ridge along x
  const over = 0.5; const half = D / 2 + over; const rise = h.ridge - H;
  const slope = Math.atan2(rise, D / 2); const len = Math.hypot(D / 2 + over, rise * (D / 2 + over) / (D / 2));
  const roof = []; const shEnds = []; // (the shingles' x ends: the ridge pieces keep 1 cm off them, no two ends in one plane)
  // map-zoo (owner 20/12: the roof as the Zoo cabin's): a dark deck and rows of brown shingles, each its own length and tone
  // (cabin.js: PAL.roof, rows 0.62 m, every other row a shade darker), a ridge cap of its own pieces
  for (const s of [1, -1]) {
    const zc = cz + s * (D / 2 + over) / 2; const yc = H + rise - rise * ((D / 2 + over) / 2) / (D / 2);
    const boxes = [box(W + 2 * over, 0.14, len, 0x50301a, 0, 0, 0)];
    const rows = Math.ceil(len / 0.62);
    for (let i = 0; i < rows; i += 1) {
      const zr = -len / 2 + 0.31 + i * 0.62; let x = -(W + 2 * over) / 2; const xEnd = (W + 2 * over) / 2;
      while (x < xEnd - 0.01) {
        const w = Math.min(xEnd - x, 0.62 + rnd() * 0.5); const base = ZOO_ROOF[Math.floor(rnd() * ZOO_ROOF.length)];
        const tone = zooTone([i % 2 ? shade(base, 0.93) : base], 0.06);
        boxes.push(box(w - 0.04, 0.07, 0.6, tone, x + w / 2, 0.095 + (i % 2) * 0.012, zr)); shEnds.push(x + 0.02, x + w - 0.02);
        x += w;
      }
    }
    roof.push({ pos: [cx, yc, zc], rot: [s * slope, 0, 0], boxes });
  }
  const clear = (e) => { let v = e; while (shEnds.some((q) => Math.abs(q - v) < 0.012) || Math.abs(v - (cx + W / 2 + over)) < 0.004) v += 0.015; return v; };
  for (let x = cx - W / 2 - over; x < cx + W / 2 + over - 0.01; x += 0.9) {
    const a = clear(x + 0.025); const b = clear(x + Math.min(0.85, cx + W / 2 + over - x) - 0.025 + 0.05);
    roof.push(box(b - a, 0.1, 0.5, zooTone([ZOO_ROOF[1]], 0.06), (a + b) / 2, h.ridge + 0.17, cz));
  }
  roof.push(box(W + 2 * over + 0.1, 0.2, 0.34, 0x50301a, cx, h.ridge + 0.04, cz));
  void half;
  // chimney (the stove pipe comes out here)
  const chim = [];
  if (h.chimney) { // a stack of brick rows (cabin.js: PAL.brick, a cap of stone)
    const BR = [0xb8644a, 0xa85a42, 0xc07050, 0x9c523c];
    for (let y = h.ridge - 1.0; y < h.ridge + 0.7; y += 0.2) chim.push(box(0.62, 0.19, 0.62, zooTone(BR, 0.06), h.chimney[0], y, h.chimney[1]));
    chim.push(box(0.8, 0.12, 0.8, 0xd4d0c4, h.chimney[0], h.ridge + 0.82, h.chimney[1]), box(0.66, 0.1, 0.66, 0xb6b2a6, h.chimney[0], h.ridge + 0.93, h.chimney[1]), box(0.4, 0.05, 0.4, 0x2d2926, h.chimney[0], h.ridge + 0.99, h.chimney[1]));
  }
  // floor and porch
  // the floor as the Zoo cabin's (cabin.js: boards of their own length and tone, a gap between, a darker core under), a shade
  // darker than the walls so the room has a floor and walls, not one flat tone
  const floor = [box(W - 0.1, 0.03, D - 0.1, 0x5b3a21, cx, -0.002, cz)];
  for (let z = h.z0 + 0.08; z < h.z1 - 0.1; z += 0.4) {
    let x = h.x0 + 0.08;
    while (x < h.x1 - 0.1) {
      const w = Math.min(h.x1 - 0.08 - x, 1.2 + rnd() * 1.6);
      floor.push(box(w - 0.03, 0.04, 0.37, zooTone(ZOO_FLOOR, 0.035), x + w / 2, 0.005, z + 0.2));
      x += w;
    }
  }
  const p = h.porch;
  const porch = p ? [box(p.x1 - p.x0, 0.06, p.z1 - p.z0, 'plank', (p.x0 + p.x1) / 2, 0.01, (p.z0 + p.z1) / 2),
    ...Array.from({ length: Math.floor((p.x1 - p.x0) / 0.3) }, (_, i) => box(0.02, 0.066, p.z1 - p.z0 - 0.04, 'plankDark', p.x0 + 0.3 * (i + 1) + 0.008, 0.013, (p.z0 + p.z1) / 2)),
    box(1.4, 0.06, 0.4, 'plank', 0, 0.01, p.z1 + 0.25),
    ...[p.x0 + 0.1, -1.3, 1.3, p.x1 - 0.1].map((x) => box(0.14, H - 0.1, 0.14, 'woodDark', x, (H - 0.1) / 2, p.z1 - 0.1)),
    box(p.x1 - p.x0 + 0.2, 0.1, 0.12, 'woodDark', (p.x0 + p.x1) / 2, H - 0.12, p.z1 - 0.1),
    ...[[p.x0 + 0.1, -1.6], [1.6, p.x1 - 0.1]].map(([a, b]) => box(b - a, 0.06, 0.06, 'woodLight', (a + b) / 2, 0.55, p.z1 - 0.1))] : [];
  const porchRoof = p ? [{ pos: [(p.x0 + p.x1) / 2, H - 0.02, (p.z0 + p.z1) / 2 + 0.1], rot: [0.16, 0, 0], boxes: [box(p.x1 - p.x0 + 0.5, 0.1, p.z1 - p.z0 + 0.5, 0x7e4a29, 0, 0, 0)] }] : [];
  return { walls: out, roof, chimney: chim, floor, porch, porchRoof };
}

// ---------- items ----------
const itemMatrix = (it, y = 0) => new THREE.Matrix4().compose(new THREE.Vector3(it.at[0], y, it.at[1]), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.rot || 0), new THREE.Vector3(1, 1, 1));

export function buildHome(data, { material = null } = {}) {
  seed = 7; // (the walls', roof's and floor's boards cut the same on every build: the z-fight test sees what the live shows)
  const mat = material || toonMaterial();
  const glassMat = new THREE.MeshToonMaterial({ color: HOME_COLOURS.glass, transparent: true, opacity: 0.28, depthWrite: false, emissive: 0x000000 }); // (depthWrite off, owner 21/12: the pane hid the rain and snow outside: they are drawn after it)
  const root = new THREE.Group(); root.name = 'home';
  // (map-zoo: every block its own tone, a little off its colour, as the Zoo game's blocks are; the glass and lights keep theirs)
  const jit = (list, pal = HOME_COLOURS) => list.map((e) => (Array.isArray(e) ? (typeof e[3] === 'string' && !/^(glass|glow|white|ink)$/.test(e[3]) && pal[e[3]] != null ? [e[0], e[1], e[2], zooTone([pal[e[3]]], 0.04), ...e.slice(4)] : e) : { ...e, boxes: jit(e.boxes, pal) }));
  const mesh = (boxes, name, m = mat, own = null) => { const pal = own ? { ...HOME_COLOURS, ...own } : HOME_COLOURS; const g = bake(m === mat && data.zooLook ? jit(boxes, pal) : boxes, pal, [0, 0, 0], 1); const ms = new THREE.Mesh(g, m); ms.name = name; ms.castShadow = true; ms.receiveShadow = true; return ms; };
  const h = data.house;
  const hp = houseParts(h);
  const walls = [];
  for (const [name, w] of Object.entries(hp.walls)) {
    const g = new THREE.Group(); g.name = `wall:${name}`;
    g.position.set(...w.pos); g.rotation.y = w.rotY;
    g.add(mesh(w.boxes, `wall:${name}:mesh`));
    if (w.glass.length) { const gl = mesh(w.glass, `wall:${name}:glass`, glassMat); gl.castShadow = false; g.add(gl); }
    root.add(g);
    walls.push({ name, group: g, normal: new THREE.Vector3(...w.normal), axis: w.axis, pos: new THREE.Vector3(...w.pos), len: w.len, openings: w.openings, height: h.wallH });
  }
  // the curtains (stage-night): two panels inside each window on a rod, drawn (closed) or open (bunched at the sides);
  // the stage moves them (setState('curtains', 0 open .. 1 drawn)). A window with curtain: 'open' keeps them open (the
  // bedroom's: the moon comes in), 'none': no curtains. Each panel is pleated (light and dark strips), its outer edge
  // fixed: it is scaled across.
  const curtains = [];
  // (polish-1: 10 folds, the deep ones darker, a heading tape on top and a hem at the bottom; the folds deepen as the
  // panel bunches up: night.js scales them in depth)
  const pleat = (H) => {
    const n = 10; const out = [];
    for (let i = 0; i < n; i += 1) { const deep = i % 2; out.push(box(1 / n + 0.004, H - 0.06, 0.016, deep ? 'curtainDark' : 'curtain', (i + 0.5) / n, 0.01, deep ? 0.014 : -0.014)); }
    out.push(box(1.06, 0.05, 0.03, 'curtainDark', 0.5, H / 2 - 0.025, 0), box(1.06, 0.04, 0.03, 'curtainDark', 0.5, -H / 2 + 0.02, 0)); // (a hair wider than the folds: the ends never in one plane at any scale)
    return out;
  };
  for (const [name, w] of Object.entries(hp.walls)) {
    const sign = name === 'back' || name === 'right' ? -1 : 1;
    for (const o of w.openings) {
      if (o.door || o.curtain === 'none') continue;
      const u = sign * (o.at - w.centre); const y0 = o.sill ?? 0; const y1 = y0 + o.h; const Hc = o.h + 0.14 - (o.seat ? 0.09 : -0.16); /* (a window over the window seat: the curtain ends above the cushions) */ const yc = y1 + 0.14 - Hc / 2;
      const g = new THREE.Group(); g.name = `curtains:${name}:${o.at}`; g.position.set(u, 0, -(h.wallT / 2 + 0.13)); // (7 cm further in than the sill's inner edge: the folds hang in front of the sill, never through it)
      const rod = mesh([box(o.w + 0.44, 0.035, 0.035, 'woodDark', 0, y1 + 0.17, 0), box(0.06, 0.06, 0.06, 'woodDark', -(o.w / 2 + 0.22), y1 + 0.17, 0), box(0.06, 0.06, 0.06, 'woodDark', o.w / 2 + 0.22, y1 + 0.17, 0)], `curtains:${name}:rod`);
      g.add(rod);
      const panels = [-1, 1].map((sd) => { const m = mesh(pleat(Hc), `curtains:${name}:panel`); m.position.set(sd * (o.w / 2 + 0.18), yc, 0); if (sd > 0) m.rotation.y = Math.PI; m.castShadow = true; g.add(m); return m; });
      curtains.push({ wall: name, at: o.at, group: g, panels, open: 0.16, closed: o.w / 2 + 0.165, fixed: o.curtain === 'open' ? 'open' : null, moon: !!o.moon, w: o.w, y0, y1, yc, Hc }); // (closed: a 3 cm gap in the middle, polish-1)
    }
  }
  const door = mesh([hp.walls.front.door], 'door'); door.position.set(h.door.at - (h.door.w - 0.1) / 2, (h.door.h - 0.05) / 2, h.z1 - 0.05);
  door.geometry.translate((h.door.w - 0.1) / 2, 0, 0); door.position.x = h.door.at - (h.door.w - 0.1) / 2; door.rotation.y = -1.2; // swung open inward
  root.add(door);
  for (const c of curtains) {
    walls.find((w) => w.name === c.wall).group.add(c.group);
    for (const p of c.panels) p.scale.x = c.open; // (open; the stage draws them: night.js)
  }
  const roof = new THREE.Group(); roof.name = 'roof';
  roof.add(mesh(hp.roof, 'roof:mesh'), mesh(hp.chimney, 'chimney'));
  root.add(roof);
  const porchRoof = new THREE.Group(); porchRoof.name = 'porchRoof'; porchRoof.add(mesh(hp.porchRoof, 'porchRoof:mesh')); root.add(porchRoof);
  root.add(mesh(hp.floor, 'floor'), mesh(hp.porch, 'porch'));

  // floors her feet follow (the hill's steps): world rects with a top
  const floors = [];
  for (const it of data.items) {
    const k = KINDS[it.kind]?.(it);
    if (k?.floors) for (const [w0, d0, top] of k.floors) {
      const turned = Math.abs(Math.sin(it.rot || 0)) > 0.7; const w = turned ? d0 : w0; const d = turned ? w0 : d0; // (quarter turns)
      floors.push({ x0: it.at[0] - w / 2, x1: it.at[0] + w / 2, z0: it.at[1] - d / 2, z1: it.at[1] + d / 2, top });
    }
  }
  const heightAt = (x, z) => floors.reduce((m, f) => (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 ? Math.max(m, f.top) : m), 0);

  const roofs = [{ name: 'house', object: roof }, { name: 'porch', object: porchRoof }]; // what roofs.js fades
  const items = {}; const hooks = {}; const lights = []; const parts = {}; const obstacles = []; const fences = []; const passes = [];
  for (const it of data.items) {
    const make = KINDS[it.kind];
    if (!make) throw new Error(`home: no kind "${it.kind}" (${it.id})`);
    const k = make(it);
    const y = k.absolute || k.floors ? 0 : heightAt(it.at[0], it.at[1]); // (stage-fix2: a thing that makes floors, the hill, stands on the ground, not on its own top)
    const g = new THREE.Group(); g.name = `item:${it.id}`;
    if (!k.absolute) { g.position.set(it.at[0], y, it.at[1]); g.rotation.y = it.rot || 0; }
    if (k.boxes.length) g.add(mesh(k.boxes, `item:${it.id}:mesh`, mat, ITEM_PALETTE[it.id]));
    if (k.roof?.length) { const rm = mesh(k.roof, `item:${it.id}:roof`); g.add(rm); roofs.push({ name: it.id, object: rm }); } // (stage-fix3: fades before the lens, roofs.js)
    root.add(g);
    const M = k.absolute ? new THREE.Matrix4() : itemMatrix(it, y);
    for (const [n, p] of Object.entries(k.hooks || {})) { const o = new THREE.Object3D(); o.name = `hook:${it.id}.${n}`; o.position.set(...p); g.add(o); hooks[`${it.id}.${n}`] = o; if (n === Object.keys(k.hooks)[0]) hooks[it.id] ||= o; }
    for (const l of k.lights || []) {
      const light = new THREE.PointLight(HOME_COLOURS[l.colour] ?? 0xffd89a, 0, l.range, 1.2);
      light.position.set(...l.at); g.add(light);
      lights.push({ light, power: l.power, kind: l.kind, item: it.id, state: l.state || null, on: true });
    }
    // a state may show in several items (stage-season: knit = the scarf on the desk and on the peg by the door): one
    // set of meshes per item, all switched together; meshes = the first item's (stage-life reads the laundry's)
    for (const [state, variants] of Object.entries(k.parts || {})) {
      const ms = variants.map((boxes, i) => { const m = boxes.length ? mesh(boxes, `item:${it.id}:${state}:${i}`) : new THREE.Group(); m.visible = i === 0; m.userData.zTag = { state, variant: i }; g.add(m); return m; }); // (zTag: variants of one state are never shown together: the z-fight test)
      if (!parts[state]) parts[state] = { meshes: ms, sets: [], value: 0, steps: ms.length, unit: false };
      parts[state].sets.push({ item: it.id, meshes: ms });
      parts[state].steps = Math.max(parts[state].steps, ms.length);
      if (k.units?.[state]) parts[state].unit = true; // (its value is 0..1, spread over the steps)
    }
    if (k.pass) passes.push({ x: it.at[0], z: it.at[1], w: k.pass[0], d: k.pass[1], rot: it.rot || 0 }); // (a bridge: walkable over the water)
    if (!k.walk && !k.absolute && !k.fence) obstacles.push({ id: it.id, kind: it.kind, x: it.at[0], z: it.at[1], w: k.size[0], d: k.size[1], rot: it.rot || 0, sit: !!k.sit, toggle: !!k.toggle });
    if (k.fence) fences.push({ id: it.id, ...(k.absolute ? k.fence : { ...k.fence, x0: k.fence.x0 + it.at[0], x1: k.fence.x1 + it.at[0], z0: k.fence.z0 + it.at[1], z1: k.fence.z1 + it.at[1], gates: [[it.at[0] + k.fence.gate[0], it.at[1] + k.fence.gate[1], k.fence.gate[2]]], rot: it.rot || 0 }) });
    items[it.id] = { ...it, group: g, kind: it.kind, def: k, matrix: M, y };
  }
  return { root, walls, roof, porchRoof, roofs, door, glassMat, curtains, items, hooks, lights, parts, obstacles, fences, passes, floors, heightAt, house: h };
}
