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
    // (only when within 90° of her body's way: in some library clips the head bone's axis turns round, and the test
    // run's sheet showed her back where the head said three-quarter front)
    const body = toGameHeading(nana.heading);
    // (a glance at the hens, the cat, the camera (stage motion: nana.glance, head ≤ 50°, 1.4–2.8 s) is no turn of hers:
    // her facing stays her body's way, no orbit and no cut for it)
    if (nana.glance) heading = body;
    else if (Math.hypot(f.x, f.z) > 0.2) { const hh = Math.atan2(-f.z, f.x); heading = Math.abs(Math.atan2(Math.sin(hh - body), Math.cos(hh - body))) < HALF_PI ? hh : body; }
    var faceDir = { x: f.x, y: f.y, z: f.z }; // (bent over her work her face looks down: the camera sees her face from in front of it, not her cap)
  }
  // the long thing in her hands (a rod, a broom, a shovel) as segments: the camera keeps it off her face (core.js propHides)
  const prop = [], tools = [];
  for (const hand of ['Right', 'Left']) {
    const mesh = m.props && m.props.mesh ? m.props.mesh(hand) : null;
    if (!mesh || !mesh.visible || !mesh.geometry) continue;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox; const ext = ['x', 'y', 'z'].map((a) => b.max[a] - b.min[a]); const ax = ext.indexOf(Math.max(...ext));
    const A = ['x', 'y', 'z'].map((a, i) => (i === ax ? b.min[a] : (b.min[a] + b.max[a]) / 2)); const B = ['x', 'y', 'z'].map((a, i) => (i === ax ? b.max[a] : (b.min[a] + b.max[a]) / 2));
    const a = pt(v.set(...A).applyMatrix4(mesh.matrixWorld)); const e = pt(c.set(...B).applyMatrix4(mesh.matrixWorld));
    if (Math.hypot(a.x - e.x, a.y - e.y, a.z - e.z) >= 0.8) prop.push({ a, b: e });
    // (follow-up 20/12: the watering insert's lens at the can, the can filled the picture) every thing in her hands as a ball
    // (its box's centre, half its diagonal): an insert keeps its distance from it and never has it before her body (core.js insertSees)
    if (/diary_pen$/.test(mesh.name)) continue; // (a thin pen upright in her fist hides nothing: no room kept for it)
    const ctr = pt(v.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2).applyMatrix4(mesh.matrixWorld));
    tools.push({ ...ctr, r: 0.5 * Math.hypot(...ext) * (mesh.matrixWorld.getMaxScaleOnAxis() || 1) });
  }
  return { ...(box ? { box } : {}), hands, ...(prop.length ? { prop } : {}), ...(tools.length ? { tools } : {}), ...(head ? { head } : {}), ...(faceDir ? { faceDir } : {}), ...(heading != null ? { heading, walkHeading: toGameHeading(nana.heading) } : {}) };
}

/**
 * The rooms' work sets (one place of several spots she moves between: the kitchen's stove, counter, sink and table):
 * the camera films a set as one scene (core.js: a held master wide while she moves between its spots).
 */
export const SETS = Object.freeze({ kitchen: ['stove', 'counter', 'sink', 'diningTable'] });
const SET_MARGIN = 0.9;
/** The set she is in (and, walking, the set her walk ends in too): { name, box, pts: [{ x, z, facing }] } or null. */
export function setOf(stage, p, end = null) {
  for (const [name, ids] of Object.entries(SETS)) {
    const pts = ids.map((id) => stage.spots && stage.spots[id]).filter(Boolean).map((s) => ({ x: s.x, z: s.z, facing: s.facing ?? null }));
    if (pts.length < 2) continue;
    const box = { x0: Math.min(...pts.map((q) => q.x)) - SET_MARGIN, x1: Math.max(...pts.map((q) => q.x)) + SET_MARGIN, z0: Math.min(...pts.map((q) => q.z)) - SET_MARGIN, z1: Math.max(...pts.map((q) => q.z)) + SET_MARGIN };
    const inB = (q) => q.x > box.x0 && q.x < box.x1 && q.z > box.z0 && q.z < box.z1;
    if (inB(p) && (!end || inB(end))) return { name, box, pts };
  }
  return null;
}

export function insideHouse(house, x, z) { return !!house && x > house.x0 && x < house.x1 && z > house.z0 && z < house.z1; }

