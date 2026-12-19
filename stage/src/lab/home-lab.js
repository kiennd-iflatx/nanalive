// The home lab (NANA-V2-DEV §5): fly round the home (drag, wheel, right-drag), go inside (the walls on the camera's
// side are cut away), change the hour, a bed's stage, the states; make Nana walk between the spots; the spot's camera
// points (MED / MED34 / INSERT / WIDE) as buttons.
//   ?view=<name>&time=<hour>   a fixed view (src/lab/home-views.js: wide kitchen craft garden porch inside desk bed …)
//   ?sheet=home|life|season|cams|night    the contact sheets (≤ 1600 px): when drawn, document.title = "sheet ready", window.__sheetReady
//   ?strip=bedtime,wake        stage-night: going to bed and waking, 8 frames a row (one run of the real home each)
//   &ual=0                     without the UAL motions
import '../live-look.js'; // FIRST: the live's colours, lights and toon shading
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createStage, CROP_STAGES } from '../index.js';
import { VIEWS, SHEET_HOME, SHEET_LIFE, SHEET_SEASON, SHEET_CAMS, SEASON_NAMES, placeView } from './home-views.js';
import { SHEET_NIGHT, placeNight, runNightStrip } from './night-views.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('view');
const $ = (id) => document.getElementById(id);

if (q.get('strip')) drawNightStrips(q.get('strip'));
else if (q.get('sheet') === 'night') drawNightSheet();
else if (q.get('sheet')) drawSheet();
else runLab();

// stage-night: ?strip=bedtime,wake (8 frames a row, one run each of the real home) and ?sheet=night (8 cells)
async function nightCanvas(cols, rows, cw) {
  document.body.classList.add('sheet');
  const ch = Math.round(cw * 9 / 16); const W = cols * cw; const H = rows * ch;
  canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setScissorTest(true);
  let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stage = await createStage(renderer, { library: q.get('ual') !== '0', rand });
  const labels = document.createElement('div');
  labels.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;font:12px system-ui;color:#fff;text-shadow:0 1px 2px #000`;
  document.body.append(labels);
  const cell = (i, camera, label, cut = true) => {
    const x = (i % cols) * cw; const y = Math.floor(i / cols) * ch;
    renderer.setViewport(x, H - y - ch, cw, ch); renderer.setScissor(x, H - y - ch, cw, ch);
    if (cut) stage.render(camera, null); else { for (const w of stage.home.walls) w.group.visible = true; stage.home.roof.visible = true; renderer.render(stage.scene, camera); }
    const tag = document.createElement('div'); tag.style.cssText = `position:absolute;left:${x + 6}px;top:${y + 4}px`; tag.textContent = label; labels.append(tag);
  };
  return { stage, cell, ch };
}
async function drawNightStrips(list) {
  const names = list.split(',');
  const cw = Number(q.get('cell') || 200);
  const { stage, cell, ch } = await nightCanvas(8, names.length, cw);
  for (const [r, name] of names.entries()) await runNightStrip(stage, name, (i, camera, label) => cell(r * 8 + i, camera, label), { aspect: cw / ch });
  document.title = 'sheet ready'; window.__sheetReady = true;
}
async function drawNightSheet() {
  const cw = Number(q.get('cell') || 400);
  const { stage, cell, ch } = await nightCanvas(4, Math.ceil(SHEET_NIGHT.length / 4), cw);
  SHEET_NIGHT.forEach((it, i) => { const { camera, label, cut } = placeNight(stage, it, { aspect: cw / ch }); cell(i, camera, `${label} · ${String(Math.floor(it.hour)).padStart(2, '0')}:${String(Math.round((it.hour % 1) * 60)).padStart(2, '0')}`, cut); });
  document.title = 'sheet ready'; window.__sheetReady = true;
}

