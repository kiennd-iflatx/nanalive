/**
 * The merged world for the v2 page (owner 20/12: "Bản ở sở thú hình ảnh ánh sáng ở mức cao nó đẹp. Sao ko lấy dùng"):
 * drawn by the Zoo game's own engine at its high setting, exactly as the v1 page (./main.js) and the game draw it (the
 * game's renderer, look, kit materials, sun, sky, shadows, haze, lamps' night pools, fireflies, weather), with the Zoo
 * private home yard (./zoo-yard.js) and, in place of the cabin, the new house of ../../stage with the new Nana and her
 * animals (stage-life's behaviours in the game's animal models). The stage's own lights and flat snow plane are not used.
 *
 *   const zw = await createZooWorld(stageEl, { hour: () => h, fixedHour, fixedWeather })
 *   zw.engine (the game's), zw.stage (the stage: spots, nav, nana, states), zw.world (the game's World), zw.update(dt, now)
 */
import '../game-copy/client/src/engine/look.js'; // three draws as r128 did: before anything makes a colour
import '../game-copy/client/src/styles/tokens.css';
import * as THREE from 'three';
import { registerPack, setLang } from '../game-copy/client/src/i18n.js';
import { createEngine, createGameEngine } from '../game-copy/client/src/engine/engine.js';
import { gpuWanted, pageGpuFacts } from '../game-copy/client/src/engine/renderer-choice.js';
import { kit, B } from '../game-copy/client/src/engine/kit.js';
import { Registry } from '../game-copy/client/src/engine/registry.js';
import { setEngine, setWorld } from '../game-copy/client/src/game/state.js';
import { World, setPersonAI } from '../game-copy/client/src/game/world.js';
import { PersonAI } from '../game-copy/client/src/game/ai.js';
import '../game-copy/client/src/game/content.js';
import '../game-copy/client/src/game/species.js';
import '../game-copy/client/src/game/species-voxel.js';
import '../game-copy/client/src/game/species-extra.js';
import '../game-copy/client/src/game/life-acts.js';
import { Settings } from '../game-copy/client/src/game/settings.js';
import { updateWater } from '../game-copy/client/src/game/water.js';
import { updateAmbience, holdLook, Ambience } from '../game-copy/client/src/game/ambience.js';
import { runFrameHooks } from '../game-copy/client/src/game/frame-hooks.js';
import { updateFx } from '../game-copy/client/src/game/fx.js';
import { rng, PAL, vary, pick } from '../game-copy/client/src/game/homestead/paint.js';
import { app } from '../game-copy/client/src/game/player.js';
import { mergeAnimalParts } from '../game-copy/client/src/game/part-merge.js';
import { rigidSkin } from '../game-copy/client/src/game/rigid-skin.js';
import gameData from '@shared/game-data';
import { createStage } from '../../stage/src/index.js';
import { createPets } from '../../stage/src/home/pets/index.js';
import { dayTOfHour } from '../../director/film/index.js';
import { updateFpvSky } from '../game-copy/client/src/game/fpv-sky.js';
import { chimneySmoke } from '../game-copy/client/src/game/homestead/chimney-smoke.js';
import { buildZooYard } from './zoo-yard.js';
import { stripIndoor } from './indoor-strip.js';
import { startYardAnimals } from './zoo-animals.js';
import { zooHome, YARD, yardSolids } from './zoo-layout.js';
import { installYardSight } from './yard-sight.js';
import { LIVE_SNOW, LIVE_RAIN } from './live-look.js';
import { createLiveRain, bakeTops } from './live-rain.js';

const viPacks = import.meta.glob('../game-copy/shared/i18n/vi/*.json', { eager: true, import: 'default' });
registerPack('vi', Object.fromEntries(Object.entries(viPacks).map(([f, v]) => [f.split('/').pop().replace(/\.json$/, ''), v])));
setLang('vi');
setPersonAI(PersonAI);

/** The stage's cat, dog and hens in the game's models (species.js cat, dog, chicken); stage-life moves them. */
// (night cat) the cat lifts its head and flicks its tail for a few seconds when it answers a viewer (pet_say)
let catPerkUntil = 0;
// the live's falling weather (its numbers: ./live-look.js): the game's flakes bigger and more; the game's rain off (1 px lines, invisible
// in the video: owner 21/12), ./live-rain.js draws it
Object.assign(gameData.sky.snow, { minPx: LIVE_SNOW.minPx, maxPx: LIVE_SNOW.maxPx, colour: LIVE_SNOW.colour, screen: { low: LIVE_SNOW.screen, medium: LIVE_SNOW.screen, high: LIVE_SNOW.screen } });
gameData.sky.rain.screen = { low: 0, medium: 0, high: 0 };

