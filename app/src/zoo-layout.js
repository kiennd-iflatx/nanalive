/**
 * The merged world's layout (owner 20/12: "lấy nhà riêng sở thú bỏ chuồng linh thú… làm lại nhà chính đặt vào nhà chính"):
 * the Zoo game's private home yard (game-data homestead, drawn by ./zoo-yard.js with the game's own code) without the
 * Linh Thú pen, and in place of the game's cabin the new house of ../../stage (its rooms, porch,
 * states, night, spot cameras). Pure data, no drawing (node tests use it):
 *
 *   the frame is the stage's (the new house at the origin, its door at (0, 0), the porch toward +z); the yard is turned
 *   so that the old cabin's door (-9, -0.2), facing +x, lands on the new house's door:
 *     stage (x, z) = (-(Z + 0.2), X + 9)   for the yard's data metres (X, Z)
 *
 *   zooHome()  -> the stage's home data: the house and porch of stage/data/home.json, the snowman and the wheat patch
 *                 put in the yard, every spot the brain uses (the house's own, the yard's at the Zoo yard's places),
 *                 the walk bounds, the yard's solids, the bridge, the ground's height, the hens' pen and coop door
 *   YARD       -> { data (the yard data without the cabin, the pen, the toys…), ROT, POS, toStage, toYard }
 */
import HS from '../game-copy/shared/game-data/homestead.json' with { type: 'json' };
import HOME from '../../stage/data/home.json' with { type: 'json' };
import VSPOTS from '../../stage/data/visitor-spots.json' with { type: 'json' };

const D0 = HS.homestead;
const DOOR = [-9.0, -0.2]; // the old cabin's door (entry.door) in the yard's metres
import HOLIDAYS from './holidays.json' with { type: 'json' };
/** A decorated tree's solid (stage metres): the cone's foot, a berth for her and the animals. */
export const holidayTreeSolid = (hid, i, it) => ({ id: `holiday:${hid}:tree${i}`, kind: 'yard', x: it.at[0], z: it.at[1], w: 1.5, d: 1.5, rot: 0, pad: 0.2, r: 0.75 });
export const toStage = (X, Z) => ({ x: -(Z - DOOR[1]), z: X - DOOR[0] });
export const toYard = (x, z) => ({ X: z + DOOR[0], Z: -x + DOOR[1] });
/** The yard group's turn and place in the stage's frame (three: rotation.y -90° takes (X, Z) to (-Z, X)). */
export const ROT = -Math.PI / 2;
export const POS = toStage(0, 0);

// the new house with its porch and steps, in the yard's metres (nothing of the yard's stands there)
const F = { X0: -17.95, X1: -5.85, Z0: -6.55, Z1: 6.15 };
const inF = (X, Z, m = 0) => X > F.X0 - m && X < F.X1 + m && Z > F.Z0 - m && Z < F.Z1 + m;
// taken out: the cabin, the Linh Thú pen and its sign, the cabin's porch rails and rocker, what
// stood where the new house stands, the first wheat field (the stage's wheat patch grows there: the brain's project)
const DROP = new Set(['cabin', 'plot', 'plot_rope', 'zoo_sign', 'rocker', 'porch_rail_n', 'porch_rail_s', 'field_wheat_a']);
const dropPiece = (p) => DROP.has(p.id) || (p.x != null && p.kind !== 'fence' && inF(p.x, p.z, 0.4));
/** A rect minus the house's footprint (paths that ran to the old cabin). */
function clip([x1, z1, x2, z2]) {
  const a = F.X0, b = F.Z0, c = F.X1, d = F.Z1;
  if (x2 <= a || x1 >= c || z2 <= b || z1 >= d) return [[x1, z1, x2, z2]];
  const out = [];
  if (x1 < a) out.push([x1, z1, a, z2]);
  if (x2 > c) out.push([c, z1, x2, z2]);
  const xa = Math.max(x1, a), xb = Math.min(x2, c);
  if (z1 < b) out.push([xa, z1, xb, b]);
  if (z2 > d) out.push([xa, d, xb, z2]);
  return out.filter(([p, q, r, s]) => r - p > 0.3 && s - q > 0.3);
}
const DROP_PARTS = new Set(['stove_pot', 'swing_seat']);
export const YARD_DATA = {
  ...D0,
  // (owner 21/12: the telescope pointed aside while she looked past it: turned so its eyepiece is before her, spots.telescope below)
  pieces: D0.pieces.filter((p) => !dropPiece(p)).map((p) => (p.list ? { ...p, list: p.list.filter(([x, z]) => !inF(x, z, 0.3)) } : p.kind === 'telescope' ? { ...p, yaw: -Math.PI / 2 } : p)),
  paths: D0.paths.flatMap(clip),
  buildings: {},
  parts: Object.fromEntries(Object.entries(D0.parts || {}).filter(([k, v]) => !DROP_PARTS.has(k) && !(v.at && inF(v.at[0], v.at[2], 0)))),
  footprint: F,
};
export const YARD = { data: YARD_DATA, ROT, POS, toStage, toYard, footprint: F, inFootprint: inF };

