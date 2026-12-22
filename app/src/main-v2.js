/**
 * Nana Live's page on the new stage (?stage=v2): the new Nana in her new home (../../stage: createStage, the live's
 * look and light), her body (./body-v2.js, driven by the brain through ./link.js, the same protocol as ./body.js), the
 * film director (../../director, reading her through director/live-v2.js; the walls between the camera and her cut
 * away by stage.render) and the film look, the game clock's hour, her lines as subtitles, the brain's music.
 * The old world (./main.js, the game's homestead and character) stays the default until the stream switches to v2.
 *
 *   /?stage=v2&stream=1   the streaming machine's page      &hud=1  a small line of what runs (dev)
 * Test switches (a daytime test at any hour; nana-ops): &hour=10 (a fixed game hour: the light, the film look, the hour
 * and night the brain reads, the director's phase), &weather=clear|rain|snow (else the live weather),
 * &clock=real|game (the live clock, app/src/live-clock.js: real Vietnam time by default, or the game's 90-minute day),
 * &season=spring|summer|autumn|winter (else the home's own colours).
 * window.__nana (QA): as on the old page: state(), cmd(op, args), director, body, stage, cutlog, beat(), shape().
 * (The page's own parts (subtitles, music, the brain's commands, the dissolve, the cut log) are ./main.js's, copied:
 * when v2 is the only world, ./main.js goes and this file stays.)
 */
import '../game-copy/client/src/engine/look.js'; // FIRST: the game's colours and lights (r128 rules), before any colour
import { Raycaster, Vector3 } from 'three';
import gameData from '@shared/game-data';
import { homestead } from '@shared/homestead';
import { checkCmd, makeLimiter } from '@shared/resident-bridge';
import { windAt } from '@shared/world-clock';
import { worldNow } from '../game-copy/client/src/game/server-clock.js';
import { ACT_MAP, loadBeasts } from '../../stage/src/index.js';
import { createZooWorld, perkCat } from './zoo-world.js'; // (map-zoo 20/12: the Zoo yard + the new house, drawn by the game's engine at high)
import { startDirector } from '../../director/live.js';
import { STREAM_STYLE_V2 } from '../../director/shots.js';
import { readStageState, stageSight, readPerson } from '../../director/live-v2.js';
import { bpmOf } from '../../director/scripts.js';
import { dayTOfHour } from '../../director/film/index.js'; // (no film look: the game has none)
import { clockMode, hourAt as liveHourAt, phaseOfHour, dayAt } from './live-clock.js'; // (interaction-first: the ONE live clock)
import { liveWeatherAt } from './live-weather.js'; // the live's own weather: long calm spells (the game's clock is left as it is)
import { Sound } from '../game-copy/client/src/audio/sound.js'; // the game's own sound: ambience by hour and weather, animals
import { feel } from '../game-copy/client/src/ui/feeling-bubbles.js'; // the game's stickers over a head
import { app as gameApp } from '../game-copy/client/src/game/player.js';
import { fxSparks, fxRing } from '../game-copy/client/src/game/fx.js';
import { Ambience, holdLook } from '../game-copy/client/src/game/ambience.js';
import './feelings.css';
import { createBodyV2 } from './body-v2.js';
import { createVisitors } from './visitors.js'; // (visitors: viewers who chat come in as blocky Zoo people, docs/VISITORS.md)
import { lensScale } from './lens-scale.js';
import { createVisitorsUi } from './visitors-ui.js';
import { createCampfire } from './campfire.js';
import VSPOTS from '../../stage/data/visitor-spots.json' with { type: 'json' };
import { createPetShow } from './pet-show.js';
import { createPerform } from './perform-v2.js'; // (donations) the fx / dance / wear ops
import { createSong } from './song/show.js'; // (the song show, docs/SONG-SHOW.md) op song: she sings one part of a song
import { createIncidents } from './incidents-v2.js'; // (incidents) the brain's surprises: hens loose, the duck parade, the cow's kick, the cat on the roof, the dog's butterfly, the snowman, a fish
import { createWatchdog } from './cam-watchdog.js';
import { createFrameProbe, createWatch } from './frame-probe.js';
import { createFrameBudget } from './frame-budget.js';
import { connectLink } from './link.js';
import { createWorldV2 } from './world-v2.js';
import { createBoardV2 } from './board-v2.js'; // (interact) the recipe / project board
import { startSound } from './sound-v2.js';
import { mountLiveUi } from './ui-live.js'; // the overlays (info strip, study, poll, name tags, holiday decor): ui-live.js
import { pixelIcon } from '../game-copy/client/src/ui/icons.js';
import { animalIds } from './ui-names.js';
import { langMode, setLangMode, setSubLang, setPair, showSecond } from './ui-kit.js';
import { songSecond } from './song/ui.js'; // (i18n) both languages: English big, the audience's language small under it
import { subtitleLines } from './subtitle.js';
import { createStaleSweep } from './stale-sweep.js';

const Q = new URLSearchParams(location.search);
const STREAM = Q.get('stream') === '1';
if (Q.get('clean') === '1') document.documentElement.classList.add('nana-clean'); // (a clip: only the picture, as tall or wide as the window)
// the test switches: a fixed hour, weather, season (none: the game clock's)
const FIX_HOUR = Q.has('hour') && Number.isFinite(Number(Q.get('hour'))) ? ((Number(Q.get('hour')) % 24) + 24) % 24 : null;
const FIX_WEATHER = ['clear', 'rain', 'snow'].includes(Q.get('weather')) ? Q.get('weather') : null;
const FIX_SEASON = ['spring', 'summer', 'autumn', 'winter'].includes(Q.get('season')) ? Q.get('season') : null;
const CLOCK = clockMode(Q.get('clock')); // real (Vietnam time, default) | game (the game's 90-minute day)
const hourNow = () => (FIX_HOUR != null ? FIX_HOUR : liveHourAt(worldNow(), CLOCK));
const phaseNow = () => phaseOfHour(hourNow());
const weatherNow = () => {
  if (FIX_WEATHER) return { kind: FIX_WEATHER, intensity: FIX_WEATHER === 'clear' ? 0 : 0.8, wind: FIX_WEATHER === 'clear' ? 0.1 : 0.4 };
  const now = worldNow(), w = liveWeatherAt(now);
  return { kind: w.kind, intensity: w.intensity || 0, wind: windAt(now) || 0 };
};

// a test hour or weather: the game's ambience (sky-life: rain, snow, leaves, clouds, fireflies) reads this instead of its clock
if (FIX_WEATHER || FIX_HOUR != null) globalThis.__nanaWx = { kind: FIX_WEATHER || 'clear', intensity: FIX_WEATHER && FIX_WEATHER !== 'clear' ? 0.8 : 0, storm: false };
// (20/12) no test switch: the sky (flakes, rain, light, sound = the game's ambience) reads the LIVE's weather too, the same as the
// info strip's word. Before, the ambience kept the game's own clock (snow on every spell of a winter month) while the label read
// liveWeatherAt: flakes fell under "Clear".
else Object.defineProperty(globalThis, '__nanaWx', { configurable: true, get: () => { const w = liveWeatherAt(worldNow()); return { kind: w.kind, intensity: w.intensity || 0, storm: !!w.storm }; } });

