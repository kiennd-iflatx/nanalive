// The camera with visitors (docs/VISITORS.md "Camera check"): over many places × visitor positions, every over-the-shoulder
// the director offers keeps its rule (the visitor's head and shoulder ≤ 25 % of the frame at one edge, Nana's face whole,
// clear and on a third, seen from in front) and every two-shot shows both faces three-quarter on the side of the 180° line;
// a talk keeps that side over all its cuts. Measured here again with this file's own projection (not the director's helper).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../../stage/src/index.js';
import { createNana } from '../../stage/src/nana/nana.js';
import { visitorLookData, VISITOR_SCALE } from '../../stage/src/nana/visitor-look.js';
import { zooHome } from '../src/zoo-layout.js';
import { readStageState, readPerson } from '../../director/live-v2.js';
import { createDirector } from '../../director/core.js';
import { STREAM_STYLE_V2 } from '../../director/shots.js';

const ASPECT = 16 / 9; const CHEAT = 0.6; // (app/src/visitors.js: the two cheat open toward the camera's side)
function proj(pose, p) { // an independent pinhole projection: -1..1
  const d = norm(sub(pose.target, pose.pos)); const hl = Math.hypot(d.x, d.z) || 1e-6; const r = { x: -d.z / hl, y: 0, z: d.x / hl };
  const u = { x: r.y * d.z - r.z * d.y, y: r.z * d.x - r.x * d.z, z: r.x * d.y - r.y * d.x }; const v = sub(p, pose.pos); const z = dot(v, d);
  const t = Math.tan((pose.fov * Math.PI) / 360); return z <= 1e-3 ? null : { x: dot(v, r) / (z * t * ASPECT), y: dot(v, u) / (z * t) };
}
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }); const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
/** The visible share of the frame a cloud of points covers (its screen box clipped to the frame), and that box. */
function cover(pose, pts) {
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  for (const p of pts) { const q = proj(pose, p); if (!q) continue; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  const c = { x0: Math.max(-1, x0), x1: Math.min(1, x1), y0: Math.max(-1, y0), y1: Math.min(1, y1) };
  return { share: c.x1 > c.x0 && c.y1 > c.y0 ? ((c.x1 - c.x0) * (c.y1 - c.y0)) / 4 : 0, box: c };
}
const ball = (h, r) => { const out = []; for (let i = 0; i < 26; i += 1) { const a = (i / 26) * 2 * Math.PI; const b = ((i * 7) % 26) / 26 * Math.PI - Math.PI / 2; out.push({ x: h.x + r * Math.cos(b) * Math.cos(a), y: h.y + r * Math.sin(b), z: h.z + r * Math.cos(b) * Math.sin(a) }); } return out; };
const angle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI;
const faceAway = (s, pos) => angle(Math.atan2(pos.x - s.x, pos.z - s.z), Math.atan2(Math.cos(s.heading), -Math.sin(s.heading)));
const sideOf = (a, b, p) => { const lx = b.x - a.x; const lz = b.z - a.z; const l = Math.hypot(lx, lz) || 1; return (lx * (p.z - a.z) - lz * (p.x - a.x)) / l; };

async function setup() {
  const stage = await createStage(null, { home: zooHome(), library: false });
  const v = createNana({ lookData: visitorLookData(4242) }); v.object3d.scale.setScalar(VISITOR_SCALE); stage.scene.add(v.object3d);
  return { stage, n: stage.nana, v };
}
function cheat(n, v, side) { // both turn to each other, then CHEAT toward `side` of the line her → visitor
  const lx = v.position.x - n.position.x; const lz = v.position.z - n.position.z; const l = Math.hypot(lx, lz); const px = (-lz / l) * side; const pz = (lx / l) * side; const k = Math.tan(CHEAT);
  n.heading = Math.atan2(lx / l + px * k, lz / l + pz * k); v.heading = Math.atan2(-lx / l + px * k, -lz / l + pz * k);
}
function read(stage, v) { stage.update(1 / 30); v.update(1 / 30); return readStageState({ stage, talking: true, people: [readPerson(v, 'v1', { talking: false })] }); }

const PLACES = [[0, 1.3], [0, 3.6], [10, -12.9], [12.6, -11.2], [29.3, 35.8], [26.5, 28.5], [11, 4.4], [-9.8, 4.2], [-1.1, 8.2], [-7.4, 17.5], [5, 6], [-3, -3]];
test('over many places × visitor positions: every over-the-shoulder keeps its rule, every two-shot both faces on the line\'s side; one of them is always there', async () => {
  const { stage, n, v } = await setup();
  let cases = 0, withOts = 0, withTwo = 0, withAny = 0, ots = 0, two = 0;
  for (const [x, z] of PLACES) for (const dist of [1.5, 2.1, 2.8]) for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * 2 * Math.PI; const vx = x + Math.sin(a) * dist; const vz = z + Math.cos(a) * dist;
    if (stage.nav.blocked(x, z) || stage.nav.blocked(vx, vz)) continue;
    n.position.set(x, stage.home.heightAt(x, z), z); v.position.set(vx, stage.home.heightAt(vx, vz), vz);
    const d = createDirector({ seed: 7 + k, ...STREAM_STYLE_V2 });
    d.hint({ focus: 'v1' });
    cheat(n, v, 1); d.tick(read(stage, v), 0.1);
    const side = d.line ? d.line.side : 1; cheat(n, v, side);
    for (let i = 0; i < 3; i += 1) read(stage, v);
    const st = read(stage, v); d.tick(st, 0.1);
    cases += 1;
    const N = st.nana; const G = st.people[0];
    const O = d.shots('OTS', st); const T = d.shots('TWO', st);
    if (O.length) withOts += 1; if (T.length) withTwo += 1; if (O.length || T.length) withAny += 1;
    for (const pose of O) {
      ots += 1;
      const near = cover(pose, [...ball(G.head, G.head.r * 1.05), ...(G.box ? [[G.box.min.x, G.box.min.z], [G.box.max.x, G.box.max.z], [G.box.min.x, G.box.max.z], [G.box.max.x, G.box.min.z]].flatMap(([bx, bz]) => [{ x: bx, y: G.head.y - G.head.r * 1.05, z: bz }, { x: bx, y: G.head.y - G.head.r * 1.05 - 0.35, z: bz }]) : [])]);
      assert.ok(near.share <= 0.26, `the visitor's head ${Math.round(near.share * 100)}% at ${x},${z}`);
      assert.ok(near.share >= 0.02 && (near.box.x1 >= 0.95 || near.box.x0 <= -0.95), 'the visitor\'s shoulder in the picture, at one edge');
      const face = cover(pose, ball(N.head, N.head.r * 0.85)).box; const c = proj(pose, N.head);
      assert.ok(face.x0 > -0.97 && face.x1 < 0.97 && face.y0 > -0.97 && face.y1 < 0.97, 'her face whole in the frame');
      assert.ok(Math.abs(c.x) >= 0.1 && Math.abs(c.x) <= 0.62 && c.y > -0.2 && c.y < 0.62, `her face on a third (${c.x.toFixed(2)}, ${c.y.toFixed(2)})`);
      const ov = Math.max(0, Math.min(face.x1, near.box.x1) - Math.max(face.x0, near.box.x0)) * Math.max(0, Math.min(face.y1, near.box.y1) - Math.max(face.y0, near.box.y0));
      assert.ok(ov <= 0.12 * (face.x1 - face.x0) * (face.y1 - face.y0), 'the visitor\'s head off her face');
      assert.ok(faceAway(N, pose.pos) <= 66, 'her face from in front');
    }
    for (const pose of T) {
      two += 1;
      assert.ok(Math.sign(sideOf(N, G, pose.pos)) === side && Math.abs(sideOf(N, G, pose.pos)) >= 0.35, '180°: the two-shot on the line\'s side');
      assert.ok(faceAway(N, pose.pos) <= 73 && faceAway(G, pose.pos) <= 73, 'both faces three-quarter');
      for (const h of [N.head, G.head]) { const q = proj(pose, h); assert.ok(q && Math.abs(q.x) < 0.92 && Math.abs(q.y) < 0.92, 'both heads in the frame'); }
    }
  }
  console.log(`[camera-check] cases ${cases}: over-the-shoulder offered in ${withOts}, two-shot in ${withTwo}, one of them in ${withAny} (poses checked: ${ots} OTS, ${two} TWO)`);
  assert.ok(cases >= 150, `cases ${cases}`);
  assert.ok(withAny / cases >= 0.95, `a talk shot in ${withAny}/${cases}`);
  assert.ok(withOts / cases >= 0.5, `an over-the-shoulder in ${withOts}/${cases}`);
});

