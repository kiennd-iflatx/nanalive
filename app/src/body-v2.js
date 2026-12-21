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
import { seatReach } from '../../stage/src/nana/nana.js';
import { pose, actEntry, ACT_SPOT, seatedAct } from '../../stage/src/act-map.js';

/** Her body round her hips (m): never inside a piece of furniture, a wall's solid or a yard solid while she stands (owner 20/12). */
export const BODY_R = 0.2;
const SEAT_MOVES = /^(sit_down|stand_up|sit_floor_down|stand_up_floor|ual_sit_enter|ual_sit_exit|sit_up_bed|bed_out|lie_down)/;

const between = ([lo, hi], u = Math.random()) => lo + (hi - lo) * u;
const r1 = (n) => Math.round(n * 10) / 10;

// a seated or lying act with no seat or bed in reach: the standing one (the brain's act still "runs")
/** How far she walks to her bed for a lying act (metres: the whole home). */
export const LIE_REACH_M = 40;
export const STAND_INSTEAD = { home_tea: 'drink_tea', life_read: 'read', life_write: 'write', life_sit_porch: 'home_look', home_sleep: 'life_yawn', sleep: 'life_yawn' };
// the new home's kinds -> the brain's "yard things" (resident.thingKinds)
/** What each thing of the home and the yard is for: the acts a brain may play there (HOME-THINGS.md; the body walks her there first). */
export const KIND_ACTS = {
  cookstove: ['life_cook', 'life_stir', 'life_stoke', 'life_blow_fire'], counter: ['life_chop', 'life_peel', 'life_serve', 'life_taste'], cuttingBoard: ['life_chop'],
  basin: ['life_rinse', 'life_wash_dishes', 'life_water_dipper'], table: ['sit_chair', 'home_tea', 'life_read', 'life_write'], armchair: ['sit_chair', 'life_read', 'life_knit'],
  windowSeat: ['sit_window', 'life_read'], desk: ['life_write', 'life_read'], sewingTable: ['life_knit'], bed: ['sleep'], bookshelf: ['life_read'],
  workbench: ['life_knead'], rocker: ['life_rock_chair', 'sit_chair'], bench: ['sit_chair'], swing: ['life_swing'], seesaw: ['life_seesaw'], carousel: ['life_carousel'],
  telescope: ['life_telescope'], treehouse: ['life_treehouse'], well: ['home_crank'], vegBed: ['home_water', 'home_pick'], flowerBed: ['home_water'], fruitTree: ['home_pick'],
  coop: ['life_feed_hens'], feedBin: ['life_feed_hens'], laundryLine: ['life_hang_laundry'], beehive: ['life_pour_honey'], gate: ['home_ring'], mailbox: ['home_look'], pond: ['fishing'],
  plankBridge: ['home_look'], hillMound: ['home_look'], lampPost: ['home_look'], scarecrow: ['home_look'], shed: ['home_look'], compost: ['home_look'], snowman: ['life_roll_snow'], wheatPatch: ['life_reap', 'life_bundle_wheat'],
};
// the yard's own things that the stage's data has no item for (the Zoo yard's: the game's pieces, spots in zoo-layout.js)
export const YARD_THINGS = [['swing', 'swing'], ['seesaw', 'seesaw'], ['carousel', 'carousel'], ['treehouse', 'treehouse'], ['telescope', 'telescope'], ['well', 'well'], ['coop', 'coop'], ['beehive', 'beehive'],
  ['laundry', 'laundryLine'], ['windmill', 'windmill'], ['bridge', 'bridge'], ['shed', 'shed'], ['scarecrow', 'scarecrow'], ['lamp', 'lampPost'], ['bench', 'bench'], ['jetty', 'jetty'], ['hutch', 'hutch']]
  .map(([kind, spot]) => ({ id: `yard_${spot}`, kind, spot }));
// the farm animals' places (the game's own animals walk there, ./zoo-animals.js; the brain's places.js ANIMALS): where she can
// see them and what she can really do there (bugs 20/12 evening: she milks the cow, feeds and pats the sheep: the body walks her to the animal)
export const ANIMAL_THINGS = [
  { id: 'yard_pond', kind: 'pond', spot: 'pond', acts: ['home_look'] }, // (the ducks)
  { id: 'yard_pigPen', kind: 'pigpen', spot: 'pigPen', acts: ['life_hug_pet', 'home_look'] },
  { id: 'yard_meadow', kind: 'cowfield', spot: 'meadow', acts: ['life_milk_cow', 'home_look'] }, // (the cow: milked at her flank)
  { id: 'yard_orchard', kind: 'sheepfold', spot: 'orchard', acts: ['life_feed_sheep', 'life_pat_sheep', 'home_look'] }, // (two sheep fed / patted; hens, rabbits under the apple trees)
];
// the acts of the yard's kinds that the house's kinds do not cover (bridge...: a look)
Object.assign(KIND_ACTS, { windmill: ['home_look'], jetty: ['fishing'], hutch: ['life_hug_pet'], laundry: ['life_hang_laundry'], lamp: ['home_look'], bridge: ['home_look'] });
export const THING_KIND = { swing: 'swing', rocker: 'rocker', bench: 'bench', well: 'well', telescope: 'telescope', coop: 'coop', beehive: 'beehive', scarecrow: 'scarecrow', laundryLine: 'laundry', lampPost: 'lamp', plankBridge: 'bridge', shed: 'shed', flowerBed: 'sunflowers' };

const RIDE_FWD = 0.05;
/** The dog ride and the squabble (owner 20/12), seconds and metres. minRunSec/maxRunSec: the run on its back (the owner: 30-60 s a
 *  ride; an act asks for its seconds, the same act again rides on); flopSec: flat on its belly from the flop until it gets up
 *  (~20 s); flopRideSec: she stays on while it goes down; sideM: where she stands beside it; brawlSec: the dust cloud. */
