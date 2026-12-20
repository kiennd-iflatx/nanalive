/**
 * Near shots placed from her body (owner 20/12 19:14: at the desk "Nana đang viết nhật ký" her head was half the picture and
 * cut at the top, the cap huge before the lens, the page barely seen; earlier a watering close of the can alone). The old
 * near shots stood on a yaw list round a height share of her box and were filtered afterwards: on the live sample 64 % broke
 * the simple rule below. Here they are BUILT from her real points (her head as a ball, her hands, the work her hands are on,
 * what she holds) so the rule holds by construction:
 *
 *   (a) the WORK shot (MED, and CLOSE while she works): waist up, from her front three-quarter to her side, the lens between
 *       her chest and her eyes, 1.2-1.8 m off; her whole head with headroom, her hands and the work in the picture; her head
 *       at most `hMax` of the picture's height (her head is half her height: a tighter shot is a head shot); lead room on
 *       the side of the work, her eyes near the upper third.
 *   (b) the HANDS insert (INSERT): her hands and the work from her side or over her shoulder (or, for a table task, from
 *       straight above for a few seconds), 0.6-0.9 m from her hands; her head OUT of the picture (its chin edge at most).
 *       Bent low over the ground (watering) the hands shot keeps her torso and the plants (the follow-up rule: the lens
 *       >= 0.9 m from her hands and the can).
 *
 * Pure (no THREE, no DOM). core.js tries these poses through its usual tests (the lens >= 0.3 m from every solid, the lines
 * to her clear, nothing covering the picture) and keeps the rule (`nearRule`) as the guard while a shot holds.
 * Conventions as frame.js (azimuth: the direction from her to the lens; heading: the director's).
 */
import { project, aimAt, azOf, facingAz, forwardOf, headHides } from './frame.js';

const DEG = Math.PI / 180;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
const avg = (ps) => ps.reduce((a, p) => ({ x: a.x + p.x / ps.length, y: a.y + p.y / ps.length, z: a.z + p.z / ps.length }), { x: 0, y: 0, z: 0 });

/**
 * By act: what her hands work on and how the hands insert sees it.
 *   work    'ahead' (the surface a step before her hands: `ahead` m, `drop` m lower), 'tool' (what she holds), 'ground' (the
 *           plants `ahead` m before her hands, on the ground), 'rod' (the rod `along` m out of her hands)
 *   insert  the hands insert's ways, best first: 'side' (her side, a little above), 'over' (over her shoulder), 'top' (straight
 *           down on a table task: writing, chopping; held <= 4 s)
 *   insertM the lens's distance from her hands for the insert (m)
 *   torso   bent low over the ground: her torso in the hands shot too (core.js insertBody)
 *   propNear a long thing in her hands (the rod) may come this near the lens in the picture (m)
 *   off     no near shot built (the swing, the rocker: their own beats)
 */
