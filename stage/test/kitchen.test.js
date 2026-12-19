// acts-kitchen: the kitchen and house chores get their own motions (chop, peel, rinse, wash and stack the dishes, taste,
// serve, carry a tray, wipe, water with a dipper, sweep inside, fold, hang the washing, stoke and blow on the fire)
// under new act names; the hand goes to the board / basin / pot only when she stands at it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStage } from '../src/index.js';
import { ACT_MAP, NEW_ACTS, checkMap } from '../src/act-map.js';
import { CLIPS } from '../src/nana/clips.js';
import { PROPS } from '../src/nana/props.js';
import { createNana } from '../src/nana/nana.js';
import { SHEETS } from '../src/lab/sheets.js';

const seeded = (n) => { let seed = n; return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; };
const frames = async (n, k) => { for (let i = 0; i < k; i += 1) { n.update(1 / 30); await new Promise((r) => setImmediate(r)); } };

// act -> [clip, right hand, left hand]
const WANT = {
  life_chop: ['chop_board', 'knife', 'veg'],
  life_peel: ['peel', 'knife', 'veg'],
  life_rinse: ['rinse', undefined, undefined],
  life_wash_dishes: ['wash_dishes', 'plate', undefined],
  life_taste: ['season_taste', 'spoon', undefined],
  life_serve: ['serve', 'ladle', 'bowl'],
  life_carry_tray: ['carry_tray', 'tray', undefined],
  life_wipe: ['wipe', 'rag', undefined],
  life_water_dipper: ['water_dipper', 'dipper', 'bucket'],
  life_sweep_in: ['sweep_small', 'small_broom', undefined],
  life_fold: ['fold', 'cloth', undefined],
  life_hang_laundry: ['hang_laundry', 'cloth', undefined],
  life_stoke: ['stoke_fire', 'firewood', undefined],
  life_blow_fire: ['blow_fire', undefined, undefined],
};

test('the 14 kitchen + chores acts: listed, their own clips, the things in each hand', async () => {
  assert.deepEqual(NEW_ACTS.slice(7), Object.keys(WANT));
  assert.deepEqual(checkMap(), []);
  for (const [act, [clip, right, left]] of Object.entries(WANT)) {
    assert.equal(ACT_MAP[act].clip, clip, act);
    assert.ok(CLIPS[clip].loop, `${clip} loops`);
    for (const p of [right, left]) if (p) assert.ok(PROPS[p], `${p} exists`);
    const n = createNana({ rand: () => 0.9 });
    n.actor.act(act);
    await frames(n, 60);
    assert.equal(n.motion, clip, act);
    if (right) assert.equal(n.model.props.held.Right, right, `${act}: right hand ${right}`);
    if (left) assert.equal(n.model.props.held.Left, left, `${act}: left hand ${left}`);
  }
  // washing up stacks a bowl now and then, then goes back to washing
  assert.equal(CLIPS.stack_bowl.loop, false);
  assert.ok(ACT_MAP.life_wash_dishes.sprinkle.clips.includes('stack_bowl'));
  for (const old of ['life_cook', 'life_stir', 'life_sweep', 'home_water', 'home_pick', 'home_tea']) assert.ok(ACT_MAP[old], `${old} kept`);
});

test('the new clips move (their poses change through the loop), every number finite', () => {
  for (const c of ['chop_board', 'peel', 'rinse', 'wash_dishes', 'stack_bowl', 'season_taste', 'serve', 'carry_tray', 'water_dipper', 'sweep_small', 'hang_laundry', 'stoke_fire', 'blow_fire']) {
    const clip = CLIPS[c];
    assert.ok(clip.keys.length >= 3, c);
    assert.notEqual(JSON.stringify(clip.keys[0][1]), JSON.stringify(clip.keys[1][1]), `${c} moves`);
    for (const [, pose] of clip.keys) for (const v of Object.values(pose)) assert.ok(v.every(Number.isFinite), c);
  }
  assert.equal(SHEETS.clips3.items.length, 16);
  for (const it of SHEETS.clips3.items) assert.ok(CLIPS[it.clip], it.clip);
});

test('the hand goes to the board only when she stands at it (far away the clip\'s own pose shows)', async () => {
  const s = await createStage(null, { library: false, rand: seeded(7) });
  const n = s.nana;
  const B = new THREE.Vector3();
  assert.ok(n.ik.resolve('board', B), 'the stage has a board');
  // far from the board
  n.position.set(B.x + 3, n.position.y, B.z + 3);
  n.actor.act('life_chop');
  await frames(n, 40);
  assert.equal(n.motion, 'chop_board');
  assert.equal(n.ik.target('Left'), null, 'no reach from 4 m away');
  // at the board
  n.actor.act('home_look');
  await frames(n, 20);
  n.position.set(B.x + 0.45, n.position.y, B.z);
  n.actor.act('life_chop');
  await frames(n, 40);
  assert.equal(n.ik.target('Left'), 'board', 'the left hand on the board');
  s.dispose?.();
});
