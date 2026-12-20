// The API refuses a schema with too many union-typed params (anyOf / type arrays): 400 on every plan call (20/12).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TURN_SCHEMA, REFLECT_SCHEMA, DIRECT_SCHEMA, PLAN_SCHEMA, DECIDE_SCHEMA, TRANSLATE_SCHEMA, DIARY_SCHEMA, INTENT_SCHEMA } from '../src/mind/prompt.js';

export function unions(n) {
  if (Array.isArray(n)) return n.reduce((a, x) => a + unions(x), 0);
  if (!n || typeof n !== 'object') return 0;
  let c = 0;
  if (Array.isArray(n.anyOf) || Array.isArray(n.type)) c += 1;
  for (const v of Object.values(n)) c += unions(v);
  return c;
}
const ALL = { TURN_SCHEMA, REFLECT_SCHEMA, DIRECT_SCHEMA, PLAN_SCHEMA, DECIDE_SCHEMA, TRANSLATE_SCHEMA, DIARY_SCHEMA, INTENT_SCHEMA };
for (const [name, sc] of Object.entries(ALL)) {
  test(`${name}: union-typed params <= 8`, () => {
    assert.ok(unions(sc) <= 8, `${name} has ${unions(sc)}`);
    assert.ok(!JSON.stringify(sc).includes('__opt'));
  });
}
test('optional fields are not required', () => {
  assert.ok(!DIRECT_SCHEMA.required.includes('say'));
  assert.ok(DIRECT_SCHEMA.required.includes('can'));
});
