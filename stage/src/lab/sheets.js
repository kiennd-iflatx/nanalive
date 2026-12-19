// The contact sheets of NANA-V2-DEV §5 (each ≤ 1600 px wide) (Nana in 8 directions, 10+ faces, 12 motions), shared by the character lab
// (GPU: character-lab.html?sheet=turn|faces|clips|clips2|clips3|all) and the CPU sketch (scripts/snap.js).
import * as THREE from 'three';
import { CLIP_NAMES, CLIPS } from '../nana/clips.js';
import { FACES } from '../nana/faces.js';
import { UAL_PICK } from '../nana/ual.js';
import { preferClip } from '../act-map.js';

const TURN = ['trước', 'trước-trái', 'trái', 'sau-trái', 'sau', 'sau-phải', 'phải', 'trước-phải'];
const CLOSE = { dist: 2.5, camY: 1.12, camUp: 0.05, camYaw: 0, fov: 26 };

export const SHEETS = {
  turn: { cols: 4, cell: 360, items: TURN.map((label, i) => ({ label, clip: 'idle', heading: (i * Math.PI) / 4, camYaw: 0, t: 0 })) },
  faces: { cols: 5, cell: 300, items: Object.keys(FACES).map((f) => ({ label: f, face: f, clip: 'idle', t: 0, ...CLOSE })) },
  clips: { cols: 4, cell: 360, items: [
    ['idle', 0.3], ['walk', 0.0], ['sit_chair', 0.3, 'stool'], ['sleep', 0.3], ['stir', 0.3, 'stove'], ['sweep', 0.3], ['water', 0.4], ['pick_fruit', 0.32],
    ['feed_hens', 0.6], ['sit_read', 0.3, 'stool'], ['wave', 0.5], ['dance', 0.25]].map(([clip, t, set]) => ({ label: clip, clip, t, set, camYaw: 30 })) },
  // stage-polish: the new jobs' motions, two moments of the ones that change most (≤ 1600 px)
  clips2: { cols: 4, cell: 360, items: [
    ['knit', 0.3, 'stool', 'đan len'], ['knit_check', 0.5, 'stool', 'giơ khăn ngắm'], ['shovel_snow', 0.12, null, 'xúc tuyết: đẩy xẻng'], ['shovel_snow', 0.74, null, 'xúc tuyết: hất sang bên'],
    ['roll_snow', 0.1, null, 'lăn cầu tuyết'], ['roll_snow', 0.55, null, 'lăn cầu tuyết: đẩy tới'], ['pour_honey', 0.45, null, 'rót mật ong'], ['knead_dough', 0.05, null, 'nhào bột: đẩy'],
    ['knead_dough', 0.55, null, 'nhào bột: gấp'], ['reap', 0.05, null, 'gặt: nắm lúa'], ['reap', 0.4, null, 'gặt: đưa liềm'], ['bundle_wheat', 0.3, null, 'bó lúa'],
  ].map(([clip, t, set, label]) => ({ label, clip, t, ...(set ? { set } : {}), camYaw: 35 })) },
  // acts-kitchen: the kitchen and the chores (16 cells; the stove set where she works at it)
  clips3: { cols: 4, cell: 360, items: [
    ['chop_board', 0.3, null, 'thái rau', 'veg'], ['peel', 0.3, null, 'gọt vỏ', 'veg'], ['rinse', 0.3, null, 'vo gạo, rửa rau'], ['wash_dishes', 0.3, null, 'rửa bát'],
    ['stack_bowl', 0.6, null, 'úp bát'], ['season_taste', 0.65, null, 'nếm (thìa lên miệng)'], ['serve', 0.6, 'stove', 'múc ra bát', 'bowl'], ['carry_tray', 0.3, null, 'bê khay'],
    ['wipe', 0.3, null, 'lau bàn'], ['water_dipper', 0.75, null, 'tưới bằng gáo', 'bucket'], ['sweep_small', 0.3, null, 'quét nhà (chổi nhỏ)'], ['fold', 0.3, null, 'gấp quần áo'],
    ['hang_laundry', 0.72, null, 'phơi đồ (với lên dây)'], ['stoke_fire', 0.45, null, 'nhóm bếp (cho củi)'], ['blow_fire', 0.4, null, 'thổi lửa'], ['season_taste', 0.1, null, 'nêm (rắc gia vị)'],
  ].map(([clip, t, set, label, left]) => ({ label, clip, t, ...(set ? { set } : {}), ...(left ? { left } : {}), camYaw: 35 })) },
  ual: { cols: 5, cell: 300, items: Object.values(UAL_PICK).map((v) => ({ label: v.name, clip: v.name, t: 0.3, camYaw: 30 })) },
  all: { cols: 8, cell: 196, items: CLIP_NAMES.map((clip) => ({ label: clip, clip, t: 0.45, camYaw: 30 })) },
};

