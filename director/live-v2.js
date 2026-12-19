/**
 * The director's input on the new stage (?stage=v2: ../stage, the new Nana in her new home): the same state shape as
 * ./live.js readGameState (+ the shape the app adds: box, hands, head, the face's heading), read from the stage.
 * No game code and no import of three (its classes come from the stage's own objects): testable in node from any folder
 * (app/test/stage-v2.test.js).
 *
 *   readStageState({ stage, act, talking, clock: { day, phase } })  -> { nana, people: [], place, indoor, room, openAz, day, phase, spotCams }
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
    spotCams: spot && spot.cams ? spot.cams : null, // (the home's camera points for this spot: not used by core.js yet)
  };
}
