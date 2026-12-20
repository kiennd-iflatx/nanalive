// (incidents, docs/INCIDENTS-NOP.md) the page shows every surprise the brain sends: the brain's own shows (its simulated
// layer, brain/src/bt/live/incidents.js) run for every kind, and every op they send is one the page takes (no unknown op,
// no phase without a show); the kinds equal; the parade's line along its route; the pet call is an optional op.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIncident, INCIDENT_KINDS, INCIDENT_SHOWS, routeAt, routeLength, paradeS } from '../src/incident-ops.js';
import { INCIDENT_KINDS as BRAIN_KINDS, INCIDENT_PHASES, CMD_OPS, OPTIONAL_OPS, makeCmd } from '../../brain/src/protocol.js';
import { makeSim } from '../../brain/src/scene/sim.js';

const VN = (d, h, mi = 0) => Date.UTC(2027, 0, d, h - 7, mi);

test('the page knows every incident kind of the brain, and a show for each phase it may send', () => {
  assert.deepEqual([...INCIDENT_KINDS].sort(), [...BRAIN_KINDS].sort());
  for (const k of INCIDENT_KINDS) for (const ph of Object.keys(INCIDENT_SHOWS[k])) assert.ok(INCIDENT_PHASES.includes(ph), `${k} ${ph}`);
  assert.equal(parseIncident({ op: 'incident', kind: 'dragon' }).ok, false);
  assert.equal(parseIncident({ op: 'incident', kind: 'snowman', phase: 'start' }).ok, false, 'the snowman has steps, no start');
  const c = parseIncident({ op: 'incident', kind: 'hens_escape', phase: 'start', n: 9, spot: 'coop<x>' });
  assert.deepEqual([c.ok, c.n, c.spot], [true, 5, 'coopx']);
});

test('every op of the brain\'s real shows (each kind, its page form through makeCmd) is taken by the page', async () => {
  const sim = makeSim({ layer: 'bt', seed: 5, stepMs: 500, start: VN(6, 10), cfgOverrides: { live: { enabled: true } } });
  sim.cover = 0.8; // (snow on the ground: the snowman can be built)
  await sim.start();
  const I = sim.brain.bt.live.incidents; I.mem().slots = 99;
  await sim.advance(30e3);
  const seen = {};
  for (const k of BRAIN_KINDS) {
    const t0 = sim.now();
    I.start(k, t0, k === 'fish_catch' ? { size: 'big', counted: false } : {});
    await sim.advance(4 * 60e3, () => !I.cur || !sim.brain.bt.side.request.includes(I.cur));
    const ops = sim.cmds(t0).filter((x) => x.op === 'incident' && x.kind === k);
    assert.ok(ops.length >= 2, `${k}: ${ops.length} ops`);
    for (const o of ops) {
      const p = parseIncident(o);
      assert.ok(p.ok, `${k} ${o.phase}: ${p.why}`);
      (seen[k] ||= new Set()).add(p.phase);
    }
    await sim.advance(5000);
  }
  for (const k of BRAIN_KINDS) for (const ph of seen[k]) assert.ok(INCIDENT_SHOWS[k][ph], `${k} ${ph} shown`);
  // the snowman's melt and the reload's resend
  for (const raw of [{ kind: 'snowman', phase: 'end', step: 0, spot: 'snowman' }, { kind: 'snowman', phase: 'step', step: 3, spot: 'snowman' }]) assert.ok(parseIncident({ op: 'incident', ...makeCmd('incident', raw) }).ok);
});

test('the duck parade: one behind the other along the route, the leader first, all back at the end', () => {
  const route = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }];
  assert.equal(routeLength(route), 7);
  const a = routeAt(route, 2); assert.deepEqual([a.x, a.z], [2, 0]);
  const b = routeAt(route, 5.5); assert.deepEqual([b.x, b.z], [4, 1.5]); assert.ok(Math.abs(b.heading) < 1e-9, 'heading +z');
  assert.ok(routeAt(route, 99).done);
  const v = 0.5, gap = 0.75;
  for (let t = 1; t < 20; t += 1) for (let k = 1; k < 5; k += 1) assert.ok(paradeS(t, k, v, gap) < paradeS(t, k - 1, v, gap));
});

test('pet_call: an optional op (an old page answers unknown op), the animal checked', () => {
  assert.ok(CMD_OPS.includes('pet_call') && OPTIONAL_OPS.includes('pet_call'));
  assert.equal(makeCmd('pet_call', { animal: 'dog' }).animal, 'dog');
  assert.equal(makeCmd('pet_call', { animal: 'tiger' }).animal, 'cat');
});
