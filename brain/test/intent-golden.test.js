// (brain intent) The golden set replayed for free: the real model's answers recorded once (scripts/intent-record.js ->
// intent-golden/recorded.json), through the validator with the same moment, against what must come out. Prints the
// accuracy, the fixes / drops and the misses (the review loop: real failures go into cases.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../src/config.js';
import { registryData, buildRegistry } from '../src/bt/intent/registry.js';
import { validateReply, labelsOf } from '../src/bt/intent/validate.js';
import { CASES, sceneOf, parseExpect, matches } from './intent-golden/cases.js';

const FILE = path.join(BRAIN_DIR, 'test', 'intent-golden', 'recorded.json');
const rec = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;

test('golden set: the recorded answers, checked by the validator, do what the line asks', { skip: !rec && 'no recording yet' }, () => {
  const d = registryData(null); const reg = buildRegistry(d); const labels = labelsOf(d);
  const misses = []; let n = 0; let ok = 0; let fixes = 0; let drops = 0; let usd = 0; let ms = 0;
  const fixed = [];
  for (const [id, who, text, scene, expect] of CASES) {
    const r = rec.cases[id];
    if (!r?.data) continue;
    n += 1; usd += r.usd || 0; ms += r.ms || 0;
    const v = validateReply(r.data, { reg, st: sceneOf(scene), labels, who, textOk: () => true });
    fixes += v.fixes.length; drops += v.drops.length;
    if (v.fixes.length || v.drops.length) fixed.push(`${id} "${text}": ${[...v.fixes, ...v.drops.map((x) => `drop ${x.intent}: ${x.why}`)].join('; ')}`);
    if (matches(v, parseExpect(expect))) ok += 1;
    else misses.push(`${id} [${scene}] "${text}" want "${expect}" got ${JSON.stringify(v.actions.map((a) => [a.intent, a.args, a.later || '']))}${v.askBack ? ` ask "${v.askBack}"` : ''} | ${r.data.say}`);
  }
  const acc = ok / Math.max(1, n);
  console.log(`golden: ${ok}/${n} = ${(acc * 100).toFixed(1)} % | fixes ${fixes}, drops ${drops} | recorded with ${rec.meta?.model}, $${usd.toFixed(4)} in all, ${Math.round(ms / Math.max(1, n))} ms a call`);
  for (const f of fixed) console.log(`  fix/drop ${f}`);
  for (const m of misses) console.log(`  MISS ${m}`);
  assert.ok(n >= 100, `only ${n} recorded`);
  assert.ok(acc >= 0.85, `accuracy ${(acc * 100).toFixed(1)} %`);
});
