import test from 'node:test';
import assert from 'node:assert/strict';
import { lensScale, textStep } from '../src/lens-scale.js';
const cam = (fov, zoom = 1) => ({ isPerspectiveCamera: true, fov, zoom });
test('a tag grows with the head: near, or a long lens; far it keeps its smallest size', () => {
  assert.ok(Math.abs(lensScale(cam(40), 9) - 1) < 1e-9);
  assert.equal(lensScale(cam(40), 25), 0.72);
  assert.ok(lensScale(cam(40), 3) > 1.7);
  assert.ok(lensScale(cam(20), 9) > 1.4, 'a long lens far away is a close-up too');
  assert.equal(lensScale(cam(40), 0.5), 2.6);
});
test('the text is laid out at least as big as it is shown, and does not flicker between two steps', () => {
  let z = 1; for (const k of [0.8, 1.2, 1.45, 1.6, 1.9, 2.3, 2.6, 1.9, 1.55, 1.45, 1.42, 1.0, 0.8]) { z = textStep(k, z); assert.ok(z >= k); }
  assert.equal(z, 1);
  assert.equal(textStep(1.49, 2), 2); assert.equal(textStep(1.51, 2), 2);
});