/* ── The stage: renderer, the home and Nana, the camera the director moves ── */
const stageEl = document.getElementById('stage');
const zw = await createZooWorld(stageEl, { hour: hourNow, fixedHour: FIX_HOUR, fixedWeather: FIX_WEATHER, superSample: Number(Q.get('ss')) || 1 });
const { stage } = zw;
// (owner 20/12 "xuyên thú") the yard's farm animals are moving circles her walk steps round (they make way for her already: the
// game's nav.js separate, she is its fixed agent: zoo-animals.js)
stage.addMovers?.(() => zw.yardLife.list.filter((a) => a.g && a.g.visible !== false).map((a) => ({ x: a.g.position.x, z: a.g.position.z, r: Math.min(1.2, a.r || 0.4) })));
const canvas = zw.engine.renderer.domElement;
if (FIX_SEASON) stage.setSeason(FIX_SEASON, { instant: true });
let weatherSet = '';
/** The weather on the stage (the game clock's, or the test switch): set when it changes (it comes in over a few seconds). */
function applyWeather(instant = false) {
  const w = weatherNow(), key = `${w.kind}:${w.intensity.toFixed(1)}:${w.wind.toFixed(1)}`;
  if (key === weatherSet) return;
  weatherSet = key; stage.setWeather({ ...w, instant });
}
applyWeather(true);
const world = createWorldV2({ stage, root: stageEl, fixedSeason: FIX_SEASON }); // the brain's world {season, project, state} and diary {text}
const board = createBoardV2({ root: stageEl }); // (interact) op board: the recipe / project card at the left edge
/** The engine: the game's (zoo-world.js; its render cuts the house's walls before the lens, then draws the world). */
const engine = zw.engine;
let camera = engine.camera;
// the scene's sight test (the director's hidden, cover and lens checks): every box of the home exactly (director/live-v2.js
// boxSight: the items, the porch with its posts and rails, the door) and the walls and roofs as the stage cuts them for
// each camera (houseBlocker); the director's own grid gets nothing to fold (an empty root: ready at once)
const sightWorld = zw.world; // (the director's own grid folds it, but the page's sight below replaces that grid: stageSight holds the yard's real pieces)
const boxesBlocked = { count: () => sightNow.boxes.count() };
let sightNow = null;
const sightWrap = () => (sightNow = stageSight(stage)); // (director/live-v2.js: the home's and the yard's boxes, the walls and roofs as cut)

