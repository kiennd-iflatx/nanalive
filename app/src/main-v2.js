/**
 * Nana Live's page on the new stage (?stage=v2): the new Nana in her new home (../../stage: createStage, the live's
 * look and light), her body (./body-v2.js, driven by the brain through ./link.js, the same protocol as ./body.js), the
 * film director (../../director, reading her through director/live-v2.js; the walls between the camera and her cut
 * away by stage.render) and the film look, the game clock's hour, her lines as subtitles, the brain's music.
 * The old world (./main.js, the game's homestead and character) stays the default until the stream switches to v2.
 *
 *   /?stage=v2&stream=1   the streaming machine's page      &hud=1  a small line of what runs (dev)
 * window.__nana (QA): as on the old page: state(), cmd(op, args), director, body, stage, cutlog, beat(), shape().
 * (The page's own parts (subtitles, music, the brain's commands, the dissolve, the cut log) are ./main.js's, copied:
 * when v2 is the only world, ./main.js goes and this file stays.)
 */
import '../../stage/src/live-look.js'; // FIRST: the live's colours, lights and toon shading (as the game draws), before any colour
import { PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import gameData from '@shared/game-data';
import { homestead } from '@shared/homestead';
import { checkCmd, makeLimiter } from '@shared/resident-bridge';
import { timeOfDay, weatherAt, DAY_MS, DAY_OFFSET_MS } from '@shared/world-clock';
import { worldNow } from '../game-copy/client/src/game/server-clock.js';
import { createStage } from '../../stage/src/index.js';
import { startDirector } from '../../director/live.js';
import { STREAM_STYLE_V2 } from '../../director/shots.js';
import { readStageState, houseBlocker, sightRoot } from '../../director/live-v2.js';
import { bpmOf } from '../../director/scripts.js';
import { createFilmLook, hourOfDayT } from '../../director/film/index.js';
import { createBodyV2 } from './body-v2.js';
import { connectLink } from './link.js';

const Q = new URLSearchParams(location.search);
const STREAM = Q.get('stream') === '1';
const hourNow = () => hourOfDayT(timeOfDay(worldNow()).t);

/* ── The stage: renderer, the home and Nana, the camera the director moves ── */
const stageEl = document.getElementById('stage');
const canvas = document.createElement('canvas');
stageEl.prepend(canvas);
const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
const stage = await createStage(renderer, { timeOfDay: hourNow() });
const camera = new PerspectiveCamera(45, 16 / 9, 0.15, 400);
camera.position.set(6, 3, 9); camera.lookAt(0, 1, 0);
/** The engine as the director and the film look know it (the game's engine/engine.js, the parts they use). */
const afterQ = [];
const engine = {
  renderer, scene: stage.scene, camera, backend: 'webgl', contextLost: false, cameraKind: 'perspective',
  controls: { target: new Vector3(0, 1, 0), enabled: false, update() {} },
  setCameraType() {}, resetOrbit() {},
  afterRender(fn) { afterQ.push(fn); },
  render() { stage.render(camera, null); while (afterQ.length) { try { afterQ.shift()(); } catch (e) { console.warn('[nana] after render:', e.message); } } },
};
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); engine.contextLost = true; });
canvas.addEventListener('webglcontextrestored', () => { engine.contextLost = false; });
const fit = () => { const w = stageEl.clientWidth || 1280; const h = stageEl.clientHeight || 720; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
new ResizeObserver(fit).observe(stageEl); fit();
// the scene's sight test (the director's hidden check): a grid of the home's pieces and the porch (posts, rails), and
// the walls and roofs as the stage cuts them for each camera (director/live-v2.js houseBlocker)
const sightWorld = { staticRoot: sightRoot(stage) };
const houseBlocked = houseBlocker(stage);
const sightWrap = (grid) => (from, to) => houseBlocked(from, to) || grid(from, to);

/* ── Subtitles and music (as ./main.js) ── */
const subEl = document.getElementById('sub');
let subTimer = 0, talkingUntil = 0;
function subtitle(text) {
  subEl.textContent = text;
  const ms = Math.min(12000, 3000 + text.length * 70);
  talkingUntil = performance.now() + ms;
  clearTimeout(subTimer);
  subTimer = setTimeout(() => { subEl.textContent = ''; }, ms);
}
let audio = null, fade = null;
function fadeTo(a, to, done) {
  clearInterval(fade);
  let n = 0; const from = a.volume;
  fade = setInterval(() => { n++; a.volume = Math.max(0, Math.min(1, from + (to - from) * n / 10)); if (n >= 10) { clearInterval(fade); if (done) done(); } }, 100);
}
const music = { title: '', bpm: 60 };
function playMusic({ url, title, volume }) {
  if (!url) { if (audio) { const a = audio; audio = null; fadeTo(a, 0, () => { a.pause(); a.removeAttribute('src'); }); } music.title = ''; return; }
  if (audio) { audio.pause(); audio = null; }
  const a = new Audio(); a.loop = true; a.volume = 0; a.src = url; audio = a;
  music.title = title || url.split('/').pop();
  music.bpm = bpmOf(url.split('/').pop()) || bpmOf(title);
  a.play().then(() => { if (audio === a) fadeTo(a, volume == null ? 0.6 : volume); }).catch((e) => console.warn('[nana] music:', e.message));
}
// the stream records the page's sound: a silent tone keeps the sound card running until the brain's music comes
if (STREAM) {
  try {
    const ac = new AudioContext(), osc = ac.createOscillator(), g = ac.createGain();
    osc.frequency.value = 30; g.gain.value = 1e-4; osc.connect(g).connect(ac.destination); osc.start();
    if (ac.state !== 'running') ac.resume().catch(() => {});
  } catch (e) { console.warn('[nana] silent tone:', e.message); }
}
const beatNow = () => (audio && !audio.paused && audio.readyState >= 2 ? { pos: audio.currentTime * music.bpm / 60, bpm: music.bpm, playing: true } : null);

/* ── Body + the brain's link ── */
let link = null, ctl = null;
const clock = { hour: hourNow, night: () => timeOfDay(worldNow()).isNight, weather: () => weatherAt(worldNow()).kind };
const body = createBodyV2({ stage, emit: (ev) => link && link.send(ev), data: gameData.resident, clock, brainNames: Object.keys(homestead().spots) });
body.spawn();
const limiter = makeLimiter();
const seen = { activity: '' };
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
      if (a.mood) body.state.mood = a.mood;
      if (ctl && (a.cam || a.mood)) ctl.hint({ mood: a.mood || 'calm', cam: a.cam || null });
      return done(true);
    case 'music': playMusic(a); return done(true);
    case 'chatEcho': if (ctl) ctl.event({ kind: 'chat', priority: 2 }); return done(true);
    case 'presence': return done(true);
    case 'say': subtitle(a.text); return body.run('say', a, done);
    default: return body.run(raw.op, a, done);
  }
}
link = connectLink({
  onCmd,
  onOpen: () => { link.send({ t: 'event', kind: 'hello', v: 1 }); link.send({ t: 'state', ...body.snapshot(), ...body.describe() }); },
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
const film = createFilmLook(engine, { stream: STREAM, onFrame: (fn) => { hooks.push(fn); return () => hooks.splice(hooks.indexOf(fn), 1); } });
const clockNow = () => { const now = worldNow(); return { day: Math.floor((now - DAY_OFFSET_MS) / DAY_MS), phase: timeOfDay(now).phase }; };
const readNow = () => {
  if (performance.now() > spotAt) { spot = body.snapshot().spot; spotAt = performance.now() + 500; }
  const shown = body.shown;
  return { ...readStageState({ stage, act: shown.act || shown.posture, talking: performance.now() < talkingUntil, clock: clockNow() }), spot, beat: beatNow() };
};
ctl = startDirector({
  seed: Math.floor(Math.random() * 1e6), engine, world: sightWorld, stage: stageEl, hook: false, wire: false,
  ...(STREAM ? { style: STREAM_STYLE_V2 } : {}),
  dissolve, sightWrap,
  read: readNow,
  onCut: (e) => {
    if (e && e.to) film.setShot(e.to);
    if (e && e.transition !== 'none') {
      cutlog.push({ at: new Date().toTimeString().slice(0, 8), t: e.t, from: e.from, to: e.to, why: e.reason, tr: e.transition, bar: e.bar, act: e.act, job: e.job, held: e.held, range: e.range, back: e.back, hid: e.hid, share: e.share, hands: e.hands, cover: e.cover, medHands: e.medHands, spotCam: e.spotCam, dis: e.dissolve });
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
  stage.update(dt);
  ctl.step(dt);
  if (now > hourAt) { const h = hourNow(); stage.setTimeOfDay(h); film.setHour(h); hourAt = now + 5000; }
  for (const fn of hooks) fn(dt, now);
  engine.render();
  if (hud && now > hudAt) {
    hudAt = now + 500;
    const cur = ctl.director.current, s = body.snapshot();
    hud.textContent = `v2 · ${cur ? cur.type : '–'} · ${s.doing} ${s.act || ''} @ ${s.spot || `${s.x},${s.z}`} · ${link.up() ? 'não: nối' : 'não: chưa nối'} · ${seen.activity} · ♪ ${music.title}`;
  }
}
requestAnimationFrame(frame);

window.__nana = {
  ready: true, v: 2, engine, body, stage, nana: stage.nana, film,
  get director() { return ctl; },
  cutlog, beat: () => beatNow(), shape: () => readNow().nana, read: readNow, dissolve,
  state: () => ({ ...body.snapshot(), shot: ctl.director.current && ctl.director.current.type, link: link.up(), music: music.title, talking: performance.now() < talkingUntil }),
  cmd: (op, args = {}) => onCmd({ t: 'cmd', id: `qa${Date.now()}`, op, ...args }),
};
