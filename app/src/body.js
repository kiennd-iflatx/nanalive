/**
 * Nana's body, run in the live page (it was the game server's server/src/resident/body.js on test server 3600; same rules,
 * same numbers: game-data `resident`). It walks between the homestead's named spots on a walk grid of the yard, holds an
 * act or a posture for the brain, sits only on a real seat, lives in place between commands (micro acts), and walks its
 * idle loop when the brain is quiet. It moves the page's own model (`nana`, a person of the game's character code):
 * position, heading, state / act / posture / vel; the game's pose code animates it every frame.
 *
 *   const body = createBody({ nana, emit });   body.run(op, args, done)   body.tick(dt)   body.snapshot()   body.describe()
 * emit(event) = a message for the brain ({ t: 'state', … } every stateEverySec). No visitors here (no game players).
 */
import gameData from '@shared/game-data';
import { SIM_SPEED } from '@shared/config';
import { MAX_WALK_SPEED } from '@shared/validation';
import { headingTo, toWorld } from '@shared/util';
import { homestead, homesteadSolids, spotAt } from '@shared/homestead';
import { buildWalkGrid, findPath, lineOfSight, nearestFreeCell } from '@shared/nav-path';
import { timeOfDay, weatherAt } from '@shared/world-clock';
import { worldNow } from '../game-copy/client/src/game/server-clock.js';
import { hourOfDayT } from '../../director/film/rules.js';
import { setFace } from '../game-copy/client/src/game/characters/character-model.js';

const R = () => gameData.resident;
// the new home's names the brain's trees use (stage v2), on this old yard: their stand-ins (docs/BRAIN-SCRIPT-NOP.md)
export const OLD_YARD = { counter: 'stove', sink: 'stove', window: 'doorInside', compost: 'shed', bookshelf: 'teaSouth', desk: 'teaNorth', diningTable: 'teaNorth' };
const ORIGIN = { x: 0, z: 0 }; // the page's world puts the homestead's metres at the world's (homestead spawn spot = the world spawn)
const between = ([lo, hi], u = Math.random()) => lo + (hi - lo) * u;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rad = (d) => (d || 0) * Math.PI / 180;

/** The yard's walk grid: the slab's rects, every solid of the homestead (walls with their door gaps, fences, water, pieces). */
export function yardGrid(pad = 0.38) {
  const H = homestead();
  const walk = H.slab.rects.map(([x1, z1, x2, z2]) => ({ x1: x1 + ORIGIN.x, z1: z1 + ORIGIN.z, x2: x2 + ORIGIN.x, z2: z2 + ORIGIN.z }));
  const obstacles = homesteadSolids(ORIGIN).filter((s) => !s.seat);
  return buildWalkGrid({ walk, obstacles, cell: 0.4, margin: 0.3, pad });
}

/** The yard's real seats (server/src/resident/seats.js): { x, z, ax, az (in front), h, posture?, id }. */
export function seats() {
  const H = homestead(), out = [];
  const seat = (x, z, ax, az, extra = {}) => ({ x, z, ax, az, h: headingTo(ax - x, az - z), ...extra });
  for (const p of H.pieces) {
    if (p.kind === 'bench') {
      const br = rad(p.rot), bc = Math.cos(br), bs = Math.sin(br);
      for (const a of [-0.5, 0.5]) { const x = ORIGIN.x + p.x + bs * a, z = ORIGIN.z + p.z + bc * a; out.push(seat(x, z, x + bc * 1.25, z - bs * 1.25, { id: p.id })); }
    } else if (p.kind === 'swing') {
      const x = ORIGIN.x + p.x, z = ORIGIN.z + p.z, q = toWorld(x, z, rad(p.rot), 0, 1.6);
      out.push(seat(x, z, q.x, q.z, { id: p.id, posture: 'swing' }));
    }
  }
  const rk = H.spots.rocker;
  if (rk) out.push(seat(ORIGIN.x + rk.x, ORIGIN.z + rk.z, ORIGIN.x + rk.x + 1.3, ORIGIN.z + rk.z + 0.2, { id: 'rocker' }));
  return out;
}

