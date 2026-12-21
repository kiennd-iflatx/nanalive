/**
 * The film director on the live view's page (game/live-view: the AI live channel "Nana"). It reads what the player of
 * the page (Nana) does each frame, asks the pure director (./core.js) for the shot and puts the game's camera on it
 * (./stage.js): straight cuts, a dip through dark on a place or time-of-day change, black on a new day.
 *
 * Hooked in by ONE line in ../view.js (in place of `startCamera();`, the calm follow camera it replaces):
 *   import('./director/live.js').then((m) => m.startDirector());
 *
 * For the brain (window.__live, set up by view.js), once it runs:
 *   __live.director.hint({ mood: 'calm'|'happy'|'emotional', focus: personId|null }) (+ cam: a shot id)   soft, read at the next cut
 *   __live.director.event({ kind: 'chat'|'guest', priority: 1|2|3, focus })             a surprise (chat lines and
 *                                         guests coming into the home are sent by themselves: pushChat is wrapped)
 *   __live.director.log() / .stats() / .current()                                      what it cut and why
 * Only on the live view's page; a normal player's camera is never touched.
 */
import { app } from '../app/game-copy/client/src/game/player.js';
import { getEngine, getWorld } from '../app/game-copy/client/src/game/state.js';
import { onFrame } from '../app/game-copy/client/src/game/frame-hooks.js';
import { homesteadState } from '../app/game-copy/client/src/game/homestead/index.js';
import { worldNow } from '../app/game-copy/client/src/game/server-clock.js';
import { buildingAt } from '@shared/homestead';
import { timeOfDay, DAY_MS, DAY_OFFSET_MS } from '@shared/world-clock';
import { createDirector } from './core.js';
import { takeCamera, applyPose, makeCurtain, sceneSight } from './stage.js';
import { PERSON_H } from './frame.js';

export { STREAM_STYLE } from './shots.js';
export const NEAR_M = 14;              // people within this many metres are passed to the director
export const DOLLHOUSE_AZ = Math.PI / 4; // the side the cabin opens to (building-view.js frames it from +x +z)
export const SIT_K = 0.76;               // a seated person's height as a share of the standing one
export const WAIT_SIGHT = 4;             // seconds the first shot may wait for the scene's sight test to be folded

/** A person of the game as the director reads them. */
export function personState(a, id, nowSec) {
  const p = a.g.position, s = a.g.scale.x || 1;
  const sitting = a.state === 'sit' || /sit/.test(a.posture || ''); // seated (her root sinks with the seat): a shorter figure to frame
  return {
    id, x: p.x, y: p.y, z: p.z, heading: a.heading || 0, height: PERSON_H * s * (sitting ? SIT_K : 1),
    act: (a.overlay && a.overlay.act) || a.act || (a.state === 'sit' ? (a.posture || 'sit') : null),
    moving: (a.vel || 0) > 0.25 || a.state === 'go',
    talking: !!(a.chat && !a.chat.thought && a.chat.until > nowSec),
  };
}

/**
 * The director's input from the game: `me` (Nana: the player of this page) and the people near her, where she is (her
 * yard, the cabin = the dollhouse inside, Sở Thú) and the game clock (`clock`: { day, phase } to fake one, the lab).
 */
export function readGameState({ me = app.player, world = getWorld(), clock = null, inRoom = app.inRoom } = {}) {
  if (!me || !me.g || !world) return null;
  const nowSec = performance.now() / 1000, nana = personState(me, 'nana', nowSec);
  const people = [];
  for (const a of world.people || []) {
    if (a === me || !a.g || a.g.visible === false || a.concealed) continue;
    const p = a.g.position;
    if (Math.hypot(p.x - nana.x, p.z - nana.z) > NEAR_M) continue;
    people.push(personState(a, String(a.id != null ? a.id : a.name || people.length), nowSec));
  }
  const h = homesteadState();
  let place = 'world', indoor = false, room = null;
  if (typeof document !== 'undefined' && document.body.classList.contains('in-plaza')) place = 'plaza';
  else if (h && h.world === world) {
    const b = buildingAt(h.origin, nana.x, nana.z);
    place = b || 'yard'; indoor = !!b; room = b ? inRoom || null : null;
  }
  let day = 0, phase = 'morning';
  if (clock) ({ day, phase } = clock);
  else { const now = worldNow(); day = Math.floor((now - DAY_OFFSET_MS) / DAY_MS); phase = timeOfDay(now).phase; }
  return { nana, people, place, indoor, room, openAz: DOLLHOUSE_AZ, day, phase };
}

/**
 * Start the director. `o`: seed, engine, world (default: the game's), read() → state (default readGameState),
 * stage (the element the curtain covers), hook (false: no frame hook, the caller calls step(dt) itself — the lab's
 * fast-forward), wire (false: leave window.__live alone), onCut(entry, out), dissolve(sec) (called on a dissolving cut
 * before the camera moves: the page keeps the old picture and fades it out), sightWrap(blocked) → blocked (the page's
 * own additions to the scene's sight test: the new stage's walls and roofs).
 * @returns {{ director, step(dt), hint, event, stop() }}
 */
