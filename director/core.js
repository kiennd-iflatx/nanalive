/**
 * The live view's film director (pure: no THREE, no DOM, no game state; tested in __tests__/live-director.test.js).
 * docs/nana-live/camera-film-research.md §7 turned into code: it watches what Nana does each tick and decides which
 * shot (./shots.js) is on screen, where the camera stands, and when and how it changes.
 *
 *   const d = createDirector({ seed, sight, aspect });
 *   d.hint({ mood: 'calm'|'happy'|'emotional', focus: personId|null })   ← the brain (soft: used at the next cut)
 *   d.event({ kind: 'chat'|'guest', priority: 1|2|3, focus })            ← a surprise (a chat line, a guest arriving)
 *   const out = d.tick(state, dt) → { shot, pose: { pos, target, fov }, curtain, transition, cut, entry }
 *
 * `state` each tick: { nana: { x, y, z, heading, height, act, moving, talking }, people: [{ id, x, y, z, heading,
 * height, talking }], place, indoor, room: [x1, z1, x2, z2] | null, openAz, day, phase }.
 * `sight(from, to)` → true when the drawn scene hides `to` from `from` (the game's back-camera solid grid); none = clear.
 *
 * The rules (each logged with its reason in `d.log`):
 *   - straight cuts: a new shot puts the camera at its place at once (no glide); within a shot only a slow pan, a slow
 *     push-in, or a walk followed (FOLLOW);
 *   - a cut only at a cut point (an act starts or ends, she starts or stops walking, a line of speech ends, a guest comes
 *     or goes) and only once the shot has held its own target (between hold min and max: a seeded pick); a cut point
 *     that the current shot no longer fits (FOLLOW once she stopped, a close-up once she walks off) needs the min only;
 *     no cut point by hold max + 5 s: cut anyway;
 *   - cut on action: the cut comes 0.3 s into the move that made the point;
 *   - never while she (or the one she talks to) speaks, nor in the 1.5 s after a line starts; never two cuts within 4 s;
 *     never the same shot twice in a row; the size ladder moves at most two steps;
 *   - 30°: two shots in a row on the same subject at the same size step stand at least 30° apart;
 *   - 180°: with a guest, the first shot picks a side of the line between them and every shot keeps it until the guest goes;
 *   - a place or time-of-day change dips through dark (1.5–2.5 s, the cut in the middle); a new day goes to black;
 *   - a surprise waits for a cut point at most 8 s, then a short shot (4–5 s) goes in, and the cut after it comes back
 *     to the shot it left, from another angle (a fresh pick if the scene moved on); at most one such cut per 10 s
 *     (events in between merge);
 *   - a candidate camera that the scene or a person hides her from is refused, and a shot that gets hidden (she walks
 *     behind the cabin) is a cut point like an empty frame (after 1 s); inside (the dollhouse: roof lifted,
 *     near walls sunk) the camera looks down and stands on the open side or inside the room;
 *   - every choice among options uses the seeded generator: the same seed and the same input give the same film.
 */
import { SHOTS, IDIOMS, MOODS, RULES, deg } from './shots.js';
import { SCRIPTS, HAND_ACTS, JOBS, kindOf } from './scripts.js';
import { nearEntry, workPoint, nearRule, workShots, handShots, NEAR } from './near.js';
import { otsCheck, twoPose, twoCheck } from './frame.js';
import { wrap, facingAz, azOf, angleDeg, lineSide, project, poseFor, otsPose, aimAt, focusOf, blockedShare, foreground, coverShare, forwardOf, extentOf, shareOf, handsOf, headHides, propHides, leadSign, rayDir, PERSON_H } from './frame.js';

