// The API compiles every answer schema into a grammar and refuses one that is too complex, and the brain then lives on its
// fallbacks with nobody noticing (20/12: 18 union-typed params refused; made optional, 19 optional params refused: 0 plans
// by the model for half a day). The documented limits (platform.claude.com/docs/en/build-with-claude/structured-outputs/
// schema-rules, "Schema complexity limits"): ≤ 24 optional params, ≤ 16 union-typed params, and an internal limit on the
// compiled grammar that comes earlier when both nest (seen here: DIRECT_SCHEMA accepted at 18 optional, refused at 19).
// The margin: a third of each documented limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/mind/prompt.js';

const LIMITS = { optional: 24 / 3, unions: Math.floor(16 / 3) };

/** { props, optional, unions } of a JSON schema */
export function measure(n, m = { props: 0, optional: 0, unions: 0 }) {
  if (Array.isArray(n)) { for (const x of n) measure(x, m); return m; }
  if (!n || typeof n !== 'object') return m;
  if (Array.isArray(n.anyOf) || Array.isArray(n.type)) m.unions += 1;
  for (const [k, v] of Object.entries(n)) {
    if (k !== 'properties') { measure(v, m); continue; }
    for (const [name, p] of Object.entries(v)) { m.props += 1; if (!(n.required || []).includes(name)) m.optional += 1; measure(p, m); }
  }
  return m;
}
const tooComplex = (sc) => { const m = measure(sc); return m.optional > LIMITS.optional || m.unions > LIMITS.unions; };

// every schema the brain sends (a new one exported from prompt.js is counted by itself)
const ALL = Object.entries(P).filter(([k]) => k.endsWith('_SCHEMA'));
test('every schema of the brain is here', () => assert.ok(ALL.length >= 8, ALL.map(([k]) => k).join()));
for (const [name, sc] of ALL) {
  test(`${name}: far from the API's limits`, () => {
    const m = measure(sc);
    assert.ok(!tooComplex(sc), `${name}: ${JSON.stringify(m)}, limits ${JSON.stringify(LIMITS)}`);
    assert.equal(m.optional, 0, `${name}: ${m.optional} optional params (use none(type): required, "" = none)`);
    assert.equal(m.unions, 0);
  });
}

test('the two schemas the API refused on 20/12 fail this test', () => {
  const step = (nul, req) => ({ type: 'object', required: req, properties: { kind: { type: 'string' }, ...Object.fromEntries(['go', 'act', 'sec', 'item', 'face', 'sticker', 'moment', 'key', 'text', 'textEn'].map((k) => [k, nul])) } });
  const direct = (nul) => ({ type: 'object', required: ['can', 'why', 'steps', 'remember'], properties: { can: { type: 'boolean' }, why: { type: 'string' }, steps: { type: 'array', items: step(nul, ['kind']) }, remember: { type: 'array', items: { type: 'object', required: ['who', 'text'], properties: { who: { type: 'string' }, text: { type: 'string' } } } }, ...Object.fromEntries(['instead', 'say', 'sayEn', 'card', 'job', 'topic', 'title', 'close', 'type'].map((k) => [k, nul])) } });
  const optional = direct({ type: 'string' });
  assert.deepEqual(measure(optional), { props: 26, optional: 19, unions: 0 });
  assert.ok(tooComplex(optional));
  assert.ok(tooComplex(direct({ type: ['string', 'null'] })));
});

test('decode: an empty field is null for the code, a step comes back in the code\'s shape', () => {
  const st = (o) => ({ kind: 'act', arg: '', sec: 0, face: '', text: '', textEn: '', ...o });
  const raw = { can: true, why: '', instead: '', say: 'Đi nè~', sayEn: 'null', card: '', job: 'tea', topic: '', title: ' ', close: '', remember: [{ who: 'Bin', text: 'x' }], type: '',
    steps: [st({ kind: 'go', arg: 'porch' }), st({ arg: 'home_look', sec: 4, face: 'happy' }), st({ kind: 'wear', arg: 'none' }), st({ kind: 'say', text: 'Chào', textEn: 'Hi' }), st({ kind: 'say', arg: 'thing.at' }), st({ kind: 'say', arg: 'Chào cả nhà' }), st({ kind: 'dance', arg: 'random', sec: 5 }), st({ kind: 'face', face: 'happy' })] };
  const d = P.decode(P.DIRECT_SCHEMA, raw);
  assert.deepEqual([d.say, d.sayEn, d.card, d.topic, d.title, d.type, d.why, d.job], ['Đi nè~', null, null, null, null, null, '', 'tea']);
  assert.deepEqual(d.steps, [{ kind: 'go', go: 'porch' }, { kind: 'act', sec: 4, face: 'happy', act: 'home_look' }, { kind: 'wear', wear: 'none' }, { kind: 'say', text: 'Chào', textEn: 'Hi' }, { kind: 'say', key: 'thing.at', textEn: null }, { kind: 'say', text: 'Chào cả nhà', textEn: null }, { kind: 'dance', sec: 5, dance: 'random' }, { kind: 'face', face: 'happy' }]);
  assert.deepEqual(P.decode(P.TURN_SCHEMA, { commands: [{ op: 'face', text: '', en: '', sub: '', name: 'happy', sec: 0, spot: '' }] }).commands[0], { op: 'face', text: null, en: null, sub: null, name: 'happy', sec: null, spot: null });
  // the example plans of the night's reflection go out in the model's shape and come back the same
  for (const s of [{ go: 'porch' }, { act: 'home_look', sec: 4, face: 'happy' }, { kind: 'say', key: 'thing.at' }, { kind: 'wear', item: 'none' }, { sticker: 'laugh' }]) {
    const out = P.stepOut(s); assert.deepEqual(Object.keys(out), P.DIRECT_SCHEMA.properties.steps.items.required);
    const back = P.decode(P.DIRECT_SCHEMA, { steps: [out] }).steps[0]; const k = s.kind || Object.keys(s)[0];
    assert.equal(back.key ?? back[k], s.key ?? s.item ?? s[k]);
  }
});
