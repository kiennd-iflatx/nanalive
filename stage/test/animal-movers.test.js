// Owner 20/12 "xuyên thú": the animals are moving circles. She walks back and forth through the hens' pen while the 5 hens
// wander and run to grain; sampled every frame, no hen is ever inside her body (her 0.25 m + its 0.2 m): her walk steps
// round them or waits, and they make way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../src/index.js';

test('walking through the hens: never through a hen', { timeout: 300000 }, async () => {
  let seed = 3; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stage = await createStage(null, { library: false, rand });
  const n = stage.nana; const hens = stage.animals.hens;
  assert.equal(hens.length, 5);
  const a = stage.spots.coopGate; const b = stage.spots.coopNest;
  let worst = Infinity; let frames = 0;
  for (let k = 0; k < 8; k += 1) {
    const to = k % 2 ? a : b; let done = false;
    if (k % 3 === 0) stage.feedHens({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }); // (they run across her way to the grain)
    n.walkTo({ x: to.x, z: to.z }).then(() => { done = true; });
    for (let i = 0; i < 30 * 40 && !done; i += 1) {
      stage.update(1 / 30); await new Promise(setImmediate); frames += 1;
      for (const h of hens) if (h.object3d.visible !== false) worst = Math.min(worst, Math.hypot(h.object3d.position.x - n.position.x, h.object3d.position.z - n.position.z) - 0.45);
    }
  }
  assert.ok(frames > 300, `${frames} frames`);
  assert.ok(worst > -0.03, `closest hen ${worst.toFixed(2)} m inside her`);
});
