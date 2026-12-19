// stage-fix3, more from the camera operator: (1) at the jetty end, home_look: the head bone said 3/4 front, the picture
// was her back: is the head bone where the drawn face is? (it is: the look swings 120° in 2 s, headSpan tells the
// camera how far); (2) the roofs (house, porch, coop, shed, well) right in front of the lens on high angles: they fade.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { createNana } from '../src/nana/nana.js';
import { ACT_MAP } from '../src/act-map.js';

const stageP = createStage(null, { library: false });
const deg = (a) => (a * 180) / Math.PI;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

test('home_look at the jetty end: the head bone\'s +z is where the drawn face looks (≤ 4.5°), all through the motion', () => {
  const r = ACT_MAP.home_look; const box = new THREE.Box3(); const c1 = new THREE.Vector3(); const c2 = new THREE.Vector3();
  for (const clip of [r.clip, ...r.alt]) {
    const nana = createNana({}); nana.position.set(10, 0, 13.8); nana.heading = 1.5708; // (the jetty end)
    nana.anim.play(clip, { fade: 0 });
    for (let t = 0; t < 6; t += 0.25) {
      nana.update(0.25); nana.object3d.updateMatrixWorld(true);
      const m = nana.model; const q = m.bones.Head.getWorldQuaternion(new THREE.Quaternion());
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      const eyes = m.face.root.children.find((o) => o.visible && /eyes|blink/.test(o.name));
      box.setFromObject(eyes).getCenter(c1); box.setFromObject(m.parts.Head).getCenter(c2);
      const d = c1.sub(c2);
      const off = deg(wrap(Math.atan2(f.x, f.z) - Math.atan2(d.x, d.z)));
      assert.ok(Math.abs(off) <= 4.5, `${clip} t${t}: bone vs face ${off.toFixed(1)}°`); // (stage-motion: her breathing nods the neck a little)
    }
  }
});

test('headSpan: how far her face turns over a whole clip (look_around swings ±60°, standing still: none)', () => {
  const n = createNana({});
  const la = n.headSpan('look_around');
  assert.ok(la.swing > deg(0) && deg(la.swing) >= 100 && deg(la.max) >= 55 && deg(la.min) <= -55, JSON.stringify(la));
  assert.ok(Math.abs(deg(la.mid)) <= 5);
  assert.ok(deg(n.headSpan('idle_look').swing) >= 80);
  assert.ok(deg(n.headSpan('idle').swing) <= 2 && deg(n.headSpan('idle_shift').swing) <= 2);
  n.anim.play('look_around', { fade: 0 });
  assert.equal(n.headSpan(), la, 'the clip playing now');
});

// a camera at pos looking at look; the cutaway run a few frames (the fade glides) -> the roofs' opacity
function shot(s, pos, look, frames = 10) {
  const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 260);
  cam.position.set(...pos); cam.lookAt(new THREE.Vector3(...look)); cam.updateMatrixWorld(true);
  let r; for (let i = 0; i < frames; i += 1) r = s.cutaway(cam, { x: look[0], y: look[1], z: look[2] });
  return r.roofs;
}
const put = (s, spot) => { const p = s.spots[spot]; s.nana.stopWalk(); s.nana.position.set(p.x, p.y || 0, p.z); s.nana.heading = p.facing || 0; s.update(1 / 30); };

test('the coop, shed and well roofs are meshes of their own (so they can fade); the cameras are as they were', async () => {
  const s = await stageP;
  for (const id of ['coop', 'shed', 'well']) assert.ok(s.home.items[id].group.getObjectByName(`item:${id}:roof`), id);
  assert.deepEqual(s.home.roofs.map((r) => r.name), ['house', 'porch', 'shed', 'well', 'coop']);
});

test('a roof between the lens and her, or a step from the lens, goes see-through; an ordinary shot leaves them all', async () => {
  const s = await stageP;
  put(s, 'coop');
  let r = shot(s, [12.6, 2.4, 9.6], [9.4, 0.9, 7.0]); // (high, over the coop)
  assert.ok(r.coop <= 0.2, `over the coop ${r.coop}`);
  r = shot(s, [10.4, 2.05, 7.9], [9.4, 0.8, 6.8]); // (by the eave)
  assert.ok(r.coop <= 0.2, `by the eave ${r.coop}`);
  put(s, 'porch_rocker');
  r = shot(s, [2.4, 3.3, 3.0], [2.4, 0.8, 1.0]); // (high in front of the porch: through its roof)
  assert.ok(r.porch <= 0.2, `porch ${r.porch}`);
  put(s, 'well');
  r = shot(s, [6.9, 2.3, 4.0], [6.2, 0.9, 5.9]);
  assert.ok(r.well <= 0.2, `well ${r.well}`);
  // every camera point of every spot: nothing fades (they were chosen clear; the coop's roof behind her at the nest
  // box is the background, not before the lens)
  for (const spot of Object.keys(s.spots)) {
    put(s, spot);
    for (const c of s.cams(spot)) { const o = shot(s, c.pos, c.look); assert.ok(Object.values(o).every((a) => a === 1), `${spot} ${c.shot}: ${JSON.stringify(o)}`); }
  }
  // a wide shot from afar: as it is
  r = shot(s, [15, 10, 19], [-1, 0.5, -3]);
  assert.ok(Object.values(r).every((a) => a === 1), JSON.stringify(r));
});

test('the fade glides while the camera glides, at once on a cut; the shared material is never changed; it can be off', async () => {
  const s = await stageP;
  put(s, 'coop');
  shot(s, [15, 10, 19], [-1, 0.5, -3], 2);
  const coopRoof = s.home.items.coop.group.getObjectByName('item:coop:roof');
  const shared = coopRoof.material; const op0 = shared.opacity; const tr0 = shared.transparent;
  // glide in from 6 m to the eave in 20 cm steps (the first frame is a cut): never more than 0.12 a frame after it: never more than 0.12 a frame
  const from = new THREE.Vector3(10.4, 2.05, 13.9); const to = new THREE.Vector3(10.4, 2.05, 7.9);
  let prev = 1; let r;
  for (let i = 0; i <= 30; i += 1) {
    const p = from.clone().lerp(to, i / 30);
    r = shot(s, p.toArray(), [9.4, 0.8, 6.8], 1);
    if (i > 0) assert.ok(prev - r.coop <= 0.12 + 1e-6, `step ${i}: ${prev} -> ${r.coop}`);
    prev = r.coop;
  }
  assert.ok(r.coop < 0.5);
  // a cut: at once
  shot(s, [15, 10, 19], [-1, 0.5, -3], 1);
  r = shot(s, [12.6, 2.4, 9.6], [9.4, 0.9, 7.0], 1);
  assert.ok(r.coop <= 0.2, `cut ${r.coop}`);
  assert.equal(shared.opacity, op0); assert.equal(shared.transparent, tr0);
  assert.notEqual(coopRoof.material, shared, 'a faded copy');
  s.roofFade.enabled = false;
  r = shot(s, [12.6, 2.4, 9.6], [9.4, 0.9, 7.0], 1);
  assert.equal(r.coop, 1); assert.equal(coopRoof.material, shared);
  s.roofFade.enabled = true;
});
