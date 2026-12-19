// The camera points of the work spots (stage.cams(spot)) drawn on the CPU with Nana there in a working pose, for
// checking that each one frames her face or her hands from the front (stage-fix1). No lamps or shadows here.
//   node scripts/snap-cams.js [spot:clip,spot:clip,…] [out.png] [--cell 360] [--hour 10]
import '../src/live-look.js'; // FIRST: colours as the live writes them
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { CLIPS } from '../src/nana/clips.js';
import { makeImage, draw, writePng } from './cpu-render.js';

export const CAM_SHEET = [
  ['stove', 'stir'], ['kitchenCounter', 'chop_board'], ['sink', 'wash_dishes'], ['table', 'sit_chair'],
  ['bed', 'sleep'], ['bookshelf', 'idle'], ['coop', 'feed_hens'], ['bedCarrot', 'pick_fruit'],
  ['laundry', 'hang_laundry'], ['well', 'well_crank'], ['jetty', 'idle'], ['porch_rocker', 'sit_chair'],
];
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const list = args[0] && !args[0].startsWith('--') ? args[0].split(',').map((x) => x.split(':')) : CAM_SHEET;
const out = args[1] && !args[1].startsWith('--') ? args[1] : '/tmp/stage-cams.png';
const cw = Number(opt('cell', 360)); const ch = Math.round(cw * 9 / 16);
let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const stage = await createStage(null, { library: false, rand });
stage.setTimeOfDay(Number(opt('hour', 10)), { instant: true });
const img = makeImage(3 * cw, list.length * ch, [214, 226, 236]);
const labels = [];
list.forEach(([spot, clip], row) => {
  const s = stage.spots[spot];
  if (!s) throw new Error(`no spot ${spot}`);
  const nana = stage.nana;
  nana.stopWalk(); nana.position.set(s.x, s.y || 0, s.z); nana.heading = s.facing || 0; nana.atSpot = spot; nana.hold(null);
  nana.play(CLIPS[clip] ? clip : 'idle', { fade: 0 });
  for (let i = 0; i < 20; i += 1) stage.update(1 / 30);
  stage.cams(s).forEach((c, k) => {
    const cam = new THREE.PerspectiveCamera(c.shot === 'INSERT' ? 40 : c.shot === 'WIDE' ? 45 : 38, cw / ch, 0.05, 200);
    cam.position.set(...c.pos); cam.lookAt(...c.look); cam.updateMatrixWorld(true);
    stage.render(cam, new THREE.Vector3(...c.look));
    draw(img, stage.scene, cam, [k * cw, row * ch, cw, ch]);
    labels.push(`${spot} ${c.shot}`);
  });
});
writePng(out, img);
console.log(out, labels.join(' | '));
