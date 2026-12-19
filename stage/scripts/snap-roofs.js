// stage-fix3: the roofs before the lens, before (left: as they are) and after (right: faded, roofs.js), on the CPU:
//   node scripts/snap-roofs.js [out.png]
// (the CPU drawing has no see-through: a roof under half its opacity is left out, above it is drawn whole; the GPU:
// home-lab.html?sheet=roofCoop,roofCoopEave,roofPorch,roofWell)
import '../src/live-look.js'; // FIRST: colours as the live writes them
import { createStage } from '../src/index.js';
import { makeImage, draw, writePng } from './cpu-render.js';
import { placeView } from '../src/lab/home-views.js';

const CASES = ['roofCoop', 'roofCoopEave', 'roofPorch', 'roofWell', { label: 'ổ gà MED34 (góc có sẵn: mái sau lưng, giữ nguyên)', spot: 'coopNest', clip: 'pick_low', cam: 'coopNest:1' }];
const stage = await createStage(null, { library: false, rand: () => 0.4 });
const cw = 480; const ch = 270;
const img = makeImage(cw * 2, ch * CASES.length, [214, 226, 236]);
CASES.forEach((v, i) => {
  for (const on of [false, true]) {
    stage.roofFade.enabled = on;
    const { camera, label } = placeView(stage, v, { hour: 10, aspect: cw / ch });
    stage.render(camera, null); stage.update(1e-3);
    let r; for (let k = 0; k < 10; k += 1) r = stage.cutaway(camera, null);
    if (on) console.log(label, JSON.stringify(r.roofs));
    draw(img, stage.scene, camera, [on ? cw : 0, i * ch, cw, ch]);
  }
});
stage.roofFade.enabled = true;
const out = process.argv[2] || '/tmp/roofs.png';
writePng(out, img);
console.log(out);