export function startDirector(o = {}) {
  const d = createDirector({ seed: o.seed == null ? 1 : o.seed, ...(o.style || {}) });
  const engineOf = () => o.engine || getEngine();
  const read = o.read || (() => (app.screen === 'game' ? readGameState() : null));
  let world = null, sight = null, release = null, curtain = null, waited = 0;
  const last = { out: null };
  // A scripted camera (the song show, app/src/song/show.js): its own poses on her for a while; the director lives on under it (its state
  // stays fresh) and takes the lens back the moment the script ends, whatever ended it: null, an error, or its hard end `until` (ms).
  let script = null;
  const scripted = (dt) => {
    if (!script) return null;
    let p = null; const over = performance.now() > script.until;
    if (!over) try { p = script.pose(dt); } catch (e) { console.warn('[director] script:', e.message); }
    if (p && [p.pos.x, p.pos.y, p.pos.z, p.target.x, p.target.y, p.target.z, p.fov].every(Number.isFinite)) return p;
    const s = script; script = null; d.recut(`${s.name} over`, 1);
    if (s.onEnd) try { s.onEnd(over ? 'time' : 'done'); } catch (e) { console.warn('[director] script end:', e.message); }
    return null;
  };

  function step(dt) {
    const engine = engineOf(), st = engine && read();
    if (!st) { // the menu, a loading world: the camera is not ours
      if (release) { release(); release = null; }
      if (curtain) curtain.set(0);
      return null;
    }
    const w = o.world || getWorld();
    if (w !== world) { world = w; sight = sceneSight(w); d.setSight(o.sightWrap ? o.sightWrap(sight.blocked) : sight.blocked); } // (sightWrap: the page adds what the grid does not hold)
    if (sight) sight.step(sight.ready ? 1.5 : 4); // (folded faster until the first grid serves)
    // the first shot waits (at most WAIT_SIGHT s, the game's own camera meanwhile) for the scene's sight test
    if (!release && sight && !sight.ready && (waited += dt) < WAIT_SIGHT) return null;
    if (!release) release = takeCamera(engine);
    if (!curtain) curtain = makeCurtain(o.stage || engine.renderer.domElement.parentElement);
    d.setAspect(engine.camera.aspect || 16 / 9);
    const out = d.tick(st, dt), sp = scripted(dt);
    if (sp) { applyPose(engine, sp); curtain.set(0); last.out = { ...out, pose: sp, curtain: 0, cut: false, entry: null, scripted: true }; return last.out; }
    // a dissolve: the page keeps the old shot's picture (the camera still on it) and fades it out over the new one
    if (out.cut && out.entry && out.entry.dissolve && o.dissolve && release) { try { o.dissolve(out.entry.dissolve); } catch (e) { console.warn('[director] dissolve:', e.message); } }
    if (out.pose) applyPose(engine, out.pose);
    curtain.set(out.curtain);
    if (out.entry && o.onCut) o.onCut(out.entry, out);
    last.out = out;
    return out;
  }
  const stopHook = o.hook === false ? null : onFrame('live.director', (dt) => step(Math.min(dt, 0.1)), { order: 50 }); // after the game placed its camera and the other hooks ran

  // the brain's door, and chat lines as surprises
  const api = o.wire === false || typeof window === 'undefined' ? null : window.__live;
  let unwrap = null;
  if (api && typeof api.pushChat === 'function') {
    const push = api.pushChat;
    api.pushChat = (line) => { const ok = push(line); if (ok) d.event({ kind: 'chat', priority: (line && line.priority) || 2 }); return ok; };
    unwrap = () => { if (api.pushChat !== push) api.pushChat = push; };
  }
  const ctl = {
    director: d, step,
    /** Take the lens: { name, until (performance.now ms, the hard end), pose(dt) -> { pos, target, fov } | null (over), recut?(why), onEnd?(why) }. null: give it back. */
    script(s) { if (s) script = { name: 'script', until: performance.now() + 90000, ...s }; else if (script) script.until = -1; },
    get scripted() { return script ? script.name : null; },
    recut(why) { return script ? (script.recut ? script.recut(why) : false) : d.recut(why); },
    hint: (h) => d.hint(h),
    event: (e) => d.event(e),
    log: () => d.log.slice(-60),
    stats: () => d.stats(),
    current: () => d.current,
    get last() { return last.out; },
    get sight() { return sight; },
    stop() {
      if (stopHook) stopHook();
      if (unwrap) unwrap();
      if (api && api.director === ctl) delete api.director;
      if (release) { release(); release = null; }
      if (curtain) { curtain.remove(); curtain = null; }
    },
  };
  if (api) api.director = ctl;
  return ctl;
}
