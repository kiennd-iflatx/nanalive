// The night's pictures (stage-night): the strips of her going to bed and waking (home-lab.html?strip=bedtime,wake,
// 8 frames each, one run of the real home), and the night sheet (home-lab.html?sheet=night). The CPU sketches of the
// same: scripts/snap-home.js strip:bedtime,wake and night.
import * as THREE from 'three';

// she is asleep in her bed as she would be an hour after going to bed: lying, the blanket up, her hat on the
// nightstand, the lamps out, the cat on the bed's foot (pets: true), the house quiet
export function putToBed(stage, { pets = true, side = false } = {}) {
  const n = stage.nana; const bed = stage.spots.bed;
  n.stopWalk(); n.drive = null; n.bedTok += 1; n.bedRun = null;
  n.position.set(bed.x, bed.y, bed.z); n.heading = bed.facing; n.atSpot = 'bed'; n.hipShift.set(0, 0, 0);
  n.bed = { spot: 'bed', phase: 'in' };
  if (n.model.hat && stage.hooks['nightstand.hat']) { n.hatTo('nightstand.hat', { dur: 1e-3 }); n.update(0); }
  n.play(side ? 'sleep_side' : 'sleep', { fade: 0 });
  stage.setState('blanket', 1); stage.setState('lamps', 0); stage.setState('bedLamp', 0); stage.setState('curtains', 1);
  stage.night?.settle();
  for (let i = 0; i < 20; i += 1) stage.update(1 / 30);
  if (pets && stage.animals) {
    const c = stage.animals.cat; const t = stage.animals.bed?.top?.();
    if (t) { c.points = []; c.object3d.position.set(t.x, t.y, t.z); c.perch = () => stage.animals.bed.top().y; c.object3d.rotation.y = stage.animals.bed.facing; c.rest(1e9, true); c.hold = true; c.toBed = false; c.lie = 1; }
  }
  for (let i = 0; i < 10; i += 1) stage.update(1 / 30);
}

// she sits on the bed's edge, where she starts going to bed (standing in front of it first: walkTo('bed') ends there)
export function atBedEdge(stage) {
  const n = stage.nana; const bed = stage.spots.bed; const e = stage.spots[bed.sitAt]; const d = 0.184;
  n.stopWalk(); n.drive = null; n.bedTok += 1; n.bed = null;
  if (n.hatAt !== 'head') { n.hatTo('head', { dur: 1e-3 }); n.update(0); }
  // (as walkTo('bed') leaves her: her place the bed's spot, her body in front of its edge)
  n.heading = e.facing || 0; n.position.set(e.x, 0, e.z); n.hipShift.set(0, 0, d); n.placeAt(bed.x, bed.z); n.atSpot = 'bed';
  n.play('idle', { fade: 0 });
  stage.setState('blanket', 'made'); stage.setState('lamps', 'auto'); stage.setState('bedLamp', 'auto'); stage.setState('curtains', 1);
  stage.night?.settle();
}

const V3 = (a) => new THREE.Vector3(...a);
// the strips: what starts the run, the hour, the camera, the 8 moments (s from the start of the act)
export const NIGHT_STRIPS = {
  bedtime: { label: 'đi ngủ', hour: 22.2, cam: [4.05, 1.3, -4.6], look: [5.2, 0.62, -6.25],
    before: (stage) => atBedEdge(stage), start: (stage) => stage.nana.actor.act('sleep'),
    times: [0.5, 2.3, 4.3, 5.3, 5.8, 7.8, 9.6, 11.5], tags: ['ngồi xuống mép giường', 'bật đèn ngủ', 'cởi mũ', 'đặt mũ lên tủ', 'tắt đèn', 'xoay người nằm', 'kéo chăn', 'ngủ'] },
  wake: { label: 'thức dậy', hour: 5.4, cam: [4.05, 1.3, -4.6], look: [5.2, 0.62, -6.25],
    before: (stage) => putToBed(stage, { pets: true }), start: (stage) => stage.nana.actor.act('home_wake'),
    times: [0.4, 2.5, 5.5, 8.2, 9.6, 11.0, 12.0, 12.9], tags: ['đẩy chăn', 'ngồi dậy ra mép', 'vươn vai', 'bật đèn ngủ', 'lấy mũ trên tủ', 'đội mũ', 'đã đội mũ', 'đứng lên'] },
};

