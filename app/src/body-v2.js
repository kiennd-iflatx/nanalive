/**
 * Nana's body on the new stage (?stage=v2: ../../stage, Nana + her home): the same contract with the brain as ./body.js
 * (ops goto / act / face / say / body, a `state` every stateEverySec, `describe()` for the first state, `done` once per
 * command), the same rules and numbers (game-data `resident`: idle loop, micro acts, seats), but the places, paths and
 * seats are the stage's (`stage.spots`, `nana.walkTo` through the door and round the furniture) and the acts are played
 * by the stage's actor (act-map.js: `nana.actor.act`). No game code here: testable in node (test/body-v2.test.js).
 *
 *   const body = createBodyV2({ stage, emit, data: gameData.resident, clock, brainNames })
 *   body.run(op, args, done)   body.tick(dt)   body.snapshot()   body.describe()   body.spawn(name?)
 * clock: { hour() (0..24), night() (bool), weather() ('clear'|'rain'|'snow') }; brainNames: the old yard's spot names
 * (the brain's vocabulary: a spot is reported by the name the brain knows it by).
 */
import { pose, actEntry } from '../../stage/src/act-map.js';

const between = ([lo, hi], u = Math.random()) => lo + (hi - lo) * u;
const r1 = (n) => Math.round(n * 10) / 10;

// a seated or lying act with no seat or bed in reach: the standing one (the brain's act still "runs")
/** How far she walks to her bed for a lying act (metres: the whole home). */
export const LIE_REACH_M = 40;
export const STAND_INSTEAD = { home_tea: 'drink_tea', life_read: 'read', life_write: 'write', life_sit_porch: 'home_look', home_sleep: 'life_yawn', sleep: 'life_yawn' };
// the new home's kinds -> the brain's "yard things" (resident.thingKinds)
export const THING_KIND = { swing: 'swing', rocker: 'rocker', bench: 'bench', well: 'well', telescope: 'telescope', coop: 'coop', beehive: 'beehive', scarecrow: 'scarecrow', laundryLine: 'laundry', lampPost: 'lamp', plankBridge: 'bridge', shed: 'shed', flowerBed: 'sunflowers' };

