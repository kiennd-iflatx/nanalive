// Round 7 of the new stage's camera: the kitchen filmed as one set (a held master wide while she moves between its
// spots, her spot's own shots once she stays), walks planned from her route (no shot she walks away from before its
// end), a world beat framed for itself (the chimney smoke, the washing line), an indoor wide inside the walls.
// Each rule is also turned off once: the same scene must then show the fault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../core.js';
import { STREAM_STYLE_V2 } from '../shots.js';
import { project, angleDeg } from '../frame.js';

const DT = 1 / 30;
const HOUSE = { x0: -6, z0: -8.6, x1: 6, z1: 0 };
/** Her at (x, z), walking along (cos h, -sin h); box, head, hands as the app measures them. */
function nanaAt(x, z, h, o = {}) {
  const f = { x: Math.cos(h), z: -Math.sin(h) };
  return { id: 'nana', x, y: 0, z, heading: h, walkHeading: h, height: 1.46, act: null, moving: false, talking: false,
    box: { min: { x: x - 0.35, y: 0, z: z - 0.35 }, max: { x: x + 0.35, y: 1.46, z: z + 0.35 } }, head: { x, y: 1.05, z, r: 0.37 },
    hands: [{ x: x + f.x * 0.3 - f.z * 0.15, y: o.handsY || 0.62, z: z + f.z * 0.3 + f.x * 0.15 }, { x: x + f.x * 0.3 + f.z * 0.15, y: o.handsY || 0.62, z: z + f.z * 0.3 - f.x * 0.15 }], ...o };
}
/** The heading that faces the stage's spot facing a (she faces (sin a, cos a)). */
const faceOf = a => Math.atan2(-Math.cos(a), Math.sin(a));
/** A sight of boxes (exact segment / box test) with .seg and .near. */
function sightOf(boxes) {
  const seg = (p, q, k) => { let t0 = 0, t1 = 1; for (const a of ['x', 'y', 'z']) { const d = q[a] - p[a]; if (Math.abs(d) < 1e-9) { if (p[a] < k.min[a] || p[a] > k.max[a]) return false; continue; } let u = (k.min[a] - p[a]) / d, w = (k.max[a] - p[a]) / d; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return false; } return true; };
  const s = (from, to) => { const l = Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z); if (l < 0.2) return false; const f = 0.15 / l, a = { x: to.x + (from.x - to.x) * f, y: to.y + (from.y - to.y) * f, z: to.z + (from.z - to.z) * f }; return boxes.some(k => seg(a, from, k)); };
  s.seg = (p, q) => boxes.some(k => seg(p, q, k));
  s.near = (p, r) => boxes.some(k => Math.hypot(Math.max(k.min.x - p.x, 0, p.x - k.max.x), Math.max(k.min.y - p.y, 0, p.y - k.max.y), Math.max(k.min.z - p.z, 0, p.z - k.max.z)) < r);
  return s;
}
const box = (x, z, w, d, h, y0 = 0) => ({ min: { x: x - w / 2, y: y0, z: z - d / 2 }, max: { x: x + w / 2, y: y0 + h, z: z + d / 2 } });

