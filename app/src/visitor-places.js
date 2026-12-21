/**
 * Where a crowd stands (docs/VISITORS.md "Areas"): pure logic, no three.js, no DOM; visitors.js asks it for a place.
 *   - areas = the places of stage/data/visitor-spots.json (porch, garden, playground, each pen, the banks, the pond ...);
 *     few visitors stay in the areas nearest Nana, the more there are the more areas open (cumulative capacity of the
 *     closer ones < n * openK), every open area is filled evenly (lowest fill first), a small group (`grp`) is filled
 *     before another opens, her own seats last;
 *   - more people than places: free ground to stroll to (stroll points: a grid over the yard, clear of paths, pens, the gate,
 *     the bridge, her spots and every place), the least crowded of a few at random;
 *   - the queue outside the gate: a loose fan of slots on both sides of the lane, never in the way of those who leave.
 * Nothing here is O(n^2); a choice costs the areas (~30) plus a few dozen spots.
 */
export const CROWD = {
  openK: 1.4, chatMax: 6, helperMax: 3, gateSec: 0.3, gateBusy: 20, strollGrid: 1.7, strollSep: 0.9, strollNanaM: 1.4, strollRadius: 4.2,
  queueNear: 9, queueLaneX: -0.45, farStep: 0.9, gateHalf: 1.9, decideBudget: 2, decideEverySec: 0.25,
};
const D = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const inRect = (x, z, [a, b, c, d], m = 0) => x > a - m && x < c + m && z > b - m && z < d + m;

/** The loose queue outside the gate: slot of rank r (0 = the head), { x, z, far }. The first `queueNear` wait in a loose arc on both sides of
 *  the lane (never in the way of those who leave); the rest stand beyond the walk grid (far: placed, not walked), out of sight. */