/** The cat and the dog drawn as the owner's pictures (21/12: the exotic shorthair and the pug, stage/src/home/pets); ?pets=old: the game's
 *  own cat and dog, as before. The one place that says so. */
export const PETS_LOOK = typeof location !== 'undefined' && /[?&]pets=old\b/.test(location.search || '') ? 'old' : 'new';
let livePets = null;
export function perkCat(sec = 4) { catPerkUntil = performance.now() + sec * 1000; livePets?.perk(sec); }
/** opts: { look: 'new' | 'old', her: () => ({ x, y, z, act }), hour: () => h } (for the new pets) -> (dt, camera) => void, with .pets */
export function gameLooks(zoo, { look = PETS_LOOK, ...opts } = {}) {
  const links = []; const pets = look === 'old' ? null : createPets(zoo, opts); livePets = pets;
  const ID = { hen: 'chicken', cat: 'cat', dog: 'dog' };
  const box = new THREE.Box3();
  for (const a of zoo.list) {
    if (pets && a.kind !== 'hen') continue;
    const def = Registry.animals.get(ID[a.kind]);
    if (!def) continue;
    box.setFromObject(a.rig); const want = Math.max(0.2, box.max.y - box.min.y);
    a.rig.traverse((o) => { if (o.isMesh) o.visible = false; });
    const m = def.model(1);
    box.setFromObject(m.g); const has = Math.max(0.2, box.max.y - box.min.y);
    const k = Math.min(1.4, Math.max(0.6, (want / has) * (a.kind === 'hen' ? 1.1 : 1.15)));
    const turn = new THREE.Group(); turn.rotation.y = -Math.PI / 2; turn.scale.setScalar(k); turn.add(m.g); // (the game's animals face +x; the stage's +z)
    m.g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    a.rig.add(turn);
    // (perf 21/12) as the game spawns its own (world.js spawnAnimal): the boxes of one rigid part one mesh, the parts one skinned mesh:
    // the cat, the dog and a hen were 32-33 draw calls each, and as many in the shadow pass; the same boxes, bones and colours
    mergeAnimalParts(m); rigidSkin(m);
    links.push({ a, m, head0: m.head ? m.head.rotation.z : 0, t: Math.random() * 6 });
  }
  const run = (dt, camera = null) => {
    pets?.update(dt, camera);
    for (const L of links) {
      const { a, m } = L; L.t += dt;
      if (m.head && a.head) { m.head.rotation.z = L.head0 - a.head.rotation.x; m.head.rotation.y = a.head.rotation.y; }
      if (a.kind === 'cat' && performance.now() < catPerkUntil) { // head up, a looking round, the tail flicking
        m.head.rotation.z = L.head0 - 0.45; m.head.rotation.y = Math.sin(L.t * 1.6) * 0.5;
        if (m.tail) m.tail.rotation.x = Math.sin(L.t * 9) * 0.55;
      } else if (a.kind === 'cat' && m.tail && m.tail.rotation.x) m.tail.rotation.x *= 0.85;
      if (m.legs && a.legs) m.legs.forEach((leg, i) => { const s = a.legs[i % a.legs.length]; if (s && leg) leg.rotation.z = -s.rotation.x; });
      if (m.wings && a.kind === 'hen') { const f = a.walking || a.state === 'run' ? Math.sin(L.t * 14) * 0.12 : 0; for (const w of [].concat(m.wings)) if (w && w.rotation) w.rotation.x = f; }
    }
  };
  run.pets = pets;
  return run;
}

