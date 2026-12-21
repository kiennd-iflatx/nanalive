/**
 * Nana Live's page: her yard and cabin (the game's drawing code, copied in ../game-copy), Nana (the game's character), her
 * body (./body.js, driven by the brain through ./link.js), the film director (../../director: the shots, the cuts) and the
 * film look, the game clock's light and weather, her lines as subtitles, the brain's music. No game server.
 * Built from the game's director lab (game-copy/client/src/director-lab.js): its made-up day is replaced by the brain.
 *
 *   /?stream=1   the streaming machine's page (plain stream camera style)      &hud=1  a small line of what runs (dev)
 * window.__nana (QA): state(), cmd(op, args) (a brain command by hand), director, body, engine.
 */
import '../game-copy/client/src/engine/look.js'; // three draws as r128 did (colours, lights): before anything makes a colour
import '../game-copy/client/src/styles/tokens.css';
import { registerPack, setLang } from '../game-copy/client/src/i18n.js';
import { createEngine, createGameEngine } from '../game-copy/client/src/engine/engine.js';
import { gpuWanted, pageGpuFacts } from '../game-copy/client/src/engine/renderer-choice.js';
import { kit, B } from '../game-copy/client/src/engine/kit.js';
import { setEngine, setWorld } from '../game-copy/client/src/game/state.js';
import { World, personModel, setPersonAI } from '../game-copy/client/src/game/world.js';
import { PersonAI } from '../game-copy/client/src/game/ai.js';
import '../game-copy/client/src/game/content.js';
import '../game-copy/client/src/game/species.js'; // (the yard's hens, rabbits, the cat: their models)
import '../game-copy/client/src/game/species-voxel.js';
import '../game-copy/client/src/game/species-extra.js';
import '../game-copy/client/src/game/life-acts.js';
import { updateAmbience } from '../game-copy/client/src/game/ambience.js';
import { worldNow } from '../game-copy/client/src/game/server-clock.js';
import { runFrameHooks } from '../game-copy/client/src/game/frame-hooks.js';
import { updateFx } from '../game-copy/client/src/game/fx.js';
import { attachHomestead } from '../game-copy/client/src/game/homestead/index.js';
import { rng, PAL, vary, pick } from '../game-copy/client/src/game/homestead/paint.js';
import { app } from '../game-copy/client/src/game/player.js';
import { characterLook } from '../game-copy/client/src/game/characters/character-model.js';
import { Box3, Vector3 } from 'three';
import { timeOfDay } from '@shared/world-clock';
import { checkCmd, makeLimiter } from '@shared/resident-bridge';
import { startDirector, readGameState, STREAM_STYLE } from '../../director/live.js';
import { bpmOf } from '../../director/scripts.js';
import { createFilmLook, hourOfDayT } from '../../director/film/index.js';
import { createBody } from './body.js';
import { connectLink } from './link.js';

const viPacks = import.meta.glob('../game-copy/shared/i18n/vi/*.json', { eager: true, import: 'default' });
registerPack('vi', Object.fromEntries(Object.entries(viPacks).map(([f, v]) => [f.split('/').pop().replace(/\.json$/, ''), v])));
setLang('vi');

const Q = new URLSearchParams(location.search);
const STREAM = Q.get('stream') === '1';
setPersonAI(PersonAI);

/* ── The world: the land, her yard (the game's homestead build), Nana ── */
const stage = document.getElementById('stage');
const engine = gpuWanted(pageGpuFacts()).want ? await createGameEngine(stage) : createEngine(stage);
if (!engine) throw new Error('WebGL không chạy được');
setEngine(engine);
const world = new World('nana-live');
kit.setRoot(world.staticRoot);
{ // the land round the yard (the homestead's slab stands on it), in the yard's grass tones
  const r = rng(11);
  for (let x = -90; x <= 80; x += 10) for (let z = -80; z <= 80; z += 10) B(10.02, 0.3, 10.02, vary(pick(PAL.grass, r), r, 0.03), x, -0.32, z);
}
world.finalize();
world.mount(engine.scene);
setWorld(world);
app.screen = 'game';
attachHomestead(world, { spawn: { x: -0.8, z: 0.9 } }, { app, UI: null }); // origin (0, 0): the data's metres are the world's