export function createBodyV2({ stage, emit = () => {}, now = () => Date.now(), data, clock, brainNames = [], rand = Math.random }) {
  const R = () => data;
  const nana = stage.nana;
  const spots = stage.spots;
  const names = Object.keys(spots).filter((n) => /^[A-Za-z0-9_]{1,40}$/.test(n));
  const known = new Set(brainNames);
  // the name the brain knows a spot by: the one it asked for (while she is there), an old-yard name, the stage's own
  const nameOf = (s) => {
    if (S.asked && spots[S.asked] === s) return S.asked;
    const old = names.find((n) => spots[n] === s && known.has(n));
    return old || s.name;
  };
  const S = {
    loopOn: true, lastCmdAt: 0, walk: null, hold: null, step: null, micro: null, microGap: 0, loopAt: 0, lastMicro: null,
    faceUntil: 0, nextState: 0, said: null, talkUntil: 0, asked: null, shown: { act: null, posture: null }, activity: '', token: 0,
  };
  const pos = () => nana.position;
  const show = (act, posture) => { S.shown = { act: act || null, posture: posture || null }; };
  const kindOf = (name) => { const e = actEntry(name); return e ? pose(e.clip) : 'stand'; };
  const seatHere = (lie) => { const s = nana.atSpot && spots[nana.atSpot]; return s && (lie ? s.lie : s.seat) ? s : null; };
  function nearestSeat(lie) {
    // a seat within seatReachM; a bed anywhere in her home (the brain's "sleep" anywhere means: go to bed, never asleep standing)
    const p = pos(); let best = null; let bd = lie ? Math.max(R().seatReachM, LIE_REACH_M) : R().seatReachM;
    for (const s of new Set(Object.values(spots))) {
      if (!(lie ? s.lie : s.seat)) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function play(name) { nana.actor.act(name, { mood: S.mood || 'calm' }).catch((e) => console.warn('[body] act:', e.message)); }
  function endWalk(ok, why) { const w = S.walk; if (!w) return; S.walk = null; if (!ok) nana.stopWalk(); w.done(ok, ok ? undefined : why); }

  /* ── what a command does ── */
  function walkTo(target, near, done, { speed = 1.0 } = {}) {
    endWalk(false, 'replaced');
    // (fix-routes) the act before may still be on its way in (out of bed, a turn to the window): it is dropped, or its
    // next step would stop this walk (live: "goto sink failed (no route)" after the curtains in the morning)
    nana.actor?.cancel?.(); nana.bedTok += 1;
    const token = ++S.token;
    S.walk = { done, until: now() + R().gotoMaxSec * 1000, token };
    const s = typeof target === 'string' ? spots[target] : target;
    const goal = near ? { x: s.x + (near[0] || 0), z: s.z + (near[1] || 0), facing: s.facing } : target;
    // seated or lying: up first (the actor's stand_up, watched in tick), then the walk
    const start = () => nana.walkTo(goal, { speed }).then((ok) => {
      if (S.token !== token || !S.walk) return;
      S.walk = null;
      if (ok) { if (typeof target === 'string') nana.atSpot = target; done(true); } else done(false, 'no route');
    });
    show(null, null);
    const k = kindOf(nana.motion);
    if (k === 'stand') { start(); return; }
    // the way up as the actor goes it (act-map.js), one-shots in turn, then the walk (a loop here would stop the walk)
    const ups = k === 'lie' ? ['sit_up_bed', 'stand_up_floor'] : k === 'floor' ? ['stand_up_floor'] : ['stand_up'];
    nana.anim.lastLoop = 'idle';
    let p = Promise.resolve();
    for (const c of ups) p = p.then(() => (S.token === token ? nana.play(c, { fade: 0.3 }) : null));
    p.then(() => { if (S.token === token && S.walk) start(); });
  }
  function goto(spot, done, near) {
    if (!spots[spot]) return done(false, 'unknown spot');
    S.hold = null; S.step = null; S.micro = null;
    S.asked = spot;
    walkTo(spot, near, done);
  }
  function act(name, sec) {
    if (actEntry(name)?.react || actEntry(name)?.sticker) { play(name); return { ok: true }; } // (a nod / a sticker over what she does: her act goes on)
    const k = kindOf(name);
    endWalk(false, 'replaced');
    S.step = null; S.micro = null;
    const isPosture = R().postures.includes(name);
    const hold = () => { S.hold = { until: now() + sec * 1000, act: isPosture ? null : name, posture: isPosture ? name : null }; show(S.hold.act, S.hold.posture); };
    if (k === 'sit' || k === 'floor' || k === 'lie') {
      const lie = k === 'lie';
      if (seatHere(lie)) { play(name); hold(); return { ok: true }; }
      const seat = nearestSeat(lie);
      if (seat) { // to the seat (the old body glided onto the nearest real seat), then the act
        const key = names.find((n) => spots[n] === seat) || seat.name;
        S.hold = { until: Infinity, act: null, posture: null };
        walkTo(key, null, (ok) => { if (ok) { play(name); hold(); } else { S.hold = null; } });
        return { ok: true };
      }
      const instead = R().sitPostures.includes(name) ? R().sitFallback : STAND_INSTEAD[name] || R().sitFallback;
      play(instead); hold(); S.hold.act = name; return { ok: true };
    }
    play(name); hold();
    return { ok: true };
  }
  function face(name, sec) {
    nana.face(name === 'neutral' ? null : name);
    S.faceUntil = sec > 0 ? now() + sec * 1000 : 0;
    return { ok: true };
  }
  function say(text) {
    S.said = { text, at: now() };
    nana.talk(true);
    S.talkUntil = now() + Math.min(12000, 3000 + text.length * 70); // (as long as the page shows the line)
    return { ok: true };
  }

  /* ── per frame ── */
  function micro(t) {
    const M = R().micro; const m = S.micro;
    if (m && t < m.until) return;
    if (m) { S.micro = null; S.microGap = t + between(M.gapSec, rand()) * 1000; show(null, null); return; }
    if (t < S.microGap) return;
    if (kindOf(nana.motion) === 'lie') return; // (asleep: no stretching in bed)
    const pool = M.acts.filter((n) => n !== S.lastMicro); const list = pool.length ? pool : M.acts;
    const name = list[Math.floor(rand() * list.length) % list.length];
    S.lastMicro = name;
    S.micro = { act: name, until: t + between(M.actSec, rand()) * 1000 };
    if (kindOf(nana.motion) === 'stand') { play(name); show(name, null); } // (seated: a look round would stand her up: she stays)
  }
  function idle(t) {
    const L = R().loop;
    if (S.step) { if (t < S.step.until) return; S.step = null; show(null, null); }
    if (!L.length || t < S.loopAt || S.walk) return;
    const s = L[Math.floor(rand() * L.length) % L.length];
    if (!spots[s.spot]) { S.loopAt = t + 2000; return; }
    S.asked = s.spot;
    walkTo(s.spot, s.near, (ok) => {
      if (!ok) { S.step = null; S.loopAt = now() + 3000; return; }
      const sec = between(s.sec, rand());
      if (s.posture) { act(s.posture, sec); S.step = { until: now() + sec * 1000 }; S.hold = null; return; }
      S.step = { until: now() + sec * 1000 };
      if (s.act) { play(s.act); show(s.act, null); }
    });
    S.loopAt = t + 3000;
  }

  function tick() {
    const t = now();
    if (S.faceUntil && t >= S.faceUntil) { S.faceUntil = 0; nana.face(null); }
    if (S.talkUntil && t >= S.talkUntil) { S.talkUntil = 0; nana.talk(false); }
    if (S.walk) { if (t >= S.walk.until) endWalk(false, 'timeout'); }
    else if (S.hold) { if (t >= S.hold.until) { S.hold = null; S.microGap = 0; micro(t); } }
    else if (S.loopOn && t - S.lastCmdAt > R().idleSec * 1000) { if (S.micro) { S.micro = null; show(null, null); } idle(t); }
    else if (S.loopOn) micro(t);
    else { S.micro = null; show(null, null); }
    if (t >= S.nextState) { S.nextState = t + R().stateEverySec * 1000; emit({ t: 'state', ...snapshot() }); }
  }

  function nearestSpot() {
    const p = pos(); let best = null; let bd = 4;
    if (!S.walk && nana.atSpot && spots[nana.atSpot]) return spots[nana.atSpot];
    for (const s of new Set(Object.values(spots))) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  function snapshot() {
    const p = pos(); const s = nearestSpot();
    return {
      at: now(), hour: Math.round(clock.hour() * 100) / 100, night: !!clock.night(), weather: clock.weather(), place: 'home', room: 'nana-live', visitors: 0, present: true, body: S.loopOn,
      spot: s ? nameOf(s) : null, x: r1(p.x), z: r1(p.z), act: S.shown.act || S.shown.posture || null, moving: !!S.walk,
      doing: S.walk ? 'walk' : kindOf(nana.motion) !== 'stand' ? 'sit' : S.hold ? 'act' : S.step ? 'idle' : 'stand', activity: S.activity || '', people: [],
    };
  }
  /** The home for the brain's first state: every spot name it may use (old yard names + the home's own), the yard things. */
  function describe() {
    const out = {};
    for (const n of names) if (known.has(n) || spots[n].name === n) out[n] = [r1(spots[n].x), r1(spots[n].z)];
    const things = [];
    const data = stage.data || { items: [] };
    for (const it of data.items) {
      const kind = THING_KIND[it.kind];
      if (!kind || !R().thingKinds.includes(kind)) continue;
      let best = null; let bd = Infinity;
      for (const n of Object.keys(out)) { const d = Math.hypot(out[n][0] - it.at[0], out[n][1] - it.at[1]) - (known.has(n) ? 0.01 : 0); if (d < bd) { bd = d; best = n; } }
      if (best) things.push({ id: it.id, kind, spot: best });
    }
    return { spots: out, things };
  }

  /** A brain command already checked (resident-bridge checkCmd); done(ok, why) once. */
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

  /** Where she starts: one of the spawn spots (resident.spawnSpots, old yard names), facing it. */
  function spawn(name) {
    const list = R().spawnSpots.filter((n) => spots[n]);
    const want = name && spots[name] ? name : list[Math.floor(rand() * list.length) % list.length] || 'porch';
    const s = spots[want];
    nana.stopWalk();
    nana.position.set(s.x, s.y || 0, s.z); nana.heading = s.facing || 0; nana.atSpot = want; S.asked = want;
    show(null, null);
  }

  return { run, tick, snapshot, describe, spawn, state: S, get shown() { return S.shown; } };
}