// the ground's snow (owner 20/12: "làm đéo đẹp đừng có làm"; the blocky cells of ./zoo-snow.js are gone): every up-facing face of the
// yard's lit toon materials (grass, paths, banks, fences' tops, the crowns) turns white as the stage's snow cover grows,
// smooth, no cells; sides stay as they are; water and anything see-through are left alone. One shared uniform.
// by day the snow keeps its light: a soft cool off-white (colours above ~0.6 clip to pure white on lit toon faces: kit.js), a little glow; by night it is lifted
const SNOW_DAY = [0.9, 0.93, 0.97], SNOW_DAY_EMIT = 0.02;
const snowU = { value: 0 }, snowNightU = { value: 0 };
const SNOW_SKY_C = new THREE.Color(0xe4eaf2), SNOW_NIGHT_C = new THREE.Color(0x3a4864);
const indoorU = { value: new THREE.Vector4(1, 1, 0, 0) }, indoorTopU = { value: 0 };
const porchU = { value: new THREE.Vector4(1, 1, 0, 0) }; // (porch-snow: the floor under the porch roof: x0, z0, x1, z1; same top as the house) -- PORCH_NO_SNOW switches it off
const PORCH_NO_SNOW = true; // (x0, z0, x1, z1 of the interior; the wall height under which it is "indoor")
function snowify(root) {
  const seen = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (!m || seen.has(m) || !m.isMeshToonMaterial || m.transparent) continue;
      seen.add(m);
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uSnow = snowU; sh.uniforms.uSnowNight = snowNightU; sh.uniforms.uIndoor = indoorU; sh.uniforms.uIndoorTop = indoorTopU; sh.uniforms.uPorch = porchU;
        sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uSnow;\nuniform float uSnowNight;\nuniform vec4 uIndoor;\nuniform vec4 uPorch;\nuniform float uIndoorTop;\nvoid main() {')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  float snowUp = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  float snowWater = step(1.25 * max(diffuseColor.r, 0.02), diffuseColor.b) * step(diffuseColor.g, diffuseColor.b); // (blue faces: the water stays)
  vec3 snowWp = (inverse(viewMatrix) * vec4(-vViewPosition, 1.0)).xyz;
  float snowIn = step(uIndoor.x, snowWp.x) * step(snowWp.x, uIndoor.z) * step(uIndoor.y, snowWp.z) * step(snowWp.z, uIndoor.w) * step(snowWp.y, uIndoorTop); // (under the house's roof: never snow)
  snowIn = max(snowIn, step(uPorch.x, snowWp.x) * step(snowWp.x, uPorch.z) * step(uPorch.y, snowWp.z) * step(snowWp.z, uPorch.w) * step(snowWp.y, uIndoorTop)); // (and under the porch roof)
  float snowK = uSnow * smoothstep(0.55, 0.9, snowUp) * (1.0 - snowWater) * (1.0 - snowIn);
  float snowLum = dot(diffuseColor.rgb, vec3(0.33));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(${SNOW_DAY.map((v) => v.toFixed(3)).join(', ')}), vec3(0.985, 0.995, 1.0), uSnowNight) * (0.93 + 0.07 * snowLum), snowK);`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += mix(vec3(${SNOW_DAY_EMIT.toFixed(3)}), vec3(0.27, 0.28, 0.30), uSnowNight) * snowK;`);
      };
      m.customProgramCacheKey = () => 'snowU';
      m.needsUpdate = true;
    }
  });
}

