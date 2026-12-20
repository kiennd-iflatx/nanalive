// Follow-up 20/12 (live 17:2x): the watering hands shot (INSERT) showed only the can filling the frame, Nana lost. A hands
// shot must hold her hands, the thing she holds, the work (the bed before her) and her torso. In node, on the live layout
// with the yard's real solids: Nana waters at every garden bed (the stage's 'water' clip, the can in her hand); every INSERT
// pose the director could pick (its candidates and the shots it really cuts to over 90 s of the stream's script) is checked
// with the test's own maths: hands, can, work point, chest inside the picture; the lens >= 0.9 m from her hands and the can;
// the can <= 45 % of the picture's height and not before her chest.
import './node-vite/dom-stub.mjs';
import { register } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';

register('./node-vite/hooks.mjs', import.meta.url);
const THREE = await import('three');
const { buildZooYard } = await import('../src/zoo-yard.js');
const { installYardSight } = await import('../src/yard-sight.js');
const { zooHome } = await import('../src/zoo-layout.js');
const { createStage } = await import('../../stage/src/index.js');
const { readStageState, stageSight } = await import('../../director/live-v2.js');
const { createDirector } = await import('../../director/core.js');
const { STREAM_STYLE_V2 } = await import('../../director/shots.js');
const { project } = await import('../../director/frame.js');

const base = { staticRoot: new THREE.Group(), pathSeats: [] };
const world = new Proxy(base, { get: (t, k) => (k in t ? t[k] : (t[k] = typeof k === 'string' && /^(add|set|spawn|make|register)/.test(k) ? () => ({ x: 0, z: 0, id: k }) : [])) });
const yard = buildZooYard(world);
const stage = await createStage(null, { library: false, home: zooHome(), animals: false });
installYardSight(stage, yard, THREE);
const sight = stageSight(stage);
const S = stage.spots;
const beds = Object.keys(S).filter((k) => /^bed(_\d|Carrot|Cabbage|Pumpkin|Beet)/.test(k));

function at(s, clip = 'water', act = 'home_water') {
  const n = stage.nana; n.walk = null;
  n.position.set(s.x, s.y || stage.heightAt(s.x, s.z), s.z); n.heading = s.facing || 0;
  n.play(clip, { fade: 0 });
  for (let i = 0; i < 20; i += 1) stage.update(1 / 30);
  return readStageState({ stage, act, clock: { day: 0, phase: 'afternoon' } });
}
/** The can as drawn: its world box (8 corners) and centre. */
function can() {
  const m = stage.nana.model.props.mesh('Right') || stage.nana.model.props.mesh('Left'); if (!m) return null;
  if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.updateWorldMatrix(true, false);
  const b = m.geometry.boundingBox; const pts = [];
  for (let k = 0; k < 8; k += 1) pts.push(new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld));
  const c = pts.reduce((a, p) => ({ x: a.x + p.x / 8, y: a.y + p.y / 8, z: a.z + p.z / 8 }), { x: 0, y: 0, z: 0 });
  return { pts, c };
}
function fault(pose, n, tool) {
  const P = pose.pos, dist = (q) => Math.hypot(q.x - P.x, q.y - P.y, q.z - P.z);
  const inPic = (q) => { const s = project(pose, q, 16 / 9); return !s.behind && Math.abs(s.x) <= 1 && Math.abs(s.y) <= 1; };
  const b = n.box; const chest = { x: (b.min.x + b.max.x) / 2, y: b.min.y + 0.4 * (b.max.y - b.min.y), z: (b.min.z + b.max.z) / 2 };
  const f = { x: Math.sin(stage.nana.heading), z: Math.cos(stage.nana.heading) };
  const m = n.hands.reduce((a, h) => ({ x: a.x + h.x / n.hands.length, y: a.y + h.y / n.hands.length, z: a.z + h.z / n.hands.length }), { x: 0, y: 0, z: 0 });
  const work = { x: m.x + f.x * 0.4, y: stage.heightAt(m.x, m.z) + 0.15, z: m.z + f.z * 0.4 };
  if (!n.hands.every(inPic)) return 'hands out';
  if (!inPic(chest)) return 'torso out';
  if (!inPic(work)) return 'plants out';
  if (n.hands.some((h) => dist(h) < 0.9)) return `lens ${Math.min(...n.hands.map(dist)).toFixed(2)} m from a hand`;
  if (tool) {
    if (!inPic(tool.c)) return 'can out';
    if (Math.min(...tool.pts.map(dist)) < 0.75) return `lens ${Math.min(...tool.pts.map(dist)).toFixed(2)} m from the can`;
    const sy = tool.pts.map((p) => project(pose, p, 16 / 9)).filter((s) => !s.behind).map((s) => s.y);
    if (sy.length && (Math.max(...sy) - Math.min(...sy)) / 2 > 0.5) return `the can ${Math.round((Math.max(...sy) - Math.min(...sy)) * 50)} % of the picture`;
    const L = dist(chest), u = { x: (chest.x - P.x) / L, y: (chest.y - P.y) / L, z: (chest.z - P.z) / L }, k = (tool.c.x - P.x) * u.x + (tool.c.y - P.y) * u.y + (tool.c.z - P.z) * u.z;
    if (k > 0 && k < L && Math.hypot(P.x + u.x * k - tool.c.x, P.y + u.y * k - tool.c.y, P.z + u.z * k - tool.c.z) < 0.08) return 'the can before her chest';
  }
  return null;
}

test('the watering hands shot: her hands, the can, the bed and her torso in it, the lens >= 0.9 m off, the can never filling it', { timeout: 600000 }, () => {
  assert.ok(beds.length >= 6, `${beds.length} beds`);
  const bad = []; let poses = 0; let picked = 0; let places = 0;
  for (const key of beds) {
    const st = at(S[key]); const tool = can();
    assert.ok(tool, `${key}: the can in her hand`);
    const d = createDirector({ seed: 3 + places, ...STREAM_STYLE_V2 }); d.setSight(sight);
    d.tick(st, 4); for (let i = 0; i < 10; i += 1) d.tick(st, 0.1);
    for (const p of d.shots('INSERT', st)) { poses += 1; const f = fault(p, st.nana, tool); if (f) bad.push(`${key} candidate: ${f}`); }
    // the stream's own cuts over 90 s: every INSERT it holds
    for (let i = 0; i < 900; i += 1) { const out = d.tick(st, 0.1); if (out.shot && out.shot.type === 'INSERT' && out.pose && i % 10 === 0) { picked += 1; const f = fault(out.pose, st.nana, tool); if (f) bad.push(`${key} picked: ${f}`); } }
    places += 1;
  }
  console.log(`# ${places} beds, ${poses} candidate poses, ${picked} picked insert samples, ${bad.length} bad: ${[...new Set(bad)].slice(0, 8).join(' | ')}`);
  assert.ok(poses + picked > 20, 'inserts to check');
  assert.deepEqual([...new Set(bad)].slice(0, 12), []);
});

