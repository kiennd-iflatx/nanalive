// stage-fix3 (the spotCams sheet on the GPU after fix2): the sink under the window (seen through the glass, and at
// 3/4 from the room, low), the desk (she writes less bent; a low 3/4 from the room; her writing hand from the side),
// the well (from either side, past its posts and bucket).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { camAngle } from '../src/home/cams.js';
import { CLIPS } from '../src/nana/clips.js';

const stageP = createStage(null, { library: false });

test('sit_write: the back straighter and the head about 12° down (the cameras see her face, not her cap)', () => {
  for (const [, pose] of CLIPS.sit_write.keys) {
    assert.ok(pose.Head[0] >= 10 && pose.Head[0] <= 15, `head ${pose.Head[0]}`);
    assert.ok(pose.Spine[0] <= 8, `spine ${pose.Spine[0]}`);
  }
  assert.equal(CLIPS.write.keys[0][1].Head[0], 22, 'the standing write is as it was');
});

test('the desk: through the window, a low 3/4 from the room, her writing hand from the side', async () => {
  const s = await stageP; const sp = s.spots.desk; const c = s.cams('desk');
  assert.ok(c.some((k) => k.through === 'window'));
  assert.ok(c.some((k) => k.shot === 'MED34' && Math.abs(camAngle(sp, k)) <= 55 && k.pos[1] - (sp.y || 0) <= 1.0), 'low 3/4'); // (20/12: the chair tucked to the desk: she sits 0.44 m nearer the back wall, the 3/4 stands 49° off the front)
  const ins = c.find((k) => k.shot === 'INSERT');
  assert.ok(ins && camAngle(sp, ins) < -45 && camAngle(sp, ins) > -100, `the right hand's side (${ins && camAngle(sp, ins).toFixed(0)}°)`);
});

test('the sink: she looks out of the window over the washstand; the washstand has no mirror in the way', async () => {
  const s = await stageP; const sp = s.spots.sink;
  const win = s.cams('sink').find((k) => k.through === 'window');
  assert.ok(win && Math.abs(camAngle(sp, win)) <= 15, 'straight in through the window');
  const g = s.home.items.basin.group; g.updateMatrixWorld(true);
  const top = new THREE.Box3().setFromObject(g).max.y - g.position.y;
  assert.ok(top < 0.75, `the washstand ${top.toFixed(2)} m, under the sill (0.8)`);
});

test('the well: two 3/4 views from either side at 55° and the hands on the crank, no camera across the well', async () => {
  const s = await stageP; const sp = s.spots.well; const c = s.cams('well');
  assert.equal(c.length, 3);
  for (const k of c) assert.ok(Math.abs(camAngle(sp, k)) >= 45, `${k.shot} at ${camAngle(sp, k).toFixed(0)}°: not across the well`);
});