const TABLE = { work: 'ahead', ahead: 0.16, drop: 0.03 };
const LAP = { work: 'tool', ahead: 0.12, drop: 0.02 };
export const NEAR_ACTS = Object.freeze({
  life_write: { ...TABLE, insert: ['side', 'over', 'top'] },
  life_read: { ...LAP, insert: ['side', 'over'] },
  life_cook: { work: 'tool', ahead: 0.25, drop: 0.05, insert: ['side', 'over'] },
  home_stir: { work: 'ahead', ahead: 0.25, drop: 0.08, insert: ['side', 'over'] },
  life_stir: { work: 'ahead', ahead: 0.25, drop: 0.08, insert: ['side', 'over'] },
  life_chop: { ...TABLE, ahead: 0.12, drop: 0.04, insert: ['side', 'over', 'top'] },
  life_peel: { ...TABLE, ahead: 0.1, drop: 0.02, insert: ['side', 'over'] },
  life_knead: { ...TABLE, ahead: 0.15, drop: 0.05, insert: ['side', 'over', 'top'] },
  life_wash_dishes: { ...TABLE, ahead: 0.22, drop: 0.1, insert: ['side', 'over'] },
  life_wipe: { ...TABLE, ahead: 0.2, drop: 0.04, insert: ['side', 'over'] },
  life_taste: { work: 'tool', ahead: 0.2, drop: 0.05, insert: ['side'] },
  sew: { ...LAP, insert: ['side', 'over'] },
  life_knit: { ...LAP, insert: ['side', 'over'] },
  home_tea: { work: 'tool', ahead: 0.18, drop: 0.03, insert: ['side', 'over'] },
  life_pour_honey: { work: 'tool', ahead: 0.2, drop: 0.05, insert: ['side', 'over'] },
  home_water: { work: 'ground', ahead: 0.4, insert: ['side'], insertM: [0.95, 1.25], torso: true },
  life_water: { work: 'ground', ahead: 0.4, insert: ['side'], insertM: [0.95, 1.25], torso: true },
  life_water_dipper: { work: 'ground', ahead: 0.4, insert: ['side'], insertM: [0.95, 1.25], torso: true },
  home_crank: { work: 'tool', ahead: 0.2, drop: 0.05, insert: ['side'] },
  home_pick: { work: 'ground', ahead: 0.35, insert: ['side'], insertM: [0.95, 1.25], torso: true },
  life_feed_hens: { work: 'ground', ahead: 0.5, insert: ['side'], insertM: [0.95, 1.25], torso: true },
  life_feed_sheep: { work: 'ground', ahead: 0.5, insert: ['side'], insertM: [0.95, 1.25], torso: true },
  life_milk_cow: { work: 'ahead', ahead: 0.3, drop: 0.15, insert: ['side', 'over'] },
  fishing: { work: 'rod', along: 0.4, insert: ['side', 'over'], propNear: 0.45 },
  life_fish_wait: { work: 'rod', along: 0.4, insert: ['side', 'over'], propNear: 0.45 },
  life_fish_bait: { work: 'rod', along: 0.3, insert: ['side', 'over'], propNear: 0.45 },
  life_fish_cast: { work: 'rod', along: 0.4, insert: ['side'], propNear: 0.45 },
  life_fish_reel: { work: 'rod', along: 0.4, insert: ['side', 'over'], propNear: 0.45 },
  life_swing: { off: true }, life_rock_chair: { off: true }, life_seesaw: { off: true }, life_carousel: { off: true },
  sleep: { off: true }, home_sleep: { off: true },
});
/** Any other act at rest (a look round, a sip, a stretch): what she holds, else a step before her hands. */
export const NEAR_DEFAULT = Object.freeze({ work: 'tool', ahead: 0.2, drop: 0.04, insert: ['side', 'over'] });
/** The numbers of the two near shots. */
export const NEAR = Object.freeze({
  work: { az: [40, 55, 28, 70, 85], dist: [1.55, 1.8, 1.3], sideDist: [1.8, 2.1], hMax: { MED: 0.5, CLOSE: 0.56 }, hSide: 0.37, sideOff: 65, fov: [26, 60], eye: 0.65, top: 0.78, fill: 0.82, third: 0.28 },
  hands: { side: [70, 85, 55, 100], over: [105, 110], dist: [0.8, 0.9, 1.05, 1.2], up: [0.42, 0.3, 0.55, 0.18, 0.08], fov: [30, 62], fill: 0.8, chin: 0.15, topHold: [3, 4] },
  headIn: 0.94,  // the rule: her whole head inside this (|ndc|) …
  chinIn: 0.15,  // … or out of the picture but its chin edge (this share of her head's height)
  edge: 0.95,    // her hands and the work inside this
  areaMax: 0.3,  // her head's disc at most this share of the picture's area
  clear: 0.45,   // (core.js) a near lens at least this far from her head's ball and her body's box (lab 20/12: at 0.3 m her forearm filled a desk insert)
  headK: 1.15,   // her head's ball this much bigger for the hands insert's 'head out' (the cap's bill, the hair)
  faceCone: 100, // (core.js) a work shot's lens within this of where her face looks (her profile bent over the work; not her cap from above)
});

/** The act's entry (null: no near shot is built for it). */
export function nearEntry(act) {
  const e = act && NEAR_ACTS[act];
  if (e && e.off) return null;
  return e || NEAR_DEFAULT;
}