/** (owner 20/12 "ngồi xích đu được vài giây lại nhảy ra ngồi lại") the same seat act again while she sits on that seat (the swing,
 *  the seesaw, a horse, the rocking chair, the window seat…): she stays on, never a new mount; an in-seat beat instead (BEATS).
 *  keepMs: on a toy, her act's time over, she stays on that long for the brain's next beat (its next act comes a step later). */
export const SEAT = { keepMs: 4000, skyMs: 5000, waveMs: 2300, pointMs: 2100, leanMs: 4500, lean: -0.14 };
/** The in-seat beats, in turn (a tree may name one: act {beat}); on a toy the hands hold on (a wave / a point lets one go, then back). */
export const BEATS = { ride: ['sky', 'wave', 'lean', 'point', 'nod'], seat: ['sky', 'nod', 'wave', 'point'] };
export const DOG = { mountSec: 0.9, minRunSec: 12, maxRunSec: 60, slowSec: 1.0, flopRideSec: 1.1, flopSec: 20, sideM: 0.75, brawlSec: [3.5, 5], chaseSec: 2.5, stareSec: 2.5, fightStandM: 2.4, fightNearM: 7, fightWaitM: 4.5, graceMs: 1500, hipY: 0.55, hipX: 0.22 }; // (graceMs: the brain's next ride act comes as the last one ends)
export function createBodyV2({ stage, emit = () => {}, now = () => Date.now(), data, clock, brainNames = [], rand = Math.random, toys = null, animals = null, warn = (m) => console.warn(m) }) {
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
    faceUntil: 0, nextState: 0, ride: null, animal: null, side: null, said: null, talkUntil: 0, asked: null, shown: { act: null, posture: null }, activity: '', token: 0,
    snaps: 0, guardAt: 0, lastAct: null, walkHits: 0, walkGuardAt: 0, dog: null, fights: 0,
    mounts: 0, stays: 0, beat: null, beatN: 0,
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
    endWalk(false, 'replaced'); dismount(false); S.side = null; akimbo(false);
    // (fix-routes) the act before may still be on its way in (out of bed, a turn to the window): it is dropped, or its
    // next step would stop this walk (live: "goto sink failed (no route)" after the curtains in the morning)
    nana.actor?.cancel?.(); nana.bedTok += 1;
    if (nana.explicitProps.Right === 'diary_pen') nana.hold(null); // (owner 21/12: the pen stays on the desk when she gets up)
    const token = ++S.token;
    const s = typeof target === 'string' ? spots[target] : target;
    const goal = near ? { x: s.x + (near[0] || 0), z: s.z + (near[1] || 0), facing: s.facing } : target;
    // (bugs 20/12 evening) the time a walk may take grows with the way: across the Zoo yard (the jetty is ~50 m from the house)
    // the fixed 45 s ran out half way, she stopped where she was (on top of the arched bridge) and fished there
    const gp = typeof goal === 'string' ? s : goal; let far = gp && Number.isFinite(gp.x) ? Math.hypot(gp.x - pos().x, gp.z - pos().z) : 0;
    // (the way round the house to its door is much longer than the straight line: the hill to the counter is 9 m straight, 36 m walked)
    const route = far > 2 && stage.nav?.path ? stage.nav.path(pos().x, pos().z, gp.x, gp.z) : null;
    if (route && route.length) far = Math.max(far, route.reduce((a, q, i) => a + Math.hypot(q.x - (i ? route[i - 1].x : pos().x), q.z - (i ? route[i - 1].z : pos().z)), 0));
    S.walk = { done, until: now() + Math.max(R().gotoMaxSec, 12 + (far * 1.7) / Math.max(0.4, 0.8 * speed)) * 1000, token };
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
  function goto(spot, done, near, internal) {
    if (!spots[spot]) return done(false, 'unknown spot');
    if (!internal) S.hold = null;
    S.step = null; S.micro = null;
    S.asked = spot;
    // a chair at a table (the seat's front is inside the furniture): she stands beside it, not through the table; a sitting
    // act then walks her in and sits (act)
    const side = near ? null : sidePoint(spots[spot]);
    if (!side) return walkTo(spot, near, done);
    walkTo(side, null, (ok, why) => { if (ok) { nana.atSpot = spot; S.side = spot; } done(ok, why); });
  }
  const standY = (s) => s.y || 0;
  function sidePoint(s) {
    if (!s.seat || s.floor || s.lie || s.stool) return null; // (a stool stands free: she sits straight down on it)
    if (!stage.nav?.blocked) return null;
    const d = seatReach('sit_down'); const fx = s.x + Math.sin(s.facing || 0) * d; const fz = s.z + Math.cos(s.facing || 0) * d;
    if (!stage.nav.blocked(fx, fz)) return null;
    let best = null; let bd = Infinity;
    for (let r = 0.5; r <= 1.1 && !best; r += 0.1) for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * 2 * Math.PI; const x = s.x + Math.cos(a) * r; const z = s.z + Math.sin(a) * r;
      if (stage.nav.blocked(x, z) || inSolid(x, z, BODY_R + 0.05)) continue;
      const dd = Math.hypot(x - fx, z - fz); if (dd < bd) { bd = dd; best = { x, z, facing: Math.atan2(s.x - x, s.z - z) }; }
    }
    return best;
  }
  /* ── Furniture access (owner 20/12, "đứng xuyên bàn ăn", the 5th-7th time): a spot that names a piece of furniture is an
   * ACCESS point. A sitting act sits on its seat; a standing act stands at a free point in front of an edge, facing the piece,
   * never in its footprint (the root: up from the dining chair the actor stepped forward, into the table: tea job, home_look).
   * The guard in tick() snaps her out of any solid she still ends up in and says where (a data mistake can never show). ── */
  let solidList = null;
  // (the seats too: standing, she is never inside a chair either; seated, the guard does not look)
  const solids = () => (solidList ||= [...(stage.home?.obstacles || []).filter((o) => !o.toggle), ...((stage.data && stage.data.solids) || []).filter((o) => o.kind === 'yard' && !o.toggle)]);
  const edgeOf = (x, z, o) => { const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = x - o.x; const dz = z - o.z; const u = dx * c - dz * si; const v = dx * si + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), Math.max(0, Math.abs(v) - o.d / 2)); };
  /** The solid her body (r round (x, z)) is in, or null. */
  /** The front of the seat she is at (where her feet go to sit down onto it), or null. */
  function seatFront() {
    const s = nana.atSpot && spots[nana.atSpot]; if (!s || !(s.seat || s.lie)) return null;
    const e = s.lie && s.sitAt && spots[s.sitAt] ? spots[s.sitAt] : s;
    const d = seatReach(e.floor ? 'sit_floor_down' : 'sit_down');
    return { x: e.x + Math.sin(e.facing || 0) * d, z: e.z + Math.cos(e.facing || 0) * d };
  }
  function inSolid(x, z, r = BODY_R, heading = null) {
    const f = heading != null ? seatFront() : null; const atFront = f && Math.hypot(f.x - x, f.z - z) < 0.12;
    for (const o of solids()) {
      const e = edgeOf(x, z, o); if (e >= r) continue;
      if (o.sit && atFront) continue; // (at a seat's front, about to sit down onto it: its own seat is where she goes)
      // (a seat's or the bed's front, her back to the piece: she is about to sit down onto it, not in it)
      if (heading != null && e > 0.03 && behind(x, z, o, heading)) continue;
      return o;
    }
    return null;
  }
  /** Is the piece's nearest point behind her (facing `heading`)? */
  function behind(x, z, o, heading) {
    const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = x - o.x; const dz = z - o.z;
    const u = Math.max(-o.w / 2, Math.min(o.w / 2, dx * c - dz * si)); const v = Math.max(-o.d / 2, Math.min(o.d / 2, dx * si + dz * c));
    const px = o.x + u * c + v * si; const pz = o.z - u * si + v * c; // (the nearest point back in the world)
    return (px - x) * Math.sin(heading) + (pz - z) * Math.cos(heading) < 0;
  }
  /** A free standing point near (x, z) (clear of every solid by more than her body, walkable), nearest to `prefer`; facing `look`. */
  function freeNear(x, z, prefer = { x, z }, look = null) {
    for (let r = 0.15; r <= 2.0; r += 0.1) {
      let best = null; let bd = Infinity;
      for (let k = 0; k < 32; k += 1) {
        const a = (k / 32) * 2 * Math.PI; const px = x + Math.cos(a) * r; const pz = z + Math.sin(a) * r;
        if (inSolid(px, pz, BODY_R + 0.05) || stage.nav?.blocked?.(px, pz)) continue;
        const d = Math.hypot(px - prefer.x, pz - prefer.z); if (d < bd) { bd = d; best = { x: px, z: pz }; }
      }
      if (best) { const L = look || { x, z }; return { ...best, facing: Math.atan2(L.x - best.x, L.z - best.z) }; }
    }
    return null;
  }
  /** Where she stands for a STANDING act at spot s: its stand point (a seat's or a bed edge's front) when that is clear of
   *  every solid, else the free point beside it nearest the seat, facing the piece. null = the spot's own point is fine. */
  function standPoint(s) {
    if (!s) return null;
    const e = s.lie && s.sitAt && spots[s.sitAt] ? spots[s.sitAt] : s;
    const d = s.seat || s.lie ? seatReach(e.floor ? 'sit_floor_down' : 'sit_down') : 0;
    const fx = e.x + Math.sin(e.facing || 0) * d; const fz = e.z + Math.cos(e.facing || 0) * d;
    const o = inSolid(fx, fz);
    if (!o) return null;
    return freeNear(fx, fz, e, { x: o.x, z: o.z });
  }
  /** (QA, tests) the access rules. */
  const access = { standPoint: (name) => standPoint(spots[name]), inSolid, freeNear, behind, seatFront };
  /** While she walks: her body in a solid is logged (never snapped: the walk goes on); the last steps into a seat are its own. */
  function walkGuard(t) {
    if (t < S.walkGuardAt) return; S.walkGuardAt = t + 250;
    const w = nana.walk; const p = pos();
    const sp = w && w.spotName && spots[w.spotName]; const g = w && w.goal;
    if (sp && (sp.seat || sp.lie) && g && Math.hypot(g.x - p.x, g.z - p.z) < 0.8) return;
    // (and the first steps out from a seat: her feet were under the table) -- where this walk started
    if (S.walkFrom?.w !== w) S.walkFrom = { w, x: p.x, z: p.z };
    if (Math.hypot(S.walkFrom.x - p.x, S.walkFrom.z - p.z) < 0.8) return;
    for (const o of solids()) {
      if (o.sit || edgeOf(p.x, p.z, o) >= BODY_R - 0.05) continue;
      S.walkHits += 1; if (S.walkHits <= 20) warn(`[body] walk guard: through ${o.id} at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) to ${w.spotName || S.asked || '?'}`);
      return;
    }
  }
  function guard(t) {
    if (nana.walk) { walkGuard(t); return; }
    if (t < S.guardAt) return; S.guardAt = t + 500;
    if (S.walk || S.ride || nana.walk || nana.bed || S.hold?.until === Infinity) return;
    const m = nana.motion || ''; const k = pose(m);
    if ((k !== 'stand' && k !== 'low') || SEAT_MOVES.test(m)) return;
    const h = nana.hipPoint ? nana.hipPoint() : pos(); const o = inSolid(h.x, h.z, BODY_R, nana.heading);
    if (!o) return;
    const f = freeNear(h.x, h.z, h, { x: o.x, z: o.z }); if (!f) return;
    S.snaps += 1;
    warn(`[body] guard: in ${o.id} at spot ${nana.atSpot || S.asked || '?'} act ${S.lastAct || m} (${h.x.toFixed(2)}, ${h.z.toFixed(2)}) -> (${f.x.toFixed(2)}, ${f.z.toFixed(2)})`);
    nana.hipShift?.set(0, 0, 0); nana.position.x = f.x; nana.position.z = f.z; nana.heading = f.facing;
  }
  /* ── the yard's toys (the game's rigs: swing, seesaw, carousel): she sits on the seat, it moves her ── */
  function startRide(kind, name, sec) {
    const p = pos(); let best = 0; let bd = Infinity;
    for (let i = 0; i < toys.count(kind); i += 1) { const t = toys.seat(kind, i); const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd) { bd = d; best = i; } }
    nana.hipShift.set(0, 0, 0);
    S.ride = { kind, i: best, t0: now(), from: { x: p.x, y: p.y, z: p.z, h: nana.heading }, spot: ACT_SPOT[name] || S.asked, gripped: false, keep: 0 };
    S.mounts += 1;
    toys.ride(kind, best, true);
    S.side = null;
  }
  /** Her body's tilt (pitch about her own side axis, roll about her front): on a toy the seat's; 0 off it. */
  const tilt = (x, z) => { const o = nana.object3d; if (!o) return; if (o.rotation.order !== 'YXZ') o.rotation.order = 'YXZ'; o.rotation.x = x; o.rotation.z = z; };
  function followRide() {
    const r = S.ride; if (!r) return;
    if (r.kind === 'dog') return followDog();
    const u = Math.min(1, (now() - r.t0) / 800); const k = u * u * (3 - 2 * u);
    // (bugs 20/12 evening) the toy's own mount point: her place AND angle as the seat's (rigid: she tilts with the swing's ropes,
    // tips with the seesaw, bobs with the horse); her hands on the ropes / the bar / the pole once she is on
    const P = toys.place ? toys.place(r.kind, r.i) : null;
    if (P) {
      const dh = Math.atan2(Math.sin(P.heading - r.from.h), Math.cos(P.heading - r.from.h));
      nana.position.set(r.from.x + (P.x - r.from.x) * k, r.from.y + (P.y - r.from.y) * k, r.from.z + (P.z - r.from.z) * k);
      nana.heading = r.from.h + dh * k; tilt(P.pitch * k + leanNow(), P.roll * k);
      if (u >= 1 && !r.gripped && toys.grips) { r.gripped = true; for (const g of toys.grips(r.kind, r.i)) nana.reach?.(g.hand, g.at, { blend: 0.45 })?.catch?.(() => {}); }
      return;
    }
    const s = toys.seat(r.kind, r.i);
    const dh = Math.atan2(Math.sin(s.facing - r.from.h), Math.cos(s.facing - r.from.h));
    // (her place is her hips' place less the sit root's 0.05 m back; the toy has moved this frame (the game's frame hooks), so this runs after them too: main-v2 calls followRide() again after zw.update)
    const sx = s.x + Math.sin(s.facing) * RIDE_FWD, sz = s.z + Math.cos(s.facing) * RIDE_FWD;
    nana.position.set(r.from.x + (sx - r.from.x) * k, r.from.y + (s.top - 0.24 - r.from.y) * k, r.from.z + (sz - r.from.z) * k);
    nana.heading = r.from.h + dh * k;
  }
  /** Off the toy: back to its spot (standing in front of it); standUp = the way up is played here (else the walk or act that follows plays it). */
  function dismount(standUp) {
    const r = S.ride; if (!r) return;
    if (r.kind === 'dog') return dogBreak();
    endBeat();
    S.ride = null; toys.ride(r.kind, r.i, false);
    tilt(0, 0);
    if (r.gripped) for (const h of ['Left', 'Right']) nana.reach?.(h, null, { blend: 0.3 });
    const sp = spots[r.spot];
    if (sp) { nana.position.set(sp.x, standY(sp), sp.z); nana.heading = sp.facing || 0; nana.atSpot = r.spot; }
    nana.hipShift.set(0, 0, 0);
    if (standUp) { nana.anim.lastLoop = 'idle'; nana.play('stand_up', { fade: 0.3 }); }
  }
  /* ── (owner 20/12) "nana có thể cưỡi chó chạy vòng vòng. cưỡi 1 đoạn chó sẽ mệt, nằm bẹt, thở phì phò. nana mắng nó": the
   * stage's dog (stage animals.js dogRide). act life_ride_dog: she walks to the dog (it stands for her), climbs on (rigid on its
   * back, hands on its neck), it runs loops of the yard; the same act again = ride on (up to DOG.maxRunSec). Its time over (or any
   * other command): it slows, flops flat on its belly panting, she gets off beside it facing it. act life_scold_dog: hands on
   * hips at the flat dog (it gets up DOG.flopSec after the flop). act life_stop_fight: the cat and the dog squabble (a chase, the
   * page's dust cloud, thrown apart); she runs over waving. ── */
  const Z = () => (stage.animals && stage.animals.dogRide ? stage.animals : null);
  const dogPos = () => Z().dog.object3d.position;
  const faceTo = (q) => { const p = pos(); return Math.atan2(q.x - p.x, q.z - p.z); };
  /** A free point beside the dog (its left flank, else its right, else round it), facing it. */
  function besideDog(d = DOG.sideM) {
    const o = Z().dog.object3d; const h = o.rotation.y; const P = o.position;
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI / 3, -Math.PI / 3, 2 * Math.PI / 3, -2 * Math.PI / 3, Math.PI, 0]) {
      for (const dd of [d, d + 0.25, d + 0.5]) {
        const x = P.x + Math.sin(h + a) * dd; const z = P.z + Math.cos(h + a) * dd;
        if (!stage.nav?.blocked?.(x, z) && !inSolid(x, z, BODY_R + 0.05)) return { x, z, facing: Math.atan2(P.x - x, P.z - z) };
      }
    }
    return freeNear(P.x, P.z, P, P);
  }
  function freeDog() { const z = Z(); if (z) { z.dogRide.off(); if (!z.dog.flop) { z.dog.hold = false; z.dog.wait = 0; } } }
  function dogAct(name, sec) {
    const kind = actEntry(name).dog; const z = Z();
    if (!z) return runAct('home_look', sec);
    const D = S.dog;
    if (kind === 'ride') {
      if (D) { if (D.phase === 'run' || D.phase === 'mount') D.runUntil = Math.min(D.runStart + DOG.maxRunSec * 1000, Math.max(D.runUntil, now() + sec * 1000 + DOG.graceMs)); else if (D.phase === 'approach') D.sec += sec; return { ok: true }; }
      if (z.dog.flop || z.fight) return dogAct('life_scold_dog', sec); // (it lies flat, worn out / it is squabbling: no ride now)
      endWalk(false, 'replaced'); dismount(false); letGoAnimal(); S.step = null; S.micro = null;
      z.dogRide.stay();
      const at = besideDog(); if (!at) { freeDog(); return runAct('home_look', sec); }
      S.dog = { phase: 'approach', sec, t0: now() }; S.hold = { until: Infinity, act: null, posture: null };
      const dd = S.dog;
      walkTo(at, null, (ok, why) => {
        if (S.dog !== dd) return;
        if (!ok && why === 'replaced') { S.dog = null; freeDog(); return; } // (another command took over)
        if (!ok) { S.dog = null; freeDog(); S.hold = null; runAct('home_look', sec); return; }
        mountDog();
      }, { speed: 1.2 });
      return { ok: true };
    }
    if (kind === 'scold') {
      if (D && D.phase !== 'approach') { D.scold = { name, sec }; dogTired(0.6); return { ok: true }; } // (still on it: it flops first, then the scolding)
      if (D) { S.dog = null; freeDog(); }
      endWalk(false, 'replaced'); S.step = null; S.micro = null;
      return scoldDog(name, sec);
    }
    // the squabble: the stage starts it (null: the two are not free for one); she runs over and waves them apart
    endWalk(false, 'replaced'); dismount(false); letGoAnimal(); S.step = null; S.micro = null;
    // (owner 20/12, live: indoors / far off she came > 10 s late, the cloud gone) far (> DOG.fightNearM) or in the house: she
    // first walks out to the pets (a free point DOG.fightWaitM from the dog, on her side); the squabble starts as she gets there
    const p0 = pos(); const dq = dogPos(); const h0 = stage.data && stage.data.house;
    const inHouse = (q) => !!h0 && q.x > h0.x0 && q.x < h0.x1 && q.z > h0.z0 && q.z < h0.z1;
    const tries = S.fightTries || 0;
    if (tries < 3 && (inHouse(p0) || Math.hypot(dq.x - p0.x, dq.z - p0.z) > DOG.fightNearM)) {
      // (the free outdoor point DOG.fightWaitM round the dog nearest to her: from the house, the yard side of the dog)
      let goal = null; let gd = Infinity;
      for (let k = 0; k < 16; k += 1) {
        const a = (k / 16) * 2 * Math.PI; const q = freeNear(dq.x + Math.sin(a) * DOG.fightWaitM, dq.z + Math.cos(a) * DOG.fightWaitM, p0, dq);
        if (!q || inHouse(q)) continue; const d = Math.hypot(q.x - p0.x, q.z - p0.z); if (d < gd) { gd = d; goal = q; }
      }
      if (!goal) return runAct('home_look', sec);
      S.hold = { until: Infinity, act: null, posture: null }; S.fightWait = (S.fightWait || 0) + 1;
      const tok = S.token + 1; const dg = z.dog;
      if (!dg.flop) { dg.onArrive = null; dg.points = []; dg.hold = true; dg.state = 'rest'; dg.wait = 1e9; } // (the dog waits where it is: the squabble comes to her there)
      walkTo(goal, null, (ok) => { if (!dg.flop && !z.fight) { dg.hold = false; dg.wait = 0; } if (S.token !== tok) return; if (!ok) { S.hold = null; return; } S.fightTries = tries + 1; try { dogAct(name, sec); } finally { S.fightTries = 0; } }, { speed: 1.2 });
      return { ok: true };
    }
    const f = z.startFight({ brawlSec: DOG.brawlSec[0] + rand() * (DOG.brawlSec[1] - DOG.brawlSec[0]), chaseSec: DOG.chaseSec, stareSec: DOG.stareSec });
    if (!f) return runAct('home_look', sec);
    S.fights += 1;
    const p = pos(); const d = Math.hypot(f.x - p.x, f.z - p.z) || 0.01; const k = d > DOG.fightStandM ? (d - DOG.fightStandM) / d : 0;
    // (too near where they meet: a few steps back to DOG.fightStandM, never in the cloud)
    const goal = k > 0 ? freeNear(p.x + (f.x - p.x) * k, p.z + (f.z - p.z) * k, { x: p.x, z: p.z }, f)
      : d < DOG.fightStandM * 0.6 ? freeNear(f.x + (p.x - f.x) / d * DOG.fightStandM, f.z + (p.z - f.z) / d * DOG.fightStandM, { x: p.x, z: p.z }, f) : null;
    const wave = () => { const q = z.fight || f; nana.heading = faceTo(q); play(name); S.hold = { until: now() + sec * 1000, act: name, posture: null }; show(name, null); };
    if (!goal) { wave(); return { ok: true }; }
    S.hold = { until: Infinity, act: null, posture: null };
    const tok = S.token + 1;
    walkTo(goal, null, () => { if (S.token === tok) wave(); }, { speed: 1.7 });
    return { ok: true };
  }
  // hands on her hips: IK points at her hip sides (children of her body: they turn with her)
  let hipPts = null;
  function akimbo(on) {
    if (!nana.reach || !nana.object3d) return;
    if (on) {
      if (!hipPts) { const O = nana.object3d.constructor === Object ? null : nana.object3d; if (!O || !O.add) return; const mk = (x) => { const o = new O.constructor(); o.position.set(x, DOG.hipY, -0.03); O.add(o); return o; }; hipPts = { Left: mk(DOG.hipX), Right: mk(-DOG.hipX) }; }
      for (const h of ['Left', 'Right']) nana.reach(h, hipPts[h], { blend: 0.35 })?.catch?.(() => {});
      S.akimbo = true;
    } else if (S.akimbo) { S.akimbo = false; for (const h of ['Left', 'Right']) nana.reach(h, null, { blend: 0.3 }); }
  }
  function scoldDog(name, sec) {
    if (Z()) nana.heading = faceTo(dogPos());
    akimbo(true);
    play(name); S.hold = { until: now() + sec * 1000, act: name, posture: null }; show(name, null);
    return { ok: true };
  }
  function mountDog() {
    const p = pos(); const D = S.dog;
    nana.hipShift?.set(0, 0, 0);
    D.phase = 'mount'; D.t0 = now(); D.from = { x: p.x, y: p.y, z: p.z, h: nana.heading }; D.runStart = now(); D.runUntil = now() + D.sec * 1000 + DOG.graceMs;
    S.ride = { kind: 'dog', i: 0, gripped: false };
    nana.anim.lastLoop = 'idle'; play('life_ride_dog');
    S.hold = { until: Infinity, act: 'life_ride_dog', posture: null }; show('life_ride_dog', null);
  }
  /** Where she sits on the dog now: its mount point's world place, heading and pitch (its forward = the mount's +z). */
  function dogPlace() {
    const m = Z().dog.mount; m.updateWorldMatrix(true, false); const e = m.matrixWorld.elements;
    const fx = e[8]; const fy = e[9]; const fz = e[10]; const fl = Math.hypot(fx, fy, fz) || 1;
    return { x: e[12], y: e[13], z: e[14], heading: Math.atan2(fx, fz), pitch: -Math.asin(Math.max(-1, Math.min(1, fy / fl))) };
  }
  function followDog() {
    const D = S.dog; const z = Z(); if (!D || !z) return;
    const P = dogPlace();
    if (D.phase === 'mount') {
      const u = Math.min(1, (now() - D.t0) / (DOG.mountSec * 1000)); const k = u * u * (3 - 2 * u); const hop = Math.sin(Math.PI * u) * 0.25; // (a little hop up onto its back)
      const dh = Math.atan2(Math.sin(P.heading - D.from.h), Math.cos(P.heading - D.from.h));
      nana.position.set(D.from.x + (P.x - D.from.x) * k, D.from.y + (P.y - D.from.y) * k + hop, D.from.z + (P.z - D.from.z) * k);
      nana.heading = D.from.h + dh * k;
      if (u >= 1) {
        D.phase = 'run'; D.runStart = now(); D.runUntil = Math.max(D.runUntil, now() + DOG.minRunSec * 1000);
        if (!z.dogRide.run()) D.runUntil = now();
        S.ride.gripped = true; for (const g of z.dog.grips) nana.reach?.(g.hand, g.at, { blend: 0.4 })?.catch?.(() => {});
        nana.riding = { get points() { return z.dog.points; } };
      }
      return;
    }
    nana.position.set(P.x, P.y, P.z); nana.heading = P.heading; tilt(P.pitch, 0);
    if (D.phase === 'run' && now() >= Math.min(D.runUntil, D.runStart + DOG.maxRunSec * 1000)) dogTired(DOG.slowSec);
    if (D.phase === 'tired' && z.dog.flop && z.dog.flop.t >= DOG.flopRideSec) getOffDog();
  }
  function dogTired(slow) {
    const D = S.dog; const z = Z(); if (!D || !z) return;
    if (D.phase === 'mount') { getOffDog(); return; }
    if (D.phase === 'run') { D.phase = 'tired'; z.dogRide.tired(DOG.flopSec, slow); }
  }
  /** Off the dog's back, beside it, facing it (standing); then the scolding if it was asked for meanwhile. */
  function getOffDog() {
    const D = S.dog; const z = Z(); if (!D) return;
    S.ride = null; nana.riding = null; tilt(0, 0);
    for (const h of ['Left', 'Right']) nana.reach?.(h, null, { blend: 0.3 });
    const at = z ? besideDog(DOG.sideM + 0.4) : null; // (follow-up 20/12, soak: her stand-up step (~0.3 m) and the flat dog's wide pancake put her legs in it for 30 s: a step farther off)
    if (at) { nana.position.set(at.x, stage.heightAt ? stage.heightAt(at.x, at.z) : 0, at.z); nana.heading = at.facing; }
    nana.hipShift?.set(0, 0, 0); nana.atSpot = null;
    if (z) z.dogRide.off();
    S.dog = null;
    if (D.scold) return scoldDog(D.scold.name, D.scold.sec);
    nana.anim.lastLoop = 'idle'; nana.play('stand_up', { fade: 0.3 });
    S.hold = { until: now() + 1500, act: null, posture: null }; show(null, null);
  }
  /** Cut off (another command, a walk): it flops at once, she is beside it. */
  function dogBreak() {
    const D = S.dog; if (!D) { S.ride = null; return; }
    const z = Z(); if (z && (D.phase === 'run' || D.phase === 'mount')) z.dogRide.tired(DOG.flopSec, 0.05);
    D.scold = null; getOffDog(); S.hold = null;
  }

  /* ── the farm animals (act-map `animal`): to the nearest one awake of the kind, it stands still for her (zoo-animals.js claim) ── */
  function letGoAnimal() { const c = S.animal; if (!c) return; S.animal = null; c.release(); }
  function animalAct(name, kind, sec) {
    endWalk(false, 'replaced'); dismount(false); letGoAnimal(); S.step = null; S.micro = null;
    const c = animals.claim(kind, pos());
    if (!c) return runAct('home_look', sec); // (none awake near: a look over the field)
    S.animal = c; S.hold = { until: Infinity, act: null, posture: null };
    walkTo({ x: c.x, z: c.z, facing: c.facing }, null, (ok) => {
      if (S.animal !== c) return;
      S.hold = null;
      if (ok) { runAct(name, sec); S.animal = c; } else { letGoAnimal(); runAct('home_look', sec); }
    });
    return { ok: true };
  }
  /* ── (owner 20/12, live: "ngồi xích đu, được vài giây nó lại như loop lại thao tác leo lên xích đu… giống bay ra rồi ngồi lại")
   * the root: every act ran runAct -> dismount (she was put back standing at the swing's spot) -> startRide (an 800 ms glide up
   * onto the seat), and her act's time over the tick took her off (stand_up) before the brain's next beat came. Now: the same
   * seat act while she sits on that seat = she stays on (the hold goes on, the ride's keep covers the gap) and an in-seat beat
   * plays (BEATS: look up at the sky, wave, lean back, point at the stars, nod); another seat or a standing act: off once. ── */
  function sameSeat(name) {
    if (S.walk || nana.walk || S.dog) return false;
    const e = actEntry(name); if (!e || e.dog) return false;
    if (e.ride) return !!(S.ride && S.ride.kind === e.ride && toys && toys.has(e.ride));
    if (S.ride) return false;
    // (a seat act with a thing in hand or its own small motions — tea, a book, the rod, knitting — goes on as it did: the actor
    // already keeps her seated (same clip: nothing replayed); the beats are for the plain seats: rocking chair, window seat, a chair)
    if (e.prop || e.sprinkle) return false;
    const k = kindOf(name); if (k !== 'sit' && k !== 'floor') return false;
    const m = nana.motion || '';
    if (S.lastAct !== name || SEAT_MOVES.test(m) || pose(m) !== k) return false;
    const at = ACT_SPOT[name];
    return at ? nana.atSpot === at && !S.side : !!seatHere(false);
  }
  function stayOn(name, sec, beat) {
    S.step = null; S.micro = null; S.stays += 1; S.lastAct = name;
    const isPosture = R().postures.includes(name);
    S.hold = { until: now() + sec * 1000, act: isPosture ? null : name, posture: isPosture ? name : null }; show(S.hold.act, S.hold.posture);
    if (S.ride) S.ride.keep = 0;
    seatBeat(beat);
    return { ok: true };
  }
  /** One in-seat beat (the tree's, else the next in turn; never the same twice running). */
  function seatBeat(want) {
    const list = S.ride ? BEATS.ride : BEATS.seat;
    let b = list.includes(want) ? want : null;
    if (!b) { b = list[S.beatN % list.length]; if (b === S.beat?.name) b = list[(S.beatN + 1) % list.length]; }
    S.beatN += 1;
    endBeat();
    const t = now(); const h = nana.heading; const p = pos();
    const B = { name: b, t0: t, until: t, regrip: null };
    const release = (hand) => { if (S.ride?.gripped && nana.reach) { nana.reach(hand, null, { blend: 0.25 }); B.regrip = hand; } };
    if (b === 'sky') { // up at the stars, a little ahead of her
      nana.lookFor?.({ x: p.x + Math.sin(h) * 4, y: (p.y || 0) + 7, z: p.z + Math.cos(h) * 4 }, SEAT.skyMs / 1000);
      nana.face?.('happy'); B.until = t + SEAT.skyMs;
    } else if (b === 'wave' || b === 'point') { // one hand off the rope / the bar, the arm only (the body keeps the seat), then back
      release('Right'); nana.layer?.(b, { once: true })?.catch?.(() => {});
      B.until = t + (b === 'wave' ? SEAT.waveMs : SEAT.pointMs);
    } else if (b === 'lean') { B.until = t + SEAT.leanMs; if (!S.ride) nana.layer?.('nod', { once: true })?.catch?.(() => {}); }
    else { nana.layer?.('nod', { once: true })?.catch?.(() => {}); B.until = t + 1000; }
    S.beat = B;
  }
  function endBeat() {
    const B = S.beat; if (!B) return; S.beat = null;
    const r = S.ride;
    if (B.regrip && r && r.gripped && toys?.grips) { const g = toys.grips(r.kind, r.i).find((x) => x.hand === B.regrip); if (g) nana.reach?.(g.hand, g.at, { blend: 0.4 })?.catch?.(() => {}); }
  }
  /** The lean back of a 'lean' beat on a toy now (rad, eased in and out). */
  function leanNow() {
    const B = S.beat; if (!B || B.name !== 'lean' || !S.ride) return 0;
    const u = Math.min(1, Math.max(0, (now() - B.t0) / (B.until - B.t0 || 1)));
    return SEAT.lean * Math.sin(Math.PI * u);
  }
  function act(name, sec, beat) {
    if (actEntry(name)?.react || actEntry(name)?.sticker) { play(name); return { ok: true }; } // (a nod / a sticker over what she does: her act goes on)
    akimbo(false);
    if (sameSeat(name)) return stayOn(name, sec, beat);
    if (actEntry(name)?.dog) return dogAct(name, sec);
    if (S.dog && S.dog.phase === 'approach') { S.dog = null; const z = Z(); if (z) { z.dogRide.off(); z.dog.hold = false; z.dog.wait = 0; } }
    letGoAnimal();
    if (actEntry(name)?.animal && animals) return animalAct(name, actEntry(name).animal, sec);
    // an act with its place (the swing, the seesaw, the carousel, the rocking chair, the window seat, the telescope): there first
    const at = ACT_SPOT[name];
    if (at && spots[at] && !(nana.atSpot === at && !S.walk && !S.side)) {
      endWalk(false, 'replaced'); S.step = null; S.micro = null; S.asked = at;
      S.hold = { until: Infinity, act: null, posture: null };
      // (owner 21/12: she sat down in the air before the porch rocker, her face to it: beside a seat she stands turned to it, and runAct walks her in first)
      goto(at, (ok) => { if (ok) { S.hold = null; if (kindOf(name) !== 'sit') S.side = null; runAct(name, sec); } else S.hold = null; }, null, true);
      return { ok: true };
    }
    return runAct(name, sec);
  }
  const k0 = () => pose(nana.motion || 'idle');
  function runAct(name, sec) {
    const k = kindOf(name); S.lastAct = name;
    endWalk(false, 'replaced'); dismount(false); endBeat();
    S.step = null; S.micro = null;
    const isPosture = R().postures.includes(name);
    const hold = () => { S.hold = { until: now() + sec * 1000, act: isPosture ? null : name, posture: isPosture ? name : null }; show(S.hold.act, S.hold.posture); };
    if (seatedAct(name, nana)) { play(name); hold(); return { ok: true }; } // (owner 21/12: a yawn, a hum, a look round in her chair: she does not get up for it)
    const ride = actEntry(name)?.ride;
    if (ride && toys && toys.has(ride)) { startRide(ride, name, sec); play(name); hold(); return { ok: true }; }
    if (k === 'sit' || k === 'floor' || k === 'lie') {
      const lie = k === 'lie';
      if (seatHere(lie) && S.side && !lie) { // beside the chair (a table in front): in to the seat, then down
        const key = S.side; S.hold = { until: Infinity, act: null, posture: null };
        walkTo(key, null, (ok) => { if (ok) { play(name); hold(); } else { S.hold = null; } });
        return { ok: true };
      }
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
    // a standing act at a seat (up from the chair at the table) or where her body would be in a piece: its access point first
    const here = nana.atSpot && spots[nana.atSpot];
    const seated = k0() === 'sit' || k0() === 'floor';
    const hip = nana.hipPoint ? nana.hipPoint() : pos();
    const sp = seated && here && (here.seat || here.lie) ? standPoint(here) : (!seated && k0() !== 'lie' && inSolid(hip.x, hip.z) ? (standPoint(here) || freeNear(hip.x, hip.z)) : null);
    if (sp) {
      const key = nana.atSpot; S.hold = { until: Infinity, act: null, posture: null };
      walkTo(sp, null, (ok) => { if (ok && key) { nana.atSpot = key; S.side = here && here.seat ? key : null; } play(name); hold(); });
      return { ok: true };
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
    // (her act's time over on a toy: she stays on SEAT.keepMs for the brain's next beat, then off)
    if (S.ride) { if (!S.hold && !S.walk && !(S.ride.keep && t < S.ride.keep)) dismount(true); else followRide(); }
    if (S.beat && t >= S.beat.until) endBeat();
    // (scolding the dog / waving at the squabble) she keeps facing them (the actor's way up from the ride turns her)
    if (S.hold && !S.walk && !nana.walk && (S.hold.act === 'life_scold_dog' || S.hold.act === 'life_stop_fight') && Z()) {
      const f = Z().fight; const q = S.hold.act === 'life_stop_fight' && f ? f : dogPos(); const want = faceTo(q);
      nana.heading += Math.atan2(Math.sin(want - nana.heading), Math.cos(want - nana.heading)) * 0.15;
    }
    guard(t);
    if (S.faceUntil && t >= S.faceUntil) { S.faceUntil = 0; nana.face(null); }
    if (S.talkUntil && t >= S.talkUntil) { S.talkUntil = 0; nana.talk(false); }
    if (S.walk) { if (t >= S.walk.until) endWalk(false, 'timeout'); }
    else if (S.hold) { if (t >= S.hold.until) { S.hold = null; if (S.ride && S.ride.kind !== 'dog') S.ride.keep = t + SEAT.keepMs; letGoAnimal(); akimbo(false); S.microGap = 0; micro(t); } }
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
      at: now(), hour: Math.round(clock.hour() * 100) / 100, night: !!clock.night(), weather: clock.weather(), ...(clock.ground ? (() => { const g = clock.ground(); return { cover: Math.round(g.cover * 100) / 100, wet: Math.round(g.wet * 100) / 100 }; })() : {}), place: 'home', room: 'nana-live', visitors: 0, present: true, body: S.loopOn,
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
    const near = (x, z) => { let best = null; let bd = Infinity; for (const n of Object.keys(out)) { const d = Math.hypot(out[n][0] - x, out[n][1] - z) - (known.has(n) ? 0.01 : 0); if (d < bd) { bd = d; best = n; } } return best; };
    for (const it of data.items) { // the home's things: the spot that names the item (the brain's name first), else the nearest
      const acts = KIND_ACTS[it.kind]; if (!acts) continue;
      const own = Object.keys(out).filter((n) => spots[n].item === it.id);
      const sp = own.find((n) => known.has(n)) || own[0] || near(it.at[0], it.at[1]);
      if (sp && !(acts.includes('sit_chair') && !spots[sp].seat)) things.push({ id: it.id, kind: THING_KIND[it.kind] || it.kind, spot: sp, acts }); // (a sitting act only where there is a seat)
    }
    // the yard's things (the Zoo yard's pieces: their spots are zoo-layout.js's, the stage has no item for them)
    for (const y of YARD_THINGS) if (out[y.spot] && R().thingKinds.includes(y.kind) && !things.some((t) => t.kind === y.kind && t.spot === y.spot)) things.push({ ...y, acts: KIND_ACTS[y.kind] });
    for (const y of ANIMAL_THINGS) if (out[y.spot] && !things.some((t) => t.id === y.id)) things.push({ ...y });
    return { spots: out, things };
  }

  /** A brain command already checked (resident-bridge checkCmd); done(ok, why) once. */
  function run(op, args, done) {
    S.lastCmdAt = now();
    switch (op) {
      case 'body': S.loopOn = !!args.on; return done(true);
      case 'say': { const r = say(args.text); return done(r.ok, r.why); }
      case 'act': { const r = act(args.name, args.sec, args.beat); return done(r.ok, r.why); }
      case 'face': { const r = face(args.name, args.sec); return done(r.ok, r.why); }
      case 'goto': letGoAnimal(); return goto(args.spot, done);
      case 'place': letGoAnimal(); S.hold = null; S.step = null; S.micro = null; S.asked = null; return walkTo({ x: args.x, z: args.z, facing: args.facing }, null, done, { speed: args.speed || 1 }); // (the song show: a point, not a spot)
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

  return { run, tick, show, followRide, snapshot, describe, spawn, access, state: S, get shown() { return S.shown; } };
}
