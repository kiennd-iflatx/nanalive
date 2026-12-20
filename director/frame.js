/**
 * The director's camera maths (pure, plain { x, y, z } objects: no THREE, no DOM; tested in live-director.test.js).
 *
 * Conventions (the game's): a person's `heading` h walks them along (cos h, -sin h) in x, z (game/nav.js); an
 * AZIMUTH is the direction from a subject to the camera, az → (sin az, cos az), the same angle app.viewFocus.yaw and
 * building-view.js use (π/4 = the camera on the +x +z side). A pose is { pos, target, fov } for a perspective camera
 * with zoom 1 that looks from pos at target, world up +y.
 */

const DEG = Math.PI / 180;
export const PERSON_H = 1.9; // a person of the game (and Nana at scale 1) from feet to the top of the head, m

export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** The unit way a heading walks (x, z). */
export const forwardOf = h => ({ x: Math.cos(h), z: -Math.sin(h) });
/** The azimuth a person faces (a camera at this azimuth sees her face). */
export const facingAz = h => Math.atan2(Math.cos(h), -Math.sin(h));
/** Azimuth of `p` seen from `c` (x, z). */
export const azOf = (c, p) => Math.atan2(p.x - c.x, p.z - c.z);
/** Unsigned angle between two azimuths, degrees. */
export const angleDeg = (a, b) => Math.abs(wrap(a - b)) / DEG;
/** Which side of the line a→b the point p is on: > 0 left of it, < 0 right; |value| = distance from the line, m. */
export function lineSide(a, b, p) {
  const lx = b.x - a.x, lz = b.z - a.z, l = Math.hypot(lx, lz) || 1;
  return (lx * (p.z - a.z) - lz * (p.x - a.x)) / l;
}

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = a => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
/** The camera's right and up for a look direction d (unit): right is horizontal, as a camera with world up has it. */
function basis(d) {
  const hl = Math.hypot(d.x, d.z) || 1e-6;
  const r = { x: -d.z / hl, y: 0, z: d.x / hl };
  const u = { x: r.y * d.z - r.z * d.y, y: r.z * d.x - r.x * d.z, z: r.x * d.y - r.y * d.x }; // r × d
  return { r, u };
}

/** Where `p` shows on screen for `pose` (normalised device coordinates -1..1, `behind` when it is behind the lens). */
export function project(pose, p, aspect = 16 / 9) {
  const d = norm(sub(pose.target, pose.pos)), { r, u } = basis(d), v = sub(p, pose.pos);
  const z = dot(v, d), tanV = Math.tan(pose.fov * DEG / 2), tanH = tanV * aspect;
  if (z <= 1e-3) return { x: 0, y: 0, depth: z, behind: true };
  return { x: dot(v, r) / (z * tanH), y: dot(v, u) / (z * tanV), depth: z, behind: false };
}
/** The unit direction through the screen point (nx, ny) (-1..1) of `pose`. */
export function rayDir(pose, nx, ny, aspect = 16 / 9) {
  const d = norm(sub(pose.target, pose.pos)), { r, u } = basis(d), tanV = Math.tan(pose.fov * DEG / 2), tanH = tanV * aspect;
  return norm(add(add(d, r, nx * tanH), u, ny * tanV));
}
/**
 * How much of the frame's near edge is filled by the scene (0 … 1): a few short rays from the lens through the
 * corners and the bottom middle, `reach` metres each. A tree trunk or a bush right before the lens (half the
 * picture a green blur) is what this catches; `blocked(from, to)` = the scene's sight test.
 */
export function foreground(pose, blocked, reach, aspect = 16 / 9) {
  if (!blocked) return 0;
  const pts = [[-0.85, -0.6], [0.85, -0.6], [-0.85, 0.55], [0.85, 0.55], [0, -0.8]];
  let hit = 0;
  for (const [nx, ny] of pts) {
    const dir = rayDir(pose, nx, ny, aspect), end = add(pose.pos, dir, reach);
    if (blocked(end, pose.pos)) hit++;
  }
  return hit / pts.length;
}
/**
 * How much of the picture something near the lens covers (0 … 1): a grid of rays (cols × rows) over the whole frame,
 * `reach` metres each (the near part of the way to her: a fence post, a porch post, a trunk between the lens and her
 * that the five corner rays of `foreground` slip past). The share of rays that hit = the share of the picture covered.
 */