test('a talk over a minute: every cut on one side of the line (180°), two-shots and over-the-shoulders among them', async () => {
  const { stage, n, v } = await setup();
  for (const [x, z, a] of [[0, 3.6, 0.4], [10, -12.9, 2.2], [-1.1, 8.2, 4]]) {
    n.position.set(x, 0, z); v.position.set(x + Math.sin(a) * 2, 0, z + Math.cos(a) * 2);
    const d = createDirector({ seed: 11, ...STREAM_STYLE_V2 }); d.hint({ focus: 'v1' });
    let side = null; const seen = {}; const sides = new Set();
    for (let t = 0; t < 70; t += 0.1) {
      const ls = d.line ? d.line.side : 1; cheat(n, v, ls);
      const st = read(stage, v); const u = t % 9; st.nana.talking = u < 3; st.people[0].talking = u >= 5 && u < 7; // (her line, a pause, the visitor's bubble, a pause)
      const out = d.tick(st, 0.1);
      if (out && out.cut && d.current) {
        seen[d.current.type] = (seen[d.current.type] || 0) + 1;
        if (d.line) { side = d.line.side; const s = sideOf(st.nana, st.people[0], out.pose.pos); if (Math.abs(s) >= 0.35 && d.current.type !== 'EST') sides.add(Math.sign(s)); }
      }
    }
    if (process.env.DBG) console.log('DBG', JSON.stringify(d.log.slice(-12).map((e) => [e.t, e.from, e.to, e.reason]))); assert.ok(side != null, 'a line taken');
    assert.equal(sides.size, 1, `cuts on both sides at ${x},${z}: ${JSON.stringify(seen)}`);
    assert.ok((seen.TWO || 0) + (seen.OTS || 0) >= 2, `talk shots at ${x},${z}: ${JSON.stringify(seen)}`);
  }
});
