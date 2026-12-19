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

test('the house as the camera sees it (houseBlocker): walls block unless the stage cuts them for this camera; the roof; the grid gets the porch', async () => {
  const { houseBlocker, sightRoot } = await import('../../director/live-v2.js');
  const stage = await createStage(null, { library: false });
  const n = stage.nana, blocked = houseBlocker(stage);
  const at = (x, z) => { n.position.set(x, 0, z); };
  // she is in the yard behind the house, the camera in front: the front and back walls stand between (no cut outside)
  at(2, -11);
  assert.equal(blocked({ x: 2, y: 1.5, z: 6 }, { x: 2, y: 1.2, z: -11 }), true, 'through the house');
  // … the camera high in front, over the front wall: the roof
  assert.equal(blocked({ x: 2, y: 6, z: 4 }, { x: 2, y: 1.2, z: -11 }), true, 'through the roof');
  // she is inside, the camera outside in front: the front wall is cut away for this camera
  at(2, -4);
  assert.equal(blocked({ x: 2, y: 1.5, z: 4 }, { x: 2, y: 1.2, z: -4 }), false, 'the cut front wall');
  // she is on the porch, the camera inside: the front wall between is cut, the roof is off
  at(2, 1);
  assert.equal(blocked({ x: -3, y: 1.6, z: -2 }, { x: 2, y: 1.2, z: 1 }), false, 'from inside out to the porch');
  // she is in the yard in front, the camera in the yard in front too: nothing of the house between
  at(2, 6);
  assert.equal(blocked({ x: 6, y: 1.5, z: 9 }, { x: 2, y: 1.2, z: 6 }), false, 'an open yard');
  let porch = 0, items = 0;
  sightRoot(stage).traverse((o) => { if (o.name === 'porch') porch++; if (/^item:/.test(o.name)) items++; });
  assert.equal(porch, 1); assert.ok(items > 50, `items ${items}`);
});