export function coverShare(pose, blocked, reach, aspect = 16 / 9, cols = 8, rows = 5, groundY = null) {
  if (!blocked || !(reach > 0.4)) return 0;
  let hit = 0;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const nx = -1 + (2 * i + 1) / cols, ny = -1 + (2 * j + 1) / rows;
    const dir = rayDir(pose, nx, ny, aspect);
    // (a ray into the ground ends 0.12 m over her feet: a rug, a step stone are the ground, not a cover; a plank or a crate from the ground up is)
    let r = reach;
    if (groundY != null && dir.y < -1e-3) r = Math.min(r, (pose.pos.y - groundY - 0.12) / -dir.y);
    if (!(r > 0.4)) continue;
    // the whole ray from the lens: exact (blocked.seg) when the sight has it, else the sight test with its ends moved
    // out (it leaves the first 0.35 m and the last 0.2 m of a line untested: a plank at the lens would slip by)
    if (typeof blocked.seg === 'function' ? blocked.seg(pose.pos, add(pose.pos, dir, r)) : blocked(add(pose.pos, dir, r + 0.2), add(pose.pos, dir, -0.35))) hit++;
  }
  return hit / (cols * rows);
}
/** On screen (with a margin: 1 = the frame's edge). */
export function inFrame(pose, p, aspect = 16 / 9, edge = 1) {
  const s = project(pose, p, aspect);
  return !s.behind && Math.abs(s.x) <= edge && Math.abs(s.y) <= edge;
}

/**
 * The point to look at from `pos` so that `focus` shows at (sx, sy) on screen (rule of thirds, lead room). A couple of
 * corrections of the small-angle guess: exact to a fraction of a percent for the thirds and the lenses used here.
 */
export function aimAt(pos, focus, sx, sy, fov, aspect = 16 / 9) {
  const tanV = Math.tan(fov * DEG / 2), tanH = tanV * aspect, dist = Math.hypot(focus.x - pos.x, focus.y - pos.y, focus.z - pos.z) || 1;
  let g = norm(sub(focus, pos));
  for (let i = 0; i < 4; i++) {
    const { r, u } = basis(g), v = sub(focus, pos), z = Math.max(1e-3, dot(v, g));
    const ex = sx - dot(v, r) / (z * tanH), ey = sy - dot(v, u) / (z * tanV);
    if (Math.abs(ex) < 1e-4 && Math.abs(ey) < 1e-4) break;
    g = norm(add(add(g, r, -ex * tanH), u, -ey * tanV));
  }
  return add(pos, g, dist);
}

/**
 * The subject's focus point for a shot (her eyes for a close-up, her hips for a wide, her hands a step ahead for an insert).
 * With her measured box (`subj.box`: the app's world box of her meshes) the height is a share of the box: right seated or lying.
 */
export function focusOf(spec, subj) {
  const f = forwardOf(subj.heading || 0), ahead = spec.ahead || 0, b = subj.box;
  if (b) return { x: (b.min.x + b.max.x) / 2 + f.x * ahead, y: b.min.y + spec.focusH * (b.max.y - b.min.y), z: (b.min.z + b.max.z) / 2 + f.z * ahead };
  const H = subj.height || PERSON_H;
  return { x: subj.x + f.x * ahead, y: subj.y + spec.focusH * H, z: subj.z + f.z * ahead };
}

/** Her points to frame: the corners of her measured box, else a column from her feet to the top of her head. */
export function bodyPoints(subj) {
  const b = subj.box;
  if (b) { const out = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push({ x, y, z }); return out; }
  const H = subj.height || PERSON_H;
  return [{ x: subj.x, y: subj.y, z: subj.z }, { x: subj.x, y: subj.y + H, z: subj.z }];
}
/** Her size to frame a shot by (m): her height standing or seated, most of her length lying. */
export function extentOf(subj) {
  const b = subj.box;
  if (!b) return subj.height || PERSON_H;
  return Math.max(b.max.y - b.min.y, 0.7 * Math.max(b.max.x - b.min.x, b.max.z - b.min.z));
}
/**
 * How much of the picture she fills (0 … 1): her on-screen extent, clipped to the frame, over the frame's height (her
 * length counts when she lies across the picture). 0 when no part of her is in the frame.
 */
