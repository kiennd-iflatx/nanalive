/**
 * Visitors (docs/VISITORS.md, wave 1, the page side): a viewer who chats comes into Nana's home as a blocky Zoo person, walks
 * in at the gate, takes a natural spot (stage/data/visitor-spots.json), helps Nana, chats with her or wanders, greets and
 * hugs, holds hands or rides piggyback, dances along, and walks out again. Each visitor is a second Nana body (the stage's
 * Nana class: the same skeleton, poses, seats, walk planner and hand IK) in its own look (stage/src/nana/visitor-look.js).
 * No DOM here (the name tags and bubbles: ./visitors-ui.js): testable in node (test/visitors.test.js).
 *
 * The brain's ops (the contract with the brain worker; any unknown field is ignored, a wrong one refused):
 *   {op:'visitor', action:'enter', id, name, platform:'yt'|'tw'|'kick'|'dev', look:<int seed>}
 *   {op:'visitor', action:'leave'|'goto'|'role'|'say'|'emote', id, spot|role|text|emote}
 *   {op:'duo', kind:'holdhands'|'piggyback', id, sec}
 *   {op:'say', text, to:<visitorId>, mood?}   (main-v2.js passes it to onSay: Nana turns to that visitor, a bubble "@name …")
 * The page reports {t:'event', kind:'visitor', action:'arrived'|'left'|'near', id}.
 *
 *   const vis = createVisitors({ stage, body, emit, now, rand, isNight, danceNow, feel, sound })
 *   vis.run(raw, done)  vis.onSay(raw)  vis.tick(dt)  vis.people()  vis.list  vis.fake(n)  vis.walkers()
 */
import { createNana, seatReach } from '../../stage/src/nana/nana.js';
import { pose as poseOf } from '../../stage/src/act-map.js';
import { DANCE_CLIPS } from '../../stage/src/nana/dances.js';
import { visitorLookData, VISITOR_SCALE, seeded } from '../../stage/src/nana/visitor-look.js';
import SPOTS from '../../stage/data/visitor-spots.json' with { type: 'json' };
import { createPlacer, queueSlot, CROWD } from './visitor-places.js';

export const VISITOR_OPS = ['visitor', 'duo'];
export const ACTIONS = ['enter', 'leave', 'goto', 'role', 'say', 'emote'];
export const ROLES = ['helper', 'chat', 'wander'];
export const EMOTES = ['wave', 'hug', 'highfive', 'cheer', 'bow', 'dance'];
export const DUOS = ['holdhands', 'piggyback'];
export const PLATFORMS = ['yt', 'tw', 'kick', 'dev'];
/** The numbers (seconds, metres). bubbleSec: a visitor's line shows this long; nearM: the 'near' event; bodyR: a visitor's body. */
export const VIS = {
  max: 100, bubbleSec: 5, bubbleMax: 60, nameMax: 20, nearM: 2.6, nearAgainM: 5, bodyR: 0.22, nanaR: 0.25, sepM: 0.46,
  idleSec: [6, 14], wanderSec: [45, 90], helperM: 0.95, chatM: 7, retrySec: 2.5, stuckSec: 6, walkSpeed: 1.05, enterSpeed: 1.2,
  duoMaxSec: 60, duoMinSec: 6, hugSec: 2.6, fiveSec: 1.4, danceSec: 9, emoteWalkM: 0.95, sayTurnSec: 1.2, nanaBubbleSec: 5,
};
const ID_RE = /^[A-Za-z0-9_:.-]{1,48}$/;
const clipText = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return [...t].length > n ? `${[...t].slice(0, n - 1).join('')}…` : t; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const faceTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