/** The director's state from the stage. act: the brain's act now (or null); talking: a line is showing. */
/** The night home's own pictures (asleep): the house with its lit windows, the sky over it, the yard, the coop, the pond; rain on the roof when it rains. */
export function nightFrames(data, weather = 'clear', spots = null) {
  const h = data && data.house; if (!h) return [];
  const item = (id) => { const a = ((data.items || []).find((i) => i.id === id) || {}).at; const sp = spots && spots[id]; return a || (sp ? [sp.x, sp.z] : null); }; // (the yard's own things are not in the page's items: its spots)
  const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, r = h.ridge || 4.4, W = h.wallH || 2.7, hold = [30, 60], free = true, drift = 1, outside = true; // (drift: a slow sideways glide of the lens over the hold) // (free: the night pictures look AT the house: its walls are no cover)
  const out = [
    { key: 'houseFront', at: { x: cx, y: 1.6, z: cz }, look: { x: cx, y: 2.2, z: cz }, pts: [{ x: h.x0, y: 0.3, z: h.z1 }, { x: h.x1, y: 0.3, z: h.z1 }, { x: cx, y: r, z: cz }], dist: [16, 22], heights: [1.8, 3.2], fov: 40, side: 0, sideK: 120, hold, free, drift, outside },
    { key: 'houseSide', at: { x: cx, y: 1.6, z: cz }, look: { x: cx, y: 2.2, z: cz }, pts: [{ x: h.x0, y: 0.3, z: h.z1 }, { x: h.x1, y: 0.3, z: h.z1 }, { x: cx, y: r, z: cz }], dist: [16, 22], heights: [1.8, 3.2], fov: 40, side: -Math.PI / 3, sideK: 120, hold, free, drift, outside },
  ];
  const spot = (key, id, d) => { const a = item(id); if (a) out.push({ key, at: { x: a[0], y: 1, z: a[1] }, pts: [{ x: a[0], y: 0.6, z: a[1] }], dist: d, heights: [1.4, 2], fov: 40, hold, free, drift, outside }); };
  spot('pond', 'pond', [7, 10]); // (the well and the yard beds read poorly from a low lens: dropped, 20/12)
  // the HIGH farm view (the Zoo game's own angle: from high and far over the yard, the whole farm, the house's lit
  // windows, the fireflies and the sky); the lens high outside: the stage keeps the roof and the walls (pose.cutAt)
  out.push({ ...farmHigh(data), hold: [60, 90], key: 'farmHigh' }); // (the whole farm from high: held longer than the low pictures)
  if (weather === 'rain') out.push({ key: 'roofRain', at: { x: cx, y: r - 0.6, z: cz }, look: { x: cx, y: r - 0.4, z: cz }, pts: [{ x: cx - 3, y: r - 1, z: h.z1 }, { x: cx + 3, y: r - 1, z: h.z1 }], dist: [8, 11], heights: [2.2, 2.6], fov: 40, side: 0, sideK: 120, hold, free, drift, outside }, { key: 'roofRain2', at: { x: cx, y: r - 0.6, z: cz }, look: { x: cx, y: r - 0.4, z: cz }, pts: [{ x: cx - 3, y: r - 1, z: h.z1 }, { x: cx + 3, y: r - 1, z: h.z1 }], dist: [8, 11], heights: [2.2, 2.6], fov: 40, side: 0.6, sideK: 120, hold, free, drift, outside });
  return out;
}

/**
 * The HIGH wide of the whole farm, like the Zoo game's camera: from high (14–19 m) and far (24–32 m), pitched down over
 * the yard, the house and its yard in the picture. Day: the establishing shot of a job / a part of the day / a weather
 * change / a walk / a lull (core.js highPick, 15–25 s); night: one of the night home's pictures.
 */
