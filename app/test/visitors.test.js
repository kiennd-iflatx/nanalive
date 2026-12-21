// Visitors on the page (docs/VISITORS.md wave 1, app/src/visitors.js): every brain op handled, the spots (walkable, apart,
// never shared), and 10 visitors moving for 60 s with nobody inside anybody.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStage } from '../../stage/src/index.js';
import { zooHome } from '../src/zoo-layout.js';
import { createVisitors, checkVisitorCmd, resolveVisitorSpots, ROLES, EMOTES, VIS } from '../src/visitors.js';
import { visitorLook, visitorLookData } from '../../stage/src/nana/visitor-look.js';
import SPOTS from '../../stage/data/visitor-spots.json' with { type: 'json' };

const flush = () => new Promise((r) => setImmediate(r));
async function world() {
  const stage = await createStage(null, { home: zooHome(), library: false });
  const clock = { t: 0 };
  const events = []; const feels = [];
  const vis = createVisitors({ stage, max: 10, now: () => clock.t, emit: (e) => events.push(e), feel: (v, f) => feels.push([v ? v.id : 'nana', f]), rand: mulberry(7), warn: () => {} });
  const run = async (sec, each = null) => { for (let f = 0; f < sec * 30; f += 1) { clock.t += 1000 / 30; stage.update(1 / 30); vis.tick(1 / 30); if (each) each(f); await flush(); } };
  const cmd = (raw) => new Promise((r) => vis.run(raw, (ok, why) => r({ ok, why })));
  return { stage, vis, events, feels, run, cmd, clock };
}
function mulberry(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('the brain ops are checked: vid is the visitor, id the command; wrong ones refused', () => {
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'enter', id: 'c1', vid: 'yt:bin', name: 'Bin', platform: 'yt', look: 42 }).args.id, 'yt:bin');
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'enter', id: 'yt:bin', name: 'Bin' }).args.id, 'yt:bin', 'an old sender: id');
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'enter', vid: 'x', name: 'A', platform: 'mars' }).args.platform, 'dev');
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'enter', vid: 'x', name: '' }).ok, false);
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'fly', vid: 'x' }).ok, false);
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'role', vid: 'x', role: 'boss' }).ok, false);
  for (const role of ROLES) assert.ok(checkVisitorCmd({ op: 'visitor', action: 'role', vid: 'x', role }).ok);
  for (const emote of EMOTES) assert.ok(checkVisitorCmd({ op: 'visitor', action: 'emote', vid: 'x', emote }).ok);
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'emote', vid: 'x', emote: 'kiss' }).ok, false);
  const say = checkVisitorCmd({ op: 'visitor', action: 'say', vid: 'x', text: 'a'.repeat(200), soft: true });
  assert.ok(say.ok && [...say.args.text].length <= VIS.bubbleMax && say.args.soft === true);
  assert.equal(checkVisitorCmd({ op: 'duo', kind: 'piggyback', vid: 'x', sec: 999 }).args.sec, VIS.duoMaxSec);
  assert.equal(checkVisitorCmd({ op: 'duo', kind: 'swing', vid: 'x' }).ok, false);
  assert.equal(checkVisitorCmd({ op: 'visitor', action: 'goto', vid: 'x', spot: 'a b' }).ok, false);
});

test('a look is the same for the same seed and differs between seeds', () => {
  assert.deepEqual(visitorLook(12345), visitorLook(12345));
  const keys = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(visitorLook(i * 7919 + 3))));
  assert.ok(keys.size >= 28);
  const d = visitorLookData(99); assert.ok(d.parts.Head.length > 10 && d.palette.skin != null);
});

test('the spots: the brain ids, walkable, apart, the campfire ring and her own stool', async () => {
  const stage = await createStage(null, { home: zooHome(), library: false });
  const S = resolveVisitorSpots(stage);
  for (const id of ['porch_steps_1', 'porch_steps_2', 'porch_steps_3', 'porch_bench_1', 'porch_bench_2', 'porch_rocker', 'garden_row_1', 'garden_row_4', 'table_chair_1', 'table_chair_4', 'jetty_1', 'jetty_3', 'campfire_1', 'campfire_8']) assert.ok(S.all.has(id), id);
  assert.ok(!S.all.has('campfire_9'), 'eight seats for the visitors: the ninth is hers');
  assert.ok(stage.spots.nana_campfire && stage.spots.nana_campfire.seat, 'her own stool at the fire');
  for (const s of S.all.values()) {
    if (s.pose === 'stand') assert.ok(!stage.nav.blocked(s.x, s.z), `${s.id} stands in a solid`);
    for (const o of S.all.values()) if (o !== s && o.place === s.place) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) >= 0.5, `${s.id} / ${o.id} too near`);
  }
  assert.equal(SPOTS.places.campfire.night, true);
});