/* ── Subtitles and music (as ./main.js) ── */
const subEl = document.getElementById('sub');
let subTimer = 0, talkingUntil = 0;
setLangMode(langMode(Q)); songSecond.on = showSecond(); // English only by default; ?ui=both = the old pairs; ?lang=vi = Vietnamese only
function subtitle(text, talk = true, en = '', plain = false) {
  if (plain) subEl.textContent = '', subEl.append(Object.assign(document.createElement('div'), { textContent: text }));
  else setPair(subEl, text, en, { enSize: '80%' }); // (i18n) her line, the English one smaller and softer under it
  const ms = Math.min(12000, 3000 + Math.max(text.length, (en || '').length * 0.8) * 70);
  if (talk) talkingUntil = performance.now() + ms;
  clearTimeout(subTimer);
  subTimer = setTimeout(() => { subEl.textContent = ''; }, ms);
}
let audio = null, songDuck = false; // (songDuck: she sings, the background music waits)
function fadeTo(a, to, done, sec = 1) { // (per element, so two songs can cross-fade)
  clearInterval(a._fade);
  let n = 0; const from = a.volume, steps = Math.max(5, Math.round(sec * 10));
  a._fade = setInterval(() => { n++; a.volume = Math.max(0, Math.min(1, from + (to - from) * n / steps)); if (n >= steps) { clearInterval(a._fade); if (done) done(); } }, 100);
}
const music = { title: '', bpm: 60 };
const retire = (a, sec) => fadeTo(a, 0, () => { a.pause(); a.removeAttribute('src'); }, sec);
// {url, title, volume (the track's loudness-matched gain), fade (sec: cross-fade, or fade-out when url is null)}
function playMusic({ url, title, volume, fade }) {
  const sec = fade > 0 ? fade : 1;
  if (!url) { if (audio) { const a = audio; audio = null; retire(a, sec); } music.title = ''; return; }
  if (audio) retire(audio, sec);
  const a = new Audio(); a.loop = true; a._want = volume == null ? 0.6 : volume; a.volume = 0; a.src = url; audio = a;
  music.title = title || url.split('/').pop();
  music.bpm = bpmOf(url.split('/').pop()) || bpmOf(title);
  if (songDuck) { a._was = a._want; return; } // (she is singing: it waits, silent; it starts when her song is over)
  a.play().then(() => { if (audio === a) fadeTo(a, volume == null ? 0.6 : volume, null, sec); }).catch((e) => console.warn('[nana] music:', e.message));
}
// the stream records the page's sound: a silent tone keeps the sound card running until the brain's music comes
if (STREAM) {
  try {
    const ac = new AudioContext(), osc = ac.createOscillator(), g = ac.createGain();
    osc.frequency.value = 30; g.gain.value = 1e-4; osc.connect(g).connect(ac.destination); osc.start();
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch (e) { console.warn('[nana] silent tone:', e.message); }
}
// the place's sound is the game's (audio/sound.js: rain, wind, crickets, birds by the hour and weather; its calls for the
// animals); sound-v2.js keeps only what the game lacks (the stove, the knife, the broom, the water, her steps, her hum)
Sound.hushZone(true); // (the game's own tune off: the music is the brain's)
if (typeof window !== 'undefined') window.dispatchEvent(new Event('pointerdown')); // (the game's sound unlocks on a gesture; the stream has none)
const sound = startSound({ stage, camera, beat: () => beatNow() }); // the place's own sound under the music (app-sound, WebAudio; ?sound=0: none; her hum on the music's beat)
const beatNow = () => (audio && !audio.paused && audio.readyState >= 2 ? { pos: audio.currentTime * music.bpm / 60, bpm: music.bpm, playing: true } : null);

/* ── Body + the brain's link ── */
let link = null, ctl = null;
const clock = { hour: hourNow, night: () => phaseNow() === 'night', weather: () => weatherNow().kind, ground: () => { const w = stage.weather || {}; return { cover: w.cover || 0, wet: w.wet || 0 }; } };
const body = createBodyV2({ stage, emit: (ev) => link && link.send(ev), data: gameData.resident, clock, brainNames: Object.keys(homestead().spots), toys: zw.yard.toys, animals: zw.yardLife });
body.spawn();
// (donations: the brain's fx / dance / wear ops; ?try=dance:twist,fx:fireworks,wear:raincoat in the lab)
const perform = createPerform({ stage, body, ctl: () => ctl, scene: engine.scene, camera: () => engine.camera, night: () => phaseNow() === 'night' || lampDark(hourNow()) > 0.3 });

/* ── Her stickers and the animals' reactions: the game's (ui/feeling-bubbles.js, game/feelings.js, game/feed-react.js) ── */
const gameNana = gameApp.player; // {g: her object3d} (zoo-world.js); the game's Nana sticker sheet is her 'look.character'
gameNana.look = { character: 'nana' }; gameNana.tagTop = 1.5;
const DRAWN_TO_FEELING = { heart: 'loving', cake: 'hungry', question: 'puzzled', idea: 'happy', sleep: 'sleepy', music: 'happy', smile: 'laugh', star: 'smug', flower: 'loving', tear: 'sad', gift: 'happy', sun: 'happy', rain: 'sad', snow: 'happy' };
stage.nana.sticker = (kind, sec = 2.2) => feel(gameNana, DRAWN_TO_FEELING[kind] || kind, Math.round(sec * 1000));
/* ── Visitors (docs/VISITORS.md): the chat's viewers in her home (./visitors.js), their tags and bubbles (./visitors-ui.js),
 * the campfire they sit round at night (./campfire.js), their steps and the gate's bell (sound-v2.js) ── */
const campPlace = VSPOTS.places.campfire;
const campfire = createCampfire({ parent: stage.scene, at: { x: campPlace.fire[0], z: campPlace.fire[1] }, ring: campPlace.ring, groundAt: (x, z) => (stage.home?.heightAt ? stage.home.heightAt(x, z) : 0) });
{ const nc = stage.spots.nana_campfire; if (nc && nc.seatTop != null && !nc.raised) { nc.y = +(nc.y + Math.max(0, nc.seatTop - 0.24)).toFixed(3); nc.raised = true; } } // (her stool's top over her sit pose's 0.24 m)
const visitorAgent = (v) => (v._agent ||= { g: v.nana.object3d, look: { character: 'visitor' }, tagTop: 1.25, s: 1 });
stage.soundQueue = [];
const visitors = createVisitors({
  stage, body, emit: (ev) => link && link.send(ev),
  isNight: () => phaseNow() === 'night' || lampDark(hourNow()) > 0.5,
  danceNow: () => perform.state().dance,
  lineSide: (id) => { const l = ctl && ctl.director.line; return l && l.id === id ? l.side : null; },
  feel: (v, feeling, ms) => feel(v ? visitorAgent(v) : gameNana, feeling, ms),
  sound: { bell: (at, k = 1) => stage.soundQueue.push({ kind: 'bell', at: { x: at.x, y: 1.5, z: at.z }, g: 1.6 * k }) },
});
stage.walkers = () => visitors.walkers();
const visitorsUi = createVisitorsUi({ root: stageEl });
/* Her sticker sits right over her head and is made for the stream (owner 20/12: "nhỏ, sai vị trí, mờ"): the game puts a
 * sticker above a person's NAME TAG (tag-anchor.js, 50 px over the head); the live has no tag, so the anchor is her head
 * bone and the tag's pixels are taken back (the game's own nameTagTop + tagPx, solved for metres each frame); the size is
 * the game's SIZE() hook (window.__feelSize) at 1.5 x the atlas cell in device pixels (the cell is 128 px: more is blur),
 * and the bubble's position is snapped to whole device pixels (a will-change layer at a half pixel is resampled: blur). */
const headBone = stage.nana.model?.bones?.HeadTop_End || stage.nana.model?.bones?.Head;
const _hv = new Vector3();
window.__feelScale = (a) => { // (close-ups: the sticker grows with the head, up to 1.45: the drawing is 128 px)
  if (!a?.g) return 1;
  _hv.copy(a.g.position); _hv.y += 1.4 * (a.g.scale?.y || 1);
  return lensScale(engine.camera, engine.camera.position.distanceTo(_hv), { min: 1, max: 1.45 });
};
function stickerFit() {
  const cam = engine.camera; const dpr = window.devicePixelRatio || 1;
  window.__feelSize = Math.round(1.5 * 128 / dpr);
  if (!headBone || !cam.isPerspectiveCamera) return;
  headBone.getWorldPosition(_hv);
  const dist = Math.max(0.5, cam.position.distanceTo(_hv));
  const ppm = window.innerHeight / (2 * Math.tan((cam.fov * Math.PI) / 360) * dist); // css px per metre at her head
  const tagPx = (46 * Math.max(0.7, Math.min(1, cam.zoom / 1.6)) + 4); // (ui/feeling-bubbles.js: the tag's room over a person)
  gameNana.tagTop = _hv.y + 0.1 - stage.nana.position.y - 0.3 - tagPx / ppm;
}
function stickerSnap() {
  const dpr = window.devicePixelRatio || 1;
  for (const el of document.querySelectorAll('.feelings .feel:not([hidden])')) {
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(el.style.transform);
    if (m) el.style.transform = `translate(${Math.round(m[1] * dpr) / dpr}px, ${Math.round(m[2] * dpr) / dpr}px)`;
  }
}
const animalAgent = (a) => (a._agent ||= { g: a.object3d, s: 1 });
function animalReact(list, feeling, call, color) {
  list.forEach((a, i) => {
    if (!a || a.object3d.visible === false) return;
    setTimeout(() => {
      const p = a.object3d.position;
      feel(animalAgent(a), feeling, 1600); fxSparks(p.x, p.y + 0.5, p.z, { count: 8, color, speed: 2.4, up: 2 }); fxRing(p.x, p.z, { color: 0x7ed957, from: 0.3, to: 1.4, dur: 0.5 });
      if (i === 0) Sound.animal(call);
    }, 250 + i * 220);
  });
}
// (owner 20/12) the cat and the dog squabble: the camera cuts to it (a world beat holding the two and her running over)
// (follow-up 20/12) cut at once (now), pinned for the squabble's whole length (pin: the director holds it, only a lens in a
// thing cuts it), the stare spot and the run spot (where the cloud comes) both in the picture, the lens's line to them clear
// (not free: a wall or a trunk before the cloud is no picture); the cloud and its words hidden while out of the lens's sight
const fightCut = (q, pri = 3, run = null, pin = null) => {
  if (!ctl) return; const m = run ? { x: (q.x + run.x) / 2, z: (q.z + run.z) / 2 } : q; const at = { x: m.x, y: 0.5, z: m.z };
  const pts = [q, ...(run ? [run] : [])].flatMap((p) => [{ x: p.x - 0.6, y: 0.2, z: p.z - 0.6 }, { x: p.x + 0.6, y: 1.3, z: p.z + 0.6 }]);
  ctl.event({ kind: 'world', priority: pri, now: true, point: at, frame: { key: 'petFight', at, look: at, pts, dist: [3.4, 5.4], heights: [1.1, 1.8], fov: 46, free: false, hold: [6, 8], ...(pin ? { pin } : {}) } });
};
fightCut.holding = () => { const c = ctl && ctl.director.current; return !!(c && c.world === 'petFight'); };
const petShow = createPetShow({ stage, scene: engine.scene, Sound, cut: fightCut, seen: (p) => !(sightNow && sightNow({ x: camera.position.x, y: camera.position.y, z: camera.position.z }, p)) });
let reactAct = '';
let scoldBeat = false;
function reactTick() {
  const act = body.shown.act || '';
  // (follow-up 20/12: the scolding's beat at the act's start framed the dog still running, her half turned away) the beat once
  // she is off the dog, facing it, hands on her hips: the lens on her front three-quarter (sideMax), her face and the flat dog
  if (scoldBeat && act === 'life_scold_dog' && !stage.nana.riding && body.state.akimbo && stage.animals && ctl) {
    scoldBeat = false;
    const d = stage.animals.dog.object3d.position; const n = stage.nana.position; const hd = stage.nana.heading;
    const at = { x: n.x * 0.6 + d.x * 0.4, y: 0.75, z: n.z * 0.6 + d.z * 0.4 };
    const dh = stage.animals.dog.object3d.rotation.y; const fx = Math.sin(dh) * 0.55, fz = Math.cos(dh) * 0.55; // (the flat dog's nose and tail)
    const pts = [{ x: d.x + fx, y: 0.15, z: d.z + fz }, { x: d.x - fx, y: 0.15, z: d.z - fz }, { x: n.x, y: 1.55, z: n.z }, { x: n.x, y: 0.75, z: n.z }];
    // (three-quarter: 25-75° off her face, the side the dog's line leaves open; never straight over the dog at her)
    const side = hd + (((d.x - n.x) * Math.cos(hd) - (d.z - n.z) * Math.sin(hd)) > 0 ? -0.87 : 0.87);
    ctl.hint({ cam: 'MED' });
    ctl.event({ kind: 'world', priority: 3, now: true, point: at, frame: { key: 'dogScold', at, look: at, pts, dist: [2.6, 3.4], heights: [1.15, 1.45], fov: 40, free: false, side, sideK: 60, sideMax: 25, hold: [8, 10] } });
  }
  if (act === reactAct) return; reactAct = act;
  if (act !== 'life_scold_dog') scoldBeat = false;
  const zoo = stage.animals; if (!zoo) return;
  const near = (list, r) => list.filter((a) => a && Math.hypot(a.object3d.position.x - stage.nana.position.x, a.object3d.position.z - stage.nana.position.z) < r);
  if (act === 'life_feed_hens') setTimeout(() => animalReact(near(zoo.hens, 6).slice(0, 3), 'happy', 'chicken', 0xffd23f), 1200);
  else if (act === 'life_scold_dog') scoldBeat = true;
  else if (act === 'life_ride_dog' && ctl) { // (owner 20/12, live check) the ride: side / three-quarter at the dog's height + 1 m, 3-5 m off;
    // the scolding: her face and the flat dog in one picture
    const d = zoo.dog.object3d.position; const n = stage.nana.position; const ride = act === 'life_ride_dog';
    const at = ride ? { x: d.x, y: 0.9, z: d.z } : { x: (d.x + n.x) / 2, y: 0.6, z: (d.z + n.z) / 2 };
    const pts = ride ? [{ x: d.x, y: 0.1, z: d.z }, { x: n.x, y: n.y + 1.5, z: n.z }] : [{ x: d.x, y: 0.05, z: d.z }, { x: n.x, y: 1.45, z: n.z }, { x: n.x, y: 0.1, z: n.z }];
    if (!ride) ctl.hint({ cam: 'MED' });
    ctl.event({ kind: 'world', priority: ride ? 2 : 3, point: at, frame: { key: ride ? 'dogRide' : 'dogScold', at, look: at, pts, dist: ride ? [3, 5] : [2.6, 4], heights: ride ? [1.5, 1.8] : [1.1, 1.5], fov: 46, free: !ride, hold: ride ? [6, 8] : [8, 10] } });
  }
  else if (act === 'life_hug_pet') setTimeout(() => animalReact(near([zoo.cat, zoo.dog], 4).slice(0, 1), 'loving', 'cat', 0xff8fb0), 1500);
}
/** pet_say {who:'cat', text, feeling}: the cat lifts its head, a game feeling bubble over it, the line as a subtitle
 * ("🐱 Mèo: …", not Nana's talking), the camera takes the cat for a short beat (the director's world beat, only while she sleeps). */
let petCutAt = -Infinity;
function petSay(raw, done) {
  const cat = stage.animals && stage.animals.cat;
  const text = String(raw.text || '').slice(0, 200);
  if (!cat || !text) return done(false, 'no cat');
  const l = subtitleLines({ ...raw, op: 'pet_say' }, text); subtitle(l.text, false, l.en, l.plain);
  perkCat(5);
  feel(animalAgent(cat), /^[a-z]+$/.test(raw.feeling || '') ? raw.feeling : 'happy', 3200);
  const p = cat.object3d.position;
  if (ctl && performance.now() - petCutAt > 12000) {
    const at = { x: p.x, y: p.y + 0.3, z: p.z };
    const h = (stage.data || {}).house || {}, inside = p.x > h.x0 && p.x < h.x1 && p.z > h.z0 && p.z < h.z1;
    if (inside) { // on the bed: the night bedroom wide has the cat and her in it (a lens ring round the cat would be outside the walls)
      ctl.hint({ cam: 'WIDE' });
      if (ctl.event({ kind: 'chat', priority: 2, early: true })) petCutAt = performance.now();
    } else if (ctl.event({ kind: 'world', priority: 2, point: at, frame: { key: 'cat', at, look: at, pts: [at, { x: p.x, y: p.y + 0.6, z: p.z }], dist: [2.2, 4], heights: [0.9, 1.5], fov: 42, free: true, hold: [7, 9] } })) petCutAt = performance.now();
  }
  return done(true);
}
/** pet_call {animal: 'cat'|'dog'} (live check 20/12: she hugged air on the porch): the pet trots over the walk grid to her side
 *  (the stage's pet_dog / pet_cat event: beside her, facing her, it stays) before the brain's hug; a little wag / a bubble. */
function petCall(raw, done) {
  const zoo = stage.animals; const a = zoo && (raw.animal === 'dog' ? zoo.dog : zoo.cat);
  if (!a || a.object3d.visible === false) return done(false, 'no pet');
  if (a.ride || a.ridden || a.flop || zoo.fight) return done(false, 'busy');
  // beside her (her left, else her right…), just outside the room the stage keeps round her body (stage/src/index.js
  // yieldToHer: a target closer than that is dropped for another one: the dog wandered off before the hug)
  const n = stage.nana.position, h = stage.nana.heading, d = raw.animal === 'dog' ? 1.1 : 0.85;
  let to = null;
  for (const ang of [90, -90, 60, -60, 120, -120, 30, -30]) {
    const r = h + ang * Math.PI / 180, x = n.x + Math.sin(r) * d, z = n.z + Math.cos(r) * d;
    if (!stage.nav || !stage.nav.blocked(x, z)) { to = { x, z }; break; }
  }
  if (!to) { stage.event(raw.animal === 'dog' ? 'pet_dog' : 'pet_cat'); return done(true); }
  a.hold = false; a.called = true; a.goTo(to.x, to.z);
  // (a trot, not a stroll: the brain waits 4 s; the stage's walk speed is 0.55-0.8 m/s)
  a.state = 'run'; a.runK = 2.2;
  a.onArrive = () => {
    a.runK = null; a.object3d.rotation.y = Math.atan2(stage.nana.position.x - a.pos.x, stage.nana.position.z - a.pos.z); a.rest(25, false);
    // (it stays by her through the hug: no new idea of its own for 12 s)
    a.hold = true; a.decideAt = a.t + 12; if (raw.animal === 'dog') a.wag = 12;
    setTimeout(() => { if (a.hold && !a.ride && !a.ridden) a.hold = false; }, 12000);
    // the hug in the picture: her and the pet beside her, from her front (a short world beat, the lens's line clear)
    const n = stage.nana.position, q = a.object3d.position, at = { x: (n.x + q.x) / 2, y: 0.6, z: (n.z + q.z) / 2 };
    incidents.beat('petHug', at, [{ x: q.x, y: 0.1, z: q.z }, { x: q.x, y: 0.6, z: q.z }, { x: n.x, y: n.y + 0.1, z: n.z }, { x: n.x, y: n.y + 1.4, z: n.z }], { her: 2, dist: [3, 4.4], heights: [1.1, 1.5], fov: 42, hold: [7, 9], side: stage.nana.heading, sideK: 50 });
  };
  Sound.animal(raw.animal === 'dog' ? 'dog' : 'cat');
  return done(true);
}
// (incidents, docs/INCIDENTS-NOP.md) the brain's surprises, each with its world beat
const incidents = createIncidents({ stage, yardLife: zw.yardLife, scene: engine.scene, ctl: () => ctl, Sound, feel, agentOf: animalAgent, body, perkCat, read: () => readNow() });
/* ── The song show (./song/show.js; off = never asked: nothing of it exists until op song) ── */
const CLEAN = Q.get('clean') === '1'; // (a clip: only the picture; the lyrics with &lyrics=1)
const song = createSong({
  stage, body, ctl: () => ctl, scene: engine.scene, sun: engine.sun, camera: () => engine.camera, root: stageEl, visitors, sight: () => sightNow, yard: zw.yardLife, pathTop: (x, z) => { const t = zw.rain ? zw.rain.topAt(x, z) : 0; return t > 0.01 && t < 0.075 ? t : 0; }, emit: (ev) => link && link.send(ev), hour: hourNow, night01: () => lampDark(hourNow()), weather: () => weatherNow().kind,
  offline: Q.get('offline') === '1', clean: CLEAN, lyrics: !CLEAN || Q.get('lyrics') === '1', hearts: Q.has('hearts') ? Number(Q.get('hearts')) || 0 : null,
  // (the background music fades out under her song and comes back where it was; the place's own sound goes down)
  duck: (on) => { songDuck = on; const a = audio; if (a) { if (on) { a._was = a._want ?? a.volume; fadeTo(a, 0, () => { if (songDuck) a.pause(); }, 1.5); } else { const v = a._was ?? 0.6; a.play().catch(() => {}); fadeTo(a, v, null, 3); } } if (Sound.duck) Sound.duck(on); },
});
/* ── The overlays (ui-live.js: one mount, one run, one tick): the info strip, the study panel, polls, name tags, the holiday decor ── */
let studying = false;
// the holiday tree stands in the way only while it is shown (Nana's nav toggle; the yard animals' obstacle list): on with
// the decor, off again when the holiday is over (ui-live.js checks the date every minute while the page runs)
function holidaySolids(on, solids) {
  for (const so of solids || []) {
    if (stage.nav) stage.nav.setObstacle(so.id, on);
    const list = zw.yard && zw.yard.animalObst; if (!list) continue;
    const i = list.findIndex((o) => o.holiday === so.id);
    if (on && i < 0) list.push({ x: so.x, z: so.z, r: so.r, holiday: so.id });
    if (!on && i >= 0) list.splice(i, 1);
  }
}
const liveUi = mountLiveUi({ root: stageEl, scene: engine.scene, icon: pixelIcon, query: Q, onDecor: holidaySolids, onStudy: (on) => { studying = on; if (ctl) ctl.hint({ mood: on ? 'study' : 'calm' }); } });
/* The left column stacks (owner 20/12: the info strip covered the board's top and title): the board starts 12 px under the strip's
 * measured bottom (re-measured as the strip grows, a two-line job name) and shrinks to fit above the chat hint; never under it. */
let stackAt = 0;
function stackLeft() {
  const b = board.el, info = liveUi.info && liveUi.info.el;
  if (!b || !info) return;
  const R = stageEl.getBoundingClientRect(); if (!R.height) return;
  const top = Math.round(info.getBoundingClientRect().bottom - R.top + 12);
  const hint = liveUi.info.hint ? liveUi.info.hint.getBoundingClientRect().top - R.top - 12 : R.height * 0.9;
  if (b.style.top !== `${top}px`) b.style.top = `${top}px`;
  b.style.maxHeight = 'none'; b.style.transformOrigin = 'top left';
  const h = b.scrollHeight, room = hint - top, k = h > room && room > 0 ? Math.max(0.45, room / h) : 1;
  const tf = k < 0.999 ? `scale(${k.toFixed(3)})` : '';
  if (b.style.transform !== tf) b.style.transform = tf;
}
let uiAnimals = null, tagSlow = 1;
/* The frame budget (./frame-budget.js): what is given up, in this order, when the page's own work makes the frames late (never with a
 * normal load, never anything of hers, near, or of the picture's size) */
const budget = createFrameBudget({
  log: (l) => console.info(`[frame-budget] ${l}`),
  steps: [
    { name: 'wall checks of the name tags', uses: () => visitors.list.length > 24, set: (on) => { tagSlow = on ? 2 : 1; } },
    { name: 'poses of the yard animals out of the picture', set: (on) => { zw.yardLife.thin = on; } },
    { name: 'poses of the far visitors', uses: () => visitors.list.length > 0, set: (on) => { visitors.crowd.stats.slow = on ? 1.4 : 1; } },
  ],
});
const lampDark = (h) => { const a = (x) => Math.min(1, Math.max(0, x)); return h >= 12 ? a((h - 17.6) / 0.7) : a((6.6 - h) / 0.7); };
// a wall of the home between the lens and an animal's head: its name tag hides (ray on the home's meshes)
const tagBlocked = (p, cam) => { const d = p.clone().sub(cam.position), len = d.length(); return len > 0.5 && hitsOn(cam.position, d.normalize(), len - 0.3).some((h) => !h.object.name.startsWith('nana')); };
function uiTick(dt, now) {
  const cur = ctl.director.current, h = hourNow(), songLine = song.strip();
  uiAnimals ||= animalIds({ stageAnimals: stage.animals, yardList: zw.yard.animals });
  if (now - stackAt > 250) { stackAt = now; stackLeft(); }
  liveUi.tick({ hour: h, phase: phaseNow(), weather: weatherNow().kind, night: phaseNow() === 'night', doing: songLine ? songLine.vi : seen.job || seen.activity, doingEn: songLine ? songLine.en : seen.jobEn, music: songLine ? '' : music.title,
    animals: uiAnimals, camera: engine.camera, blocked: tagBlocked, wide: !!cur && (cur.type === 'EST' || cur.type === 'WIDE' || !!cur.world), t: now / 1000, dt, night01: lampDark(h) });
  visitorsUi.tick({ visitors: visitors.list, nana: stage.nana, nanaBubble: visitors.nanaBubble, camera: engine.camera, blocked: tagBlocked, slow: tagSlow });
}
const limiter = makeLimiter();
const seen = { activity: '', job: '', jobEn: '' };
/* A brain that (re)connects says what is really running; 4 s later whatever the page still holds of the one before goes (./stale-sweep.js) */
const INCIDENT_END = { hens: 'hens_escape', ducks: 'duck_parade', cow: 'cow_kick', cat: 'cat_roof', dog: 'dog_butterfly', fish: 'fish_catch' };
const quiet = () => {};
const sweep = createStaleSweep({
  now: () => performance.now(), log: (m) => console.info(`[sweep] ${m}`),
  items: [
    { name: 'strip', is: (c) => c.op === 'activity', shown: () => !!(seen.job || seen.activity), clear: () => { Object.assign(seen, { activity: '', job: '', jobEn: '' }); body.state.activity = ''; } },
    { name: 'board', is: (c) => c.op === 'board', shown: () => !!board.seen.board, clear: () => board.run({ op: 'board', show: false }, quiet) },
    { name: 'study', is: (c) => c.op === 'study', shown: () => !!(liveUi.study && liveUi.study.active), clear: () => liveUi.run({ op: 'study', phase: 'off' }, quiet) },
    { name: 'poll', is: (c) => c.op === 'poll', shown: () => !!(liveUi.poll && liveUi.poll.active), clear: () => liveUi.run({ op: 'poll', off: true }, quiet) },
    { name: 'names', is: (c) => c.op === 'names', shown: () => !!(liveUi.names && liveUi.names.any), clear: () => liveUi.names.clear() },
    { name: 'diary', is: (c) => c.op === 'diary', shown: () => !!world.seen.diary, clear: () => { world.seen.diary = null; world.page?.hide(); } },
    { name: 'visitors', is: (c) => c.op === 'visitor' && String(c.vid ?? ''), shown: () => visitors.list.length > 0, clear: (keep) => { for (const v of [...visitors.list]) if (!keep.has(v.id) && v.phase !== 'leave') visitors.run({ op: 'visitor', action: 'leave', vid: v.id }, quiet); } },
    // (a running surprise ends; the snowman stays: the brain says it again from its memory, and it melts with the snow)
    { name: 'incidents', is: (c) => c.op === 'incident' && c.kind !== 'snowman', shown: () => { const s = incidents.state(); return Object.keys(INCIDENT_END).some((k) => s[k]); }, clear: () => { const s = incidents.state(); for (const [k, kind] of Object.entries(INCIDENT_END)) if (s[k]) incidents.run({ op: 'incident', kind, phase: 'end' }, quiet); } },
  ],
});
function onCmd(raw) {
  if (!raw || raw.t !== 'cmd') return;
  const done = (ok, why) => link && link.send({ t: 'event', kind: 'done', id: raw.id ?? null, ok: !!ok, ...(ok || !why ? {} : { err: why }) });
  if (raw.id == null) return done(false, 'no id');
  if (!limiter.allow(Date.now())) return done(false, 'rate limit');
  if (raw.id === 'srv-body') sweep.gone(); else sweep.note(raw); // (server.js: the brain left)
  if (typeof raw.subLang === 'string') setSubLang(raw.subLang); // (the small line's language: the brain sends it with the commands; default vi)
  if (raw.op === 'visitor') liveUi.info?.setVisitors(true); // (the chat hint may then show the touch commands)
  if (visitors.ops.includes(raw.op)) return visitors.run(raw, done); // (visitors: ./visitors.js checks them)
  if (liveUi.ops.includes(raw.op)) return liveUi.run(raw, done); // (study, poll, names: ui-live.js)
  if (song.ops.includes(raw.op)) return song.run(raw, done);
  if (song.singing && /^(goto|act|dance|face)$/.test(raw.op)) return done(false, 'singing'); // (her body is the song's until its end)
  if (perform.ops.includes(raw.op)) return perform.run(raw, done); // (donations: perform-v2.js)
  if (raw.op === 'pet_say') return petSay(raw, done); // (night cat: the cat answers a viewer while Nana sleeps)
  if (raw.op === 'pet_call') return petCall(raw, done); // (a pet to her side before she pets it)
  if (incidents.ops.includes(raw.op)) return incidents.run(raw, done); // (incidents: incidents-v2.js)
  if (board.ops.includes(raw.op)) return board.run(raw, done); // (interact: checked in board-v2.js)
  if (world.ops.includes(raw.op)) { // (not the game's ops: checked in world-v2.js)
    const was = { ...world.seen.state };
    return world.run(raw, (ok, why) => { if (ok) worldBeat(was, world.seen.state); done(ok, why); });
  }
  let c = checkCmd(String(raw.op || ''), raw);
  // the new stage's own acts (the brain's kitchen and housework: life_chop, life_rinse, life_stoke …) are not in the
  // game's list: an act the stage's act map knows is taken (its seconds as the game's: 0.5–60, else 6)
  if (!c.ok && c.why === 'unknown act' && raw.op === 'act' && typeof raw.name === 'string' && Object.hasOwn(ACT_MAP, raw.name)) {
    const sec = Number(raw.sec);
    c = { ok: true, args: { name: raw.name, sec: Number.isFinite(sec) ? Math.min(60, Math.max(0.5, sec)) : 6 } };
  }
  if (!c.ok) return done(false, c.why);
  const a = c.args;
  switch (raw.op) {
    case 'activity':
      seen.activity = a.text; body.state.activity = a.text;
      seen.job = typeof raw.job === 'string' ? raw.job.slice(0, 80) : ''; seen.jobEn = String((seen.job ? raw.jobEn : raw.en) || '').slice(0, 100); // (i18n; no job: the card with its English) the info strip shows the job title in plain words
      if (a.mood) body.state.mood = a.mood;
      if (ctl && (a.cam || a.mood)) ctl.hint({ mood: studying ? 'study' : a.mood || 'calm', cam: a.cam || null });
      return done(true);
    case 'music': playMusic(a); return done(true);
    case 'chatEcho': if (ctl) ctl.event({ kind: 'chat', priority: 2 }); return done(true);
    case 'presence': return done(true);
    case 'say': {
      // (owner 20/12) the big line is English (raw.en), the small one the audience's language (raw.sub when the brain sent it, else the Vietnamese text);
      // a reply to a viewer: only their language. No English sent: the small line alone (subtitle.js)
      const l = subtitleLines(raw, a.text); subtitle(l.text, true, l.en, l.plain);
      if (raw.to != null && visitors.onSay(raw) && ctl) ctl.hint({ focus: String(raw.to) }); // (to a visitor: she turns to them, "@name …" over her head, the camera's guest)
      return body.run('say', a, done);
    }
    // (an act's in-seat beat, body-v2.js BEATS: only a known word passes)
    case 'act': return body.run('act', typeof raw.beat === 'string' && /^(sky|wave|lean|point|nod)$/.test(raw.beat) ? { ...a, beat: raw.beat } : a, done);
    default: return body.run(raw.op, a, done);
  }
}
link = connectLink({
  onCmd,
  onOpen: () => { sweep.hello(); link.send({ t: 'event', kind: 'hello', v: 1 }); link.send({ t: 'state', ...body.snapshot(), ...body.describe() }); },
});

/* ── The director and the film look ── */
const dissolveEl = document.createElement('canvas');
Object.assign(dissolveEl.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2', opacity: '0' });
dissolveEl.hidden = true;
stageEl.append(dissolveEl);
let dissolveAnim = null;
function dissolve(sec) {
  engine.render();
  if (dissolveEl.width !== canvas.width || dissolveEl.height !== canvas.height) { dissolveEl.width = canvas.width; dissolveEl.height = canvas.height; }
  dissolveEl.getContext('2d').drawImage(canvas, 0, 0);
  dissolveEl.hidden = false;
  if (dissolveAnim) dissolveAnim.cancel();
  dissolveAnim = dissolveEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: sec * 1000, easing: 'ease-in-out', fill: 'forwards' });
  dissolveAnim.onfinish = () => { dissolveEl.hidden = true; };
}
const hooks = [], cutlog = [];
let spot = null, spotAt = 0;
const film = { setShot() {}, setHour() {}, off: true }; // (the game has no film look: its own colours and light)
const clockNow = () => ({ day: dayAt(worldNow(), CLOCK), phase: phaseNow() });
const readNow = () => {
  if (performance.now() > spotAt) { spot = body.snapshot().spot; spotAt = performance.now() + 500; }
  const shown = body.shown;
  return { ...readStageState({ stage, act: shown.act || shown.posture, talking: performance.now() < talkingUntil, clock: clockNow(), weather: weatherNow().kind, people: visitors.people(readPerson) }), spot, beat: beatNow() };
};
ctl = startDirector({
  seed: Math.floor(Math.random() * 1e6), engine, world: sightWorld, stage: stageEl, hook: false, wire: false,
  ...(STREAM ? { style: STREAM_STYLE_V2 } : {}),
  dissolve, sightWrap,
  read: readNow,
  onCut: (e) => {
    if (e && e.to) film.setShot(e.to);
    if (e) zw.setFarmHigh(e.world === 'farmHigh' && Q.get('nightlift') !== '0');
    if (e && e.transition !== 'none') {
      cutlog.push({ at: new Date().toTimeString().slice(0, 8), t: e.t, from: e.from, to: e.to, why: e.reason, tr: e.transition, bar: e.bar, act: e.act, job: e.job, held: e.held, range: e.range, back: e.back, hid: e.hid, share: e.share, hands: e.hands, cover: e.cover, medHands: e.medHands, coverWalls: e.coverWalls, spotCam: e.spotCam, dis: e.dissolve, orbit: e.orbit, mass: e.mass, master: e.master, lead: e.lead, world: e.world, beat: e.beat });
      if (cutlog.length > 300) cutlog.shift();
    }
  },
});