/* ── the kitchen ── */
const SPOTS = { stove: [-4.32, -7.25, 0], counter: [-2.5, -7.25, 0], sink: [-5, -5.5, -Math.PI / 2], diningTable: [-3, -3.62, 0] };
const SET = (() => { const pts = Object.values(SPOTS).map(([x, z, f]) => ({ x, z, facing: f })); return { name: 'kitchen', pts, box: { x0: -5.9, x1: -1.6, z0: -8.15, z1: -2.72 } }; })();
const KITCHEN = [box(-4.2, -6.6, 0.9, 0.7, 0.9), box(-2.5, -6.6, 1.4, 0.6, 0.9), box(-5.6, -5.5, 0.5, 0.9, 0.9), box(-3, -3, 1.2, 0.8, 0.75), box(-3, -3.75, 0.45, 0.45, 1.0), box(-3, -2.25, 0.45, 0.45, 1.0)];
/** Her day in the kitchen: [spot, seconds there] in turn, walking between at 1.1 m/s; her state each tick. */
function kitchenDay(plan) {
  const out = [];
  let [x, z] = SPOTS[plan[0][0]];
  for (let i = 0; i < plan.length; i++) {
    const [name, stay] = plan[i], [sx, sz, sf] = SPOTS[name];
    if (Math.hypot(sx - x, sz - z) > 0.05) {
      const L = Math.hypot(sx - x, sz - z), h = Math.atan2(-(sz - z), sx - x), x0 = x, z0 = z;
      for (let t = 0; t < L / 1.1; t += DT) { const k = t * 1.1 / L; out.push({ n: nanaAt(x0 + (sx - x0) * k, z0 + (sz - z0) * k, h, { moving: true, path: [{ x: sx, z: sz }] }), spot: null }); }
      x = sx; z = sz;
    }
    for (let t = 0; t < stay; t += DT) out.push({ n: nanaAt(sx, sz, faceOf(sf), { act: 'life_cook', handsY: 0.98 }), spot: name }); // (her hands over the stove top, the counter)
  }
  return out;
}
const CAMS = { stove: [{ shot: 'MED', pos: [-4.32, 1.15, -4.6] }, { shot: 'INSERT', pos: [-3.72, 1.05, -5.9] }, { shot: 'MED34', pos: [-2.72, 1.2, -5.0] }] }; // (home.json)
const kstate = (n, spot) => ({ spotCams: spot && !n.moving ? CAMS[spot] || null : null, people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'house', indoor: true, house: HOUSE, spot, beat: null, nana: n, set: SET });
function runKitchen(rules, seed, plan) {
  const d = createDirector({ seed, sight: sightOf(KITCHEN), ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
  const frames = kitchenDay(plan), cuts = [];
  let masterT = 0, roamT = 0, stopT = 0, moving = false, last = null;
  for (const f of frames) {
    const wasMaster = !!(d.current && d.current.master), o = d.tick(kstate(f.n, f.spot), DT);
    if (f.n.moving) { moving = true; stopT = 0; } else { if (moving) moving = false; stopT += DT; }
    const roam = f.n.moving || stopT < 6;
    if (o.cut && last) cuts.push({ t: o.t, to: o.shot.type, why: o.entry && o.entry.reason, stopT, roam, fromMaster: wasMaster });
    if (roam && o.t > 3) { roamT += DT; if (d.current && d.current.master) masterT += DT; }
    last = o;
  }
  return { cuts, master: masterT / Math.max(1e-6, roamT) };
}
const ROAM = [['stove', 3], ['counter', 4], ['sink', 2], ['diningTable', 3], ['stove', 2], ['counter', 3], ['sink', 4], ['diningTable', 2], ['stove', 3], ['counter', 2], ['sink', 3], ['diningTable', 3]];

test('kitchen: while she moves between its spots the master wide holds (she roams on it, it is never cut for a thing across her or her walk); with the rule off the shots round her are', () => {
  const FAULT = /^(covered|hidden|walk-away|walk-in|behind-head)/;
  let onCuts = 0, onMaster = 0, offFaults = 0;
  for (const seed of [1, 2, 3, 4]) {
    const on = runKitchen({}, seed, ROAM), off = runKitchen({ setMaster: false }, seed, ROAM);
    onCuts += on.cuts.length; onMaster += on.master;
    assert.deepEqual(on.cuts.filter(c => c.fromMaster && FAULT.test(c.why || '')).map(c => `${seed}:${c.why}`), []);
    offFaults += off.cuts.filter(c => FAULT.test(c.why || '')).length;
  }
  assert.ok(onMaster / 4 >= 0.75, `master share of her roaming ${(onMaster / 4).toFixed(2)}`);
  assert.ok(onCuts <= 24, `cuts with the master (4 runs of ~62 s, 6 sink stops with her back): ${onCuts}`);
  assert.ok(offFaults >= 2, `rule off: ${offFaults} cuts for a thing across her or her walk`);
});

test('kitchen: she stays at the stove: the cut to her spot\'s own shot comes only after she stayed 6 s; with the rule off the master never gives way', () => {
  const plan = [['counter', 2], ['stove', 40]];
  for (const seed of [1, 2, 3]) {
    const on = runKitchen({}, seed, plan);
    const settle = on.cuts.find(c => c.why === 'set:settle');
    assert.ok(settle && settle.stopT >= 6 && /^(MED|INSERT)$/.test(settle.to), `seed ${seed}: ${JSON.stringify(on.cuts)}`);
    const off = runKitchen({ setSettle: 1e9 }, seed, plan);
    assert.ok(!off.cuts.some(c => c.why === 'set:settle'), 'rule off: no settle cut');
  }
});

/* ── walks ── */
/** A walk across an open yard with a few things about, from a to b (via a corner), at 1.1 m/s; the director's shot all along. */
function runWalk(rules, seed, route) {
  const boxes = [box(4, 4, 1, 1, 1.2), box(-5, 6, 0.4, 0.4, 2.5), box(2, -6, 2, 1, 1.6)];
  const d = createDirector({ seed, sight: sightOf(boxes), ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
  const st = n => ({ people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'yard', indoor: false, spot: null, beat: null, nana: n });
  // she stands at the start a while (a shot is on), then walks
  const [sx, sz] = route[0], h0 = Math.atan2(-(route[1][1] - sz), route[1][0] - sx);
  for (let t = 0; t < 20; t += DT) d.tick(st(nanaAt(sx, sz, h0, { act: 'life_water' })), DT);
  let away = 0, awayEarly = 0, total = 0;
  const legs = []; let L = 0;
  for (let i = 1; i < route.length; i++) { const l = Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]); legs.push(l); L += l; }
  let s0 = 0;
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i], l = legs[i - 1], h = Math.atan2(-(bz - az), bx - ax);
    for (let t = 0; t < l / 1.1; t += DT) {
      const k = t * 1.1 / l, x = ax + (bx - ax) * k, z = az + (bz - az) * k;
      const o = d.tick(st(nanaAt(x, z, h, { moving: true, path: route.slice(i).map(([px, pz]) => ({ x: px, z: pz })) })), DT);
      // the test's own measure: the lens more than 135° behind her way
      const camAz = Math.atan2(o.pose.pos.x - x, o.pose.pos.z - z), wayAz = Math.atan2(bx - ax, bz - az);
      const isAway = angleDeg(camAz, wayAz) > 135 && o.shot.type !== 'EST' && o.shot.type !== 'FOLLOW';
      if (isAway) { away += DT; if (L - (s0 + t * 1.1) > 4 * 1.1) awayEarly += DT; }
      total += DT;
    }
    s0 += l;
  }
  return { awayEarly, away, total };
}
const ROUTES = [[[0, 0], [8, 0], [8, 8]], [[0, 0], [-10, 3]], [[6, 8], [0, 8], [-6, 2]], [[-3, -3], [5, 5]], [[0, 10], [0, -2]], [[7, -1], [-6, -1], [-6, 6]]];

