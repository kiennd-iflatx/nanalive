// The camera on the new stage never stands inside a thing or in her, keeps its distance from her, is never covered by a
// thing near the lens, and its insert shows her hands, its medium shot her hands and her face. Checked on random
// cluttered yards (posts, crates, planks, a coop wall round her) by measures of the test's OWN (exact ray / box maths),
// not the director's. Each rule is also turned OFF once: the same yards must then show a fault (a test that passes with
// its rule off tests nothing).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector, seeded } from '../core.js';
import { STREAM_STYLE_V2 } from '../shots.js';
import { project, rayDir } from '../frame.js';

const MARGIN = 0.12;  // the lens at least this far outside any thing
const CLEAR = 0.45;   // … and this far from her body's box and her head's surface
const NEAR_CLEAR = 0.3; // … (a hands insert: near.js NEAR.clear)
const COVER = 0.15;   // a thing near the lens covers at most this share of the picture

/** Where the segment a→b first enters box k (0..1), or null (slab test). */
function segBox(a, b, k, grow = 0) {
  let t0 = 0, t1 = 1;
  for (const ax of ['x', 'y', 'z']) {
    const d = b[ax] - a[ax], lo = k.min[ax] - grow, hi = k.max[ax] + grow;
    if (Math.abs(d) < 1e-9) { if (a[ax] < lo || a[ax] > hi) return null; continue; }
    let u = (lo - a[ax]) / d, v = (hi - a[ax]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 > t1) return null;
  }
  return t0;
}
const inBox = (p, k, g = 0) => p.x > k.min.x - g && p.x < k.max.x + g && p.y > k.min.y - g && p.y < k.max.y + g && p.z > k.min.z - g && p.z < k.max.z + g;
const boxDist = (p, b) => Math.hypot(Math.max(b.min.x - p.x, 0, p.x - b.max.x), Math.max(b.min.y - p.y, 0, p.y - b.max.y), Math.max(b.min.z - p.z, 0, p.z - b.max.z));
const box = (x, z, w, d, h, y0 = 0) => ({ min: { x: x - w / 2, y: y0, z: z - d / 2 }, max: { x: x + w / 2, y: y0 + h, z: z + d / 2 } });

/**
 * The scene's sight test as the new stage's page has it (app/src/main-v2.js: director/live-v2.js boxSight): blocked(from,
 * to) leaves the first 0.15 m at her end untested (what her hands are on); seg(a, b) the whole segment, exact; near(p, r)
 * a thing within r of p.
 */
const sightOf = (boxes) => {
  const blocked = (from, to) => {
    const len = Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z); if (len < 0.2) return false;
    const k = 0.15 / len, a = { x: to.x + (from.x - to.x) * k, y: to.y + (from.y - to.y) * k, z: to.z + (from.z - to.z) * k };
    return boxes.some(b => !inBox(to, b) && segBox(a, from, b) != null);
  };
  blocked.seg = (a, b) => boxes.some(k => segBox(a, b, k) != null);
  blocked.near = (p, r) => boxes.some(b => boxDist(p, b) < r);
  return blocked;
};

/** The new Nana at x, z facing h (1.52 m with her hat, the head ball at 1.09 m), standing or bent over her work. */
function nanaAt(x, z, h, bent) {
  const fx = Math.cos(h), fz = -Math.sin(h), H = bent ? 1.0 : 1.52, reach = bent ? 0.5 : 0.28, hy = bent ? 0.25 : 0.5;
  const hands = [-1, 1].map(s => ({ x: x + fx * reach + s * fz * 0.18, y: hy, z: z + fz * reach - s * fx * 0.18 }));
  const head = bent ? { x: x + fx * 0.3, y: 0.75, z: z + fz * 0.3, r: 0.37 } : { x, y: 1.09, z, r: 0.37 };
  const pts = [...hands, { x: x - 0.4, y: 0, z: z - 0.4 }, { x: x + 0.4, y: H, z: z + 0.4 }, { x: head.x + 0.4, y: head.y, z: head.z + 0.4 }, { x: head.x - 0.4, y: head.y, z: head.z - 0.4 }];
  const b = { min: { x: Math.min(...pts.map(p => p.x)), y: 0, z: Math.min(...pts.map(p => p.z)) }, max: { x: Math.max(...pts.map(p => p.x)), y: H, z: Math.max(...pts.map(p => p.z)) } };
  return { id: 'nana', x, y: 0, z, heading: h, height: H, box: b, hands, head, moving: false, talking: false, act: bent ? 'home_pick' : 'home_stir' };
}