/* ── A world state starts (the chimney smokes while she cooks, the washing goes on the line, a snowman grows): the
 * director takes a short establishing beat that holds it (director/core.js worldShot), at most one a minute ── */
let worldBeatAt = -Infinity;
function worldPoint(key) {
  const d = stage.data || {}, h = d.house || {}, item = (id) => (d.items || []).find((i) => i.id === id);
  if (key === 'steam' && Array.isArray(h.chimney)) return { x: h.chimney[0], y: (h.ridge || 4.4) + 1.2, z: h.chimney[1] };
  if (key === 'laundry' && item('laundryLine')) { const a = item('laundryLine').at; return { x: a[0], y: 1.2, z: a[1] }; }
  if (key === 'snowman' && item('snowman')) { const a = item('snowman').at; return { x: a[0], y: 0.6, z: a[1] }; }
  return null;
}
/** Round 7: the beat framed for itself (director/core.js frameShot): the chimney with its smoke over the roof from the
 * yard; the washing line square on, both posts in the picture. */
function worldFrame(key) {
  const d = stage.data || {}, h = d.house || {}, item = (id) => (d.items || []).find((i) => i.id === id);
  if (key === 'steam' && Array.isArray(h.chimney)) {
    const [x, z] = h.chimney, r = h.ridge || 4.4;
    return { key, at: { x, y: r + 0.85, z }, look: { x, y: (h.wallH || 2.7) + 0.9, z }, pts: [{ x, y: r + 0.85, z }, { x, y: r + 2.2, z }], dist: [10, 15], heights: [1.7, 2.2], fov: 40, side: -Math.PI / 4, sideK: 180 };
  }
  if (key === 'laundry' && item('laundryPostA') && item('laundryPostB')) {
    const A = item('laundryPostA').at, B = item('laundryPostB').at, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    // (square on to the line, from the side away from the house: the line runs along z at the left wall)
    const side = Math.atan2(-(B[1] - A[1]), B[0] - A[0]), hx = (h.x0 + h.x1) / 2 || 0, away = Math.sin(side) * (mx - hx) >= 0 ? side : side + Math.PI;
    return { key, at: { x: mx, y: 1.1, z: mz }, pts: [{ x: A[0], y: 1.7, z: A[1] }, { x: B[0], y: 1.7, z: B[1] }, { x: A[0], y: 0.2, z: A[1] }, { x: B[0], y: 0.2, z: B[1] }], dist: [4.5, 9], heights: [1.4, 1.8], fov: 40, side: away, sideK: 25 };
  }
  return null;
}
function worldBeat(was, now) {
  if (!ctl || performance.now() - worldBeatAt < 60000) return;
  for (const key of ['snowman', 'laundry', 'steam']) {
    if (!((now[key] || 0) > (was[key] || 0))) continue;
    const point = worldPoint(key);
    if (point && ctl.event({ kind: 'world', priority: 2, point, frame: worldFrame(key) })) { worldBeatAt = performance.now(); console.info(`[world] beat ${key}`); }
    return;
  }
}