export async function createZooWorld(stageEl, { hour, fixedHour = null, fixedWeather = null, superSample = 1 } = {}) {
  // the stream draws at twice its pixels and the browser scales it down (owner: "không sắc nét"): the game's high setting
  // allows a pixel ratio of 2 (settings.js), a desktop screen has 1; on the streaming machine its GPU has room for it
  if (superSample > 1 && (window.devicePixelRatio || 1) < superSample) Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => superSample });
  if (Settings.get('quality') !== 'high') Settings.set('quality', 'high'); // (the live is the game's high setting: its water drifts only there)
  const engine = gpuWanted(pageGpuFacts()).want ? await createGameEngine(stageEl) : createEngine(stageEl);
  if (!engine) throw new Error('WebGL không chạy được');
  setEngine(engine);
  const world = new World('nana-live');
  kit.setRoot(world.staticRoot);
  { // the land round the yard (the slab stands on it), in the yard's grass tones (as ./main.js)
    const r = rng(11);
    for (let x = -90; x <= 90; x += 10) for (let z = -80; z <= 90; z += 10) B(10.02, 0.3, 10.02, vary(pick(PAL.grass, r), r, 0.03), x, -0.32 - YARD.data.slab.height, z);
  }
  world.finalize();
  world.mount(engine.scene);
  setWorld(world);
  app.screen = 'game';
  const yard = buildZooYard(world);
  const yardLife = startYardAnimals(yard.animals, () => app.player); // the Zoo home's farm animals live as in the game (./zoo-animals.js)
  globalThis.__yardLife = yardLife; // (QA: the test runs read it)

  // the new house, Nana and her animals: the stage's scene in the game's (its own sun and sky light out: the game's light)
  const stage = await createStage(null, { home: zooHome(), timeOfDay: hour() });
  const sscene = stage.scene;
  for (const o of [...sscene.children]) if (o.isHemisphereLight || o.isDirectionalLight || (o.isObject3D && o.type === 'Object3D' && !o.children.length && !o.name)) sscene.remove(o);
  // the weather's flat ground planes (wet, snowed: 140 m squares) stay off: the yard has NO ground snow (the game has none either; only falling flakes)
  sscene.traverse((o) => { if (o.isMesh && o.geometry?.type === 'PlaneGeometry' && o.geometry.parameters.width >= 100) o.layers.set(31); });
  engine.scene.add(sscene);
  // the yard's solids for the director's sight (director/live-v2.js boxSight reads the boxes under the home's root): every
  // piece's REAL meshes as boxes (./yard-sight.js, read by ./zoo-yard.js before they are merged: the tree-house's deck,
  // railing, hut and roof, the hill, the fences, the bridge's rails, the trees…), never drawn (layer 31): the camera
  // neither stands in a thing nor looks at her through one
  installYardSight(stage, yard, THREE);
  // the porch lanterns light down onto the porch, not up onto the roof's front (a point light has no shadow: at night the
  // roof glowed orange over the porch): a wide cone downward, the same colour, power and reach
  for (const l of stage.home.lights) {
    const o = l.light; if (!o || !o.isPointLight || !/porchLantern/.test(o.parent?.name || '')) continue;
    const sp = new THREE.SpotLight(o.color, o.intensity, o.distance, 1.2, 0.6, o.decay);
    sp.position.copy(o.position); sp.target.position.copy(o.position).add(new THREE.Vector3(0, -2, 0.6));
    o.parent.add(sp, sp.target); o.parent.remove(o); l.light = sp;
  }
  // (owner 21/12, 21:03 on YouTube: "bật quá mức… mất chi tiết… tương phản quá mức") the table stood under two full ceiling lamps, deep yellow: table, chairs,
  // floor, cat and skin were one orange (hue 23-31°), and the kitchen's corner, out of every lamp's reach, five times darker. The rooms' lamps: weaker,
  // paler, reaching further; the light in between comes from ROOM_NIGHT below
  const ROOM_LAMPS = { power: 0.52, bed: 0.75, reach: 1.28, colour: 0xffe5c6 };
  for (const l of stage.home.lights) {
    if (!/^(kitchen|craft|read|room|bed)Lamp$/.test(l.item || '')) continue;
    l.power *= l.item === 'bedLamp' ? ROOM_LAMPS.bed : ROOM_LAMPS.power; l.light.distance *= ROOM_LAMPS.reach; l.light.color.setHex(ROOM_LAMPS.colour);
  }
  // (bugs 20/12 evening) a little fishing stool at the jetty's end: she sat on nothing there (no seat in reach: the fishing acts fell
  // back to standing, or she fished on the arched bridge where the walk had timed out); the spot is a seat now, its top at her
  // sitting height (0.24 m), a crate stool of the yard's wood
  {
    const je = stage.spots && stage.spots.jettyEnd;
    if (je) {
      const g = new THREE.Group(); g.name = 'fishStool';
      const wood = new THREE.MeshLambertMaterial({ color: 0x9a6a3c }), dark = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.34), wood); top.position.y = 0.215; g.add(top);
      for (const [x, z] of [[-0.17, -0.13], [0.17, -0.13], [-0.17, 0.13], [0.17, 0.13]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.05), dark); l.position.set(x, 0.1, z); g.add(l); }
      const y0 = stage.groundAt ? stage.groundAt(je.x, je.z) : (je.y || 0);
      g.position.set(je.x - Math.sin(je.facing || 0) * 0.05, Number.isFinite(y0) ? y0 : 0, je.z - Math.cos(je.facing || 0) * 0.05); g.rotation.y = je.facing || 0;
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      stage.home.root.add(g);
      je.seat = true; je.stool = true;
    }
  }
  app.player = { g: stage.nana.object3d, name: 'Nana', id: 'nana' };
  // the yard's ground cover (tufts, clumps of the bare stretches: the game's yard code, placed for its own cabin) lay inside the new
  // house, 3 cm over the boards: green by day and white in snow, patches under the desk and along the walls (owner 20/12). Every
  // low triangle inside the house is taken out of the yard's meshes; the snow shader below also skips the indoors.
  stripIndoor(world.staticRoot, stage.data.house);
  // (one clump of tall grass stood right before the porch, between her stage there and the lens: in the corner of every song's wide picture, over the cat)
  stripIndoor(world.staticRoot, { x0: 1, x1: 2.7, z0: 6.2, z1: 9 }, 0, { from: 0.12, top: 1.3, mark: 'porchClump' });
  indoorU.value.set(stage.data.house.x0 + 0.05, stage.data.house.z0 + 0.05, stage.data.house.x1 - 0.05, stage.data.house.z1 - 0.05); indoorTopU.value = stage.data.house.wallH - 0.15;
  { const pc = stage.data.house.porch; if (PORCH_NO_SNOW && pc) porchU.value.set(pc.x0 + 0.05, pc.z0 + 0.02, pc.x1 - 0.05, pc.z1 - 0.05); }
  snowify(world.staticRoot);
  const roofSnow = new Set(); // the stage's snow on the roofs and caps: one shared lambert, soft off-white by day, the old bright by night
  sscene.traverse((o) => { if (o.isMesh && (o.name === 'snowRoof' || o.name === 'snowCap')) { roofSnow.add(o.material); if (o.name === 'snowRoof') o.receiveShadow = false; } }); // (the roof's snow copy takes no shadow map: its stair-stepped shadow edge shimmered along the gable edges)
  // the far view is the game's own (its eye-level view): the faceted sky dome, the sun / moon block, clouds, stars and the painted ring of
  // forest, hills and far mountains (game/fpv-sky.js + fpv-horizon.js, as the game's 3rd-person view draws them); the far plane covers it
  engine.setFarLimit(230);
  let farSnow = null; // the land ring's own shader (a picture): in snow it whitens by the same cover
  const farSnowU = { value: 0 };
  function snowFar() {
    const root = engine.scene.getObjectByName('fpvSky'); if (!root || farSnow === root) return;
    farSnow = root;
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.haze) return;
      const m = o.material, was = m.onBeforeCompile;
      m.onBeforeCompile = (sh) => {
        was(sh); sh.uniforms.uSnowFar = farSnowU;
        sh.fragmentShader = 'uniform float uSnowFar;\n' + sh.fragmentShader.replace('gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon',
          'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.95, 0.99) * diffuse, uSnowFar * 0.8);\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHorizon');
      };
      m.customProgramCacheKey = () => 'fpvHorizonSnow'; m.needsUpdate = true;
    });
  }
  const herNow = { x: 0, y: 0, z: 0, act: '' }; // (what the pets need to know of her)
  // (the yard's paths lie 2.5-4 cm over the ground the walk goes by: as much as a paw is high) what the rain's height map (one
  // read, a few seconds in) says is there: low enough to step on, the paws stand on it
  const pathTop = (x, z) => { const t = rain ? rain.topAt(x, z) : 0; return t > 0.01 && t < 0.075 ? t : 0; };
  const animalsLook = stage.animals ? gameLooks(stage.animals, { hour, lift: pathTop, said: (kind, what, at) => stage.animals.onSay?.(kind, what, at), her: () => { const p = stage.nana.position; herNow.x = p.x; herNow.y = p.y; herNow.z = p.z; herNow.act = stage.nana.actor?.current || ''; return herNow; } }) : () => {};

  // the stage's states the Zoo yard shows: the washing on the Zoo line, the eggs in the Zoo coop's nest
  const show = (part, on) => { const o = yard.parts && yard.parts[part]; if (o) o.visible = !!on; };
  const setState0 = stage.setState.bind(stage);
  stage.setState = (name, value) => { setState0(name, value); if (name === 'laundry') show('laundry_cloths', Number(value) > 0); if (name === 'eggs') show('eggs', Number(value) > 0); };
  show('laundry_cloths', 0); show('eggs', 0);

  // the weather's falling rain, snow and leaves, and the small life's fireflies and butterflies: the game's (ambience.js ->
  // sky-life.js, on its clock or the test switch); the stage's own are off (its snow cover on the ground and the house stay)
  const stageFall = sscene.getObjectByName('weather');
  // (the stage's weather.update sets rain/snow .visible every frame, so a plain `visible = false` came back: pin it off)
  if (stageFall) for (const c of stageFall.children) if (c.isInstancedMesh && /^(rain|snow|splashes|drips|leaves)$|flake|drop|streak/i.test(c.name)) Object.defineProperty(c, 'visible', { get: () => false, set: () => {}, configurable: true });
  const stageSmall = [];
  // the chimney's smoke: the game cabin's (chimney-smoke.js), over the new house's chimney; the stage's box puffs are off
  const hs = stage.data.house, nKids = stage.home.root.children.length, smoke = hs.chimney ? chimneySmoke(stage.home.root, { x: hs.chimney[0], y: hs.ridge + 1.1, z: hs.chimney[1] }) : null;
  const smokeMesh = smoke ? stage.home.root.children[nKids] : null; let smokeUntil = 0; // (smokes only while she cooks / bakes: the steam state, 8 s after it)
  // the steam over the pot in the kitchen: the same soft round puffs, small (owner 21/12: it was square blocks); the stage's own group still says when
  const pot = sscene.getObjectByName('steam'); if (pot) for (const b of pot.children) b.visible = false;
  const potKids = pot ? pot.parent.children.length : 0; const potSteam = pot ? chimneySmoke(pot.parent, { x: pot.position.x, y: pot.position.y - 0.02, z: pot.position.z }, { r0: 0.05, r1: 0.13, rise: 0.62, life: 3.2, drift: 0, a: 0.5, side: 0.4 }) : null; const potMesh = pot ? pot.parent.children[potKids] : null; // (beside the old group, not in it: its blocks are moved every frame)
  sscene.traverse((o) => { if (/^(firefly|butterfly|smoke)$/.test(o.name)) stageSmall.push(o); });
  let release = null;
  const hold = (h) => { if (fixedHour == null) return; if (release) release(); release = holdLook('nana-test', dayTOfHour(h)); };
  hold(fixedHour);

  // the game's frame (./main.js): its light of the hour, night pools, fireflies, weather; then the walls the camera cuts
  const me = { g: stage.nana.object3d };
  const render0 = engine.render;
  engine.render = () => {
    const t = engine.controls.target;
    engine.followSun(t.x, t.z);
    stage.render(engine.camera); // (the stage draws nothing itself: no renderer; it cuts the walls and roofs before the lens)
    render0();
  };
  // fireflies are the game's (sky-life.js: a few strays fly anywhere round the camera): none inside the house (owner 20/12: "đom đóm bay trong phòng ngủ")
  let ffMesh = null;
  const hh = stage.data.house;
  function keepFirefliesOutside() {
    if (!ffMesh) ffMesh = engine.scene.children.find((o) => o.isInstancedMesh && o.geometry.type === 'PlaneGeometry' && o.material.blending === THREE.AdditiveBlending) || null;
    if (!ffMesh || !ffMesh.visible || !ffMesh.count) return;
    const a = ffMesh.instanceMatrix.array; let hit = false;
    for (let i = 0; i < ffMesh.count; i++) {
      const x = a[i * 16 + 12], z = a[i * 16 + 14];
      if (x > hh.x0 - 0.3 && x < hh.x1 + 0.3 && z > hh.z0 - 0.3 && z < hh.z1 + 0.3) { a[i * 16 + 13] = -50; hit = true; }
    }
    if (hit) ffMesh.instanceMatrix.needsUpdate = true;
  }
  // A room view (owner 20/12, many times: "trong nhà rực cam một màu"): the roof is hidden for the camera, so the outdoor sun
  // (golden at 17:00) and the sky's hemisphere tint pour straight in and every wood tone turns the same orange. While the
  // camera is inside, the sun is taken down and its tint pulled to a neutral warm white, the sky light made paler and
  // steadier (the lamps' own warm light stays); it eases in and out so a cut does not pop. Done after the game's ambience,
  // which writes these lights every frame.
  // (bugs 20/12 evening, owner: "17:00 still too yellow/orange") the tint is taken further toward neutral (the dusk sun's gold was
  // only 80 % undone, the sky light's 60 %), and a shot of her inside from outside (a wall cut away, the roof on) counts as a room view too
  const INDOOR = { sun: 0.4, sunTint: 0.95, hemiTint: 0.85, hemiGain: 1.12 };
  const _sunW = new THREE.Color(0xfff3e4), _hemiW = new THREE.Color(0xf4f2f4), _grdW = new THREE.Color(0xd9d3c8);
  const ROOM_NIGHT = { gain: 0.72, tint: 0.55 }, _roomSky = new THREE.Color(0xc4c8e2), _roomGrd = new THREE.Color(0x8a8494); // (the lamps' light come back from the walls: the corners are read, a little cool against the lamps)
  let indoorK = 0;
  function indoorLight(dt) {
    const c = stage.cut;
    const want = !globalThis.__noIndoorLight && c && (c.camIn || c.tgtIn) ? 1 : 0;
    indoorK += (want - indoorK) * (1 - Math.exp(-dt * 6));
    if (indoorK < 0.003) return;
    const k = indoorK * (1 - 0.6 * Math.min(1, Math.max(0, Ambience.night || 0))); // (at night the moon is weak already, the lamps carry)
    const { sun, hemi } = engine;
    sun.intensity *= 1 - (1 - INDOOR.sun) * k; sun.color.lerp(_sunW, INDOOR.sunTint * k);
    const n = indoorK * Math.min(1, Math.max(0, Ambience.night || 0)) * (stage.states.lamps ? 1 : 0);
    if (n > 0.003) { hemi.intensity *= 1 + ROOM_NIGHT.gain * n; hemi.color.lerp(_roomSky, ROOM_NIGHT.tint * n); hemi.groundColor.lerp(_roomGrd, ROOM_NIGHT.tint * n); }
    hemi.intensity *= 1 + (INDOOR.hemiGain - 1) * k; hemi.color.lerp(_hemiW, INDOOR.hemiTint * k); hemi.groundColor.lerp(_grdW, INDOOR.hemiTint * k);
  }
  // The high farm view at night reads dark on a phone: while it is the shot, the sky light is lifted (eased) by NIGHT_LIFT of
  // what the night has taken (main-v2.js sets farmHighOn from the cut); off with ?nightlift=0.
  const NIGHT_LIFT = { hemi: 1.9, moon: 1.35 }; let liftK = 0, farmHighOn = false;
  function nightLift(dt) {
    const night = Math.min(1, Math.max(0, Ambience.night || 0)), want = farmHighOn && !globalThis.__noNightLift ? night : 0;
    liftK += (want - liftK) * (1 - Math.exp(-dt * 1.5));
    if (liftK < 0.003) return;
    engine.hemi.intensity *= 1 + (NIGHT_LIFT.hemi - 1) * liftK; engine.sun.intensity *= 1 + (NIGHT_LIFT.moon - 1) * liftK;
  }
  // the live's rain (./live-rain.js). What the sky sees at every place (roofs, crowns, the bridge, the ground) is read once from
  // above, a few seconds in (the season's decor stands by then) or when the rain starts, whichever is first
  let rain = null, rainWait = 5, stormK = 0;
  function startRain() {
    const holds = (o, q) => { for (let p = q; p; p = p.parent) if (p === o) return true; return false; };
    const keep = engine.scene.children.filter((o) => o === sscene || holds(o, world.staticRoot));
    const hide = [...engine.scene.children.filter((o) => !keep.includes(o)), stageFall, stage.nana.object3d, ...(stage.animals ? stage.animals.list.map((a) => a.object3d) : [])];
    const roofs = [stage.home.roof, stage.home.porchRoof].filter(Boolean).map((o) => [o, o.visible]); // (cut away for this lens perhaps: they still keep the rain out)
    for (const [o] of roofs) o.visible = true;
    const b = stage.data.bounds, area = { x0: b.x0 - 1, z0: b.z0 - 1, x1: b.x1 + 1, z1: b.z1 + 1 };
    const topAt = bakeTops(engine.renderer, engine.scene, area, hide);
    for (const [o, v] of roofs) o.visible = v;
    const waters = yardSolids(undefined, false).filter((s) => s.water).map((s) => { const [x1, z1, x2, z2] = s.rect, a = YARD.toStage(x1, z1), c = YARD.toStage(x2, z2); return [Math.min(a.x, c.x), Math.min(a.z, c.z), Math.max(a.x, c.x), Math.max(a.z, c.z)]; });
    rain = createLiveRain({ cfg: LIVE_RAIN, house: stage.data.house, porch: stage.data.house.porch, topAt, waters });
    rain.topAt = topAt;
    engine.scene.add(rain.group);
  }
  function rainFall(dt) {
    if (!engine.renderer.isWebGLRenderer) return;
    const k = stage.weather.rain;
    if (!rain) { rainWait -= dt; if (k < 0.01 && rainWait > 0) return; startRain(); }
    stormK += ((Ambience.storm && Ambience.weather === 'rain' ? 1 : 0) - stormK) * (1 - Math.exp(-dt / 3));
    const c = stage.cut;
    rain.update(dt, { camera: engine.camera, k, storm: stormK, wind: stage.weather.wind, night: Math.min(1, Math.max(0, Ambience.night || 0)), cut: !!(c && (c.roof || (c.hidden && c.hidden.length))) }); // (cut: the roof or a wall is taken away for this lens: it sees the room)
  }
  let lantern = null;
  function update(dt, now) {
    updateAmbience(dt, true, me, true);
    // (owner 21/12, 18:35 on YouTube: "không nhìn ra da của Nana") at sunset the sky's light is still full and all the lamps burned at full too: skin, wood and
    // walls went into one orange. The lamps come up as the light goes: 30 % at golden hour, all of it from the end of dusk
    { const n = Math.min(1, Math.max(0, ((Ambience.night || 0) - 0.12) / 0.45)); if (globalThis.__lampDim == null) stage.lampDim = 0.3 + 0.7 * n * n * (3 - 2 * n); else stage.lampDim = globalThis.__lampDim; }
    indoorLight(dt);
    nightLift(dt);
    keepFirefliesOutside();
    updateWater(performance.now() / 1000); // (the water's caustic net drifts: the game calls this every frame)
    if (Ambience.weather === 'snow') {
      // the game pulls the sky 55 % toward a pale snow grey (ambience.js SNOW_SKY), at night too: it made a snowy night look like an overcast
      // afternoon. Undo that pull and give back only what the light allows: by day the pale sky, by night a night sky a little lighter.
      const a = 0.55 * (Ambience.intensity || 0), night = Math.min(1, Math.max(0, Ambience.night || 0));
      if (a > 0.001) {
        const bg = engine.scene.background;
        bg.sub(SNOW_SKY_C.clone().multiplyScalar(a)).multiplyScalar(1 / (1 - a));
        bg.lerp(SNOW_SKY_C, a * (1 - night)).lerp(SNOW_NIGHT_C, 0.35 * a * night);
        if (engine.scene.fog) engine.scene.fog.color.copy(bg);
      }
      // no blowing leaves while it snows (the game's leaves: one vertex-coloured instanced mesh straight in the scene)
      for (const o of engine.scene.children) if (o.isInstancedMesh && o.material.isMeshBasicMaterial && o.material.vertexColors) o.visible = false;
    }
    // the game's flakes are 2.4-3.6 px of a game window and ~220 of them; the video is scaled down and compressed (owner 20/12: by day
    // they are almost invisible). LIVE_SNOW (one place): by day many, big, white; at night as before (the game's size x1.5, ~220)
    for (const o of engine.scene.children) {
      if (!(o.isPoints && o.material.map && o.material.sizeAttenuation === false)) continue;
      const nk = Math.min(1, Math.max(0, Ambience.night || 0));
      o.material.size *= 1 + (LIVE_SNOW.nightSizeK - 1) * nk;
      const dr = o.geometry.drawRange; // (the game sets the count only when it changes: keep its own number apart from ours)
      if (dr.count !== o.userData.liveCount) o.userData.liveBase = dr.count;
      const base = o.userData.liveBase;
      if (Number.isFinite(base) && base > 0) { o.userData.liveCount = Math.max(1, Math.round(base * (1 + (LIVE_SNOW.nightCountK - 1) * nk))); o.geometry.setDrawRange(0, o.userData.liveCount); }
      o.material.opacity = Math.min(1, o.material.opacity * (1 + (LIVE_SNOW.dayOpacityK - 1) * (1 - nk)));
    }
    for (const o of stageSmall) o.visible = false;
    // (the game's lantern over the player: 3 m over Nana it lit the house's roof and walls orange at night; the stage
    // has its own soft fill on her)
    if (!lantern) lantern = engine.scene.children.find((o) => o.isPointLight && o.distance === 8 && o.color.getHex() === 0xffd9a0) || null;
    if (lantern) lantern.intensity = 0;
    if (potSteam) { if (pot.visible) potSteam.update(now); else potMesh.visible = false; }
    if (smoke) { if (stage.states?.steam) smokeUntil = now + 8000; if (now < smokeUntil) smoke.update(now); else if (smokeMesh) smokeMesh.visible = false; }
    rainFall(dt);
    stage.tintPuddles(engine.scene.background);
    runFrameHooks(now);
    updateFx(dt);
    animalsLook(dt, engine.camera);
    yardLife.update(dt, engine.camera, !!Ambience.phase);
    const nt = Math.min(1, Math.max(0, Ambience.night || 0)); snowNightU.value = nt;
    for (const m of roofSnow) { m.color.setRGB(0.86 + 0.1 * nt, 0.89 + 0.09 * nt, 0.93 + 0.06 * nt); m.emissive.setRGB(0.02 + 0.08 * nt, 0.025 + 0.09 * nt, 0.035 + 0.105 * nt); }
    snowU.value = Math.min(1, Math.max(0, stage.weather.cover * 1.6));
    updateFpvSky(dt, engine.camera, engine); snowFar(); farSnowU.value = snowU.value;
  }
  return { engine, world, stage, yard, yardLife, update, pets: animalsLook.pets || null, get rain() { return rain; }, setFarmHigh: (on) => { farmHighOn = !!on; } };
}