/** A random cluttered yard round her (seeded): posts, crates, planks, sometimes a coop wall behind her, sometimes the home's camera point in a thing or at her. */
function yard(seed) {
  const r = seeded(seed), h = (r() * 2 - 1) * Math.PI, n = nanaAt(0, 0, h, r() < 0.4), boxes = [];
  const gap = (a, b) => Math.max(a.min.x - b.max.x, b.min.x - a.max.x, a.min.z - b.max.z, b.min.z - a.max.z); // (metres between two boxes, < 0 overlapping)
  const free = (b) => gap(b, n.box) > 0.2; // (nothing in her or at her hands: what she works on is below them)
  const count = 3 + Math.floor(r() * 7);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = 0.8 + r() * 2.6, x = Math.sin(a) * d, z = Math.cos(a) * d, kind = r();
    const b = kind < 0.4 ? box(x, z, 0.14, 0.14, 2.4) : kind < 0.75 ? box(x, z, 0.4 + r() * 0.4, 0.4 + r() * 0.4, 0.5 + r() * 0.8) : r() < 0.5 ? box(x, z, 1.6 + r(), 0.06, 0.6 + r() * 1.4) : box(x, z, 0.06, 1.6 + r(), 0.6 + r() * 1.4);
    if (free(b)) boxes.push(b);
  }
  if (r() < 0.4) { const a = h + Math.PI + (r() - 0.5), d = 0.9 + r() * 0.6; boxes.push(Math.abs(Math.sin(a)) > 0.7 ? box(Math.sin(a) * d, 0, 0.08, 4, 1.8) : box(0, Math.cos(a) * d, 4, 0.08, 1.8)); }
  const spotCams = [];
  if (r() < 0.5) { const b = boxes[Math.floor(r() * boxes.length)]; if (b) spotCams.push({ shot: r() < 0.5 ? 'MED' : 'WIDE', pos: [(b.min.x + b.max.x) / 2, Math.min(b.max.y - 0.05, 1.1), (b.min.z + b.max.z) / 2] }); }
  if (r() < 0.3) spotCams.push({ shot: 'MED', pos: [n.x + (Math.cos(h) + Math.sin(h)) * 0.6, 1.0, n.z + (-Math.sin(h) + Math.cos(h)) * 0.6] }); // (at her, 45° round)
  if (r() < 0.6) spotCams.push({ shot: 'INSERT', pos: [n.x + Math.cos(h) * 0.3, 2.0, n.z - Math.sin(h) * 0.3] }); // (right over her: bent, her head over her hands)
  return { n, boxes, spotCams };
}

