// Views of the home for the lab and the contact sheets (home-lab.html?view=…, ?sheet=home, scripts/snap-home.js).
// A view: where Nana is and what she does, the hour, and the camera (a fixed point, or one of a spot's camera points).
import * as THREE from 'three';
import { preferClip } from '../act-map.js';
import { CLIPS } from '../nana/clips.js';
import { camAngle } from '../home/cams.js';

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
  // stage-life
  laundryWind: { label: 'dây phơi trong gió', spot: 'laundry', clip: 'look_around', cam: [-6.9, 1.8, 1.6], look: [-8.4, 1.1, -2.6], state: { laundry: 1 } },
  flowersDay: { label: 'bướm, luống hoa', spot: 'flowers', clip: 'water', prop: 'watering_can', cam: [-1.2, 1.4, 6.4], look: [-3.6, 0.5, 3.8] },
  kitchenSmoke: { label: 'khói bếp (nấu)', spot: 'porch', clip: 'idle', cam: [-9, 3.4, 9], look: [-4.2, 4.4, -6.4], state: { steam: 1 } },
  dogPorch: { label: 'chó nằm hiên', spot: 'porch_rocker', clip: 'sit_rock', cam: [-0.6, 1.5, 5.6], look: [-2.2, 0.4, 1.4], settle: 3, pets: 'dog' },
  catBed: { label: 'mèo nằm cạnh giường', spot: 'bed', clip: 'sleep', cam: 'bed:1', settle: 3, pets: 'cat' },
  gardenNight: { label: 'đom đóm, vườn đêm', spot: 'bed_3', clip: 'look_around', cam: [-4.2, 2.2, 13.6], look: [-9.2, 0.6, 7.4] },
  coopNight: { label: 'gà đã vào chuồng', spot: 'feedBin', clip: 'look_around', cam: [7.4, 2.4, 1.3], look: [10.2, 0.4, 7.0], settle: 30, pets: 'dog' },
  readCat: { label: 'đọc sách, mèo cạnh', spot: 'armchair', clip: 'sit_read', cam: 'armchair:1', settle: 3, pets: 'cat' },
  rainMed: { label: 'mưa, cận (Nana ngoài sân)', spot: 'yard', clip: 'look_around', cam: 'yard:0' },
  snowMed: { label: 'tuyết, cận (Nana ngoài sân)', spot: 'yard', clip: 'look_around', cam: 'yard:0' },
  pondNight: { label: 'ao đêm', spot: 'bridge', clip: 'sit_edge', cam: [6, 2.4, 9], look: [10, 0.3, 13.8] },
  // stage-season: the trees by season, the projects' things up close
  orchard: { label: 'cây ăn quả, vườn', spot: 'bed_1', clip: 'look_around', cam: [-5.2, 3.0, 7.6], look: [-12.6, 1.7, 0.2] },
  snowmanDone: { label: 'người tuyết (xong)', spot: 'snowman', clip: 'wave', cam: 'snowman:0', state: { snowman: 3 } },
  snowmanBuild: { label: 'đắp người tuyết', spot: 'snowman', clip: 'pick_fruit', cam: 'snowman:1', state: { snowman: 2 } },
  knitDesk: { label: 'đan khăn ở bàn viết', spot: 'desk', clip: 'sit_write', cam: [2.3, 1.55, -6.7], look: [0.8, 0.55, -7.9], state: { knit: 0.6 } },
  scarfDoor: { label: 'khăn len treo cạnh cửa', spot: 'room', clip: 'idle', cam: [0.1, 1.45, -2.4], look: [0.95, 1.05, -0.1], state: { knit: 1 } },
  hiveFrame: { label: 'tổ ong, khung mật', spot: 'beehiveView', clip: 'look_around', cam: [13.7, 1.35, 2.6], look: [12.6, 0.42, 0.75], state: { honey: 1 } },
  hiveJar: { label: 'rót mật vào hũ', spot: 'beehiveView', clip: 'look_around', cam: [13.7, 1.3, 2.6], look: [12.45, 0.38, 0.85], state: { honey: 2 } },
  honeyKitchen: { label: 'hũ mật trên bàn bếp', spot: 'counter', clip: 'idle', cam: [-2.4, 1.15, -5.5], look: [-2.95, 0.6, -6.75], state: { honey: 3 } },
  wheatRipe: { label: 'ruộng lúa chín', spot: 'wheatField', clip: 'look_around', cam: 'wheatField:0', state: { wheat: 1 } },
  wheatCut: { label: 'gặt xong, bó lúa', spot: 'wheatField', clip: 'look_around', cam: 'wheatField:1', state: { wheat: 2 } },
  sheavesLine: { label: 'phơi bó lúa', spot: 'laundry', clip: 'look_around', cam: [-6.3, 1.6, 0.6], look: [-8.4, 1.0, -2.6], state: { wheat: 3 } },
  flourDough: { label: 'bao bột, nhồi bột', spot: 'counter', clip: 'knead', cam: [-1.3, 1.3, -5.0], look: [-2.0, 0.5, -6.9], state: { flour: 2, bread: 1 } },
  breadTable: { label: 'ổ bánh mì trên bàn ăn', spot: 'table', clip: 'sit_tea', cam: [-1.75, 1.2, -2.0], look: [-2.95, 0.5, -2.95], state: { bread: 4 } },
  // stage-fix3: high angles with a roof right before the lens (they fade, roofs.js): home-lab.html?sheet=roofCoop,…
  roofCoop: { label: 'mái chuồng gà (máy cao, qua mái)', spot: 'coop', clip: 'feed_hens', prop: 'feed_scoop', cam: [12.6, 2.4, 9.6], look: [9.4, 0.9, 7.0] },
  roofCoopEave: { label: 'mái chuồng gà (máy sát mái)', spot: 'coop', clip: 'feed_hens', prop: 'feed_scoop', cam: [10.4, 2.05, 7.9], look: [9.4, 0.8, 6.8] },
  roofPorch: { label: 'mái hiên (máy cao trước hiên)', spot: 'porch_rocker', clip: 'sit_rock', cam: [2.4, 3.3, 3.0], look: [2.4, 0.8, 1.0] },
  roofWell: { label: 'mái giếng (máy sát mái)', spot: 'well', clip: 'well_crank', cam: [6.9, 2.3, 4.0], look: [6.2, 0.9, 5.9] },
};

