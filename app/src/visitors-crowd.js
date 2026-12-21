/**
 * The visitors' share of a frame (./visitors.js tick), made for 300 of them:
 *  - drawn in one batch (./crowd-batch.js);
 *  - posed as often as the picture needs (crowd-rules.js POSE: big in the picture every frame, small ones every 2nd or 3rd
 *    at 30 fps, out of it every 4th). A visitor posed every k frames is worked out k frames AHEAD and drawn on the way
 *    there, place and limbs, so it moves on every frame and nothing jumps when its tier changes. One busy with Nana (a hug,
 *    a talk, hand in hand) or speaking is always at the full rate;
 *  - nobody asks everybody: who is near whom comes from a grid (crowd-rules.js NearGrid), rebuilt in place each tick.
 *
 *   const crowd = createVisitorCrowd({ stage, list, nana, VIS, max, ground, isFull })
 *   crowd.gather()  crowd.step(dt)  crowd.separate(isFixed, skip, free, st)  crowd.draw()  crowd.circles()  crowd.moversFor(v)  crowd.drop(v)
 */
import { createCrowdBatch } from './crowd-batch.js';
import { NearGrid, poseTier, poseSec, poseEvery, POSE } from './crowd-rules.js';

const SEEN_R = 1.1;      // m: a visitor's sphere for "in the picture" (its arms, a rod, its shadow at its feet)
const TALL = 1.2;        // m: its height, for its size in the picture
const MAX_STEP = 0.14;   // s: no pose is worked out over a longer step (the walk plants a foot every ~0.5 s)
const NEAR_WALK = 2.3;   // m: a walker steps round those within its 1.5 m look-ahead + both clearances (nana.js stepWalk)
const NO_WAY = 4, THROUGH = 3; // s: a walk that comes no nearer its goal for this long goes straight on for this long (squeezeStep)
const FEW = 24;          // (as many or fewer: all of them, in their order)

