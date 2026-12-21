// (20-21/12) The API refused every plan call for half a day and nobody saw it: several 400s in a row = one ERROR line and
// /health plan.ok = false; an accepted call clears it. And a model's answer in the schema's own shape starts her next job.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { MockMind } from '../src/mind/mock.js';
import { DIRECT_SCHEMA, decode } from '../src/mind/prompt.js';

const REFUSED = 'bad request: 400 Schema is too complex. (request_id: x, type: invalid_request_error)';
class Fake extends MockMind {
  constructor(c) { super(c); this.kind = 'claude'; this.error = null; }
  async direct(input) {
    if (this.error) return { error: this.error, usage: null, model: 'x', ms: 1 };
    const raw = { can: true, why: 'vui', instead: '', say: 'Làm việc này nha~', sayEn: '', card: '', steps: [{ kind: 'sticker', arg: 'happy', sec: 0, face: '', text: '', textEn: '' }], job: input.candidates[0].id, topic: '', title: '', close: '', remember: [], type: '' };
    return { data: decode(DIRECT_SCHEMA, raw), usage: { input_tokens: 10, output_tokens: 10 }, model: 'claude-haiku-5-5', ms: 1 };
  }
}

test('plan calls refused in a row: one ERROR line, /health plan; accepted again: ok, and the job starts by the AI', async () => {
  const sim = makeSim({ layer: 'bt', mind: (c) => new Fake(c) });
  const L = sim.brain.bt; const D = L.director; const m = sim.brain.mind;
  const logs = []; L.log = (s) => logs.push(s);
  await sim.start(); await sim.advance(5000);
  const next = async () => { L.endJob('test'); L.decision.ready = null; await sim.advance(20_000, () => !!L.job); };
  m.error = 'connection error'; await next();
  assert.equal(D.health().refused, 0); assert.equal(D.health().ok, true); // (a slow net is not a refusal)
  m.error = REFUSED;
  for (let i = 0; i < 12 && D.calls.refused < 5; i += 1) await next();
  assert.ok(D.calls.refused >= 5, `${D.calls.refused}`);
  assert.equal(logs.filter((s) => s.startsWith('ERROR')).length, 1);
  assert.match(logs.find((s) => s.startsWith('ERROR')), /does not choose Nana's jobs.*400 Schema is too complex/);
  let h = D.health(); assert.equal(h.ok, false); assert.match(h.lastError, /too complex/);
  m.error = null; const ai = L.stats.aiDecides;
  for (let i = 0; i < 6 && L.stats.aiDecides === ai; i += 1) await next();
  h = D.health(); assert.equal(h.ok, true); assert.equal(h.refused, 0); assert.ok(h.lastOkAt);
  assert.ok(logs.some((s) => /^start ".*" \(ai/.test(s)), logs.filter((s) => /^start/.test(s)).join(' | '));
});