/** The test's own measures of a pose: inside a thing, distance to her, the cover, her hands and face. */
function faults(type, pose, n, boxes) {
  const out = [], p = pose.pos;
  if (boxes.some(b => inBox(p, b, MARGIN))) out.push('inside');
  // (near shots 20/12: the hands insert stands 0.6-0.9 m from her hands, so 0.3 m from her body's box / head (near.js NEAR.clear) as from any solid)
  const clear = type === 'INSERT' ? NEAR_CLEAR : CLEAR;
  if (boxDist(p, n.box) < clear || Math.hypot(p.x - n.head.x, p.y - n.head.y, p.z - n.head.z) < n.head.r + clear) out.push('near');
  const f = { x: (n.box.min.x + n.box.max.x) / 2, y: (n.box.min.y + n.box.max.y) / 2, z: (n.box.min.z + n.box.max.z) / 2 }, reach = 0.6 * Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z);
  let hit = 0;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) {
    const d = rayDir(pose, -1 + (2 * i + 1) / 8, -1 + (2 * j + 1) / 5), r = d.y < 0 ? Math.min(reach, p.y / -d.y) : reach; // (a ray ends on the ground)
    const e = { x: p.x + d.x * r, y: p.y + d.y * r, z: p.z + d.z * r };
    if (boxes.some(b => segBox(p, e, b) != null)) hit++;
  }
  if (hit / 40 > COVER) out.push('cover');
  const seen = q => { const s = project(pose, q); if (s.behind || Math.abs(s.x) > 0.95 || Math.abs(s.y) > 0.95) return false; return !boxes.some(b => { const t = segBox(p, q, b); return t != null && t < 0.97; }); };
  const headOn = q => { const d = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z }, l2 = d.x * d.x + d.y * d.y + d.z * d.z, hc = n.head; const t = Math.max(0, Math.min(1, ((hc.x - p.x) * d.x + (hc.y - p.y) * d.y + (hc.z - p.z) * d.z) / l2)); return t < 0.97 && Math.hypot(p.x + d.x * t - hc.x, p.y + d.y * t - hc.y, p.z + d.z * t - hc.z) < hc.r * 0.85; };
  if (type === 'INSERT' && !n.hands.every(q => seen(q) && !headOn(q))) out.push('insert-hands');
  if (type === 'MED') {
    if (!n.hands.every(q => { const s = project(pose, q); return !s.behind && Math.abs(s.x) <= 0.95 && Math.abs(s.y) <= 0.95; })) out.push('med-face-only');
    const fc = project(pose, { x: n.head.x, y: n.head.y, z: n.head.z }); if (fc.behind || Math.abs(fc.x) > 1 || Math.abs(fc.y) > 1) out.push('med-no-face');
  }
  return out;
}

/** Every pose the director takes on the yards (each shot forced in turn), and the faults found. */
function survey(rules = {}, yards = 120) {
  const found = {};
  let poses = 0;
  for (let k = 1; k <= yards; k++) {
    const { n, boxes, spotCams } = yard(k * 7919);
    const d = createDirector({ seed: k, sight: sightOf(boxes), ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
    const st = { people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'yard', indoor: false, spot: 'coop', beat: null, nana: n, spotCams };
    let out = d.tick(st, 1 / 30);
    for (const type of ['INSERT', 'MED', 'WIDE', 'MED', 'INSERT']) {
      d.force(type);
      out = d.tick(st, 1 / 30);
      if (!out.cut) continue; // (no clean angle: the shot before stays, already checked)
      poses++;
      for (const f of faults(out.shot.type, out.pose, n, boxes)) (found[f] = found[f] || []).push(`yard ${k} ${out.shot.type}`);
    }
  }
  return { found, poses };
}

test('120 cluttered yards: the camera never in a thing, never at her, never covered, the insert shows her hands, the medium shot her hands and face', () => {
  const { found, poses } = survey({ spotLens: [5, 120] }); // (any lens for the home's points: only the rules keep the near ones out)
  assert.ok(poses >= 300, `only ${poses} shots taken`);
  for (const [k, v] of Object.entries(found)) assert.fail(`${k}: ${v.length} shots (${v.slice(0, 4).join(', ')})`);
});

test('each rule is load-bearing: turned off, the same yards show its fault', () => {
  const off = (rules, fault) => { const { found } = survey(rules); assert.ok((found[fault] || []).length > 0, `${fault} not caught with ${JSON.stringify(rules)} off`); };
  off({ lensClear: false }, 'inside');
  off({ bodyClear: null, headClear: null, spotLens: [5, 120] }, 'near'); // (any lens: the home's points next to her are takeable)
  off({ coverMax: null }, 'cover');
  // (the near shots built from her body (near.js) show her hands by construction: these two rules guard the old placement)
  off({ insertHands: false, nearShots: false }, 'insert-hands');
  off({ medHands: false, nearShots: false }, 'med-face-only');
});

test('she walks at the lens: the shot is cut before the lens is within 0.45 m of her, and the next one is not in her way', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const d = createDirector({ seed, sight: sightOf([]), ...STREAM_STYLE_V2 });
    let n = nanaAt(0, 0, 0, false); n.act = 'home_look';
    const st = () => ({ people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'yard', indoor: false, spot: 'bed_1', beat: null, nana: n });
    d.tick(st(), 1 / 30); d.force('MED'); let out = d.tick(st(), 1 / 30);
    // she turns to the lens and walks through it (1 m/s), on to 3 m beyond it
    const cam = out.pose.pos, h = Math.atan2(-(cam.z - n.z), cam.x - n.x), far = { x: cam.x + Math.cos(h) * 3, z: cam.z - Math.sin(h) * 3 };
    let minD = Infinity, x = n.x, z = n.z;
    for (let t = 0; t < 6; t += 1 / 30) {
      x += Math.cos(h) / 30; z -= Math.sin(h) / 30;
      n = { ...nanaAt(x, z, h, false), moving: true, act: null, path: [far] };
      out = d.tick(st(), 1 / 30);
      const p = out.pose.pos; minD = Math.min(minD, boxDist(p, n.box));
    }
    assert.ok(minD >= 0.45, `seed ${seed}: the lens came ${minD.toFixed(2)} m from her`);
  }
});