/** The work her hands are on (a world point) for `entry`; `groundAt(x, z)` the ground's height. */
export function workPoint(entry, subj, groundAt = null) {
  const hands = subj.hands && subj.hands.length ? subj.hands : [{ x: subj.x, y: (subj.y || 0) + 0.5, z: subj.z }];
  const m = avg(hands), f = forwardOf(subj.walkHeading != null ? subj.walkHeading : subj.heading || 0);
  if (entry.work === 'ground') {
    const x = m.x + f.x * entry.ahead, z = m.z + f.z * entry.ahead, g = typeof groundAt === 'function' ? groundAt(x, z) : (subj.y || 0);
    return { x, y: g + 0.15, z };
  }
  if (entry.work === 'rod' && subj.prop && subj.prop[0]) {
    const { a, b } = subj.prop[0], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, k = Math.min(1, (entry.along || 0.4) / l);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  }
  if ((entry.work === 'tool' || entry.work === 'rod') && subj.tools && subj.tools.length) return avg(subj.tools);
  return { x: m.x + f.x * (entry.ahead || 0.2), y: m.y - (entry.drop || 0), z: m.z + f.z * (entry.ahead || 0.2) };
}

/**
 * The rule every near shot keeps (the test's own maths is app/test/near-shots.test.js): her head whole inside with a margin,
 * or out (its chin edge at most); her head's disc at most areaMax of the picture; her hands and the work inside. null = good.
 */
export function nearRule(pose, subj, work, aspect = 16 / 9, o = {}) {
  const tanV = Math.tan(pose.fov * DEG / 2), hd = subj.head, edge = o.edge || NEAR.edge;
  if (hd) {
    const s = project(pose, hd, aspect);
    if (!s.behind) {
      const rv = hd.r * (o.headOut ? NEAR.headK : 1) / (s.depth * tanV), rh = rv / aspect;
      const out = s.y - rv >= 1 - 2 * NEAR.chinIn * rv || s.y + rv <= -1 || Math.abs(s.x) - rh >= 1;
      const whole = Math.abs(s.x) + rh <= NEAR.headIn && s.y + rv <= NEAR.headIn && s.y - rv >= -NEAR.headIn;
      if (o.headOut && !out) return 'head in';
      if (!out && !whole) return 'head cut';
      if (whole && Math.PI * rv * rh / 4 > NEAR.areaMax) return 'head big';
    }
  }
  for (const p of [...(subj.hands || []), ...(work ? [work] : [])]) {
    const s = project(pose, p, aspect);
    if (s.behind || Math.abs(s.x) > edge || Math.abs(s.y) > edge) return 'hands out';
  }
  return null;
}

/** Tangent-plane coordinates of p seen from pos along d (basis r, u): a = right, b = up, z = depth. */
function tangent(pos, d, r, u, p) {
  const v = sub(p, pos), z = dot(v, d);
  return { a: dot(v, r) / z, b: dot(v, u) / z, z };
}
function basis(d) {
  const hl = Math.hypot(d.x, d.z) || 1e-6, r = { x: -d.z / hl, y: 0, z: d.x / hl };
  return { r, u: { x: r.y * d.z - r.z * d.y, y: r.z * d.x - r.x * d.z, z: r.x * d.y - r.y * d.x } };
}
/** The pose from pos whose picture has tangent (ac, bc) in its middle and tV as its half height; anchor = the point core.js re-aims on. */
function poseAt(pos, d, r, u, ac, bc, tV, anchor, aspect) {
  const g = norm({ x: d.x + r.x * ac + u.x * bc, y: d.y + r.y * ac + u.y * bc, z: d.z + r.z * ac + u.z * bc });
  const fov = 2 * Math.atan(tV) / DEG, look = { pos, target: { x: pos.x + g.x, y: pos.y + g.y, z: pos.z + g.z }, fov };
  const s = project(look, anchor, aspect);
  return { pos, target: aimAt(pos, anchor, s.x, s.y, fov, aspect), fov, focus: anchor, sx: s.x, sy: s.y };
}

/**
 * (a) The work shot: lens poses round her, each framed on her head (with headroom), her hands and the work. [{ pose, score }]
 * o: { aspect, type: 'MED' | 'CLOSE', groundAt, entry }
 */
