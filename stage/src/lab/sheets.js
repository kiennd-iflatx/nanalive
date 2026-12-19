// The contact sheets of NANA-V2-DEV §5 (each ≤ 1600 px wide) (Nana in 8 directions, 10+ faces, 12 motions), shared by the character lab
// (GPU: character-lab.html?sheet=turn|faces|clips|all) and the CPU sketch (scripts/snap.js).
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
    ['idle', 0.3], ['walk', 0.0], ['sit_chair', 0.3], ['sleep', 0.3], ['stir', 0.3], ['sweep', 0.3], ['water', 0.4], ['pick_fruit', 0.32],
    ['feed_hens', 0.6], ['sit_read', 0.3], ['wave', 0.5], ['dance', 0.25]].map(([clip, t]) => ({ label: clip, clip, t, camYaw: 30 })) },
  ual: { cols: 5, cell: 300, items: Object.values(UAL_PICK).map((v) => ({ label: v.name, clip: v.name, t: 0.3, camYaw: 30 })) },
  all: { cols: 8, cell: 196, items: CLIP_NAMES.map((clip) => ({ label: clip, clip, t: 0.45, camYaw: 30 })) },
};

// One cell: a fresh Nana posed at the item's moment, and the camera that frames her (shared by the lab and snap.js).
export function poseItem(createNana, it, { look = 'ranger', at = NaN } = {}) {
  const nana = createNana({ look, rand: () => 0.5 });
  if (it.face) nana.face(it.face);
  if (it.prop) nana.hold(it.prop);
  const clip = preferClip(it.clip || 'idle'); // (the UAL version where it is loaded and preferred, as on the live)
  nana.play(clip, { fade: 0 });
  const t = (Number.isFinite(at) ? at : (it.t ?? 0.45)) * CLIPS[clip].dur;
  const n = Math.round(t * 30);
  for (let s = 0; s < n; s += 1) nana.update(1 / 30);
  if (nana.motion !== clip) { nana.play(clip, { fade: 0 }); for (let s = 0; s < n; s += 1) nana.anim.update(1 / 30); nana.syncAuto(); }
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