/* ── The frame ── */
// (interaction-first) the real clock: the game's sky and light (ambience.js reads the game clock) are pinned to the live
// hour every 5 s (its rain / snow / leaves read the live weather through globalThis.__nanaWx above: a held look shows
// weather only with it)
let releaseLook = null;
function liveLook(h) {
  if (CLOCK !== 'real' || FIX_HOUR != null) return;
  if (releaseLook) releaseLook();
  releaseLook = holdLook('nana-clock', dayTOfHour(h));
}
const hud = Q.get('hud') === '1' ? document.getElementById('hud') : null;
if (hud) hud.hidden = false;
let last = 0, hourAt = 0, hudAt = 0;
// (?cap=N) at most N pictures a second, evenly spaced: the video takes 30
const CAP = Math.max(0, Number(Q.get('cap')) || 0); let capAt = 0;
function nextFrame() {
  if (!CAP) { requestAnimationFrame(frame); return; }
  const t = performance.now(), step = 1000 / CAP; capAt = t - capAt > step * 2 ? t + step : capAt + step;
  setTimeout(() => requestAnimationFrame(frame), Math.max(0, capAt - t - 8));
}
function frame(now) {
  nextFrame();
  const t0 = performance.now();
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
  last = now;
  song.pre(dt); // (the song's clock, her face and gaze: before her body is posed)
  body.tick(dt);
  stage.update(dt);
  visitors.tick(dt);
  campfire.update(dt, lampDark(hourNow()));
  camera = engine.camera;
  stickerFit();
  zw.update(dt, now);
  body.followRide(); // (the toys move in the game's frame hooks inside zw.update: she is set on the seat as it is NOW, not as it was a frame ago)
  ctl.step(dt);
  sound?.update(dt);
  Sound.update(dt, { inGame: true, zone: 'plaza', night: Ambience.night, weather: Ambience.weather, intensity: Ambience.intensity, wind: /^(sleep|nap)/.test(stage.nana?.motion || '') ? 0 : Ambience.wind, covered: false });
  reactTick();
  petShow.update(dt); // (owner 20/12: the cat-and-dog squabble's dust cloud, the dog's panting)
  uiTick(dt, now);
  sweep.tick();
  if (now > hourAt) { const h = hourNow(); stage.setTimeOfDay(h); film.setHour(h); applyWeather(); liveLook(h); hourAt = now + 5000; }
  for (const fn of hooks) fn(dt, now);
  perform.tick(dt);
  song.tick(dt); // (after the camera: her ribbons of light face it)
  incidents.tick(dt); // (after the world's update: what it moves is set last)
  engine.render();
  watch(now); // (the picture's watchdog: right after the draw, while the canvas still holds it)
  stickerSnap();
  if (hud && now > hudAt) {
    hudAt = now + 500;
    const cur = ctl.director.current, s = body.snapshot();
    hud.textContent = `v2 · ${cur ? cur.type : '–'} · ${s.doing} ${s.act || ''} @ ${s.spot || `${s.x},${s.z}`} · ${link.up() ? 'não: nối' : 'não: chưa nối'} · ${seen.activity} · ♪ ${music.title}`;
  }
  budget.note(now, performance.now() - t0);
}
requestAnimationFrame(frame);

