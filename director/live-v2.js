/**
 * The director's input on the new stage (?stage=v2: ../stage, the new Nana in her new home): the same state shape as
 * ./live.js readGameState (+ the shape the app adds: box, hands, head, the face's heading), read from the stage.
 * No game code and no import of three (its classes come from the stage's own objects): testable in node from any folder
 * (app/test/stage-v2.test.js).
 *
 *   readStageState({ stage, act, talking, clock: { day, phase } })  -> { nana, people: [], place, indoor, room, openAz, day, phase, house, spotCams }
 *
 * Headings: the game's (and the director's) heading h walks along (cos h, -sin h); the stage's heading a faces
 * (sin a, cos a); h = a - π/2. Indoors: the walls between the camera and her are cut away (stage.render), so every side
 * of the house is open to the camera: room and openAz are null (core.js then refuses no side).
 */

export const HALF_PI = Math.PI / 2;
/** The stage's heading -> the director's. */
export const toGameHeading = (a) => Math.atan2(Math.sin(a - HALF_PI), Math.cos(a - HALF_PI));

const pt = (v) => ({ x: v.x, y: v.y, z: v.z });

/** Her shape as the camera frames her: the world box of her body (not what she holds), her hands, her head, her face's heading. */
export function stageShape(nana) {
  const m = nana.model;
  const V = nana.position.constructor; // (three's Vector3, the stage's own)
  const v = new V(); const c = new V();
  nana.object3d.updateMatrixWorld(true);
  const min = { x: Infinity, y: Infinity, z: Infinity }; const max = { x: -Infinity, y: -Infinity, z: -Infinity };
  for (const mesh of Object.values(m.parts || {})) {
    if (!mesh || mesh.visible === false || !mesh.geometry) continue;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox;
    for (let k = 0; k < 8; k += 1) {
      v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(mesh.matrixWorld);
      for (const a of ['x', 'y', 'z']) { if (v[a] < min[a]) min[a] = v[a]; if (v[a] > max[a]) max[a] = v[a]; }
    }
  }
  const box = Number.isFinite(min.x) ? { min, max } : null;
  const hands = ['LeftHand', 'RightHand'].filter((b) => m.bones[b]).map((b) => pt(m.bones[b].getWorldPosition(v)));
  let head = null; let heading;
  const hm = m.parts && m.parts.Head;
  if (hm) {
    if (!hm.geometry.boundingBox) hm.geometry.computeBoundingBox();
    const b = hm.geometry.boundingBox;
    c.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2).applyMatrix4(hm.matrixWorld);
    head = { ...pt(c), r: Math.max(b.max.x - b.min.x, b.max.y - b.min.y) * 0.5 * (hm.matrixWorld.getMaxScaleOnAxis() || 1) };
  }
  // where her face looks: the head bone's +z (an act turns her head without changing the walking heading)
  if (m.bones.Head) {
    const q = new (m.bones.Head.quaternion.constructor)();
    m.bones.Head.getWorldQuaternion(q);
    const f = v.set(0, 0, 1).applyQuaternion(q);
    if (Math.hypot(f.x, f.z) > 0.2) heading = Math.atan2(-f.z, f.x);
  }
  return { ...(box ? { box } : {}), hands, ...(head ? { head } : {}), ...(heading != null ? { heading, walkHeading: toGameHeading(nana.heading) } : {}) };
}

export function insideHouse(house, x, z) { return !!house && x > house.x0 && x < house.x1 && z > house.z0 && z < house.z1; }

/** The director's state from the stage. act: the brain's act now (or null); talking: a line is showing. */
export function readStageState({ stage, act = null, talking = false, clock = { day: 0, phase: 'morning' } }) {
  const n = stage.nana; const p = n.position;
  const motion = n.motion || '';
  const lying = /^sleep|lie_down/.test(motion);
  const sitting = /^sit|^fish|^sew|^knit|^ual_sit/.test(motion);
  const shape = stageShape(n);
  // her height as framed: her measured box (right standing, seated or lying), else the new Nana's 1.46 m
  const h = shape.box ? shape.box.max.y - shape.box.min.y : 1.46 * (sitting ? 0.76 : 1);
  const nana = {
    id: 'nana', x: p.x, y: p.y, z: p.z, heading: shape.heading != null ? shape.heading : toGameHeading(n.heading),
    height: Math.max(0.5, h),
    act: act || null, moving: !!n.walk, talking: !!talking, lying, ...shape,
  };
  const house = stage.data && stage.data.house;
  const indoor = insideHouse(house, p.x, p.z);
  const spot = n.atSpot && stage.spots[n.atSpot];
  return {
    nana, people: [], place: indoor ? 'house' : 'yard', indoor, room: null, openAz: null, day: clock.day, phase: clock.phase,
    house: house ? { x0: house.x0, z0: house.z0, x1: house.x1, z1: house.z1 } : null, // (indoors the camera stays near it: core.js indoorOut)
    spotCams: spot && spot.cams ? spot.cams : null, // (the home's camera points for this spot: core.js tries them first on the stream)
  };
}

