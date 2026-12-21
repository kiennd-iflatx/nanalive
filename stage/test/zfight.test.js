// z-fight (owner 21/12: "some things in the house still flicker": the yarn shelf, the tool rack, the roof snow, the basin…).
// Every face of every box of the real scene, baked and placed, against every other: two faces in one plane (nearer than 3 mm),
// facing the same way, overlapping, with different colours, not hidden inside a third solid, is a flicker. The test reads the
// scene as the live has it (every state of every thing that changes, the curtains drawn or open, the door open or shut, the
// four seasons, the blanket's shapes) and fails on a new one. Fix the DATA (stop a board at the inner face of a panel, set a
// box back a few mm), never a depth trick. ZFIGHT_ALLOW / OVERLAP_ALLOW (zfight-detect.js): only with a reason in words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../src/index.js';
import { detectZFight, formatZFight, detectOverlaps, formatOverlaps, eachState, SKIP, overlapAllowed, ZFIGHT_ALLOW } from './zfight-detect.js';

const mulberry = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const stageP = createStage(null, { library: false, rand: mulberry(11) });
const scan = (stage) => formatZFight(detectZFight(stage.scene, { skip: SKIP })).filter((l) => !ZFIGHT_ALLOW[l.split(':')[0]]);

test('no flicker: no two faces of one plane with different colours in the house and the yard, in every state', async () => {
  const stage = await stageP; const bad = new Set(scan(stage));
  await eachState(stage, () => { for (const l of scan(stage)) bad.add(l); });
  assert.deepEqual([...bad], [], 'flicker (z-fight)');
});

test('nothing runs through anything: curtains, shelves and window frames keep apart (furniture on a rug etc. allowed with reasons)', async () => {
  const stage = await stageP;
  const found = []; const run = () => found.push(...detectOverlaps(stage.scene, { skip: SKIP, depth: 0.01 }));
  run(); stage.setState('curtains', 1); for (let i = 0; i < 40; i += 1) stage.update(1); run(); stage.setState('curtains', 0);
  assert.deepEqual([...new Set(formatOverlaps(found.filter((f) => !overlapAllowed(f.a, f.b))))], [], 'things run through each other');
});