async function drawSheet() {
  document.body.classList.add('sheet');
  const cols = 4; const cw = Number(q.get('cell') || 400); const ch = Math.round(cw * 9 / 16);
  const items = q.get('sheet') === 'home' ? SHEET_HOME : q.get('sheet') === 'life' ? SHEET_LIFE : q.get('sheet') === 'season' ? SHEET_SEASON : q.get('sheet') === 'cams' ? SHEET_CAMS : q.get('sheet').split(',').map((v) => [v, Number(q.get('time') || 9.5)]);
  const W = cols * cw; const H = Math.ceil(items.length / cols) * ch;
  canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  let seed = 11; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // (the same sheet each time)
  const stage = await createStage(renderer, { library: q.get('ual') !== '0', rand });
  renderer.setScissorTest(true);
  const labels = document.createElement('div');
  labels.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;font:13px system-ui;color:#fff;text-shadow:0 1px 2px #000`;
  document.body.append(labels);
  items.forEach(([v, hour, extra], i) => {
    const x = (i % cols) * cw; const y = Math.floor(i / cols) * ch;
    const { camera, target, label } = placeView(stage, v, { hour, aspect: cw / ch, extra });
    if (/^kitchen$|^kitchen34$/.test(v) || v?.spot === 'stove') stage.setState('steam', 1);
    renderer.setViewport(x, H - y - ch, cw, ch); renderer.setScissor(x, H - y - ch, cw, ch);
    stage.render(camera, target);
    const tag = document.createElement('div');
    tag.style.cssText = `position:absolute;left:${x + 6}px;top:${y + 4}px`;
    tag.textContent = `${label} · ${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}${extra && extra.kind && extra.kind !== 'clear' ? ` · ${extra.kind === 'rain' ? 'mưa' : 'tuyết'}` : ''}${extra && extra.wind > 0.5 ? ' · gió' : ''}${extra && extra.season ? ` · ${SEASON_NAMES[extra.season]}` : ''}`;
    labels.append(tag);
  });
  document.title = 'sheet ready'; window.__sheetReady = true;
}