/**
 * The house as the camera sees it (pure maths over the stage's walls: no three): does a wall, the roof or the porch
 * roof stand between `from` and `to`? The walls the stage cuts away for this camera (stage/src/home/cutaway.js: those
 * between the camera and her head, when the camera or she is inside) do not; the others do, but not through a window or
 * the door; the roof counts unless the stage hides it (camera inside or over the house). The camera is the end farther
 * from her (a sight ray from the lens to her, or a cover ray from the lens into the picture).
 * The director's sight = this OR the folded grid of the home's pieces (items, the porch with its posts and rails).
 */
export function houseBlocker(stage) {
  const h = stage.data && stage.data.house, walls = stage.home && stage.home.walls;
  if (!h || !walls) return () => false;
  const W = walls.map((w) => ({ name: w.name, axis: w.axis, nx: w.normal.x, nz: w.normal.z, px: w.pos.x, py: w.pos.y || 0, pz: w.pos.z, len: w.len, height: w.height, openings: w.openings || [] }));
  const inside = (q, m = 0) => q.x > h.x0 + m && q.x < h.x1 - m && q.z > h.z0 + m && q.z < h.z1 - m;
  const ridge = h.ridge || h.wallH + 1.5, zc = (h.z0 + h.z1) / 2, halfD = (h.z1 - h.z0) / 2 + 0.3;
  const roofTop = (x, z) => (x < h.x0 - 0.3 || x > h.x1 + 0.3 || Math.abs(z - zc) > halfD ? -Infinity : h.wallH + (ridge - h.wallH) * (1 - Math.abs(z - zc) / halfD));
  const p = h.porch;
  /** Where the segment a→b crosses wall w (or null), and whether it is through an opening. */
  function cross(w, a, b) {
    const da = (a.x - w.px) * w.nx + (a.z - w.pz) * w.nz, db = (b.x - w.px) * w.nx + (b.z - w.pz) * w.nz;
    if (da * db > 0 || Math.abs(da - db) < 1e-6) return null;
    const t = da / (da - db), P = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    const along = w.axis === 'x' ? P.x - w.px : P.z - w.pz;
    if (Math.abs(along) > w.len / 2 + 0.2) return null;
    const u = w.axis === 'x' ? P.x : P.z;
    const through = w.openings.some((o) => Math.abs(u - o.at) < o.w / 2 - 0.05 && P.y > (o.sill ?? 0) + 0.03 && P.y < (o.sill ?? 0) + o.h - 0.03);
    return { P, through };
  }
  return function blocked(from, to) {
    const n = stage.nana.position, T = { x: n.x, y: n.y + 0.8, z: n.z };
    const C = Math.hypot(from.x - n.x, from.z - n.z) >= Math.hypot(to.x - n.x, to.z - n.z) ? from : to;
    const camIn = inside(C), tgtIn = inside(T);
    // a ray into the picture (its far end away from her: the cover test), the camera inside: the room's walls are the set, not a cover
    const E = C === from ? to : from, intoPicture = Math.hypot(E.x - n.x, E.z - n.z) > 0.7;
    if (!(camIn && intoPicture)) for (const w of W) {
      const c = cross(w, from, to);
      if (!c || c.through || c.P.y < 0 || c.P.y > w.height) continue;
      if (camIn || tgtIn) { // cut away for this camera? (cutaway.js: crossed by the line camera → her head, not through an opening)
        const k = cross(w, C, T);
        if (k && !k.through && !(k.P.y > w.height + 0.1 && !(w.name === 'left' || w.name === 'right'))) continue;
      }
      return true;
    }
    const roofOff = camIn || (tgtIn && C.y > h.wallH - 0.3) || (C.y > h.wallH + 0.2 && inside(C, -1.5));
    const porchOff = (camIn || (tgtIn && C.y > h.wallH - 0.3) || (C.y > h.wallH + 0.2 && inside(C, -1.5))) && C.y > h.wallH;
    if (roofOff && (porchOff || !p)) return false;
    if (Math.max(from.y, to.y) < h.wallH - 0.3) return false;
    const len = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z), steps = Math.ceil(len / 0.2);
    for (let i = 1; i < steps; i += 1) {
      const k = i / steps, x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k, z = from.z + (to.z - from.z) * k;
      if (!roofOff && y >= h.wallH - 0.05 && y <= roofTop(x, z)) return true;
      if (p && !porchOff && y > h.wallH - 0.3 && y < h.wallH + 0.15 && x > p.x0 - 0.25 && x < p.x1 + 0.25 && z > p.z0 && z < p.z1 + 0.35) return true;
    }
    return false;
  };
}

/** The pieces the director's grid folds (its scene sight): the home's items and the porch (deck, posts, rails), not the walls and roofs (houseBlocker). */
export function sightRoot(stage) {
  const porch = stage.home && stage.home.root && stage.home.root.getObjectByName ? stage.home.root.getObjectByName('porch') : null;
  return { traverse(fn) { for (const it of Object.values((stage.home && stage.home.items) || {})) it.group.traverse(fn); if (porch) porch.traverse(fn); } };
}
