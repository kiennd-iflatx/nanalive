// The character lab (NANA-V2-DEV §5): pick a motion, a face, a thing in hand, see the blend from one motion to another,
// turn her round. ?sheet=turn|faces|clips|all draws a contact sheet instead (for the GPU screenshots, see the NOP);
// ?strip=walk,sit,stand,pick: 8 frames a motion in a row (stage-motion);
// &light=day|warm|golden|dawn|dusk|night (game/ambience.js LOOK, default day); when it is drawn the page sets document.title to "sheet ready" and window.__sheetReady = true.
import '../live-look.js'; // FIRST: the live's colours, lights and toon shading (before any colour is made)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createStage, ACT_MAP, POSTURE_MAP } from '../index.js';
import { createNana } from '../nana/nana.js';
import { CLIPS } from '../nana/clips.js';
import { FACES } from '../nana/faces.js';
import { PROPS } from '../nana/props.js';
import { SHEETS, poseItem, sheetCamera, sheetSet } from './sheets.js';
import { stripItems } from './strips.js';
import { loadUAL } from '../nana/ual.js';
import { liveRenderer, liveLights } from '../live-light.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('view');

// (stage-night: bedtime, wake are strips of the real home: the home lab draws them)
if (q.get('strip') && /(^|,)(bedtime|wake)(,|$)/.test(q.get('strip'))) location.replace(`home-lab.html${location.search}`);
else if (q.get('strip')) drawStrips(q.get('strip'), q.get('look') || 'ranger', q.get('ual') !== '0');
else if (q.get('sheet')) drawSheet(q.get('sheet'), q.get('look') || 'ranger', q.get('ual') !== '0');
else runLab();

// stage-motion: ?strip=walk,sit,stand,pick: one row of 8 frames per motion (src/lab/strips.js), drawn as a sheet
async function drawStrips(list, look, ual) {
  if (ual) await loadUAL();
  const items = [];
  for (const name of list.split(',')) items.push(...await stripItems(createNana, name, { look }));
  return drawSheet(null, look, false, { cols: 8, cell: Number(q.get('cell') || 200), items });
}

