/**
 * The Zoo game's private home yard, drawn by the game's own code (game-copy homestead: the slab, the grass, the paths,
 * the scatter along fences and walls, every piece, the lamps, the swing, the loose parts, the crops, the yard animals),
 * as game-copy/client/src/game/homestead/index.js attachHomesteadSteps does, without the cabin (the new house of
 * ../../stage stands in its place: ./zoo-layout.js), the Linh Thú pen, the playground toys, the door, the dollhouse
 * views and the game's interactions. The yard is turned and placed into the stage's frame (zoo-layout ROT, POS).
 *
 *   const yard = buildZooYard(world, { skipSpecies })   yard.H (the group), yard.parts (laundry_cloths, eggs…), yard.toStage
 */
import * as THREE from 'three';
import { canMerge, mergeCopies, kit } from '../game-copy/client/src/engine/kit.js';
import { staticShadowCaster } from '../game-copy/client/src/engine/shadow-cache.js';
import { Settings } from '../game-copy/client/src/game/settings.js';
import { flags, group, WARM, rng, hash2 } from '../game-copy/client/src/game/homestead/paint.js';
import { buildSlab, buildGrass, buildPaths, tuft, bloom, onSlab } from '../game-copy/client/src/game/homestead/ground.js';
import * as P from '../game-copy/client/src/game/homestead/pieces.js';
import * as A from '../game-copy/client/src/game/homestead/areas.js';
import { buildParts } from '../game-copy/client/src/game/homestead/parts.js';
import { buildCrops } from '../game-copy/client/src/game/homestead/crops.js';
import { buildSwing, startSwings } from '../game-copy/client/src/game/homestead/swing.js';
import { buildSeesaw, buildCarousel, startToys } from '../game-copy/client/src/game/homestead/toys.js';
import { linkYoung } from '../game-copy/client/src/game/homestead/young.js';
import { setSwarmSpots } from '../game-copy/client/src/game/sky-life.js';
import { YARD, yardSolids } from './zoo-layout.js';
import { meshBoxes } from './yard-sight.js';

const WATER_Y = -0.38;
const rad = (d) => (d || 0) * Math.PI / 180;
const BUILDERS = { fence: P.fence, veg_bed: P.vegBed, shed: P.shed, crates: P.crates, coop: P.coop, hay: P.hay, bench: P.bench, birdhouse: P.birdhouse, tree: P.tree, bush: P.bush, sunflowers: P.sunflowers, flowers: P.flowers, bouquet: P.bouquet, logs: P.logs, rocker: P.rocker, pebbles: P.pebbles, lamp: P.lamp, well: P.well, bridge: P.bridge, stones: P.stones, hutch: P.hutch,
  doghouse: P.doghouse, cat_bed: P.catBed, trough: P.trough, water_bowl: P.waterBowl, mailbox: P.mailbox, woodpile: P.woodpile, flower_box: P.flowerBox,
  terrace: A.terrace, stairs: A.stairs, treehouse: A.treehouse, telescope: A.telescope, windmill: A.windmill, field: A.field, beehive: A.beehive, scarecrow: A.scarecrow, planks: A.planks, plot: A.plot, sign: A.sign, gate: A.gate, jetty: A.jetty, lilies: A.lilies, reeds: A.reeds, laundry: A.laundry };
const SWARM = new Set(['bush', 'flowers', 'sunflowers', 'reeds', 'bouquet', 'lilies']);
const REGION_M = 40;