export function workShots(subj, o = {}) {
  const aspect = o.aspect || 16 / 9, W = NEAR.work, entry = o.entry || NEAR_DEFAULT, hd = subj.head;
  if (!hd || !subj.hands || !subj.hands.length) return [];
  const hands = subj.hands, m = avg(hands), work = workPoint(entry, subj, o.groundAt), face = facingAz(subj.heading || 0);
  const hMax = W.hMax[o.type] || W.hMax.MED, out = [];
  const items = [{ p: hd, r: hd.r, head: true }, ...hands.map((p) => ({ p, r: 0.06 })), { p: work, r: 0.08 }, ...(entry.work === 'tool' ? (subj.tools || []).map((t) => ({ p: t, r: Math.min(0.15, t.r) })) : [])];
  const lensY = m.y + (hd.y - m.y) * W.eye; // (between her chest and her eyes)
  const cx = (hd.x + m.x + work.x) / 3, cz = (hd.z + m.z + work.z) / 3;
  for (const daz of W.az) for (const sg of [1, -1]) for (const D of daz > W.sideOff ? W.sideDist : W.dist) { // (from her side her head at most 40 % of the picture: a little farther)
    const az = face + sg * daz * DEG, pos = { x: cx + Math.sin(az) * D, y: lensY, z: cz + Math.cos(az) * D };
    const c = { x: cx, y: (hd.y + hd.r + Math.min(m.y, work.y)) / 2, z: cz }, d = norm(sub(c, pos)), { r, u } = basis(d);
    let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity, ht = null;
    for (const it of items) {
      const q = tangent(pos, d, r, u, it.p); if (!(q.z > 0.3)) { aMin = NaN; break; }
      const rr = it.r / q.z;
      aMin = Math.min(aMin, q.a - rr); aMax = Math.max(aMax, q.a + rr); bMin = Math.min(bMin, q.b - rr); bMax = Math.max(bMax, q.b + rr);
      if (it.head) ht = { ...q, rr };
    }
    if (!Number.isFinite(aMin) || !ht) continue;
    let tV = Math.max((bMax - bMin) / 2 / W.fill, (aMax - aMin) / 2 / (W.fill * aspect), ht.rr / (daz > W.sideOff ? Math.min(hMax, W.hSide) : hMax)); // (from her side her head smaller: core.js headFrameMax)
    const fov = 2 * Math.atan(tV) / DEG;
    if (fov > W.fov[1]) continue;
    if (fov < W.fov[0]) tV = Math.tan(W.fov[0] * DEG / 2);
    const tH = tV * aspect;
    // her head's top on the frame's `top` line (headroom); her eyes near the upper third once the picture has room
    const bc = Math.min(bMax - W.top * tV, Math.max(bMin + W.fill * tV, ht.b - 0.33 * tV) );
    // lead room: her head on the third away from the work, everything inside
    const wq = tangent(pos, d, r, u, work), side = wq.a >= ht.a ? 1 : -1;
    let ac = ht.a + side * W.third * tH;
    ac = Math.max(aMax - W.fill * tH, Math.min(aMin + W.fill * tH, ac));
    const pose = poseAt(pos, d, r, u, ac, bc, tV, o.anchor ? o.anchor(subj) : hd, aspect);
    if (nearRule(pose, subj, work, aspect, { edge: 0.9 })) continue;
    const score = -Math.abs(daz - 45) / 40 - Math.abs(D - 1.55) * 0.6;
    out.push({ pose: { ...pose, az: azOf(subj, pos), near: 'work' }, score, work });
  }
  return out;
}

/**
 * (b) The hands insert: her hands and the work from her side, over her shoulder or (a table task) from above, her head out of
 * the picture (its chin edge at most). [{ pose, score, top }]  o: { aspect, groundAt, entry }
 */