test('every op: enter (at most 10), say, role, goto, emotes, hug and high five, duo, leave; Nana answers one', async () => {
  const W = await world(); const { vis, cmd, events, stage } = W;
  stage.nana.position.set(0, 0, 3.5); stage.nana.heading = 0;
  for (let i = 0; i < 10; i += 1) assert.equal((await cmd({ op: 'visitor', action: 'enter', id: `c${i}`, vid: `v${i}`, name: `N${i}`, platform: ['yt', 'tw', 'kick'][i % 3], look: i * 31 })).ok, true);
  assert.deepEqual(await cmd({ op: 'visitor', action: 'enter', vid: 'v10', name: 'Late', look: 1 }), { ok: false, why: 'full house' });
  assert.equal(vis.list.length, 10);
  await W.run(140);
  assert.equal(events.filter((e) => e.action === 'arrived').length, 10, 'all came in at the gate');
  assert.ok(events.every((e) => e.t === 'event' && e.kind === 'visitor'));
  for (const [i, role] of ['chat', 'helper', 'wander'].entries()) assert.equal((await cmd({ op: 'visitor', action: 'role', vid: `v${i}`, role })).ok, true);
  assert.equal((await cmd({ op: 'visitor', action: 'say', vid: 'v0', text: 'hi Nana!' })).ok, true);
  assert.equal(vis.byId.get('v0').bubble.text, 'hi Nana!');
  { const B = vis.spots.all.get('porch_bench_1'); if (B.owner && B.owner !== 'v3') { const o = vis.byId.get(B.owner); o.spot = null; B.owner = null; o.wanderAt = Infinity; } } // (the crowd fills the porch first: the bench is freed for this check)
  assert.equal((await cmd({ op: 'visitor', action: 'goto', vid: 'v3', spot: 'porch_bench_1' })).ok, true);
  assert.equal(vis.spots.all.get('porch_bench_1').owner, 'v3');
  assert.equal((await cmd({ op: 'visitor', action: 'goto', vid: 'v4', spot: 'porch_bench_1' })).why, 'spot taken');
  assert.equal((await cmd({ op: 'visitor', action: 'goto', vid: 'v4', spot: 'near_nana' })).ok, true);
  assert.equal((await cmd({ op: 'visitor', action: 'goto', vid: 'v4', spot: 'moon' })).ok, false);
  for (const [k, emote] of EMOTES.entries()) assert.equal((await cmd({ op: 'visitor', action: 'emote', vid: `v${5 + (k % 4)}`, emote })).ok, true, emote);
  await W.run(12);
  assert.ok(W.feels.some(([who, f]) => who === 'nana' && f === 'loving'), 'a hug: her loving sticker');
  // Nana answers v0: her bubble "@name", she turns to them
  const b = vis.onSay({ op: 'say', text: 'Hello N0, come help me!', to: 'v0', mood: 'happy' });
  assert.equal(b.name, 'N0'); assert.equal(vis.talkTo, 'v0'); assert.ok(W.feels.some(([, f]) => f === 'happy'));
  assert.equal(vis.onSay({ op: 'say', text: 'x', to: 'nobody' }), null);
  // the duo: holding hands round the yard, then a piggyback (one at a time)
  assert.equal((await cmd({ op: 'duo', kind: 'holdhands', vid: 'v1', sec: 8 })).ok, true);
  assert.equal((await cmd({ op: 'duo', kind: 'piggyback', vid: 'v2', sec: 8 })).why, 'busy');
  const phases = new Set(); await W.run(60, (f) => { if (vis.duo) phases.add(`${vis.duo.kind}:${vis.duo.phase}`); if (process.env.DBG && f % 30 === 0) { const v = vis.byId.get('v1'); console.log('DBG', f / 30, JSON.stringify(vis.duo), v.nana.position.x.toFixed(2), v.nana.position.z.toFixed(2), !!v.nana.walk, v.nana.walk && v.nana.walk.phase, v.nana.motion, stage.nana.position.x.toFixed(2), stage.nana.position.z.toFixed(2), !!stage.nana.walk); } });
  assert.ok(phases.has('holdhands:go'), [...phases].join()); assert.equal(vis.duo, null, 'the walk hand in hand ends');
  assert.equal((await cmd({ op: 'duo', kind: 'piggyback', vid: 'v2', sec: 6 })).ok, true);
  let carried = false; await W.run(60, () => { if (vis.byId.get('v2').carried) carried = true; });
  assert.ok(carried, 'on her back'); assert.equal(vis.duo, null); assert.equal(stage.nana.object3d.rotation.x, 0, 'she stands up straight again');
  // leaving: a wave, out at the gate, gone
  assert.equal((await cmd({ op: 'visitor', action: 'leave', vid: 'v9' })).ok, true);
  await W.run(80);
  assert.ok(!vis.byId.has('v9')); assert.ok(events.some((e) => e.action === 'left' && e.id === 'v9'));
  assert.equal((await cmd({ op: 'visitor', action: 'say', vid: 'v9', text: 'x' })).why, 'no such visitor');
});