function bakeRegions(root, size, [minX, minZ]) {
  root.updateMatrixWorld(true);
  const groups = new Map(); const v = new THREE.Vector3(); const off = new THREE.Vector3().setFromMatrixPosition(root.matrixWorld);
  root.traverse((o) => {
    if (!o.isMesh || !canMerge(o) || !o.visible) return;
    v.setFromMatrixPosition(o.matrixWorld);
    const key = `${Math.floor((v.x - off.x - minX) / size)}|${Math.floor((v.z - off.z - minZ) / size)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(o);
  });
  for (const list of groups.values()) {
    const merged = mergeCopies(list, root, () => false);
    for (const o of list) if (o.parent) o.parent.remove(o);
    for (const m of merged) { root.add(m.userData.shadowOnly ? staticShadowCaster(m) : m); m.matrixAutoUpdate = false; }
  }
  root.updateMatrixWorld(true);
}

/**
 * What Nana rides: the swing, the seesaw and the carousel's seats as the stage's frame sees them (the game's rigs move them:
 * swing.js, toys.js). toys.seat(kind, i) -> { x, y, z, facing, top } now (top: the seat's top, her hips go 0.24 m under it:
 * her sit pose's seat), toys.ride(kind, i, on) sets the seat taken (the toy then moves), toys.count(kind), toys.has(kind).
 */
const SWING_TMP = new THREE.Vector3();
// (bugs 20/12 evening, owner: "ghế đu lên nhưng người không nghiêng theo, tay không bám dây") Nana rides as a CHILD of the
// moving part: a mount point on the swing's ropes group, the seesaw's beam, the horse of the carousel; each frame her place
// AND her angle are the mount's (place(): heading / pitch / roll in three's 'YXZ' order: heading first, then the tilt), so she
// swings out tilted with the ropes, tips with the beam, bobs with the horse, never a frame behind. grips(): the points her
// hands hold (the two ropes above her shoulders, the seesaw's handle bar, the horse's brass pole), children of the same part.
const SEAT_DROP = 0.24; // her place (her feet's origin) under the seat's top in her sitting clips (act-map: the hips 0.24 m under)
const RIDE_FWD = 0.05;  // and that far forward of the seat's middle (the sit root's 0.05 m back)
const _rp = new THREE.Vector3(), _rq = new THREE.Quaternion(), _rs = new THREE.Vector3(), _re = new THREE.Euler(0, 0, 0, 'YXZ');
const kid = (parent, name, x, y, z, ry = 0, rx = 0) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); parent.add(o); return o; };
function makeToys(swingSeat, rigs) {
  const rig = { seesaw: rigs.find((r) => r.kind === 'tilt'), carousel: rigs.find((r) => r.kind === 'spin') };
  const seats = (kind) => (kind === 'swing' ? (swingSeat ? [swingSeat] : []) : rig[kind] ? rig[kind].seats : []);
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  const mounts = new Map();
  function mountOf(kind, i) {
    const L = seats(kind); if (!L.length) return null;
    const k = `${kind}:${i % L.length}`;
    if (mounts.has(k)) return mounts.get(k);
    let m = null;
    if (kind === 'swing') { // the ropes' group (its x turn is the swinging): the seat's top 1.45 m under the bar; she faces the group's +z
      const arm = L[0].arm;
      m = kid(arm, 'ride:swing', 0, -1.45 - SEAT_DROP, RIDE_FWD, 0, -0.05); // (the seat box: 1.55 m down, 0.1 thick: its top at -1.45) // (a little lean back, as the game's swing posture)
      // the ropes at x = ±0.3 (her left is +x): held above her shoulders, the arms most of their length up, as the game's rider
      m.userData.grips = [{ hand: 'Left', at: kid(arm, 'grip:L', 0.3, -0.93, 0.02) }, { hand: 'Right', at: kid(arm, 'grip:R', -0.3, -0.93, 0.02) }];
    } else if (kind === 'seesaw') { // the beam (its z turn is the tipping): the pad's top 0.20 m over the axle; she faces the other end
      const beam = rig.seesaw.beam; const e = i % 2 ? 1 : -1;
      m = kid(beam, `ride:seesaw${i}`, e * (1.35 - RIDE_FWD), 0.2 - SEAT_DROP, 0, -e * Math.PI / 2);
      // the handle bar (0.98 m out, 0.5 m up, across the beam): both hands on it, her left at +e·z
      m.userData.grips = [{ hand: 'Left', at: kid(beam, `grip:seesaw${i}L`, e * 0.98, 0.5, e * 0.12) }, { hand: 'Right', at: kid(beam, `grip:seesaw${i}R`, e * 0.98, 0.5, -e * 0.12) }];
    } else { // a horse (its group bobs on the turning deck; it faces its +x): on the saddle a little behind the brass pole, hands on the pole
      const h = rig.carousel.horses[i % L.length]; if (!h) return null;
      h.updateWorldMatrix(true, false); const k1 = 1 / (_rs.setFromMatrixScale(h.matrixWorld).x || 1); // (metres to the horse's own units)
      m = kid(h, `ride:horse${i}`, -0.15 * k1, 0.36 - SEAT_DROP * k1, 0, Math.PI / 2); // (the saddle's top 0.36 up)
      m.userData.grips = [{ hand: 'Left', at: kid(h, `grip:horse${i}L`, 0.0, 0.62 * k1, -0.035 * k1) }, { hand: 'Right', at: kid(h, `grip:horse${i}R`, 0.0, 0.72 * k1, 0.035 * k1) }];
    }
    mounts.set(k, m);
    return m;
  }
  return {
    has: (kind) => seats(kind).length > 0,
    count: (kind) => seats(kind).length,
    seat(kind, i) {
      const L = seats(kind); const s = L[i % Math.max(1, L.length)]; if (!s) return null;
      if (kind === 'swing') { // the seat's real place now (the ropes' group turns about the bar: the game's rider hangs 2 m down, she sits ON the 1.55 m seat)
        const q = SWING_TMP.set(0, -1.55 + 0.05, 0); s.arm.updateWorldMatrix(true, false); s.arm.localToWorld(q);
        return { x: q.x, z: q.z, y: 0, top: q.y, facing: face(s.cx, s.cz, s.ax, s.az) };
      }
      if (kind === 'seesaw') { const o = s.pair; return { x: s.x, z: s.z, y: 0, top: s.y + 0.49, facing: face(s.x, s.z, o.x, o.z) }; }
      const r = rig.carousel; // (the horse's way: the tangent of the turn, three's +y rotation takes (x, z) to (z, -x))
      return { x: s.x, z: s.z, y: 0, top: s.y + 0.42, facing: face(0, 0, s.z - r.z, -(s.x - r.x)) };
    },
    /** Where she sits now on seat i of kind, rigid with the moving part: { x, y, z, heading, pitch, roll } (or null). */
    place(kind, i) {
      const m = mountOf(kind, i); if (!m) return null;
      m.updateWorldMatrix(true, false); m.matrixWorld.decompose(_rp, _rq, _rs); _re.setFromQuaternion(_rq, 'YXZ');
      return { x: _rp.x, y: _rp.y, z: _rp.z, heading: _re.y, pitch: _re.x, roll: _re.z };
    },
    /** The points her hands hold on seat i (Object3Ds that move with the toy): [{ hand: 'Left' | 'Right', at }]. */
    grips(kind, i) { const m = mountOf(kind, i); return m ? m.userData.grips : []; },
    ride(kind, i, on) {
      const L = seats(kind); if (!L.length) return;
      const ride = (s) => { s.occ = on ? { state: 'sit', g: { position: { x: s.x, z: s.z } } } : null; };
      if (kind === 'swing') return ride(L[0]);
      L.forEach((s, k) => { if (k === i % L.length) ride(s); else s.occ = on && kind === 'seesaw' ? { state: 'sit', g: { position: { x: s.x, z: s.z } } } : null; }); // (the seesaw's other end: taken too, so the beam rocks)
    },
  };
}

/** skipSpecies: the yard's animals the stage brings itself (the hens of the coop's pen: stage-life's, in the game's look). */
export function buildZooYard(world, { skipHens = true } = {}) {
  const { data, toStage, footprint: F } = YARD;
  const density = Math.min(1, (Settings.qualityProfile().scenery || 70) / 90);
  const sails = []; const fruits = [];
  const H = new THREE.Group(); H.name = 'homestead'; H.position.set(YARD.POS.x, 0, YARD.POS.z); H.rotation.y = YARD.ROT;
  const S = new THREE.Group(); H.add(S);
  const prevRoot = kit.getRoot(); kit.setRoot(null);
  const waterRects = data.pieces.filter((p) => p.kind === 'water').flatMap((p) => p.rects);
  const solids = yardSolids(data); const rects = solids.filter((s) => s.rect);
  const foots = [[F.X0, F.Z0, F.X1, F.Z1]];
  const free = (x, z, strict) => {
    const m = strict ? 0.2 : 0.4;
    if (foots.some(([x1, z1, x2, z2]) => x > x1 && x < x2 && z > z1 && z < z2)) return false;
    return !rects.some((s) => !s.water && x > s.rect[0] - m && x < s.rect[2] + m && z > s.rect[1] - m && z < s.rect[3] + m)
      && !waterRects.some(([x1, z1, x2, z2]) => x > x1 - 0.4 && x < x2 + 0.4 && z > z1 - 0.4 && z < z2 + 0.4);
  };
  const lamps = [];
  flags.cast = false;
  buildSlab(S, data, waterRects);
  buildGrass(S, data, (x, z) => free(x, z, false) && !waterRects.some(([x1, z1, x2, z2]) => x > x1 - 1 && x < x2 + 1 && z > z1 - 1 && z < z2 + 1));
  buildPaths(S, data, free);
  const rr = rng(88); const [ax1, az1, ax2, az2] = data.area;
  for (let i = 0, n = Math.round(420 * density); i < n; i++) {
    const x = ax1 + 1.5 + rr() * (ax2 - ax1 - 3); const z = az1 + 1.5 + rr() * (az2 - az1 - 3);
    if (free(x, z) && onSlab(data, x, z, 0.6) && hash2(x, z, 5) > 0.35) tuft(S, x, z, rr);
  }
  for (let i = 0, n = Math.round(150 * density); i < n; i++) {
    const x = ax1 + 1.5 + rr() * (ax2 - ax1 - 3); const z = az1 + 1.5 + rr() * (az2 - az1 - 3);
    if (free(x, z, true) && onSlab(data, x, z, 0.8)) bloom(S, x, z, rr);
  }
  { // the bare stretches along fences, the house, banks and paths: tall grass, wildflowers, stones, barrels, buckets, crates
    const segDist = (x, z, [x1, z1, x2, z2]) => { const dx = x2 - x1; const dz = z2 - z1; const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - (x1 + t * dx), z - (z1 + t * dz)); };
    const rectDist = (x, z, [x1, z1, x2, z2]) => Math.hypot(Math.max(x1 - x, 0, x - x2), Math.max(z1 - z, 0, z - z2));
    const fenceSegs = data.pieces.filter((p) => p.kind === 'fence').flatMap((p) => p.segs);
    const walls = foots;
    const onPath = (x, z, m) => data.paths.some((q) => rectDist(x, z, q) < m);
    const kinds = [[P.clump, 40], [P.bouquet, 28], [P.pebbles, 12], [P.barrel, 5], [P.bucket, 4], [P.can, 3], [P.crateSmall, 4]];
    const total = kinds.reduce((n, k) => n + k[1], 0);
    let placed = 0;
    for (let i = 0; i < 2600 && placed < Math.round(330 * density); i++) {
      const x = ax1 + 1 + rr() * (ax2 - ax1 - 2); const z = az1 + 1 + rr() * (az2 - az1 - 2);
      const df = Math.min(...fenceSegs.map((sg) => segDist(x, z, sg))); const dw = Math.min(...walls.map((w) => rectDist(x, z, w))); const db = Math.min(...waterRects.map((w) => rectDist(x, z, w)));
      const dp = Math.min(...data.paths.map((q) => rectDist(x, z, q)));
      const near = (df > 0.5 && df < 1.2) || (dw > 0.6 && dw < 1.5) || (db > 0.5 && db < 1.5) || (dp > 0.1 && dp < 1.1 && !onPath(x, z, 0.05));
      if (!near || onPath(x, z, 0.05) || !free(x, z, true) || !onSlab(data, x, z, 0.9)) continue;
      let k = rr() * total; let f = P.clump;
      for (const [fn, w] of kinds) { if ((k -= w) < 0) { f = fn; break; } }
      if ((f === P.barrel || f === P.crateSmall || f === P.bucket || f === P.can) && !((df < 1.2) || (dw < 1.5))) f = P.clump;
      flags.cast = f === P.barrel || f === P.crateSmall;
      f(S, { x, z }, rr);
      placed++;
    }
  }
  flags.cast = true;
  const gl = WARM();
  const k0 = S.children.length; // (what comes after: the pieces, the director's sight reads their real meshes: ./yard-sight.js)
  for (const p of data.pieces) {
    const f = BUILDERS[p.kind];
    if (!f) continue;
    const g = p.rot || p.scale || p.y ? group(S, 0, 0, 0, 0) : S;
    let pp = p;
    if (p.rot || p.scale || p.y) { g.position.set(p.x || 0, p.y || 0, p.z || 0); g.rotation.y = rad(p.rot); if (p.scale) g.scale.setScalar(p.scale); pp = { ...p, x: 0, z: 0 }; }
    const f0 = fruits.length;
    const out = f(g, pp, rng(Math.floor((p.x || 0) * 31 + (p.z || 0) * 17) + 5), { H, density, fruits });
    if (out && out.sails) sails.push(out.sails);
    if (p.rot || p.scale) for (let i = f0; i < fruits.length; i++) {
      const u = fruits[i]; const k = p.scale || 1; const c = Math.cos(rad(p.rot)); const sn = Math.sin(rad(p.rot));
      Object.assign(u, { x: p.x + k * (u.x * c + u.z * sn), z: p.z + k * (-u.x * sn + u.z * c), y: u.y * k });
    }
    if (p.kind === 'lamp') { lamps.push({ x: p.x, z: p.z }); const lg = out.glow; const m = new THREE.Mesh(kit.G.box(...lg.size), gl); m.position.set(lg.x, lg.y + lg.size[1] / 2, lg.z); S.add(m); }
  }
  H.updateMatrixWorld(true);
  // the camera's solids: every piece's own meshes as boxes in the stage's frame, read before they are merged (the merged
  // regions keep no piece apart); the ground, the grass and the scatter (added before k0) are no solids for the lens
  const sightBoxes = meshBoxes(S.children.slice(k0));
  bakeRegions(S, REGION_M, data.area);
  world.staticRoot.add(H);
  kit.setRoot(prevRoot);

  // fireflies (sky-life.js) and the lamps' night pools (ambience.js), in the stage's frame
  const bugs = [];
  for (const p of data.pieces) {
    if (SWARM.has(p.kind)) { if (p.list) for (const [x, z] of p.list) bugs.push(toStage(x, z)); else bugs.push(toStage(p.x, p.z)); }
    else if (p.kind === 'water') for (const [x1, z1, x2, z2] of p.rects) for (const x of [x1 - 0.6, x2 + 0.6]) bugs.push(toStage(x, (z1 + z2) / 2));
  }
  setSwarmSpots('yard', bugs);
  if (!Array.isArray(world.lamps)) world.lamps = [];
  for (const l of lamps) { const s = toStage(l.x, l.z); world.lamps.push({ x: s.x, z: s.z, y: 2, ground: 0, kind: 'street' }); }

  // the swing (its own rig: it sways)
  const sw = data.pieces.find((p) => p.kind === 'swing');
  const t0 = world.staticRoot.children.length; // (the swing, the seesaw, the carousel: their frames are solids too)
  let stopSwing = () => {};
  let swingSeat = null;
  if (sw) { kit.setRoot(world.staticRoot); const s = toStage(sw.x, sw.z); swingSeat = buildSwing(world, 0, s.x, s.z, rad(sw.rot) + YARD.ROT); kit.setRoot(prevRoot); stopSwing = startSwings([swingSeat]); }
  // the seesaw and the wooden-horse carousel (the game's toys.js, as homestead/index.js builds them); what rides them
  // (Nana's body) sets `occ` on the seats: the beam tips and the carousel turns only while ridden
  const ss = data.pieces.find((p) => p.kind === 'seesaw'); const cs = data.pieces.find((p) => p.kind === 'carousel');
  kit.setRoot(world.staticRoot);
  const rigs = [ss && buildSeesaw(0, ...Object.values(toStage(ss.x, ss.z)), rad(ss.rot) + YARD.ROT), cs && buildCarousel(0, ...Object.values(toStage(cs.x, cs.z)), rad(cs.rot) + YARD.ROT)].filter(Boolean);
  kit.setRoot(prevRoot);
  { const toyParts = world.staticRoot.children.slice(t0); for (const o of toyParts) o.updateMatrixWorld(true); sightBoxes.push(...meshBoxes(toyParts)); }
  const stopToys = startToys(rigs, [], () => null, () => null);
  const toys = makeToys(swingSeat, rigs);
  const stopAll = () => { stopSwing(); stopToys(); };

  // the yard's animals (game-data homestead.animals) but the coop's hens (the stage's, in the game's look)
  const animalObst = solids.filter((s) => !s.water).map((s) => {
    if (!s.rect) { const c = toStage(s.x, s.z); return { x: c.x, z: c.z, r: s.r }; }
    const a = toStage(s.rect[0], s.rect[1]); const b = toStage(s.rect[2], s.rect[3]);
    return { rect: [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)] };
  });
  const animals = [];
  for (const a of data.animals || []) {
    if (skipHens && a.species === 'chicken' && a.area[0] > -25 && a.area[1] > 5) continue;
    const [x1, z1, x2, z2] = a.area; const p = toStage(x1, z1); const q = toStage(x2, z2);
    const X1 = Math.min(p.x, q.x); const Z1 = Math.min(p.z, q.z); const X2 = Math.max(p.x, q.x); const Z2 = Math.max(p.z, q.z);
    const sp = world.addSpace(X1, Z1, X2, Z2, a.water ? WATER_Y : 0, animalObst);
    for (let i = 0; i < a.n; i++) {
      const x = X1 + 1 + ((i * 7.3) % Math.max(1, X2 - X1 - 2)); const z = Z1 + 1 + ((i * 3.7) % Math.max(1, Z2 - Z1 - 2));
      const an = world.spawnAnimal(a.species, a.scale || 1, sp, x, z);
      if (an) animals.push(an);
    }
  }
  linkYoung(animals);
  const parts = buildParts(data, H, rng(3));
  if (sails[0]) { sails[0].userData.base = { pos: sails[0].position.clone(), rot: sails[0].rotation.clone() }; parts.windmill_sails = sails[0]; }
  const crops = buildCrops({ data, H, density, fruits });
  return { H, parts, crops, animals, lamps, stopSwing: stopAll, toStage, toys, animalObst, sightBoxes };
}