/* ── The picture's watchdog (camera-solids 20/12): a frame nearly one flat colour for over a second (the lens in the
 * tree-house's hut, a wall, a roof, a crown) re-cuts at once (director recut: that lens place thrown away); logged with
 * the shot and her place. A tiny copy of the canvas four times a second; not during a fade to black or a dissolve. ── */
const watchdog = createWatchdog({ recut: (why) => ctl.recut(why), log: (l) => console.warn(`[cam-watchdog] ${l}`) });
// (perf 21/12) the copy is read by a worker, a few frames later (./frame-probe.js: this thread never waits for the GPU); the old
// getImageData here only where that cannot be (no worker, or its copies lost several times in a row)
const probe = createFrameProbe({ canvas });
let wdCtx = null;
const watchPicture = createWatch({
  probe, watchdog, cut: () => (ctl.director.current || {}).at, shown: () => !(ctl.last && ctl.last.curtain > 0.02) && dissolveEl.hidden,
  info: () => {
    const cur = ctl.director.current, s = body.snapshot(), c = camera.position;
    return { shot: cur && (cur.world || cur.type), place: s.spot || `${Math.round(s.x)},${Math.round(s.z)}`, cam: `${c.x.toFixed(1)},${c.y.toFixed(1)},${c.z.toFixed(1)}` };
  },
  slow: (w, h) => {
    if (!wdCtx) { const el = document.createElement('canvas'); el.width = w; el.height = h; wdCtx = el.getContext('2d', { willReadFrequently: true }); }
    wdCtx.drawImage(canvas, 0, 0, w, h); return wdCtx.getImageData(0, 0, w, h).data;
  },
});
const watch = (now) => { if (ctl) watchPicture(now); };