export function shareOf(pose, subj, aspect = 16 / 9) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of bodyPoints(subj)) {
    const s = project(pose, p, aspect);
    if (s.behind) continue;
    x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y);
  }
  const cx = Math.min(1, x1) - Math.max(-1, x0), cy = Math.min(1, y1) - Math.max(-1, y0);
  if (!(cx > 0) || !(cy > 0)) return 0;
  return Math.min(1, Math.max(cy, cx * aspect) / 2);
}
/** Her hands (the app's world points of her two hands), else one point a step ahead of her at hand height. */
export function handsOf(subj, ahead = 0.3) {
  if (subj.hands && subj.hands.length) return subj.hands;
  const f = forwardOf(subj.heading || 0), H = subj.height || PERSON_H;
  return [{ x: subj.x + f.x * ahead, y: subj.y + 0.42 * H, z: subj.z + f.z * ahead }];
}
/** Does her own head (a ball: the app's `subj.head` { x, y, z, r }) stand between the lens and point p? */
export function headHides(pos, p, head, k = 0.85) {
  if (!head) return false;
  const d = sub(p, pos), l2 = dot(d, d) || 1e-9, t = Math.max(0, Math.min(1, dot(sub(head, pos), d) / l2));
  if (t >= 0.97) return false;
  const c = add(pos, d, t);
  return Math.hypot(c.x - head.x, c.y - head.y, c.z - head.z) < (head.r || 0.35) * k;
}

/**
 * The thing she holds as a segment { a, b } (a rod, a broom: the app's `subj.prop`): does it hide her head or stand huge before
 * the lens? True when a sample of it that is nearer than her head lands on the head's disc in the picture, or when any part of
 * it inside the frame is nearer than `near` metres (a pole through the picture). `margin`: the disc's size k.
 */
export function propHides(pose, seg, head, aspect = 16 / 9, near = 1.6, margin = 1.15) {
  if (!seg || !seg.a || !seg.b) return false;
  const h = head ? project(pose, head, aspect) : null;
  const hr = head && h && !h.behind ? (head.r || 0.3) * margin / (h.depth * Math.tan(pose.fov * DEG / 2)) : 0;
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, p = { x: seg.a.x + (seg.b.x - seg.a.x) * t, y: seg.a.y + (seg.b.y - seg.a.y) * t, z: seg.a.z + (seg.b.z - seg.a.z) * t };
    const s = project(pose, p, aspect);
    if (s.behind) continue;
    if (Math.abs(s.x) <= 1 && Math.abs(s.y) <= 1 && s.depth < near) return true;
    if (h && !h.behind && s.depth < h.depth - 0.05 && Math.hypot((s.x - h.x) * aspect, s.y - h.y) < hr) return true;
  }
  return false;
}

/**
 * Lead room: the screen side (x sign) her focus point goes to. Facing (or walking) to screen right → she sits on the
 * left third, and the other way round; facing the lens or away from it → `fallback`.
 */
export function leadSign(pos, focus, heading, fallback = 1) {
  const d = norm(sub(focus, pos)), { r } = basis(d), f = forwardOf(heading || 0);
  const s = f.x * r.x + f.z * r.z;
  return s > 0.25 ? -1 : s < -0.25 ? 1 : fallback;
}

/**
 * The pose of a one-subject shot from azimuth `az` (radians). `o`: aspect, pitchMin (degrees), floor (camera never
 * lower than subj.y + floor), sx (force the screen x sign), dist (metres, instead of spec.dist × height), focus (a point
 * instead of the subject's own: the dollhouse frames the room's middle).
 */
export function poseFor(spec, subj, az, o = {}) {
  const H = subj.height || PERSON_H, aspect = o.aspect || 16 / 9;
  const focus = o.focus || focusOf(spec, subj);
  const pitch = (o.pitch != null ? o.pitch : Math.max(spec.pitch, o.pitchMin || -90)) * DEG, d = o.dist || spec.dist * H;
  const pos = { x: focus.x + Math.sin(az) * Math.cos(pitch) * d, y: focus.y + Math.sin(pitch) * d, z: focus.z + Math.cos(az) * Math.cos(pitch) * d };
  if (o.floor != null) pos.y = Math.max(pos.y, subj.y + o.floor);
  const sign = o.sx != null ? o.sx : leadSign(pos, focus, subj.heading, az >= 0 ? 1 : -1);
  const sx = Math.abs(spec.third[0]) * sign, sy = spec.third[1];
  return { pos, target: aimAt(pos, focus, sx, sy, spec.fov, aspect), fov: spec.fov, az, focus, sx, sy };
}

