// The director's input on the new stage (director/live-v2.js): her shape, her heading the director's way, inside / out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../../stage/src/index.js';
import { readStageState, toGameHeading } from '../../director/live-v2.js';

const near = (a, b, e = 1e-6) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < e;

test('headings: the stage\'s (facing +z = 0) to the director\'s (h walks along cos h, -sin h)', () => {
  for (const a of [0, 0.7, -2, Math.PI]) {
    const h = toGameHeading(a);
    assert.ok(Math.abs(Math.cos(h) - Math.sin(a)) < 1e-9 && Math.abs(-Math.sin(h) - Math.cos(a)) < 1e-9, `a=${a}`);
  }
});

test('her state: in the yard / in the house, height from her box, two hands, a head, the face\'s heading', async () => {
  const stage = await createStage(null, { library: false });
  const n = stage.nana;
  n.position.set(0, 0, 6); n.heading = 0.4; stage.update(1 / 30);
  let st = readStageState({ stage, act: 'home_look', talking: true, clock: { day: 3, phase: 'day' } });
  assert.equal(st.place, 'yard'); assert.equal(st.indoor, false); assert.equal(st.room, null); assert.equal(st.openAz, null);
  assert.equal(st.nana.id, 'nana'); assert.equal(st.nana.act, 'home_look'); assert.equal(st.nana.talking, true); assert.equal(st.day, 3);
  assert.ok(st.nana.height > 1.2 && st.nana.height < 1.7, `height ${st.nana.height}`);
  assert.equal(st.nana.hands.length, 2);
  assert.ok(st.nana.head.y > 1.0 && st.nana.head.r > 0.1);
  assert.ok(near(st.nana.heading, toGameHeading(0.4), 0.25), 'the face looks where she stands facing');
  // at the stove, inside: the house; the spot's camera points come along
  const s = stage.spots.stove; n.position.set(s.x, 0, s.z); n.atSpot = 'stove'; stage.update(1 / 30);
  st = readStageState({ stage });
  assert.equal(st.indoor, true); assert.equal(st.place, 'house');
  assert.ok(st.spotCams.length >= 1);
  // asleep on the bed: lying, a short box
  n.play('sleep', { fade: 0 }); for (let i = 0; i < 30; i += 1) n.update(1 / 30);
  st = readStageState({ stage });
  assert.equal(st.nana.lying, true);
});