/* ── The picture's own measures (QA: __nana.camq(), the test runs sample it once a second): independent of the
 * director's rules, by ray casts on the drawn meshes of the home (walls as cut for this camera) and of her ── */
const ray = new Raycaster();
const shown = (o) => { for (let q = o; q; q = q.parent) if (q.visible === false) return false; return true; };
const homeRoot = stage.home && stage.home.root;
const nanaRoot = stage.nana.object3d;
const _a = new Vector3(), _b = new Vector3();
/** Hits of the segment p → p + d·len on the home and on her (visible meshes, front faces), nearest first. */
function hitsOn(p, d, len) {
  ray.set(p, d); ray.near = 0; ray.far = len;
  return ray.intersectObjects([homeRoot, nanaRoot].filter(Boolean), true).filter((h) => h.object.isMesh && shown(h.object));
}
/** Is p inside a closed thing? Front faces seen from p minus from far away (three ways up): more from far = inside. */
function insideThing(p) {
  let votes = 0;
  for (const dir of [[0, 1, 0], [0.6, 0.8, 0], [-0.3, 0.8, 0.52]]) {
    const d = _a.set(...dir).normalize().clone(), far = p.clone().addScaledVector(d, 30);
    const fwd = hitsOn(p, d, 30).length, back = hitsOn(far, d.clone().negate(), 30).length;
    if (back > fwd) votes++;
  }
  return votes >= 2;
}
/** The name of a hit thing: the mesh's own or the nearest named group above it (an item, a wall, the roof). */
const nameOf = (o) => { for (let q = o; q; q = q.parent) if (q.name) return q.name; return '?'; };
function camq() {
  const st = readNow(), n = st.nana, cam = camera.position.clone(), b = n.box;
  const boxD = b ? Math.hypot(Math.max(b.min.x - cam.x, 0, cam.x - b.max.x), Math.max(b.min.y - cam.y, 0, cam.y - b.max.y), Math.max(b.min.z - cam.z, 0, cam.z - b.max.z)) : null;
  const headD = n.head ? Math.hypot(cam.x - n.head.x, cam.y - n.head.y, cam.z - n.head.z) - (n.head.r || 0.35) : null;
  const focus = b ? _b.set((b.min.x + b.max.x) / 2, b.min.y + 0.5 * (b.max.y - b.min.y), (b.min.z + b.max.z) / 2).clone() : new Vector3(n.x, n.y + 0.7, n.z);
  const dist = cam.distanceTo(focus);
  // the cover: an 8 x 5 grid of rays over the picture; one whose first hit is a thing (not her) in the near 60 % of the way
  camera.updateMatrixWorld();
  let cover = 0, rays = 0, mass = 0;
  const by = {}; // (what covers: the named thing each covering ray meets first, QA)
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) {
    const ndc = new Vector3(-1 + (2 * i + 1) / 8, -1 + (2 * j + 1) / 5, 0.5).unproject(camera), d = ndc.sub(cam).normalize();
    rays++;
    const hs = hitsOn(cam, d, Math.max(0.6 * dist, dist - 0.6)), h = hs[0];
    if (h && h.distance <= 0.6 * dist && !h.object.name.startsWith('nana') && !(d.y < 0 && h.point.y < n.y + 0.3)) { cover++; const k = nameOf(h.object); by[k] = (by[k] || 0) + 1; } // (the floor, a rug: the ground)
    // (the house as a mass before her: a wall, the roof, its eaves, the chimney, the porch roof first on the way to her)
    if (h && /^(wall:|roof|chimney|porchRoof)/.test(h.object.name)) mass++;
  }
  // her hands in the picture and seen (no thing and not her own head between the lens and them)
  const hands = (n.hands || []).map((p) => {
    const v = new Vector3(p.x, p.y, p.z), s = v.clone().project(camera), inF = s.z < 1 && Math.abs(s.x) <= 0.95 && Math.abs(s.y) <= 0.95;
    const d = v.clone().sub(cam), l = d.length(); d.normalize();
    const h = hitsOn(cam, d, Math.max(0, l - 0.12))[0];
    return !inF ? 'out' : h && (!h.object.name.startsWith('nana') || h.object.name === 'nana:Head') ? `hid:${h.object.name}` : 'ok';
  });
  const faceS = n.head ? new Vector3(n.head.x, n.head.y - 0.2 * (n.head.r || 0.35), n.head.z).project(camera) : null;
  return {
    shot: ctl.director.current && ctl.director.current.type, boxD: boxD == null ? null : Math.round(boxD * 100) / 100, headD: headD == null ? null : Math.round(headD * 100) / 100,
    inside: insideThing(cam) || (boxD != null && boxD < 0.05), cover: Math.round((100 * cover) / rays) / 100, coverBy: cover ? by : undefined, mass: Math.round((100 * mass) / rays) / 100, dist: Math.round(dist * 100) / 100,
    hands: hands.length ? hands.filter((x) => x === 'ok').length / hands.length : null, handsWhy: hands.filter((x) => x !== 'ok').join(',') || undefined, face: faceS ? faceS.z < 1 && Math.abs(faceS.x) <= 1 && Math.abs(faceS.y) <= 1 : null,
    back: Math.round((Math.abs(Math.atan2(Math.sin(Math.atan2(cam.x - n.x, cam.z - n.z) - Math.atan2(Math.cos(n.heading), -Math.sin(n.heading))), Math.cos(Math.atan2(cam.x - n.x, cam.z - n.z) - Math.atan2(Math.cos(n.heading), -Math.sin(n.heading))))) * 180) / Math.PI),
    act: n.act, moving: n.moving, place: st.place, spot: st.spot, set: st.set ? st.set.name : undefined,
    // (round 7: the director's flags: the set's master, a walk's lead wide, a world beat (the chimney, the line: not a shot of her))
    master: !!(ctl.director.current && ctl.director.current.master) || undefined, lead: !!(ctl.director.current && ctl.director.current.lead) || undefined, world: (ctl.director.current && ctl.director.current.world) || undefined,
  };
}