test('10 visitors moving for 60 s: nobody inside anybody (or her), one visitor a spot', async () => {
  const W = await world(); const { vis, stage } = W;
  const n = stage.nana; n.position.set(0, 0, 1.3); n.heading = 0;
  vis.fake(10);
  const goals = ['porch', 'bedCarrot', 'steps', 'coopGate', 'porch'];
  let overlaps = 0; let nanaHits = 0; let shared = 0; let minD = Infinity; let g = 0;
  await W.run(40); // (in from the gate)
  await W.run(60, (f) => {
    if (f % 300 === 0) { n.walkTo(goals[g++ % goals.length]).catch(() => {}); }
    if (f % 450 === 0) for (const v of vis.list) v.role = ['chat', 'helper', 'wander'][(f / 450 + vis.list.indexOf(v)) % 3]; // (roles change on the way)
    const ps = vis.list.map((v) => v.nana.hipPoint());
    for (let i = 0; i < ps.length; i += 1) {
      for (let j = i + 1; j < ps.length; j += 1) { const d = Math.hypot(ps[i].x - ps[j].x, ps[i].z - ps[j].z); minD = Math.min(minD, d); if (d < 2 * VIS.bodyR * 0.8) overlaps += 1; }
      const h = n.hipPoint(); if (Math.hypot(ps[i].x - h.x, ps[i].z - h.z) < (VIS.bodyR + VIS.nanaR) * 0.8) nanaHits += 1;
    }
    const owners = new Map();
    for (const v of vis.list) if (v.spot) { if (owners.has(v.spot.id)) shared += 1; owners.set(v.spot.id, v.id); if (v.spot.owner !== v.id) shared += 1; }
  });
  assert.equal(overlaps, 0, `visitor overlaps (min ${minD.toFixed(2)} m)`);
  assert.equal(nanaHits, 0, 'a visitor inside her');
  assert.equal(shared, 0, 'a spot shared');
  assert.ok(vis.list.length === 10);
});

test('she dances: the whole yard dances, and stops with her', async () => {
  const stage = await createStage(null, { home: zooHome(), library: false });
  let dance = null; const clock = { t: 0 };
  const vis = createVisitors({ stage, now: () => clock.t, danceNow: () => dance, rand: mulberry(3), warn: () => {} });
  vis.fake(4);
  const run = async (sec) => { for (let f = 0; f < sec * 30; f += 1) { clock.t += 33.3; stage.update(1 / 30); vis.tick(1 / 30); await flush(); } };
  await run(40); vis.settle(); await run(1);
  dance = 'twist'; await run(5);
  assert.ok(vis.list.every((v) => /^dance/.test(v.nana.motion || '')), vis.list.map((v) => v.nana.motion).join(','));
  dance = null; await run(2);
  assert.ok(vis.list.every((v) => !/^dance/.test(v.nana.motion || '')));
});

test('goto gate: a visitor sent to the gate waits just inside it; several stand side by side, no point shared', async () => {
  const w = await world();
  const ids = ['yt:a', 'yt:b', 'yt:c', 'yt:d'];
  for (const vid of ids) assert.ok((await w.cmd({ op: 'visitor', action: 'enter', vid, name: vid.slice(3), platform: 'yt', look: 5 })).ok);
  await w.run(40);
  for (const vid of ids) { const r = await w.cmd({ op: 'visitor', action: 'goto', vid, spot: 'gate' }); assert.ok(r.ok, `${vid}: ${r.why}`); }
  assert.ok((await w.cmd({ op: 'visitor', action: 'goto', vid: 'yt:a', spot: 'gate' })).ok, 'asked twice');
  await w.run(52); // (the 60 s pin of a goto: they walk from the porch, then stay)
  const at = w.vis.list.map((v) => ({ id: v.id, t: v.target, x: v.nana.position.x, z: v.nana.position.z }));
  assert.equal(at.length, 4);
  for (const a of at) {
    assert.ok(!w.stage.nav.blocked(a.t.x, a.t.z), `${a.id} waits in a solid`);
    assert.ok(a.z < 42 && Math.hypot(a.x - SPOTS.gate.inside[0], a.z - SPOTS.gate.inside[1]) < 2.2, `${a.id} at ${a.x.toFixed(1)},${a.z.toFixed(1)}`);
    for (const b of at) if (a !== b) {
      assert.ok(Math.hypot(a.t.x - b.t.x, a.t.z - b.t.z) >= 0.7, `${a.id} and ${b.id} share a point`);
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= VIS.sepM - 0.05, `${a.id} and ${b.id} overlap`);
    }
  }
});