/**
 * Over the shoulder of `near` (the one whose back is to us) onto `far` (the one we see), on `side` (+1 / -1) of the line
 * from Nana to her guest. `nana`/`guest` decide the line, so both reverse shots keep the same side.
 */
export function otsPose(spec, near, far, side, line, o = {}) {
  const aspect = o.aspect || 16 / 9, Hn = near.height || PERSON_H;
  const lx = line.b.x - line.a.x, lz = line.b.z - line.a.z, ll = Math.hypot(lx, lz) || 1;
  const px = -lz / ll, pz = lx / ll; // left of the line a→b: lineSide(a, b, a + p) > 0
  const bx = near.x - far.x, bz = near.z - far.z, bl = Math.hypot(bx, bz) || 1; // from the far one through the near one
  const pos = {
    x: near.x + bx / bl * spec.back + px * side * spec.shoulder,
    y: o.y != null ? o.y : near.y + Hn * 0.78, // (o.y: the eye line asked for, e.g. the far one's eyes when the near one is small)
    z: near.z + bz / bl * spec.back + pz * side * spec.shoulder,
  };
  const focus = focusOf(spec, far);
  // the near one's shoulder shows on one side of the frame: the far one goes to the third on the other side
  const look = { pos, target: focus, fov: spec.fov }, shoulder = project(look, { x: near.x, y: near.y + Hn * 0.8, z: near.z }, aspect);
  const sx = -Math.abs(spec.third[0]) * (shoulder.x >= 0 ? 1 : -1), sy = spec.third[1];
  return { pos, target: aimAt(pos, focus, sx, sy, spec.fov, aspect), fov: spec.fov, az: azOf(far, pos), focus, sx, sy };
}

/**
 * How much of her the scene hides from a camera at `pos` (0 clear … 1 hidden): six test rays, to her body and to her
 * face (left, middle, right); a face ray counts twice. `blocked(from, to)` = the scene's sight test; people (standing
 * cylinders) block too, but those in `skipIds` (her, the shoulder of an over-the-shoulder).
 */
export function blockedShare(pos, subj, blocked, people = [], skipIds = []) {
  const b = subj.box, c = b ? { x: (b.min.x + b.max.x) / 2, y: b.min.y, z: (b.min.z + b.max.z) / 2 } : subj;
  const H = b ? b.max.y - b.min.y : subj.height || PERSON_H, d = azOf(c, pos), px = Math.cos(d), pz = -Math.sin(d); // sideways to the view
  let n = 0, hit = 0;
  for (const [up, w] of [[0.5, 1], [0.8, 2]]) for (const side of [-0.2, 0, 0.2]) {
    const p = { x: c.x + px * side, y: c.y + up * H, z: c.z + pz * side };
    n += w;
    if ((blocked && blocked(pos, p)) || peopleBlock(pos, p, people, skipIds)) hit += w;
  }
  return hit / n;
}
/** Does a person (a standing cylinder) stand on the segment from → to? `skip`: ids that may (the shoulder of an over-the-shoulder). */
export function peopleBlock(from, to, people, skip = [], r = 0.3) {
  for (const q of people) {
    if (!q || skip.includes(q.id)) continue;
    const dx = to.x - from.x, dz = to.z - from.z, l2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((q.x - from.x) * dx + (q.z - from.z) * dz) / l2));
    if (t <= 0.02 || t >= 0.98) continue;
    const cx = from.x + dx * t, cz = from.z + dz * t, y = from.y + (to.y - from.y) * t;
    if (Math.hypot(q.x - cx, q.z - cz) < r && y > q.y && y < q.y + (q.height || PERSON_H)) return true;
  }
  return false;
}