// Small sets for the cells and the lab (metres, Nana at the origin facing +z): a stool to sit on, a stove with a pot at
// chest height (hooks 'pot' = inside it, 'pot.handle'). -> { group, hooks }
export function sheetSet(name) {
  const group = new THREE.Group();
  const hooks = {};
  const mat = (c) => new THREE.MeshToonMaterial({ color: c });
  const box = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; group.add(m); return m; };
  if (name === 'stool') {
    box(0.36, 0.05, 0.32, 0x9a6a3e, 0, 0.215, -0.04);
    for (const [x, z] of [[-0.14, -0.16], [0.14, -0.16], [-0.14, 0.08], [0.14, 0.08]]) box(0.05, 0.19, 0.05, 0x7a5230, x, 0.095, z - 0.0);
  } else if (name === 'stove') {
    box(0.6, 0.5, 0.4, 0x8f8a84, 0, 0.25, 0.42); box(0.62, 0.03, 0.42, 0x5f5a55, 0, 0.515, 0.42);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.14, 16, 1, true), mat(0x4f555c));
    pot.material.side = THREE.DoubleSide; pot.position.set(0, 0.6, 0.3); pot.castShadow = true; group.add(pot);
    const soup = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), mat(0xe0a24a)); soup.rotation.x = -Math.PI / 2; soup.position.set(0, 0.62, 0.3); group.add(soup);
    box(0.07, 0.03, 0.04, 0x2f3338, 0.135, 0.645, 0.3); // the handle
    const inPot = new THREE.Object3D(); inPot.position.set(0, 0.6, 0.3); group.add(inPot);
    const handle = new THREE.Object3D(); handle.position.set(0.15, 0.65, 0.3); group.add(handle);
    hooks.pot = inPot; hooks['pot.handle'] = handle;
  }
  return { group, hooks };
}

// One cell: a fresh Nana posed at the item's moment, and the camera that frames her (shared by the lab and snap.js).
export function poseItem(createNana, it, { look = 'ranger', at = NaN } = {}) {
  const nana = createNana({ look, rand: () => 0.5 });
  if (it.set) { const st = sheetSet(it.set); nana.sheetSet = st.group; Object.assign(nana.hooks, st.hooks); }
  if (it.face) nana.face(it.face);
  if (it.prop) nana.hold(it.prop);
  if (it.left) nana.hold(it.left, 'Left'); // (two-handed: a thing in the left hand too)
  const clip = preferClip(it.clip || 'idle'); // (the UAL version where it is loaded and preferred, as on the live)
  nana.play(clip, { fade: 0 });
  const t = (Number.isFinite(at) ? at : (it.t ?? 0.45)) * CLIPS[clip].dur;
  const n = Math.round(t * 30);
  for (let s = 0; s < n; s += 1) nana.update(1 / 30);
  if (nana.motion !== clip) { nana.play(clip, { fade: 0 }); for (let s = 0; s < n; s += 1) nana.anim.update(1 / 30); nana.syncAuto(); }
  nana.model.props.settle(); // (stage-motion: in hand at once, no growing)
  nana.model.face.blinking = false;
  nana.model.face.refresh();
  nana.heading = it.heading || 0;
  return nana;
}
export function sheetCamera(it, aspect = 1) {
  const cam = new THREE.PerspectiveCamera(it.fov || 28, aspect, 0.1, 50);
  const dist = it.dist || 4.4;
  const yaw = ((it.camYaw ?? 25) * Math.PI) / 180;
  const target = new THREE.Vector3(0, it.camY ?? 0.65, 0);
  cam.position.set(Math.sin(yaw) * dist, target.y + (it.camUp ?? 0.6), Math.cos(yaw) * dist);
  cam.lookAt(target);
  return cam;
}