// Runs a strip on the stage: the stage is set up, the act started, the frames run (30 a second, the promise steps let
// through between them); at each moment frame(i, camera, tag) is called (to draw the cell).
export async function runNightStrip(stage, name, frame, { aspect = 16 / 9 } = {}) {
  const S = NIGHT_STRIPS[name];
  if (!S) throw new Error(`no night strip "${name}": ${Object.keys(NIGHT_STRIPS).join(' ')}`);
  stage.setTimeOfDay(S.hour, { instant: true });
  stage.setWeather?.({ kind: 'clear', wind: 0.1, cover: 0, wet: 0, instant: true });
  S.before(stage);
  const camera = new THREE.PerspectiveCamera(42, aspect, 0.05, 260);
  camera.position.copy(V3(S.cam)); camera.lookAt(V3(S.look)); camera.updateMatrixWorld(true);
  const flush = async () => { for (let k = 0; k < 8; k += 1) await null; };
  S.start(stage);
  const DT = 1 / 30; let t = 0;
  for (const [i, at] of S.times.entries()) {
    while (t < at - 1e-6) { await flush(); stage.update(DT); t += DT; }
    stage.nana.model.face.blinking = false; stage.nana.model.face.refresh();
    await frame(i, camera, `${S.label}: ${S.tags[i]} (${at.toFixed(1)} s)`);
  }
}

// The night sheet: 8 cells (≤ 1600 px wide): asleep with the moon on her pillow, through the back window, the cat on
// the bed, the dark room with the moonlight, going to bed by the lamp, fireflies outside the bedroom window, the
// curtains drawn, the house and the moon.
export const SHEET_NIGHT = [
  { label: 'ngủ, trăng trên gối (cận mặt)', hour: 23.5, set: (s) => putToBed(s), cam: 'bed:1' },
  { label: 'qua cửa sổ sau nhìn vào giường', hour: 23.5, set: (s) => putToBed(s), cam: 'bed:0' },
  { label: 'mèo cuộn cuối giường', hour: 0.5, set: (s) => putToBed(s, { side: true }), cam: 'bed:2' },
  { label: 'phòng tối, vệt trăng', hour: 23, set: (s) => putToBed(s), cam: [2.6, 1.95, -3.7], look: [5.0, 0.45, -6.5] },
  { label: 'ngồi mép giường, đèn ngủ', hour: 22, set: (s) => { atBedEdge(s); const n = s.nana; const e = s.spots.bedSideSpot; n.play('sit_bed', { fade: 0 }); n.position.set(e.x, e.y, e.z); n.hipShift.set(0, 0, 0); n.placeAt(s.spots.bed.x, s.spots.bed.z); n.bed = { spot: 'bed', phase: 'edge' }; s.setState('bedLamp', 1); s.setState('lamps', 0); }, cam: [4.15, 1.25, -4.75], look: [5.2, 0.6, -6.1] },
  { label: 'đom đóm ngoài cửa sổ đầu giường', hour: 23, set: (s) => putToBed(s), cam: [4.0, 0.95, -5.4], look: [6.4, 1.35, -6.5] },
  { label: 'rèm đã kéo (cửa sổ trước)', hour: 22.5, set: (s) => { putToBed(s, { pets: false }); }, cam: [-3.4, 1.4, -2.6], look: [-3.4, 1.15, 0] },
  { label: 'nhà và trăng', hour: 23.5, set: (s) => putToBed(s, { pets: false }), cam: [-7, 1.8, -21], look: [9, 12.5, -2.5], fov: 60, cut: false },
];

// one cell: the stage set up and the camera (a spot's camera point 'spot:i' or a fixed one)
export function placeNight(stage, item, { aspect = 16 / 9 } = {}) {
  stage.setTimeOfDay(item.hour, { instant: true });
  stage.setWeather?.({ kind: 'clear', wind: 0.1, cover: 0, wet: 0, instant: true });
  item.set(stage);
  for (let i = 0; i < 6; i += 1) stage.update(1 / 30);
  stage.night?.settle();
  stage.nana.model.face.blinking = false; stage.nana.model.face.refresh();
  let pos; let look;
  if (typeof item.cam === 'string') { const [sp, k] = item.cam.split(':'); const c = stage.cams(sp)[Number(k) || 0]; pos = c.pos; look = c.look; } else { pos = item.cam; look = item.look; }
  const camera = new THREE.PerspectiveCamera(item.fov || 42, aspect, 0.05, 260);
  camera.position.set(...pos); camera.lookAt(V3(look)); camera.updateMatrixWorld(true);
  return { camera, label: item.label, cut: item.cut !== false };
}
