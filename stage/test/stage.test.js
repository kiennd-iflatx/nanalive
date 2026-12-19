// createStage without a GPU: the object the live app gets (NANA-V2-DEV §4), its spots, its smooth time of day.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../src/index.js';

test('createStage(null) gives the §4 object', async () => {
  const stage = await createStage(null, { timeOfDay: 9.5, rand: () => 0.5 });
  for (const k of ['spots', 'setTimeOfDay', 'setCrop', 'nana', 'update']) assert.ok(stage[k], k);
  for (const k of ['play', 'layer', 'walkTo', 'face', 'talk', 'lookAt', 'hold']) assert.equal(typeof stage.nana[k], 'function', k);
  assert.ok(stage.nana.position && typeof stage.nana.heading === 'number');
  assert.ok(stage.spots.stove && Number.isFinite(stage.spots.stove.x));
});

test('home spots and obstacles come from the home data', async () => {
  const stage = await createStage(null, { home: { spots: { swing: { x: 4, z: 4, facing: 0 } }, obstacles: [{ x: 1, z: 1, r: 0.5 }] } });
  assert.ok(stage.spots.swing);
  assert.equal(stage.nana.obstacles.length, 1);
  const go = stage.nana.walkTo('swing');
  for (let i = 0; i < 400; i += 1) { stage.update(1 / 30); await new Promise((r) => setImmediate(r)); }
  assert.equal(await go, true);
});

test('setTimeOfDay moves the light smoothly (the short way round midnight)', async () => {
  const stage = await createStage(null, { timeOfDay: 22 });
  stage.setTimeOfDay(2);
  stage.update(0.5);
  assert.ok(stage.timeOfDay > 22 || stage.timeOfDay < 2, `went forward through midnight (${stage.timeOfDay})`);
  let prev = stage.timeOfDay;
  for (let i = 0; i < 200; i += 1) { stage.update(1 / 30); const d = Math.abs(((stage.timeOfDay - prev + 36) % 24) - 12); assert.ok(d < 0.3); prev = stage.timeOfDay; }
  assert.equal(stage.timeOfDay, 2);
  stage.setCrop('bed1', 2);
  assert.equal(stage.crops.bed1, 2);
});
