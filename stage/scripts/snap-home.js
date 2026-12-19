// The home drawn on the CPU (no GPU, no browser), for checking the layout, the walls cut away and the camera points:
//   node scripts/snap-home.js [sheet|life|season|cams|<view>[,<view>…]] [out.png] [--hour 9] [--cell 400]
// No shadows, lamps or glass here (layout only); the real pictures: home-lab.html?sheet=home on the GPU (NANA-HOME-NOP.md).
import '../src/live-look.js'; // FIRST: colours as the live writes them
import { createStage } from '../src/index.js';
import { makeImage, draw, writePng } from './cpu-render.js';
import { VIEWS, SHEET_HOME, SHEET_LIFE, SHEET_SEASON, SHEET_CAMS, placeView } from '../src/lab/home-views.js';

const args = process.argv.slice(2);
// stage-night: night (the night sheet) and strip:bedtime,wake (8 frames each), lit by the stage's own lights
if (args[0] === 'night' || args[0]?.startsWith('strip:')) {
  const { SHEET_NIGHT, placeNight, runNightStrip } = await import('../src/lab/night-views.js');
  const { nightLight } = await import('./night-light.js');
  let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const st = await createStage(null, { library: false, rand: rnd });
  const optN = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
  const sky = () => { const c = st.scene.background; return [c.r, c.g, c.b].map((v) => Math.round(Math.min(1, v) * 255)); };
  const drawCell = (img, camera, rect, cut = true) => {
    st.render(camera, null); st.cutaway(camera, null);
    if (!cut) { for (const w of st.home.walls) w.group.visible = true; st.home.roof.visible = true; st.home.porchRoof.visible = true; }
    draw(img, st.scene, camera, rect, { light: nightLight(st) });
  };
  if (args[0] === 'night') {
    const cw = Number(optN('cell', 400)); const ch = Math.round(cw * 9 / 16);
    const img = makeImage(4 * cw, Math.ceil(SHEET_NIGHT.length / 4) * ch, [20, 26, 44]);
    SHEET_NIGHT.forEach((it, i) => {
      const { camera, cut } = placeNight(st, it, { aspect: cw / ch });
      const rect = [(i % 4) * cw, Math.floor(i / 4) * ch, cw, ch];
      const bg = sky(); for (let y = rect[1]; y < rect[1] + ch; y += 1) for (let x = rect[0]; x < rect[0] + cw; x += 1) img.px.set(bg, (y * img.w + x) * 3);
      drawCell(img, camera, rect, cut);
    });
    const o = args[1] && !args[1].startsWith('--') ? args[1] : '/tmp/home-night.png';
    writePng(o, img); console.log(o, SHEET_NIGHT.map((x) => x.label).join(' | '));
  } else {
    const names = args[0].split(':')[1].split(','); const cw = Number(optN('cell', 220)); const ch = Math.round(cw * 9 / 16);
    const img = makeImage(8 * cw, names.length * ch, [20, 26, 44]); const tags = [];
    for (const [r, name] of names.entries()) {
      await runNightStrip(st, name, (i, camera, tag) => {
        const rect = [i * cw, r * ch, cw, ch]; const bg = sky();
        for (let y = rect[1]; y < rect[1] + ch; y += 1) for (let x = rect[0]; x < rect[0] + cw; x += 1) img.px.set(bg, (y * img.w + x) * 3);
        drawCell(img, camera, rect); tags.push(tag);
      }, { aspect: cw / ch });
    }
    const o = args[1] && !args[1].startsWith('--') ? args[1] : '/tmp/home-strips.png';
    writePng(o, img); console.log(o, tags.join(' | '));
  }
  process.exit(0);
}
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const kind = args[0] && !args[0].startsWith('--') ? args[0] : 'sheet';
const out = args[1] && !args[1].startsWith('--') ? args[1] : `/tmp/home-${kind.replace(/[^a-z]/gi, '')}.png`;
const items = kind === 'sheet' ? SHEET_HOME : kind === 'life' ? SHEET_LIFE : kind === 'season' ? SHEET_SEASON : kind === 'cams' ? SHEET_CAMS : kind.split(',').map((v) => [v, Number(opt('hour', 9.5))]);
const cols = Math.min(4, items.length);
const cw = Number(opt('cell', 400)); const ch = Math.round(cw * 9 / 16);
let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // (the same picture each time)
const stage = await createStage(null, { library: false, rand });
const img = makeImage(cols * cw, Math.ceil(items.length / cols) * ch, [214, 226, 236]);
items.forEach(([v, hour, extra], i) => {
  if (typeof v === 'string' && !VIEWS[v]) throw new Error(`no view ${v}: ${Object.keys(VIEWS).join(' ')}`);
  const { camera, target } = placeView(stage, v, { hour, aspect: cw / ch, extra });
  stage.render(camera, target); stage.update(1e-3); stage.cutaway(camera, target); // (the rain falls round this camera)
  draw(img, stage.scene, camera, [(i % cols) * cw, Math.floor(i / cols) * ch, cw, ch]);
});
writePng(out, img);
console.log(out, items.map(([v, h]) => `${v.label || v}@${h}`).join(' | '));
