// stage: Nana + her home, as a library for the live app (NANA-V2-DEV §4).
//
//   const stage = await createStage(canvasOrRenderer, { home, timeOfDay: 9.5 });
//   stage.spots  stage.setTimeOfDay(h)  stage.setCrop(bedId, i)  stage.nana  stage.update(dt)
// Extra (named in the NOPs): stage.scene, stage.renderer, stage.render(camera, target?) (cuts the walls in the way),
// stage.setWeather({ kind, intensity, wind }) (rain, snow, wind: stage-life), stage.event(name) (the yard answers her),
// stage.cams(spot) (1–3 camera points), stage.cutaway(camera, target) (walls, roof; roofs before the lens fade: .roofs), stage.setState(name, value) (laundry, eggs,
// steam, deskLamp, lamps; stage-season: snowman 0..3, knit 0..1, honey 0..3, wheat 0..4, flour 0..2, bread 0..4;
// stage-polish: snowmanMelt 0..1, the snowman melts by itself when it stops snowing),
// stage.setSeason(s) (stage-season), PROJECT_STEPS (the brain's projects day by day -> the states), stage.feedHens(point?), stage.hooks / stage.addHook (for nana.reach), stage.heightAt(x, z),
// stage.nav (paths), stage.home (the built parts), stage.obstacles, stage.dispose(), stage.nana.actor (act-map.js).
// home: the home's data (default data/home.json); a plain { spots, obstacles } (no house) or false: bare ground.
import * as THREE from 'three';
import HOME from '../data/home.json' with { type: 'json' };
import { createNana } from './nana/nana.js';
import { loadUAL } from './nana/ual.js';
import { stageLookAt as liveLookAt, nightness, liveRenderer, SUN_DIR } from './live-light.js';
import { buildHome } from './home/build.js';
import { createNav } from './home/nav.js';
import { cutaway } from './home/cutaway.js';
import { createRoofFade } from './home/roofs.js';
import { spotCams } from './home/cams.js';
import { vegBedCrop, flowerBedCrop } from './home/crops.js';
import { createAnimals } from './home/animals.js';
import { createWeather } from './home/weather.js';
import { createLife } from './home/life.js';
import { createSeason, SEASON_CROPS } from './home/season.js';
import { createNight } from './home/night.js';
import { bake, toonMaterial } from './nana/model.js';
import { HOME_COLOURS } from './home/kinds.js';

export { createNana } from './nana/nana.js';
export { ACT_MAP, POSTURE_MAP, createActor } from './act-map.js';
export { CLIPS, CLIP_NAMES } from './nana/clips.js';
export { FACES } from './nana/faces.js';
export { PROPS } from './nana/props.js';
export { loadUAL, UAL_PICK } from './nana/ual.js';
export { LOOK, liveLights, liveRenderer } from './live-light.js';
export { CROP_STAGES } from './home/crops.js';
export { SEASONS, SEASON_CROPS, SEASON_COLOURS } from './home/season.js';
export { PROJECT_STEPS, JOB_STATES, applyProjectStep, applyJobState } from './home/projects.js';
export const HOME_DATA = HOME;
/** The baby beasts (home/beasts/, docs/LINH-THU.md): loaded only when somebody asks. */
export const loadBeasts = () => import('./home/beasts/index.js');

// the bare-ground spots (home: false)
export const DEFAULT_SPOTS = {
  door: { x: 0, z: -2, facing: 0 }, stove: { x: -2.5, z: -3, facing: Math.PI }, table: { x: 1.5, z: -1, facing: 0 },
  bed: { x: 3, z: -3.5, facing: 0 }, garden: { x: -2, z: 2.5, facing: 0 }, porch: { x: 0, z: 0, facing: 0 },
};

