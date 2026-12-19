// Views of the home for the lab and the contact sheets (home-lab.html?view=…, ?sheet=home, scripts/snap-home.js).
// A view: where Nana is and what she does, the hour, and the camera (a fixed point, or one of a spot's camera points).
import * as THREE from 'three';
import { preferClip } from '../act-map.js';
import { CLIPS } from '../nana/clips.js';

export const VIEWS = {
  wide: { label: 'nhà, toàn cảnh', spot: 'porch_rocker', clip: 'sit_rock', cam: [15, 10, 19], look: [-1, 0.5, -3] },
  back: { label: 'nhà, phía sau (đồi)', spot: 'hillTop', clip: 'look_around', cam: [-12, 9, -22], look: [0, 0.5, -4] },
  kitchen: { label: 'bếp (nấu)', spot: 'stove', clip: 'stir', cam: 'stove:0', prop: 'ladle' },
  kitchen34: { label: 'bếp, góc nghiêng', spot: 'stove', clip: 'stir', cam: 'stove:2', prop: 'ladle' },
  sink: { label: 'chậu rửa', spot: 'sink', clip: 'wash', cam: 'sink:0' },
  table: { label: 'bàn ăn (trà)', spot: 'table', clip: 'sit_tea', cam: 'table:1' },
  craft: { label: 'góc làm đồ', spot: 'workbench', clip: 'knead', cam: 'workbench:0' },
  sewing: { label: 'bàn may', spot: 'sewing', clip: 'sew', cam: 'sewing:0' },
  desk: { label: 'bàn viết (qua cửa sổ sau)', spot: 'desk', clip: 'sit_write', cam: 'desk:0' },
  reading: { label: 'ghế bành (đọc)', spot: 'armchair', clip: 'sit_read', cam: 'armchair:1' },
  window: { label: 'cửa sổ ngồi (qua kính)', spot: 'window', clip: 'sit_tea', cam: 'window:0' },
  bed: { label: 'giường (ngủ)', spot: 'bed', clip: 'sleep', cam: 'bed:1' },
  inside: { label: 'trong phòng, nhìn ngang', spot: 'table', clip: 'sit_tea', cam: [5.0, 1.9, -4.4], look: [-3, 0.8, -3.2] },
  porch: { label: 'hiên (ghế đu)', spot: 'porch_rocker', clip: 'sit_rock', cam: 'porch_rocker:1' },
  garden: { label: 'vườn rau', spot: 'bed_3', clip: 'water', cam: [-4.2, 3.4, 13.6], look: [-9.2, 0.3, 7.4], prop: 'watering_can' },
  coop: { label: 'chuồng gà (cho ăn)', spot: 'feedBin', clip: 'feed_hens', cam: [7.4, 2.4, 1.3], look: [10.2, 0.4, 7.0] },
  pond: { label: 'ao + cầu', spot: 'bridge', clip: 'fish', cam: [6, 2.4, 9], look: [10, 0.3, 13.8] },
  swing: { label: 'xích đu cây lớn', spot: 'swing', clip: 'sway', cam: [-5.4, 2.2, -6.6], look: [-8.6, 1, -10.8] },
};

// the contact sheet: house at four hours, then the places (≤ 1600 px wide)
export const SHEET_HOME = [
  ['wide', 8], ['wide', 16.5], ['wide', 18.7], ['wide', 22.5],
  ['kitchen', 8], ['kitchen34', 19.5], ['craft', 10], ['sewing', 15],
  ['garden', 9], ['coop', 8.5], ['porch', 17], ['porch', 20.5],
  ['inside', 20], ['reading', 21], ['desk', 10], ['bed', 22.5],
  ['window', 16], ['table', 7.5], ['pond', 11], ['back', 17.5],
];

// puts Nana at the view's spot doing its motion (instantly), sets the hour; returns { camera, target }
export function placeView(stage, view, { hour = null, aspect = 16 / 9, at = 0.45 } = {}) {
  const v = typeof view === 'string' ? VIEWS[view] : view;
  if (!v) throw new Error(`no view "${view}"`);
  if (hour != null) stage.setTimeOfDay(hour, { instant: true });
  const nana = stage.nana;
  nana.stopWalk();
  const s = stage.spots[v.spot];
  nana.position.set(s.x, s.y || 0, s.z);
  nana.heading = s.facing || 0;
  nana.atSpot = v.spot;
  nana.hold(v.prop || null);
  const clip = preferClip(v.clip || 'idle', nana.useLibrary);
  nana.play(clip, { fade: 0 });
  const n = Math.round(at * (CLIPS[clip]?.dur || 2) * 30);
  for (let i = 0; i < Math.max(n, 3); i += 1) stage.update(1 / 30);
  nana.model.face.blinking = false; nana.model.face.refresh?.();
  let pos; let look;
  if (typeof v.cam === 'string') {
    const [sp, k] = v.cam.split(':');
    const cams = stage.cams(sp);
    const c = cams[Math.min(cams.length - 1, Number(k) || 0)];
    pos = c.pos; look = c.look;
  } else { pos = v.cam; look = v.look; }
  const camera = new THREE.PerspectiveCamera(v.fov || (typeof v.cam === 'string' ? 42 : 40), aspect, 0.05, 260);
  camera.position.set(...pos);
  camera.lookAt(new THREE.Vector3(...look));
  camera.updateMatrixWorld(true);
  return { camera, target: null, label: v.label }; // (the walls cut away for Nana, the stage's default)
}