/* ── Visitors (docs/VISITORS.md "Camera check"): the two-shot and the over-the-shoulder from a visitor to Nana ── */
const headOf = (s) => s.head || { x: s.x, y: (s.y || 0) + 0.8 * (s.height || PERSON_H), z: s.z, r: 0.3 };
/** A rectangle on screen (ndc) round a box's corners or a ball: { x0, x1, y0, y1 } (null: wholly behind the lens). */
export function screenRect(pose, pts, aspect = 16 / 9) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, any = false;
  for (const p of pts) { const q = project(pose, p, aspect); if (q.behind) continue; any = true; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  return any ? { x0, x1, y0, y1 } : null;
}
const ballPts = (c, r) => { const out = []; for (const dx of [-r, r]) for (const dy of [-r, r]) for (const dz of [-r, r]) out.push({ x: c.x + dx, y: c.y + dy, z: c.z + dz }); return out; };
const clipRect = (a) => (a ? { x0: Math.max(-1, a.x0), x1: Math.min(1, a.x1), y0: Math.max(-1, a.y0), y1: Math.min(1, a.y1) } : null);
const areaOf = (a) => (a && a.x1 > a.x0 && a.y1 > a.y0 ? (a.x1 - a.x0) * (a.y1 - a.y0) : 0);
const meet = (a, b) => (a && b ? { x0: Math.max(a.x0, b.x0), x1: Math.min(a.x1, b.x1), y0: Math.max(a.y0, b.y0), y1: Math.min(a.y1, b.y1) } : null);
/** The near one's head and shoulders (the part an over-the-shoulder shows): its head as a ball and its body's box from the shoulders up. */
export function headShoulderPts(s) {
  const h = headOf(s), r = (h.r || 0.3) * 1.05, b = s.box;
  const pts = ballPts(h, r);
  if (b) { const top = h.y - r; const lo = top - 0.35; for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) for (const y of [lo, top]) pts.push({ x, y, z }); }
  return pts;
}
/** The angle (°) between where a face looks (the person's heading) and the way to the lens: 0 = straight in, 90 = profile. */
export function faceOff(subj, pos) { return angleDeg(azOf(subj, pos), facingAz(subj.heading || 0)); }
/**
 * The over-the-shoulder rule: the near one's head and shoulder take at most `max` of the frame, at one edge (wholly on one
 * side of the middle); the far one's face whole in the picture, not under the near head, on a third line (|x| in [xMin, xMax],
 * y in [yMin, yMax]) on the other side, seen within faceDeg of its front. -> { ok, share, why }
 */
export function otsCheck(pose, near, far, aspect = 16 / 9, o = {}) {
  const max = o.max ?? 0.25, faceDeg = o.faceDeg ?? 65, xMin = o.xMin ?? 0.12, xMax = o.xMax ?? 0.6, yMin = o.yMin ?? -0.15, yMax = o.yMax ?? 0.6;
  const nr = clipRect(screenRect(pose, headShoulderPts(near), aspect));
  const share = areaOf(nr) / 4;
  if (share > max) return { ok: false, share, why: `near ${Math.round(share * 100)}%` };
  if (share < (o.min ?? 0.03)) return { ok: false, share, why: 'no shoulder' }; // (the near one out of the picture: a single, not an over-the-shoulder)
  // (at one edge: the near one cut by the frame's side, its visible part on that side; never across the middle)
  if (nr && !((nr.x1 >= 0.97 && nr.x0 > -0.1) || (nr.x0 <= -0.97 && nr.x1 < 0.1))) return { ok: false, share, why: 'near not at an edge' };
  const fh = headOf(far), fr = screenRect(pose, ballPts(fh, (fh.r || 0.3) * 0.9), aspect);
  if (!fr || fr.x0 < -0.95 || fr.x1 > 0.95 || fr.y0 < -0.95 || fr.y1 > 0.95) return { ok: false, share, why: 'her face cut' };
  if (areaOf(meet(fr, nr)) > 0.1 * areaOf(fr)) return { ok: false, share, why: 'near head over her face' };
  const c = project(pose, fh, aspect), ax = Math.abs(c.x);
  if (ax < xMin || ax > xMax || c.y < yMin || c.y > yMax) return { ok: false, share, why: 'her face off the thirds' };
  if (nr && Math.sign(c.x) === Math.sign((nr.x0 + nr.x1) / 2)) return { ok: false, share, why: 'same side' };
  if (faceOff(far, pose.pos) > faceDeg) return { ok: false, share, why: 'her face turned away' };
  return { ok: true, share };
}
/**
 * A two-shot of a and b (Nana and the one she talks to): the lens on `side` of the line a→b (lineSide > 0 for +1), off the
 * middle of their heads, swung `swing`° round it, at the distance that holds both heads and their bodies from the hips up
 * (k: a little wider), at their eye line (the taller one's eyes), aimed at the middle of the two.
 */
