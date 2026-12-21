// z-fight in the merged world as the live builds it (the new house + the yard's items of zooHome()), in every state, and with
// every holiday's decor on (holidays.json). The same detector as stage/test/zfight.test.js; see there for the rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../../stage/src/index.js';
import { zooHome } from '../src/zoo-layout.js';
import { createHolidayDecor } from '../src/holiday-decor.js';
import HOLIDAYS from '../src/holidays.json' with { type: 'json' };
import { detectZFight, formatZFight, detectOverlaps, formatOverlaps } from '../../stage/test/zfight-detect.js';
import { eachState, SKIP, overlapAllowed, ZFIGHT_ALLOW } from '../../stage/test/zfight-detect.js';

const mulberry = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const stageP = createStage(null, { home: zooHome(), library: false, rand: mulberry(5) });
const scan = (stage) => formatZFight(detectZFight(stage.scene, { skip: SKIP })).filter((l) => !ZFIGHT_ALLOW[l.split(':')[0]]);

test('zoo world: no flicker in any state of the house and the yard items', async () => {
  const stage = await stageP; const bad = new Set(scan(stage));
  await eachState(stage, () => { for (const l of scan(stage)) bad.add(l); });
  assert.deepEqual([...bad], [], 'flicker (z-fight)');
});

test('zoo world: every holiday\'s decor (the tree, the string lights, the wreath) has no flicker and nothing runs through the house', async () => {
  const stage = await stageP; const bad = new Set();
  for (const h of HOLIDAYS.holidays) {
    const decor = createHolidayDecor({ scene: stage.scene, flag: h.id });
    if (!decor) continue;
    for (const l of scan(stage)) bad.add(`${h.id}: ${l}`);
    stage.scene.remove(decor.group);
  }
  assert.deepEqual([...bad], [], 'flicker (z-fight) in a holiday decor');
});

test('zoo world: nothing runs through anything indoors', async () => {
  const stage = await stageP;
  const found = detectOverlaps(stage.scene, { skip: SKIP, depth: 0.01 }).filter((f) => !overlapAllowed(f.a, f.b));
  assert.deepEqual([...new Set(formatOverlaps(found))], []);
});
