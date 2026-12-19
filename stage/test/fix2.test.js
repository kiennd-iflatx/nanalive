// stage-fix2 (the spotCams sheet on the GPU): the sink and the bookshelf have a 3/4 view from the room; the desk a view
// from inside the room too; nothing in front of her face (the well's posts and bucket); bent over a bed the camera is
// low and looks a little up; the hill stands on the ground (it was drawn 1.1 m up, over her).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { camAngle, EYE } from '../src/home/cams.js';

const stageP = createStage(null, { library: false });
const front = (sp, c) => c.shot !== 'WIDE' && Math.abs(camAngle(sp, c)) <= 45;

test('the sink and the bookshelf: a 3/4 view from the room (not beside her)', async () => {
  const s = await stageP;
  for (const n of ['sink', 'basin', 'bookshelf']) {
    const sp = s.spots[n];
    assert.ok(s.cams(n).some((c) => front(sp, c) && c.through !== 'window' && c.shot !== 'INSERT'), n);
    for (const c of s.cams(n)) assert.ok(Math.hypot(c.pos[0] - sp.x, c.pos[2] - sp.z) >= 0.85, `${n} ${c.shot}: not in her arm`);
  }
  // stage-fix3: the washstand under the left window again (no mirror), she looks out over it; seen from outside
  // through the glass, and from the room at 3/4 (the wall cut away)
  const basin = s.home.items.basin;
  assert.ok(basin.at[0] < s.spots.sink.x - 0.4, 'the basin in front of her, under the window');
  assert.ok(s.cams('sink').some((c) => c.through === 'window' && c.shot === 'MED'), 'through the window');
  assert.ok(s.cams('sink').some((c) => c.cut && Math.abs(camAngle(s.spots.sink, c)) <= 45 && c.pos[1] <= 1.05), 'a low 3/4 from the room');
  assert.ok(!s.nav.blocked(s.spots.sink.x, s.spots.sink.z) && !s.nav.blocked(s.spots.bookshelf.x, s.spots.bookshelf.z));
});

test('the desk: through the back window and from inside the room', async () => {
  const s = await stageP;
  const c = s.cams('desk');
  assert.ok(c.some((k) => k.through), 'through the window');
  assert.ok(c.some((k) => !k.through && (k.shot === 'MED' || k.shot === 'MED34')), 'from the room');
});

test('nothing in front of her face: six rays round it are clear for every face shot (the well\'s posts, the bucket)', async () => {
  const s = await stageP;
  s.scene.updateMatrixWorld(true);
  const solids = []; s.home.root.traverseVisible((o) => { if (o.isMesh && !/^(wall:|roof|chimney|porch-roof)/.test(o.name) && !o.material?.transparent) solids.push(o); });
  for (const n of ['well', 'stove', 'coop', 'laundry', 'bedCarrot']) {
    const c = s.cams(n).find((k) => k.shot === 'MED' || k.shot === 'MED34');
    const C = new THREE.Vector3(...c.pos);
    const d = new THREE.Vector3(c.look[0] - C.x, 0, c.look[2] - C.z).normalize(); const side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.2);
    for (const o of [0, 1, -1]) for (const dy of [-0.12, 0.1]) {
      const T = new THREE.Vector3(c.look[0] + side.x * o, c.look[1] + dy, c.look[2] + side.z * o);
      const r = new THREE.Raycaster(C, T.clone().sub(C).normalize(), 0.05, C.distanceTo(T) - 0.4);
      assert.equal(r.intersectObjects(solids, false).length, 0, `${n} ${c.shot} ray ${o},${dy}`);
    }
  }
});

test('bent over a bed: the camera low (~0.6 m) looking a little up at her face', async () => {
  const s = await stageP;
  for (const n of ['bedCarrot', 'bed_3', 'flowers']) {
    const sp = s.spots[n];
    assert.ok(sp.low, `${n} is a low spot`);
    for (const c of s.cams(n).filter((k) => k.shot === 'MED' || k.shot === 'MED34')) {
      assert.ok(c.pos[1] - (sp.y || 0) <= 0.65, `${n} ${c.shot} at ${c.pos[1]}`);
      assert.ok(c.look[1] > c.pos[1], `${n} ${c.shot} looks up`);
      assert.ok(Math.abs(c.look[1] - (sp.y || 0) - EYE.low) < 0.15);
    }
  }
  assert.ok(!s.spots.stove.low && !s.spots.well.low);
});

test('the hill stands on the ground: its top at the height her feet follow (it was drawn 1.1 m up)', async () => {
  const s = await stageP;
  const hill = s.home.items.hill.group;
  hill.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(hill);
  assert.ok(Math.abs(box.max.y - s.heightAt(0, -17)) < 0.02, `top ${box.max.y.toFixed(2)} vs floor ${s.heightAt(0, -17)}`);
  assert.ok(box.min.y > -0.01 && box.min.y < 0.02);
  const c = s.cams('hillTop');
  assert.ok(c.some((k) => k.shot === 'MED' && Math.abs(camAngle(s.spots.hillTop, k)) <= 15), 'a front view on the hill');
});

test('the bed: the cameras look at her face on the pillow (0.62 m behind the spot), from above', async () => {
  const s = await stageP;
  const sp = s.spots.bed; const hx = sp.x - Math.sin(sp.facing) * 0.62; const hz = sp.z - Math.cos(sp.facing) * 0.62;
  for (const c of s.cams('bed').filter((k) => k.shot === 'MED' || k.shot === 'MED34')) {
    assert.ok(Math.hypot(c.look[0] - hx, c.look[2] - hz) < 0.05, `${c.shot} looks at the pillow`);
    assert.ok(c.pos[1] - c.look[1] >= 0.6, `${c.shot} from above`);
    if (!c.through) assert.ok(Math.hypot(c.pos[0] - hx, c.pos[2] - hz) <= 1.6, `${c.shot} close`); // (stage-night: through the back window, from outside)
  }
});