const DEF = { r: 0.36, heading: 0, vel: 0, stride: 0, amp: 0, state: 'stand', act: null, posture: null, place: null, overlay: null, tempItem: null, carry: null, seat: null, groundY: 0, ph: 0.4, _rigid: true };
const nana = Object.assign(personModel(characterLook('nana')), { ...DEF, sp: { y: 0 }, name: 'Nana', id: 'nana' });
world.dynamicRoot.add(nana.g);
app.player = nana;

/* ── Subtitles and music ── */
const subEl = document.getElementById('sub');
let subTimer = 0, talkingUntil = 0;
function subtitle(text) {
  subEl.textContent = text;
  const ms = Math.min(12000, 3000 + text.length * 70);
  talkingUntil = performance.now() + ms;
  nana.chat = { text, until: performance.now() / 1000 + ms / 1000 }; // (the director reads her as talking: no cut mid-line)
  clearTimeout(subTimer);
  subTimer = setTimeout(() => { subEl.textContent = ''; }, ms);
}
let audio = null, fade = null;
function fadeTo(a, to, done) {
  clearInterval(fade);
  let n = 0; const from = a.volume;
  fade = setInterval(() => { n++; a.volume = Math.max(0, Math.min(1, from + (to - from) * n / 10)); if (n >= 10) { clearInterval(fade); if (done) done(); } }, 100);
}
function playMusic({ url, title, volume }) {
  if (!url) { if (audio) { const a = audio; audio = null; fadeTo(a, 0, () => { a.pause(); a.removeAttribute('src'); }); } music.title = ''; return; }
  if (audio) { audio.pause(); audio = null; }
  const a = new Audio(); a.loop = true; a.volume = 0; a.src = url; audio = a;
  music.title = title || url.split('/').pop();
  music.bpm = bpmOf(url.split('/').pop()) || bpmOf(title);
  a.play().then(() => { if (audio === a) fadeTo(a, volume == null ? 0.6 : volume); }).catch((e) => console.warn('[nana] music:', e.message));
}
const music = { title: '', bpm: 60 };
// the stream records the page's sound: without any (no music yet after a reload) the audio clock stalls and the stream
// restarts in a loop ("clock race"). A silent tone (-80 dB) keeps the sound card running until the brain's music comes.
if (STREAM) {
  try {
    const ac = new AudioContext(), osc = ac.createOscillator(), g = ac.createGain();
    osc.frequency.value = 30; g.gain.value = 1e-4; osc.connect(g).connect(ac.destination); osc.start();
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch (e) { console.warn('[nana] silent tone:', e.message); }
}
/** The music's clock for the director's cuts on the bar: beats since the track began (the track starts on a downbeat). */
const beatNow = () => (audio && !audio.paused && audio.readyState >= 2 ? { pos: audio.currentTime * music.bpm / 60, bpm: music.bpm, playing: true } : null);

/* ── Body + the brain's link ── */
let link = null;
const body = createBody({ nana, emit: (ev) => link && link.send(ev) });
body.spawn();
const limiter = makeLimiter();
const seen = { activity: '', chatAt: 0 };
/** A brain command (from the link): checked as the game checked it, then the body's or the page's. */
function onCmd(raw) {
  if (!raw || raw.t !== 'cmd') return;
  const done = (ok, why) => link && link.send({ t: 'event', kind: 'done', id: raw.id ?? null, ok: !!ok, ...(ok || !why ? {} : { err: why }) });
  if (raw.id == null) return done(false, 'no id');
  if (!limiter.allow(Date.now())) return done(false, 'rate limit');
  const c = checkCmd(String(raw.op || ''), raw);
  if (!c.ok) return done(false, c.why);
  const a = c.args;
  switch (raw.op) {
    case 'activity':
      seen.activity = a.text; body.state.activity = a.text;
      if (ctl && (a.cam || a.mood)) ctl.hint({ mood: a.mood || 'calm', cam: a.cam || null });
      return done(true);
    case 'music': playMusic(a); return done(true);
    case 'chatEcho': if (ctl) ctl.event({ kind: 'chat', priority: 2 }); return done(true);
    case 'presence': return done(true); // (she is always home here)
    case 'say': subtitle(raw.reply === true ? a.text : raw.en || a.text); return body.run('say', a, done);
    default: return body.run(raw.op, a, done);
  }
}
link = connectLink({
  onCmd,
  onOpen: () => { link.send({ t: 'event', kind: 'hello', v: 1 }); link.send({ t: 'state', ...body.snapshot(), ...body.describe() }); },
});

/* ── The director and the film look ── */
let ctl = null;
/**
 * Nana as the camera frames her (director/frame.js): the world box of her body's meshes (right seated or lying), her two
 * hands (the ends of her arms) and her head (a ball): the inserts aim between her hands and the work, never behind her head.
 */
const _box = new Box3(), _v = new Vector3(), BODY = /^(body|limb|head|hat)$/;
function nanaShape() {
  _box.makeEmpty();
  let headM = null, faceM = null;
  nana.g.updateMatrixWorld(true);
  nana.g.traverseVisible((o) => { if (o.isMesh && BODY.test(o.name)) { _box.expandByObject(o); if (o.name === 'head') headM = o; } if (o.isMesh && /^face-/.test(o.name)) faceM = o; });
  if (_box.isEmpty()) return {};
  const pt = (v) => ({ x: v.x, y: v.y, z: v.z });
  const hands = [];
  for (const arm of nana.arms || []) {
    const limb = arm.children.find((c) => c.isMesh);
    if (!limb) continue;
    if (!limb.geometry.boundingBox) limb.geometry.computeBoundingBox();
    hands.push(pt(limb.localToWorld(_v.set(0, limb.geometry.boundingBox.min.y + 0.06, 0))));
  }
  let head = null;
  if (headM) {
    if (!headM.geometry.boundingBox) headM.geometry.computeBoundingBox();
    const b = headM.geometry.boundingBox, c = headM.localToWorld(b.getCenter(_v));
    head = { ...pt(c), r: Math.max(b.max.x - b.min.x, b.max.y - b.min.y) * 0.5 * (headM.matrixWorld.getMaxScaleOnAxis() || 1) };
  }
  // where her face looks (the face plate on the front of her head): an act turns her head and body to the stove or the
  // pot without changing her walking heading, and the camera's "never her back" needs the face she shows
  let heading;
  if (head && faceM) {
    if (!faceM.geometry.boundingBox) faceM.geometry.computeBoundingBox();
    const f = faceM.localToWorld(faceM.geometry.boundingBox.getCenter(_v)), dx = f.x - head.x, dz = f.z - head.z;
    if (Math.hypot(dx, dz) > 0.05) heading = Math.atan2(-dz, dx); // (heading h walks along (cos h, -sin h))
  }
  return { box: { min: pt(_box.min), max: pt(_box.max) }, hands, head, ...(heading != null ? { heading, walkHeading: nana.heading } : {}) };
}
/** A dissolve: the last picture of the old shot drawn on a sheet over the stage, faded out over the new one. */
const dissolveEl = document.createElement('canvas');
Object.assign(dissolveEl.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2', opacity: '0' });
dissolveEl.hidden = true;
stage.append(dissolveEl);
let dissolveAnim = null;
function dissolve(sec) {
  const src = engine.renderer.domElement;
  engine.render(); // (the old shot, drawn again now: the canvas keeps no picture between frames)
  if (dissolveEl.width !== src.width || dissolveEl.height !== src.height) { dissolveEl.width = src.width; dissolveEl.height = src.height; }
  dissolveEl.getContext('2d').drawImage(src, 0, 0);
  dissolveEl.hidden = false;
  if (dissolveAnim) dissolveAnim.cancel();
  dissolveAnim = dissolveEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: sec * 1000, easing: 'ease-in-out', fill: 'forwards' });
  dissolveAnim.onfinish = () => { dissolveEl.hidden = true; };
}
const hooks = [], cutlog = [];
let spot = null, spotAt = 0; // (her nearest spot, read twice a second: the director's job by place)
const film = createFilmLook(engine, { stream: STREAM, onFrame: (fn) => { hooks.push(fn); return () => hooks.splice(hooks.indexOf(fn), 1); } });
ctl = startDirector({
  seed: Math.floor(Math.random() * 1e6), engine, world, stage, hook: false, wire: false,
  ...(STREAM ? { style: STREAM_STYLE } : {}),
  dissolve,
  read: () => {
    const st = readGameState({ me: nana, world, inRoom: app.inRoom });
    if (!st) return null;
    if (performance.now() > spotAt) { spot = body.snapshot().spot; spotAt = performance.now() + 500; }
    // her shape (box, hands, head); a posture (asleep) is her act too; lying, her facing means nothing to the back rule
    const lying = /sleep|lie/.test(nana.posture || '');
    Object.assign(st.nana, nanaShape(), { act: st.nana.act || nana.posture || null, lying });
    return { ...st, spot, beat: beatNow() };
  },
  onCut: (e) => {
    if (e && e.to) film.setShot(e.to);
    if (e && e.transition !== 'none') { // the compact cut log (QA: __nana.cutlog): time, from→to, reason, on the bar, her act and job, the shot that ended
      cutlog.push({ at: new Date().toTimeString().slice(0, 8), t: e.t, from: e.from, to: e.to, why: e.reason, tr: e.transition, bar: e.bar, act: e.act, job: e.job, held: e.held, range: e.range, back: e.back, hid: e.hid, share: e.share, hands: e.hands, dis: e.dissolve });
      if (cutlog.length > 300) cutlog.shift();
    }
  },
});