// the contact sheet: house at four hours, then the places (≤ 1600 px wide)
export const SHEET_HOME = [
  ['wide', 8], ['wide', 16.5], ['wide', 18.7], ['wide', 22.5],
  ['kitchen', 8], ['kitchen34', 19.5], ['craft', 10], ['sewing', 15],
  ['garden', 9], ['coop', 8.5], ['porch', 17], ['porch', 20.5],
  ['inside', 20], ['reading', 21], ['desk', 10], ['bed', 22.5],
  ['window', 16], ['table', 7.5], ['pond', 11], ['back', 17.5],
];

// the weather and the yard's life (stage-life): rain, snow, wind, night with the animals, 2 close shots (≤ 1600 px)
export const SHEET_LIFE = [
  ['wide', 10, { kind: 'rain', intensity: 0.8, wind: 0.4 }], ['porch', 16, { kind: 'rain', intensity: 0.6, wind: 0.2 }], ['pond', 11, { kind: 'rain', intensity: 0.9, wind: 0.1 }], ['window', 15, { kind: 'rain', intensity: 0.7 }],
  ['wide', 11, { kind: 'snow', intensity: 0.8, wind: 0.2 }], ['garden', 10, { kind: 'snow', intensity: 0.6 }], ['coop', 9, { kind: 'snow', intensity: 0.5 }], ['back', 15, { kind: 'snow', intensity: 1, wind: 0.5 }],
  ['laundryWind', 11, { kind: 'clear', wind: 0.9 }], ['swing', 12, { kind: 'clear', wind: 0.8 }], ['flowersDay', 10, { kind: 'clear', wind: 0.1 }], ['kitchenSmoke', 18, { kind: 'clear', wind: 0.3 }],
  ['coop', 8.5, { kind: 'clear', event: 'feed_hens' }], ['dogPorch', 17], ['catBed', 22.5], ['gardenNight', 21.5],
  ['wide', 21.5], ['coopNight', 21], ['readCat', 20], ['pondNight', 22],
  ['rainMed', 14, { kind: 'rain', intensity: 0.85, wind: 0.3 }], ['snowMed', 10.5, { kind: 'snow', intensity: 0.85, wind: 0.2 }],
];