export function createBody({ nana, emit = () => {}, now = () => Date.now() }) {
  const grid = yardGrid();
  const SEATS = seats();
  const spotNames = Object.keys(homestead().spots);
  const S = {
    loopOn: true, lastCmdAt: 0, walk: null, hold: null, step: null, micro: null, microGap: 0, loopAt: 0, lastMicro: null,
    seat: null, afterSeat: null, faceUntil: 0, nextState: 0, said: null,
  };
  const pos = () => nana.g.position;
  const point = (name, near) => { const p = spotAt(ORIGIN, OLD_YARD[name] || name); return p ? { x: p.x + ((near && near[0]) || 0), z: p.z + ((near && near[1]) || 0) } : null; };
  const free = (p) => nearestFreeCell(grid, p, 12, grid.mainRegion);
  const show = (state, act, posture, vel) => { nana.state = state; nana.act = act || null; nana.posture = posture || null; nana.vel = vel; };
  function route(to) {
    const p = pos(), from = free({ x: p.x, z: p.z });
    if (lineOfSight(grid, { x: p.x, z: p.z }, to)) return [to];
    const path = findPath(grid, from, to);
    return path && path.length >= 2 ? path.slice(1) : null;
  }
  function endWalk(ok, why) { const w = S.walk; if (!w) return; S.walk = null; w.done(ok, ok ? undefined : why); }
  function unseat(fn) { if (!S.seat) return false; S.seat.phase = 'out'; S.afterSeat = fn; return true; }

  /* ── what a command does ── */
  function say(text) { S.said = { text, at: now() }; return { ok: true }; }
  function act(name, sec) {
    if (unseat(() => act(name, sec))) return { ok: true };
    if (R().sitPostures.includes(name)) { if (sit(sec)) return { ok: true }; name = R().sitFallback; }
    endWalk(false, 'replaced');
    const posture = R().postures.includes(name);
    S.hold = { until: now() + sec * 1000, act: posture ? null : name, posture: posture ? name : null };
    S.step = null; S.micro = null;
    show('stand', S.hold.act, S.hold.posture, 0);
    return { ok: true };
  }
  function face(name, sec) {
    setFace(nana, name === 'neutral' ? null : name);
    S.faceUntil = sec > 0 ? now() + sec * 1000 : 0;
    return { ok: true };
  }
  function goto(spot, done, near) {
    const p = point(spot, near);
    if (!p) return done(false, 'unknown spot');
    if (unseat(() => goto(spot, done, near))) return;
    endWalk(false, 'replaced');
    const r = route(free(p));
    if (!r) return done(false, 'no route');
    S.hold = null; S.step = null; S.micro = null;
    S.walk = { route: r, done, spot, until: now() + R().gotoMaxSec * 1000 };
  }
  function sit(sec) {
    const p = pos();
    let best = null, bd = R().seatReachM;
    for (const s of SEATS) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
    if (!best) return false;
    const r = route(free({ x: best.ax, z: best.az }));
    if (!r) return false;
    endWalk(false, 'replaced');
    S.hold = null; S.step = null; S.micro = null;
    S.walk = { route: r, spot: null, until: now() + R().gotoMaxSec * 1000, done: (ok) => { if (ok) S.seat = { s: best, phase: 'in', sec, until: 0 }; } };
    return true;
  }

  /* ── per frame ── */
  function seating(t, dt) {
    const p = pos(), st = S.seat, s = st.s;
    if (st.phase === 'sat') { if (t < st.until) { show('sit', null, s.posture || null, 0); return; } st.phase = 'out'; }
    const to = st.phase === 'out' ? { x: s.ax, z: s.az } : { x: s.x, z: s.z };
    const step = R().seatGlideMps * dt, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
    nana.heading = s.h;
    if (d <= step) {
      p.x = to.x; p.z = to.z;
      if (st.phase === 'out') {
        S.seat = null; S.microGap = 0; show('stand', null, null, 0);
        const f = S.afterSeat; S.afterSeat = null;
        if (f) f();
      } else { st.phase = 'sat'; st.until = t + st.sec * 1000; show('sit', null, s.posture || null, 0); }
      return;
    }
    p.x += dx / d * step; p.z += dz / d * step;
    show('stand', null, null, R().seatGlideMps / 6);
  }
  function walking(t, dt) {
    const w = S.walk, p = pos(), speed = MAX_WALK_SPEED * SIM_SPEED * R().pace;
    if (t >= w.until) return endWalk(false, 'timeout');
    let step = speed * dt;
    const want = { h: null };
    while (step > 0 && w.route.length) {
      const q = w.route[0], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d > 1e-3) want.h = headingTo(dx, dz);
      if (d <= step) { p.x = q.x; p.z = q.z; step -= d; w.route.shift(); continue; }
      p.x += dx / d * step; p.z += dz / d * step; step = 0;
    }
    if (want.h != null) nana.heading += Math.max(-7 * dt, Math.min(7 * dt, wrap(want.h - nana.heading))); // (a turn over a few frames, not a snap)
    if (!w.route.length) { show('stand', null, null, 0); endWalk(true); } else show('walk', null, null, speed / SIM_SPEED);
  }
  function dropMicro() { if (S.micro) { S.micro = null; if (!S.step && !S.walk) show('stand', null, null, 0); } }
  function micro(t) {
    const M = R().micro, m = S.micro;
    if (m && t < m.until) return;
    if (m) { S.micro = null; S.microGap = t + between(M.gapSec) * 1000; show('stand', null, null, 0); return; }
    if (t < S.microGap) { show('stand', null, null, 0); return; }
    const pool = M.acts.filter((n) => n !== S.lastMicro), list = pool.length ? pool : M.acts, name = list[Math.floor(Math.random() * list.length)];
    S.lastMicro = name;
    S.micro = { act: name, until: t + between(M.actSec) * 1000 };
    show('stand', name, null, 0);
  }
  function idle(t) {
    const L = R().loop;
    if (S.step) { if (t < S.step.until) return; S.step = null; show('stand', null, null, 0); }
    if (!L.length || t < S.loopAt) return;
    const s = L[Math.floor(Math.random() * L.length)];
    if (!point(s.spot, s.near)) { S.loopAt = t + 2000; return; }
    goto(s.spot, (ok) => {
      if (!ok) { S.step = null; S.loopAt = now() + 3000; return; }
      if (s.posture && R().sitPostures.includes(s.posture)) {
        if (sit(between(s.sec))) return;
        show('stand', R().sitFallback, null, 0); S.step = { until: now() + between(s.sec) * 1000 };
        return;
      }
      S.step = { until: now() + between(s.sec) * 1000 };
      show('stand', s.act || null, s.posture || null, 0);
    }, s.near);
    if (!S.walk) S.loopAt = t + 3000;
  }

  function tick(dt) {
    const t = now();
    if (S.faceUntil && t >= S.faceUntil) { S.faceUntil = 0; setFace(nana, null); }
    if (S.seat) seating(t, dt);
    else if (S.walk) walking(t, dt);
    else if (S.hold) { if (t >= S.hold.until) { S.hold = null; S.microGap = 0; micro(t); } }
    else if (S.loopOn && t - S.lastCmdAt > R().idleSec * 1000) { dropMicro(); idle(t); }
    else if (S.loopOn) micro(t);
    else { S.micro = null; show('stand', null, null, 0); }
    if (t >= S.nextState) { S.nextState = t + R().stateEverySec * 1000; emit({ t: 'state', ...snapshot() }); }
  }

  function snapshot() {
    const p = pos();
    let spot = null, best = 4;
    for (const name of spotNames) { const q = point(name); const d = q ? Math.hypot(q.x - p.x, q.z - p.z) : 99; if (d < best) { best = d; spot = name; } }
    return {
      at: now(), hour: Math.round(hourOfDayT(timeOfDay(worldNow()).t) * 100) / 100, night: timeOfDay(worldNow()).isNight, weather: weatherAt(worldNow()).kind, place: 'home', room: 'nana-live', visitors: 0, present: true, body: S.loopOn,
      spot, x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, act: nana.act || nana.posture || null, moving: !!S.walk,
      doing: S.seat ? 'sit' : S.walk ? 'walk' : S.hold ? 'act' : S.step && S.step.until ? 'idle' : 'stand', activity: S.activity || '', people: [],
    };
  }
  /** The yard for the brain's first state (server/src/resident/world.js): spots and the things worth doing something with. */
  function describe() {
    const H = homestead(), kinds = new Set(R().thingKinds || []), r1 = (n) => Math.round(n * 10) / 10;
    const spots = {};
    for (const n of spotNames) spots[n] = [r1(H.spots[n].x), r1(H.spots[n].z)];
    const nearest = (x, z) => { let b = null, bd = Infinity; for (const n of spotNames) { const d = Math.hypot(H.spots[n].x - x, H.spots[n].z - z); if (d < bd) { bd = d; b = n; } } return b; };
    const things = [];
    for (const p of H.pieces) if (kinds.has(p.kind) && Number.isFinite(p.x) && Number.isFinite(p.z)) things.push({ id: p.id, kind: p.kind, spot: nearest(p.x, p.z) });
    return { spots, things };
  }

  /** A brain command already checked (resident-bridge checkCmd); done(ok, why) once. Page-side ops (activity, music…) are the page's. */
  function run(op, args, done) {
    S.lastCmdAt = now();
    switch (op) {
      case 'body': S.loopOn = !!args.on; return done(true);
      case 'say': { const r = say(args.text); return done(r.ok, r.why); }
      case 'act': { const r = act(args.name, args.sec); return done(r.ok, r.why); }
      case 'face': { const r = face(args.name, args.sec); return done(r.ok, r.why); }
      case 'goto': return goto(args.spot, done);
      default: return done(false, 'unknown op');
    }
  }

  /** Where she starts: one of the spawn spots, facing a random way. */
  function spawn(name) {
    const names = R().spawnSpots, want = name || names[Math.floor(Math.random() * names.length)];
    const p = free(point(want) || point('spawn'));
    nana.g.position.set(p.x, 0, p.z); nana.heading = Math.random() * Math.PI * 2 - Math.PI; nana.g.rotation.y = nana.heading;
    show('stand', null, null, 0);
  }

  return { run, tick, snapshot, describe, spawn, state: S, grid, point };
}