test('walks: planned from her route, she never walks away from the lens before the last 4 s of a walk; with the plan off she does', () => {
  const bad = [], badOff = [];
  for (const [i, r] of ROUTES.entries()) for (const seed of [1, 2, 3]) {
    const on = runWalk({}, seed, r);
    if (on.awayEarly > 1.05) bad.push(`${i}/${seed}: ${on.awayEarly.toFixed(1)} s`);
    const off = runWalk({ walkPlan: false }, seed, r);
    if (off.awayEarly > 1.05) badOff.push(i);
  }
  assert.deepEqual(bad, []);
  assert.ok(badOff.length >= 2, `rule off: walks away early in ${badOff.length} walks`);
});

/* ── a world beat framed for itself ── */
test('the chimney smokes: the next cut frames the chimney top and the smoke over it from outside the house, ≥ 8 s, then back to her; without the frame the smoke is out of the picture', () => {
  const chim = { x: -4.2, z: -7.0 }, r = 4.4;
  const frame = { key: 'steam', at: { x: chim.x, y: r + 0.85, z: chim.z }, look: { x: chim.x, y: 3.6, z: chim.z }, pts: [{ x: chim.x, y: r + 0.85, z: chim.z }, { x: chim.x, y: r + 2.2, z: chim.z }], dist: [10, 15], heights: [1.7, 2.2], fov: 40, side: -Math.PI / 4, sideK: 180 };
  const smoke = frame.pts[1];
  for (const withFrame of [true, false]) {
    let framed = 0;
    for (const seed of [1, 2, 3]) {
      const d = createDirector({ seed, sight: sightOf([]), ...STREAM_STYLE_V2 });
      const n = nanaAt(-4.32, -7.25, faceOf(0), { act: 'life_cook' });
      const st = { people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'house', indoor: true, house: HOUSE, spot: 'stove', beat: null, nana: n };
      d.tick(st, DT);
      d.event({ kind: 'world', priority: 2, point: smoke, ...(withFrame ? { frame } : {}) });
      let at = null, pose = null, back = null;
      for (let i = 0; i < 30 * 50 && back == null; i++) {
        const o = d.tick(st, DT);
        if (o.cut && o.entry && o.entry.reason === 'event:world') { at = o.t; pose = o.pose; }
        else if (o.cut && at != null) back = { t: o.t - at, type: o.shot.type };
      }
      const q = pose && project(pose, smoke), outside = pose && !(pose.pos.x > HOUSE.x0 && pose.pos.x < HOUSE.x1 && pose.pos.z > HOUSE.z0 && pose.pos.z < HOUSE.z1);
      if (q && !q.behind && Math.abs(q.x) <= 0.85 && Math.abs(q.y) <= 0.85 && outside) {
        framed++;
        if (withFrame) assert.ok(back && back.t >= 8, `seed ${seed}: held ${back && back.t}`);
      }
    }
    if (withFrame) assert.equal(framed, 3, 'framed with the frame');
    else assert.ok(framed < 3, 'without the frame the smoke is not framed every time');
  }
});