export function handShots(subj, o = {}) {
  const aspect = o.aspect || 16 / 9, H = NEAR.hands, entry = o.entry || NEAR_DEFAULT, hd = subj.head;
  if (!hd || !subj.hands || !subj.hands.length) return [];
  const hands = subj.hands, m = avg(hands), work = workPoint(entry, subj, o.groundAt), face = facingAz(subj.heading || 0);
  const items = [...hands.map((p) => ({ p, r: 0.06 })), { p: work, r: 0.08 }, ...(subj.tools || []).map((t) => ({ p: t, r: Math.min(0.12, t.r) }))];
  const c = avg([m, work]), out = [], no = (k) => { if (o.why) o.why[k] = (o.why[k] || 0) + 1; };
  const [m0, m1] = entry.insertM || [H.dist[2], H.dist[1]];
  const dists = entry.insertM ? [m0 + 0.1, (m0 + m1) / 2, m1] : H.dist; // (a desk against a wall: a little farther along it before none)
  const lens = [];
  for (const way of entry.insert || ['side']) {
    if (way === 'top') {
      // straight down on the table: the lens over the work, a little to her front (her head off the top of the picture)
      const f = forwardOf(subj.heading || 0);
      for (const up of [0.75, 0.9]) for (const fw of [0.16, 0.3]) for (const sd of [0, 0.15, -0.15]) lens.push({ way, pos: { x: c.x + f.x * fw - f.z * sd, y: c.y + up, z: c.z + f.z * fw + f.x * sd }, score: -1.2 - Math.abs(sd) });
      continue;
    }
    const azs = way === 'over' ? H.over : H.side;
    for (const daz of azs) for (const sg of [1, -1]) for (const D of dists) for (const up of entry.torso ? [0.25, 0.4] : H.up) {
      const az = face + sg * daz * DEG, hz = Math.sqrt(Math.max(0.01, D * D - up * up));
      lens.push({ way, pos: { x: c.x + Math.sin(az) * hz, y: c.y + up, z: c.z + Math.cos(az) * hz }, score: (way === 'over' ? -0.5 : 0) - Math.abs(daz - 80) / 60 - Math.abs(D - dists[0]) - (D > 0.95 && !entry.insertM ? 0.8 : 0) });
    }
  }
  for (const L of lens) {
    const pos = L.pos, d = norm(sub(c, pos)), { r, u } = basis(d);
    let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity;
    for (const it of items) {
      const q = tangent(pos, d, r, u, it.p); if (!(q.z > 0.25)) { aMin = NaN; break; }
      const rr = it.r / q.z;
      aMin = Math.min(aMin, q.a - rr); aMax = Math.max(aMax, q.a + rr); bMin = Math.min(bMin, q.b - rr); bMax = Math.max(bMax, q.b + rr);
    }
    if (!Number.isFinite(aMin)) continue;
    // her torso in it too (bent low over the ground): her chest at the top
    if (entry.torso && subj.box) {
      const b = subj.box, chest = { x: (b.min.x + b.max.x) / 2, y: b.min.y + 0.4 * (b.max.y - b.min.y), z: (b.min.z + b.max.z) / 2 }, q = tangent(pos, d, r, u, chest);
      if (!(q.z > 0.25)) continue;
      aMin = Math.min(aMin, q.a - 0.06); aMax = Math.max(aMax, q.a + 0.06); bMax = Math.max(bMax, q.b + 0.06);
    }
    const hq = tangent(pos, d, r, u, hd);
    let tV = Math.max((bMax - bMin) / 2 / H.fill, (aMax - aMin) / 2 / (H.fill * aspect), Math.tan(H.fov[0] * DEG / 2));
    let bc = (bMax + bMin) / 2;
    if (hq.z > 0.05) {
      // her head out over the top: the frame's top at most at her chin (+ its edge), the work still inside at the bottom
      const rr = hd.r * NEAR.headK / hq.z, top = hq.b - rr + 2 * H.chin * rr;
      if (top < bMax + 0.02) { no('head over the work'); continue; } // (her head before the work: no picture of her hands from here)
      if (bc + tV > top) { tV = Math.max(tV, (top - bMin) / (1 + H.fill)); bc = Math.min(bc, top - tV); }
      if (bMax > bc + 0.93 * tV + 1e-6 || bMin < bc - H.fill * tV - 1e-6) { no('no room under her head'); continue; } // (her hands may come up to her chin's edge at the top)
    }
    const fov = 2 * Math.atan(tV) / DEG;
    if (fov > H.fov[1]) { no('lens too wide'); continue; }
    const ac = (aMax + aMin) / 2;
    const pose = poseAt(pos, d, r, u, ac, bc, tV, m, aspect);
    const bad = nearRule(pose, subj, work, aspect, { edge: 0.92, headOut: true }); if (bad) { no(bad); continue; }
    if (headHides(pos, m, hd, 1) || hands.every((h) => headHides(pos, h, hd, 1))) { no('head before her hands'); continue; } // (seated, one hand works under her chin: her big head's ball itself, one hand at least clear)
    out.push({ pose: { ...pose, az: azOf(subj, pos), near: L.way === 'top' ? 'top' : 'hands' }, score: L.score, work, top: L.way === 'top' });
  }
  return out;
}