/** The rain's puddles (stage metres; w x d the box each rounded outline keeps to): on the open paths (4 cm over the slab) and the
 *  lawn before the house, along the way to the gate, behind the house; y: just over the ground there (no z-fighting). Clear of the
 *  house, the stream, the beds and everything solid (test/rain.test.js). */
const PATH_Y = 0.064, LAWN_Y = 0.045;
export const PUDDLES = [
  { x: -3.4, z: 4.35, w: 1.7, d: 1.0, y: PATH_Y }, { x: 3.3, z: 5.45, w: 1.9, d: 1.15, y: PATH_Y }, { x: -0.25, z: 7.2, w: 1.4, d: 1.1, y: PATH_Y },
  { x: -4.6, z: 9.0, w: 2.1, d: 1.2, y: PATH_Y }, { x: -7.4, z: 5.9, w: 1.1, d: 1.5, y: PATH_Y }, { x: 5.4, z: 8.6, w: 1.5, d: 0.9, y: LAWN_Y },
  { x: 7.0, z: 10.3, w: 1.5, d: 1.0, y: LAWN_Y }, { x: -0.3, z: 19.4, w: 1.5, d: 1.2, y: PATH_Y }, { x: -4.6, z: 18.5, w: 1.9, d: 1.1, y: PATH_Y },
  { x: 0.1, z: 23.2, w: 1.3, d: 1.7, y: PATH_Y }, { x: -0.4, z: 33.6, w: 1.5, d: 1.3, y: PATH_Y }, { x: 4.6, z: -11.6, w: 1.4, d: 1.7, y: PATH_Y },
];

const FENCE_HALF = 0.12;
/** Half the bridge's walkable strip (m): her centre stays this close to the deck's centre line (rails 0.15 m in, her body 0.2 m, a margin). */
export const BRIDGE_ROOM = (br) => br.w / 2 - 0.15 - 0.2 - 0.2;
const rectOf = (x, z, w, d, rot = 0) => { const q = Math.round(rot / 90) % 2 !== 0; const hw = (q ? d : w) / 2; const hd = (q ? w : d) / 2; return [x - hw, z - hd, x + hw, z + hd]; };
function cutZ(rect, gaps) {
  let parts = [rect];
  for (const [g1, g2] of gaps) parts = parts.flatMap(([x1, z1, x2, z2]) => (g2 <= z1 || g1 >= z2 ? [[x1, z1, x2, z2]] : [...(g1 > z1 ? [[x1, z1, x2, g1]] : []), ...(g2 < z2 ? [[x1, g2, x2, z2]] : [])]));
  return parts;
}
function cutRects(rect, cuts) {
  let parts = [rect];
  for (const [c1, c2, c3, c4] of cuts) {
    parts = parts.flatMap(([x1, z1, x2, z2]) => {
      if (c3 <= x1 || c1 >= x2 || c4 <= z1 || c2 >= z2) return [[x1, z1, x2, z2]];
      const o = []; const a = Math.max(z1, c2); const b = Math.min(z2, c4);
      if (c2 > z1) o.push([x1, z1, x2, c2]); if (c4 < z2) o.push([x1, c4, x2, z2]);
      if (c1 > x1) o.push([x1, a, c1, b]); if (c3 < x2) o.push([c3, a, x2, b]);
      return o;
    });
  }
  return parts;
}
/** The yard's solids in its own metres (shared/homestead.ts homesteadSolids, without the cabin and what was taken out). */
export function yardSolids(data = YARD_DATA, noFords = false) {
  const out = [];
  for (const p of data.pieces) {
    if (p.kind === 'fence' || p.kind === 'cliff') { for (const [x1, z1, x2, z2] of p.segs) out.push({ id: p.id, rect: [Math.min(x1, x2) - FENCE_HALF, Math.min(z1, z2) - FENCE_HALF, Math.max(x1, x2) + FENCE_HALF, Math.max(z1, z2) + FENCE_HALF] }); continue; }
    if (p.kind === 'water') { for (const r of p.rects) for (const c0 of cutZ(r, noFords ? [] : p.gaps || [])) for (const c of cutRects(c0, p.cuts || [])) out.push({ id: p.id, rect: c, water: true }); continue; }
    if (p.solid === 'round') out.push({ id: p.id, x: p.x, z: p.z, r: p.r });
    else if (p.solid === 'rect' || p.kind === 'block') out.push({ id: p.id, rect: rectOf(p.x, p.z, p.w, p.d, p.rot), seat: p.kind === 'bench' });
    // (owner 20/12 "xuyên nhiều thứ") the pieces that stand up but the game left without a solid (a player walks through
    // them there; Nana must not): the scarecrow, the telescope, the birdhouse, the sign, the loose logs, the laundry line's
    // posts, the gate's posts
    const R = { scarecrow: 0.3, telescope: 0.35, birdhouse: 0.2, sign: 0.25 }[p.kind] || (p.kind === 'logs' && !p.solid ? 0.55 : 0);
    if (R) out.push({ id: p.id, x: p.x, z: p.z, r: R });
    if (p.kind === 'laundry') for (const sg of [-1, 1]) out.push({ id: `${p.id}:${sg < 0 ? 'a' : 'b'}`, x: p.x, z: p.z + sg * p.len / 2, r: 0.12 });
    if (p.kind === 'gate') for (const sg of [-1, 1]) out.push({ id: `${p.id}:${sg < 0 ? 'a' : 'b'}`, x: p.x, z: p.z + sg * (p.w / 2 + 0.1), r: 0.15 });
  }
  return out;
}

