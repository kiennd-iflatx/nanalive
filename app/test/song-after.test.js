// After the song the picture goes on from where it was: no jump, she stays in it, it ends by itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { afterLens, AFTER } from '../src/song/after.js';

const FROM = { pos: { x: 0, y: 1.4, z: 3.5 }, target: { x: 0.3, y: 0.9, z: 0 }, fov: 38 }; const HER = { x: 0, y: 0, z: 0 }; const DT = 1 / 30;
const turn = (a, b) => { const v = (p) => [p.target.x - p.pos.x, p.target.y - p.pos.y, p.target.z - p.pos.z]; const [p, q] = [v(a), v(b)]; const dot = p.reduce((s, x, i) => s + x * q[i], 0) / Math.hypot(...p) / Math.hypot(...q); return Math.acos(Math.min(1, dot)) * 180 / Math.PI; };

/** She stands `still` s, then walks (vx, vz) m/s; -> { sec, max: the biggest turn in one frame (degrees), off: how far from the middle she got }. */
function film(still, vx, vz) {
  const go = afterLens(FROM, HER); const her = { ...HER }; let last = { ...FROM }; let max = 0; let off = 0; let t = 0;
  for (; t < 60; t += DT) { if (t > still) { her.x += vx * DT; her.z += vz * DT; } const p = go(DT, her); if (!p) break; assert.deepEqual(p.pos, FROM.pos); max = Math.max(max, turn(last, p)); off = Math.max(off, turn(p, { pos: p.pos, target: { x: her.x, y: p.target.y, z: her.z } })); last = { pos: { ...p.pos }, target: { ...p.target } }; }
  return { sec: t, max, off };
}

test('the first picture after the song is the last one of the song', () => { const p = afterLens(FROM, HER)(DT, HER); assert.ok(turn(FROM, p) < 0.05); assert.equal(p.fov, FROM.fov); });
test('she thanks them for 6 s and walks off to any side: the lens turns after her without a jerk, she stays in the picture, then it is over', () => {
  for (const [x, z] of [[1.3, 0], [-1.3, 0], [0, -1.3], [0.9, -0.9]]) { const r = film(6, x, z); assert.ok(r.max < 1.6, `${x},${z}: ${r.max.toFixed(2)} degrees in one frame`); assert.ok(r.off < 18, `${x},${z}: ${r.off.toFixed(0)} degrees off`); assert.ok(r.sec > 9 && r.sec < 6 + AFTER.walkSec + 1, `${r.sec} s`); }
});
test('she walks at the lens, or never leaves: it ends all the same', () => { assert.ok(film(6, 0, 1.3).sec < 9); assert.ok(film(99, 0, 0).sec < AFTER.stillSec + 0.1); });