// the seasons (stage-season): the house and the orchard in each season, then the projects' things up close (≤ 1600 px)
// stage-fix1: the home's camera points (stage.cams) at each work spot, one cell each: the 3/4 front one (≤ 45°, else
// the first), Nana in the pose of the work there. home-lab.html?sheet=cams (GPU), scripts/snap-home.js cams (CPU).
const C = (spot, label, clip, prop, hour = 10) => [{ label: `${label} (${spot})`, spot, clip, prop, cam: `${spot}:front` }, hour];
export const SHEET_CAMS = [
  C('stove', 'bếp', 'stir', 'ladle'), C('kitchenCounter', 'thớt', 'chop_board', 'knife'), C('sink', 'chậu rửa', 'wash_dishes', 'plate'), C('table', 'bàn ăn', 'sit_tea', 'teacup'),
  C('desk', 'bàn viết', 'sit_write', 'diary_pen'), C('sewing', 'bàn may', 'knit', 'knitting'), C('bookshelf', 'kệ sách', 'read', 'book'), C('bed', 'giường', 'sleep', null, 22),
  C('coop', 'cho gà ăn', 'feed_hens', 'feed_scoop'), C('laundry', 'dây phơi', 'hang_laundry', 'cloth'), C('well', 'giếng', 'well_crank', null), C('bedCarrot', 'luống rau', 'pick_low', 'basket'),
  C('wheatField', 'ruộng lúa', 'reap', 'sickle'), C('jetty', 'cầu câu cá', 'fish', 'rod'), C('porch_rocker', 'ghế bập bênh', 'sit_rock', null), C('hillTop', 'đồi', 'idle', null, 17),
];
export const SHEET_SEASON = [
  ['wide', 10, { season: 'spring' }], ['wide', 10, { season: 'summer' }], ['wide', 10, { season: 'autumn' }], ['wide', 10, { season: 'winter', kind: 'snow', intensity: 0.3, cover: 0.9 }],
  ['orchard', 10, { season: 'spring' }], ['orchard', 10, { season: 'summer' }], ['orchard', 15, { season: 'autumn' }], ['orchard', 11, { season: 'winter' }],
  ['flowersDay', 10, { season: 'spring' }], ['flowersDay', 11, { season: 'summer' }], ['garden', 15, { season: 'autumn' }], ['swing', 11, { season: 'winter' }],
  ['snowmanBuild', 10, { season: 'winter', kind: 'snow', intensity: 0.4, cover: 0.9 }], ['snowmanDone', 11, { season: 'winter', kind: 'snow', intensity: 0.2, cover: 0.9 }], ['knitDesk', 20, { season: 'winter' }], ['scarfDoor', 16, { season: 'winter' }],
  ['hiveFrame', 10, { season: 'summer' }], ['hiveJar', 11, { season: 'summer' }], ['honeyKitchen', 17, { season: 'summer' }], ['wheatRipe', 10, { season: 'autumn' }],
  ['wheatCut', 11, { season: 'autumn' }], ['sheavesLine', 12, { season: 'autumn' }], ['flourDough', 9, { season: 'autumn' }], ['breadTable', 18, { season: 'autumn' }],
];
const SEASON_THINGS = ['snowman', 'knit', 'honey', 'wheat', 'flour', 'bread'];
export const SEASON_NAMES = { spring: 'xuân', summer: 'hạ', autumn: 'thu', winter: 'đông' };