/** The yard's ground height (game homestead/ground-height.js without the cabin), from the slab's top, in its metres. */
export function yardHeight(data = YARD_DATA) {
  const slab = data.slab.rects; const P = data.pieces; const STEPS = 6;
  const terraces = P.filter((p) => p.kind === 'terrace'); const stairs = P.filter((p) => p.kind === 'stairs'); const decks = P.filter((p) => p.deck);
  const bridge = P.find((p) => p.kind === 'bridge'); const jetty = P.find((p) => p.kind === 'jetty');
  const inR = (x, z, [x1, z1, x2, z2]) => x > x1 && x < x2 && z > z1 && z < z2;
  return (lx, lz) => {
    if (!slab.some((r) => inR(lx, lz, r))) return -data.slab.height;
    let y = 0;
    for (const t of terraces) if (inR(lx, lz, t.rect)) y = Math.max(y, t.h);
    for (const t of decks) if (inR(lx, lz, t.deck)) y = Math.max(y, t.y + t.h);
    for (const s of stairs) {
      const [, z1, , z2] = s.rect; if (!inR(lx, lz, s.rect)) continue;
      const u = s.dir < 0 ? (z2 - lz) / (z2 - z1) : (lz - z1) / (z2 - z1); const i = Math.min(STEPS - 1, Math.floor(u * STEPS));
      y = Math.max(y, s.h0 + (s.h1 - s.h0) * (i + 1) / STEPS);
    }
    if (bridge && Math.abs(lz - bridge.z) < bridge.w / 2 && Math.abs(lx - bridge.x) < bridge.len / 2) {
      const n = Math.round(bridge.len / 0.45); const seg = bridge.len / n; const i = Math.min(n - 1, Math.floor((lx - (bridge.x - bridge.len / 2)) / seg));
      const xc = -bridge.len / 2 + (i + 0.5) * seg;
      y = Math.max(y, 0.55 * (1 - (xc / (bridge.len / 2)) ** 2) + 0.10);
    }
    if (jetty && Math.abs(lz - jetty.z) < jetty.w / 2 && Math.abs(lx - jetty.x) < jetty.len / 2) y = -0.02;
    return y;
  };
}

