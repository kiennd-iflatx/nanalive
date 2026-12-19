// stage-motion2: sitting down and getting up without dragging the feet (she stands in front of the seat, her hips go
// back onto it; up again, one step out), the library's walk handing over to her own for the last steps, the jog, the
// arms still while she carries something.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../src/index.js';
import { createNana, gaitSpeed, seatReach } from '../src/nana/nana.js';
import { record, footSlide, armSwing } from '../src/lab/motion.js';

const tick = () => new Promise((r) => setImmediate(r));
const stageP = createStage(null, { library: false, animals: false, rand: () => 0.5 });

test('every seat: she walks to its front, sits down with her feet still, her hips land on the seat (≤ 3 cm), at its height', async () => {
  const s = await stageP; const n = s.nana;
  const acts = { table: 'home_tea', armchair: 'life_read', desk: 'life_write', window: 'home_tea', porch_rocker: 'life_sit_porch', sewing: 'life_knit', swing: 'sit_chair' };
  for (const [spot, act] of Object.entries(acts)) {
    const sp = s.spots[spot];
    n.stopWalk(); n.hipShift.set(0, 0, 0); n.play('idle', { fade: 0 });
    const from = sp.indoor ? { x: 0, z: -4 } : { x: sp.x + 1.5, z: sp.z + 1.2 }; // (the room's middle, or beside it outside)
    n.position.set(from.x, 0, from.z); n.atSpot = null;
    let seatedAt = null; const feet = []; // (her foot while she sits down)
    n.walkTo(spot).then(() => { n.actor.act(act); seatedAt = 0; });
    for (let i = 0; i < 30 * 14; i += 1) {
      await tick(); s.update(1 / 30);
      if (seatedAt != null && n.motion === 'sit_down') { n.object3d.updateMatrixWorld(true); feet.push(n.model.bones.LeftToeBase.getWorldPosition(n.position.clone())); }
    }
    const hp = n.hipPoint();
    assert.ok(Math.hypot(hp.x - sp.x, hp.z - sp.z) < 0.03, `${spot}: hips ${(Math.hypot(hp.x - sp.x, hp.z - sp.z) * 100).toFixed(1)} cm from the seat`);
    assert.ok(Math.abs(n.position.y - sp.y) < 0.01, `${spot}: at the seat's height`);
    const drift = Math.hypot(feet.at(-1).x - feet[0].x, feet.at(-1).z - feet[0].z) * 100;
    assert.ok(drift < 2, `${spot}: her foot moved ${drift.toFixed(1)} cm sitting down`);
  }
  assert.ok(seatReach('sit_down') > 0.15 && seatReach('sit_down') < 0.22);
});

test('up from a seat for a standing act: feet still while she stands, then one step out (≈ 0.3 m); a walk needs no step', async () => {
  const n = createNana({ rand: () => 0.5 });
  const f = await record(n, 9, (t, i) => { if (i === 0) n.actor.act('home_tea'); if (i === 120) n.actor.act('life_sweep'); });
  const up = footSlide(f, { from: 3.9, to: 5.1 });
  assert.ok(up.max <= 1.5, `standing up: ${up.max.toFixed(1)} cm`);
  const seated = f.find((x) => x.t >= 3.9).root; const end = f.at(-1).root;
  const out = Math.hypot(end.x - seated.x, end.z - seated.z); // (her place while she sat: in front of the seat, where her feet were)
  assert.ok(out > 0.22 && out < 0.4, `the step out: ${out.toFixed(2)} m`);
  assert.equal(n.motion, 'sweep');
});

test('the bed: she gets down onto it from its foot, as onto the floor, and lies where the bed is (≤ 3 cm)', async () => {
  const s = await stageP; const n = s.nana; const sp = s.spots.bed;
  n.stopWalk(); n.hipShift.set(0, 0, 0); n.play('idle', { fade: 0 }); n.position.set(3.5, 0, -5);
  n.walkTo('bed').then(() => { n.atSpot = 'bed'; n.actor.act('home_sleep'); });
  for (let i = 0; i < 30 * 16; i += 1) { await tick(); s.update(1 / 30); }
  const hp = n.hipPoint();
  assert.equal(n.motion, 'sleep');
  assert.ok(Math.hypot(hp.x - sp.x, hp.z - sp.z) < 0.03, `${(Math.hypot(hp.x - sp.x, hp.z - sp.z) * 100).toFixed(1)} cm`);
  assert.ok(Math.abs(n.position.y - sp.y) < 0.01);
});

test('the jog is a real stride: about 1.8 m/s at rate 1, the standing foot still', async () => {
  const v = gaitSpeed('jog'); assert.ok(v > 1.5 && v < 2.1, `${v.toFixed(2)} m/s`);
  const n = createNana({ rand: () => 0.5 });
  const f = await record(n, 7, (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 7 }, { speed: 2.0 }); });
  const s = footSlide(f, { from: 1.5, to: 3.5 });
  assert.equal(n.walk?.clip ?? 'jog', 'jog');
  assert.ok(s.steps.length >= 3 && s.mean <= 1, `${s.steps.length} steps, ${s.mean.toFixed(1)} cm`);
});

test('carrying a tray, a basket or a bucket her arms stay still; empty-handed they swing; after she arrives, her arms are hers again', async () => {
  const swing = async (prop) => {
    const n = createNana({ rand: () => 0.5 });
    const f = await record(n, 8, (t, i) => { if (i === 0 && prop) { n.hold(prop); n.model.props.settle(); } if (i === 15) n.walkTo({ x: 0, z: 3 }, { speed: 0.6 }); });
    return { deg: armSwing(f, { from: 1.5, to: 3.5 }), layers: n.anim.layers.filter((l) => l.to > 0).map((l) => l.clip.name) };
  };
  assert.ok((await swing(null)).deg >= 20);
  for (const p of ['tray', 'basket', 'bucket']) { const r = await swing(p); assert.ok(r.deg <= 4, `${p}: ${r.deg.toFixed(1)}°`); assert.deepEqual(r.layers, [], `${p}: the carry let go`); }
});
