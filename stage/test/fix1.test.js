// stage-fix1 (after the 10-minute live v2 trial): the camera points aim at her face (not her chest) from in front,
// never from behind; the night yard is lifted to a pale moonlight with brighter lanterns and a soft fill on her; the
// hens' yard has a light, low fence with the gate leaf out of the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { camAngle, EYE } from '../src/home/cams.js';
import { LOOK, lookAt, stageLookAt, nightness, STAGE_NIGHT } from '../src/live-light.js';

const stageP = createStage(null, { library: false });
const frames = (s, k) => { for (let i = 0; i < k; i += 1) s.update(1 / 30); };

test('every camera point looks at her face height (standing 1.02, seated 0.86, lying 0.5 over the spot), none from behind', async () => {
  const s = await stageP;
  for (const sp of new Set(Object.values(s.spots))) {
    const eye = (sp.y || 0) + EYE[sp.lie ? 'lie' : sp.seat ? 'seat' : sp.low ? 'low' : 'stand'];
    for (const c of s.cams(sp)) {
      assert.ok(Math.abs(camAngle(sp, c)) <= 110, `${sp.name} ${c.shot} from behind (${camAngle(sp, c).toFixed(0)}°)`);
      if (c.shot === 'MED' || c.shot === 'MED34') {
        assert.ok(c.look[1] >= eye - 0.12, `${sp.name} ${c.shot} looks at ${c.look[1]}, her face ${eye.toFixed(2)}`);
        if (!sp.low) assert.ok(c.pos[1] >= c.look[1], `${sp.name} ${c.shot}: the camera not below her face`); // (bent over a bed: from below, stage-fix2)
      }
    }
  }
});

test('a 3/4 view from the front (≤ 45°) at every spot but the tool shed (stage-fix2: the sink and the bookshelf moved)', async () => {
  const s = await stageP;
  const without = [];
  for (const sp of new Set(Object.values(s.spots))) if (!s.cams(sp).some((c) => c.shot !== 'WIDE' && Math.abs(camAngle(sp, c)) <= 45)) without.push(sp.name);
  assert.deepEqual(without.sort(), ['shed', 'well']); // (the well: from either side at 55°, past its posts and bucket, stage-fix3)
  // the work spots of the jobs: each has one
  for (const n of ['stove', 'kitchenCounter', 'table', 'coop', 'feedBin', 'laundry', 'bedCarrot', 'jetty', 'workbench', 'sewing', 'bed', 'sink', 'bookshelf', 'hillTop', 'bedCarrot', 'desk']) {
    assert.ok(s.cams(n).some((c) => c.shot !== 'WIDE' && Math.abs(camAngle(s.spots[n], c)) <= 45), n);
  }
  // facing a window (the window seat inside, the workbench): one point from outside, through the glass
  assert.ok(s.cams('windowInside').some((c) => c.through === 'window'));
});

test('the night: the game\'s light stays, the stage lifts it to a pale moonlight; day untouched', () => {
  assert.equal(LOOK.night.hemiI, 0.36, 'the game\'s own value is kept');
  assert.equal(nightness(12), 0); assert.equal(nightness(23), 1); assert.equal(nightness(2), 1);
  assert.ok(nightness(19.75) > 0.4 && nightness(19.75) < 0.6);
  const day = stageLookAt(10); const game = lookAt(10);
  assert.equal(day.hemiI, game.hemiI); assert.equal(day.sunI, game.sunI);
  const night = stageLookAt(23);
  assert.ok(night.hemiI >= STAGE_NIGHT.hemiI - 1e-9 && night.sunI >= STAGE_NIGHT.sunI - 1e-9);
  assert.ok(night.hemiI > lookAt(23).hemiI * 1.35, 'about 1.4× the game\'s night sky light');
});

test('at night a soft fill lights her from the camera\'s side; none by day; the lanterns reach farther', async () => {
  const s = await createStage(null, { library: false });
  const fill = s.scene.getObjectByName('nana-fill');
  assert.ok(fill);
  const sp = s.spots.coop;
  s.nana.position.set(sp.x, 0, sp.z);
  s.setTimeOfDay(10, { instant: true }); frames(s, 3);
  assert.equal(fill.intensity, 0, 'none by day');
  s.setTimeOfDay(22, { instant: true });
  const cam = new THREE.PerspectiveCamera(); cam.position.set(sp.x - 3, 1.4, sp.z); s.render(cam); frames(s, 3);
  assert.ok(fill.intensity > 0.9, `fill ${fill.intensity}`);
  assert.ok(fill.position.x < sp.x - 0.5, 'on the camera\'s side');
  assert.ok(Math.abs(fill.position.y - 1.35) < 0.2);
  const post = s.home.lights.find((l) => l.item === 'lampPost');
  assert.ok(post && post.power >= 1.6 && post.light.distance >= 10);
  assert.ok(s.home.lights.filter((l) => l.kind === 'lantern').every((l) => l.light.intensity > 0), 'lanterns on at night');
});

test('the hens\' yard: a low fence, few posts, the gate leaf low and out of the way', async () => {
  const s = await stageP;
  const pen = s.home.items.coopFence;
  pen.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pen.group);
  assert.ok(box.max.y <= 0.55, `the fence ${box.max.y.toFixed(2)} m high`);
  const n = pen.group.children[0].geometry.attributes.position.count / 24; // boxes (24 vertices each)
  assert.ok(n <= 24, `${n} boxes (posts, rails, the gate leaf; it was 40)`);
});