window.__nana = { loadBeasts, // (the clips' camera brings a beast in; the live never calls it yet)
  ready: true, v: 2, engine, body, stage, nana: stage.nana, film, toys: zw.yard.toys, yardLife: zw.yardLife,
  get director() { return ctl; },
  pets: zw.pets, // (QA: the cat's and the dog's new bodies: .play('dog', 'sneeze'), .cat, .dog)
  get petShowRoot() { return petShow.root || null; }, // (QA: the squabble cloud's group, hidden while out of the lens's sight)
  cutlog, beat: () => beatNow(), shape: () => readNow().nana, read: readNow, dissolve,
  state: () => ({ ...body.snapshot(), shot: ctl.director.current && ctl.director.current.type, link: link.up(), music: music.title, talking: performance.now() < talkingUntil }),
  cmd: (op, args = {}) => onCmd({ t: 'cmd', id: `qa${Date.now()}`, op, ...args }),
  camq, test: { hour: FIX_HOUR, weather: FIX_WEATHER, season: FIX_SEASON }, boxes: () => boxesBlocked.count(),
  // (camera-solids) the watchdog's re-cuts (a flat frame) and the director's own (the lens in a thing), and the lens now: within 0.3 m of a solid?
  get watchdog() { const st = ctl.director.stats(); return { flat: watchdog.count, lensIn: st.lensIn || 0, recuts: st.recuts || 0, log: watchdog.log, last: watchdog.last, probe: { ok: probe.ok, ...probe.stats } }; },
  get budget() { return budget.state; }, budgetForce: (n) => budget.force(n), // (perf 21/12: what the frame budget has given up, and why)
  lensNear: (r = 0.3) => !!(sightNow && sightNow.near(camera.position, r)),
};
window.__nana.world = world;
window.__nana.rain = () => zw.rain; // (QA: the live's rain, its sim and the height of things under the sky)
window.__nana.perform = perform;
window.__nana.song = song;
if (Q.has('song')) import('./song/lab.js').then((m) => m.songLab({ Q, song, visitors, stage }));
window.__nana.visitors = visitors; // (QA / dev: __nana.visitors.fake(5); ?fake=N spawns N fake visitors a few seconds in)
window.__nana.campfire = campfire;
if (Q.has('fake')) { const n = Math.min(10, Math.max(1, Number(Q.get('fake')) || 3)); setTimeout(() => visitors.fake(n), 1500); }
window.__nana.incidents = incidents;
perform.tryFlag(Q.get('try'));
window.__nana.board = board;
window.__nana.sound = sound;
window.__nana.feel = (name, ms) => feel(gameNana, name, ms);