// the brain's names the house answers (stage/data/home.json spots and aliases): the rest are the yard's own places
const HOUSE_ALIAS = { rocker: 'porch_rocker', bedSide: 'bed', teaNorth: 'diningTable', teaSouth: 'armchair', bench: 'porchStepsSeat' };
// the new home's yard names (the brain's trees, the stage's spots) -> the Zoo yard's place of the same thing
const YARD_ALIAS = {
  yard: 'spawn', path: 'stones', lampPost: 'lamp', mailbox: 'gateSign', beehiveView: 'beehive', feedBin: 'coopGate',
  bed_1: 'bedCarrot', bed_2: 'bedCabbage', bed_3: 'bedPumpkin', bed_4: 'bedBeet', bed_5: 'vegRows', bed_6: 'plot',
  flowers: 'sunflowers', tree_1: 'appleTree', tree_2: 'appleTree2', tree_3: 'orchard', compost: 'shedDoor',
};
// (owner 21/12 "đứng xuyên cây": the game's spots for the beds and fields are at their CENTRE, in the middle of the plants) where she
// stands to work a bed or a field: outside its edge (the plants reach 0.5 m, her body 0.25 m, the boards 0.07 m) facing its middle.
// name -> [yard X, yard Z, the piece she works] (the piece's rect: homestead.json; the spot's name is the brain's, unchanged)
const WORK_AT = {
  bedCarrot: [-19.35, -10.2, 'bed_carrot'], bedCabbage: [-19.35, -15.4, 'bed_cabbage'], // (the path between the two columns of beds: the east side of these two,
  bedPumpkin: [-17.85, -10.2, 'bed_pumpkin'], bedBeet: [-17.85, -15.4, 'bed_beet'], //  the west side of these two)
  vegRows: [20.4, 26.25, 'veg_row_b'], maize: [-8.0, 21.1, 'field_maize'], sunflowers: [3.2, 25.0, 'field_sun'],
};
const SNOWMAN_AT = [0.6, -3.4]; // (yard metres: the open grass north of the main path, by the stream)
const WHEAT_AT = [-16.0, 25.0]; // (yard metres: in the first wheat field, east of the scarecrow)

/** Facing (the stage's: atan2(dx, dz) toward the thing) from a yard spot to the nearest piece within 3 m. */
function facingOf(X, Z, data) {
  let best = null; let bd = 3;
  for (const p of data.pieces) {
    if (p.x == null || /^(fence|water|cliff|flowers|pebbles|bush|tree)$/.test(p.kind)) continue;
    const d = Math.hypot(p.x - X, p.z - Z); if (d > 0.3 && d < bd) { bd = d; best = p; }
  }
  if (!best) return 0;
  return +Math.atan2(-(best.z - Z), best.x - X).toFixed(4); // (yard (dX, dZ) is stage (-dZ, dX))
}