test('an indoor wide (she at a desk facing the back wall) stands ≥ 0.3 m inside the walls; with the rule off it stands at the wall', () => {
  const X = 0.6, Z = -7.9; // (her chair close to the back wall: a front wide has no room)
  const picks = (rules) => {
    const out = [];
    for (let seed = 1; seed <= 8; seed++) {
      const d = createDirector({ seed, sight: sightOf([box(X, Z - 0.5, 1.2, 0.5, 0.78)]), ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
      const n = nanaAt(X, Z, faceOf(Math.PI), { act: 'life_write', handsY: 0.84, height: 1.1, box: { min: { x: X - 0.3, y: 0, z: Z - 0.3 }, max: { x: X + 0.3, y: 1.1, z: Z + 0.3 } }, head: { x: X, y: 0.9, z: Z - 0.05, r: 0.37 } });
      const st = { people: [], room: null, openAz: null, day: 0, phase: 'day', place: 'house', indoor: true, house: HOUSE, spot: 'desk', beat: null, nana: n };
      d.tick(st, DT);
      for (let k = 0; k < 3; k++) { d.force(k % 2 ? 'MED' : 'WIDE'); const o = d.tick(st, DT); if (o.cut && o.shot.type === 'WIDE') out.push(o.pose.pos); }
    }
    return out.map(p => Math.min(p.x - HOUSE.x0, HOUSE.x1 - p.x, p.z - HOUSE.z0, HOUSE.z1 - p.z));
  };
  const on = picks({}), off = picks({ indoorInWide: 0 });
  assert.ok(on.length >= 6, `wides ${on.length}`);
  assert.deepEqual(on.filter(m => m < 0.3).map(m => m.toFixed(2)), []);
  assert.ok(off.some(m => m < 0.3), `rule off: ${off.map(m => m.toFixed(2))}`);
});