test('the home\'s bad camera points are passed over: at standing face height over her bent head (her cap only), under a slope, a post mid-picture', () => {
  const run = (n, cam, boxes = [], extra = {}, rules = {}) => {
    const d = createDirector({ seed: 3, sight: sightOf(boxes), ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
    const st = { people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'yard', indoor: false, spot: 'bedCarrot', beat: null, nana: n, spotCams: [cam], ...extra };
    d.tick(st, 1 / 30); d.force(cam.shot); const out = d.tick(st, 1 / 30);
    return Math.hypot(out.pose.pos.x - cam.pos[0], out.pose.pos.z - cam.pos[2]) < 0.05 && out.shot.type === cam.shot;
  };
  // bent over the carrots (facing +x), her face looking down; the point 2.4 m off at 1.02 m (her standing face height)
  const bent = { ...nanaAt(0, 0, 0, true), faceDir: { x: 0.55, y: -0.83, z: 0 } };
  const capCam = { shot: 'MED', pos: [2.26, 1.02, 0.82] };
  assert.equal(run(bent, capCam), false, 'took the point that sees only her cap');
  assert.equal(run(bent, capCam, [], {}, { faceCone: 0, nearShots: false }), true, '(the rule off: the point is taken; the near rule (near.js) refuses it too: her hands under her cap)');
  // on a hill: the ground rises to 1.4 m under the point
  const stand = nanaAt(0, 0, 0, false), hillCam = { shot: 'MED', pos: [2.0, 1.0, 0.8] };
  const ground = (x) => (x > 1.5 ? 1.4 : 0);
  assert.equal(run(stand, hillCam, [], { groundAt: ground }), false, 'took the point under the slope');
  assert.equal(run(stand, hillCam, [], { groundAt: ground }, { groundClear: null }), true, '(the rule off: taken)');
  // the well's post and bucket mid-picture, 65 % of the way from the point to her (beyond the usual cover reach)
  const wellCam = { shot: 'MED', pos: [2.6, 1.0, 0.9] };
  const post = [box(1.07, -0.16, 0.4, 0.4, 1.5)]; // (35 % of the way from her, 0.5 m off the line to her)
  assert.equal(run(stand, wellCam, post), false, 'took the point with the post mid-picture');
  assert.equal(run(stand, wellCam, post, {}, { spotCoverReach: null, coverFar: null }), true, '(the rules off: taken)');
});