/* ── The frame ── */
const hud = Q.get('hud') === '1' ? document.getElementById('hud') : null;
if (hud) hud.hidden = false;
let last = 0, hourAt = 0, hudAt = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
  last = now;
  body.tick(dt);
  PersonAI.pose(nana, dt, now / 1000);
  ctl.step(dt);
  if (now > hourAt) { film.setHour(hourOfDayT(timeOfDay(worldNow()).t)); hourAt = now + 5000; }
  updateAmbience(dt, true, nana, true);
  runFrameHooks(now);
  updateFx(dt);
  for (const fn of hooks) fn(dt, now);
  const t = engine.controls.target;
  engine.followSun(t.x, t.z);
  engine.render();
  if (hud && now > hudAt) {
    hudAt = now + 500;
    const cur = ctl.director.current, s = body.snapshot();
    hud.textContent = `${cur ? cur.type : '–'} · ${s.doing} ${s.act || ''} @ ${s.spot || `${s.x},${s.z}`} · ${link.up() ? 'não: nối' : 'não: chưa nối'} · ${seen.activity} · ♪ ${music.title}`;
  }
}
requestAnimationFrame(frame);

window.__nana = {
  ready: true, engine, body, nana, film,
  get director() { return ctl; },
  cutlog, beat: () => beatNow(), shape: () => nanaShape(), dissolve, facing: () => { const s = nanaShape(); return { face: s.heading, walk: nana.heading, rot: nana.g.rotation.y }; },
  state: () => ({ ...body.snapshot(), shot: ctl.director.current && ctl.director.current.type, link: link.up(), music: music.title, talking: performance.now() < talkingUntil }),
  cmd: (op, args = {}) => onCmd({ t: 'cmd', id: `qa${Date.now()}`, op, ...args }),
};