async function runLab() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const stage = await createStage(renderer, { library: q.get('ual') !== '0', timeOfDay: Number(q.get('time') || 9.5) });
  window.stage = stage; // (for the console)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 260);
  camera.position.set(15, 10, 19);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1, -3);
  controls.enableDamping = true;
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  // the hour
  const hourTxt = () => { const h = stage.timeOfDay; $('hourTxt').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; };
  $('hour').value = stage.timeOfDay;
  $('hour').oninput = (e) => stage.setTimeOfDay(Number(e.target.value), { instant: true });
  document.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => { stage.setTimeOfDay(Number(b.dataset.h)); $('hour').value = b.dataset.h; }; });

  // views
  $('view2').innerHTML = '<option value="">(tự do)</option>' + Object.entries(VIEWS).map(([k, v]) => `<option value="${k}">${k}: ${v.label}</option>`).join('');
  const useView = (k) => {
    if (!k) return;
    const { camera: c } = placeView(stage, k, { aspect: camera.aspect });
    camera.position.copy(c.position); const d = new THREE.Vector3(); c.getWorldDirection(d);
    controls.target.copy(c.position).addScaledVector(d, 3); camera.fov = c.fov; camera.updateProjectionMatrix();
    $('follow').checked = false; showCams(VIEWS[k].spot);
  };
  $('view2').onchange = (e) => useView(e.target.value);

  // spots: walk there, the camera points
  const names = Object.keys(stage.spots).sort();
  $('spot').innerHTML = names.map((n) => `<option>${n}${stage.spots[n].name !== n ? ` (= ${stage.spots[n].name})` : ''}</option>`).join('');
  const spotName = () => $('spot').value.split(' ')[0];
  const go = (speed) => { const n = spotName(); stage.nana.walkTo(n, { speed }).then((ok) => { if (ok) showCams(n); }); $('follow').checked = true; };
  $('walk').onclick = () => go(1.0);
  $('jog').onclick = () => go(2.2);
  $('put').onclick = () => { const s = stage.spots[spotName()]; stage.nana.stopWalk(); stage.nana.position.set(s.x, s.y, s.z); stage.nana.heading = s.facing || 0; stage.nana.atSpot = spotName(); showCams(spotName()); };
  function showCams(n) {
    $('camBtns').innerHTML = '';
    stage.cams(n).forEach((c, i) => {
      const b = document.createElement('button'); b.textContent = `${c.shot}${c.through ? ' (qua kính)' : ''}`;
      b.onclick = () => { $('follow').checked = false; camera.position.set(...c.pos); controls.target.set(...c.look); };
      $('camBtns').append(b);
      if (i === 0) b.title = `${n}: ${c.pos.join(', ')}`;
    });
  }

  // beds and states
  const beds = [...Object.keys(stage.data.beds || {}), 'flowers'];
  $('bed').innerHTML = beds.map((b) => `<option>${b}</option>`).join('');
  $('cropStage').innerHTML = CROP_STAGES.map((s, i) => `<option value="${i}">${i}: ${s}</option>`).join('');
  const syncCrop = () => { $('cropStage').value = stage.crops[$('bed').value] ?? 2; };
  $('bed').onchange = syncCrop; syncCrop();
  $('cropStage').onchange = (e) => stage.setCrop($('bed').value, Number(e.target.value));
  for (const k of ['laundry', 'steam', 'deskLamp']) $(k).onchange = (e) => stage.setState(k, e.target.checked ? 1 : 0);
  $('eggs').onchange = (e) => stage.setState('eggs', Number(e.target.value));
  $('lamps').onchange = (e) => stage.setState('lamps', e.target.value === 'auto' ? 'auto' : Number(e.target.value));
  $('feed').onclick = () => stage.event('feed_hens');
  // the weather and the yard's events (stage-life)
  const wx = () => stage.setWeather({ kind: $('wkind').value, intensity: Number($('wint').value), wind: Number($('wwind').value) });
  for (const id of ['wkind', 'wint', 'wwind']) $(id).oninput = wx;
  $('wnow').onclick = () => stage.setWeather({ kind: $('wkind').value, intensity: Number($('wint').value), wind: Number($('wwind').value), instant: true });
  // the season and the projects' things (stage-season)
  $('season').onchange = (e) => stage.setSeason(e.target.value || null);
  $('seasonNow').onclick = () => stage.setSeason($('season').value || null, { instant: true });
  for (const k of ['snowman', 'knit', 'honey', 'wheat', 'flour', 'bread']) $(k).oninput = (e) => stage.setState(k, Number(e.target.value));
  $('callDog').onclick = () => stage.event('call_dog');
  $('petCat').onclick = () => stage.event('pet');

  if (q.get('view')) { $('view2').value = q.get('view'); useView(q.get('view')); }

  const clock = new THREE.Clock();
  const head = new THREE.Vector3();
  (function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    stage.update(dt);
    if ($('follow').checked) { // keep Nana in the middle (the camera keeps its offset)
      head.set(stage.nana.position.x, stage.nana.position.y + 0.8, stage.nana.position.z);
      const off = camera.position.clone().sub(controls.target);
      controls.target.lerp(head, 1 - Math.exp(-dt * 4)); camera.position.copy(controls.target).add(off);
    }
    controls.update();
    if ($('cut').checked) stage.render(camera, null); else { for (const w of stage.home.walls) w.group.visible = true; stage.home.roof.visible = true; renderer.render(stage.scene, camera); }
    hourTxt();
    const n = stage.nana;
    const w = stage.weather;
    $('info').textContent = `${w.kind} mưa ${w.rain.toFixed(2)} tuyết ${w.snow.toFixed(2)} gió ${w.wind.toFixed(2)} phủ ${w.cover.toFixed(2)}\nNana ${n.position.x.toFixed(2)}, ${n.position.y.toFixed(2)}, ${n.position.z.toFixed(2)}  ${n.walk ? 'đang đi' : n.atSpot ? `ở ${n.atSpot}` : ''}\n`
      + `máy ${camera.position.toArray().map((v) => v.toFixed(1)).join(', ')}\nkéo: xoay · lăn: gần/xa · chuột phải: dời`;
  }());
}