export function farmHigh(data) {
  const h = data && data.house; if (!h) return null;
  const cx = (h.x0 + h.x1) / 2;
  // (the yard before the house, from high over it: the house at most houseMax of the picture (its roof never over half
  // the frame: the owner's check of 37a9748), small at the top or out of it)
  return { key: 'farmHigh', high: true, at: { x: cx, y: 0, z: h.z1 + 7 }, look: { x: cx, y: 0, z: h.z1 + 7 },
    pts: [{ x: cx - 6, y: 0, z: h.z1 + 4 }, { x: cx + 6, y: 0, z: h.z1 + 4 }, { x: cx, y: 0, z: h.z1 + 11 }],
    dist: [11, 17], heights: [8, 12], fov: 44, hold: [15, 25], free: true, drift: 1, houseMax: 0.2 };
}
/** The DAY's whole-farm overview: higher and farther than farmHigh, the house, the yard and the paths in the picture, Nana small but findable (herMin), 20–30 s. */
export function farmOverview(data) {
  const h = data && data.house; if (!h) return null;
  const cx = (h.x0 + h.x1) / 2;
  return { key: 'farmOverview', high: true, at: { x: cx, y: 0, z: h.z1 + 9 }, look: { x: cx, y: 0, z: h.z1 + 9 },
    pts: [{ x: cx - 8, y: 0, z: h.z1 + 3 }, { x: cx + 8, y: 0, z: h.z1 + 3 }, { x: cx - 6, y: 0, z: h.z1 + 15 }, { x: cx + 6, y: 0, z: h.z1 + 15 }],
    dist: [18, 28], heights: [14, 20], fov: 46, hold: [20, 30], free: true, drift: 1, houseMax: 0.25, herMin: 0.012 };
}
// (dog ride) the run's next corner, at most 5 m ahead: a short way (not a long walk: no high farm shot), the tracking shots
const rideAhead = (p, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); const k = d > 5 ? 5 / d : 1; return { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k }; };
/**
 * A visitor (docs/VISITORS.md: a second body of the stage's Nana class) as one of the director's people: its place, the
 * director's heading, its height as framed, its head, box and hands (the same reading as hers), talking while its bubble shows.
 */