// The home's spots with the brain's names: every alias is the same spot object; each gets its elevation (a seat, the
// bed, the hill) and its camera points.
export function resolveSpots(data, built, nav) {
  const spots = {};
  for (const [name, s] of Object.entries(data.spots)) {
    const it = s.item && built?.items[s.item];
    let y = built ? built.heightAt(s.x, s.z) : 0;
    const seatTop = it?.def.sit ? it.def.sit[1] : it?.def.edgeSit; // (stage-night: the bed's edge is a seat too)
    if (seatTop != null && s.seat) y += Math.max(0, seatTop - 0.24); // her sit pose's seat is 0.24 m
    if (it?.def.lie && s.lie) y += it.def.lie[1] - 0.08;
    spots[name] = { name, ...s, y: +y.toFixed(3), ...(it && /^(vegBed|flowerBed)$/.test(it.kind) ? { low: true } : {}) }; // (low: she works bent over the bed: cams.js)
  }
  for (const [alias, to] of Object.entries(data.aliases || {})) if (!spots[alias] && spots[to]) spots[alias] = spots[to];
  // a camera may hover over the pond (stage-fix1: the jetty and the bridge get a view from the front, over the water)
  const ponds = built ? Object.values(built.items).filter((it) => it.kind === 'pond') : [];
  const open = (x, z) => ponds.some((it) => {
    const c = Math.cos(it.rot || 0); const s = Math.sin(it.rot || 0); const dx = x - it.at[0]; const dz = z - it.at[1];
    return Math.abs(dx * c - dz * s) <= (it.w ?? 5) / 2 - 0.2 && Math.abs(dx * s + dz * c) <= (it.dd ?? 3.4) / 2 - 0.2;
  });
  // nothing solid between a camera point and her face or hands (a cupboard over the basin, the shelf in front of the
  // window): a ray through the home's things; the walls and the roof do not count (cutaway.js takes them away), glass
  // neither; for her hands, the spot's own thing does not count (the board she cuts on, the pot)
  // (through a window the wall stays, with its frame and shutters: then the walls count too)
  let solids = null; let withWalls = null;
  const mine = new Map(); // item id -> its meshes
  const seenFor = (s) => (C, T, what = 'face') => {
    if (!built) return true;
    if (!solids) {
      solids = []; withWalls = []; built.root.updateMatrixWorld(true);
      built.root.traverseVisible((o) => {
        if (!o.isMesh || o.material?.transparent || /^(roof|chimney|porch-roof)/.test(o.name)) return;
        withWalls.push(o); if (!/^wall:/.test(o.name)) solids.push(o);
      });
    }
    const own = what === 'hands' && s.item && built.items[s.item]?.group; // (her face: nothing at all in the way)
    if (own && !mine.has(s.item)) { const set = new Set(); own.traverse((o) => set.add(o)); mine.set(s.item, set); }
    const skip = own ? mine.get(s.item) : null;
    const from = new THREE.Vector3(...C); const to = new THREE.Vector3(...T); const d = from.distanceTo(to);
    const ray = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0.05, Math.max(0.06, d - 0.4));
    return !ray.intersectObjects(what === 'window' ? withWalls : solids, false).some((h) => !skip || !skip.has(h.object));
  };
  if (built) for (const s of new Set(Object.values(spots))) s.cams = spotCams(s, { house: data.house, blocked: (x, z) => nav.blocked(x, z), open, seen: seenFor(s), given: data.cams?.[s.name] || [] });
  return spots;
}