export function twoPose(spec, a, b, side, o = {}) {
  const aspect = o.aspect || 16 / 9, ha = headOf(a), hb = headOf(b);
  const lx = hb.x - ha.x, lz = hb.z - ha.z, ll = Math.hypot(lx, lz) || 1;
  const sw = (o.swing || 0) * DEG, px0 = (-lz / ll) * side, pz0 = (lx / ll) * side;
  const px = px0 * Math.cos(sw) - pz0 * Math.sin(sw), pz = px0 * Math.sin(sw) + pz0 * Math.cos(sw);
  const mid = { x: (ha.x + hb.x) / 2, z: (ha.z + hb.z) / 2 };
  const top = Math.max(ha.y + (ha.r || 0.3), hb.y + (hb.r || 0.3)) + 0.12, low = Math.min(a.y || 0, b.y || 0) + 0.25 * Math.min(a.height || PERSON_H, b.height || PERSON_H);
  const tanV = Math.tan((spec.fov * DEG) / 2), tanH = tanV * aspect;
  const span = ll + 2 * Math.max(ha.r || 0.3, hb.r || 0.3) + 0.5; // (both heads whole, a margin at the sides)
  const across = Math.abs(Math.cos(sw)); // (swung round, the two stand nearer in the picture)
  const d = Math.max(((span * Math.max(0.45, across)) / 2) / (tanH * 0.82), ((top - low) / 2) / (tanV * 0.9)) * (o.k || 1);
  const eye = Math.max(ha.y, hb.y) - 0.05;
  const pos = { x: mid.x + px * d, y: eye + Math.tan((spec.pitch || 0) * DEG) * d, z: mid.z + pz * d };
  const focus = { x: mid.x, y: (top + low) / 2 + 0.05, z: mid.z };
  return { pos, target: aimAt(pos, focus, 0, spec.third ? spec.third[1] * 0.3 : 0, spec.fov, aspect), fov: spec.fov, az: azOf(mid, pos), focus, sx: 0, sy: 0 };
}
/** The two-shot's own rule: both heads whole in the picture and apart, both faces seen three-quarter (within faceDeg of their front). */
export function twoCheck(pose, a, b, aspect = 16 / 9, o = {}) {
  const faceDeg = o.faceDeg ?? 72;
  // (two people far apart are a wide picture, not a two-shot: both faces too small)
  { const A = headOf(a), B = headOf(b); if (Math.hypot(A.x - B.x, A.z - B.z) > (o.maxApart ?? 4.5)) return { ok: false, why: 'too far apart' }; }
  const ra = screenRect(pose, ballPts(headOf(a), (headOf(a).r || 0.3) * 0.9), aspect), rb = screenRect(pose, ballPts(headOf(b), (headOf(b).r || 0.3) * 0.9), aspect);
  for (const r of [ra, rb]) if (!r || r.x0 < -0.92 || r.x1 > 0.92 || r.y0 < -0.92 || r.y1 > 0.92) return { ok: false, why: 'a head cut' };
  if (areaOf(meet(ra, rb)) > 0.15 * Math.min(areaOf(ra), areaOf(rb))) return { ok: false, why: 'heads over each other' };
  // (from the hips up: both bodies' middles in the picture too, not only the heads)
  for (const s of [a, b]) { if (!s.box) continue; const m = project(pose, { x: (s.box.min.x + s.box.max.x) / 2, y: s.box.min.y + 0.35 * (s.box.max.y - s.box.min.y), z: (s.box.min.z + s.box.max.z) / 2 }, aspect); if (m.behind || Math.abs(m.x) > 0.95 || m.y < -0.95) return { ok: false, why: 'a body cut' }; }
  const fa = faceOff(a, pose.pos), fb = faceOff(b, pose.pos);
  if (fa > faceDeg || fb > faceDeg) return { ok: false, why: `a face away ${Math.round(Math.max(fa, fb))}°` };
  return { ok: true, fa, fb };
}