// ---------- contact sheet: one Nana per cell, drawn into its own part of the canvas
async function drawSheet(kind, look, ual, given = null) {
  if (ual) await loadUAL(); // as on the live: UAL where act-map prefers it (&ual=0: the hand-made only)
  document.body.classList.add('sheet');
  const sheet = given || SHEETS[kind] || { cols: 4, cell: 360, items: kind.split(',').map((c) => ({ label: c, clip: c, camYaw: 30 })) };
  const cell = Number(q.get('cell') || sheet.cell || 300);
  const rows = Math.ceil(sheet.items.length / sheet.cols);
  const W = sheet.cols * cell;
  const H = rows * (cell + 20);
  canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  liveRenderer(renderer); // the live's renderer and light (src/live-look.js, live-light.js): compare with the live
  const lightName = q.get('light') || 'day';
  renderer.setScissorTest(true);
  renderer.setClearColor(liveLights(lightName).sky);
  const labels = document.createElement('div');
  labels.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none;font:13px system-ui;color:#44404a`;
  document.body.append(labels);
  sheet.items.forEach((it, i) => {
    const x = (i % sheet.cols) * cell;
    const yTop = Math.floor(i / sheet.cols) * (cell + 20);
    const scene = new THREE.Scene();
    // the live's light of the day (game/ambience.js LOOK.day: hemisphere + sun, the sun from the live's direction)
    const L = liveLights(lightName, { dist: 6, box: 1.6 });
    scene.add(L.hemi, L.sun, L.sun.target);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.ShadowMaterial({ opacity: 0.22, color: 0x3a3020 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const nana = it.nana || poseItem(createNana, it, { look });
    nana.object3d.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(nana.object3d);
    if (nana.sheetSet) scene.add(nana.sheetSet);
    const cam = sheetCamera(it, 1);
    renderer.setViewport(x, H - yTop - cell - 20, cell, cell + 20);
    renderer.setScissor(x, H - yTop - cell - 20, cell, cell + 20);
    cam.aspect = cell / (cell + 20); cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    const tag = document.createElement('div');
    tag.textContent = it.label;
    tag.style.cssText = `position:absolute;left:${x + 6}px;top:${yTop + 2}px`;
    labels.append(tag);
  });
  window.__sheetReady = true;
  document.title = 'sheet ready';
}

// ---------- the lab
async function runLab() {
  const stage = await createStage(canvas, { timeOfDay: 10 });
  const { nana, renderer } = stage;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
  camera.position.set(2.2, 1.6, 4.2);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.7, 0);
  controls.update();
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const $ = (id) => document.getElementById(id);
  const fill = (sel, entries, first) => { sel.innerHTML = (first ? `<option value="">${first}</option>` : '') + entries.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); };
  const groups = {};
  for (const [name, c] of Object.entries(CLIPS)) (groups[c.group] ||= []).push([name, `${name}: ${c.vi}${c.loop ? '' : ' (1 lần)'}`]);
  const clipOptions = Object.entries(groups).map(([g, list]) => `<optgroup label="${g}">${list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</optgroup>`).join('');
  $('clipA').innerHTML = clipOptions; $('clipB').innerHTML = clipOptions;
  $('clipA').value = 'idle'; $('clipB').value = 'wave';
  fill($('act'), [...Object.keys(ACT_MAP), ...Object.keys(POSTURE_MAP).map((p) => `${p}`)].map((a) => [a, a]));
  fill($('face'), Object.keys(FACES).map((f) => [f, f]), '(theo động tác)');
  fill($('prop'), [['none', '(tay không)'], ...Object.keys(PROPS).map((p) => [p, p])], '(theo động tác)');
  fill($('layer'), Object.entries(CLIPS).filter(([, c]) => c.mask || c.layerable).map(([n, c]) => [n, `${n}: ${c.vi}`]), '(không)');

  // IK: a few things to reach for in front of her (a pot on a stool, a door handle, a shelf), plus the hooks of what
  // she holds (book.page, watering_can.spout…)
  // a stove with a pot at chest height (hooks pot, pot.handle) in front of her, a stool behind her, a door on her
  // left (door.handle), a shelf point: so stir, sit and reach show with the things they touch
  const stove = sheetSet('stove'); stove.group.position.set(0, 0, 0.05); stage.scene.add(stove.group);
  const stool = sheetSet('stool'); stage.scene.add(stool.group);
  for (const [k, v] of Object.entries(stove.hooks)) stage.addHook(k, v);
  const mat = (c) => new THREE.MeshToonMaterial({ color: c });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.06), mat(0xa8743e)); door.position.set(0.75, 1.0, 0.1); door.rotation.y = -Math.PI / 2; stage.scene.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), mat(0xd9b25a)); knob.position.set(-0.3, -0.35, 0.05); door.add(knob);
  const shelf = new THREE.Object3D(); shelf.position.set(-0.1, 0.95, 0.25); stage.scene.add(shelf);
  stage.addHook('door.handle', knob); stage.addHook('shelf', shelf);
  $('sets').onchange = () => { stove.group.visible = $('sets').checked; stool.group.visible = $('sets').checked; };
  const fillIk = () => {
    const held = Object.values(nana.model.props.held).filter(Boolean);
    const propHooks = held.flatMap((p) => Object.keys(PROPS[p].hooks || {}).map((h) => `${p}.${h}`));
    const keep = $('ikTarget').value;
    fill($('ikTarget'), [...Object.keys(stage.hooks), ...propHooks].map((k) => [k, k]));
    if ([...$('ikTarget').options].some((o) => o.value === keep)) $('ikTarget').value = keep;
  };
  $('ikTarget').onfocus = fillIk; fillIk();
  $('ikGo').onclick = () => nana.reach($('ikHand').value, $('ikTarget').value).catch((e) => { info.textContent = String(e); });
  $('ikOff').onclick = () => nana.reach($('ikHand').value, null);
  $('lib').onchange = () => { nana.useLibrary = $('lib').checked; nana.play($('clipA').value); };

  const fade = () => Number($('fade').value) || 0;
  const info = $('info');
  $('playA').onclick = () => nana.play($('clipA').value, { fade: fade() });
  $('ab').onclick = async () => { nana.play($('clipA').value, { fade: 0 }); await wait(1.6); nana.play($('clipB').value, { fade: fade() }); };
  $('clipA').onchange = () => nana.play($('clipA').value, { fade: fade() });
  $('playAct').onclick = () => nana.actor.act($('act').value);
  $('nod').onclick = () => nana.actor.react('yes');
  $('shake').onclick = () => nana.actor.react('no');
  $('face').onchange = () => nana.face($('face').value || null);
  $('prop').onchange = () => { const v = $('prop').value; nana.hold(v === '' ? undefined : v === 'none' ? null : v); if (v === '') nana.explicitProps.Right = undefined; };
  $('layer').onchange = () => nana.layer($('layer').value || null);
  $('look').onchange = () => nana.setLook($('look').value);
  $('hat').onchange = () => nana.setHat($('hat').checked);
  $('talk').onchange = () => nana.talk($('talk').checked);
  $('speed').oninput = () => { $('speedV').textContent = Number($('speed').value).toFixed(2); };
  let walking = false;
  $('walk').onclick = async () => {
    if (walking) return; walking = true;
    for (const p of [{ x: 2, z: 1 }, { x: -1.5, z: 2 }, { x: -1, z: -1.5 }, { x: 0, z: 0, facing: 0 }]) if (!(await nana.walkTo(p, { speed: 1 }))) break;
    walking = false;
  };
  const hours = [6.5, 10, 17.5, 19.5, 22];
  let hi = 1;
  $('time').onclick = () => { hi = (hi + 1) % hours.length; stage.setTimeOfDay(hours[hi]); };

  const clock = new THREE.Clock();
  let simT = 0;
  const wait = (s) => new Promise((r) => { const end = simT + s; const tick = () => (simT >= end ? r() : requestAnimationFrame(tick)); tick(); });
  const loop = () => {
    const dt = Math.min(0.05, clock.getDelta()) * Number($('speed').value);
    simT += dt;
    if ($('spin').checked && !nana.walk) nana.heading += dt * 0.6;
    nana.lookAt($('look2').checked ? camera.position : null);
    stage.update(dt);
    controls.target.set(nana.position.x, 0.7, nana.position.z);
    controls.update();
    stage.render(camera);
    const ikr = nana.ik.hands[$('ikHand').value];
    $('ikErr').textContent = ikr ? `lệch ${(ikr.err * 100).toFixed(1)} cm` : '';
    info.textContent = `động tác: ${nana.motion}\nact: ${nana.actor.current || '-'}\nmặt: ${nana.model.face.name}\nhướng: ${(nana.heading * 180 / Math.PI).toFixed(0)}°  giờ: ${stage.timeOfDay.toFixed(1)}`;
    requestAnimationFrame(loop);
  };
  loop();
}