export function readPerson(body, id, { talking = false } = {}) {
  const p = body.position; const shape = stageShape(body);
  const h = shape.box ? shape.box.max.y - shape.box.min.y : 1.3;
  return { id: String(id), x: p.x, y: p.y, z: p.z, ...shape, heading: shape.heading != null ? shape.heading : toGameHeading(body.heading), height: Math.max(0.4, h), talking: !!talking, moving: !!body.walk };
}
export function readStageState({ stage, act = null, talking = false, clock = { day: 0, phase: 'morning' }, weather = 'clear', people = [] }) {
  const n = stage.nana; const p = n.position;
  const motion = n.motion || '';
  const lying = /^(sleep|lie_down|lie_in|pull_blanket)/.test(motion); // (in bed: lying down, turning over, the blanket pulled up)
  const sitting = /^sit|^fish|^sew|^knit|^ual_sit/.test(motion);
  const shape = stageShape(n);
  // her height as framed: her measured box (right standing, seated or lying), else the new Nana's 1.46 m
  const h = shape.box ? shape.box.max.y - shape.box.min.y : 1.46 * (sitting ? 0.76 : 1);
  const nana = {
    id: 'nana', x: p.x, y: p.y, z: p.z, heading: shape.heading != null ? shape.heading : toGameHeading(n.heading),
    height: Math.max(0.5, h),
    act: act || null, moving: !!n.walk || !!n.riding, riding: !!n.riding, talking: !!talking, lying, ...shape,
    // (the dog under her on the ride: the camera keeps it in the frame too, core.js rideTrack)
    ...(n.riding && stage.animals && stage.animals.dog ? { mount: pt(stage.animals.dog.object3d.position) } : {}),
    // where her walk goes (the corners of her path, then the goal): the camera of a walk sees her along it; on the dog's back
    // (owner 20/12) the dog's run is her walk: the director's walk shots (FOLLOW, the tracking wide) keep the two in frame
    ...(n.walk && Array.isArray(n.walk.points) ? { path: n.walk.points.map((q) => ({ x: q.x, z: q.z })) } : n.riding && Array.isArray(n.riding.points) && n.riding.points.length ? { path: [rideAhead(p, n.riding.points[0])] } : {}),
  };
  const house = stage.data && stage.data.house;
  const indoor = insideHouse(house, p.x, p.z);
  const spot = n.atSpot && stage.spots[n.atSpot];
  return {
    set: indoor ? setOf(stage, p, n.walk && Array.isArray(n.walk.points) && n.walk.points.length ? n.walk.points[n.walk.points.length - 1] : null) : null,
    nana, people: Array.isArray(people) ? people : [], place: indoor ? 'house' : 'yard', indoor, room: null, openAz: null, day: clock.day, phase: clock.phase,
    house: house ? { x0: house.x0, z0: house.z0, x1: house.x1, z1: house.z1, wallH: house.wallH, ridge: house.ridge, porch: house.porch || null } : null, // (indoors the camera stays near it: core.js indoorOut)
    nightFrames: lying ? nightFrames(stage.data, weather, stage.spots) : null, // (asleep: the director films the night home, not her face)
    highFrame: farmHigh(stage.data), overviewFrame: farmOverview(stage.data), weather, // (the game's high wide of the farm; a weather change opens on it)
    spotCams: spot && spot.cams ? spot.cams : null, // (the home's camera points for this spot: core.js tries them first on the stream)
    groundAt: typeof stage.heightAt === 'function' ? (x, z) => stage.heightAt(x, z) : null, // (the lens never under a slope)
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
  // the roofs as drawn (stage/src/home/build.js: the slopes with their 0.5 m eaves, the ridge, the chimney; the porch's
  // tilted roof), exact boxes; the wedge below is the fallback when the stage has no meshes (a bare data test)
  const roofBoxes = boxSight(stage, { only: /^roof$/ }), porchBoxes = boxSight(stage, { only: /^porchRoof$/ });
  const exactRoof = roofBoxes.count() > 0;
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
  // set: the room's walls round a camera inside are the set, not a cover (the house as a mass, core.js massOf); for the
  // cover rays they count (round 6: 148 of 157 covered samples at the night desk were the back wall beside the lens)
  return function blocked(from, to, set = false) {
    const n = stage.nana.position, T = { x: n.x, y: n.y + 0.8, z: n.z };
    const C = Math.hypot(from.x - n.x, from.z - n.z) >= Math.hypot(to.x - n.x, to.z - n.z) ? from : to;
    const camIn = inside(C), tgtIn = inside(T);
    // a ray into the picture (its far end away from her: the cover test), the camera inside: the room's walls are the set, not a cover
    const E = C === from ? to : from, intoPicture = Math.hypot(E.x - n.x, E.z - n.z) > 0.7;
    if (!(set && camIn && intoPicture)) for (const w of W) {
      const c = cross(w, from, to);
      if (!c || c.through || c.P.y < 0 || c.P.y > w.height) continue;
      if (camIn || tgtIn) { // cut away for this camera? (cutaway.js: crossed by the line camera → her head, not through an opening)
        const k = cross(w, C, T);
        if (k && !k.through && !(k.P.y > w.height + 0.1 && !(w.name === 'left' || w.name === 'right'))) continue;
      }
      return true;
    }
    const hi = C.y > h.wallH - 0.3, roofOff = (camIn && hi) || (tgtIn && hi) || (C.y > h.wallH + 0.2 && inside(C, -1.5)); // (as cutaway.js: an eye-level lens inside keeps its roof)
    const porchOff = (camIn || (tgtIn && C.y > h.wallH - 0.3) || (C.y > h.wallH + 0.2 && inside(C, -1.5))) && C.y > h.wallH;
    if (roofOff && (porchOff || !p)) return false;
    if (exactRoof) return (!roofOff && roofBoxes.seg(from, to)) || (!!p && !porchOff && porchBoxes.seg(from, to));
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

/**
 * The director's sight on the new stage (the page's, app/src/main-v2.js, and the tests'): every box of the home and the
 * yard exactly (boxSight: the items, the porch, the yard's pieces put under the home's root) and the walls and roofs as
 * the stage cuts them for each camera (houseBlocker).
 *   sight(from, to)   a thing between the lens and her point     sight.seg(a, b)   a thing on the segment
 *   sight.near(p, r)  a thing within r of p (the lens in a thing) sight.house / sight.walls   the house alone
 */
export function stageSight(stage) {
  const houseBlocked = houseBlocker(stage), boxesBlocked = boxSight(stage);
  // (the house's shell as solids for the lens, cut away or not: a lens in a wall or in the roof's slab, or at it, is no
  // picture even where the stage sinks that wall for this camera)
  const shell = boxSight(stage, { only: /^(wall:|roof$|porchRoof$)/ });
  const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.7071, 0, 0.7071], [0.7071, 0, -0.7071]];
  const sight = (from, to) => houseBlocked(from, to) || boxesBlocked(from, to);
  sight.seg = (a, b) => houseBlocked(a, b) || boxesBlocked.seg(a, b);
  // (a wall at the lens: a short line through it across the wall, as the stage cuts the walls for this camera)
  sight.near = (p, r) => boxesBlocked.near(p, r) || shell.near(p, r) || AXES.some(([x, y, z]) => houseBlocked({ x: p.x + x * r, y: p.y + y * r, z: p.z + z * r }, { x: p.x - x * r, y: p.y - y * r, z: p.z - z * r }));
  // (the house alone: its walls and roofs as a mass before her in a wide picture, core.js massOf)
  sight.house = (a, b) => houseBlocked(a, b, true);
  sight.walls = (a, b) => houseBlocked(a, b); // (QA: the cover's share that is the house, core.js measure)
  sight.boxes = boxesBlocked;
  return sight;
}

/** The pieces the director's grid folds (its scene sight): the home's items and the porch (deck, posts, rails), not the walls and roofs (houseBlocker). */
export function sightRoot(stage) {
  const porch = stage.home && stage.home.root && stage.home.root.getObjectByName ? stage.home.root.getObjectByName('porch') : null;
  return { traverse(fn) { for (const it of Object.values((stage.home && stage.home.items) || {})) it.group.traverse(fn); if (porch) porch.traverse(fn); } };
}

/**
 * The new stage's sight, exact: every box the home is built of (stage/src/nana/model.js bake: 24 corners per box, in
 * order) as an oriented box in the world, in a 1 m grid on the ground; the walls and the roofs are houseBlocker's. Read
 * again when the drawn set changes (a crop grows, the snow caps show, a part of a project appears). No three: the
 * meshes' own arrays and matrices.
 *   blocked(from, to)  a thing between the lens (from) and her point (to): the first 0.15 m at her end untested, a thing
 *                      that holds her point (the bed she lies in, the chair she sits on) is no cover of it
 *   blocked.seg(a, b)  any thing on the segment (the picture's cover rays)
 *   blocked.near(p, r) a thing within r of p (the lens in a thing)
 */
export function boxSight(stage, { skip = /^(wall:|roof|porchRoof)/, only = null } = {}) {
  const root = stage.home && stage.home.root;
  let boxes = [], cells = new Map(), sig = -1, stamp = 0;
  const CELL = 1, key = (i, k) => (i + 2048) * 4096 + (k + 2048);
  // only: the boxes of the groups so named, shown or not (the roofs: the stage hides them for its own camera, the
  // director asks for other camera points; houseBlocker decides when they count)
  const shown = only
    ? (o) => { for (let q = o; q && q !== root; q = q.parent) if (q.name && only.test(q.name)) return true; return false; }
    : (o) => { for (let q = o; q && q !== root; q = q.parent) if (q.visible === false || (q.name && skip.test(q.name))) return false; return true; };
  const nameOf = (m) => { const n = []; for (let q = m; q && q !== root; q = q.parent) if (q.name) n.unshift(q.name); return n.join('/'); }; // (QA: the groups it is in)
  function meshes() { const list = []; if (root) root.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position && shown(o)) list.push(o); }); return list; }
  function rebuild(list) {
    boxes = []; cells = new Map();
    const c = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (const m of list) {
      m.updateWorldMatrix(true, false);
      const e = m.matrixWorld.elements, a = m.geometry.attributes.position.array, n = a.length / 3;
      if (n % 24) continue; // (not baked boxes)
      for (let b = 0; b < n; b += 24) {
        // the box's 8 corners (a box is 6 faces of 4 corners), in the world
        const pts = [];
        for (let v = b; v < b + 24; v += 1) {
          const x = a[v * 3], y = a[v * 3 + 1], z = a[v * 3 + 2];
          const p = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
          if (!pts.some((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-4)) pts.push(p);
        }
        if (pts.length !== 8) continue;
        const o = pts[0], vs = pts.slice(1).map((q) => [q[0] - o[0], q[1] - o[1], q[2] - o[2]]).sort((u, w) => Math.hypot(...u) - Math.hypot(...w));
        const ax = [];
        for (const v of vs) { const l = Math.hypot(...v); if (l < 1e-6) continue; if (ax.every((u) => Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * l) < 0.02)) ax.push(v); if (ax.length === 3) break; }
        if (ax.length !== 3) continue;
        const ctr = [o[0] + (ax[0][0] + ax[1][0] + ax[2][0]) / 2, o[1] + (ax[0][1] + ax[1][1] + ax[2][1]) / 2, o[2] + (ax[0][2] + ax[1][2] + ax[2][2]) / 2];
        const half = ax.map((u) => Math.hypot(...u) / 2), U = ax.map((u, i) => u.map((x) => x / (2 * half[i])));
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
        if (x1 - x0 > 24 || z1 - z0 > 24) continue; // (a ground plane is no blocker)
        const box = { c: ctr, u: U, h: half, s: 0, name: nameOf(m) };
        boxes.push(box);
        for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i += 1) for (let k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k += 1) {
          const kk = key(i, k); let l = cells.get(kk); if (!l) cells.set(kk, (l = [])); l.push(box);
        }
      }
    }
    c.length = 0;
  }
  let checkAt = 0;
  function fresh() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now < checkAt) return; checkAt = now + 1500;
    const list = meshes(), s = list.reduce((n, m) => n + m.id * 7 + m.geometry.attributes.position.count, list.length);
    if (s !== sig) { sig = s; rebuild(list); }
  }
  const local = (b, p) => { const d = [p.x - b.c[0], p.y - b.c[1], p.z - b.c[2]]; return b.u.map((u) => u[0] * d[0] + u[1] * d[1] + u[2] * d[2]); };
  const holds = (b, p, g = 0) => local(b, p).every((v, i) => Math.abs(v) <= b.h[i] + g);
  /** Does the segment p→q cross box b (slab test in the box's frame)? */
  function crosses(b, p, q) {
    const P = local(b, p), Q = local(b, q); let t0 = 0, t1 = 1;
    for (let i = 0; i < 3; i += 1) {
      const d = Q[i] - P[i], h = b.h[i];
      if (Math.abs(d) < 1e-9) { if (Math.abs(P[i]) > h) return false; continue; }
      let u = (-h - P[i]) / d, w = (h - P[i]) / d; if (u > w) [u, w] = [w, u];
      t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return false;
    }
    return true;
  }
  /** The boxes in the cells the segment's ground shadow passes (a 2D walk of the grid), each once. */
  function along(p, q, fn) {
    stamp += 1;
    let i = Math.floor(p.x / CELL), k = Math.floor(p.z / CELL); const i1 = Math.floor(q.x / CELL), k1 = Math.floor(q.z / CELL);
    const dx = q.x - p.x, dz = q.z - p.z, sx = Math.sign(dx), sz = Math.sign(dz);
    let tx = dx ? ((sx > 0 ? (i + 1) * CELL - p.x : p.x - i * CELL) / Math.abs(dx)) : Infinity, tz = dz ? ((sz > 0 ? (k + 1) * CELL - p.z : p.z - k * CELL) / Math.abs(dz)) : Infinity;
    const ddx = dx ? CELL / Math.abs(dx) : Infinity, ddz = dz ? CELL / Math.abs(dz) : Infinity;
    for (let guard = 0; guard < 400; guard += 1) {
      const l = cells.get(key(i, k));
      if (l) for (const b of l) { if (b.s === stamp) continue; b.s = stamp; if (fn(b)) return true; }
      if (i === i1 && k === k1) break;
      if (tx < tz) { tx += ddx; i += sx; } else { tz += ddz; k += sz; }
    }
    return false;
  }
  function blocked(from, to) {
    fresh();
    const len = Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z); if (len < 0.2) return false;
    const f = 0.15 / len, a = { x: to.x + (from.x - to.x) * f, y: to.y + (from.y - to.y) * f, z: to.z + (from.z - to.z) * f };
    return along(a, from, (b) => !holds(b, to, 0.02) && crosses(b, a, from));
  }
  blocked.seg = (p, q) => { fresh(); return along(p, q, (b) => crosses(b, p, q)); };
  blocked.near = (p, r) => {
    fresh(); stamp += 1;
    for (let i = Math.floor((p.x - r) / CELL); i <= Math.floor((p.x + r) / CELL); i += 1) for (let k = Math.floor((p.z - r) / CELL); k <= Math.floor((p.z + r) / CELL); k += 1) {
      const l = cells.get(key(i, k)); if (!l) continue;
      for (const b of l) {
        if (b.s === stamp) continue; b.s = stamp;
        const L = local(b, p), d = Math.hypot(...L.map((v, j) => Math.max(0, Math.abs(v) - b.h[j]))); if (d < r) return true;
      }
    }
    return false;
  };
  blocked.count = () => { fresh(); return boxes.length; };
  blocked.boxes = () => { fresh(); return boxes; }; // (QA: the oriented boxes { c, u, h } as read)
  return blocked;
}