export function createVisitorCrowd({ stage, list, nana, VIS, max, ground, isFull = () => false }) {
  const batch = createCrowdBatch({ parent: stage.scene, max });
  const grid = new NearGrid(0.8); const at = []; // the grid's points: at[i] = the visitor of point i
  let others = []; let own = true; // others: the animals' circles this tick (stage.movers without the visitors')
  const circ = []; const mine = []; const slim = []; // reused arrays: circles(), moversFor()
  const nanaCircle = { x: 0, z: 0, r: VIS.nanaR, nana: true };
  let nowT = 0; const stats = { tiers: [0, 0, 0, 0], posed: 0, slow: 1 }; // (slow: the far ones' poses this much rarer, frame-budget.js)

  /** Where its hips are (nana.js hipPoint, nothing made). */
  function hip(n, out) {
    const p = n.object3d.position, s = n.hipShift, h = n.object3d.rotation.y;
    if (s.x === 0 && s.z === 0) { out.x = p.x; out.z = p.z; } else { const c = Math.cos(h), d = Math.sin(h); out.x = p.x + s.x * c + s.z * d; out.z = p.z - s.x * d + s.z * c; }
    return out;
  }
  const circleOf = (v) => hip(v.nana, v._circle ||= { x: 0, z: 0, r: VIS.bodyR, vid: v.id });
  /** The visitors as moving circles (stage.movers: Nana's walk and the ridden dog go round them); read at once, the array is used again. */
  function circles() {
    circ.length = 0; if (!own) return circ;
    for (const v of list) if (v.inScene && v.phase !== 'gone') circ.push(circleOf(v));
    return circ;
  }
  /** What visitor `v` walks round now: the animals, the visitors near it, Nana. */
  function moversFor(v) {
    mine.length = 0;
    if (v._way && nowT < v._way.through) { // (straight on: close by an animal, never through it; round Nana as ever)
      for (let i = 0; i < others.length; i += 1) { const m = others[i], c = slim[i] ||= { x: 0, z: 0, r: 0 }; c.x = m.x; c.z = m.z; c.r = (m.r || 0.3) * 0.5; mine.push(c); }
      hip(nana, nanaCircle); mine.push(nanaCircle); return mine;
    }
    for (const m of others) mine.push(m);
    if (at.length <= FEW) { for (const o of list) if (o !== v && o.inScene && o.phase !== 'gone') mine.push(circleOf(o)); } else {
      const p = v.nana.position, k = grid.near(p.x, p.z, NEAR_WALK);
      for (let i = 0; i < k; i += 1) { const o = at[grid.hits[i]]; if (o && o !== v && o.inScene) mine.push(circleOf(o)); }
    }
    hip(nana, nanaCircle); mine.push(nanaCircle);
    return mine;
  }
  /**
   * Between two people standing in its way a walker can go round and round: it steers off the one, then off the other, for
   * ever. What counts is the way left: no shorter for NO_WAY seconds, it stops steering round the visitors for THROUGH
   * seconds and goes straight on (separate() keeps them out of each other: those standing make room), and passes a lying
   * animal closer. Once a second each.
   */
  function squeezeStep(v) {
    const w = v.nana.walk; if (!w) { v._way = null; return; }
    let W = v._way; if (!W || W.walk !== w) { W = v._way = { walk: w, best: Infinity, since: nowT, next: 0, through: 0 }; }
    if (nowT < W.next) return; W.next = nowT + 1;
    let x = v.nana.position.x, z = v.nana.position.z, left = 0; for (const q of w.points) { left += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; }
    if (left < W.best - 0.25) { W.best = left; W.since = nowT; } else if (nowT - W.since > NO_WAY) { W.through = nowT + THROUGH; W.since = nowT + THROUGH; W.best = left; }
  }
  function gather() {
    own = false; others = stage.movers ? stage.movers() : others; own = true;
    at.length = 0; grid.reset();
    for (const v of list) if (v.inScene && v.phase !== 'gone') { const c = circleOf(v); at.push(v); grid.put(c.x, c.z); }
    grid.build();
  }

  /** Its size in the picture (px of 1080), or -1 out of it. */
  const ball = { center: batch.lens.pos.clone(), radius: SEEN_R };
  function sizeOf(s) {
    const L = batch.lens; ball.center.set(s.at.x, s.at.y + 0.6, s.at.z);
    if (!L.frustum.intersectsSphere(ball)) return -1;
    return (TALL * L.k) / Math.max(0.3, ball.center.distanceTo(L.pos));
  }
  /** Seconds between two poses of `v` now. */
  function secOf(v, s) {
    if (!batch.lens.on || isFull(v)) { v._tier = 0; return 0; }
    const px = sizeOf(s); v._tier = poseTier(px, v._tier ?? -1, px >= 0);
    return poseSec(v._tier) * (v._tier > 1 ? stats.slow : 1);
  }

  /** The feet on the floor, a seat's height once the hips are over it (as the stage does for her). */
  const _h = { x: 0, z: 0 };
  function settleY(v, dt) {
    const n = v.nana, spot = !n.walk && n.atSpot ? n.spots[n.atSpot] : null;
    const hp = spot && spot.seat ? hip(n, _h) : n.position;
    const near = spot && Math.hypot(spot.x - hp.x, spot.z - hp.z) < (spot.seat ? 0.08 : 0.2);
    const want = near && spot.y != null ? spot.y : ground(n.position.x, n.position.z);
    n.position.y += (want - n.position.y) * (1 - Math.exp(-dt * 16));
  }
  /** Every visitor one frame on: worked out if it is its turn, drawn where it is on the way. */
  function step(dt) {
    nowT += dt; stats.posed = 0; stats.tiers.fill(0);
    let lag = 0;
    for (const v of list) {
      const n = v.nana; if (!v.inScene) continue;
      squeezeStep(v);
      if (!v._crowd) { v._crowd = { batched: batch.add(n), sim: nowT - dt, from: nowT - dt }; v._turn = lag++; }
      const c = v._crowd, s = c.batched ? batch.slots.get(n) : null;
      if (!s) { n.update(dt); if (!v.carried) settleY(v, dt); continue; } // (no room in the batch: its own meshes, as before)
      if (nowT > c.sim + dt * 0.25) { // (not for a sliver of a frame: the walk's planted foot divides by the step)
        const sec = secOf(v, s); let k = poseEvery(sec, dt);
        // (a new tier starts at a different frame for each: the work is spread, not all of a tier in one frame)
        if (k > 1 && c.k !== k) { c.k = k; k = 1 + (v._turn++ % k); } else c.k = k;
        while (k > 1 && nowT + (k - 1) * dt - c.sim > MAX_STEP) k -= 1;
        const ahead = k === 1 && Math.abs(c.sim - (nowT - dt)) < 1e-6;
        const h = ahead ? dt : nowT + (k - 1) * dt - c.sim;
        batch.mark(n); c.from = nowT - dt; c.sim = ahead ? nowT : c.sim + h;
        n.update(h); if (!v.carried) settleY(v, h);
        batch.pose(n, k > 1); stats.posed += 1;
      }
      stats.tiers[v._tier || 0] += 1;
    }
  }
  /** After everything has moved them (duo, separate): where each is drawn, up to the GPU. */
  function draw() {
    for (const v of list) {
      const c = v._crowd; if (!c || !c.batched || !v.inScene) continue;
      const span = c.sim - c.from; batch.place(v.nana, span > 1e-6 ? Math.min(1, (nowT - c.from) / span) : 1);
    }
    batch.flush();
  }

  /**
   * Nobody in anybody: two too near are pushed apart (a seated or carried one stays; the free side only). As before, three
   * passes over the pairs in the list's order, Nana last; the pairs only of those near each other.
   */
  const SLACK = 0.3; // m: more than three passes move anybody
  let pairs = new Int32Array(256); const bodies = [];
  function separate(isFixed, skip, free, st) {
    let n = 0; grid.reset();
    for (const v of list) {
      if (!v.inScene || v.carried || skip(v)) continue;
      const b = bodies[n] || (bodies[n] = { v: null, x: 0, z: 0, fixed: false, r: 0 }); n += 1;
      b.v = v; hip(v.nana, b); b.fixed = isFixed(v); b.r = VIS.bodyR; grid.put(b.x, b.z);
    }
    const N = bodies[n] || (bodies[n] = { v: null, x: 0, z: 0, fixed: true, r: 0 }); N.v = null; hip(nana, N); N.fixed = true; N.r = VIS.nanaR; grid.put(N.x, N.z);
    grid.build();
    const reach = Math.max(2 * VIS.bodyR, VIS.bodyR + VIS.nanaR) + SLACK; let m = 0;
    for (let i = 0; i <= n; i += 1) {
      const k = grid.near(bodies[i].x, bodies[i].z, reach);
      for (let h = 0; h < k; h += 1) {
        const j = grid.hits[h]; if (j <= i || (bodies[i].fixed && bodies[j].fixed)) continue;
        if (m + 2 > pairs.length) { const p = new Int32Array(pairs.length * 2); p.set(pairs); pairs = p; }
        pairs[m] = i; pairs[m + 1] = j; m += 2;
      }
    }
    for (let pass = 0; pass < 3; pass += 1) for (let q = 0; q < m; q += 2) {
      const A = bodies[pairs[q]], B = bodies[pairs[q + 1]];
      const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz), need = A.r + B.r;
      if (d >= need) continue;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0, gap = need - d + 0.005;
      const ka = A.fixed ? 0 : B.fixed ? 1 : 0.5, kb = 1 - ka;
      if (!push(A, -nx * gap * ka, -nz * gap * ka, free)) push(B, nx * gap, nz * gap, free);
      else if (!push(B, nx * gap * kb, nz * gap * kb, free)) push(A, -nx * gap, -nz * gap, free);
      st.pushes += 1;
    }
  }
  /** One moved if its place is free; true also for nothing to do. */
  function push(o, x, z, free) {
    if (!o.v || (x === 0 && z === 0)) return true;
    const p = o.v.nana.position; if (!free(p.x + x, p.z + z)) return false;
    p.x += x; p.z += z; o.x += x; o.z += z; return true;
  }
  function drop(v) { batch.remove(v.nana); v._crowd = null; }
  return { batch, gather, step, draw, separate, circles, moversFor, drop, stats, POSE };
}
