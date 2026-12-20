// (fishing-rod-pose) the thing in her hands (a rod, a broom) is an occluder: a lens where it crosses her head or stands as a
// pole before the lens is refused (core.js propHides, flag R.propOccluder).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector } from '../core.js';
import { STREAM_STYLE_V2 } from '../shots.js';
import { propHides, project, angleDeg, azOf, facingAz } from '../frame.js';

const DT = 1 / 30;
const head = { x: 0, y: 1.05, z: 0, r: 0.37 };
const aim = (pos, target, fov = 40) => ({ pos, target, fov });

test('propHides: a rod straight up behind her is a pole through the picture and across her head; out over the water it is clear', () => {
  const up = { a: { x: 0.3, y: 0.6, z: -0.6 }, b: { x: 0.3, y: 2.8, z: -0.6 } };
  const behind = aim({ x: 0.3, y: 1.1, z: -2 }, { x: 0, y: 1, z: 0 });
  assert.equal(propHides(behind, up, head), true);
  // laid out over the water, ahead of her (+z), the lens at her side
  const out = { a: { x: 0.2, y: 0.6, z: 0.3 }, b: { x: 0.2, y: 0.5, z: 2.5 } };
  const side = aim({ x: 3.5, y: 1.4, z: 0.6 }, { x: 0, y: 0.9, z: 0.5 });
  assert.equal(propHides(side, out, head), false);
  // the lens right behind the rod's axis, rod pointing at it: hides
  const at = aim({ x: 0.2, y: 0.9, z: -1.4 }, { x: 0.2, y: 0.9, z: 1 });
  assert.equal(propHides(at, { a: { x: 0.2, y: 0.85, z: -0.1 }, b: { x: 0.2, y: 0.9, z: 2 } }, head), true);
  assert.equal(propHides(side, null, head), false);
});

test('director: with a rod up before her no cut stands where the rod covers her head (flag off: some do)', () => {
  const nana = (o = {}) => ({ id: 'nana', x: 0, y: 0, z: 0, heading: 0, walkHeading: 0, height: 1.1, act: 'fishing', moving: false, talking: false,
    box: { min: { x: -0.35, y: 0, z: -0.35 }, max: { x: 0.35, y: 1.1, z: 0.35 } }, head, hands: [{ x: 0.3, y: 0.62, z: 0.1 }, { x: 0.3, y: 0.62, z: 0.1 }],
    prop: [{ a: { x: 0.3, y: 0.62, z: 0.1 }, b: { x: 0.3, y: 2.0, z: 1.8 } }], ...o });
  const run = (rules) => {
    let bad = 0, cuts = 0;
    for (const seed of [1, 2, 3]) {
      const d = createDirector({ seed, sight: null, ...STREAM_STYLE_V2, rules: { ...STREAM_STYLE_V2.rules, ...rules } });
      for (let t = 0; t < 150; t += DT) {
        const o = d.tick({ nana: nana(), people: [], place: 'yard', indoor: false, room: null, day: 0, phase: 'afternoon', t }, DT);
        // (a hands insert of the fishing holds the rod in the picture by design (near.js): only never at the lens (0.45 m) nor across her head)
        if (o.cut && o.pose) { cuts++; if (propHides(o.pose, nana().prop[0], head, 16 / 9, o.shot.type === 'INSERT' ? 0.45 : 1.6)) bad++; }
      }
    }
    return { bad, cuts };
  };
  const on = run({ propOccluder: true }); const off = run({ propOccluder: false });
  assert.ok(on.cuts > 3, `cuts ${on.cuts}`);
  assert.equal(on.bad, 0, `with the rule ${on.bad} of ${on.cuts} cuts hide her head`);
  assert.ok(off.bad >= 1, `rule off: ${off.bad} of ${off.cuts} cuts hide her head`);
});

test('seated at a table: no cut puts her head from behind / the side over 40% of the picture height (headFrameMax)', () => {
  const nana = { id: 'nana', x: 0, y: 0, z: 0, heading: 0, walkHeading: 0, height: 1.1, act: 'home_tea', moving: false, talking: false,
    box: { min: { x: -0.35, y: 0, z: -0.35 }, max: { x: 0.35, y: 1.1, z: 0.35 } }, head, hands: [{ x: 0.3, y: 0.62, z: 0.5 }, { x: -0.3, y: 0.62, z: 0.5 }] };
  const frac = (pose) => { const p = project(pose, head, 16 / 9); return 2 * head.r / (2 * p.depth * Math.tan(pose.fov * Math.PI / 360)); };
  let cuts = 0, bad = 0;
  for (const seed of [1, 2, 3, 4]) {
    const d = createDirector({ seed, sight: null, ...STREAM_STYLE_V2 });
    for (let t = 0; t < 150; t += DT) {
      const o = d.tick({ nana, people: [], place: 'house', indoor: false, room: null, day: 0, phase: 'afternoon', t }, DT);
      if (o.cut && o.pose && o.shot.type !== 'EST') { cuts++; const off = angleDeg(azOf(nana, o.pose.pos), facingAz(nana.heading)); if (off > 65 && frac(o.pose) > 0.4) bad++; }
    }
  }
  assert.ok(cuts > 5, `cuts ${cuts}`);
  assert.equal(bad, 0);
});
