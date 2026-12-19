// Contact sheets drawn on the CPU (no GPU, no browser), for checking poses, faces and things in hand:
//   node scripts/snap.js turn|faces|clips|<clip,clip,…> [out.png] [--look ranger] [--t 0.5] [--ual]
//   node scripts/snap.js strip:walk,sit,stand,pick [out.png] [--ual]   (stage-motion: 8 frames a motion)
// The real sheets come from the character lab on the GPU (character-lab.html?sheet=…, see NANA-CHARACTER-NOP.md).
import '../src/live-look.js'; // FIRST: colours as the live writes them (colour management off)
import * as THREE from 'three';
import { createNana } from '../src/nana/nana.js';
import { makeImage, draw, writePng } from './cpu-render.js';
import { SHEETS, poseItem, sheetCamera } from '../src/lab/sheets.js';

const args = process.argv.slice(2);
if (args.includes('--ual')) { // the UAL library too (assets/ual/), so its clips can be drawn: ual_walk, ual_sit…
  const fs = await import('node:fs');
  const { loadUAL } = await import('../src/nana/ual.js');
  const buf = fs.readFileSync(new URL('../assets/ual/UAL1_Standard.glb', import.meta.url));
  await loadUAL(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
const kind = args[0] || 'turn';
// stage-motion: strip:walk,sit,stand,pick: one row of 8 frames per motion (src/lab/strips.js)
if (kind.startsWith('strip')) {
  const { stripItems } = await import('../src/lab/strips.js');
  const names = (kind.split(':')[1] || 'walk,sit,stand,pick').split(',');
  const cell = 220; const img = makeImage(8 * cell, names.length * cell);
  for (const [r, name] of names.entries()) {
    const items = await stripItems(createNana, name);
    items.forEach((it, i) => {
      const scene = new THREE.Scene(); scene.add(it.nana.object3d); if (it.nana.sheetSet) scene.add(it.nana.sheetSet);
      draw(img, scene, sheetCamera(it), [i * cell, r * cell, cell, cell]);
    });
  }
  const o = args[1] && !args[1].startsWith('--') ? args[1] : '/tmp/nana-strips.png';
  writePng(o, img); console.log(o, names.join(' | '));
  process.exit(0);
}
const out = args[1] && !args[1].startsWith('--') ? args[1] : `/tmp/nana-${kind.replace(/[^a-z_]/gi, '')}.png`;
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const look = opt('look', 'ranger');
const at = Number(opt('t', 'NaN'));
const sheet = SHEETS[kind] || { cols: 4, items: kind.split(',').map((c) => ({ clip: c, label: c })) };
const cell = Number(opt('cell', sheet.cell || 300));
const rows = Math.ceil(sheet.items.length / sheet.cols);
const img = makeImage(sheet.cols * cell, rows * cell);
sheet.items.forEach((it, i) => {
  const nana = poseItem(createNana, it, { look, at });
  const cam = sheetCamera(it);
  const scene = new THREE.Scene(); scene.add(nana.object3d); if (nana.sheetSet) scene.add(nana.sheetSet);
  draw(img, scene, cam, [(i % sheet.cols) * cell, Math.floor(i / sheet.cols) * cell, cell, cell]);
});
writePng(out, img);
console.log(out, sheet.items.map((x) => x.label).join(' | '));