export function queueSlot(r, lane = CROWD.queueLaneX) {
  const jit = (k) => ((Math.sin(r * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1 - 0.5;
  if (r < CROWD.queueNear) { // (three lanes straight in front of the gate: each walks straight through, nobody crosses)
    const lane2 = [-0.7, 0, 0.7][r % 3]; const row = Math.floor(r / 3);
    return { x: +(lane + lane2 + jit(1) * 0.25).toFixed(2), z: +(43.3 + row * 0.85 + jit(2) * 0.15).toFixed(2), far: false };
  }
  const q = r - CROWD.queueNear; const per = 22; const i = q % per; const row = Math.floor(q / per);
  return { x: +(lane + (i - per / 2) * 1.2 + jit(1) * 0.3).toFixed(2), z: +(46.5 + row * 1.1 + jit(2) * 0.3).toFixed(2), far: true };
}

/**
 * @param S       resolved spots (visitors.js resolveVisitorSpots): { places: {name: {at, near, night, wander, spots: [...]}}, gate }
 * @param data    stage/data/visitor-spots.json (keepClear, pens)
 * @param nav     the stage's walk grid
 * @param nanaSpots  stage.spots (her own places: nobody strolls on them)
 */
export function createPlacer({ S, data, nav, nanaSpots = {}, rand = Math.random, nanaNeeds = () => false }) {
  const clearRects = (data.keepClear || []);
  const pens = data.pens || [];
  const gate = S.gate.inside;
  const inClear = (x, z) => clearRects.some((c) => (c.rect ? inRect(x, z, c.rect) : D(x, z, c.circle[0], c.circle[1]) < c.circle[2]));
  const inPen = (x, z) => pens.some((p) => inRect(x, z, p.rect, 0.1));

  /* ── areas ── */
  const areas = Object.values(S.places);
  for (const P of areas) { P.cap = P.spots.length; P.owned = 0; }
  const dayAreas = areas.filter((P) => !P.night); const nightAreas = areas.filter((P) => P.night);
  const nanaSeat = (s) => !!s.ref; // (a seat she uses herself: the rocker, the table's chairs: the last choice)
  const owned = (P) => { let k = 0; for (const s of P.spots) if (s.owner) k += 1; return k; };

  /** The areas open for n visitors, nearest Nana first: an area opens while the capacity of the closer ones is below n * openK. */
  function openAreas(list, nanaPos, n) {
    const sorted = list.map((P) => ({ P, d: D(P.at.x, P.at.z, nanaPos.x, nanaPos.z) })).sort((a, b) => a.d - b.d);
    const out = []; let cum = 0;
    for (const { P } of sorted) { if (cum < n * CROWD.openK || !out.length) out.push(P); cum += P.cap; }
    return out;
  }
  /** A place for visitor v: { spot } or null (no free place anywhere: stroll). opts: { nanaPos, night, n, from, area (its area now) } */
  function pickSpot(v, { nanaPos, night = false, n = 1, from = nanaPos, area = null, exclude = null, skipArea = null } = {}) {
    const ex = Array.isArray(exclude) ? exclude : [exclude];
    const day = openAreas(dayAreas, nanaPos, n);
    const pool = night ? [...nightAreas, ...day.filter((P) => !nightAreas.includes(P))] : day;
    const tryAreas = (list) => {
      let best = null; let bs = Infinity;
      for (const P of list) {
        if (skipArea && P.name === skipArea) continue;
        let free = 0; for (const s of P.spots) if (!s.owner && !ex.includes(s) && !nanaNeeds(s)) free += 1;
        if (!free) continue;
        const fill = (P.cap - free) / P.cap;
        const score = fill + (night && P.night ? -0.6 : 0) + (P === area ? -0.22 : 0) + D(from.x, from.z, P.at.x, P.at.z) * 0.0015 + rand() * 0.08;
        if (score < bs) { bs = score; best = P; }
      }
      return best;
    };
    let P = tryAreas(pool);
    if (!P) P = tryAreas(night ? [...nightAreas, ...dayAreas] : dayAreas); // (the open ones are full: every area)
    if (!P) return null;
    // inside the area: a group already begun (not full) first, then a free group, her own seats last
    const cnt = new Map(); for (const s of P.spots) if (s.grp && s.owner) cnt.set(s.grp, (cnt.get(s.grp) || 0) + 1);
    let best = null; let bs = Infinity;
    for (const s of P.spots) {
      if (s.owner || ex.includes(s) || nanaNeeds(s)) continue;
      const c = s.grp ? cnt.get(s.grp) || 0 : 0;
      const sc = (s.grp ? (c ? -1 : 0) : 0.4) + (nanaSeat(s) ? 3 : 0) + D(from.x, from.z, s.x, s.z) * 0.004 + rand() * 0.5;
      if (sc < bs) { bs = sc; best = s; }
    }
    return best ? { spot: best } : null;
  }

  /* ── free ground to stroll to ── */
  const named = []; for (const P of areas) for (const s of P.spots) named.push(s);
  const pts = []; // { x, z, facing, owner, near: [idx] }
  (function build() {
    const b = nav.bounds; const st = 0.8; const W = Math.ceil((b.x1 - b.x0) / st); const H = Math.ceil((b.z1 - b.z0) / st);
    const cell = (x, z) => [Math.floor((x - b.x0) / st), Math.floor((z - b.z0) / st)];
    const seen = new Uint8Array(W * H); const stack = []; const [gi, gj] = cell(gate.x, gate.z);
    const okc = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !seen[j * W + i] && !nav.blocked(b.x0 + (i + 0.5) * st, b.z0 + (j + 0.5) * st);
    if (okc(gi, gj)) { seen[gj * W + gi] = 1; stack.push([gi, gj]); }
    while (stack.length) { const [i, j] = stack.pop(); for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (okc(i + a, j + c)) { seen[(j + c) * W + i + a] = 1; stack.push([i + a, j + c]); } }
    const room = (x, z) => [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([a, c]) => !nav.blocked(x + a, z + c));
    const nspots = Object.values(nanaSpots);
    let k = 0;
    for (let x = b.x0 + 1; x < b.x1 - 1; x += CROWD.strollGrid) for (let z = b.z0 + 1; z < b.z1 - 1; z += CROWD.strollGrid) {
      const jx = x + (((k * 7919) % 100) / 100 - 0.5) * 0.9; const jz = z + (((k * 104729) % 100) / 100 - 0.5) * 0.9; k += 1;
      if (jx < -30.8 || jx > 36.3 || jz < -35.5 || jz > 41.2) continue;
      if (nav.blocked(jx, jz) || !room(jx, jz) || inClear(jx, jz) || inPen(jx, jz)) continue;
      const [ci, cj] = cell(jx, jz); if (!seen[cj * W + ci]) continue;
      if (named.some((s) => D(s.x, s.z, jx, jz) < CROWD.strollSep) || nspots.some((s) => D(s.x, s.z, jx, jz) < CROWD.strollNanaM)) continue;
      pts.push({ x: +jx.toFixed(2), z: +jz.toFixed(2), facing: +(((k * 2654435761) % 628) / 100 - 3.14).toFixed(2), owner: null, near: [] });
    }
    for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) if (D(pts[i].x, pts[i].z, pts[j].x, pts[j].z) < CROWD.strollRadius) { pts[i].near.push(j); pts[j].near.push(i); }
  }());
  const density = (p) => { let k = 0; for (const j of p.near) if (pts[j].owner) k += 1; return k; };
  /** A free stroll point: of a few at random, the one with the fewest people round it (and not by her goal). */
  function pickStroll(v, { from, minFrom = 0, nanaGoal = null, tries = 8, avoid = null } = {}) {
    let best = null; let bs = Infinity; if (!pts.length) return null;
    for (let t = 0; t < tries; t += 1) {
      const p = pts[Math.floor(rand() * pts.length) % pts.length];
      if (p.owner && p.owner !== v.id) continue;
      if (avoid && D(p.x, p.z, avoid.x, avoid.z) < 3) continue;
      if (nanaGoal && D(p.x, p.z, nanaGoal.x, nanaGoal.z) < 1.5) continue;
      if (minFrom && from && D(p.x, p.z, from.x, from.z) < minFrom) continue;
      const sc = density(p) + rand() * 0.5;
      if (sc < bs) { bs = sc; best = p; }
    }
    if (best) { best.owner = v.id; return best; }
    return null;
  }
  function releasePoint(v) { if (v.stroll) { if (v.stroll.owner === v.id) v.stroll.owner = null; v.stroll = null; } }
  /** QA: how many strollers / free points. */
  const stats = () => ({ points: pts.length, ownedPoints: pts.reduce((a, p) => a + (p.owner ? 1 : 0), 0) });
  return { areas, dayAreas, nightAreas, openAreas, pickSpot, pickStroll, releasePoint, points: pts, stats, owned, inClear, inPen };
}