/** A seeded generator (mulberry32): 0..1. */
export function seeded(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LOG_MAX = 200;
const copy = p => ({ x: p.x, y: p.y, z: p.z });
/** The day's high wide (the game's angle) round HER outside: 9–13 m off, 6–9 m up, she ≥ herMin of the picture's height, the house ≤ houseMax. */
function highOnHer(n) {
  const me = { x: n.x, y: (n.y || 0) + 0.6, z: n.z }, E = n.moving && Array.isArray(n.path) && n.path.length ? n.path[n.path.length - 1] : null;
  // (on a walk: aimed between her and her goal (≤ 6 m on), both in the picture)
  const k = E ? Math.min(1, 6 / (Math.hypot(E.x - n.x, E.z - n.z) || 1)) / 2 : 0, end = E ? { x: n.x + (E.x - n.x) * 2 * k, y: me.y, z: n.z + (E.z - n.z) * 2 * k } : null;
  const at = E ? { x: (me.x + end.x) / 2, y: me.y, z: (me.z + end.z) / 2 } : me;
  return { key: 'high', high: true, at, look: at, pts: E ? [me, end] : [me], dist: [9, 13], heights: [6, 9], fov: 40, hold: [15, 25], free: true, drift: 1, houseMax: 0.2, herMin: 0.11 };
}
/** The house as boxes (its body up to the ridge, the porch roof): the pictures that keep it whole see all of it. */
const houseBoxes = h => !h ? [] : [{ x0: h.x0, x1: h.x1, y0: 0, y1: h.ridge || (h.wallH || 2.7) + 1.7, z0: h.z0, z1: h.z1 }, ...(h.porch ? [{ x0: h.porch.x0, x1: h.porch.x1, y0: 0, y1: (h.wallH || 2.7), z0: h.porch.z0, z1: h.porch.z1 }] : [])];
/** Where a ray (p + t·d) enters a box, or Infinity. */
function rayBox(p, d, b) {
  let t0 = 0, t1 = Infinity;
  for (const [a, lo, hi] of [['x', b.x0, b.x1], ['y', b.y0, b.y1], ['z', b.z0, b.z1]]) {
    if (Math.abs(d[a]) < 1e-9) { if (p[a] < lo || p[a] > hi) return Infinity; continue; }
    let u = (lo - p[a]) / d[a], w = (hi - p[a]) / d[a]; if (u > w) [u, w] = [w, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return Infinity;
  }
  return t0;
}
/** The share of the picture the house (whole: roof and walls) fills. */
export function houseShareOf(pose, h, aspect) {
  const B = houseBoxes(h); if (!B.length) return 0;
  let hit = 0; const C = 10, Rw = 6;
  for (let i = 0; i < C; i++) for (let j = 0; j < Rw; j++) { const d = rayDir(pose, -1 + (2 * i + 1) / C, -1 + (2 * j + 1) / Rw, aspect); if (B.some(b => rayBox(pose.pos, d, b) < Infinity)) hit++; }
  return hit / (C * Rw);
}
const lerp3 = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
const easeK = (rate, dt) => 1 - Math.exp(-rate * dt);
const r2 = v => Math.round(v * 100) / 100;

/** Which kind of scene a state is (IDIOMS key). */
export function sceneOf(st, guest, focus, R = RULES) {
  if (st.nana.moving) return 'walk';
  // (visitors, the stream: a talk only while she answers that visitor (the brain's focus) or the visitor speaks; a helper
  // standing by her at work is no talk: her hands stay the picture)
  if (guest && R.talkNeedsFocus) return focus === guest.id || guest.talking ? 'talk' : st.nana.act ? 'task' : 'idle';
  if (guest && (st.nana.talking || guest.talking || focus === guest.id || guest.d <= RULES.talkM)) return 'talk';
  if (st.nana.act) return 'task';
  return 'idle';
}

/** @param {{ seed?: number, sight?: Function|null, aspect?: number, shots?: object, rules?: object }} [o] */
export function createDirector(o = {}) {
  const S = o.shots || SHOTS, R = { ...RULES, ...(o.rules || {}) }, I = o.idioms || IDIOMS;
  // the stream's camera scripts (./scripts.js): one script per kind of job, cuts on the music's bars (st.beat)
  const SCRIPT = !!o.scripts, SCR = SCRIPT && typeof o.scripts === 'object' ? o.scripts : SCRIPTS;
  let beatIdx = 0, kind = null, kindCand = null, jobOpen = false, cycleIdx = 0, due = null, beatPrev = null, clock = null;
  let lastEstT = -Infinity, placeAt = 0, phaseDue = null, lastWeather = null;
  const mon = { backT: 0, backMax: 0, hidMax: 0, shareMin: 1, handsN: 0, handsOk: 0, coverMax: 0, medN: 0, medOk: 0 };
  /** The scene's sight test counts indoors only once the dollhouse has opened and the grid was folded again (gridSettle). */
  const sightOn = st => !!sight && (!st.indoor || !SCRIPT || T - placeAt >= (R.gridSettle ?? 3.5)); // (?? : the new stage's 0 is 0, not 3.5 s blind indoors)
  /** An insert sees her hands and the work: both hands and the work in the frame, neither behind her own head nor the scene. */
  function insertSees(pose, subj, st, work, kPick = null) {
    const hands = handsOf(subj), m = { x: 0, y: 0, z: 0 };
    const no = (k) => { const W = stats.insertWhy || (stats.insertWhy = {}); W[k] = (W[k] || 0) + 1; return false; }; // (QA: why an insert pose fails)
    if (pose.near) return nearSees(pose, subj, st, no);
    for (const h of hands) { m.x += h.x / hands.length; m.y += h.y / hands.length; m.z += h.z / hands.length; }
    const w = work || workOf(subj, m);
    for (const p of [...hands, w]) { const s = project(pose, p, aspect); if (s.behind || Math.abs(s.x) > 0.88 || Math.abs(s.y) > 0.88) return no('hands out'); }
    const hk = kPick || R.headHideK || 0.85; // (the new Nana's hat brim and hair stand out of her head's ball)
    if (headHides(pose.pos, m, subj.head, hk) || hands.some(h => headHides(pose.pos, h, subj.head, hk))) return no('head');
    if (sightOn(st) && (sight(pose.pos, m) || hands.some(h => sight(pose.pos, h)))) return no('sight');
    return SCRIPT && R.insertBody ? insertBody(pose, subj, st, hands, no) : true;
  }
  /**
   * (near shots 20/12, live 19:14: the desk's near shot was half her head, cut at the top) a near pose built from her body
   * (near.js): while it holds, the rule (her head whole or out, her hands and the work in the picture), her hands not behind
   * her head (a hands insert) nor all behind a thing; bent low over the ground her torso too (insertBody).
   */
  function nearSees(pose, subj, st, no = (k) => { const W = stats.nearWhy || (stats.nearWhy = {}); W[k] = (W[k] || 0) + 1; return false; }) { // (QA: stats().nearWhy)
    const entry = nearEntry(subj.act) || nearEntry('home_look'), work = workPoint(entry, subj, st.groundAt);
    const why = nearRule(pose, subj, work, aspect, { headOut: pose.near !== 'work' });
    if (why) return no(why);
    const hands = handsOf(subj), m = midOf(hands);
    if (pose.near !== 'work' && subj.head && (headHides(pose.pos, m, subj.head, 1) || hands.every(h => headHides(pose.pos, h, subj.head, 1)))) return no('head');
    // (the lines from the lens to her hands, the work and her head when it is in: at least seeMin clear; a desk's edge, a pot)
    if (sightOn(st)) {
      const hs = subj.head ? project(pose, subj.head, aspect) : null, lines = [...hands, { ...work, y: work.y + 0.03 }, ...(pose.near === 'work' && hs && !hs.behind ? [subj.head] : [])];
      if (hands.every(h => sight(pose.pos, h)) || lines.filter(p => !sight(pose.pos, p)).length / lines.length < (R.seeMin || 0.7)) return no('sight');
    }
    if (entry.torso && R.insertBody) return insertBody(pose, subj, st, hands, no);
    return true;
  }
  /** Near shots are built from her body (near.js) for the stream while she works in place (not lying, riding, walking). */
  const nearOn = (st, subjId, type) => SCRIPT && R.nearShots !== false && subjId === 'nana' && (type === 'MED' || type === 'CLOSE' || type === 'INSERT') && !st.nana.moving && !st.nana.lying && !st.nana.riding && !st.nana.mount && !!st.nana.head && !!(st.nana.hands && st.nana.hands.length) && !!st.nana.act && !!nearEntry(st.nana.act);
  /**
   * (follow-up 20/12, live 17:2x: the watering insert showed the can filling the frame, Nana lost) a hands shot is her hands,
   * the thing she holds, the work AND her body: her chest in the picture and in sight, the lens at least R.insertBody.minM from
   * her hands and from every thing she holds, that thing at most R.insertBody.toolMax of the picture's height and never
   * before her chest or her hands.
   */
  /** The plants (the bed, the pot, the table top) before her hands: on the ground (or the hands' height less a little) ahead of them. */
  function plantsOf(subj, m, st) {
    const f = forwardOf(subj.walkHeading != null ? subj.walkHeading : subj.heading || 0), x = m.x + f.x * R.insertBody.plantsAhead, z = m.z + f.z * R.insertBody.plantsAhead;
    const g = typeof st.groundAt === 'function' ? st.groundAt(x, z) : (subj.y || 0);
    // (her hands low, bent to the ground: the bed's plants on the ground; else what her hands work on at their height)
    return { x, y: m.y - g < R.insertBody.lowHands ? g + 0.12 : m.y - 0.08, z };
  }
  function insertBody(pose, subj, st, hands, no = () => false) {
    const IB = R.insertBody, P = pose.pos, b = subj.box;
    const chest = b ? { x: (b.min.x + b.max.x) / 2, y: b.min.y + IB.chestH * (b.max.y - b.min.y), z: (b.min.z + b.max.z) / 2 } : { x: subj.x, y: (subj.y || 0) + IB.chestH * (subj.height || 1.46), z: subj.z };
    const cs = project(pose, chest, aspect);
    const m = hands.length ? hands.reduce((a, h) => ({ x: a.x + h.x / hands.length, y: a.y + h.y / hands.length, z: a.z + h.z / hands.length }), { x: 0, y: 0, z: 0 }) : chest;
    const ps = project(pose, plantsOf(subj, m, st), aspect);
    if (ps.behind || Math.abs(ps.x) > IB.edge || Math.abs(ps.y) > IB.edge) return no('plants out');
    if (cs.behind || Math.abs(cs.x) > IB.edge || Math.abs(cs.y) > IB.edge) return no('torso out');
    if (sightOn(st) && sight(P, chest)) return no('torso hidden');
    const dist = (q) => Math.hypot(q.x - P.x, q.y - P.y, q.z - P.z);
    if (hands.some(h => dist(h) < IB.minM)) return no('hand near');
    const tanV = Math.tan(deg(pose.fov) / 2);
    for (const t of subj.tools || []) {
      const d = dist(t); if (d - t.r < IB.minM) return no('tool near');
      const ts = project(pose, t, aspect); if (ts.behind || Math.abs(ts.x) > IB.edge || Math.abs(ts.y) > IB.edge) return no('tool out'); // (the thing she holds in the picture)
      if ((2 * t.r) / (2 * d * tanV) > IB.toolMax) return no('tool big');
      // (before her chest or a hand: the line from the lens to it passes through the thing, the thing nearer than it)
      for (const q of [chest, ...hands]) {
        const L = dist(q), u = { x: (q.x - P.x) / L, y: (q.y - P.y) / L, z: (q.z - P.z) / L }, k = (t.x - P.x) * u.x + (t.y - P.y) * u.y + (t.z - P.z) * u.z;
        if (k > 0 && k < L - t.r * 0.5 && Math.hypot(P.x + u.x * k - t.x, P.y + u.y * k - t.y, P.z + u.z * k - t.z) < t.r * IB.coverK) return no('tool before');
      }
    }
    return true;
  }
  /** The work her hands are on: a little ahead of them, a little lower (the pot, the page, the bed of the garden). */
  function workOf(subj, m, ahead = 0.22) {
    const f = forwardOf(subj.heading || 0);
    return { x: m.x + f.x * ahead, y: m.y - 0.06, z: m.z + f.z * ahead };
  }
  /** A medium shot shows her hands (the work), not only her big head: both hands within the picture. */
  function medSees(pose, subj, k = R.headHideK, st = null) {
    if (!subj.hands || !subj.hands.length) return true;
    for (const h of subj.hands) { const s = project(pose, h, aspect); if (s.behind || Math.abs(s.x) > 0.95 || s.y < -0.95 || s.y > 0.95) return false; }
    // (and one hand at least not behind her own big head: a picture of her hat over her lap is her face only)
    if (k && subj.head && subj.hands.every(h => headHides(pose.pos, h, subj.head, k))) return false;
    // (and one hand at least not behind a thing: the desk top before her hands from a low lens, the night desk test)
    if (st && R.medHandsSight && sightOn(st) && subj.hands.every(h => sight(pose.pos, h))) return false;
    return true;
  }
  /** Points along her walk (from where she is, along her path's corners), one a metre, up to `ahead` metres. */
  function pathPoints(n, ahead, step = 1) {
    const out = []; let px = n.x, pz = n.z, left = ahead, carry = step;
    for (const q of n.path) {
      const dx = q.x - px, dz = q.z - pz, l = Math.hypot(dx, dz);
      let t = carry;
      while (t <= l && left > 0) { out.push({ x: px + dx * t / l, z: pz + dz * t / l }); t += step; left -= step; }
      carry = t - l; px = q.x; pz = q.z;
      if (left <= 0) break;
    }
    return out;
  }
  /** Her whole route: where she is, then her path's corners and its goal. */
  const routeOf = n => [{ x: n.x, z: n.z }, ...(Array.isArray(n.path) ? n.path : [])];
  const routeLen = n => { const p = routeOf(n); let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return L; };
  /**
   * Round 7: how long (s) she would walk AWAY from a lens at `pos` (the lens more than walkBackDeg behind her way) along
   * her route, before its last walkAwayEnd s (a walk away at the end, into a scene, is fine). { early, L }.
   */
  function walkAway(pos, n) {
    const pts = routeOf(n), v = R.walkSpeed || 1.1, step = 0.5;
    let L = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); if (l > 1e-3) { seg.push({ a: pts[i - 1], b: pts[i], l }); L += l; } }
    if (L < 0.5) return { early: 0, L };
    const endM = (R.walkAwayEnd || 4) * v;
    let s0 = 0, early = 0;
    for (const g of seg) {
      const dir = Math.atan2(g.b.x - g.a.x, g.b.z - g.a.z);
      for (let t = 0; t < g.l; t += step) {
        const q = { x: g.a.x + (g.b.x - g.a.x) * t / g.l, z: g.a.z + (g.b.z - g.a.z) * t / g.l };
        if (L - (s0 + t) > endM && angleDeg(Math.atan2(pos.x - q.x, pos.z - q.z), dir) > (R.walkBackDeg || 135)) early += step / v;
      }
      s0 += g.l;
    }
    return { early, L };
  }
  /** Round 7: the room's work set she is in (st.set, live-v2.js setOf), filmed as one scene; roaming: walking in it or not yet settled at a spot. */
  const setOn = st => !!(SCRIPT && R.setMaster && st.set && st.indoor && st.house && !st.nana.lying);
  const roaming = st => setOn(st) && (st.nana.moving || T - stopAt < (R.setSettle || 6));
  /**
   * The set's master wide: lens points inside the house (out of the set's working floor, masterH up) from which every
   * spot of the set is in the picture (her feet to her hat at each) and in sight (one may be half hidden); scored by
   * spots seen, spots seen from their front, a distance near 4 m. Kept 30 s per set (the room does not move).
   */
  const masterCache = new Map();
  function masterPoses(st, spec) {
    const s = st.set, h = st.house, n = st.nana;
    if (!s || !h || !Array.isArray(s.pts) || !s.pts.length) return [];
    let got = masterCache.get(s.name);
    if (!got || T - got.at > 30 || got.fov !== spec.fov) {
      const fy = n.y || 0, cx = s.pts.reduce((a, q) => a + q.x, 0) / s.pts.length, cz = s.pts.reduce((a, q) => a + q.z, 0) / s.pts.length;
      const c = { x: cx, y: fy + 0.7, z: cz }, m = 0.45, step = 0.6, out = [], B = s.box;
      for (let x = h.x0 + m; x <= h.x1 - m + 1e-6; x += step) for (let z = h.z0 + m; z <= h.z1 - m + 1e-6; z += step) {
        if (B && x > B.x0 - 0.2 && x < B.x1 + 0.2 && z > B.z0 - 0.2 && z < B.z1 + 0.2) continue;
        const pos = { x, y: fy + (R.masterH || 2), z }, pose = { pos, target: aimAt(pos, c, 0, 0, spec.fov, aspect), fov: spec.fov };
        let inF = 0, seen = 0, front = 0;
        for (const p of s.pts) {
          const a = project(pose, { x: p.x, y: fy + 0.05, z: p.z }, aspect), b = project(pose, { x: p.x, y: fy + 1.45, z: p.z }, aspect);
          if (!a.behind && !b.behind && Math.abs(a.x) <= 0.85 && Math.abs(a.y) <= 0.92 && Math.abs(b.y) <= 0.92) inF++;
          if (!sight || blockedShare(pos, { x: p.x, y: fy, z: p.z, height: 1.46 }, sight, [], []) <= 0.34) seen++;
          if (p.facing != null && angleDeg(Math.atan2(pos.x - p.x, pos.z - p.z), p.facing) <= 100) front++;
        }
        if (inF < s.pts.length || seen < s.pts.length - 1) continue;
        if (sight && typeof sight.near === 'function' && sight.near(pos, 0.25)) continue;
        // (and no thing across the picture when she is at any of its spots: the pan turns to her there)
        let cvMax = 0, cvSum = 0;
        if (sight && R.coverMax != null) for (const p of s.pts) {
          const f = { x: p.x, y: fy + 0.73, z: p.z }, dd = Math.hypot(f.x - pos.x, f.y - pos.y, f.z - pos.z);
          const cv = coverShare({ pos, target: { x: f.x, y: f.y - 0.5, z: f.z }, fov: spec.fov, focus: f }, sight, Math.min(R.fgReach || 10, R.coverFar != null ? Math.max(0.6 * dd, Math.min(0.85 * dd, dd - R.coverFar)) : 0.6 * dd), aspect, 8, 5, fy);
          cvMax = Math.max(cvMax, cv); cvSum += cv;
        }
        if (cvMax > (R.coverPick != null ? R.coverPick : R.coverMax)) continue;
        out.push({ pos, score: seen * 2 + front * 0.8 - cvSum * 2 - Math.abs(Math.hypot(x - cx, z - cz) - 4) * 0.3 });
      }
      out.sort((a, b) => b.score - a.score);
      got = { at: T, fov: spec.fov, poses: out.slice(0, 12) };
      masterCache.set(s.name, got);
    }
    return got.poses;
  }
  /**
   * Round 7: a world beat framed for itself (the chimney smoke, the washing line): a lens outside the house on a ring
   * round fr.at (fr.dist m, fr.heights m over the ground), every point of fr.pts in the picture and in sight, no thing at
   * the lens or across the picture; scored by its distance, the side asked (fr.side, radians round fr.at), her in it.
   */
  function frameShot(st, fr, why = null) {
    const no = (k) => { if (why) why[k] = (why[k] || 0) + 1; };
    const at = fr.at, pts = fr.pts && fr.pts.length ? fr.pts : [at], h = st.house, fov = fr.fov || 40, look = fr.look || at, out = [];
    const [d0, d1] = fr.dist || [8, 14], n = st.nana, nf = focusOf(S.WIDE, n);
    // a thing in the house (the cat on her bed): the lens in the house too (the stage cuts the walls before it as for her);
    // else the lens outside, and the stage keeps every wall and the roof for it (pose.cutAt: the house as seen from out there)
    const indoorAt = !!(h && !fr.outside && at.x > h.x0 && at.x < h.x1 && at.z > h.z0 && at.z < h.z1 && (at.y || 0) < (h.wallH || 2.7)); // (fr.outside: the house itself, framed from out there)
    for (let az = 0; az < 360; az += 15) for (const d of [d0, (d0 + d1) / 2, d1]) for (const hy of fr.heights || [1.7, 2.2]) {
      const a = az * Math.PI / 180, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d;
      if (indoorAt ? !(x > h.x0 + 0.35 && x < h.x1 - 0.35 && z > h.z0 + 0.35 && z < h.z1 - 0.35) : h && x > h.x0 - 0.5 && x < h.x1 + 0.5 && z > h.z0 - 0.5 && z < h.z1 + 0.5) { no('house'); continue; }
      const gy = typeof st.groundAt === 'function' ? st.groundAt(x, z) : 0, pos = { x, y: (indoorAt ? n.y || 0 : gy) + hy, z };
      if (indoorAt && h.wallH && pos.y > h.wallH - 0.3) { no('ceiling'); continue; }
      const pose = { pos, target: aimAt(pos, look, 0, fr.sy || 0, fov, aspect), fov };
      if (pts.some(p => { const q = project(pose, p, aspect); return q.behind || Math.abs(q.x) > 0.85 || Math.abs(q.y) > 0.85; })) { no('out of frame'); continue; }
      if (sight && ((!fr.free && pts.some(p => sight(pos, p))) || (typeof sight.near === 'function' && sight.near(pos, 0.3)))) { no('sight'); continue; }
      // (the high farm view: the lens over the trees' tops; a trunk or crown within 2.5 m of it is no picture)
      if (fr.high && sight && typeof sight.near === 'function' && sight.near(pos, 2.5)) { no('near'); continue; }
      // (the house whole in the picture: never its roof over the frame)
      if (fr.houseMax != null && h && houseShareOf(pose, h, aspect) > fr.houseMax) { no('house share'); continue; }
      // (her readable in it: big enough, and not behind the house, a roof or a tree)
      if (fr.herMin) {
        if (shareOf(pose, n, aspect) < fr.herMin) { no('her small'); continue; }
        const hd = n.head || { x: n.x, y: (n.y || 0) + 1, z: n.z }, v = { x: hd.x - pos.x, y: hd.y - pos.y, z: hd.z - pos.z }, L = Math.hypot(v.x, v.y, v.z) || 1, u = { x: v.x / L, y: v.y / L, z: v.z / L };
        if (houseBoxes(h).some(b => rayBox(pos, u, b) < L - 0.3) || (sight && sight(pos, hd))) { no('her hidden'); continue; }
      }
      const fg = foreground(pose, sight, Math.min(R.fgReach || 10, 0.5 * d), aspect);
      if (fg >= 0.3) { no('foreground'); continue; }
      const cv = sight && !fr.free ? coverShare(pose, sight, 0.5 * d, aspect, 8, 5, gy) : 0;
      if (cv > 0.12) { no('cover'); continue; }
      let sc = -Math.abs(d - (fr.best || (d0 + d1) / 2)) * 0.2 - cv * 4 - fg * 2 + rnd() * 0.3;
      if (fr.side != null) sc -= angleDeg(a, fr.side) / (fr.sideK || 90);
      // (sideMax: only within that many degrees of fr.side: her face in the scolding, never her back)
      if (fr.side != null && fr.sideMax != null && angleDeg(a, fr.side) > fr.sideMax) { no('side'); continue; }
      const nq = project(pose, nf, aspect);
      if (!nq.behind && Math.abs(nq.x) < 0.9 && Math.abs(nq.y) < 0.9 && !(sight && sight(pos, nf))) sc += 0.5;
      out.push({ pose, score: sc });
    }
    if (!out.length) return null;
    out.sort((p, q) => q.score - p.score);
    const b = out[0].pose, spec = { ...S.EST, fov, hold: fr.hold || R.worldHold || [9, 14], move: 'static' };
    // (drift: the lens glides sideways a little over the hold, the look point held: a slow parallax, never a still)
    const drift = fr.drift ? { k: fr.drift, side: rnd() < 0.5 ? 1 : -1 } : null;
    return { type: 'EST', spec, pose: { ...b, az: 0, focus: look, sx: 0, sy: fr.sy || 0, ...(indoorAt ? {} : { cutAt: { ...b.pos } }) }, share: 0, cover: 0, work: null, subject: 'nana', world: fr.key || true, drift, high: !!fr.high, score: out[0].score, ...(typeof fr.pin === 'function' ? { pin: fr.pin } : {}) };
  }
  /**
   * The lens close behind her head (within behindHeadM of its surface, more than behindHeadDeg round from her face and from
   * her walk): a picture of the back of her big head, never a shot (a pick refuses it, a shot that comes to it is cut at once).
   */
  function behindHead(p, subj) {
    const h = subj.head;
    if (!R.behindHeadM || !h) return false;
    if (Math.hypot(p.x - h.x, p.y - h.y, p.z - h.z) - (h.r || 0.35) > R.behindHeadM) return false;
    // (lying, her face looks up: a lens over her face is no back of her head (her facing is her feet's way))
    if (subj.lying && p.y > h.y + 0.3) return false;
    const az = azOf(subj, p), lim = R.behindHeadDeg || 110;
    return angleDeg(az, facingAz(subj.heading || 0)) > lim && (subj.walkHeading == null || angleDeg(az, facingAz(subj.walkHeading)) > lim);
  }
  /** Metres from p to her measured box (0 inside it). */
  /** Lying: the angle (°) round her head between the lens and her feet's way (0 = the lens right at her feet's end). */
  function feetEnd(p, subj) {
    const b = subj.box, h = subj.head;
    if (!b || !h) return 180;
    const cx = (b.min.x + b.max.x) / 2 - h.x, cz = (b.min.z + b.max.z) / 2 - h.z, px = p.x - h.x, pz = p.z - h.z;
    if (Math.hypot(cx, cz) < 0.2 || Math.hypot(px, pz) < 0.05) return 180;
    return angleDeg(Math.atan2(px, pz), Math.atan2(cx, cz));
  }
  function boxDist(p, subj) {
    const b = subj.box;
    if (!b) return Math.hypot(p.x - subj.x, p.z - subj.z);
    const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
    return Math.hypot(dx, dy, dz);
  }
  /**
   * No thing at the lens: an exact test when the sight has one (sight.near(p, r): a thing within r of p), else the sight
   * test along 13 lines through the lens (the axes, the diagonals; each from 0.6 m off on one side to 0.6 m on the other:
   * the page's sight leaves the first 0.35 m and the last 0.2 m of a line untested, so each line tests the lens ± 0.25 m).
   */
  const LENS_DIRS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1], [1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1]]
    .map(([x, y, z]) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; });
  function lensClear(pose, room = R.lensRoom || 0.15) {
    const p = pose.pos;
    if (typeof sight.near === 'function') return !sight.near(p, room);
    const d = pose.target, l = Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) || 1;
    for (const u of [{ x: (d.x - p.x) / l, y: (d.y - p.y) / l, z: (d.z - p.z) / l }, ...LENS_DIRS]) {
      const a = { x: p.x - u.x * 0.6, y: p.y - u.y * 0.6, z: p.z - u.z * 0.6 }, b = { x: p.x + u.x * 0.6, y: p.y + u.y * 0.6, z: p.z + u.z * 0.6 };
      if (sight(a, b)) return false;
    }
    return true;
  }
  /** The share of the picture covered by something between the lens and her (the near coverReach of the way). */
  function coverOf(pose, subj, useSight, reach = R.coverReach || 0.6) {
    const f = pose.focus || subj, d = Math.hypot(f.x - pose.pos.x, f.y - pose.pos.y, f.z - pose.pos.z);
    // (coverFar: from afar the cover counts to that many metres before her: a wall round the door she stands in, the
    // coop's roof are a cover, not the scene; near, the near coverReach of the way: what she works at is the scene)
    const r = R.coverFar != null ? Math.max(reach * d, Math.min(0.85 * d, d - R.coverFar)) : reach * d;
    return coverShare(pose, useSight ? sight : null, Math.min(R.fgReach || 10, r), aspect, 8, 5, subj.y || 0);
  }
  /**
   * The house as a mass before her in the picture (the stream, wide shots): the share of the picture whose ray meets a
   * wall, the roof's slope or eaves, the porch roof on the way to her (up to massGap before her). The cover above counts
   * only the near part of the way; a roof at her own depth filling half the frame is no scene either.
   */
  function massOf(pose, subj) {
    if (!sight || typeof sight.house !== 'function') return 0;
    const f = pose.focus || focusOf(S.WIDE, subj), d = Math.hypot(f.x - pose.pos.x, f.y - pose.pos.y, f.z - pose.pos.z);
    return coverShare(pose, { seg: sight.house }, d - (R.massGap || 0.6), aspect, 8, 5, subj.y || 0);
  }
  /**
   * A shot from one of the home's camera points of her spot ({ shot, pos: [x, y, z] }): the camera stands there, her focus
   * point on the shot's third, the lens chosen to size her as the shot wants (her share, or the insert's frame). None when
   * the point is too near or too far for a lens between lensMin and lensMax.
   */
  /** A home camera point aimed at its own look point (the sleeping face, the cat on the bed). */
  function lookPose(cam, spec, subj) {
    const pos = { x: cam.pos[0], y: cam.pos[1], z: cam.pos[2] }, focus = { x: cam.look[0], y: cam.look[1], z: cam.look[2] }, f = R.lookFov || 34;
    return { spec: { ...spec, fov: f }, pose: { pos, target: focus, fov: f, az: azOf(subj, pos), focus, sx: 0, sy: 0 } };
  }
  function spotCamPose(type, spec, subj, cam, o2) {
    const pos = { x: cam.pos[0], y: Math.max(cam.pos[1], subj.y + (R.camFloor || 0)), z: cam.pos[2] };
    const focus = o2.focus || focusOf(spec, subj), d = Math.hypot(focus.x - pos.x, focus.y - pos.y, focus.z - pos.z);
    const ph = type === 'INSERT' ? (spec.frame || 0.95) : spec.fill ? extentOf(subj) / spec.fill : null;
    if (!ph || d < 0.4) return null;
    const fov = 2 * Math.atan(ph / (2 * d)) / (Math.PI / 180), [lo, hi] = R.spotLens || [20, 52];
    if (fov < lo - 6 || fov > hi + 4) return null;
    const f = Math.max(lo, Math.min(hi, fov));
    const sx = type === 'INSERT' ? 0 : Math.abs(spec.third[0]) * leadSign(pos, focus, subj.heading, 1), sy = spec.third[1];
    return { spec: { ...spec, fov: f }, pose: { pos, target: aimAt(pos, focus, sx, sy, f, aspect), fov: f, az: azOf(subj, pos), focus, sx, sy } };
  }
  let rnd = seeded(o.seed == null ? 1 : o.seed);
  let stopAt = -Infinity, moveAt = -Infinity; // (round 7: when she last stopped / started walking)
  let sight = o.sight || null, aspect = o.aspect || 16 / 9;
  // (camera-solids 20/12) the lens places a re-cut threw away (the lens in a thing, a flat frame on the page): not taken again for a while
  const banned = [];
  let lensAt = 0;
  let T = 0, mood = 'calm', focus = null, locked = false, forced = null;
  let prefer = null, preferAt = 0; // the brain's soft shot hint (a shot id): boosted at the next cut, used once, forgotten after PREFER_SEC
  const PREFER_SEC = 90, PREFER_BOOST = 6;
  let cur = null, lastCutT = -Infinity, lastEventCutT = -Infinity, lastEventPri = 0, retryAt = 0;
  let prev = null, guest = null, line = null, lastSpeaker = null, speechAt = -Infinity;
  let points = [], events = [], wantTrans = null, trans = null, lastTransEnd = -Infinity, noAngleLogged = false;
  const lastOf = {}; // shot type → where the camera stood last time and when (a shot again: from elsewhere, R.repeatM)
  const seen = new Map(); // person id → last time within arriveM (a guest arriving is a surprise once per visit)
  const autoGuest = o.autoGuest !== false;
  let api = null;
  const hist = [], log = [];
  const stats = { cuts: 0, fades: 0, blacks: 0, events: 0, merged: 0, eventMaxWait: 0, minGap: Infinity, cutsTalking: 0, earlyCuts: 0, byType: {}, lengths: [], onBar: 0, offBar: 0, dissolves: 0, share: {}, insert: { n: 0, ok: 0 }, cover: { n: 0, over: 0 }, med: { n: 0, ok: 0 }, mass: { n: 0, over: 0 }, orbits: 0, orbitDeg: 0, orbitStops: 0 };

  const jobKind = () => kind;
  const people = st => st.people || [];
  const personById = (st, id) => (id === 'nana' ? st.nana : people(st).find(p => p.id === id) || null);
  const nanaAsPerson = st => ({ ...st.nana, id: 'nana' });

  /** The guest of the scene: the nearest person within guestM (kept while within guestKeepM). */
  function findGuest(st) {
    const n = st.nana;
    let best = null, bd = Infinity;
    // (visitors) the one she answers (the brain's focus) is the guest while within guestKeepM, whoever else is nearer
    const fp = focus && people(st).find(p => p.id === focus);
    if (fp && Math.hypot(fp.x - n.x, fp.z - n.z) <= R.guestKeepM) return { ...fp, d: Math.hypot(fp.x - n.x, fp.z - n.z) };
    for (const p of people(st)) {
      const d = Math.hypot(p.x - n.x, p.z - n.z), keep = guest && p.id === guest.id;
      if (d <= (keep ? R.guestKeepM : R.guestM) && d < bd - (keep ? 0 : 0.5)) { best = p; bd = d; }
    }
    return best ? { ...best, d: bd } : null;
  }

  function entry(e) {
    const row = { t: r2(T), ...e };
    log.push(row);
    if (log.length > LOG_MAX) log.shift();
    return row;
  }
  function point(reason, at, extra = {}) { points.push({ reason, at, ...extra }); }

  /** Candidate poses of shot `type` (best first), or []. */
  /** The same shot again from the place it stood last time (the shot before this one): its penalty (0 none). */
  function repeatOf(type, p, n) {
    const l = R.repeatM && lastOf[type];
    if (!l || T - l.at > (R.repeatSec || 300) || Math.hypot(p.x - l.pos.x, p.y - l.pos.y, p.z - l.pos.z) > R.repeatM) return 0;
    return n.lying ? (R.repeatLie || 3) : (R.repeatK || 1.2);
  }
  /** The share of the lines from `pos` to her head (its middle and both sides), her middle and her hands that no thing blocks. */
  function seeShare(pos, subj) {
    if (!sight) return 1;
    const head = subj.head || { x: subj.x, y: (subj.y || 0) + 0.75 * (subj.height || PERSON_H), z: subj.z }, r = (head.r || 0.35) * 0.6;
    const a = azOf(head, pos), sx = Math.cos(a), sz = -Math.sin(a), b = subj.box;
    const mid = b ? { x: (b.min.x + b.max.x) / 2, y: b.min.y + 0.5 * (b.max.y - b.min.y), z: (b.min.z + b.max.z) / 2 } : { x: subj.x, y: (subj.y || 0) + 0.5 * (subj.height || PERSON_H), z: subj.z };
    const pts = [head, { x: head.x + sx * r, y: head.y, z: head.z + sz * r }, { x: head.x - sx * r, y: head.y, z: head.z - sz * r }, mid, ...(subj.hands || [])];
    let ok = 0; for (const p of pts) if (!sight(pos, p)) ok++;
    return ok / pts.length;
  }
  /**
   * The last resort (camera-solids 20/12): no shot passed the rules (a re-cut out of a lens in a thing, a flat frame): a
   * wide one round her that is verified clear: the lens out of every thing by lensRoom, over the ground, her head and hands
   * seen (seeMin), nothing near the lens over the picture. Near first indoors (the room), farther outdoors.
   */
  function safeShot(st) {
    if (!sight) return null;
    const n = st.nana, spec = S.WIDE, focus = focusOf(spec, n), fa = facingAz(n.heading || 0), room = R.lensRoom || 0.3;
    const dists = st.indoor ? [1.6, 2.2, 3, 4, 5.5, 7, 9] : [5, 7, 9, 12, 4, 3], h = st.house;
    // (indoors: in the room first, ≥ 0.3 m from its walls and under its ceiling; only then from outside through a cut wall)
    const inRoom = (p) => !!h && p.x > h.x0 + 0.3 && p.x < h.x1 - 0.3 && p.z > h.z0 + 0.3 && p.z < h.z1 - 0.3 && p.y < (h.wallH || 2.7) - 0.3;
    let best = null;
    for (const pass of st.indoor && h ? [true, false] : [false]) { if (best) break; for (const dist of dists) for (const daz of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) for (const up of [0.9, 1.8, 3, 4.5]) {
      const az = fa + deg(daz), pos = { x: focus.x + Math.sin(az) * dist, y: (n.y || 0) + up, z: focus.z + Math.cos(az) * dist };
      if (pass && !inRoom(pos)) continue;
      if (typeof st.groundAt === 'function' && pos.y < st.groundAt(pos.x, pos.z) + Math.max(0.5, R.groundClear || 0)) continue;
      if (typeof sight.near === 'function' ? sight.near(pos, room) : !lensClear({ pos, target: focus })) continue;
      if (banned.some((b) => b.until > T && Math.hypot(b.x - pos.x, b.y - pos.y, b.z - pos.z) < 0.6)) continue;
      const see = seeShare(pos, n); if (see < (R.seeMin || 0.7)) continue;
      const pose = { pos, target: aimAt(pos, focus, 0, 0, spec.fov, aspect), fov: spec.fov, az, focus, sx: 0, sy: 0 };
      const cv = coverOf(pose, n, true), score = see * 2 - Math.abs(daz) / 90 - cv * 4 - Math.abs(up - 1.8) * 0.2;
      if (cv > 0.35) continue;
      if (!best || score > best.score) best = { pose, score };
    } }
    return best ? { type: 'WIDE', spec, pose: best.pose, share: shareOf(best.pose, n, aspect), cover: 0, work: null, subject: 'nana', onto: null, side: 0, spotCam: false, master: false, lead: false, safe: true, score: best.score } : null;
  }
  function candidates(type, st, sc, opt = {}) {
    let spec = opt.spec || S[type];
    const n = st.nana, out = [];
    if (!spec) return out;
    const inside = !!st.indoor, useSight = sightOn(st);
    // the stream indoors: a wider lens (the camera stands in the room or just over its sunk near walls)
    if (SCRIPT && inside && R.indoorFov && R.indoorFov[type]) spec = { ...spec, fov: R.indoorFov[type] };
    const base = { aspect, floor: R.camFloor, pitchMin: inside ? (R.indoorPitch[type] != null ? R.indoorPitch[type] : R.indoorPitch.other) : undefined };
    const g = guest;
    const lineOf = g ? { a: n, b: g } : null;
    const why = opt.why || null, no = r => { if (why) why.push(r); };
    const tryPose = (pose, subjId, extra = {}) => {
      const subj = personById(st, subjId) || n;
      // the 180° line: with a guest, stay on the side taken (a camera on the line itself is no side)
      if (lineOf && !extra.ots) {
        const s = lineSide(n, g, pose.pos);
        if (Math.abs(s) < R.lineMinM) return no('on the line');
        if (line && Math.sign(s) !== line.side) return no('180°');
      }
      // the stream inside: in the room, or beyond one of the sunk near walls (the sides the house opens to)
      if (inside && SCRIPT && st.room) {
        const [x1, z1, x2, z2] = st.room, I = R.roomInset, P = pose.pos;
        const inRoom = P.x > x1 + I && P.x < x2 - I && P.z > z1 + I && P.z < z2 - I;
        const oa = st.openAz == null ? Math.PI / 4 : st.openAz, ox = Math.sin(oa), oz = Math.cos(oa);
        const open = (ox > 0.3 && P.x > x2) || (ox < -0.3 && P.x < x1) || (oz > 0.3 && P.z > z2) || (oz < -0.3 && P.z < z1);
        if (!inRoom && !open) return no('closed side of the house');
      } else if (inside && SCRIPT && st.house && R.indoorOut != null && type !== 'EST') {
        // the new stage: the walls between the lens and her are cut away; the camera stays in the house or just outside a
        // cut wall (from further out the picture is half lawn and trunks round a doll's house)
        const P = pose.pos, h = st.house, out = Math.max(h.x0 - P.x, P.x - h.x1, h.z0 - P.z, P.z - h.z1, 0);
        if (out > R.indoorOut + (relax ? 2 : 0)) return no('far outside the house');
        // (round 7: an indoor wide stands inside the room, not at a cut wall: the desk WIDE had a third of the picture yard)
        if (type === 'WIDE' && R.indoorInWide && !extra.spotCam && !n.lying && Math.min(P.x - h.x0, h.x1 - P.x, P.z - h.z0, h.z1 - P.z) < R.indoorInWide) return no('at the wall');
      } else if (inside) {
        const inRoom = st.room && pose.pos.x > st.room[0] + R.roomInset && pose.pos.x < st.room[2] - R.roomInset && pose.pos.z > st.room[1] + R.roomInset && pose.pos.z < st.room[3] - R.roomInset;
        const open = st.openAz == null || angleDeg(azOf(subj, pose.pos), st.openAz) <= R.openSpan;
        if (!inRoom && !open) return no('closed side of the house');
      }
      // the 30° rule: same subject, same size step → at least 30° round her
      let turn = 180;
      if (cur) {
        turn = angleDeg(azOf(subj, pose.pos), azOf(subj, cur.pose.pos)); // the camera's turn round this subject
        const sameSubject = cur.subject === subjId, sameStep = Math.abs(spec.size - S[cur.type].size) < 1;
        if (sameSubject && sameStep && turn < R.angleMin) return no('30°');
      }
      // the stream: never her back while she stays in place (a walk may be followed from behind); her size in the picture
      let share = 1;
      if (SCRIPT && subjId === 'nana') {
        if (!n.moving && !n.lying && type !== 'FOLLOW' && !(extra.master && roaming(st) && !n.act)) { // (20/12: the set's master wide was let stand behind her for the settle seconds at the sink while she washed: a back shot while she works; only before she has an act)
          const off = angleDeg(azOf(subj, pose.pos), facingAz(subj.heading || 0));
          if (off > (R.backDeg || 120) - 10) return no('her back');
          if (R.faceMax && R.faceMax[type] != null && off > R.faceMax[type] && !extra.near) return no(`side ${Math.round(off)}°`); // (her big head from the side: hair only)
        }
        // lying: never from her feet's end (the live sleep sheet: her boots big in front of the picture, the same MED 5 of 12)
        // (a close at her head, the home's own (stage-night: 0.8 m over her face): her feet far down out of it)
        const nearHead = extra.spotCam && subj.head && Math.hypot(pose.pos.x - subj.head.x, pose.pos.z - subj.head.z) < 1.2;
        if (n.lying && R.lieFeetDeg && type !== 'WIDE' && !extra.look && !nearHead && feetEnd(pose.pos, subj) < R.lieFeetDeg) return no('her feet'); // (the bedroom wide: her feet small far down the bed, fine)
        if (R.minShare && R.minShare[type] != null) { share = shareOf(pose, subj, aspect); if (share < (extra.lead ? (R.leadMinShare || 0.1) : R.minShare[type])) return no(`small ${Math.round(share * 100)}%`); }
        // (and no wide shot that is a near one: a "wide" two metres over her cap)
        if (R.maxShare && R.maxShare[type] != null && (share = shareOf(pose, subj, aspect)) > R.maxShare[type]) return no(`near ${Math.round(share * 100)}%`);
        if (type === 'INSERT' && R.insertHands !== false && !insertSees(pose, subj, st, extra.work, R.insertPickK || null)) return no('hands not seen');
        if (type === 'CLOSE' && extra.near && !nearSees(pose, subj, st)) return no('near rule');
        if (type === 'MED' && R.medHands && !(extra.near ? nearSees(pose, subj, st) : medSees(pose, subj, R.medHideK || R.headHideK, st))) return no('face only');
        // (seated-acts-view) her head from behind / the side filling the picture (the dining chair's lens right behind her cap): her face and hands are the picture
        if (R.headFrameMax != null && subj.head && !n.moving && !n.lying && type !== 'FOLLOW' && angleDeg(azOf(subj, pose.pos), facingAz(subj.heading || 0)) > (R.headFrameOff || 65)) { const hp = project(pose, subj.head, aspect); if (!hp.behind && 2 * (subj.head.r || 0.35) / (2 * hp.depth * Math.tan(deg(pose.fov) / 2)) > R.headFrameMax) return no('her head fills'); }
        if (R.headClear != null && subj.head && Math.hypot(pose.pos.x - subj.head.x, pose.pos.y - subj.head.y, pose.pos.z - subj.head.z) < (subj.head.r || 0.35) + (extra.near ? Math.min(R.headClear, NEAR.clear) : R.headClear)) return no('at her head');
        if (R.bodyClear != null && boxDist(pose.pos, subj) < (extra.near ? Math.min(R.bodyClear, NEAR.clear) : R.bodyClear)) return no('at her body'); // (a near shot: >= 0.3 m from her, as from any solid; her box spans her arms and big head)
        if (behindHead(pose.pos, subj)) return no('behind her head'); // (the live sheet: a close shot from right behind her head)
        if (R.groundClear != null && typeof st.groundAt === 'function' && pose.pos.y < st.groundAt(pose.pos.x, pose.pos.z) + R.groundClear) return no('under the ground');
        if ((type === 'MED' || type === 'CLOSE') && R.faceCone && subj.head && !n.moving && !(extra.look && n.lying)) {
          // her face in the picture (not cut by the frame), and seen from in front of it: bent over her work her face looks
          // down and a lens at her standing face height sees only her cap
          const hc = project(pose, subj.head, aspect);
          if (hc.behind || Math.abs(hc.x) > 0.95 || Math.abs(hc.y) > 0.9) return no('face cut');
          const f = subj.faceDir;
          if (f && f.y < -0.3) {
            const v = { x: pose.pos.x - subj.head.x, y: pose.pos.y - subj.head.y, z: pose.pos.z - subj.head.z }, l = Math.hypot(v.x, v.y, v.z) || 1, fl = Math.hypot(f.x, f.y, f.z) || 1;
            if (Math.acos(Math.max(-1, Math.min(1, (v.x * f.x + v.y * f.y + v.z * f.z) / (l * fl)))) * 180 / Math.PI > (extra.near ? Math.max(R.faceCone, NEAR.faceCone || 100) : R.faceCone)) return no('her cap'); // (a near work shot from her side at chest height: her profile bent over the work)
          }
        }
      }
      // hidden? (indoors the near walls are sunk and the roof is off: only the far walls and the furniture, once the grid has them)
      const blocked = blockedShare(pose.pos, subj, useSight ? sight : null, people(st).concat(subjId === 'nana' ? [] : [nanaAsPerson(st)]), [subjId, ...(extra.skip || [])]);
      if (blocked > (spec.size >= 2 ? R.blockMaxNear : R.blockMax)) return no(`hidden ${Math.round(blocked * 100)}%`);
      // a world beat: the thing that changed in the picture (not at its edge) and in sight
      if (opt.include) {
        const q = project(pose, opt.include, aspect);
        if (q.behind || Math.abs(q.x) > 0.8 || Math.abs(q.y) > 0.8) return no('world point out');
        if (useSight && sight(pose.pos, opt.include)) return no('world point hidden');
      }
      // the stream: a view that a step of hers would hide is refused (she sweeps, scatters grain, turns round in the coop)
      let fragile = 0;
      if (SCRIPT && !relax && !inside && sight) {
        for (const [dx, dz] of R.robustSteps || []) fragile = Math.max(fragile, blockedShare(pose.pos, { ...subj, x: subj.x + dx, z: subj.z + dz }, sight, [], [subjId]));
        if (fragile > (R.robustMax == null ? 0.4 : R.robustMax)) return no(`fragile ${Math.round(fragile * 100)}%`);
      }
      // the stream: a walk is seen along her way (her path's points every metre, up to walkAhead m): a shot that loses her
      // behind the coop or a tree half way is refused (relaxed: taken, scored lower)
      let lost = 0;
      if (SCRIPT && n.moving && subjId === 'nana' && sight && Array.isArray(n.path) && n.path.length && R.walkAhead) {
        const pts = pathPoints(n, R.walkAhead);
        for (const q of pts) if (blockedShare(pose.pos, { ...subj, x: q.x, z: q.z, box: null, y: subj.y }, sight, [], [subjId]) > R.hiddenShare) lost++;
        lost = pts.length ? lost / pts.length : 0;
        if (type !== 'FOLLOW' && R.walkInM && pathPoints(n, 2 * R.walkInM, 0.25).some(q => Math.hypot(q.x - pose.pos.x, q.z - pose.pos.z) < (R.bodyClear || 0.45) + 0.45)) return no('in her way');
        if (!relax && lost > (R.walkLost == null ? 0.2 : R.walkLost)) return no(`walk lost ${Math.round(lost * 100)}%`);
      }
      // round 7: a walk planned from her route: no shot she walks away from before her route's end (the master of a set:
      // a few steps in the room; the follow tracks her)
      let wAway = 0;
      if (SCRIPT && R.walkPlan && n.moving && subjId === 'nana' && Array.isArray(n.path) && n.path.length && type !== 'FOLLOW' && !extra.master) {
        wAway = walkAway(pose.pos, n).early;
        if (type !== 'EST' && !relax && wAway > (R.walkAwayEarly == null ? 1 : R.walkAwayEarly)) return no(`walks away ${wAway.toFixed(1)} s`);
        if (extra.lead) { const rp = routeOf(n); for (let i = 1; i < rp.length; i++) { const a = rp[i - 1], b = rp[i], l = Math.hypot(b.x - a.x, b.z - a.z); for (let t = 0; t <= l; t += 0.25) if (Math.hypot(a.x + (b.x - a.x) * t / l - pose.pos.x, a.z + (b.z - a.z) * t / l - pose.pos.z) < (R.leadClear || 2)) return no('in her way'); } }
      }
      // the near edge of the picture: a trunk or a bush right before the lens (not for the shoulder of an over-the-shoulder)
      const fg = extra.ots && !R.otsRule ? 0 : foreground(pose, useSight ? sight : null, Math.min(R.fgReach, 0.5 * Math.hypot(pose.pos.x - subj.x, pose.pos.z - subj.z)), aspect);
      if (fg >= R.fgMax) return no(`foreground ${Math.round(fg * 100)}%`);
      // (fishing-rod-pose) the thing in her hands (a rod, a broom) across her head or a pole before the lens: not this lens
      if (SCRIPT && !relax && R.propOccluder && subj.prop && subj.prop.length && !extra.ots && subj.prop.some((sg) => propHides(pose, sg, subj.head, aspect, extra.near && type === 'INSERT' ? (extra.propNear || 0.5) : R.propNear || 1.6))) return no('held thing in the way'); // (a hands insert holds the rod: in it, never at the lens)
      // the stream: the lens itself in a thing (a box, a coop wall, the tree-house's hut: the sight rays start a little off
      // the lens and miss it). Always, even before a place's sight settles: a lens in a solid is a flat frame
      if (SCRIPT && R.lensClear && sight && !lensClear(pose)) return no('lens in a thing');
      if (banned.length && banned.some((b) => b.until > T && Math.hypot(b.x - pose.pos.x, b.y - pose.pos.y, b.z - pose.pos.z) < 0.6)) return no('thrown away');
      // the stream: the lines from the lens to her head and her hands clear at seeMin at least (a deck's railing, a hut's
      // wall, a roof between: the six body rays above weigh her body, this her face and hands)
      if (SCRIPT && R.seeMin && sight && subjId === 'nana' && !extra.ots && seeShare(pose.pos, subj) < R.seeMin) return no('sight lines');
      // the stream: a post, a trunk, a chair back between the lens and her covering more than coverMax of the picture
      const cover = SCRIPT && R.coverMax != null ? Math.max(coverOf(pose, subj, useSight), extra.spotCam && R.spotCoverReach ? coverOf(pose, subj, useSight, R.spotCoverReach) : 0) : 0;
      if (cover > (relax ? R.coverMax * 2.5 : R.coverPick != null ? R.coverPick : R.coverMax)) return no(`cover ${Math.round(cover * 100)}%`);
      // the stream: the house's walls and roofs a big mass before her (a wide picture half roof)
      const mass = SCRIPT && useSight && R.massMax && R.massMax[type] != null && subjId === 'nana' ? massOf(pose, subj) : 0;
      if (mass && mass > R.massMax[type] * (relax ? 1.5 : 1)) return no(`house ${Math.round(mass * 100)}%`);
      // an insert: the hands and the work themselves in sight (not only her body)
      if (type === 'INSERT' && !SCRIPT && !inside && sight && pose.focus && sight(pose.pos, pose.focus)) return no('hands hidden');
      out.push({ type, spec: extra.spec || spec, pose, share, cover, work: extra.work || null, subject: subjId, onto: extra.onto || null, side: extra.side || 0, spotCam: !!extra.spotCam, master: !!extra.master, lead: !!extra.lead,
        score: (extra.nearScore || 0) + (extra.master ? (R.masterBonus || 2) : 0) + (extra.lead ? (R.leadBonus || 1) : 0) - wAway * 0.5 + (turn >= R.angleMin ? 1 : 0) - repeatOf(type, pose.pos, n) - lost * 3 - blocked * 3 - fg * 2.5 - fragile * 2 - cover * 4 - mass * 2 - (extra.lift ? 0.3 : 0) + (extra.spotCam ? (R.spotCamBonus || 0.8) : 0) + rnd() * 0.6 });
    };
    if (type === 'OTS') {
      if (!g) return out;
      const far = opt.onto || (lastSpeaker === 'nana' ? g.id : 'nana'); // show the one who did not speak last (the next to speak)
      const sides = line ? [line.side] : (rnd() < 0.5 ? [1, -1] : [-1, 1]);
      const both = [far, far === 'nana' ? g.id : 'nana'];
      const ontos = cur && cur.type === 'OTS' ? both.filter(id => id !== cur.subject) : both; // a reverse shot turns to the other one
      // (visitors, the stream) only over the visitor's shoulder onto her (R.otsOntoNana), and only a frame that keeps the
      // over-the-shoulder rule (R.otsRule, frame.js otsCheck: the near head ≤ a quarter at one edge, her face clear on a third);
      // a few distances and offsets are tried
      // (the blocky big head: the lens well off to the side of the near one, a longer lens, so only its cheek and shoulder show at the edge)
      const variants = R.otsGrid ? R.otsGrid.back.flatMap(back => R.otsGrid.shoulder.flatMap(shoulder => R.otsGrid.fov.map(fov => ({ back, shoulder, fov })))) : [{}];
      for (const ontoId of (R.otsOntoNana ? ontos.filter(id => id === 'nana') : ontos)) for (const side of sides) for (const vr of variants) {
        const farP = personById(st, ontoId), nearP = ontoId === 'nana' ? g : n;
        const eye = R.otsRule && farP.head && nearP.head ? Math.max(farP.head.y, nearP.head.y) : null; // (the eye line at the speaker's eyes: her big head is the taller)
        const pose = otsPose({ ...spec, ...vr }, nearP, farP, side, { a: n, b: g }, { aspect, y: eye });
        if (R.otsRule) { const oc = otsCheck(pose, nearP, farP, aspect, R.otsRule); if (!oc.ok) { no(`ots: ${oc.why}`); continue; } }
        tryPose(pose, ontoId, { ots: true, onto: ontoId, side, skip: [nearP.id || 'nana'] });
      }
    } else if (type === 'TWO') {
      // the two-shot (visitors): her and the one she talks to, both faces three-quarter, the lens on the side of the line taken
      if (!g) return out;
      const sides = line ? [line.side] : (rnd() < 0.5 ? [1, -1] : [-1, 1]);
      for (const side of sides) for (const swing of [0, 15, -15, 30, -30]) for (const k of [1.3, 1.6]) {
        const pose = twoPose(spec, n, g, side, { aspect, swing, k });
        const tc = twoCheck(pose, n, g, aspect, R.twoRule || {}); if (!tc.ok) { no(`two: ${tc.why}`); continue; }
        tryPose(pose, 'nana', { skip: [g.id], two: true });
      }
    } else if (type === 'EST' && inside && st.room && !SCRIPT) {
      // the dollhouse: the whole room from its open corner, looking down
      const [x1, z1, x2, z2] = st.room, r = Math.hypot(x2 - x1, z2 - z1) / 2;
      const c = { x: (x1 + x2) / 2, y: n.y + 0.7, z: (z1 + z2) / 2 }, dist = r / Math.tan(deg(spec.fov) / 2) * 1.05;
      const az0 = st.openAz == null ? Math.PI / 4 : st.openAz;
      for (const da of [0, 12, -12, 24, -24, 36, -36]) tryPose(poseFor({ ...spec, pitch: R.indoorPitch.EST }, n, az0 + deg(da), { ...base, focus: c, dist, sx: 0 }), 'nana');
    } else {
      // the subject: Nana; in a talk scene a single may be of the guest (the one about to speak / the brain's focus)
      let subjId = 'nana';
      if (g && sc === 'talk' && (type === 'MED' || type === 'CLOSE') && (focus === g.id || (g.talking && !n.talking)) && !(cur && cur.subject === g.id && cur.type === type)) subjId = g.id;
      if (opt.subject) subjId = opt.subject;
      const subj = personById(st, subjId) || n;
      const fa = facingAz(subj.heading || 0);
      // (lying: her facing is her feet's way: the camera goes all round her, from higher up, onto her face on the pillow)
      const lie = SCRIPT && n.lying && subjId === 'nana' && R.lieYaw && type !== 'INSERT';
      const yawList = lie ? R.lieYaw : SCRIPT && inside && R.indoorYaw && R.indoorYaw[type] ? R.indoorYaw[type] : spec.yaw;
      if (lie && R.liePitch && R.liePitch[type] != null) spec = { ...spec, pitch: R.liePitch[type] };
      const yaws = yawList.flatMap(y => (y === 0 ? [0] : rnd() < 0.5 ? [y, -y] : [-y, y]));
      // (near shots 20/12) at work in place: the near shots are built from her body (near.js), not stood on the yaw list and
      // filtered: (a) the work shot (MED / CLOSE) her head whole with headroom, her hands and the work, from her front
      // three-quarter to her side; (b) the hands insert (INSERT) from her side / over her shoulder / above a table, her head out.
      // Indoors against a wall the free side first (a lens with room round it scores higher).
      // the stream sizes a shot by her (the share of the picture she fills), an insert by her hands and the work
      let o2 = {};
      if (SCRIPT && type === 'INSERT') {
        const hands = handsOf(subj), m = { x: 0, y: 0, z: 0 };
        for (const h of hands) { m.x += h.x / hands.length; m.y += h.y / hands.length; m.z += h.z / hands.length; }
        const w = workOf(subj, m, spec.work);
        o2 = { focus: { x: (m.x + w.x) / 2, y: (m.y + w.y) / 2, z: (m.z + w.z) / 2 }, dist: (spec.frame || 0.95) / (2 * Math.tan(deg(spec.fov) / 2)), sx: 0, work: w };
        // (follow-up 20/12) her torso in the hands shot too: the picture spans her chest down to the work (bent low over a bed:
        // a taller picture, the lens farther), aimed between them
        const IB = R.insertBody, b = subj.box, g0 = typeof st.groundAt === 'function' ? st.groundAt(m.x, m.z) : (subj.y || 0);
        // (only bent low over the ground: standing at the stove her chest is at her hands already, and her face stays out)
        if (IB && b && m.y - g0 < IB.lowHands) {
          const pl = plantsOf(subj, m, st), cy = b.min.y + IB.chestH * (b.max.y - b.min.y), lo = Math.min(w.y, pl.y, ...hands.map(h => h.y)), span = Math.max(spec.frame || 0.95, (cy - lo) * 1.45 + 0.25);
          o2.focus = { x: o2.focus.x * 0.7 + (b.min.x + b.max.x) / 2 * 0.3, y: (cy + lo) / 2, z: o2.focus.z * 0.7 + (b.min.z + b.max.z) / 2 * 0.3 };
          o2.dist = Math.max(IB.minM + 0.35, span / (2 * Math.tan(deg(spec.fov) / 2)));
          o2.pitch = Math.min(spec.pitch, IB.pitch); // (lower: from above, her head bent over her hands hides them)
        }
      } else if (SCRIPT && spec.fill) o2 = { dist: extentOf(subj) / (spec.fill * 2 * Math.tan(deg(spec.fov) / 2)) };
      // the stream: the home's own camera points for the spot she works at (home.json cams), tried first, scored higher
      if (SCRIPT && subjId === 'nana' && !n.moving && Array.isArray(st.spotCams)) {
        for (const cam of st.spotCams) {
          if (!cam || !cam.pos) continue;
          // asleep (the home's bed cams, stage-night): its 3/4 close is her sleeping face, its insert the cat at her feet;
          // both a CLOSE aimed where the home says (no hands to frame)
          const look = !!(n.lying && cam.look && (cam.shot === 'MED34' || cam.shot === 'INSERT'));
          if ((look ? 'CLOSE' : cam.shot === 'MED34' ? 'MED' : cam.shot) !== type) continue;
          const p = look ? lookPose(cam, spec, subj) : spotCamPose(type, spec, subj, cam, o2);
          // (near shots 20/12: at work the home's point keeps the near rule too: her head whole or out, her hands and the work in it)
          const nr = !look && nearOn(st, subjId, type) ? (type === 'INSERT' ? 'hands' : 'work') : null;
          if (p && nr && !nearSees({ ...p.pose, near: nr }, subj, st)) continue;
          if (p) tryPose(nr ? { ...p.pose, near: nr } : p.pose, subjId, { spotCam: true, look, spec: p.spec, ...(o2.work ? { work: o2.work } : {}) });
        }
      }
      // (the home's own camera points above come first, as before: the live home has none)
      if (nearOn(st, subjId, type)) {
        const entry = nearEntry(n.act), ga = typeof st.groundAt === 'function' ? st.groundAt : null;
        const built = type === 'INSERT' ? handShots(subj, { aspect, groundAt: ga, entry }) : workShots(subj, { aspect, type, groundAt: ga, entry, anchor: (s) => focusOf(spec, s) });
        const room = (p) => (sight && typeof sight.near === 'function' ? (sight.near(p, 0.45) ? -0.4 : 0) + (sight.near(p, 0.7) ? -0.4 : 0) : 0);
        for (const b of built) {
          const sp = { ...spec, fov: b.pose.fov, move: 'static', ...(b.top ? { hold: NEAR.hands.topHold } : {}) };
          tryPose(b.pose, subjId, { near: b.pose.near, spec: sp, work: b.work, nearScore: b.score + room(b.pose.pos), propNear: entry.propNear });
        }
        out.sort((a, b) => b.score - a.score);
        return out;
      }
      // round 7: the set's master wide (st.set: the kitchen) from inside the room over all its spots, panning with her
      if (SCRIPT && type === 'WIDE' && subjId === 'nana' && setOn(st)) {
        const focus = focusOf(spec, subj);
        for (const m of masterPoses(st, spec)) {
          const P = { ...m.pos }, sx = Math.abs(spec.third[0]) * leadSign(P, focus, subj.heading, 1), sy = spec.third[1];
          tryPose({ pos: P, target: aimAt(P, focus, sx, sy, spec.fov, aspect), fov: spec.fov, az: azOf(subj, P), focus, sx, sy }, subjId, { master: true });
        }
      }
      // round 7: a walk's lead wide: ahead of her route's end and aside, panning with her as she comes (never her back)
      if (SCRIPT && R.walkPlan && R.leadAt && type === 'WIDE' && subjId === 'nana' && n.moving && Array.isArray(n.path) && n.path.length && !setOn(st)) {
        const E = n.path[n.path.length - 1], dx = E.x - n.x, dz = E.z - n.z, L = Math.hypot(dx, dz);
        if (L > 1.5) {
          const ux = dx / L, uz = dz / L, focus = focusOf(spec, subj);
          for (const [a, b] of R.leadAt) for (const sg of rnd() < 0.5 ? [1, -1] : [-1, 1]) {
            const P = { x: E.x + ux * a - uz * b * sg, y: subj.y + (R.leadH || 1.7), z: E.z + uz * a + ux * b * sg };
            const sx = Math.abs(spec.third[0]) * leadSign(P, focus, subj.heading, 1), sy = spec.third[1];
            tryPose({ pos: P, target: aimAt(P, focus, sx, sy, spec.fov, aspect), fov: spec.fov, az: azOf(subj, P), focus, sx, sy }, subjId, { lead: true });
          }
        }
      }
      for (const y of yaws) {
        tryPose(poseFor(spec, subj, fa + deg(y), { ...base, ...o2 }), subjId, o2.work ? { work: o2.work } : {});
        // the stream outdoors: the same side from higher up, looking down over a fence or a bush
        if (SCRIPT && !inside && R.liftDeg && type !== 'INSERT') tryPose(poseFor({ ...spec, pitch: spec.pitch + R.liftDeg }, subj, fa + deg(y), { ...base, ...o2 }), subjId, { lift: true });
        // the stream: a medium shot also from lower (under her hat's brim: her hands over her work in the picture)
        if (SCRIPT && type === 'MED' && R.medLowDeg) tryPose(poseFor({ ...spec, pitch: spec.pitch - R.medLowDeg }, subj, fa + deg(y), { ...base, ...o2 }), subjId, { lift: true });
      }
    }
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  /** The weights of the next shot for this scene (0 = not allowed). */
  function weights(st, sc) {
    const M = MOODS[mood] || MOODS.calm, w = {};
    for (const id of Object.keys(S)) {
      let v = (I[sc] || I.idle)[id] || 0;
      v *= M.w[id] == null ? 1 : M.w[id];
      if (cur && id === cur.type && !(id === 'OTS' && guest)) v = 0;         // never the same shot twice in a row (but shot / reverse shot)
      if (cur && Math.abs(S[id].size - S[cur.type].size) > R.maxStep) v = 0; // no EST straight to CLOSE
      if ((id === 'OTS' || id === 'TWO') && !guest) v = 0;
      if (st.indoor && id === 'FOLLOW') v = 0;                                 // a room is small for a walk (and its walls sink only once she is in)
      const n = hist.slice(-3).filter(h => h === id).length;
      if (!(id === 'OTS' && sc === 'talk')) v /= 1 + 1.2 * n; // (shot / reverse shot repeats on purpose)
      if (focus && guest && focus === guest.id && (id === 'OTS' || id === 'CLOSE')) v *= 1.4;
      if (prefer && id === prefer && T - preferAt < PREFER_SEC) v *= PREFER_BOOST; // (only a shot the rules above already allow)
      w[id] = v;
    }
    return w;
  }

  /** Choose the next shot: weighted among the best three, then the next best while none has a clean angle. */
  function choose(st, sc, want = null, opt = {}) {
    if (want) { const c = candidates(want, st, sc, opt); return c.length ? c[0] : null; }
    const w = weights(st, sc), order = Object.keys(w).filter(k => w[k] > 0).sort((a, b) => w[b] - w[a]);
    const top = order.slice(0, 3), sum = top.reduce((s, k) => s + w[k], 0);
    let k = rnd() * sum, first = top[0];
    for (const id of top) { if ((k -= w[id]) < 0) { first = id; break; } }
    for (const id of [first, ...order.filter(x => x !== first)]) {
      const c = candidates(id, st, sc, opt);
      if (c.length) return c[0];
    }
    return null;
  }

  /** Put the camera on `c` now (a straight cut), with its hold. */
  function place(c, st, reason, kind = 'cut', extra = {}) {
    const spec = c.spec || S[c.type], M = MOODS[mood] || MOODS.calm;
    if (prefer && c.type === prefer) prefer = null;
    const subj = personById(st, c.subject) || st.nana;
    const short = !!extra.short;
    // a talk: shot / reverse shot at the pace of the lines (every shot but the establishing one holds talkHold)
    const talkScene = !!guest && !!guest.talkScene && c.type !== 'EST';
    const [mn, mx] = short ? R.shortHold : talkScene ? R.talkHold : spec.hold;
    const was = cur;
    const turn = was ? Math.round(angleDeg(azOf(subj, c.pose.pos), azOf(subj, was.pose.pos))) : null;
    if (was) {
      stats.lengths.push(T - was.at);
      if (T - lastCutT < stats.minGap) stats.minGap = T - lastCutT;
      // a cut before the min hold: only an event, a place / day change, an empty frame or the lab's force may do it
      if (T - was.at < was.holdMin - 1e-6 && kind === 'cut' && !/^(event:|exit-frame|hidden|place:|force)/.test(reason)) stats.earlyCuts++;
    }
    if ((st.nana.talking || (guest && guest.talking)) && reason !== 'start' && reason !== 'force') stats.cutsTalking++;
    stats.cuts++;
    stats.byType[c.type] = (stats.byType[c.type] || 0) + 1;
    // the script's log: the shot that ends (how long it held, its range, its longest back / hidden stretch), the bar
    const ended = was ? { held: r2(T - was.at), range: [was.holdMin, was.holdMax], back: r2(mon.backMax), hid: r2(mon.hidMax), share: r2(mon.shareMin), cover: r2(mon.coverMax), ...(was.type === 'INSERT' && mon.handsN ? { hands: r2(mon.handsOk / mon.handsN) } : {}), ...(was.type === 'MED' && mon.medN ? { medHands: r2(mon.medOk / mon.medN) } : {}), ...(was.spotCam ? { spotCam: true } : {}), ...(was.orbit && was.orbit.deg ? { orbit: Math.round(was.orbit.deg) } : {}), ...(mon.massMax ? { mass: r2(mon.massMax) } : {}), ...(mon.coverWalls ? { coverWalls: r2(mon.coverWalls) } : {}) } : {};
    let bar = null;
    if (SCRIPT && clock) { bar = clock.onBar ? (clock.real ? 'y' : 'v') : 'n'; if (clock.onBar) stats.onBar++; else stats.offBar++; }
    mon.backT = 0; mon.walkBackT = 0; mon.backMax = 0; mon.hidMax = 0; mon.shareMin = 1; mon.handsN = 0; mon.handsOk = 0; mon.coverMax = 0; mon.medN = 0; mon.medOk = 0; mon.massMax = 0; mon.coverWalls = 0;
    if (c.type === 'EST') lastEstT = T;
    lastOf[c.type] = { pos: { ...c.pose.pos }, at: T };
    const scr = SCRIPT ? (SCR[jobKind()] || SCR.idle) : null;
    // the script: hand work holds in the lower part of the range; every hold ends a bar before its max (the cut waits for a bar)
    const target = SCRIPT
      ? Math.max(mn, Math.min(mx - (clock ? clock.barSec : 4) - 0.5, mn + rnd() * (mx - mn) * (scr.holdK == null ? 1 : scr.holdK)))
      : short ? mn + rnd() * (mx - mn) : Math.min(mx, (mn + rnd() * (mx - mn)) * M.hold);
    cur = {
      type: c.type, spec, subject: c.subject, onto: c.onto, at: T, short, back: extra.back || null, spotCam: !!c.spotCam, coverAt: T + 0.5,
      holdMin: mn, holdMax: mx, holdTarget: target,
      pose: { pos: copy(c.pose.pos), target: copy(c.pose.target), fov: c.pose.fov, ...(c.pose.cutAt ? { cutAt: copy(c.pose.cutAt) } : {}), ...(c.pose.near ? { near: c.pose.near, focus: c.pose.focus } : {}) }, pose0: c.pose, drift: c.drift || null,
      master: !!c.master, lead: !!c.lead, beat: c.beat || null, sway: c.sway || null, world: c.world || null, pin: c.pin || null, backTo: c.world && was ? (was.world ? was.backTo : was.type) : null, walkFor: st.nana.moving ? moveAt : null,
      subjectPos: copy(subj), faceAz: facingAz(subj.heading || 0), trackOff: wrap(c.pose.az - facingAz(subj.heading || 0)), exitT: 0, hiddenT: 0, handsOut: 0, lookAt: T + 0.5, work: c.work || null,
    };
    if (cur.holdTarget < mn) cur.holdTarget = mn;
    lastCutT = T; noAngleLogged = false; due = null;
    hist.push(c.type); if (hist.length > 6) hist.shift();
    if (guest && !line && c.type !== 'OTS') { const s = lineSide(st.nana, guest, c.pose.pos); if (Math.abs(s) >= R.lineMinM) line = { id: guest.id, side: Math.sign(s) }; }
    if (guest && !line && c.type === 'OTS' && c.side) line = { id: guest.id, side: c.side };
    points = [];
    return entry({ from: was ? was.type : null, to: c.type, subject: c.subject, reason, transition: kind, turn, side: line ? line.side : 0,
      ...(SCRIPT ? { bar, act: st.nana.act || null, job: jobKind(), moving: !!st.nana.moving, ...ended, ...(c.master ? { master: true } : {}), ...(c.lead ? { lead: true } : {}), ...(c.world ? { world: c.world } : {}), ...(c.beat ? { beat: c.beat } : {}) } : {}), ...(extra.log || {}) });
  }

  /** The swing's / rocker's beat: the lens breathes up and down with her rhythm (cur.sway {amp m, period s}), a few cm, gently. */
  function swayLens(dt) {
    const s = cur.sway; if (!s || !(dt > 0)) return;
    const o = s.amp * Math.sin(2 * Math.PI * (T - cur.at) / s.period) * Math.min(1, (T - cur.at) / 3), d = o - (cur.swayY || 0);
    cur.swayY = o; cur.pose.pos = { ...cur.pose.pos, y: cur.pose.pos.y + d };
    if (cur.pose0 && cur.pose0.pos) cur.pose0 = { ...cur.pose0, pos: { ...cur.pose0.pos, y: cur.pose0.pos.y + d } };
  }
  /**
   * A held shot never freezes (R.holdDrift: a table per shot type, off with holdDrift:null): the lens turns a few degrees
   * round the picture's centre and goes a little in or out over the hold (rate = total / hold), eased in over 3 s. Each step
   * ahead is tested (the lens near a trunk / wall, the ground, a new shot's own limits): a blocked way stops it for the shot.
   */
  function holdDrift(st, dt, subj, spec) {
    const tb = R.holdDrift; if (!tb || !(dt > 0) || trans) return;
    const dc = tb[cur.world ? 'EST' : cur.type]; if (!dc) return;
    if (cur.orbit && (cur.orbit.on || cur.orbit.stuck)) return; // (the stream's own walk round her)
    const d = cur.hd || (cur.hd = { acc: 0, sign: stats.cuts % 2 ? 1 : -1, stuck: false, checkAt: 0 });
    if (d.stuck) return;
    const k = cur.world ? (cur.drift ? cur.drift.k : 1) : 1, deg = dc.deg * k, dol = (dc.dolly || 0) * k;
    if (d.acc > deg * 1.3 + 0.01) return;
    const hold = Math.max(cur.holdTarget || 0, 10), ramp = Math.min(1, (T - cur.at) / 3);
    const f = cur.world ? cur.pose.target : (cur.pose0.focus || focusOf(spec, subj)), c = { x: f.x, z: f.z };
    const step = d.sign * (deg / hold) * ramp * dt * Math.PI / 180, sc = 1 - d.sign * (dol / hold) * ramp * dt;
    const at = (P, n) => { const r = rotY(P, c, step * n); return { x: c.x + (r.x - c.x) * Math.pow(sc, n), y: r.y, z: c.z + (r.z - c.z) * Math.pow(sc, n) }; };
    if (T >= d.checkAt) { // (the way ahead, 2 s on, a few times a second)
      d.checkAt = T + 0.25;
      const ahead = at(cur.pose.pos, 2 / dt), pose = { ...cur.pose, pos: ahead };
      let bad = sight && typeof sight.near === 'function' && sight.near(ahead, 0.5);
      if (!bad && R.groundClear != null && typeof st.groundAt === 'function' && ahead.y < st.groundAt(ahead.x, ahead.z) + R.groundClear) bad = true;
      if (!bad && !cur.world && subj) bad = orbitTest(pose, subj, st) || bad;
      if (!bad && cur.pose.near && subj) bad = !nearSees(pose, subj, st); // (a near shot: the drift keeps its rule)
      if (bad) { d.stuck = true; return; }
    }
    d.acc += Math.abs(step) * 180 / Math.PI;
    const P = at(cur.pose.pos, 1);
    cur.pose.pos = P;
    if (cur.world) { if (cur.pose.cutAt) { cur.pose.cutAt.x = P.x; cur.pose.cutAt.z = P.z; } }
    else if (cur.pose0 && cur.pose0.pos) cur.pose0 = { ...cur.pose0, pos: at(cur.pose0.pos, 1) };
  }
  /**
   * (owner 20/12, live 18:46: mid-ride the rider and the dog left the frame, the camera lagging behind) On the dog's back
   * every shot (the FOLLOW, a wide, the ride's world beat) is a tracking shot: the lens rides with them (no lag in
   * position: it is placed from where they are NOW), at their side / front three-quarter (RIDE.rel from the running way, never
   * their backs), RIDE.dist off, the dog's back + ~1 m high; the aim leads them by RIDE.lead m in the running way (room
   * ahead); the way the lens swings round them follows their turns at a rate matched to the dog's speed. Checked 5 times a
   * second (now and RIDE.ahead s on): the lens in a thing, under the ground, the line to her hidden -> another side / distance
   * (a cut). The subject's screen box out of the frame for over RIDE.outSec -> a cut to a new angle.
   */
  const RIDE = { rel: [55, 105], relDefault: 80, dist: [3.4, 4.8], distDefault: 4.1, up: [0.35, 0.9], upDefault: 0.6, lead: 0.7, fov: [34, 44], ahead: 0.6, checkSec: 0.2, outSec: 0.5, room: 0.35 };
  let rideCut = null;
  /** The points that must stay in the frame on the ride: her box and the dog under her (its nose and tail along the run). */
  function ridePoints(n, u) {
    const out = [];
    const b = n.box; if (b) for (let k = 0; k < 8; k += 1) out.push({ x: k & 1 ? b.max.x : b.min.x, y: k & 2 ? b.max.y : b.min.y, z: k & 4 ? b.max.z : b.min.z });
    const m = n.mount || n; for (const s of [-0.55, 0.55]) out.push({ x: m.x + u.x * s, y: (m.y || 0) + 0.05, z: m.z + u.z * s });
    return out;
  }
  function rideTrack(st, dt) {
    const n = st.nana;
    if (!SCRIPT || !n.riding || cur.subject !== 'nana' || (cur.world && cur.world !== 'dogRide')) { if (cur) cur.rt = null; return false; }
    const b = n.box, C = b ? { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 } : { x: n.x, y: n.y + 0.7, z: n.z };
    const fresh = !cur.rt;
    const rt = cur.rt || (cur.rt = { vx: 0, vz: 0, last: null, u: null, outT: 0, checkAt: 0, cy: C.y });
    // the run's velocity (smoothed over ~0.2 s) and way; before it moves: the way of its path, else her heading
    if (rt.last && dt > 0) { const k = easeK(5, dt); rt.vx += ((C.x - rt.last.x) / dt - rt.vx) * k; rt.vz += ((C.z - rt.last.z) / dt - rt.vz) * k; }
    rt.last = { x: C.x, z: C.z };
    const speed = Math.hypot(rt.vx, rt.vz);
    let want = speed > 0.3 ? { x: rt.vx / speed, z: rt.vz / speed } : null;
    if (!want && Array.isArray(n.path) && n.path.length) { const q = n.path[0], l = Math.hypot(q.x - C.x, q.z - C.z); if (l > 0.2) want = { x: (q.x - C.x) / l, z: (q.z - C.z) / l }; }
    if (!want) want = forwardOf(n.walkHeading != null ? n.walkHeading : n.heading || 0);
    // the way the lens keeps: turned toward the run's way at a rate matched to its speed (a quick turn of a fast dog, quickly)
    if (!rt.u) rt.u = want;
    else { const a0 = Math.atan2(rt.u.z, rt.u.x), a1 = Math.atan2(want.z, want.x), a = a0 + wrap(a1 - a0) * easeK(Math.max(1.2, 0.9 * speed), dt); rt.u = { x: Math.cos(a), z: Math.sin(a) }; }
    rt.cy += (C.y - rt.cy) * easeK(3, dt); // (her height eased: the dog's bob is no shake of the picture)
    const u = rt.u, at = (o, Cn = C) => { const a = Math.atan2(u.z, u.x) + o.side * o.rel * Math.PI / 180; return { x: Cn.x + Math.cos(a) * o.dist, y: rt.cy + o.up, z: Cn.z + Math.sin(a) * o.dist }; };
    const aimOf = (Cn = C) => ({ x: Cn.x + u.x * RIDE.lead, y: rt.cy - 0.05, z: Cn.z + u.z * RIDE.lead });
    const bad = (o) => {
      const now = at(o), soon = (k) => at(o, { x: C.x + rt.vx * RIDE.ahead * k, z: C.z + rt.vz * RIDE.ahead * k });
      for (const P of [now, soon(0.5), soon(1)]) {
        if (typeof st.groundAt === 'function' && P.y < st.groundAt(P.x, P.z) + (R.groundClear != null ? R.groundClear : 0.3)) return 'ground';
        if (banned.some(q => q.until > T && Math.hypot(q.x - P.x, q.y - P.y, q.z - P.z) < 0.6)) return 'banned';
        if (sightOn(st) && typeof sight.near === 'function' && sight.near(P, RIDE.room)) return 'lens';
      }
      if (sightOn(st) && blockedShare(now, n, sight, [], ['nana']) > 0.34) return 'hidden';
      return null;
    };
    // the ways tried when the one held is bad: nearer / farther, the other side, more from the front, higher
    const tries = (o) => {
      const list = [o, { ...o, dist: RIDE.dist[0] }, { ...o, dist: RIDE.dist[1] }, { ...o, up: RIDE.up[1] }, { ...o, rel: RIDE.rel[0] }, { ...o, rel: RIDE.rel[1] }];
      return list.concat(list.map(q => ({ ...q, side: -q.side })));
    };
    if (fresh) {
      // the shot as picked: its side and distance kept within the ride's (never their backs, never a close-up)
      const P = cur.pose.pos, a = Math.atan2(P.z - C.z, P.x - C.x) - Math.atan2(u.z, u.x), r = wrap(a) * 180 / Math.PI;
      const o = { side: r < 0 ? -1 : 1, rel: Math.max(RIDE.rel[0], Math.min(RIDE.rel[1], Math.abs(r))), dist: Math.max(RIDE.dist[0], Math.min(RIDE.dist[1], Math.hypot(P.x - C.x, P.z - C.z))), up: Math.max(RIDE.up[0], Math.min(RIDE.up[1], P.y - C.y)) };
      rt.o = tries(o).find(q => !bad(q)) || tries({ ...o, rel: RIDE.relDefault, dist: RIDE.distDefault, up: RIDE.upDefault }).find(q => !bad(q)) || o;
      rt.goal = { ...rt.o }; rt.checkAt = T + RIDE.checkSec;
      cur.pose.fov = Math.max(RIDE.fov[0], Math.min(RIDE.fov[1], cur.pose.fov || 38));
    } else if (T >= rt.checkAt) {
      rt.checkAt = T + RIDE.checkSec;
      if (bad(rt.goal)) {
        const q = tries(rt.goal).find(o => !bad(o));
        if (q && q.side === rt.goal.side) rt.goal = q; // (the same side: eased there)
        else if (q) { rt.o = { ...q }; rt.goal = { ...q }; rideCutNow('ride-side', st); } // (the other side: a cut, never a sweep across their way)
      }
    }
    // eased toward the goal (a nearer / farther / higher way on the same side)
    const k = easeK(2, dt); for (const key of ['rel', 'dist', 'up']) rt.o[key] += (rt.goal[key] - rt.o[key]) * k;
    cur.pose.pos = at(rt.o); cur.pose.target = aimOf();
    // (the eased way itself near a thing between two checks: another way at once, a cut)
    if (!fresh && sightOn(st) && typeof sight.near === 'function' && sight.near(cur.pose.pos, 0.2)) {
      const q = tries(rt.goal).find(o => !bad(o));
      if (q) { rt.o = { ...q }; rt.goal = { ...q }; cur.pose.pos = at(rt.o); cur.pose.target = aimOf(); rideCutNow('ride-lens', st); }
    }
    if (cur.pose.cutAt) { cur.pose.cutAt.x = cur.pose.pos.x; cur.pose.cutAt.z = cur.pose.pos.z; }
    // out of the frame (any point of her or the dog) for over outSec: a new angle at once
    const pts = ridePoints(n, u), out = pts.some(p => { const s = project(cur.pose, p, aspect); return s.behind || Math.abs(s.x) > 1 || Math.abs(s.y) > 1; });
    rt.outT = out ? rt.outT + dt : 0;
    if (rt.outT > RIDE.outSec) {
      const o = { side: -rt.o.side, rel: RIDE.relDefault, dist: RIDE.dist[1], up: RIDE.upDefault };
      const q = tries(o).find(x => !bad(x)) || o; rt.o = { ...q }; rt.goal = { ...q }; rt.outT = 0;
      cur.pose.pos = at(rt.o); cur.pose.target = aimOf(); cur.pose.fov = RIDE.fov[1];
      stats.rideLost = (stats.rideLost || 0) + 1; rideCutNow('ride-lost', st);
    }
    return true;
  }
  /** A cut made by the ride's tracking (another side): logged and sent as a cut on this tick. */
  function rideCutNow(reason, st) {
    stats.rideCuts = (stats.rideCuts || 0) + 1; lastCutT = T;
    rideCut = entry({ from: cur.type, to: cur.type, subject: 'nana', reason, transition: 'cut' });
  }
  /** Keep the current shot's camera moving as its shot moves (pan, push, track). */
  function move(st, dt) {
    if (!cur) return;
    const spec = cur.spec || S[cur.type], subj = personById(st, cur.subject) || st.nana;
    if (cur.type === 'EST' && st.indoor && !SCRIPT) return; // the dollhouse frame stays on the room
    if (rideTrack(st, dt)) return; // (dog ride: every shot tracks the rider and the dog)
    swayLens(dt);
    holdDrift(st, dt, subj, spec); // (every held shot, a world beat too, moves a little: R.holdDrift)
    if (cur.world) return; // (a world beat holds its own frame: the chimney, the line, the night home's pictures)
    const held = T - cur.at;
    if (spec.move === 'pan') {
      const want = aimAt(cur.pose.pos, focusOf(spec, subj), cur.pose0.sx, cur.pose0.sy, spec.fov, aspect);
      cur.pose.target = lerp3(cur.pose.target, want, easeK(1.2, dt));
    } else if (spec.move === 'push') {
      const k = Math.min(1, held / Math.max(1, cur.holdTarget)) * (spec.push || 0), f = cur.pose0.focus;
      cur.pose.pos = lerp3(cur.pose0.pos, f, k);
      cur.pose.target = aimAt(cur.pose.pos, f, cur.pose0.sx, cur.pose0.sy, spec.fov, aspect);
    } else if (spec.move === 'track') {
      cur.faceAz += wrap(facingAz(subj.heading || 0) - cur.faceAz) * easeK(1.1, dt);
      const p = poseFor(spec, subj, cur.faceAz + cur.trackOff, { aspect, floor: R.camFloor, sx: 0 });
      const k = easeK(1 / (spec.lag || 0.5), dt);
      cur.pose.pos = lerp3(cur.pose.pos, p.pos, k);
      cur.pose.target = lerp3(cur.pose.target, p.target, k);
    }
    // the stream: a shot whose subject drifts to the edge turns with her (a slow pan, the camera stays), so the cut can wait
    // for its bar (a step to the table, her hands reaching out of an insert)
    if (SCRIPT && cur.type !== 'EST' && cur.type !== 'FOLLOW' && spec.move !== 'pan') {
      const fNow = cur.type === 'INSERT' ? midOf(handsOf(subj)) : focusOf(spec, subj), sp = project(cur.pose, fNow, aspect);
      if (sp.behind || Math.abs(sp.x) > 0.55 || Math.abs(sp.y) > 0.7) cur.reframe = true;
      if (cur.reframe) {
        const want = aimAt(cur.pose.pos, fNow, cur.pose0.sx, cur.pose0.sy, cur.pose.fov, aspect);
        cur.aimNow = lerp3(cur.aimNow || cur.pose.target, want, easeK(1.6, dt));
        cur.pose.target = cur.aimNow;
      }
    }
  }
  const midOf = ps => ps.reduce((m, p) => ({ x: m.x + p.x / ps.length, y: m.y + p.y / ps.length, z: m.z + p.z / ps.length }), { x: 0, y: 0, z: 0 });

  /**
   * The stream: she turns away during a medium or a wide shot: the camera walks round her (at most orbitSpeed °/s,
   * eased in and out) to her three-quarter front again (orbitGoal off her face), instead of holding her back and then
   * cutting. Each step ahead is tested as a new shot would be (the lens in a thing, under a slope, her hidden, a cover,
   * the house's mass, too far out of the house): a blocked way stops it (stuck), and the back rule cuts as before.
   */
  const rotY = (p, c, a) => { const dx = p.x - c.x, dz = p.z - c.z, cs = Math.cos(a), sn = Math.sin(a); return { x: c.x + dx * cs + dz * sn, y: p.y, z: c.z - dx * sn + dz * cs }; };
  // (each limit as a new shot's, or what the shot has now if it is over it already: the way round makes nothing worse)
  const orbitWhy = {};
  function orbitOK(pose, subj, st) {
    const w = orbitTest(pose, subj, st);
    if (w) orbitWhy[w] = (orbitWhy[w] || 0) + 1;
    return !w;
  }
  function orbitTest(pose, subj, st) {
    const useSight = sightOn(st), P = pose.pos, Q = cur.pose.pos;
    if (cur.pose.near && !nearSees({ ...pose, near: cur.pose.near }, subj, st, (k) => { orbitWhy['near:' + k] = (orbitWhy['near:' + k] || 0) + 1; return false; })) return 'near'; // (a near shot walks round her keeping its rule: her whole head, her hands and the work)
    if (R.groundClear != null && typeof st.groundAt === 'function' && P.y < st.groundAt(P.x, P.z) + R.groundClear) return 'ground';
    const out = X => (st.house ? Math.max(st.house.x0 - X.x, X.x - st.house.x1, st.house.z0 - X.z, X.z - st.house.z1, 0) : 0);
    if (st.indoor && st.house && R.indoorOut != null && out(P) > Math.max(R.indoorOut, out(Q) + 0.05)) return 'out';
    if (!useSight) return null;
    if (R.lensClear && !lensClear(pose, R.lensRoomMove || R.lensRoom || 0.15)) return 'lens'; // (a walk round her may pass a thing nearer than a new shot may stand)
    const spec = cur.spec || S[cur.type], lim = spec.size >= 2 ? R.blockMaxNear : R.blockMax;
    const b = blockedShare(P, subj, sight, [], ['nana']);
    if (b > lim && b > blockedShare(Q, subj, sight, [], ['nana'])) return 'hidden';
    if (R.coverMax != null) { const c = coverOf(pose, subj, true); if (c > R.coverMax && c > coverOf(cur.pose, subj, true) + 0.03) return 'cover'; }
    if (R.massMax && R.massMax[cur.type] != null) { const m = massOf(pose, subj); if (m > R.massMax[cur.type] && m > massOf(cur.pose, subj) + 0.03) return 'mass'; }
    return null;
  }
  /** The camera may still walk round her (a medium / wide shot, she stands, its way not found blocked): her back waits. */
  const orbitCan = n => !!R.orbitSpeed && !!cur && cur.subject === 'nana' && (cur.type === 'MED' || cur.type === 'WIDE') && !n.moving && !n.lying && !(cur.orbit && cur.orbit.stuck);
  /** The camera turned round her centre c by `a` (radians), `dy` higher, `k` times as far (on the ground), aimed as the shot aims. */
  function orbitPose(n, c, a, dy = 0, k = 1) {
    const spec = cur.spec || S[cur.type], P0 = rotY(cur.pose.pos, c, a), P = { x: c.x + (P0.x - c.x) * k, y: P0.y + dy, z: c.z + (P0.z - c.z) * k }, f = focusOf(spec, n);
    return { pos: P, target: aimAt(P, f, cur.pose0.sx || 0, cur.pose0.sy || 0, cur.pose.fov, aspect), fov: cur.pose.fov, focus: f };
  }
  // the ways round tried when the plain one is blocked: a little higher (over a bed, a fence, a crate), a little nearer
  // her or farther (inside or outside a post), both
  const ORBIT_WAYS = [[0, 1], [0.3, 1], [0.6, 1], [0, 0.78], [0, 1.25], [0.3, 0.78], [0.3, 1.25]];
  /** A clear way round her to her three-quarter front (from where the camera is now): { lift, rad } (m over now, × as far) or null. */
  function orbitWay(st, n, c, o, goal, dir) {
    const off = wrap(azOf(c, cur.pose.pos) - o.face), rem = dir * goal * Math.PI / 180 - off;
    const steps = Math.max(2, Math.min(6, Math.ceil(Math.abs(rem) / (12 * Math.PI / 180))));
    for (const [lift, rad] of ORBIT_WAYS) {
      if (lift > (R.orbitLift || 0.6) + 1e-6) continue;
      let ok = true;
      for (let i = 1; i <= steps && ok; i++) { const k = Math.min(1, 2 * i / steps); ok = orbitOK(orbitPose(n, c, rem * i / steps, lift * k, 1 + (rad - 1) * k), n, st); }
      if (ok) return { lift, rad };
    }
    return null;
  }
  function orbit(st, dt) {
    if (!R.orbitSpeed || !cur || cur.subject !== 'nana' || (cur.type !== 'MED' && cur.type !== 'WIDE') || trans || !(dt > 0)) return;
    const n = st.nana, o = cur.orbit || (cur.orbit = { on: false, v: 0, deg: 0, stuck: false, checkAt: 0, face: null });
    if (n.moving || n.lying) { o.on = false; o.v = 0; o.face = null; return; }
    // her facing, smoothed a little (a glance aside is no reason to move), and how fast it turns
    const fa = facingAz(n.heading || 0);
    o.rate = o.last == null ? 0 : o.rate + (Math.abs(wrap(fa - o.last)) / dt * 180 / Math.PI - o.rate) * easeK(4, dt); o.last = fa;
    o.face = o.face == null ? fa : o.face + wrap(fa - o.face) * easeK(R.orbitFaceRate || 4, dt);
    const c = n.box ? { x: (n.box.min.x + n.box.max.x) / 2, z: (n.box.min.z + n.box.max.z) / 2 } : { x: n.x, z: n.z };
    const camAz = azOf(c, cur.pose.pos), off = wrap(camAz - o.face), offD = Math.abs(off) / (Math.PI / 180);
    const [start, goal] = (R.orbitAt && R.orbitAt[cur.type]) || [60, 35];
    // (once her turn has settled: the smoothed facing near her own; the way round chosen then, the shorter one, and kept)
    if (!o.on && offD > start && T - cur.at > 0.5 && o.rate < 25 && T >= (o.retryAt || 0)) {
      // the way round chosen by a clear way: the near side first, else the far side (round through her front), each also
      // a little higher (over a bed, a fence, a crate); none clear: stuck as before (her back cut)
      const dir = Math.sign(off) || 1, way = orbitWay(st, n, c, o, goal, dir);
      if (way) { o.on = true; o.dir = dir; o.lift = 0; o.liftWant = way.lift; o.rad = 1; o.radWant = way.rad; o.stuck = false; o.checkAt = T + 0.25; stats.orbits++; }
      else { o.retryAt = T + 1; o.stuck = true; stats.orbitStops++; return; }
    }
    if (!o.on) return;
    // where to: her three-quarter front on the side the camera is on
    // (unwrapped: the way round through her front, also to the far side)
    const rem = o.dir * goal * Math.PI / 180 - off;
    const remD = rem / (Math.PI / 180);
    if (Math.abs(remD) < 2 && Math.abs(o.v) < 2) { o.on = false; o.v = 0; return; }
    // eased: the speed follows the way left (a slow start, a soft landing), at most orbitSpeed, changed at most orbitAcc a second
    const vMax = R.orbitSpeed, acc = R.orbitAcc || 12;
    const vWant = Math.max(-vMax, Math.min(vMax, remD * (R.orbitGain || 0.9)));
    o.v += Math.max(-acc * dt, Math.min(acc * dt, vWant - o.v));
    if (o.stuck) { o.v = 0; if (T < o.checkAt) return; o.stuck = false; } // (tried again a moment later: she may turn on)
    const step = o.v * dt * Math.PI / 180;
    // the way ahead (the next orbitLook degrees) tested a few times a second
    if (T >= o.checkAt) {
      o.checkAt = T + 0.25;
      const look = Math.sign(o.v || remD) * Math.min(Math.abs(remD), R.orbitLook || 12) * Math.PI / 180;
      if (!orbitOK(orbitPose(n, c, look, o.liftWant - o.lift, o.radWant / o.rad), n, st)) {
        // blocked ahead: another way round (higher, nearer, farther) from here, else stuck (tried again a moment later)
        const way = orbitWay(st, n, c, o, goal, o.dir);
        if (way && o.lift + way.lift <= (R.orbitLift || 0.6) + 1e-6 && o.rad * way.rad >= 0.7 && o.rad * way.rad <= 1.4) { o.liftWant = o.lift + way.lift; o.radWant = o.rad * way.rad; }
        else { o.stuck = true; o.v = 0; o.checkAt = T + 1; stats.orbitStops++; return; }
      }
    }
    // the way's radius eased (at most 0.3 m/s on the ground)
    if (Math.abs(o.radWant - o.rad) > 1e-4) {
      const R0 = Math.hypot(cur.pose.pos.x - c.x, cur.pose.pos.z - c.z) || 1, base = R0 / o.rad;
      const dr = Math.max(-0.3 * dt, Math.min(0.3 * dt, base * (o.radWant - o.rad))), k = (R0 + dr) / R0;
      o.rad = (R0 + dr) / base;
      const sc = (P) => ({ x: c.x + (P.x - c.x) * k, y: P.y, z: c.z + (P.z - c.z) * k });
      cur.pose.pos = sc(cur.pose.pos); if (cur.pose0 && cur.pose0.pos) cur.pose0 = { ...cur.pose0, pos: sc(cur.pose0.pos) };
      if (o.liftWant === o.lift) { const f = focusOf(cur.spec || S[cur.type], n); cur.pose.target = aimAt(cur.pose.pos, f, cur.pose0.sx || 0, cur.pose0.sy || 0, cur.pose.fov, aspect); cur.aimNow = null; }
    }
    // the small height change eased (at most 0.25 m/s)
    if (o.liftWant !== o.lift) {
      const dy = Math.max(-0.25 * dt, Math.min(0.25 * dt, o.liftWant - o.lift));
      o.lift += dy; cur.pose.pos = { ...cur.pose.pos, y: cur.pose.pos.y + dy };
      if (cur.pose0 && cur.pose0.pos) cur.pose0 = { ...cur.pose0, pos: { ...cur.pose0.pos, y: cur.pose0.pos.y + dy } };
      const f = focusOf(cur.spec || S[cur.type], n); cur.pose.target = aimAt(cur.pose.pos, f, cur.pose0.sx || 0, cur.pose0.sy || 0, cur.pose.fov, aspect); cur.aimNow = null;
    }
    cur.pose.pos = rotY(cur.pose.pos, c, step);
    if (cur.pose0 && cur.pose0.pos) cur.pose0 = { ...cur.pose0, pos: rotY(cur.pose0.pos, c, step) };
    if (cur.aimNow) cur.aimNow = rotY(cur.aimNow, c, step);
    cur.pose.target = rotY(cur.pose.target, c, step);
    o.deg += Math.abs(step) * 180 / Math.PI; stats.orbitDeg += Math.abs(step) * 180 / Math.PI;
  }

  /** Start the shot of a fade or black's middle (the new place / time / day opens wide). */
  function openingShot(st, sc) {
    const est = (!cur || cur.type !== 'EST' || trans) && (!SCRIPT || T - lastEstT >= (R.estAfterOpen || 60)); // (across a fade the same size is a new scene; a plain cut changes it; the stream: one establishing shot a minute at most)
    if (asleep(st)) { const c = sleepPick(st, sc); if (c) return c; }
    // (round 7: a new scene in a set (the kitchen) opens on its master wide)
    if (setOn(st)) { const m = candidates('WIDE', st, sc, {}).find(c => c.master); if (m) return m; }
    const wide = (est && choose(st, sc, 'EST')) || choose(st, sc, 'WIDE');
    if (wide || !SCRIPT) return wide || choose(st, sc, sc === 'walk' && !st.indoor ? 'FOLLOW' : 'MED') || choose(st, sc);
    // the stream (the first shot after a page load, a new place): a wide one, a little relaxed, before a near one
    relax = true; const w2 = choose(st, sc, 'WIDE') || choose(st, sc, 'EST'); relax = false;
    return w2 || choose(st, sc, sc === 'walk' && !st.indoor ? 'FOLLOW' : 'MED') || choose(st, sc);
  }

  function tick(st, dt = 0) {
    T += Math.max(0, dt);
    const n = st.nana;
    if (SCRIPT) readScript(st, dt);
    const g = findGuest(st);
    const guestChanged = (g ? g.id : null) !== (guest ? guest.id : null);
    guest = g;
    if (guestChanged) line = null;
    const sc = sceneOf(st, guest, focus, R);
    if (guest) guest.talkScene = sc === 'talk';
    const talking = !!(n.talking || (guest && guest.talking));
    let cutNow = false, row = null;

    // what changed since the last tick: cut points, place / time / day changes
    if (prev) {
      if (n.act !== prev.act) {
        if (n.act) point(`act-start:${n.act}`, T + R.cutDelay, { strong: !!prev.act });
        else point(`act-end:${prev.act}`, T + R.cutDelay);
      }
      if (n.moving !== prev.moving) point(n.moving ? 'move-start' : 'move-stop', T + (n.moving ? R.cutDelay : 0));
      if (n.talking && !prev.talking) { speechAt = T; lastSpeaker = 'nana'; }
      if (!n.talking && prev.talking) point('line-end', T + 0.2);
      const gt = !!(guest && guest.talking);
      if (gt && !prev.guestTalking) { speechAt = T; lastSpeaker = guest.id; }
      if (!gt && prev.guestTalking && !guestChanged) point('line-end', T + 0.2);
      if (guestChanged) point(guest ? 'guest-in' : 'guest-out', T, { strong: true });
      // a place / time change during a fade's dark half is the fade's own (its middle cut opens on the new scene); one
      // that comes right after a fade is no second fade: a place change is then a cut point, a time change nothing
      const inDark = trans && !trans.cut, justFaded = T - lastTransEnd < R.fadeGap;
      if (st.place !== prev.place) placeAt = T;
      if (st.day !== prev.day) wantTrans = inDark && trans.kind === 'black' ? null : { kind: 'black', reason: 'day' };
      else if (st.place !== prev.place && !(wantTrans && wantTrans.kind === 'black')) {
        if (inDark) { /* absorbed */ } else if (justFaded || trans) point(`place:${st.place}`, T + R.openSec, { strong: true, exit: true, keep: true }); // (once the dollhouse has opened)
        else wantTrans = { kind: 'fade', reason: `place:${st.place}` };
      } else if (st.phase !== prev.phase && SCRIPT) phaseDue = `phase:${st.phase}`; // (the stream: a dissolve on the bar to the new time of day)
      else if (st.phase !== prev.phase && !wantTrans && !inDark && !justFaded && !trans) wantTrans = { kind: 'fade', reason: `phase:${st.phase}` };
    }
    // a person coming into her home (within arriveM, not seen for arriveForget s): a surprise, shown at the next cut point
    if (autoGuest) for (const p of people(st)) {
      if (Math.hypot(p.x - n.x, p.z - n.z) > R.arriveM) continue;
      const last = seen.get(p.id);
      if (prev && (last === undefined || T - last > R.arriveForget)) api.event({ kind: 'guest', focus: p.id });
      seen.set(p.id, T);
    }
    prev = { act: n.act || null, moving: !!n.moving, talking: !!n.talking, guestTalking: !!(guest && guest.talking), place: st.place, phase: st.phase, day: st.day };

    // the first shot
    if (!cur) {
      const c = openingShot(st, sc);
      if (c) { row = place(c, st, 'start'); cutNow = true; }
      return output(row, cutNow);
    }

    // a fade or black in progress: the cut in its middle
    if (trans) {
      const k = T - trans.t0;
      if (!trans.cut && k >= trans.mid) {
        trans.cut = true;
        const c = openingShot(st, sc);
        if (c) { row = place(c, st, trans.reason, trans.kind, { log: { dur: r2(trans.end) } }); cutNow = true; }
      }
      if (k >= trans.end) { trans = null; lastTransEnd = T; }
      move(st, dt);
      return output(row, cutNow);
    }
    const gapOK = T - lastCutT >= R.minGap;
    const quiet = !talking && T - speechAt >= R.speechGuard;
    const pinned = !!(cur && cur.world && typeof cur.pin === 'function' && cur.pin()); // (the squabble's beat: a place change's fade waits for its end)
    if (wantTrans && gapOK && !talking && !pinned && !(SCRIPT && !fadeOnBar(wantTrans))) {
      const M = MOODS[mood] || MOODS.calm;
      if (wantTrans.kind === 'black') { const b = R.black; trans = { ...wantTrans, t0: T, mid: b.out + b.hold / 2, end: b.out + b.hold + b.in, outEnd: b.out, inStart: b.out + b.hold }; stats.blacks++; }
      else {
        let dur = Math.max(R.fade[0], Math.min(R.fade[1], M.fade));
        if (SCRIPT && clock.secsToBar <= dur / 2 + 0.05) dur = Math.max(1, 2 * clock.secsToBar); // the darkest point (the cut) on the bar
        trans = { ...wantTrans, t0: T, mid: dur / 2, end: dur, outEnd: dur / 2, inStart: dur / 2 }; stats.fades++;
      }
      wantTrans = null; events = []; points = [];
      move(st, dt);
      return output(null, false);
    }

    // the lab's "show me this shot": a cut now, whatever the rules say
    if (forced) {
      const c = choose(st, sc, forced);
      if (c) { row = place(c, st, 'force'); cutNow = true; }
      else row = entry({ from: cur.type, to: forced, reason: 'force: no clean angle', transition: 'none' });
      forced = null;
      move(st, dt);
      return output(row, cutNow);
    }

    const held = T - cur.at;
    // the subject out of the frame: a cut point (after a second of empty frame)
    const subj = personById(st, cur.subject) || n;
    const scr = project(cur.pose, focusOf(cur.spec || S[cur.type], subj), aspect);
    if (!cur.world && (scr.behind || Math.abs(scr.x) > 1.05 || Math.abs(scr.y) > 1.05)) cur.exitT += dt; else cur.exitT = 0;
    if (cur.exitT >= R.exitSec && !points.some(p => p.exit)) point('exit-frame', T, { exit: true, strong: true });
    // something came between the lens and her (she walked behind the cabin, a guest stepped in): like an empty frame
    if (T >= cur.lookAt && !cur.world) {
      const look = R.lookStep || 0.5;
      cur.lookAt = T + look;
      const hid = blockedShare(cur.pose.pos, subj, sightOn(st) ? sight : null, people(st).concat(cur.subject === 'nana' ? [] : [nanaAsPerson(st)]), [cur.subject, cur.type === 'OTS' ? (cur.subject === 'nana' ? (guest && guest.id) : 'nana') : '']);
      // (she walked into the lens: the camera at her head is a hidden picture too)
      const sh = subj.head, atHead = R.headClear != null && sh && Math.hypot(cur.pose.pos.x - sh.x, cur.pose.pos.y - sh.y, cur.pose.pos.z - sh.z) < (sh.r || 0.35) + R.headClear * 0.6;
      const atBody = R.bodyClear != null && boxDist(cur.pose.pos, subj) < R.bodyClear * 0.5;
      cur.hiddenT = hid > R.hiddenShare || atHead || atBody ? cur.hiddenT + look : 0;
      mon.hidMax = Math.max(mon.hidMax, cur.hiddenT);
      if (cur.hiddenT >= hidLim(st) && !points.some(p => p.exit)) point('hidden', T, { exit: true, strong: true });
    }
    points = points.filter(p => p.keep || T - p.at <= R.pointLife || p.at > T);
    const ready = points.find(p => p.at <= T) || null;

    if (SCRIPT) {
      measure(st, dt);
      scriptCut(st, sc, n, held, ready, quiet);
      if (pendingRow) { row = pendingRow; cutNow = !!pendingCut; pendingRow = null; pendingCut = false; }
      else orbit(st, dt);
      move(st, dt);
      if (rideCut) { if (!row) { row = rideCut; cutNow = true; } rideCut = null; } // (the ride's tracking cut to another side)
      return output(row, cutNow);
    }
    if (!locked && quiet && gapOK && T >= retryAt) {
      // 1. the short shot an event put in ends: back to the shot it left, from another angle
      if (cur.short && held >= cur.holdTarget) {
        const back = cur.back;
        const c = (back && back.scene === sc && I[sc][back.type] > 0 && choose(st, sc, back.type)) || choose(st, sc); // the scene moved on meanwhile: a fresh pick
        if (c) { row = place(c, st, 'insert-end'); cutNow = true; }
        else retryAt = T + R.retry;
      }
      // 2. a surprise: at the next cut point, or after eventWait at the latest
      if (!cutNow && events.length && !cur.short) {
        const ev = events[0], waited = T - ev.at;
        const take = (ready && held >= Math.min(cur.holdMin, R.minGap)) || waited >= R.eventWait || (ev.priority >= 3 && held >= cur.holdMin) || (ev.early && held >= (R.earlyHold || 2)); // (early: the night cat's answer: a cut after 2 s of the shot, not its min hold)
        if (take) {
          const c = eventShot(ev, st, sc);
          if (c) {
            row = place(c, st, `event:${ev.kind}`, 'cut', { short: true, back: { type: cur.type, scene: sc }, log: { wait: r2(waited), at: ready && waited < R.eventWait ? ready.reason : 'deadline' } });
            cutNow = true; stats.events++; stats.eventMaxWait = Math.max(stats.eventMaxWait, waited);
            lastEventCutT = T; lastEventPri = ev.priority; events.shift();
          } else retryAt = T + R.retry;
        }
      }
      // 3. the usual cut: a cut point once the shot has held long enough; or held far too long
      if (!cutNow && !cur.short) {
        const fits = (I[sc][cur.type] || 0) > 0 && !(cur.type === 'OTS' && !guest) && !(cur.subject !== 'nana' && !personById(st, cur.subject));
        const need = ready ? (ready.exit ? 0 : (ready.strong || !fits) ? cur.holdMin : cur.holdTarget) : Infinity;
        let reason = null;
        if (ready && held >= need) reason = ready.reason;
        else if (held >= cur.holdMax + R.pastMax) reason = 'hold-max';
        else if (!fits && held >= cur.holdMax) reason = `no-fit:${sc}`;
        if (reason) {
          const c = /^place:/.test(reason) ? openingShot(st, sc) : choose(st, sc); // a new place opens wide
          if (c) { row = place(c, st, reason); cutNow = true; }
          else { retryAt = T + R.retry; if (!noAngleLogged) row = entry({ from: cur.type, to: cur.type, subject: cur.subject, reason: `hold: no clean angle (${reason})`, transition: 'none' }); noAngleLogged = true; }
        }
      }
    }
    move(st, dt);
    return output(row, cutNow);
  }

  /* ── the stream's camera scripts ── */
  let pendingRow = null, pendingCut = false, relax = false;
  /** The music clock (st.beat = { pos: beats since the track began, bpm, playing }; none: a virtual 60 BPM clock), her job, the measures. */
  function readScript(st, dt) {
    const b = st.beat && st.beat.playing && st.beat.bpm > 0 ? st.beat : null;
    const pos = b ? b.pos : T, bpm = b ? b.bpm : 60, beats = R.barBeats || 4;
    const prev = beatPrev;
    beatPrev = pos;
    const wrapBack = prev != null && pos < prev - 0.5; // the track looped or changed: a new first bar
    const frac = ((pos % beats) + beats) % beats;
    clock = {
      real: !!b, bpm, barSec: beats * 60 / bpm, secsToBar: (beats - frac) * 60 / bpm,
      bar: prev != null && (wrapBack || Math.floor(pos / beats) !== Math.floor(prev / beats)),
      beat: prev != null && (wrapBack || Math.floor(pos) !== Math.floor(prev)),
      onBar: frac <= 0.25 || beats - frac <= 0.05,
    };
    const n = st.nana;
    // (the weather turns: a dissolve on the bar to the high wide of the farm, as a new time of day)
    if (st.weather && lastWeather && st.weather !== lastWeather && !phaseDue) phaseDue = `weather:${st.weather}`;
    if (st.weather) lastWeather = st.weather;
    if (n.moving) { if (stopAt !== Infinity) moveAt = T; stopAt = Infinity; } else if (stopAt === Infinity) stopAt = T;
    if (!n.moving) { // (walking past spots is no job)
      const k = kindOf(n.act, st.spot, kindCand ? kindCand.kind : kind);
      if (kind == null) kind = k;
      else if (k && k !== kind) {
        if (!kindCand || kindCand.kind !== k) kindCand = { kind: k, since: T };
        else if (T - kindCand.since >= (JOBS.settleSec || 12)) { kind = k; kindCand = null; jobOpen = true; }
      } else kindCand = null;
    }
    // her back to the lens during hand work (the camera more than backDeg round from her facing)
    if (cur && cur.type !== 'FOLLOW' && !cur.world) {
      const back = angleDeg(azOf(n, cur.pose.pos), facingAz(n.heading || 0)) > (cur.type === 'MED' && R.medSideDeg ? R.medSideDeg : (R.backDeg || 120)); // (a medium shot from her side: her big head's hair only)
      mon.backT = back && !n.moving && !n.lying && n.act ? mon.backT + dt : 0; // (any work in place, not only hand work)
      mon.backMax = Math.max(mon.backMax, mon.backT);
    }
    // she walks away from the lens (the camera more than walkBackDeg behind her way), any shot
    if (cur && R.walkBackSec && cur.type !== 'EST' && !cur.world && !(cur.master && setOn(st))) { // (the master of a set: a few steps in the room) // (the establishing shot: she walks away small in the whole yard, no back of her)
      const wb = n.moving && angleDeg(azOf(n, cur.pose.pos), facingAz(n.walkHeading != null ? n.walkHeading : n.heading || 0)) > (R.walkBackDeg || 135);
      mon.walkBackT = wb ? (mon.walkBackT || 0) + dt : 0;
    }
  }
  /** A fade waits for its middle to fall on a bar (a place or a new day that would wait too long goes at once). */
  function fadeOnBar(w) {
    if (w.kind === 'black') return true;
    return clock.secsToBar <= Math.max(R.fade[0], Math.min(R.fade[1], (MOODS[mood] || MOODS.calm).fade)) / 2 + 0.05;
  }
  /** Round 7: hidden this long cuts (the set's master: she passes behind a chair as she walks, the pan follows her). */
  function hidLim(st) { return SCRIPT && cur && cur.master && setOn(st) ? (R.masterHidSec || 1) : R.hiddenSec; }
  /** The stream's measures each frame: her share of the picture, an insert's hands and work in sight (stats.share, stats.insert). */
  function measure(st, dt) {
    if (!cur || cur.subject !== 'nana' || cur.world) return;
    const subj = st.nana, sh = shareOf(cur.pose, subj, aspect), min = R.minShare && R.minShare[cur.type];
    const q = stats.share[cur.type] || (stats.share[cur.type] = { n: 0, low: 0 });
    q.n++; if (min != null && sh < min) q.low++;
    mon.shareMin = Math.min(mon.shareMin, sh);
    if (cur.type === 'INSERT') {
      const ok = insertSees(cur.pose, subj, st, null);
      stats.insert.n++; mon.handsN++; if (ok) { stats.insert.ok++; mon.handsOk++; }
      cur.handsOut = ok ? 0 : cur.handsOut + dt; // (her hands left the picture: a cut, as an empty frame)
    }
    if (cur.type === 'MED' && subj.hands && subj.hands.length) {
      const ok = cur.pose.near ? nearSees(cur.pose, subj, st) : medSees(cur.pose, subj, R.headHideK, st); mon.medN++; stats.med.n++; if (ok) { mon.medOk++; stats.med.ok++; }
      cur.handsOut = ok || !R.medHands ? 0 : cur.handsOut + dt; // (her hat over her hands: her face only, a cut as an insert's lost hands)
    }
    // the picture covered near the lens (a post the pan swung onto): measured twice a second
    if (R.coverMax != null && T >= cur.coverAt) {
      cur.coverAt = T + 0.5;
      const cv = coverOf(cur.pose, subj, sightOn(st));
      mon.coverMax = Math.max(mon.coverMax, cv); stats.cover.n++; if (cv > R.coverMax) stats.cover.over++;
      cur.coverT = cv > R.coverMax ? (cur.coverT || 0) + 0.5 : 0;
      // (QA: how much of it is the house's walls and roofs: the cut log's coverWalls)
      if (cv > R.coverMax && sight && typeof sight.walls === 'function') { const f = cur.pose.focus || subj, d = Math.hypot(f.x - cur.pose.pos.x, f.y - cur.pose.pos.y, f.z - cur.pose.pos.z); mon.coverWalls = Math.max(mon.coverWalls || 0, coverShare(cur.pose, { seg: sight.walls }, Math.min(R.fgReach || 10, R.coverFar != null ? Math.max(0.6 * d, Math.min(0.85 * d, d - R.coverFar)) : 0.6 * d), aspect, 8, 5, subj.y || 0)); }
      cur.coverHeavy = cv >= (R.coverHeavy || 0.4) ? (cur.coverHeavy || 0) + 0.5 : 0; // (the lens behind a wall, in a roof: no picture)
      // (the house's mass in a wide picture: a pan onto the roof, an orbit; a little more than at the pick, for a while)
      const mm = R.massMax && R.massMax[cur.type];
      if (mm != null && sightOn(st)) { const ms = massOf(cur.pose, subj); mon.massMax = Math.max(mon.massMax || 0, ms); stats.mass.n++; if (ms > mm + 0.1) stats.mass.over++; cur.massT = ms > mm + 0.1 ? (cur.massT || 0) + 0.5 : 0; }
    }
  }
  /** The next shot of the script of her job (`want` first: a job's opening, an event's shot), within the cut rules. */
  const nightKeys = []; let lastNightCloseT = -Infinity, lastHighT = -Infinity, overviewDue = 0;
  /** Asleep in bed (st.nightFrames: she lies, still): the NIGHT HOME, not her face. ~70 % the home's own pictures (the house
   * with its lit windows, the high farm view, the sky, the yard, the coop, the pond, the well, rain on the roof; 30–60 s, a
   * slow glide, dissolves), ~20 % the bedroom wide (she is small in it), ≤ 10 % a short close (her face, 10–15 s, ≥ sleepCloseGap
   * apart); never two bedroom shots in a row; never a medium shot or an insert (the blanket) while she sleeps. */
  function asleep(st) { const n = st.nana; return SCRIPT && !!n.lying && !n.moving && Array.isArray(st.nightFrames) && st.nightFrames.length > 0; }
  function sleepPick(st, sc) {
    const frames = (onlyHigh = false) => {
      const ok = f => !(cur && cur.world === f.key); // (never the same picture twice in a row)
      let fs = onlyHigh ? st.nightFrames.filter(f => f.high && ok(f)) : st.nightFrames.filter(f => !f.high && !nightKeys.includes(f.key) && ok(f)).sort(() => rnd() - 0.5); // (none of the last three again)
      if (!fs.length && !onlyHigh) fs = st.nightFrames.filter(ok);
      for (const f of fs) { const c = frameShot(st, f); if (c) { nightKeys.push(f.key); if (nightKeys.length > 3) nightKeys.shift(); return c; } }
      return null;
    };
    // (the bedroom wide: from high in the room, 2.6–4.2 m off, she small in her bed, the lens in the house and her in sight)
    const wide = () => {
      const n = st.nana, b = n.box, c0 = b ? { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 } : { x: n.x, y: (n.y || 0) + 0.3, z: n.z };
      const pts = [c0, ...(n.head ? [n.head] : [])];
      return frameShot(st, { key: 'bedroom', at: c0, look: c0, pts, dist: [2.6, 4.2], heights: [1.6, 1.95], fov: 50, hold: [20, 35], sy: 0.08 })
        || candidates('WIDE', st, sc, { spec: { ...S.WIDE, hold: [20, 35] } })[0] || null;
    };
    const close = () => { const c = candidates('CLOSE', st, sc, { spec: { ...S.CLOSE, hold: [10, 15] } })[0]; if (c) lastNightCloseT = T; return c || null; };
    const inRoom = cur && (cur.world === 'bedroom' || (!cur.world && cur.subject === 'nana'));
    const r = rnd(), closeOk = T - lastNightCloseT > (R.sleepCloseGap || 240);
    // (the high farm view: R.nightHighP of the night pictures, whatever else; the rest as before)
    const hiP = R.nightHighP == null ? 0.4 : R.nightHighP, hi = rnd() < hiP && st.nightFrames.some(f => f.high);
    const order = hi ? [() => frames(true), frames, wide] : inRoom ? [frames] : r < 0.7 ? [frames, wide] : r < 0.9 || !closeOk ? [wide, frames] : [close, wide, frames];
    for (const f of order) { const c = f(); if (c) return c; }
    return null;
  }
  /** The game's high wide of the whole farm (st.highFrame) for the day: to open a job / a part of the day / a weather change,
   * a walk between places, a lull; 15–25 s; never while she works with her hands or talks, ≥ highEvery apart. */
  function highPick(st, force = false) {
    const n = st.nana, fr = st.highFrame;
    if (!SCRIPT || !fr || n.talking || n.lying || n.riding || (!n.moving && HAND_ACTS.includes(n.act))) return null; // (on the dog: the tracking shot, never the high one)
    if (!force && T - lastHighT < (R.highEvery || 150)) return null;
    // (by day only round her outside: she readable in it, the yard round her; never the house's roof over the frame)
    if (st.indoor) return null;
    // (every R.overviewEvery s a natural moment gets the WHOLE farm from high and far, 20–30 s, her small but findable in it; else the high round her)
    if (st.overviewFrame && R.overviewEvery && T >= overviewDue) {
      const o = frameShot(st, st.overviewFrame);
      if (o) { lastHighT = T; overviewDue = T + R.overviewEvery[0] + rnd() * (R.overviewEvery[1] - R.overviewEvery[0]); stats.overviews = (stats.overviews || 0) + 1; return o; }
    }
    const c = frameShot(st, highOnHer(n));
    if (c) lastHighT = T;
    return c;
  }
  function scriptPick(st, sc, want) {
    if (asleep(st)) return sleepPick(st, sc);
    // the high farm view: a job's or a time of day's opening (an establishing shot asked), a long walk outside, a lull
    if (want === 'EST' || (sc === 'walk' && !st.indoor && Array.isArray(st.nana.path) && routeLen(st.nana) > (R.highWalkM || 8)) || (kind === 'idle' && !st.nana.act)) {
      const c = highPick(st); if (c) return c;
    }
    // round 7: in a set (the kitchen) while she moves between its spots or has not settled at one: its master wide
    if (setOn(st) && (roaming(st) || want === 'WIDE')) { const m = candidates('WIDE', st, sc, {}).find(c => c.master); if (m) return m; }
    if (sc === 'walk' && R.walkPlan) return (want && choose(st, sc, want)) || choose(st, sc, 'WIDE') || choose(st, sc);
    if (sc === 'walk' || sc === 'talk') return (want && choose(st, sc, want)) || choose(st, sc);
    const scr = SCR[kind] || SCR.idle, order = [], n = st.nana;
    // an insert only on hand work going on (her hands and the thing she works on); else the medium shot of her
    const handWork = !n.moving && HAND_ACTS.includes(n.act);
    if (want) order.push([want === 'INSERT' && !handWork ? 'MED' : want, -1]);
    if (prefer && T - preferAt < 90) { // the brain's beat hint, mapped to the script's shots (hand work: never two shots without the hands)
      const p = prefer === 'CLOSE' ? (handWork ? 'INSERT' : 'MED') : prefer === 'OTS' ? 'MED' : prefer === 'FOLLOW' ? null : prefer;
      if (p && !(scr.hands && p !== 'INSERT' && cur && cur.type !== 'INSERT')) order.push([p, -1]);
    }
    // (the swing / rocker: its beat table first, in turn (scripts.js `beats`); none clean: the plain cycle below)
    if (scr.beats && R.beats !== false && want !== 'EST' && !n.moving) {
      for (let i = 0; i < scr.beats.length; i++) {
        const bi = (beatIdx + i) % scr.beats.length, b = scr.beats[bi];
        if (cur && cur.beat === b.key) continue;
        const c = candidates(b.type, st, sc, { spec: { ...S[b.type], ...b.spec } });
        if (c.length) { beatIdx = bi + 1; c[0].beat = b.key; c[0].sway = b.sway || null; return c[0]; }
      }
    }
    scr.cycle.forEach((_, i) => { const j = (cycleIdx + i) % scr.cycle.length; order.push([scr.cycle[j], j]); });
    order.push(['WIDE', -1], ['MED', -1], ['EST', -1]);
    const tried = new Set();
    for (const [type, j] of order) {
      if (tried.has(type)) continue;
      tried.add(type);
      if (!S[type] || (cur && type === cur.type)) continue;
      if (cur && Math.abs(S[type].size - S[cur.type].size) > R.maxStep) continue;
      if (st.indoor && type === 'FOLLOW') continue;
      if (type === 'INSERT' && !handWork) continue;
      // the establishing shot: to open a job or a time of day (not a minute after the last one), else once in estEvery
      if (type === 'EST' && (hist.slice(-2).includes('EST') || T - lastEstT < (j < 0 && want === 'EST' ? (R.estAfterOpen || 60) : (R.estEvery || 240)))) continue;
      const spec = type === 'INSERT' && scr.insert ? { ...S.INSERT, ...scr.insert } : S[type];
      const c = candidates(type, st, sc, { spec });
      if (!c.length) continue;
      if (j >= 0) cycleIdx = j + 1;
      if (prefer && type === prefer) prefer = null;
      return c[0];
    }
    return null;
  }
  /** A world state starts (the chimney smokes, the washing on the line, a snowman): a wide picture of her home that holds it. */
  function worldShot(st, sc, point) {
    for (const type of ['EST', 'WIDE']) {
      if (cur && type === cur.type && cur.include) continue;
      const c = candidates(type, st, sc, { include: point });
      if (c.length) { c[0].include = point; return c[0]; }
    }
    return null;
  }
  /** The script's cut: decide (a hard reason, an event, a new job, the hold), then cut on the next bar (a hard one on the next beat). */
  function scriptCut(st, sc, n, held, ready, quiet) {
    // (camera-solids 20/12) the lens in a thing NOW (an orbit, a drift, a follow, a world picture carried it there; the
    // tree-house's hut): a cut at once, that place thrown away; checked twice a second, every kind of shot
    if (SCRIPT && sight && typeof sight.near === 'function' && T >= lensAt) {
      lensAt = T + 0.5;
      if (sight.near(cur.pose.pos, 0.5 * (R.lensRoom || 0.15)) && T - lastCutT >= 0.5 && !(due && due.reason === 'lens-in')) {
        banned.push({ x: cur.pose.pos.x, y: cur.pose.pos.y, z: cur.pose.pos.z, until: T + 120 }); stats.lensIn = (stats.lensIn || 0) + 1;
        due = { reason: 'lens-in', hard: true, now: true, want: 'WIDE', safe: true }; retryAt = 0;
      }
    }
    if (locked || T < retryAt) return;
    // (a pinned world beat, the cat-and-dog squabble: held for its whole length; only the lens in a thing cuts it)
    if (cur.world && typeof cur.pin === 'function' && cur.pin() && !(due && due.reason === 'lens-in')) { stats.pinned = (stats.pinned || 0) + 1; return; }
    // a hard reason (a new place, an empty frame, a hidden shot, her back) overrides a soft cut that waits for its bar
    const pl = points.find(p => /^place:/.test(p.reason) && p.at <= T);
    // she walks at the lens (her way passes it within the next walkInM metres, or she is at it): a cut at once, off the bar
    // if need be (never the lens in her)
    if (R.walkInM && cur.type !== 'FOLLOW' && cur.subject === 'nana' && !cur.world) {
      const P = cur.pose.pos, room = (R.bodyClear || 0.45) + 0.35;
      const at = boxDist(P, n) < (R.bodyClear || 0.45) * 0.8;
      const coming = n.moving && Array.isArray(n.path) && P.y < n.y + (n.height || 1.5) + 0.3 && pathPoints(n, R.walkInM, 0.25).some(q => Math.hypot(q.x - P.x, q.z - P.z) < room);
      if ((at || coming) && T - lastCutT >= 1 && !(due && due.reason === 'walk-in')) due = { reason: 'walk-in', hard: true, now: true, want: 'WIDE' };
    }
    // the lens close behind her head (she turned or walked past it): a cut at once; she walks away from the lens longer
    // than walkBackSec: a cut on the next beat (a walk away is fine for a moment)
    // round 7: a walk starts: the shot on is checked against her route (she would walk away from it before its end:
    // a cut on the bar to a shot planned from the route, the lead wide)
    if (SCRIPT && R.walkPlan && n.moving && cur.walkFor !== moveAt && T - moveAt >= (R.cutDelay || 0.3) && !cur.world) {
      cur.walkFor = moveAt;
      if (cur.subject === 'nana' && cur.type !== 'FOLLOW' && cur.type !== 'EST' && !(cur.master && setOn(st)) && Array.isArray(n.path) && n.path.length
        && walkAway(cur.pose.pos, n).early > (R.walkAwayEarly == null ? 1 : R.walkAwayEarly) && !(due && due.hard)) due = { reason: 'walk-plan', hard: true, barOnly: true, want: 'WIDE' };
    }
    if (cur.subject === 'nana' && cur.pose.near && n.moving && !(due && due.now)) due = { reason: 'near-walk', hard: true, now: true, want: 'WIDE' }; // (a near shot of her work: she gets up and walks off, the wide at once)
    if (cur.subject === 'nana' && T - lastCutT >= 1 && !cur.world) {
      const bh = behindHead(cur.pose.pos, n);
      if (bh && !(due && due.now)) due = { reason: 'behind-head', hard: true, now: true, want: 'WIDE' };
      if (R.walkBackSec && mon.walkBackT >= R.walkBackSec && !(due && due.hard)) due = { reason: 'walk-away', hard: true, want: 'WIDE' };
    }
    // (round 7: the set's master holds through a chair across her while she walks, her back a moment at the sink; the
    // establishing shot holds her back a while: she is small in it)
    const mst = cur.master && setOn(st);
    const covLim = mst ? (R.masterCoverSec || 3) : (R.coverSec || 1);
    const backLim = orbitCan(n) ? (R.orbitBackSec || 6) : cur.type === 'EST' && R.estBackSec ? R.estBackSec : mst ? (R.masterBackSec || 2) : (R.backSec || 1);
    const hard = pl ? pl.reason : cur.exitT >= R.exitSec ? 'exit-frame' : cur.handsOut >= (R.handsOutSec || 1.5) ? 'hands-out' : cur.hiddenT >= hidLim(st) ? 'hidden' : (cur.coverHeavy || 0) >= 0.5 ? 'hidden:cover' : (cur.coverT || 0) >= covLim || (cur.massT || 0) >= 2 * (R.coverSec || 1) ? 'covered' : mon.backT >= backLim ? 'back' : null;
    // (her back and a new place wait for the bar: one bar is under 5 s; a hidden or empty picture takes the next beat)
    // (a hidden or empty picture: she moves round among things; the wide shot of her (lifted over them) holds best)
    // (a hidden or empty picture overrides a hard cut that waits for its bar: never a hidden shot over ~2 s)
    // (her back waiting for its bar while the camera walks round her again: no cut)
    if (due && due.reason === 'back' && !hard && orbitCan(n)) due = null;
    // she has lain down to sleep under a medium shot, an insert or a long close (picked while she got into bed): to the
    // night home on the next bar (never the blanket held)
    if (!hard && !(due && due.hard) && asleep(st) && !cur.world && (cur.type === 'MED' || cur.type === 'INSERT' || (cur.type === 'CLOSE' && cur.holdMax > 16)) && T - lastCutT >= 2) due = { reason: 'asleep', hard: true, barOnly: true, dissolve: R.dissolve || 1.5 };
    if (hard && !(due && due.now) && (!(due && due.hard) || (due.barOnly && /^(hidden|exit-frame)/.test(hard)))) due = { reason: hard, hard: true, open: !!pl, barOnly: hard === 'back' || hard === 'hands-out' || hard === 'covered' || !!pl, want: hard === 'hands-out' ? (cur.type === 'MED' ? (!n.moving && HAND_ACTS.includes(n.act) ? 'INSERT' : 'WIDE') : 'MED') : /^(hidden|exit-frame)/.test(hard) && cur.type !== 'WIDE' ? 'WIDE' : null };
    if (!due) {
      if (events.length) {
        const ev = events.shift();
        if (ev.kind === 'world' && ev.frame) { due = { reason: 'event:world', barOnly: true, hard: true, frame: ev.frame, include: ev.point || null, want: 'EST', ...(ev.now ? { now: true } : {}) }; stats.events++; lastEventCutT = T; lastEventPri = ev.priority; }
        else if (ev.kind === 'world' && ev.point) { due = { reason: 'event:world', barOnly: true, hard: true, want: 'EST', include: ev.point }; stats.events++; lastEventCutT = T; lastEventPri = ev.priority; }
        else if (!(cur.type === 'MED' && ev.kind === 'chat')) { due = { reason: `event:${ev.kind}`, hard: true, barOnly: true, want: n.moving ? 'WIDE' : 'MED' }; stats.events++; lastEventCutT = T; lastEventPri = ev.priority; }
      } else if (phaseDue && held >= Math.min(cur.holdMin, 8)) { due = { reason: phaseDue, want: 'EST', dissolve: R.phaseDissolve || 2 }; phaseDue = null; }
      else if (jobOpen && mst) jobOpen = false; // (round 7: a new job in the same set: the master goes on)
      else if (jobOpen && held >= cur.holdMin) { due = { reason: `job:${kind}`, want: setOn(st) && roaming(st) ? 'WIDE' : (SCR[kind] || SCR.idle).open, job: true }; }
      else if (mst && !n.moving && n.act && T - stopAt >= (R.setSettle || 6) && held >= (R.masterMin || 10) && T >= (cur.settleRetry || 0)) due = { reason: 'set:settle', settle: true }; // (she stays at a spot: its own shots)
      else {
        const fits = (I[sc][cur.type] || 0) > 0;
        const need = ready && (ready.strong || !fits) ? cur.holdMin : !fits ? cur.holdMin : cur.holdTarget;
        if (held >= need) due = { reason: ready && held >= need && (ready.strong || !fits) ? ready.reason : !fits ? `no-fit:${sc}` : 'hold' };
        else if (held >= cur.holdMax - clock.barSec - 0.2) due = { reason: 'hold-max' };
        // (the master holds while she roams the set, to its max)
        if (due && mst && roaming(st) && held < cur.holdMax - clock.barSec - 0.2) due = null;
        // (a world beat ends: back to the shot it left)
        if (due && cur.world && cur.backTo) due.want = cur.backTo;
      }
    }
    // she leaves (a walk starts) while the shot is one that cannot follow (her hands, her upper body): cut on the next bar
    if (!due && ready && ready.reason === 'move-start' && !((I[sc][cur.type] || 0) > 0)) due = { reason: 'walk-off' };
    // an empty or hidden picture does not wait for the end of her line (a line is a subtitle; a wall is no picture)
    if (!due || (!quiet && !(due.hard && (due.now || /^(hidden|exit-frame|back|hands-out|covered|walk-in|behind-head|walk-away)/.test(due.reason))))) return;
    if (T - lastCutT < (due.now ? (due.reason === 'near-walk' ? 0.25 : 1) : due.hard ? 2 : R.minGap)) return; // (a near shot's lens is 1.3-1.8 m off her: she walks off at once, the cut at once)
    // hand work: the script's next shot is the hands, but her hands rest this moment: a soft cut waits for them (within the hold)
    if (!due.hard && !due.job && !due.dissolve && cur.type !== 'INSERT') {
      const scr = SCR[kind] || SCR.idle, next = scr.cycle[cycleIdx % scr.cycle.length];
      if (scr.hands && next === 'INSERT' && !(!n.moving && HAND_ACTS.includes(n.act)) && !n.moving && held < cur.holdMax - clock.barSec - 0.2) return;
    }
    // (an empty frame may wait a little longer for its bar than a hidden one: exitBarWait)
    const wait = due.reason === 'exit-frame' ? (R.exitBarWait || R.hardBarWait || 1.5) : (R.hardBarWait || 1.5);
    const go = due.now || (due.hard && !due.barOnly ? (clock.bar || (clock.beat && clock.secsToBar > wait)) : clock.bar);
    if (!go) return;
    if (due.job) cycleIdx = 0;
    if (due.since == null) due.since = T;
    // (she stays at a spot of the set: only its own shots, her hands or her at work; none clean: the master goes on)
    if (due.settle) {
      const hw = HAND_ACTS.includes(n.act), scr = SCR[kind] || SCR.idle;
      let cs = null;
      for (const t of hw ? ['INSERT', 'MED'] : ['MED']) { const c2 = candidates(t, st, sc, { spec: t === 'INSERT' && scr.insert ? { ...S.INSERT, ...scr.insert } : S[t] }); if (c2.length) { cs = c2[0]; break; } }
      if (!cs) { cur.settleRetry = T + 8; due = null; return; }
      pendingRow = place(cs, st, due.reason, 'cut'); pendingCut = true; due = null; return;
    }
    let c = due.open ? openingShot(st, sc) : (due.frame && frameShot(st, due.frame)) || (due.include && worldShot(st, sc, due.include)) || scriptPick(st, sc, due.want);
    // a hidden / empty / back picture and no robust angle, or a calm cut that found nothing for 6 s (her in a corner): take
    // any clear one (a step of hers may hide it later: then again; a little more cover allowed)
    if (!c && (due.hard || T - due.since >= 6)) { relax = true; c = scriptPick(st, sc, due.want) || openingShot(st, sc); relax = false; }
    // (camera-solids) out of a lens in a thing or a flat frame, never hold it: the verified wide one
    if (!c && due.safe) c = safeShot(st);
    const was = due;
    // a calm change (to or from the establishing shot, a new time of day) dissolves, starting on the bar; any other is a straight cut
    const dis = c && (was.dissolve || (!was.hard && !/^event:/.test(was.reason) && (cur.type === 'EST' || c.type === 'EST') ? (R.dissolve || 1.5) : 0));
    if (dis) stats.dissolves++;
    if (c) { pendingRow = place(c, st, was.reason, 'cut', dis ? { log: { dissolve: dis } } : {}); pendingCut = true; if (was.job) jobOpen = false; due = null; }
    else { retryAt = T + R.retry; if (!noAngleLogged) pendingRow = entry({ from: cur.type, to: cur.type, reason: `hold: no clean angle (${due.reason})`, transition: 'none' }); noAngleLogged = true; due = due.hard ? null : due; }
  }

  /** The short shot of an event: the guest who arrives (a single of them), or her face reading a chat line (her hands if busy). */
  function eventShot(ev, st, sc) {
    if (ev.kind === 'guest') {
      const who = (ev.focus && personById(st, ev.focus)) || guest || null;
      if (who && who !== st.nana) return choose(st, sc, 'WIDE', { subject: who.id }) || choose(st, sc, 'MED', { subject: who.id });
    }
    const order = st.nana.act && !st.nana.moving ? ['CLOSE', 'INSERT', 'MED'] : st.nana.moving ? ['WIDE', 'MED'] : ['CLOSE', 'MED', 'INSERT'];
    for (const t of order) { if (cur && t === cur.type) continue; const c = choose(st, sc, t); if (c) return c; }
    return null;
  }

  function curtainAt() {
    if (!trans) return 0;
    const k = T - trans.t0;
    if (k <= trans.outEnd) return Math.min(1, k / Math.max(1e-6, trans.outEnd));
    if (k <= trans.inStart) return 1;
    return Math.max(0, 1 - (k - trans.inStart) / Math.max(1e-6, trans.end - trans.inStart));
  }
  function output(row, cut) {
    return {
      t: T,
      shot: cur ? { type: cur.type, subject: cur.subject, short: cur.short, held: T - cur.at, holdMin: cur.holdMin, holdTarget: cur.holdTarget } : null,
      pose: cur ? { pos: copy(cur.pose.pos), target: copy(cur.pose.target), fov: cur.pose.fov, ...(cur.pose.cutAt ? { cutAt: copy(cur.pose.cutAt) } : {}) } : null,
      curtain: curtainAt(),
      transition: trans ? { kind: trans.kind, reason: trans.reason, t: T - trans.t0, end: trans.end } : null,
      cut, entry: row,
    };
  }

  api = {
    tick,
    /** The brain's hint: a mood ('calm' | 'happy' | 'emotional') and a person to favour (an id, or null), a shot to prefer (`cam`: a shot id, one cut, soft). Soft: read at the next cut. */
    hint(h = {}) {
      if (h.mood && MOODS[h.mood]) mood = h.mood;
      if (h.focus !== undefined) focus = h.focus == null ? null : String(h.focus);
      if (h.cam !== undefined) { prefer = typeof h.cam === 'string' && S[h.cam] ? h.cam : null; preferAt = T; }
      return { mood, focus };
    },
    /** A surprise: { kind: 'chat'|'guest', priority 1..3 (1 = no cut: the subtitle is enough), focus? }. */
    event(e = {}) {
      const pri = Math.max(1, Math.min(3, e.priority || 2));
      if (pri <= 1) { entry({ from: cur && cur.type, to: cur && cur.type, reason: `event:${e.kind || 'chat'} (no cut)`, transition: 'none' }); return false; }
      if (T - lastEventCutT < R.eventEvery && pri <= lastEventPri) { stats.merged++; entry({ from: cur && cur.type, to: cur && cur.type, reason: `event:${e.kind || 'chat'} merged`, transition: 'none' }); return false; }
      if (events.length) { // one waits already: the most important one stays, keeping its own clock
        stats.merged++;
        if (pri > events[0].priority) events[0] = { ...events[0], kind: e.kind || 'chat', priority: pri, focus: e.focus || null, ...(e.frame && e.frame.at ? { frame: e.frame, point: e.point || null } : {}), ...(e.now ? { now: true } : {}) };
        return false;
      }
      events.push({ kind: e.kind || 'chat', priority: pri, ...(e.early ? { early: true } : {}), ...(e.now ? { now: true } : {}), focus: e.focus == null ? null : String(e.focus), at: T, ...(e.point ? { point: { x: +e.point.x || 0, y: +e.point.y || 0, z: +e.point.z || 0 } } : {}), ...(e.frame && e.frame.at ? { frame: e.frame } : {}) });
      return true;
    },
    /** Why shot `type` has no clean angle in `state` now (the lab): the refusals of each candidate. */
    /** QA: a world frame tried now (fr: { key, at, pts, dist, heights, … }): { ok, why: { refusal: count }, pose }. */
    frame(fr, st) { const why = {}; const c = frameShot(st, fr, why); return { ok: !!c, why, pose: c && c.pose }; },
    explain(type, st) { const why = []; const c = candidates(type, st, sceneOf(st, guest, focus, R), { why }); return { ok: c.length, why }; },
    /** QA (app/test/camera-solids.test.js): every pose the director could pick for shot `type` now (relaxed: the hard cut's second try). */
    shots(type, st, { relaxed = false, why = null } = {}) { relax = !!relaxed; try { return candidates(type, st, sceneOf(st, guest, focus, R), why ? { why } : {}).map((c) => c.pose); } finally { relax = false; } }, // (why: an array, the refusals' reasons: QA)
    /** QA: the last resort's pose now (a wide one verified clear), or null. */
    safeShot(st) { return safeShot(st); },
    /**
     * A re-cut asked from outside (the page's watchdog: the frame nearly one flat colour, camera-solids 20/12): the place of
     * the lens now is thrown away for `banSec` and the next shot is cut at once (the verified wide one if no other).
     */
    recut(reason = 'recut', banSec = 120) {
      if (!cur) return false;
      banned.push({ x: cur.pose.pos.x, y: cur.pose.pos.y, z: cur.pose.pos.z, until: T + banSec });
      due = { reason, hard: true, now: true, want: 'WIDE', safe: true }; retryAt = 0; stats.recuts = (stats.recuts || 0) + 1;
      return true;
    },
    /** Cut to `type` at the next tick, whatever the rules (the lab's buttons). */
    force(type) { if (S[type]) forced = type; },
    /** No automatic cut while on (fades and forced cuts still happen): to look at one shot. */
    lock(on) { locked = !!on; },
    setSight(fn) { sight = fn || null; },
    setAspect(a) { if (a > 0) aspect = a; },
    get job() { return kind; },
    get current() { return cur ? { type: cur.type, subject: cur.subject, short: cur.short, at: cur.at, holdMin: cur.holdMin, holdTarget: cur.holdTarget, holdMax: cur.holdMax, master: !!cur.master, lead: !!cur.lead, world: cur.world || null } : null; },
    get mood() { return mood; },
    /** The 180° line taken with the guest: { id, side } (lineSide(nana, guest, lens) > 0 for +1), or null (visitors: the two cheat open toward it). */
    get line() { return line ? { id: line.id, side: line.side } : null; },
    get time() { return T; },
    log,
    stats() {
      const L = stats.lengths;
      return { insertWhy: stats.insertWhy ? { ...stats.insertWhy } : null, nearWhy: stats.nearWhy ? { ...stats.nearWhy } : null, rideCuts: stats.rideCuts || 0, rideLost: stats.rideLost || 0, pinned: stats.pinned || 0, cuts: stats.cuts, fades: stats.fades, blacks: stats.blacks, events: stats.events, merged: stats.merged,
        eventMaxWait: r2(stats.eventMaxWait), minGap: stats.minGap === Infinity ? null : r2(stats.minGap), cutsTalking: stats.cutsTalking, earlyCuts: stats.earlyCuts,
        asl: L.length ? r2(L.reduce((s, v) => s + v, 0) / L.length) : null, byType: { ...stats.byType }, time: r2(T),
        ...(SCRIPT ? { onBar: stats.onBar, offBar: stats.offBar, job: kind, dissolves: stats.dissolves, share: JSON.parse(JSON.stringify(stats.share)), insert: { ...stats.insert }, cover: { ...stats.cover }, med: { ...stats.med }, mass: { ...stats.mass }, orbits: stats.orbits, orbitDeg: Math.round(stats.orbitDeg), orbitStops: stats.orbitStops, orbitWhy: { ...orbitWhy }, lensIn: stats.lensIn || 0, recuts: stats.recuts || 0 } : {}) };
    },
    /** Start again (a new seed: the same input gives the same film again). */
    reset(seed = o.seed == null ? 1 : o.seed) {
      rnd = seeded(seed); T = 0; cur = null; lastCutT = -Infinity; lastEventCutT = -Infinity; lastEventPri = 0; retryAt = 0;
      prev = null; guest = null; line = null; lastTransEnd = -Infinity; noAngleLogged = false; lastSpeaker = null; speechAt = -Infinity; points = []; events = []; wantTrans = null; trans = null; forced = null;
      hist.length = 0; log.length = 0;
      Object.assign(stats, { cuts: 0, fades: 0, blacks: 0, events: 0, merged: 0, eventMaxWait: 0, minGap: Infinity, cutsTalking: 0, earlyCuts: 0, byType: {}, lengths: [], onBar: 0, offBar: 0, dissolves: 0, share: {}, insert: { n: 0, ok: 0 }, cover: { n: 0, over: 0 }, med: { n: 0, ok: 0 }, mass: { n: 0, over: 0 }, orbits: 0, orbitDeg: 0, orbitStops: 0 });
      lastEstT = -Infinity; placeAt = 0; phaseDue = null; lastWeather = null; lastHighT = -Infinity; overviewDue = 0; nightKeys.length = 0; lastNightCloseT = -Infinity; stopAt = -Infinity; moveAt = -Infinity; masterCache.clear();
      beatIdx = 0; kind = null; kindCand = null; jobOpen = false; cycleIdx = 0; due = null; beatPrev = null; clock = null; mon.backT = 0; mon.backMax = 0; mon.hidMax = 0;
      seen.clear();
    },
  };
  return api;
}