/** A brain op checked: { ok, args } | { ok: false, why }. */
export function checkVisitorCmd(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'no op' };
  // (the visitor's id travels as `vid`, `id` is the command's own (its `done`); an old sender's `id` still works)
  const id = typeof raw.vid === 'string' && ID_RE.test(raw.vid) ? raw.vid : raw.vid == null && typeof raw.id === 'string' && ID_RE.test(raw.id) ? raw.id : null;
  if (raw.op === 'duo') {
    if (!DUOS.includes(raw.kind)) return { ok: false, why: 'unknown duo' };
    if (!id) return { ok: false, why: 'no visitor id' };
    const sec = Number(raw.sec);
    return { ok: true, args: { kind: raw.kind, id, sec: Math.min(VIS.duoMaxSec, Math.max(VIS.duoMinSec, Number.isFinite(sec) ? sec : 20)) } };
  }
  if (raw.op !== 'visitor') return { ok: false, why: 'not a visitor op' };
  if (!ACTIONS.includes(raw.action)) return { ok: false, why: 'unknown action' };
  if (!id) return { ok: false, why: 'no visitor id' };
  const a = { action: raw.action, id, soft: raw.soft === true }; // (soft: her sleep at night: tiptoe, a quiet bubble)
  switch (raw.action) {
    case 'enter': {
      const name = clipText(raw.name, VIS.nameMax); if (!name) return { ok: false, why: 'no name' };
      a.name = name; a.platform = PLATFORMS.includes(raw.platform) ? raw.platform : 'dev';
      const look = Number(raw.look); a.look = Number.isFinite(look) ? Math.floor(Math.abs(look)) % 2147483647 : hashId(id);
      return { ok: true, args: a };
    }
    case 'goto': if (typeof raw.spot !== 'string' || !/^[A-Za-z0-9_]{1,40}$/.test(raw.spot)) return { ok: false, why: 'no spot' }; a.spot = raw.spot; return { ok: true, args: a };
    case 'role': if (!ROLES.includes(raw.role)) return { ok: false, why: 'unknown role' }; a.role = raw.role; return { ok: true, args: a };
    case 'say': { const text = clipText(raw.text, VIS.bubbleMax); if (!text) return { ok: false, why: 'no text' }; a.text = text; return { ok: true, args: a }; }
    case 'emote': if (!EMOTES.includes(raw.emote)) return { ok: false, why: 'unknown emote' }; a.emote = raw.emote; return { ok: true, args: a };
    default: return { ok: true, args: a };
  }
}
/** Nana's own seat at the campfire (the ring's seat `nana`): { x, z, facing } for the stage spot nana_campfire. */
export function campfireSeat(data = SPOTS) {
  const P = data.places.campfire; if (!P || !P.ring || P.ring.nana == null) return null;
  const [cx, cz] = P.fire || P.at; const a = (P.ring.nana / P.ring.n) * 2 * Math.PI + 0.2;
  return { x: +(cx + Math.sin(a) * P.ring.r).toFixed(2), z: +(cz + Math.cos(a) * P.ring.r).toFixed(2), facing: +wrap(a + Math.PI).toFixed(4), seatTop: P.ring.seatTop };
}
/** A stable seed from an id (FNV-1a). */
export function hashId(id) { let h = 0x811c9dc5; for (const c of String(id)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h % 2147483647; }

/**
 * The spots, resolved on the stage: { places: { name: { at, near, night, wander, spots: [spot] } }, all: Map(id -> spot), gate }.
 * spot: { id, place, x, z, facing, pose: 'stand'|'sit'|'floor', seat, floor, y (the visitor's own height there), owner }.
 */
export function resolveVisitorSpots(stage, data = SPOTS, scale = VISITOR_SCALE) {
  const ground = (x, z) => { const h = stage.home && stage.home.heightAt ? stage.home.heightAt(x, z) : 0; return Number.isFinite(h) ? h : 0; };
  const items = (stage.home && stage.home.items) || {};
  const places = {}; const all = new Map();
  for (const [name, P] of Object.entries(data.places)) {
    const list = [];
    for (const s0 of P.spots) {
      const ref = s0.ref ? stage.spots[s0.ref] : null;
      if (s0.ref && !ref) continue;
      const x = ref ? ref.x : s0.x; const z = ref ? ref.z : s0.z; const facing = s0.facing ?? (ref ? ref.facing || 0 : 0);
      const it = s0.item ? items[s0.item] : ref && ref.item ? items[ref.item] : null;
      const top = s0.seatTop ?? (it && it.def && it.def.sit ? it.def.sit[1] : null);
      list.push({ id: s0.id, place: name, x, z, facing, pose: s0.pose || 'stand', look: s0.look || null, top, ref: s0.ref || null });
    }
    if (P.ring) { // the campfire's circle: seats round the fire, facing it
      const [cx, cz] = P.fire || P.at;
      let k = 0;
      for (let i = 0; i < P.ring.n; i += 1) {
        if (i === P.ring.nana) continue; // (hers: the stage spot nana_campfire, campfireSeat())
        const a = (i / P.ring.n) * 2 * Math.PI + 0.2;
        const x = cx + Math.sin(a) * P.ring.r; const z = cz + Math.cos(a) * P.ring.r;
        list.push({ id: `${name}_${++k}`, place: name, x: +x.toFixed(2), z: +z.toFixed(2), facing: +wrap(a + Math.PI).toFixed(4), pose: 'sit', top: P.ring.seatTop, stool: true });
      }
    }
    for (const s of list) {
      s.seat = s.pose !== 'stand'; s.floor = s.pose === 'floor';
      const g = ground(s.x, s.z);
      // (her sit pose's seat is 0.24 m at her size: a visitor's at its own; a floor seat sits on the ground (an edge: its own height))
      s.y = +(s.pose === 'sit' && s.top != null ? g + Math.max(0, s.top - 0.24 * scale) : g).toFixed(3);
      s.owner = null; s.key = `v:${s.id}`;
      all.set(s.id, s);
    }
    places[name] = { name, at: { x: P.at[0], z: P.at[1] }, near: P.near || [], night: !!P.night, wander: !!P.wander, spots: list };
  }
  const G = data.gate;
  return { places, all, gate: { outside: { x: G.outside[0], z: G.outside[1] }, inside: { x: G.inside[0], z: G.inside[1], facing: G.facing } } };
}

export function createVisitors({ stage, body = null, emit = () => {}, now = () => Date.now(), rand = Math.random, isNight = () => false,
  danceNow = () => null, feel = null, sound = null, lineSide = () => null, max = VIS.max, scale = VISITOR_SCALE, warn = (m) => console.warn(m) } = {}) {
  const nana = stage.nana;
  const S = resolveVisitorSpots(stage, SPOTS, scale);
  const list = []; // the visitors in the home, in arrival order
  const byId = new Map();
  const nav = stage.nav;
  const placer = createPlacer({ S, data: SPOTS, nav, nanaSpots: stage.spots, rand, nanaNeeds: (s) => nanaNeeds(s) });
  const queue = []; // the visitors waiting outside the gate, the head first
  let nChat = 0; let nHelp = 0; let crowdN = 1; let budget = CROWD.decideBudget; let nextAdmitAt = 0; let lastBell = -1e9; let crowdT = 0;
  const ground = (x, z) => { const h = stage.home && stage.home.heightAt ? stage.home.heightAt(x, z) : 0; return Number.isFinite(h) ? h : 0; };
  const free = (x, z) => !nav || !nav.blocked(x, z);
  let duo = null; // { kind, v, until, pts, leg, carrier }
  let danceOn = null; // Nana's dance id the visitors dance along to
  const st = { overlaps: 0, pushes: 0, entered: 0, left: 0 };
  // the visitors are moving circles for Nana's walk and for each other (stage.movers adds them; their own circle is skipped)
  const circles = () => list.filter((v) => v.inScene && v.phase !== 'gone').map((v) => { const h = v.nana.hipPoint(); return { x: h.x, z: h.z, r: VIS.bodyR, vid: v.id }; });
  if (stage.addMovers) stage.addMovers(() => circles());
  const nanaCircle = () => { const h = nana.hipPoint ? nana.hipPoint() : nana.position; return { x: h.x, z: h.z, r: VIS.nanaR, nana: true }; };

  /* ── a body ── */
  function makeBody(v) {
    const n = createNana({ lookData: visitorLookData(v.look), spots: { ...stage.spots }, rand: seeded(v.look + 7) });
    n.object3d.name = `visitor:${v.id}`;
    n.object3d.scale.setScalar(scale);
    for (const s of S.all.values()) n.spots[s.key] = s;
    if (nav) { n.planner = (from, to) => nav.path(from.x, from.z, to.x, to.z); n.blocked = (x, z) => nav.blocked(x, z); }
    n.movers = () => [...(stage.movers ? stage.movers() : []).filter((m) => m.vid !== v.id), nanaCircle()];
    n.hooks = stage.nana.hooks || {};
    n.interests = () => {
      const out = [];
      const h = nana.model.bones.Head; if (h) { const p = h.getWorldPosition(n.position.clone()); out.push({ x: p.x, y: p.y, z: p.z, kind: 'nana' }); }
      if (stage.animals) for (const a of [stage.animals.cat, stage.animals.dog].filter(Boolean)) out.push({ x: a.object3d.position.x, y: 0.4, z: a.object3d.position.z, kind: 'pet' });
      return out;
    };
    n.object3d.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = !o.userData.noSelfShadow; } });
    n.useLibrary = nana.useLibrary;
    return n;
  }
  function dropBody(v) {
    if (!v.inScene) return;
    v.nana.object3d.parent?.remove(v.nana.object3d);
    v.nana.object3d.traverse((o) => { if (o.isMesh) { o.geometry?.dispose?.(); } });
    v.inScene = false;
  }

  /* ── spots ── */
  const takeSpot = (v, s) => { releaseSpot(v); if (s) { s.owner = v.id; v.spot = s; } };
  function releaseSpot(v) { if (v.spot && v.spot.owner === v.id) v.spot.owner = null; v.spot = null; placer.releasePoint(v); }
  /** Nana's own place now (a place of the spots file whose near-list has her spot, else the nearest place within 12 m). */
  function nanaPlace() {
    const at = nana.atSpot || body?.state?.asked || null;
    const p = nana.position; let best = null; let bd = 12;
    for (const P of Object.values(S.places)) {
      if (P.wander || (P.night && !isNight())) continue;
      if (at && P.near.includes(at)) return P;
      const d = Math.min(Math.hypot(P.at.x - p.x, P.at.z - p.z), ...P.spots.map((s) => Math.hypot(s.x - p.x, s.z - p.z)));
      if (d < bd) { bd = d; best = P; }
    }
    return best;
  }
  /** A spot Nana is going to or stands at is no visitor's: one there gets up for her. */
  function nanaNeeds(s) {
    const g = nana.walk ? nana.walk.goal : null; const p = g || nana.position;
    const w = nana.walk;
    return Math.hypot(s.x - p.x, s.z - p.z) < 0.75 || (s.ref && (nana.atSpot === s.ref || body?.state?.asked === s.ref || (w && w.spotName === s.ref)));
  }
  function freeSpots(P) { return P.spots.filter((s) => !s.owner && !nanaNeeds(s)); }
  /** The free spot nearest a point among the places given. */
  function nearestFree(places, p, maxD = Infinity, { facing = false } = {}) {
    let best = null; let bd = maxD;
    for (const P of places) for (const s of freeSpots(P)) {
      // (a chat: a seat that turns its back on her is no place to talk from; a standing one turns to her anyway)
      if (facing && s.seat && Math.abs(wrap(faceTo(s, p) - s.facing)) > 1.75) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  /** A free point by her (helper / near_nana): her side (right, else left, else in front), turned toward her. */
  function besideNana(dist = VIS.helperM, front = 0.25) {
    const h = nana.heading; const p = nana.hipPoint ? nana.hipPoint() : nana.position; const out = [];
    for (const [side, fwd] of [[1, front], [-1, front], [1, 0.9], [-1, 0.9], [0, 1.4]]) {
      const rx = Math.cos(h) * -side; const rz = -Math.sin(h) * -side; // (her right: -x of her facing frame)
      const x = p.x + rx * dist + Math.sin(h) * fwd * (side ? 1 : 1); const z = p.z + rz * dist + Math.cos(h) * fwd;
      out.push({ x, z });
    }
    for (const q of out) {
      if (!free(q.x, q.z)) continue;
      if (list.some((o) => o.target && o.target.x != null && Math.hypot(o.target.x - q.x, o.target.z - q.z) < VIS.sepM + 0.1)) continue;
      return { x: q.x, z: q.z, facing: faceTo(q, p) };
    }
    return null;
  }

  /** A free waiting point just inside the gate (goto 'gate'): five side by side across the path, then a row behind, facing the
   *  house; never the point (or the place) of another visitor. */
  const GATE_GAP = 0.75;
  function gatePoint(v) {
    const G = S.gate.inside;
    for (let k = 0; k < 20; k += 1) {
      const col = k % 5; const side = (col % 2 ? 1 : -1) * Math.ceil(col / 2); // (the middle first, then out to both sides)
      const x = +(G.x + side * GATE_GAP).toFixed(2); const z = +(G.z - Math.floor(k / 5) * GATE_GAP).toFixed(2);
      if (!free(x, z)) continue;
      const near = (p) => p && p.x != null && Math.hypot(p.x - x, p.z - z) < GATE_GAP - 0.05;
      if (list.some((o) => o !== v && o.phase !== 'gone' && (o.target ? near(o.target) : near(o.nana.position)))) continue;
      return { x, z, facing: G.facing };
    }
    return null;
  }

  /* ── moving a visitor ── */
  function standUp(v) {
    const k = poseOf(v.nana.motion);
    v.nana.anim.lastLoop = 'idle';
    if (k === 'sit') return v.nana.play('stand_up', { fade: 0.3 }).catch(() => {});
    if (k === 'floor') return v.nana.play('stand_up_floor', { fade: 0.3 }).catch(() => {});
    return Promise.resolve();
  }
  /** Walk to a spot (taken) or a point; then sit / stand there. -> Promise(ok). */
  function goTo(v, target, { speed = VIS.walkSpeed, sit = true } = {}) {
    if (v.soft) speed = Math.min(speed, 0.5); // (her sleep: they tiptoe, the slow gait)
    const tok = ++v.tok;
    v.target = target; v.walkT = 0; v.stuckT = 0; v.lastP = { x: v.nana.position.x, z: v.nana.position.z };
    v.nana.layer(null); v.nana.hold(null, 'Right'); v.nana.hold(null, 'Left'); v.acting = null;
    const spot = target && target.key ? target : null;
    return standUp(v).then(() => {
      if (tok !== v.tok) return false;
      // a seat at a table (its front inside the table): beside the chair first, then in
      const side = spot && spot.seat && !spot.floor && !spot.stool ? sideOf(spot) : null;
      const leg = side ? v.nana.walkTo(side, { speed }).then((ok) => (ok && tok === v.tok ? v.nana.walkTo(spot.key, { speed: 0.6 }) : ok)) : v.nana.walkTo(spot ? spot.key : target, { speed });
      return leg.then((ok) => {
        if (tok !== v.tok) return false;
        if (!ok) return false;
        v.at = spot || target;
        if (spot && spot.seat && sit) v.nana.play(spot.floor ? 'sit_floor_down' : 'sit_down', { fade: 0.3 }).catch(() => {});
        v.idleAt = now() + between(VIS.idleSec) * 1000;
        return true;
      });
    });
  }
  function sideOf(s) {
    if (!nav) return null;
    const d = seatReach('sit_down') * scale; const fx = s.x + Math.sin(s.facing) * d; const fz = s.z + Math.cos(s.facing) * d;
    if (free(fx, fz)) return null;
    for (let r = 0.5; r <= 1.1; r += 0.1) for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * 2 * Math.PI; const x = s.x + Math.cos(a) * r; const z = s.z + Math.sin(a) * r;
      if (free(x, z)) return { x, z, facing: faceTo({ x, z }, s) };
    }
    return null;
  }
  const between = ([a, b]) => a + (b - a) * rand();

  /* ── what a visitor does next (its role) ── */
  function plan(v) {
    if (v.phase !== 'stay' || v.busy) return;
    const t = now();
    if (danceOn) return;
    if (v.role === 'helper') {
      if (!v.helpSlot) { if (nHelp >= CROWD.helperMax) { wanderPlan(v); return; } v.helpSlot = true; nHelp += 1; }
      const p = nana.position; const moved = !v.base || Math.hypot(p.x - v.base.x, p.z - v.base.z) > 1.6;
      if (nana.walk) { // she walks: the helper follows a little behind, at her side
        if (!v.nana.walk && Math.hypot(v.nana.position.x - p.x, v.nana.position.z - p.z) > 3) { const q = besideNana(1.2, -1.0); if (q) { v.base = { x: p.x, z: p.z }; releaseSpot(v); goTo(v, q); } }
        return;
      }
      if (moved && !v.nana.walk) { const q = besideNana(); if (q) { v.base = { x: p.x, z: p.z }; releaseSpot(v); v.helpAct = null; goTo(v, q).then((ok) => { if (ok) helpNow(v); }); } return; }
      if (!v.nana.walk && v.at && (body?.shown?.act || null) !== v.helpAct) helpNow(v);
      return;
    }
    if (v.role === 'chat') {
      if (!v.chatSlot) { if (nChat >= CROWD.chatMax) { wanderPlan(v); return; } v.chatSlot = true; nChat += 1; } // (only as many as fit near her: the rest listen from their own place)
      const P = nanaPlace();
      const p = nana.position;
      if (nana.walk) return; // (wait until she settles)
      if (v.spot && Math.hypot(v.spot.x - p.x, v.spot.z - p.z) <= VIS.chatM && !nanaNeeds(v.spot)) return;
      if (!v.spot && v.target && v.at && Math.hypot(v.target.x - p.x, v.target.z - p.z) <= VIS.chatM) return;
      if (t < (v.retryAt || 0) || v.nana.walk) return;
      const s = P ? nearestFree([P], p, VIS.chatM, { facing: true }) : null;
      if (s) { takeSpot(v, s); goTo(v, s).then((ok) => { if (!ok) { releaseSpot(v); v.retryAt = now() + VIS.retrySec * 1000; } }); return; }
      const q = besideNana(1.8, 1.2); if (q) { releaseSpot(v); goTo(v, q); } else v.retryAt = t + VIS.retrySec * 1000;
      return;
    }
    wanderPlan(v);
  }
  /* ── areas, strolling, the gate (docs/VISITORS.md "Areas"; the choice itself: ./visitor-places.js) ── */
  const stayTime = (k = 1) => between(VIS.wanderSec) * 1000 * (1 + crowdN / 40) * k;
  /** A place for v from the areas (a few visitors: near her; many: every area, evenly), taken for v; null when none is free. */
  function chooseSpot(v) {
    const pick = placer.pickSpot(v, { nanaPos: nana.position, night: isNight(), n: Math.max(1, list.length), from: v.nana.position, area: v.spot ? S.places[v.spot.place] : null, exclude: [v.spot, v.avoid && now() < v.avoid.until ? S.all.get(v.avoid.id) : null], skipArea: v.avoid && now() < v.avoid.until ? v.avoid.area : null });
    if (!pick) return null;
    takeSpot(v, pick.spot); return pick.spot;
  }
  /** No free place: a free point of the yard to stand on (never her goal, never inside another); taken for v. */
  function chooseStroll(v) {
    const w = nana.walk; const p = placer.pickStroll(v, { from: v.nana.position, minFrom: 6, nanaGoal: w ? w.goal : null, avoid: v.avoid && now() < v.avoid.until ? v.avoid.pt : null });
    if (!p) return null;
    releaseSpot(v); p.owner = v.id; v.stroll = p;
    return { x: p.x, z: p.z, facing: p.facing };
  }
  /** Where v goes: a place, else a stroll point -> { target, spot } | null. */
  function chooseTarget(v) {
    const spot = chooseSpot(v); if (spot) return { target: spot, spot };
    const q = chooseStroll(v); return q ? { target: q, spot: null } : null;
  }
  function wanderPlan(v) {
    if (v.spot && nanaNeeds(v.spot)) v.wanderAt = 0;
    const t = now();
    if (v.nana.walk || t < (v.wanderAt || 0) || budget <= 0) return;
    budget -= 1;
    const cur = v.spot;
    const pick = chooseSpot(v);
    if (pick) { v.wanderAt = t + stayTime(isNight() ? 3 : 1); goTo(v, pick).then((ok) => { if (!ok) { releaseSpot(v); v.wanderAt = now() + VIS.retrySec * 1000; } }); return; }
    if (cur && !nanaNeeds(cur)) { v.wanderAt = t + stayTime(); return; } // (no other place is free: stays where it is)
    const c = chooseTarget(v);
    if (!c) { v.wanderAt = t + 5000; return; }
    v.wanderAt = t + stayTime(c.spot ? 1 : 0.5);
    goTo(v, c.target).then((ok) => { if (!ok) { releaseSpot(v); v.wanderAt = now() + VIS.retrySec * 1000; } });
  }
  /** She is walking to / sitting at a place (or stands on a point): whoever is there gets up and goes elsewhere, now, before she arrives. */
  function evacuate(v) {
    v.pinUntil = 0; v.evacAt = now();
    const c = chooseTarget(v) || null;
    if (!c) { releaseSpot(v); v.wanderAt = now() + 2000; v.nana.stopWalk(); return; }
    v.wanderAt = now() + stayTime(c.spot ? 1 : 0.5); v.retryAt = 0;
    goTo(v, c.target).then((ok) => { if (!ok) { releaseSpot(v); v.wanderAt = now() + VIS.retrySec * 1000; } });
  }
  /** A walker that has not got on for ~10 s (a crowd round its place): that place is out for it for a while, it goes elsewhere. */
  function progressStep() {
    const t = now();
    for (const v of list) {
      if (v.phase !== 'enter' && v.phase !== 'stay') continue;
      const n = v.nana; const p = n.position; const pp = v.pp;
      if (!pp || !n.walk || Math.hypot(p.x - pp.x, p.z - pp.z) > 0.35) { v.pp = { x: p.x, z: p.z, t }; continue; }
      if (t - pp.t < 10000 || v.busy || (duo && duo.v === v)) continue;
      v.avoid = { id: v.spot ? v.spot.id : null, area: v.spot ? v.spot.place : null, pt: v.stroll || null, until: t + 90000 }; v.pp = null; v.evacAt = 0;
      evacuate(v);
    }
  }
  function claimStep() {
    const w = nana.walk; const gp = w ? w.goal : null; const t = now();
    for (const v of list) {
      if (v.phase !== 'stay' && v.phase !== 'enter') continue;
      if (v.busy || v.carried || (duo && duo.v === v) || t - (v.evacAt || 0) < 3000) continue;
      const onSpot = v.spot && nanaNeeds(v.spot);
      const onGoal = gp && !v.spot && v.role === 'wander' && Math.hypot(v.nana.position.x - gp.x, v.nana.position.z - gp.z) < 0.9 && !v.nana.walk;
      if (onSpot || onGoal) evacuate(v);
    }
  }
  /* the gate: those outside wait in a loose queue; one is let in every CROWD.gateSec (two lanes through the gate, nobody while
     someone leaves), straight on to a place of their own area */
  const inGateMouth = (o) => Math.abs(o.nana.position.x - S.gate.inside.x) < 3 && o.nana.position.z > 40.2; // (on the way through: outside or in the gate)
  function admit(v) {
    queue.shift(); v.phase = 'enter'; v.queued = false; v.enteredGateAt = now();
    const G = S.gate; const c = chooseTarget(v);
    const tgt = c ? c.target : { x: G.inside.x + (rand() - 0.5) * 2, z: G.inside.z - 2.5, facing: G.inside.facing };
    if (sound && now() - lastBell > 1500) { lastBell = now(); sound.bell?.(G.inside, v.soft ? 0.35 : 1); }
    v.wanderAt = now() + 8000;
    const walk = goTo(v, tgt, { speed: VIS.enterSpeed }); const tk = v.tok;
    walk.then((ok) => {
      if (v.phase !== 'enter') return;
      v.phase = 'stay';
      if (v.tok !== tk) { emit({ t: 'event', kind: 'visitor', action: 'arrived', id: v.id }); return; } // (a command took them on: they are in)
      emit({ t: 'event', kind: 'visitor', action: 'arrived', id: v.id });
      if (!ok) { releaseSpot(v); v.retryAt = 0; v.wanderAt = 0; } else v.wanderAt = now() + stayTime(c && c.spot ? 1 : 0.5);
      if (danceOn) { danceOne(v, 600); return; } // (she dances: whoever comes in dances along)
      if (!(c && c.spot && c.spot.seat)) v.nana.play('wave', { fade: 0.3 }).catch(() => {});
    });
  }
  function gateStep() {
    const t = now(); if (t < nextAdmitAt || !queue.length) return;
    nextAdmitAt = t + 250;
    let busy = 0;
    for (const o of list) { if (o.phase === 'leave' && Math.hypot(o.nana.position.x - S.gate.inside.x, o.nana.position.z - S.gate.inside.z) < 7) return; if (o.phase === 'enter' && inGateMouth(o)) busy += 1; }
    if (busy >= CROWD.gateBusy) return;
    nextAdmitAt = t + CROWD.gateSec * 1000;
    admit(queue[0]);
  }
  /** Each queued one to its slot (the first rows walk, the far ones are placed: they stand outside the walk grid). */
  function queueStep() {
    for (let i = 0; i < queue.length; i += 1) {
      const v = queue[i]; const n = v.nana; const q = queueSlot(i);
      if (Math.hypot(n.position.x - q.x, n.position.z - q.z) < 0.3) continue;
      if (q.far || n.position.z > 45.2) { if (n.walk) n.stopWalk(); n.position.set(q.x, 0, q.z); n.heading = S.gate.inside.facing; continue; } // (beyond the grid: placed; far -> near: the step in)
      if (!n.walk) { v.lastP = { x: n.position.x, z: n.position.z }; v.walkT = 0; v.stuckT = 0; n.walkTo({ x: q.x, z: q.z, facing: S.gate.inside.facing }, { speed: 1.0 }).catch(() => {}); }
    }
  }
  /** Once per frame: the gate; four times a second: her claims, the queue, the counts. */
  function crowdStep(dt) {
    gateStep();
    for (let i = list.length - 1; i >= 0; i -= 1) { const o = list[i]; if (o.phase === 'leave' && o.nana.position.z > 42.9) remove(o); }
    crowdT += dt; if (crowdT < CROWD.decideEverySec) return;
    crowdT = 0; budget = CROWD.decideBudget;
    nChat = 0; nHelp = 0; crowdN = 0;
    for (const v of list) {
      if (v.phase === 'queue') continue;
      crowdN += 1;
      if (v.chatSlot && (v.role !== 'chat' || v.phase !== 'stay')) v.chatSlot = false; else if (v.chatSlot) nChat += 1;
      if (v.helpSlot && (v.role !== 'helper' || v.phase !== 'stay')) v.helpSlot = false; else if (v.helpSlot) nHelp += 1;
    }
    claimStep(); progressStep(); queueStep();
  }
  /** The helper's side of her job (her act now): hold the basket, scatter grain, water the next bed, hold the bucket, fish… */
  const HELP = [
    [/pick|harvest|reap|bundle/, { clip: 'carry_front', prop: 'basket' }],
    [/feed_hens|feed_sheep|grain/, { act: 'life_feed_hens' }],
    [/water/, { act: 'home_water' }],
    [/milk/, { clip: 'carry_bucket', prop: 'bucket' }],
    [/fish/, { clip: 'fish', prop: 'rod' }],
    [/sweep/, { clip: 'sweep', prop: 'broom' }],
    [/chop|peel|cook|stir|knead|serve|taste|bake/, { clip: 'hold_front', prop: 'bowl' }],
    [/laundry|fold/, { clip: 'fold' }],
    [/wash|rinse/, { clip: 'wipe' }],
  ];
  function helpNow(v) {
    const act = body?.shown?.act || null; v.helpAct = act;
    const h = act ? HELP.find(([re]) => re.test(act)) : null;
    const n = v.nana;
    n.hold(null, 'Right'); n.hold(null, 'Left'); n.layer(null);
    if (!h) { n.play('idle', { fade: 0.4 }).catch(() => {}); v.acting = null; return; }
    const d = h[1];
    if (d.act) { n.actor.act(d.act).catch(() => {}); v.acting = d.act; return; }
    if (d.prop) n.hold(d.prop, 'Right');
    n.play(d.clip, { fade: 0.4 }).catch(() => {});
    v.acting = d.clip;
  }
  /** Small motions so nobody stands frozen: a look round, a nod, a point, a sip of tea, a yawn at night. */
  function idleBeat(v) {
    const t = now();
    if (t < (v.idleAt || 0) || v.nana.walk || v.busy || v.acting || danceOn) return;
    v.idleAt = t + between(VIS.idleSec) * 1000;
    const k = poseOf(v.nana.motion); const night = isNight(); const n = v.nana;
    if (k === 'sit') {
      const r = rand();
      if (r < 0.3) { n.play(n.motion === 'sit_tea' ? 'sit_chair' : 'sit_tea', { fade: 0.5 }).catch(() => {}); return; } // (a cup of tea, put down again)
      n.layer(r < 0.6 ? 'nod' : night && r < 0.8 ? 'nod' : 'point', { once: true }).catch(() => {});
      return;
    }
    if (k === 'floor' || k === 'lie') { n.layer(rand() < 0.5 ? 'nod' : 'wave', { once: true }).catch(() => {}); return; }
    const pool = night ? ['yawn', 'look_around', 'nod', 'stretch'] : ['look_around', 'nod', 'point', 'clap', 'look_around', 'stretch'];
    n.play(pool[Math.floor(rand() * pool.length) % pool.length], { fade: 0.35 }).catch(() => {});
  }

  /* ── emotes, touch, the duo ── */
  function nanaFree() { return !nana.walk && !nana.bed && poseOf(nana.motion) === 'stand' && !(duo && duo.v); }
  function holdNana(sec) { if (body && body.state) { body.state.hold = { until: now() + sec * 1000, act: null, posture: null }; body.state.lastCmdAt = now(); } }
  function emote(v, e) {
    const n = v.nana;
    if (e === 'wave' || e === 'cheer' || e === 'bow') {
      const k = poseOf(n.motion);
      if (k === 'stand' && !n.walk) n.play(e, { fade: 0.3 }).catch(() => {});
      else n.layer('wave', { once: true }).catch(() => {});
      if (e === 'cheer' && feel) feel(v, 'happy', 1800);
      return true;
    }
    if (e === 'dance') { danceOne(v, VIS.danceSec); return true; }
    if (e === 'hug' || e === 'highfive') {
      if (!nanaFree()) { n.layer('wave', { once: true }).catch(() => {}); return true; } // (she sits or walks: a wave instead)
      const p = nana.position; const d = e === 'hug' ? 0.62 : VIS.emoteWalkM;
      const a = faceTo(p, n.position); const q = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d };
      const spot = free(q.x, q.z) ? q : besideNana(d, 0.6) || q;
      releaseSpot(v); v.busy = true;
      holdNana(12); talkTo = { v, until: now() + 8000 }; // (she turns to them while they come)
      const far = Math.hypot(n.position.x - spot.x, n.position.z - spot.z) > 8;
      goTo(v, { x: spot.x, z: spot.z, facing: faceTo(spot, p) }, { speed: far ? 1.8 : VIS.walkSpeed }).then((ok) => {
        if (!ok) { v.busy = false; return; }
        const fw = faceTo(p, n.position); if (Math.abs(wrap(fw - nana.heading)) > 0.25) nana.heading = fw;
        const mid = { x: (p.x + n.position.x) / 2, z: (p.z + n.position.z) / 2 };
        if (e === 'hug') {
          const back = (who, other) => ['Left', 'Right'].map((hand, i) => { const s = i ? 1 : -1; const f = faceTo(who.position, other.position); return who.reach(hand, { x: other.position.x - Math.sin(f) * 0.05 + Math.cos(f) * s * 0.18, y: (other.position.y || 0) + 0.85 * (other === nana ? 1 : scale), z: other.position.z - Math.cos(f) * 0.05 - Math.sin(f) * s * 0.18 }, { blend: 0.45 }).catch(() => {}); });
          back(nana, n); back(n, nana);
          nana.face('love'); n.face('happy');
          if (feel) { feel(null, 'loving', 2200); feel(v, 'loving', 2200); }
          holdNana(VIS.hugSec + 1);
          setTimeoutish(VIS.hugSec, () => { for (const w of [nana, n]) { w.reach('Left', null, { blend: 0.4 }); w.reach('Right', null, { blend: 0.4 }); } nana.face(null); n.face(null); v.busy = false; v.idleAt = 0; });
        } else {
          const top = { x: mid.x, y: (nana.position.y || 0) + 1.55, z: mid.z };
          nana.reach('Right', top, { blend: 0.35 }).catch(() => {}); n.reach('Right', top, { blend: 0.35 }).catch(() => {});
          if (feel) { feel(null, 'happy', 1800); feel(v, 'happy', 1800); }
          setTimeoutish(VIS.fiveSec, () => { nana.reach('Right', null, { blend: 0.3 }); n.reach('Right', null, { blend: 0.3 }); nana.play('clap').catch(() => {}); v.busy = false; v.idleAt = 0; });
        }
      });
      return true;
    }
    return false;
  }
  // (timers on the page's clock: tick() runs them, so a node test drives them with its own clock)
  const timers = [];
  function setTimeoutish(sec, fn) { timers.push({ at: now() + sec * 1000, fn }); }
  function danceOne(v, sec) {
    const n = v.nana;
    if (poseOf(n.motion) !== 'stand' || n.walk) { if (!n.walk) standUp(v).then(() => danceOne(v, sec)); return; }
    const c = DANCE_CLIPS[(v.look + Math.floor(now() / 7000)) % DANCE_CLIPS.length];
    n.play(c.name || c, { fade: 0.4 }).catch(() => {});
    v.danceUntil = now() + sec * 1000; v.acting = 'dance';
  }
  function startDuo(v, kind, sec) {
    if (duo) return { ok: false, why: 'busy' };
    if (nana.bed || nana.riding) return { ok: false, why: 'nana busy' };
    releaseSpot(v); v.busy = true;
    duo = { kind, v, sec, until: now() + sec * 1000, meetBy: now() + 45000, phase: 'meet', leg: 0, pts: loopAround(), hand: null };
    holdNana(sec + 15);
    const p = nana.position; const h = nana.heading;
    // to her right side (hands) or right behind her (piggyback)
    const q = kind === 'piggyback' ? { x: p.x - Math.sin(h) * 0.7, z: p.z - Math.cos(h) * 0.7 } : { x: p.x - Math.cos(h) * HAND_GAP, z: p.z + Math.sin(h) * HAND_GAP };
    const tgt = free(q.x, q.z) ? q : besideNana(0.6, 0) || q;
    const far = Math.hypot(v.nana.position.x - tgt.x, v.nana.position.z - tgt.z) > 8; // (from across the yard: a jog to her)
    goTo(v, { x: tgt.x, z: tgt.z, facing: h }, { speed: far ? 1.8 : VIS.walkSpeed }).then((ok) => {
      if (!duo || duo.v !== v) return;
      if (!ok) { endDuo(); return; }
      duo.phase = 'go'; duo.until = now() + duo.sec * 1000; // (its seconds from when they meet)
      if (kind === 'piggyback') { v.nana.play('ride_horse', { fade: 0.4 }).catch(() => {}); duo.ride = 0; }
      if (feel) feel(null, kind === 'piggyback' ? 'laugh' : 'loving', 2000);
      nextLeg();
    });
    return { ok: true };
  }
  /** A slow round of the yard where she stands: 3–4 free points within ~5 m, back to the start. */
  function loopAround() {
    const p = nana.position; const pts = [];
    for (let i = 0; i < 4; i += 1) {
      const a = nana.heading + (i + 1) * (Math.PI / 2.2); const r = 3 + rand() * 2;
      const q = { x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r };
      if (free(q.x, q.z)) pts.push(q);
    }
    pts.push({ x: p.x, z: p.z });
    return pts;
  }
  function nextLeg() {
    if (!duo || duo.phase !== 'go') return;
    if (now() >= duo.until || duo.leg >= duo.pts.length) { endDuo(); return; }
    const q = duo.pts[duo.leg++];
    nana.walkTo(q, { speed: duo.kind === 'piggyback' ? 0.55 : 0.7 }).then(() => { if (duo && duo.phase === 'go') nextLeg(); });
  }
  function endDuo() {
    const d = duo; if (!d) return; duo = null;
    const v = d.v; const n = v.nana;
    for (const w of [nana, n]) { w.reach('Left', null, { blend: 0.3 }); w.reach('Right', null, { blend: 0.3 }); }
    if (nana.object3d.rotation.x) nana.object3d.rotation.x = 0;
    nana.stopWalk(); nana.play('idle', { fade: 0.4 }).catch(() => {});
    if (body && body.state) body.state.hold = null;
    if (d.kind === 'piggyback' && v.inScene) { // down beside her
      const h = nana.heading; const q = besideNana(0.8, 0) || { x: nana.position.x - Math.cos(h) * 0.8, z: nana.position.z + Math.sin(h) * 0.8 };
      n.position.set(q.x, ground(q.x, q.z), q.z); n.heading = h; n.play('idle', { fade: 0.3 }).catch(() => {});
    }
    v.busy = false; v.idleAt = 0; v.base = null; v.carried = false;
  }
  const HAND_GAP = 0.78; // (hand in hand: her middle to theirs, their big heads clear of each other)
  function duoStep(dt) {
    const d = duo; if (d && d.phase === 'meet' && now() > d.meetBy) { endDuo(); return; } // (never got to her: given up)
    if (!d || d.phase !== 'go') return;
    const v = d.v; const n = v.nana; const h = nana.heading; const p = nana.position;
    if (d.kind === 'holdhands') {
      // beside her right hand, her pace and heading: hand in hand (both hands to the point between them)
      const tx = p.x - Math.cos(h) * HAND_GAP; const tz = p.z + Math.sin(h) * HAND_GAP;
      const k = 1 - Math.exp(-dt * 10);
      n.position.x += (tx - n.position.x) * k; n.position.z += (tz - n.position.z) * k; n.position.y = ground(n.position.x, n.position.z);
      n.heading = h;
      const walking = !!nana.walk;
      if (walking && !/walk/.test(n.motion || '')) n.play('walk_slow', { fade: 0.3 }).catch(() => {});
      if (!walking && /walk/.test(n.motion || '')) n.play('idle', { fade: 0.3 }).catch(() => {});
      if (walking) n.anim.setSpeed(Math.max(0.6, (nana.walk.v || 0.6) / 0.6));
      if (!d.hand) {
        d.hand = { x: 0, y: 0, z: 0 };
        nana.reach('Right', d.hand, { blend: 0.4 }).catch(() => {}); n.reach('Left', d.hand, { blend: 0.4 }).catch(() => {});
      }
      d.hand.x = (p.x + n.position.x) / 2 + Math.sin(h) * 0.12; d.hand.z = (p.z + n.position.z) / 2 + Math.cos(h) * 0.12; d.hand.y = (p.y || 0) + 0.62;
      return;
    }
    // piggyback: on her back, astride (the ride pose), hands on her shoulders; she leans forward a little
    v.carried = true;
    d.ride = Math.min(1, (d.ride || 0) + dt / 0.6);
    const k = d.ride * d.ride * (3 - 2 * d.ride);
    nana.object3d.rotation.order = 'YXZ'; nana.object3d.rotation.x = 0.16 * k;
    const back = 0.3; const up = 0.5;
    n.position.set(p.x - Math.sin(h) * back, (p.y || 0) + up * k + ground(n.position.x, n.position.z) * (1 - k) * 0, p.z - Math.cos(h) * back);
    n.heading = h; n.hipShift.set(0, 0, 0);
    if (!d.hand) {
      d.hand = true;
      const sh = (side) => nana.model.bones[`${side}Arm`];
      n.reach('Left', sh('Left'), { blend: 0.5 }).catch(() => {}); n.reach('Right', sh('Right'), { blend: 0.5 }).catch(() => {});
    }
  }

  /* ── the brain's ops ── */
  function enter(a) {
    let v = byId.get(a.id);
    if (v && v.phase !== 'leave') { v.name = a.name; v.platform = a.platform; v.soft = !!a.soft; return { ok: true }; }
    if (v) remove(v);
    if (list.length >= max) return { ok: false, why: 'full house' };
    v = { id: a.id, name: a.name, platform: a.platform, look: a.look, soft: !!a.soft, role: 'wander', phase: 'queue', tok: 0, spot: null, target: null, at: null,
      bubble: null, idleAt: 0, busy: false, acting: null, nearOn: false, inScene: false, enteredAt: now(), queued: true };
    v.nana = makeBody(v);
    const G = S.gate;
    // (a loose queue outside the gate; let in one by one: admit())
    const q = queueSlot(queue.length);
    v.nana.position.set(q.x, q.far ? 0 : ground(q.x, q.z), q.z);
    v.nana.heading = G.inside.facing;
    stage.scene.add(v.nana.object3d); v.inScene = true;
    list.push(v); byId.set(v.id, v); queue.push(v); st.entered += 1;
    return { ok: true };
  }
  function leave(v) {
    if (v.phase === 'leave') return;
    if (v.phase === 'queue') { const i = queue.indexOf(v); if (i >= 0) queue.splice(i, 1); remove(v); return; } // (gave up outside the gate)
    if (duo && duo.v === v) endDuo();
    v.phase = 'leave'; v.busy = false; releaseSpot(v); v.role = null;
    const G = S.gate;
    // (straight out through the gate on one of its lanes, gone as it steps outside (crowdStep): no common point to jam on, no turning back into those coming in)
    const go = () => { releaseSpot(v); return goTo(v, { x: G.inside.x + (rand() - 0.5) * 1.4, z: G.outside.z - 0.5 }).then(() => { if (v.phase === 'leave') remove(v); }); };
    const k = poseOf(v.nana.motion);
    if (k === 'stand' && !v.nana.walk) v.nana.play('wave', { fade: 0.3 }).then(go, go); else { v.nana.layer('wave', { once: true }).catch(() => {}); go(); }
    // (stuck on the way out: gone after a while anyway)
    v.leaveBy = now() + 120000;
  }
  function remove(v) {
    if (v.phase === 'gone') return;
    { const i = queue.indexOf(v); if (i >= 0) queue.splice(i, 1); }
    if (duo && duo.v === v) endDuo();
    releaseSpot(v); v.phase = 'gone'; v.tok += 1; dropBody(v);
    const i = list.indexOf(v); if (i >= 0) list.splice(i, 1);
    if (byId.get(v.id) === v) byId.delete(v.id);
    st.left += 1;
    emit({ t: 'event', kind: 'visitor', action: 'left', id: v.id });
  }
  function say(v, text) {
    v.bubble = { text, until: now() + VIS.bubbleSec * 1000, at: now(), soft: !!v.soft };
    v.nana.talk(true); setTimeoutish(Math.min(3, 1 + text.length * 0.05), () => v.nana.talk(false));
  }
  function gotoSpot(v, name) {
    if (v.phase === 'queue') return { ok: false, why: 'at the gate' };
    if (name === 'near_nana') { releaseSpot(v); const q = besideNana(1.6, 1.0); if (!q) return { ok: false, why: 'no room' }; v.role = v.role || 'chat'; goTo(v, q); v.pinUntil = now() + 60000; return { ok: true }; }
    if (name === 'gate') { releaseSpot(v); const q = gatePoint(v); if (!q) return { ok: false, why: 'no room' }; goTo(v, q); v.pinUntil = now() + 60000; return { ok: true }; }
    const s = S.all.get(name) || S.all.get(String(name).replace(/^v:/, ''));
    if (!s) return { ok: false, why: 'unknown spot' };
    if (s.owner && s.owner !== v.id) return { ok: false, why: 'spot taken' };
    takeSpot(v, s); goTo(v, s); v.pinUntil = now() + 60000;
    return { ok: true };
  }
  function run(raw, done) {
    const c = checkVisitorCmd(raw);
    if (!c.ok) return done(false, c.why);
    const a = c.args;
    if (raw.op === 'duo') {
      const v = byId.get(a.id); if (!v || v.phase !== 'stay') return done(false, 'no such visitor');
      const r = startDuo(v, a.kind, a.sec); return done(r.ok, r.why);
    }
    if (a.action === 'enter') { const r = enter(a); return done(r.ok, r.why); }
    const v = byId.get(a.id);
    if (!v || v.phase === 'gone') return done(false, 'no such visitor');
    switch (a.action) {
      case 'leave': leave(v); return done(true);
      case 'role': if (v.phase === 'leave') return done(false, 'leaving'); v.role = a.role; v.base = null; v.wanderAt = 0; v.retryAt = 0; v.pinUntil = 0; v.helpAct = undefined; if (a.role !== 'helper' && v.acting) { v.acting = null; v.nana.hold(null, 'Right'); } return done(true);
      case 'goto': { const r = gotoSpot(v, a.spot); return done(r.ok, r.why); }
      case 'say': v.soft = a.soft; say(v, a.text); return done(true);
      case 'emote': v.soft = a.soft; if (a.soft && a.emote !== 'hug' && a.emote !== 'dance') { v.nana.layer('wave', { once: true }).catch(() => {}); return done(true); } return done(emote(v, a.emote), undefined); // (soft: a small quiet wave)
      default: return done(false, 'unknown action');
    }
  }
  /** Nana's line to a visitor ({op:'say', to, text, mood?}): she turns to them; the page's bubble reads "@name …" (ui). */
  let nanaBubble = null;
  const MOOD_FEEL = { happy: 'happy', calm: null, emotional: 'loving', loving: 'loving', laugh: 'laugh', sad: 'sad', puzzled: 'puzzled', sleepy: 'sleepy', smug: 'smug' };
  function onSay(raw) {
    const v = raw && typeof raw.to === 'string' ? byId.get(raw.to) : null;
    if (!v || v.phase === 'gone') return null;
    const text = clipText(typeof raw.en === 'string' && raw.en ? raw.en : raw.text, VIS.bubbleMax);
    nanaBubble = { to: v.id, name: v.name, text, until: now() + VIS.nanaBubbleSec * 1000 };
    talkTo = { v, until: now() + VIS.sayTurnSec * 1000 * 4 };
    if (raw.mood && MOOD_FEEL[raw.mood] && feel) feel(null, MOOD_FEEL[raw.mood], 2200);
    return nanaBubble;
  }
  let talkTo = null;
  /**
   * The two "cheat open" toward the camera's side as film actors do (docs/VISITORS.md "Camera check": a two-shot sees both
   * faces three-quarter): each turns to the other, then CHEAT rad more toward the open side of the line between them (the
   * side with more free ground; the director's two-shot takes that side first).
   */
  const CHEAT = 0.6;
  function openSide(a, b) {
    const lx = b.x - a.x; const lz = b.z - a.z; const l = Math.hypot(lx, lz) || 1; const mx = (a.x + b.x) / 2; const mz = (a.z + b.z) / 2;
    const room = (sg) => [1.5, 2.5, 3.5, 4.5].reduce((k, d) => k + (free(mx + (-lz / l) * sg * d, mz + (lx / l) * sg * d) ? 1 : 0), 0);
    return room(1) >= room(-1) ? 1 : -1;
  }
  function cheatHeading(from, to, side) {
    // (to the other one, then CHEAT toward the open side: the perpendicular of the line her → the visitor, on `side`)
    const lx = to.x - from.x; const lz = to.z - from.z; const l = Math.hypot(lx, lz) || 1;
    const B = talkTo && talkTo.base; if (!B) return faceTo(from, to);
    const k = Math.tan(CHEAT); const px = (-B.lz / B.l) * side; const pz = (B.lx / B.l) * side;
    return Math.atan2(lx / l + px * k, lz / l + pz * k);
  }
  /** Where a visitor faces now: the cheat toward the open side while she talks to it, else straight at her. */
  function faceHeading(v) {
    if (talkTo && talkTo.v === v) return cheatHeading(v.nana.position, nana.position, talkTo.side);
    return faceTo(v.nana.position, nana.position);
  }
  /** She turns toward the one she answers (standing still and free), her head first. */
  function turnStep(dt) {
    if (!talkTo) return;
    if (now() > talkTo.until || talkTo.v.phase === 'gone') { talkTo = null; return; }
    const tp = talkTo.v.nana.position; const head = talkTo.v.nana.model.bones.Head;
    // (the camera's side of the line once the director took one; before that the side with more room)
    const ls = lineSide(talkTo.v.id); if (ls) talkTo.side = ls; else if (!talkTo.side) talkTo.side = openSide(nana.position, tp);
    talkTo.base = { lx: tp.x - nana.position.x, lz: tp.z - nana.position.z, l: Math.hypot(tp.x - nana.position.x, tp.z - nana.position.z) || 1 };
    // (her eyes on them, the head cheated open as the body: the look point a little toward the open side, never a profile)
    if (head && !nana.lookFor$) { const hp = head.getWorldPosition(tp.clone()); const B = talkTo.base; const k = Math.tan(CHEAT) * B.l * talkTo.side; hp.x += (-B.lz / B.l) * k; hp.z += (B.lx / B.l) * k; nana.lookFor(hp, 2); }
    if (nana.walk || poseOf(nana.motion) !== 'stand' || (duo && duo.v) || (body && body.state && body.state.ride)) return;
    const want = cheatHeading(nana.position, tp, talkTo.side); const d = wrap(want - nana.heading);
    if (Math.abs(d) > 0.05) nana.heading += Math.sign(d) * Math.min(Math.abs(d), 2.2 * dt);
    // (the visitor turns to her too, when it stands)
    const n = talkTo.v.nana;
    if (!n.walk && poseOf(n.motion) === 'stand' && !talkTo.v.busy) { const w = faceHeading(talkTo.v); const e = wrap(w - n.heading); if (Math.abs(e) > 0.05) n.heading += Math.sign(e) * Math.min(Math.abs(e), 2.2 * dt); }
  }

  /* ── per frame ── */
  const _sepA = { x: 0, z: 0 };
  function separate() {
    // nobody in anybody: two too near are pushed apart (a seated one or a carried one stays; the free side only)
    const bodies = list.filter((v) => v.inScene && !v.carried && !(duo && duo.v === v && duo.kind === 'holdhands')).map((v) => ({ v, p: v.nana.hipPoint(), fixed: !v.nana.walk && poseOf(v.nana.motion) !== 'stand', r: VIS.bodyR }));
    const np = nana.hipPoint ? nana.hipPoint() : nana.position;
    const all = [...bodies, { v: null, p: np, fixed: true, r: VIS.nanaR }];
    for (let pass = 0; pass < 3; pass += 1) for (let i = 0; i < all.length; i += 1) for (let j = i + 1; j < all.length; j += 1) {
      const A = all[i]; const B = all[j];
      if (A.fixed && B.fixed) continue;
      const dx = B.p.x - A.p.x; const dz = B.p.z - A.p.z; const d = Math.hypot(dx, dz); const need = A.r + B.r;
      if (d >= need) continue;
      const nx = d > 1e-4 ? dx / d : 1; const nz = d > 1e-4 ? dz / d : 0; const gap = need - d + 0.005;
      const ka = A.fixed ? 0 : B.fixed ? 1 : 0.5; const kb = 1 - ka;
      const move = (o, k, sg) => { if (!o.v || k === 0) return true; const x = o.v.nana.position.x + sg * nx * gap * k; const z = o.v.nana.position.z + sg * nz * gap * k; if (!free(x, z)) return false; o.v.nana.position.x = x; o.v.nana.position.z = z; o.p.x += sg * nx * gap * k; o.p.z += sg * nz * gap * k; return true; };
      if (!move(A, ka, -1)) move(B, 1, 1); else if (!move(B, kb, 1)) move(A, 1, -1);
      st.pushes += 1;
    }
  }
  function tick(dt) {
    const t = now();
    for (let i = timers.length - 1; i >= 0; i -= 1) if (timers[i].at <= t) { const f = timers[i].fn; timers.splice(i, 1); try { f(); } catch (e) { warn(`[visitors] ${e.message}`); } }
    // Nana dances: the whole yard dances (and stops with her)
    const dn = danceNow();
    if (dn && !danceOn) { danceOn = dn; for (const v of list) if (v.phase === 'stay' && !v.busy) { v.tok += 1; v.nana.stopWalk(); danceOne(v, 600); } }
    if (!dn && danceOn) { danceOn = null; for (const v of list) if (v.acting === 'dance') { v.acting = null; v.danceUntil = 0; v.nana.play('idle', { fade: 0.4 }).catch(() => {}); v.base = null; v.wanderAt = 0; } }
    for (const v of [...list]) {
      const n = v.nana;
      if (v.danceUntil && t > v.danceUntil && !danceOn) { v.danceUntil = 0; v.acting = null; n.play('idle', { fade: 0.4 }).catch(() => {}); }
      if (v.phase === 'leave' && t > v.leaveBy) { remove(v); continue; }
      // a walk that does not get on (a crowd round a door): given up, planned again
      if (n.walk) {
        v.walkT += dt; const d = Math.hypot(n.position.x - v.lastP.x, n.position.z - v.lastP.z);
        if (d > 0.3) { v.lastP = { x: n.position.x, z: n.position.z }; v.stuckT = 0; } else v.stuckT += dt;
        if (v.stuckT > VIS.stuckSec) { v.stuckT = 0; n.stopWalk(); v.tok += 1; v.retryAt = 0; v.wanderAt = 0; v.base = null; releaseSpot(v); if (v.phase === 'enter') { v.phase = 'stay'; emit({ t: 'event', kind: 'visitor', action: 'arrived', id: v.id }); } }
      }
      if (v.phase === 'stay' && !(v.pinUntil && t < v.pinUntil)) plan(v);
      if (v.phase === 'stay') idleBeat(v);
      // the chat role (and a spot that faces nowhere special): turned toward her when standing
      if (v.phase === 'stay' && v.role === 'chat' && !n.walk && !v.busy && poseOf(n.motion) === 'stand' && !(talkTo && talkTo.v === v)) { const w = faceTo(n.position, nana.position); const e = wrap(w - n.heading); if (Math.abs(e) > 0.05) n.heading += Math.sign(e) * Math.min(Math.abs(e), 1.6 * dt); }
      // near her: once per approach
      const dn2 = Math.hypot(n.position.x - nana.position.x, n.position.z - nana.position.z);
      if (!v.nearOn && dn2 < VIS.nearM && v.phase === 'stay') { v.nearOn = true; emit({ t: 'event', kind: 'visitor', action: 'near', id: v.id }); }
      if (v.nearOn && dn2 > VIS.nearAgainM) v.nearOn = false;
      if (v.bubble && t > v.bubble.until) v.bubble = null;
    }
    if (nanaBubble && t > nanaBubble.until) nanaBubble = null;
    duoStep(dt);
    turnStep(dt);
    crowdStep(dt);
    for (const v of list) {
      const n = v.nana;
      n.update(dt);
      if (v.carried) continue;
      // the feet on the floor, a seat's height once the hips are over it (as the stage does for her)
      let at = !n.walk && n.atSpot ? n.spots[n.atSpot] : null;
      const hp = at && at.seat ? n.hipPoint() : n.position;
      const near = at && Math.hypot(at.x - hp.x, at.z - hp.z) < (at.seat ? 0.08 : 0.2);
      const want = near && at.y != null ? at.y : ground(n.position.x, n.position.z);
      n.position.y += (want - n.position.y) * (1 - Math.exp(-dt * 16));
    }
    separate();
  }
  /** The director's people: each visitor's shape (the same reading as hers: director/live-v2.js readPerson). */
  function people(read) { return list.filter((v) => v.inScene && v.phase !== 'gone').map((v) => read(v.nana, v.id, { talking: !!v.bubble })); }
  /** A fake crowd for the dev page / labs: n visitors with names, platforms, roles, a line now and then. */
  let fakeN = 0;
  const FAKE = ['Bin', 'Mai', 'Tom', 'Linh', 'Kai', 'Su', 'Bơ', 'Mít', 'Yuki', 'Leo', 'Nhi', 'Sam'];
  function fake(count = 1, { roles = ['chat', 'helper', 'wander'] } = {}) {
    const out = [];
    for (let i = 0; i < count; i += 1) {
      if (list.length >= max) break;
      const k = fakeN++; const id = `fake${k}`;
      const raw = { op: 'visitor', action: 'enter', vid: id, name: FAKE[k % FAKE.length] + (k >= FAKE.length ? k : ''), platform: PLATFORMS[k % 3], look: hashId(id) };
      run(raw, () => {});
      const v = byId.get(id); if (v) v.role = roles[k % roles.length];
      out.push(id);
    }
    return out;
  }
  /** QA (labs, the contact sheet): every walk under way ends at its goal now (as the walk's own end does: a seat's place). */
  function settle() {
    for (const v of list) {
      const n = v.nana; const w = n.walk; if (!w) continue;
      n.position.x = w.goal.x; n.position.z = w.goal.z; if (w.goal.facing != null) n.heading = w.goal.facing;
      const sp = w.spotName && n.spots[w.spotName];
      if (sp && (sp.seat || sp.lie)) { const dx = w.goal.x - sp.x; const dz = w.goal.z - sp.z; const h = n.heading; n.position.x = sp.x; n.position.z = sp.z; n.hipShift.set(dx * Math.cos(h) - dz * Math.sin(h), 0, dx * Math.sin(h) + dz * Math.cos(h)); }
      n.position.y = sp && sp.y != null ? sp.y : ground(n.position.x, n.position.z);
      if (w.layer) n.dropCarry();
      n.walk = null; n.atSpot = w.spotName; n.plant = null; n.restFrom(); w.resolve(true);
    }
  }
  return {
    ops: VISITOR_OPS, run, onSay, tick, people, fake, list, byId, spots: S, stats: st, settle,
    get duo() { return duo ? { kind: duo.kind, id: duo.v.id, phase: duo.phase } : null; },
    get nanaBubble() { return nanaBubble; },
    get talkTo() { return talkTo ? talkTo.v.id : null; },
    /** Bodies whose steps the sound plays (sound-v2.js sense: their planted foot). */
    walkers: () => list.filter((v) => v.inScene && !v.carried).map((v) => v.nana),
    remove: (id) => { const v = byId.get(id); if (v) remove(v); },
    leave: (id) => { const v = byId.get(id); if (v) leave(v); },
  };
}
