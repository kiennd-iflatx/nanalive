// "Nana đi tới chỗ làm bị quá giờ": the longest legs on the live layout all arrive (nothing stuck), and none is longer than the
// brain's hard ceiling for a goto (cmdTimeoutSec.gotoMax). Full table: node test/goto-legs.mjs [part parts] (366 legs, ~15 s in 4 parts).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { measure } from './goto-legs.mjs';

const CEIL = JSON.parse(fs.readFileSync(new URL('../../brain/config.json', import.meta.url), 'utf8')).limits.cmdTimeoutSec.gotoMax;

test('the longest goto legs arrive, none stuck, none past the brain ceiling', { timeout: 120000 }, async () => {
  const only = [['stove', 'jettyEnd'], ['appleTree', 'hutch'], ['hutch', 'appleTree'], ['doorInside', 'jetty'], ['desk', 'pond'], ['jettyEnd', 'porch']];
  const rows = await measure({ only, maxSec: CEIL });
  assert.equal(rows.length, only.length);
  for (const r of rows) assert.ok(r.ok, `${r.from} -> ${r.to}: ${r.why} after ${r.sec} s / ${r.m} m`);
  for (const r of rows) assert.ok(r.sec < CEIL * 0.5, `${r.from} -> ${r.to} takes ${r.sec} s, ceiling ${CEIL}`);
});