/** The stage's home data for the merged world. */
export function zooHome() {
  const keepItem = (it) => it.at[0] > -6.5 && it.at[0] < 6.5 && it.at[1] > -8.9 && it.at[1] < 2.6 && !/^(fenceLoop|distantHills|stepStone)$/.test(it.kind);
  const items = HOME.items.filter(keepItem).map((it) => ({ ...it }));
  const sm = toStage(...SNOWMAN_AT); const wh = toStage(...WHEAT_AT);
  const snowman = HOME.items.find((i) => i.id === 'snowman'); const wheat = HOME.items.find((i) => i.id === 'wheatField');
  items.push({ ...snowman, at: [+sm.x.toFixed(2), +sm.z.toFixed(2)] }, { ...wheat, at: [+wh.x.toFixed(2), +wh.z.toFixed(2)], rot: Math.PI / 2 });
  const ids = new Set(items.map((i) => i.id));
  const spots = {};
  for (const [k, s] of Object.entries(HOME.spots)) if (s.z < 3.2 && Math.abs(s.x) < 6.5 && (!s.item || ids.has(s.item))) spots[k] = { ...s };
  // the yard's places (the Zoo yard's own spots), turned into the stage's frame
  // (a yard spot on its thing (the lamp, the swing, the beehive) or in the water (the pond, the boat): the nearest free
  // place round it, facing it)
  const solidsY = yardSolids(YARD_DATA, true);
  const blockedY = (X, Z, m = 0.5) => inF(X, Z, 0.3) || solidsY.some((s) => (s.rect ? X > s.rect[0] - m && X < s.rect[2] + m && Z > s.rect[1] - m && Z < s.rect[3] + m : Math.hypot(X - s.x, Z - s.z) < s.r + m));
  const yardSpot = (name, X, Z, extra = {}) => {
    let at = [X, Z]; let facing = facingOf(X, Z, YARD_DATA);
    if (blockedY(X, Z)) {
      search: for (let r = 0.4; r <= 6; r += 0.2) for (let k = 0; k < 24; k += 1) {
        const a = (k / 24) * 2 * Math.PI; const x = X + Math.cos(a) * r; const z = Z + Math.sin(a) * r;
        if (!blockedY(x, z, 0.6)) { at = [x, z]; facing = +Math.atan2(-(Z - z), X - x).toFixed(4); break search; }
      }
    }
    const p = toStage(at[0], at[1]); spots[name] = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), facing, ...extra };
  };
  for (const [k, s] of Object.entries(D0.spots)) if (!spots[k] && !HOUSE_ALIAS[k] && !inF(s.x, s.z)) yardSpot(k, s.x, s.z);
  for (const [k, [X, Z, id]] of Object.entries(WORK_AT)) { // (see WORK_AT)
    const pc = D0.pieces.find((p) => p.id === id); const m = pc.rect ? [(pc.rect[0] + pc.rect[2]) / 2, (pc.rect[1] + pc.rect[3]) / 2] : [pc.x, pc.z];
    const a = toStage(X, Z); const c = toStage(m[0], m[1]);
    spots[k] = { ...(spots[k] || {}), x: +a.x.toFixed(2), z: +a.z.toFixed(2), facing: +Math.atan2(c.x - a.x, c.z - a.z).toFixed(4) };
  }
  { const T = D0.pieces.find((p) => p.kind === 'telescope'); if (T && spots.telescope) { const c = toStage(T.x, T.z); spots.telescope = { ...spots.telescope, x: +c.x.toFixed(2), z: +(c.z - 0.86).toFixed(2), facing: 0 }; } } // (right behind the eyepiece, along the tube)
  // the toys' places (the seesaw's and the carousel's, as the swing's from the game's spots): free ground at a seat, facing it
  const toyAt = (name, piece, X, Z) => { yardSpot(name, X, Z); const c = toStage(piece.x, piece.z); const sp = spots[name]; sp.facing = +Math.atan2(c.x - sp.x, c.z - sp.z).toFixed(4); };
  const SS = D0.pieces.find((p) => p.kind === 'seesaw'); const CS = D0.pieces.find((p) => p.kind === 'carousel'); const SW = D0.pieces.find((p) => p.kind === 'swing');
  if (SS) toyAt('seesaw', { x: SS.x - 1.35, z: SS.z }, SS.x - 1.35, SS.z + 1.0);
  if (CS) toyAt('carousel', CS, CS.x, CS.z + 3.0);
  if (SW) { const sw = spots.swing; const c = toStage(SW.x, SW.z); sw.facing = +Math.atan2(c.x - sw.x, c.z - sw.z).toFixed(4); }
  // the house's names the old yard had (porch, steps, the stove…) stay the house's; the snowman and the wheat in the yard
  { // (visitors) her own stool at the campfire (the ring's seat `nana`, stage/data/visitor-spots.json): the night story's place
    const CF = VSPOTS.places.campfire; const R = CF && CF.ring;
    if (R && R.nana != null) { const a = (R.nana / R.n) * 2 * Math.PI + 0.2; const fx = CF.fire[0], fz = CF.fire[1]; spots.nana_campfire = { x: +(fx + Math.sin(a) * R.r).toFixed(2), z: +(fz + Math.cos(a) * R.r).toFixed(2), facing: +Math.atan2(Math.sin(a + Math.PI), Math.cos(a + Math.PI)).toFixed(4), seat: true, stool: true, seatTop: R.seatTop }; }
  }
  spots.snowman = { x: +(sm.x - 0.55).toFixed(2), z: +(sm.z - 0.6).toFixed(2), facing: 0.83, item: 'snowman' };
  spots.wheatField = { x: +(wh.x + 1.75).toFixed(2), z: +wh.z.toFixed(2), facing: -Math.PI / 2, item: 'wheatField' };
  const L = D0.pieces.find((p) => p.id === 'laundry');
  yardSpot('laundryLine', L.x - 0.9, L.z, { facing: Math.PI / 2 }); spots.laundry = spots.laundryLine;
  yardSpot('laundryA', L.x - 0.9, L.z - L.len / 2 + 0.4, { facing: Math.PI / 2 }); yardSpot('laundryB', L.x - 0.9, L.z + L.len / 2 - 0.4, { facing: Math.PI / 2 });
  const aliases = { ...HOUSE_ALIAS };
  for (const [k, to] of Object.entries(YARD_ALIAS)) if (!spots[k] && spots[to]) aliases[k] = to;
  for (const [k, to] of Object.entries(HOME.aliases || {})) if (!spots[k] && !aliases[k] && spots[to]) aliases[k] = to;
  aliases.wheat = 'wheatField'; aliases.wheatB = 'wheatField';
  delete spots.wheat; delete spots.wheatB;
  // the walk grid: the whole island; the yard's solids and its water; the bridge over the stream
  const [ax1, az1, ax2, az2] = D0.area; const a = toStage(ax1, az1); const b = toStage(ax2, az2);
  const bounds = { x0: Math.min(a.x, b.x), z0: Math.min(a.z, b.z), x1: Math.max(a.x, b.x), z1: Math.max(a.z, b.z) };
  // (her walk: the water has no fords (the game's stepping-stone gap is water she must not wade; only the bridge crosses) and
  // every solid gets a berth, she cuts a corner by up to half a metre: owner 20/12 "đi trên mặt nước, xuyên giếng")
  const solids = yardSolids(YARD_DATA, true).map((s, i) => { // (the yard's benches too: never her seats here, 'bench' is the porch steps)
    if (s.rect) { const [x1, z1, x2, z2] = s.rect; const c = toStage((x1 + x2) / 2, (z1 + z2) / 2); return { id: `yard:${s.id}#${i}`, kind: s.water ? 'water' : 'yard', x: c.x, z: c.z, w: z2 - z1, d: x2 - x1, rot: 0, pad: 0.25 }; }
    const c = toStage(s.x, s.z); return { id: `yard:${s.id}#${i}`, kind: 'yard', x: c.x, z: c.z, w: 2 * s.r, d: 2 * s.r, rot: 0, pad: 0.15 };
  });
  // a holiday's tree (holidays.json) is a solid only while it is shown: registered off, main-v2.js switches it on with the decor (nav.setObstacle)
  for (const hd of HOLIDAYS.holidays || []) (hd.items || []).forEach((it, i) => { if (it.kind === 'tree') solids.push({ ...holidayTreeSolid(hd.id, i, it), toggle: true }); });
  // the campfire (visitors at night: ./campfire.js, stage/data/visitor-spots.json places.campfire): its ring of stones is in the way
  const CF = VSPOTS.places.campfire; if (CF && CF.fire) solids.push({ id: 'yard:campfire', kind: 'yard', x: CF.fire[0], z: CF.fire[1], w: 1.3, d: 1.3, rot: 0, pad: 0.1 });
  const br = D0.pieces.find((p) => p.kind === 'bridge'); const bc = toStage(br.x, br.z);
  // (owner 20/12 "đi lại còn xuyên cầu": the whole deck was walkable, rails and all, and the straight-pulled path ran along a
  // rail) the deck is a walkable surface only inside its rails, her body clear of them: the pass clears a strip down the
  // middle, the two side rails (pieces.js bridge: 0.08 m in from the edge, 0.14 m thick) stand as solids along the length
  const railX = br.w / 2 - 0.08;
  for (const sg of [-1, 1]) solids.push({ id: `yard:bridgeRail${sg < 0 ? 'L' : 'R'}`, kind: 'yard', x: bc.x + sg * railX, z: bc.z, w: 0.14, d: br.len - 0.3, rot: 0, pad: 0.12 });
  const passes = [{ x: bc.x, z: bc.z, w: 2 * BRIDGE_ROOM(br), d: br.len, rot: 0, deck: true }];
  const yh = yardHeight();
  const house = HOME.house;
  const onHouse = (x, z) => x > house.x0 - 0.3 && x < house.x1 + 0.3 && z > house.z0 - 0.3 && z < 3.2;
  const groundAt = (x, z, own) => { if (onHouse(x, z)) return own(x, z); const p = toYard(x, z); return Math.max(own(x, z), yh(p.X, p.Z)); };
  // the hens' pen (the coop's fenced yard) and the coop's door; where the cat and the dog roam (before the porch)
  const pa = toStage(-21, 9.6); const pb = toStage(-2.4, 17); const door = toStage(-6.2, 13.2);
  const pen = { x0: Math.min(pa.x, pb.x), x1: Math.max(pa.x, pb.x), z0: Math.min(pa.z, pb.z), z1: Math.max(pa.z, pb.z) };
  return {
    ...HOME, _doc: 'zoo-layout.js: the new house in the Zoo yard', zooLook: true, items, spots, aliases, beds: {},
    cams: Object.fromEntries(Object.entries(HOME.cams || {}).filter(([k]) => spots[k] && Math.abs(spots[k].x) < 6.5 && spots[k].z < 3.2)),
    puddles: PUDDLES, bounds, solids, passes, groundAt, pen, coopDoor: door, animalYard: { x0: -5.5, x1: 4.5, z0: 3.4, z1: 10.5 },
  };
}