// puts Nana at the view's spot doing its motion (instantly), sets the hour; returns { camera, target }
// extra: { kind, intensity, wind } a weather, { event } a yard event (stage-life sheets); the yard runs a few seconds;
// { season, state } (stage-season sheets): the season at once (its beds), then the states
export function placeView(stage, view, { hour = null, aspect = 16 / 9, at = 0.45, extra = null } = {}) {
  const v = typeof view === 'string' ? VIEWS[view] : view;
  if (!v) throw new Error(`no view "${view}"`);
  if (hour != null) stage.setTimeOfDay(hour, { instant: true });
  if (stage.setWeather) stage.setWeather({ kind: 'clear', wind: 0.15, cover: 0, wet: 0, ...(extra && extra.kind ? extra : {}), instant: true });
  const things = stage.home ? SEASON_THINGS.filter((k) => stage.home.parts[k]) : [];
  for (const [k, val] of Object.entries({ steam: 0, laundry: 0, ...Object.fromEntries(things.map((k) => [k, 0])) })) stage.setState(k, val);
  if (stage.setSeason && (extra?.season !== undefined || stage.season)) stage.setSeason(extra?.season ?? null, { instant: true, crops: !!extra?.season });
  for (const [k, val] of Object.entries({ ...(v.state || {}), ...(extra?.state || {}) })) stage.setState(k, val);
  const nana = stage.nana;
  nana.stopWalk();
  const s = stage.spots[v.spot];
  nana.position.set(s.x, s.y || 0, s.z);
  nana.heading = s.facing || 0;
  nana.atSpot = v.spot;
  nana.hold(v.prop || null);
  nana.model.props.settle(); // (stage-motion: in hand at once)
  const clip = preferClip(v.clip || 'idle', nana.useLibrary);
  nana.play(clip, { fade: 0 });
  const n = Math.round(at * (CLIPS[clip]?.dur || 2) * 30);
  for (let i = 0; i < Math.max(n, 3); i += 1) stage.update(1 / 30);
  // the yard lives on a while (the cat comes to her, the hens go in, the dog to its place); her pose is kept
  if (extra && extra.event && stage.event) stage.event(extra.event);
  if (v.pets && stage.animals) { // (the animals there at once, as they would be after a while)
    nana.update(0);
    if (v.pets === 'cat') { stage.event('pet'); stage.animals.arrive(stage.animals.cat); }
    if (v.pets === 'dog') stage.animals.dogHome();
  }
  const settle = v.settle || (extra && extra.event ? 2.5 : 0);
  for (let i = 0; i < settle * 30; i += 1) { stage.update(1 / 30); nana.position.set(s.x, s.y || 0, s.z); }
  nana.model.props.settle(); nana.model.face.blinking = false; nana.model.face.refresh?.();
  let pos; let look;
  if (typeof v.cam === 'string') {
    const [sp, k] = v.cam.split(':');
    const cams = stage.cams(sp);
    const front = k === 'front' ? cams.find((x) => x.shot !== 'WIDE' && Math.abs(camAngle(stage.spots[sp], x)) <= 45) : null;
    const c = front || cams[Math.min(cams.length - 1, Number(k) || 0)];
    pos = c.pos; look = c.look;
  } else { pos = v.cam; look = v.look; }
  const camera = new THREE.PerspectiveCamera(v.fov || (typeof v.cam === 'string' ? 42 : 40), aspect, 0.05, 260);
  camera.position.set(...pos);
  camera.lookAt(new THREE.Vector3(...look));
  camera.updateMatrixWorld(true);
  return { camera, target: null, label: v.label }; // (the walls cut away for Nana, the stage's default)
}