// canvasOrRenderer: a <canvas>, a THREE.WebGLRenderer, or null (no drawing: node tests, a renderer the app keeps)
// library: load the UAL motions (assets/ual, 7.6 MB) before returning: true (default in a browser), false, or the .glb
// as a URL / ArrayBuffer. Without it every motion is the hand-made one.
export async function createStage(canvasOrRenderer = null, { home = HOME, timeOfDay = 9.5, look = 'ranger', rand = Math.random, library = typeof window !== 'undefined', animals = true } = {}) {
  if (library) { try { await (library === true ? loadUAL() : loadUAL(library)); } catch (e) { console.warn('stage: UAL motions not loaded', e); } }
  let renderer = null;
  if (canvasOrRenderer && canvasOrRenderer.isWebGLRenderer) renderer = canvasOrRenderer;
  else if (canvasOrRenderer) {
    renderer = new THREE.WebGLRenderer({ canvas: canvasOrRenderer, antialias: true });
    renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  }
  // the live's renderer (engine/engine.js + look.js): with colour management off, as the live (and src/live-look.js) has it
  if (renderer) { if (!THREE.ColorManagement.enabled) liveRenderer(renderer); else { renderer.shadowMap.enabled = true; renderer.outputColorSpace = THREE.SRGBColorSpace; } }

  const scene = new THREE.Scene();
  // the live's light of the day (game/ambience.js LOOK, src/live-light.js), the sun from the live's direction
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.6);
  const sun = new THREE.DirectionalLight(0xffffff, 0.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 90 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun, sun.target);
  // stage-fix1: a soft fill on her at night (from the camera's side, a little up and to one side), so she always reads
  // on the stream however dark the yard; none by day, weaker indoors where the lamps are on
  const fill = new THREE.PointLight(0xdde6ff, 0, 3.6, 1.4);
  fill.name = 'nana-fill';
  scene.add(fill);
  const FILL = { out: 1.0, in: 0.45 };

  const full = !!(home && home.house);
  const built = full ? buildHome(home) : null;
  // a home in a bigger yard (app/src/zoo-layout.js: the new house in the Zoo yard): the yard's ground height round the house
  if (built && home.groundAt) { const own = built.heightAt; built.heightAt = (x, z) => home.groundAt(x, z, own); }
  let lastCut = null;
  const roofFade = built ? createRoofFade(built.roofs) : null; // (stage-fix3: roofs before the lens go see-through)
  if (built) scene.add(built.root);
  else {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshToonMaterial({ color: 0x8cbf5f }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.name = 'ground'; scene.add(ground);
  }
  // where she can walk (the house walls with the door open, the furniture, the fences)
  let nav = null;
  let pen = null;
  if (built) {
    const h = home.house; const fence = built.fences.find((f) => f.id === 'fence') || { x0: -20, z0: -20, x1: 20, z1: 20 };
    const walls = [
      { ax: h.x0, az: h.z1, bx: h.x1, bz: h.z1, gaps: [{ u0: h.door.at - h.x0 - h.door.w / 2, u1: h.door.at - h.x0 + h.door.w / 2 }] },
      { ax: h.x0, az: h.z0, bx: h.x1, bz: h.z0 }, { ax: h.x0, az: h.z0, bx: h.x0, bz: h.z1 }, { ax: h.x1, az: h.z0, bx: h.x1, bz: h.z1 },
    ];
    // (a bigger yard: its bounds, its solids and its bridges as the home data gives them)
    const bounds = home.bounds || { x0: fence.x0 - 0.5, z0: fence.z0 - 0.5, x1: fence.x1 + 0.5, z1: fence.z1 + 0.5 };
    // the open door leaf (swung out over the porch, build.js: rotation.y -1.2 about its hinge) is a thin wall she goes round
    const L = h.door.w - 0.1; const hx = h.door.at - L / 2; const hz = h.z1 - 0.05; const lx = Math.cos(-1.2) * L; const lz = -Math.sin(-1.2) * L;
    const LL = L * 0.5; // (its hinge part: the tip would shut the spot outside the door)
    const leaf = { id: 'doorLeaf', x: hx + lx * 0.25, z: hz + lz * 0.25, w: 0.08, d: LL, rot: Math.PI / 2 - 1.2 };
    // the porch's posts (build.js porch): nobody walks or lies through them (owner 21/12: the pug lay in a post)
    const P = h.porch; const porchWood = P ? [P.x0 + 0.1, -1.3, 1.3, P.x1 - 0.1].map((x, i) => ({ id: `porchPost${i}`, x, z: P.z1 - 0.1, w: 0.14, d: 0.14 })) : [];
    nav = createNav({ bounds, walls, obstacles: [...built.obstacles.map((o) => (o.sit && o.z > h.z1 ? { ...o, blockSit: true } : o)), leaf, ...porchWood, ...(home.solids || [])], fences: built.fences, passes: [...built.passes, ...(home.passes || [])] });
    pen = built.fences.find((f) => f.id === 'coopFence') || home.pen || null;
    // things in the way only while they stand (stage-polish): as their states are now
    for (const it of Object.values(built.items)) for (const [st, fn] of Object.entries(it.def.toggle || {})) nav.setObstacle(it.id, fn(built.parts[st]?.value ?? 0));
  }
  const spots = built ? resolveSpots(home, built, nav) : { ...DEFAULT_SPOTS, ...(home?.spots || {}) };
  const obstacles = built ? [] : [...(home?.obstacles || [])]; // (the house uses paths, not steering)
  const nana = createNana({ look, spots, obstacles, rand });
  if (nav) nana.planner = (from, to) => nav.path(from.x, from.z, to.x, to.z);
  if (nav) nana.blocked = (x, z) => nav.blocked(x, z); // (the actor's step out of a seat never goes into the table: act-map.js stepOut)
  nana.movers = () => movers(); // (the animals: her walk steps round them)
  // hooks a hand can reach for (nana.reach): the home's ('stove.pot', 'pot', 'door.handle'…) + the caller's
  const hooks = { ...(built?.hooks || {}), ...(home?.hooks || {}) };
  if (built) for (const [k, o] of Object.entries(built.hooks)) { const short = k.split('.').slice(1).join('.'); if (short && !hooks[short]) hooks[short] = o; }
  nana.hooks = hooks;
  nana.object3d.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = !o.userData.noSelfShadow; } });
  scene.add(nana.object3d);
  if (built) { const start = spots.porch; nana.position.set(start.x, start.y || 0, start.z); }

  // the yard's animals
  // the coop's door (its front, in the pen) and the dog's place on the porch
  let coopDoor = null;
  const coopItem = built && home.items.find((i) => i.kind === 'coop');
  if (!coopItem && home?.coopDoor) coopDoor = home.coopDoor;
  if (coopItem) { const r = coopItem.rot || 0; const d = (built.items[coopItem.id].def.size?.[1] || 1.6) / 2 + 0.25; coopDoor = { x: coopItem.at[0] + Math.sin(r) * d, z: coopItem.at[1] + Math.cos(r) * d }; }
  const porchSpot = nav ? { ...nav.nearestFree(-2.1, 1.7), facing: 1.4 } : null; // (by the bench, its length along the porch: across it its head lay in the post)
  // the cat's place on the bed at night (stage-night): on the blanket at the bed's foot, facing her; up from the floor
  // beyond the foot board
  const bedItem = built && Object.values(built.items).find((it) => it.kind === 'bed');
  let catBed = null;
  if (bedItem) {
    const at = (lz) => { const r = bedItem.rot || 0; return { x: bedItem.at[0] + Math.sin(r) * lz, z: bedItem.at[1] + Math.cos(r) * lz }; };
    const f = at(1.25); const top = at(0.7);
    catBed = { floor: f, facing: (bedItem.rot || 0) + Math.PI, top: () => ({ x: top.x, y: (night?.blanket?.now.top ?? 0.34) + 0.005, z: top.z }) };
  }
  let night = null; // (made below: the cat's place reads the blanket's height)
  const zoo = built && animals && pen ? createAnimals({ pen, yard: home.animalYard || { x0: -4.5, x1: 6, z0: 3, z1: 12 }, nav, rand, coopDoor, porchSpot, heightAt: built.heightAt, bed: catBed }) : null;
  // (owner 20/12: "xuyên thú") the animals are moving circles her walk steps round (nana.movers), and they make way: one in her
  // body is pushed off it each frame (stage.movers: + the app's own animals, stage.addMovers(fn))
  const ANIMAL_R = { hen: 0.2, cat: 0.22, dog: 0.34 }; /* (the dog, DOG_K 1.35: its middle; her own 0.25 + 0.3 clearance round it) */ const moverFns = [];
  const ownMovers = () => (zoo ? zoo.list.filter((a) => a.object3d.visible !== false && !a.perch && !a.ridden).map((a) => ({ x: a.object3d.position.x, z: a.object3d.position.z, r: ANIMAL_R[a.kind] || 0.25, obj: a.object3d.position, own: a })) : []);
  const movers = () => [...ownMovers(), ...moverFns.flatMap((f) => f() || [])];
  const HER_R = 0.25;
  // (dog ride) the ridden dog steers round the other animals (its own look-ahead: animals.js stepWalk avoid)
  if (zoo) zoo.dog.avoid = () => (zoo.dog.ride ? movers().filter((m) => m.own !== zoo.dog) : []);
  function yieldToHer() {
    if (nana.bed) return;
    // (on the dog's back: the animals make way for the dog's body under her)
    const riding = zoo && zoo.dog.ridden && !nana.walk; const p = riding ? zoo.dog.object3d.position : nana.position; const HR = riding ? zoo.dog.bodyR : HER_R;
    for (const m of movers()) {
      if (!m.obj || m.own?.flop || m.own?.state === 'brawl' || m.own?.state === 'fly') continue; // (flat out after the run, in a squabble: not shoved)
      const dx = m.obj.x - p.x; const dz = m.obj.z - p.z; const d = Math.hypot(dx, dz); const need = m.r + HR;
      if (d >= need) continue;
      const k = d > 1e-3 ? need / d : 1; const nx = d > 1e-3 ? dx : 1; const nz = d > 1e-3 ? dz : 0;
      const tx = p.x + nx * (d > 1e-3 ? k : need); const tz = p.z + nz * (d > 1e-3 ? k : 0);
      if (nav && nav.blocked(tx, tz) && !(m.own && m.own.kind === 'hen')) continue; // (no room there: her steering waits)
      m.obj.x = tx; m.obj.z = tz;
      if (m.own && m.own.points?.length && !m.own.called) { const q = m.own.points.at(-1); if (Math.hypot(q.x - p.x, q.z - p.z) < need + 0.3) m.own.pickTarget?.(); } // (its target was through her: another one; the dog she called comes to her side all the same)
    }
  }
  if (zoo) scene.add(zoo.group);

  // crops: bed -> stage (0..4), meshes cached
  const crops = {};
  const cropMeshes = {};
  const mat = toonMaterial();
  const bedOf = (id0) => { const id = spots[id0] || built?.items[id0] ? id0 : String(id0).replace(/^bed(\d+)$/, 'bed_$1'); const s = spots[id]; const it = s?.item ? built.items[s.item] : built?.items[id]; return it && (it.kind === 'vegBed' || it.kind === 'flowerBed') ? it : null; };
  function setCrop(bedId, stageIndex) {
    const i = Math.max(0, Math.min(4, Math.round(stageIndex)));
    if (!built) { crops[bedId] = i; return; }
    const it = bedOf(bedId);
    if (!it) throw new Error(`setCrop: no bed "${bedId}"`);
    crops[it.id] = i; if (bedId !== it.id) crops[bedId] = i; // (also under the name asked: bedCarrot, bed1)
    const key = `${it.id}:${i}`;
    for (const [k, m] of Object.entries(cropMeshes)) if (k.startsWith(`${it.id}:`)) m.visible = false;
    if (!cropMeshes[key]) {
      const boxes = it.kind === 'flowerBed' ? flowerBedCrop(i) : vegBedCrop(it.def.crop || it.crop, i);
      const m = new THREE.Mesh(bake(boxes, HOME_COLOURS, [0, 0, 0], 1), mat); m.castShadow = true; m.receiveShadow = true; m.name = `crop:${key}`; m.userData.zTag = { state: `crop:${it.id}`, variant: i };
      it.group.add(m); cropMeshes[key] = m;
    }
    cropMeshes[key].visible = true;
  }
  if (built) { for (const id of Object.keys(home.beds || {})) setCrop(id, 2); if (bedOf('flowers')) setCrop('flowers', 4); }

  // steam over the pot (setState('steam', 1))
  let steam = null;
  if (built?.items.stove) {
    const st = built.items.stove; const p = st.def.steam;
    steam = new THREE.Group(); steam.name = 'steam'; steam.visible = false;
    const sm = new THREE.MeshToonMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 });
    for (let k = 0; k < 4; k += 1) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), sm); b.userData.k = k; steam.add(b); }
    steam.position.set(...p); st.group.add(steam);
  }
  // things that change: laundry, eggs (item parts), steam, the desk lamp, the lamps ('auto' by the hour, 0, 1)
  // stage-night: bedLamp ('auto': with the lamps; 0 / 1: she switched it), curtains (0 open .. 1 drawn), blanket
  // ('made' by day, 0 folded back, 1 up over her)
  const states = { laundry: 0, eggs: 0, steam: 0, deskLamp: 0, lamps: 'auto', snowmanMelt: 0, bedLamp: 'auto', curtains: 0, blanket: 'made' };
  // the snowman melts when it no longer snows: MELT_HOURS game hours from whole to gone (stage-polish)
  const MELT_HOURS = 3;
  let meltHour = null;
  const applyMelt = () => { const g = built?.items.snowman?.group; if (!g) return; const k = states.snowmanMelt; g.scale.set(1 - 0.35 * k, Math.max(0.02, 1 - 0.7 * k), 1 - 0.35 * k); };

  let skyTold = false; // (tintPuddles was called: the page has its own sky)
  let hour = timeOfDay;
  let hourTo = timeOfDay;
  let hourRate = 1;
  // lamps: on in the evening and at night (fading in over ~40 game minutes), off by day
  const lampsOn = (h) => { const a = (x) => Math.min(1, Math.max(0, x)); return h >= 12 ? a((h - 17.6) / 0.7) : a((6.6 - h) / 0.7); };
  let lampDim = 1;
  function applyLight() {
    const d = liveLookAt(hour);
    if (weather) { weather.shade(d); cloudsLit = weather.state.clouds; }
    scene.background = d.sky; if (!skyTold) weather?.tintPuddles(d.sky);
    sun.color.copy(d.sun); sun.intensity = d.sunI;
    hemi.color.copy(d.hemiSky); hemi.groundColor.copy(d.hemiGround); hemi.intensity = d.hemiI;
    sun.position.copy(SUN_DIR).multiplyScalar(40); sun.target.position.set(0, 0, -2);
    if (!built) return;
    const k = states.lamps === 'auto' ? lampsOn(hour) : states.lamps ? 1 : 0;
    const dim = states.lamps === 'auto' ? lampDim : 1; // (the page: how much of their power the lamps have while the sky is still bright, zoo-world.js)
    for (const l of built.lights) {
      const auto = l.state && states[l.state] === 'auto'; // (the bed lamp: with the lamps until she switches it)
      const on = auto ? k > 0 : l.state ? !!states[l.state] : l.kind === 'fire' ? true : k > 0;
      l.light.intensity = on ? l.power * (l.state && !auto ? 1 : l.kind === 'fire' ? Math.max(0.4, k) : k * dim) : 0; // (polish-1: a lamp she switched on herself shines fully, the house's lamps on or off)
    }
    built.glassMat.emissive.setHex(HOME_COLOURS.glow).multiplyScalar(0.55 * k);
  }
  const _hp = new THREE.Vector3(); const _hb = new THREE.Vector3(); // (her hips: the seat's height once they are over it)
  // the night fill: toward the last camera (else in front of her), 1.1 m out, 25° to one side, at the height of her face
  const _fd = new THREE.Vector3();
  function placeFill() {
    const k = nightness(hour);
    if (k <= 0) { fill.intensity = 0; return; }
    const p = nana.position;
    if (camAt) _fd.set(camAt.x - p.x, 0, camAt.z - p.z); else _fd.set(Math.sin(nana.heading), 0, Math.cos(nana.heading));
    if (_fd.lengthSq() < 1e-6) _fd.set(0, 0, 1);
    _fd.normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, 0.44);
    fill.position.set(p.x + _fd.x * 1.1, p.y + 1.35, p.z + _fd.z * 1.1);
    const indoor = built && home.house && p.x > home.house.x0 && p.x < home.house.x1 && p.z > home.house.z0 && p.z < home.house.z1;
    fill.intensity = k * (indoor ? FILL.in : FILL.out);
  }
  function setState(name, value) {
    if (!(name in states) && !built?.parts[name]) throw new Error(`setState: no state "${name}"`);
    states[name] = value;
    const p = built?.parts[name];
    if (p) {
      const v = Number(value) || 0;
      const i = Math.max(0, Math.min(p.steps - 1, p.unit ? Math.round(Math.max(0, Math.min(1, v)) * (p.steps - 1)) : Math.trunc(v)));
      for (const set of p.sets) {
        set.meshes.forEach((m, k) => { m.visible = k === i; });
        const fn = built.items[set.item].def.toggle?.[name];
        if (fn && nav) nav.setObstacle(set.item, fn(i)); // (in the way only while it stands)
      }
      p.value = i;
      if (name === 'snowman') { states.snowmanMelt = 0; applyMelt(); }
      states[name] = p.unit ? Math.max(0, Math.min(1, v)) : i;
    }
    if (name === 'steam' && steam) steam.visible = !!value;
    if (name === 'snowmanMelt') { states.snowmanMelt = Math.max(0, Math.min(1, Number(value) || 0)); applyMelt(); }
    if (name === 'blanket' || name === 'curtains') { night?.set(name, value); states[name] = night ? night.state[name] : value; }
    applyLight();
  }
  // the weather and the small life (stage-life): rain, snow, wind; smoke, fireflies, butterflies
  const weather = built ? createWeather({ scene, built, data: home, rand }) : null;
  const life = built ? createLife({ scene, data: home, rand }) : null;
  // the seasons (stage-season): the trees, the grass, the hills, the blossoms, the fallen leaves
  const season = built ? createSeason({ scene, built, data: home, rand }) : null;
  // the night in the house (stage-night): the blanket, the curtains, the moon through the bedroom window
  night = built ? createNight({ scene, built, data: home }) : null;
  // her beats the house answers (stage-night, nana/bed.js): the bed lamp, the lamps, the blanket, the curtains
  nana.onBeat = (name, value) => { if (name in states && name !== 'snowmanMelt') setState(name, value); };
  nana.isDark = () => nightness(hour) > 0.35; // (getting into bed or out in the dark: the bed lamp first)
  // the nearest window with curtains within 2.5 m of her: { x, z, facing } (facing: toward it), or null
  nana.nearWindow = () => {
    if (!built) return null;
    let best = null; let bd = 2.5; const p = nana.hipPoint ? nana.hipPoint(_hp) : nana.position;
    for (const c of built.curtains) {
      if (c.fixed) continue;
      const h = home.house; const x = c.wall === 'right' ? h.x1 : c.wall === 'left' ? h.x0 : c.at; const z = c.wall === 'front' ? h.z1 : c.wall === 'back' ? h.z0 : c.at;
      const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = { x, z, facing: { front: 0, back: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 }[c.wall] }; }
    }
    return best;
  };
  let cloudsLit = 0;
  applyLight();

  let cutTarget = null;
  let camAt = null; // (the last camera drawn: the rain and the snow fall round it)
  // what she may glance at when she stands or sits still (stage-motion): the hens, the cat, the dog, the camera
  nana.interests = () => {
    const out = [];
    if (zoo) for (const a of zoo.list) if (a.object3d.visible !== false) out.push({ x: a.object3d.position.x, y: a.object3d.position.y + 0.25, z: a.object3d.position.z, kind: a.kind });
    if (camAt) out.push({ x: camAt.x, y: camAt.y, z: camAt.z, kind: 'camera' });
    return out;
  };
  let lastAct = null;
  let bedAway = 0; // (stage-night: how long she has been up and away from her bed by day)
  // Nana as the yard sees her
  const herNow = () => {
    const p = nana.hipPoint(_hb); const m = nana.motion || ''; const h = home?.house; // (her body: off her place while she sits on a bed's edge)
    return { x: p.x, z: p.z, heading: nana.heading, walking: !!nana.walk, sitting: /^sit|^ual_sit|^sew|^knit|^fish/.test(m), lying: /^sleep|lie_down|lie_in|pull_blanket/.test(m), inBed: nana.bed?.phase === 'in',
      indoor: !!h && p.x > h.x0 && p.x < h.x1 && p.z > h.z0 && p.z < h.z1 };
  };
  const stage = {
    get lampDim() { return lampDim; }, set lampDim(v) { if (Math.abs(v - lampDim) > 0.004) { lampDim = v; applyLight(); } },
    scene, renderer, nana, spots, obstacles, hooks, nav, home: built, movers, addMovers: (fn) => moverFns.push(fn), data: home || null, crops, states,
    addHook(name, pointOrObject) { hooks[name] = pointOrObject; },
    get timeOfDay() { return hour; },
    // smooth: the light moves there over about 3 s (the short way round midnight); { instant: true } jumps
    setTimeOfDay(h, { instant = false } = {}) {
      hourTo = ((h % 24) + 24) % 24;
      hourRate = Math.max(0.5, Math.abs((((hourTo - hour) % 24) + 36) % 24 - 12) / 3);
      if (instant) { hour = hourTo; applyLight(); }
    },
    setCrop, setState,
    heightAt: (x, z) => (built ? built.heightAt(x, z) : 0),
    feedHens(point) { if (zoo) zoo.feedHens(point || { x: pen.x0 + 1.0, z: pen.z1 - 1.0 }); },
    animals: zoo,
    // the weather: { kind: 'clear'|'rain'|'snow', intensity 0..1, wind 0..1 }; it comes in over a few seconds
    setWeather(w) { if (weather) { weather.set(w); if (w && w.instant) { weather.update(0, { focus: camAt || nana.position }); applyLight(); } } return stage.weather; },
    /** The sky colour the puddles hold; the live gives its own sky's every frame. */
    tintPuddles(c) { skyTold = true; weather?.tintPuddles(c); },
    get weather() { return weather ? weather.state : { kind: 'clear', intensity: 0, rain: 0, snow: 0, wind: 0, cover: 0, wet: 0, clouds: 0 }; },
    life,
    // the season: 'spring' | 'summer' | 'autumn' | 'winter' (null: the home's own colours); it comes in over ~6 s
    // ({ instant: true } at once). The beds, the flower bed and the wheat field go to the season's stage (SEASON_CROPS)
    // unless { crops: false }. The snow itself is setWeather's.
    setSeason(s, { instant = false, crops = true } = {}) {
      if (!season) return null;
      season.set(s, { instant });
      const c = s && SEASON_CROPS[s];
      if (c && crops) {
        for (const id of Object.keys(home.beds || {})) setCrop(id, c.veg);
        if (bedOf('flowers')) setCrop('flowers', c.flowers);
        if (built.parts.wheat) setState('wheat', c.wheat);
      }
      if (instant) weather?.setGrass(season.grass());
      return season.state.season;
    },
    get season() { return season ? season.state.season : null; },
    seasons: season,
    // something Nana did that the yard answers: 'feed_hens' { point }, 'call_dog', 'pet' (the cat comes, lies by her),
    // 'pet_dog'; her acts life_feed_hens and life_hug_pet send these by themselves. -> true if something answered
    event(name, opts = {}) { return zoo ? zoo.event(name, { nana: herNow(), ...opts }) : false; },
    // 1–3 camera points for a spot (or a spot object)
    cams(spot) { const s = typeof spot === 'string' ? spots[spot] : spot; return s?.cams || []; },
    // hide the walls between camera and target (default: Nana's head) and the roof when inside / above
    cutaway(camera, target = null) {
      if (!built) return { hidden: [], roof: false };
      const T = target ? new THREE.Vector3(target.x, target.y ?? 0.8, target.z) : new THREE.Vector3(nana.position.x, nana.position.y + 0.8, nana.position.z);
      const C = camera.isObject3D ? camera.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(camera.x, camera.y, camera.z);
      const r = cutaway(built.walls, home.house, C, T);
      lastCut = r;
      for (const w of built.walls) w.group.visible = !r.hidden.includes(w.name);
      built.roof.visible = !r.roof;
      built.porchRoof.visible = !(r.roof && C.y > home.house.wallH);
      r.roofs = roofFade.update(C, T, camera.isPerspectiveCamera ? camera : null); // { house, porch, coop, shed, well: opacity }
      return r;
    },
    /** The last cutaway's verdict { hidden, roof, camIn, tgtIn }: the live reads it to soften the outdoor light for a room view. */
    get cut() { return lastCut; },
    roofFade, // (stage-fix3: .enabled = false shows the roofs as they are)
    night, // (stage-night: the blanket, the curtains, the moon; night.settle() puts them where they are going at once)
    setCutTarget(t) { cutTarget = t; },
    update(dt) {
      if (hour !== hourTo) {
        const d = (((hourTo - hour) % 24) + 36) % 24 - 12; // the short way round
        hour = Math.abs(d) <= hourRate * dt + 1e-6 ? hourTo : (((hour + Math.sign(d) * hourRate * dt) % 24) + 24) % 24;
        applyLight();
      }
      nana.update(dt);
      // her feet: the floor under her (the hill's steps), or the spot's own height when she is at it (a seat, the bed)
      if (built && !nana.drive) { // (stage-night: getting into bed or out, the slide sets her height itself)
        let at = !nana.walk && nana.atSpot ? spots[nana.atSpot] : null;
        // (the bed: its edge is the seat she sits on first and last; in it, the bed's height)
        if (nana.bed && spots[nana.bed.spot]) at = spots[nana.bed.spot];
        if (at?.lie && at.sitAt && spots[at.sitAt] && nana.bed?.phase !== 'in') at = spots[at.sitAt];
        // (a seat: the seat's height once her hips are over it; stage-motion2: she stands in front of it first)
        const hp = at?.seat ? nana.hipPoint(_hp) : nana.position;
        const near = at?.lie ? Math.hypot(at.x - nana.position.x, at.z - nana.position.z) < 0.6 : at && Math.hypot(at.x - hp.x, at.z - hp.z) < (at.seat ? 0.08 : 0.2);
        const want = near ? at.y : built.heightAt(nana.position.x, nana.position.z);
        nana.position.y += (want - nana.position.y) * (1 - Math.exp(-dt * 16)); // (16: the bridge's arch, the stairs: her feet keep to the planks)
      }
      placeFill();
      // the bed made again (stage-night): when she folds the blanket by the bed, or once she has been up and away from
      // it a while by day
      if (night && states.blanket !== 'made' && !nana.bed) {
        const bs = spots.bed; const far = !bs || Math.hypot(bs.x - nana.position.x, bs.z - nana.position.z) > 2.5;
        bedAway = far && nightness(hour) < 0.05 ? bedAway + dt : 0;
        if (bedAway > 90) setState('blanket', 'made');
      }
      // her acts the yard answers by itself
      const act = nana.actor.current;
      if (act !== lastAct) {
        lastAct = act;
        if (act === 'life_fold' && night && !nana.bed && spots.bed && Math.hypot(spots.bed.x - nana.position.x, spots.bed.z - nana.position.z) < 2) setState('blanket', 'made');
        if (zoo && act === 'life_feed_hens') { const h = nana.heading; zoo.event('feed_hens', { point: { x: nana.position.x + Math.sin(h) * 1.2, z: nana.position.z + Math.cos(h) * 1.2 } }); }
        if (zoo && act === 'life_hug_pet') zoo.event('pet', { nana: herNow() });
      }
      if (season && season.update(dt, { cover: weather ? weather.state.cover : 0 })) weather?.setGrass(season.grass());
      night?.update(dt, { night: nightness(hour), clouds: weather ? weather.state.clouds : 0, side: nana.bed?.phase === 'in' && /^sleep_side|^sleep_turn/.test(nana.motion || '') ? 1 : 0 });
      // the snowman melts away over a few game hours once it stops snowing (a new snowfall stops the melt)
      if (built?.parts.snowman) {
        if (built.parts.snowman.value > 0 && meltHour != null) {
          let dh = (((hour - meltHour) % 24) + 24) % 24; if (dh > 12) dh = 0; // (the clock set back: no melt)
          if (dh > 0 && (!weather || weather.state.snow < 0.05)) {
            states.snowmanMelt = Math.min(1, states.snowmanMelt + dh / MELT_HOURS); applyMelt();
            if (states.snowmanMelt >= 1) setState('snowman', 0);
          }
        }
        meltHour = hour;
      }
      if (weather) {
        weather.update(dt, { focus: camAt || nana.position, light: hemi.intensity, fall: season ? season.fall() : 0, leafTones: season ? season.leafTones() : null });
        if (Math.abs(weather.state.clouds - cloudsLit) > 0.002) applyLight();
      }
      life?.update(dt, { hour, cooking: !!states.steam, rain: weather ? weather.state.rain : 0, snow: weather ? weather.state.snow : 0, wind: weather ? weather.state.wind : 0, butterflies: season ? season.butterflies() : 6 });
      zoo?.update(dt, { hour, rain: weather ? weather.state.rain : 0, nana: herNow() });
      yieldToHer(); // (the animals make way: none stands in her body)
      if (steam?.visible) for (const b of steam.children) { const t = (nana.time * 0.6 + b.userData.k / 4) % 1; b.position.set(Math.sin(t * 9 + b.userData.k) * 0.03, t * 0.5, 0); b.scale.setScalar(0.6 + t * 1.4); }
    },
    // (target: what the walls are cut for; none: the camera's own cutAt (the director's picture of the house from outside:
    // no wall cut, the roof kept), else her head)
    render(camera, target = cutTarget) { camAt = camera.position || camera; this.cutaway(camera, target ?? camera.userData?.cutAt ?? null); if (renderer) renderer.render(scene, camera); },
    dispose() { renderer?.dispose(); scene.traverse((o) => { o.geometry?.dispose?.(); }); },
  };
  return stage;
}
