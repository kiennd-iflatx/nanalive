// The body on the new stage (?stage=v2), in node with the real stage and no GPU: every spot the brain uses is reached,
// every act it may send plays, the messages to the brain keep their shape (app/src/body.js's protocol).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { ACT_MAP, POSTURE_MAP, pose } from '../../stage/src/act-map.js';
import { createBodyV2 } from '../src/body-v2.js';

const read = (u) => JSON.parse(fs.readFileSync(new URL(u, import.meta.url), 'utf8'));
const RES = read('../game-copy/shared/game-data/resident.json').resident;
const BRAIN_SPOTS = read('../../brain/src/scene/homestead-spots.json').spots;
const OLD = Object.keys(BRAIN_SPOTS);
const TREE_SPOTS = new Set();
for (const f of fs.readdirSync(new URL('../../brain/trees/', import.meta.url)).filter((f) => f.endsWith('.json'))) {
  for (const m of fs.readFileSync(new URL(`../../brain/trees/${f}`, import.meta.url), 'utf8').matchAll(/"spot":\s*"([A-Za-z_0-9]+)"/g)) TREE_SPOTS.add(m[1]);
}

let seed = 5; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
async function rig() {
  const stage = await createStage(null, { library: false, rand });
  let t = 0; const out = [];
  const clock = { hour: () => 9.5, night: () => false, weather: () => 'clear' };
  const body = createBodyV2({ stage, emit: (e) => out.push(e), now: () => t, data: RES, clock, brainNames: OLD, rand });
  const step = (sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); } };
  const cmd = (op, args) => new Promise((res) => body.run(op, args, (ok, why) => res({ ok, why })));
  return { stage, body, step, cmd, out, time: () => t };
}

test('goto reaches every spot the brain uses (old yard names, the trees\', the new home\'s), done(true) once', async () => {
  const { stage, body, step, cmd } = await rig();
  body.spawn('porch');
  await cmd('body', { on: false }); // (her own idle loop would walk off between two of our commands)
  const all = [...new Set([...OLD, ...TREE_SPOTS])];
  for (const n of all) assert.ok(stage.spots[n], `no spot ${n}`);
  let worst = 0;
  for (const n of all) {
    let res = null; let count = 0;
    cmd('goto', { spot: n }).then((r) => { res = r; count += 1; });
    let sec = 0;
    while (!res && sec < 60) { step(1 / 30); sec += 1 / 30; await Promise.resolve(); await Promise.resolve(); }
    assert.deepEqual(res, { ok: true, why: undefined }, `goto ${n}`);
    assert.equal(count, 1);
    const s = stage.spots[n];
    // (a chair with a table in front: she stands beside it, not through the table)
    assert.ok(Math.hypot(stage.nana.position.x - s.x, stage.nana.position.z - s.z) < (body.state.side ? 1.2 : 0.1), n);
    assert.equal(body.snapshot().spot, n, `state.spot names it as asked (${n})`);
    worst = Math.max(worst, sec);
  }
  assert.ok(worst < 60, `slowest walk ${worst} s (the hill to the kitchen is 36 m round the house: the walk's time limit follows the route)`);
});

test('an unknown spot and an op the body does not know fail with a reason; a new goto replaces the old one', async () => {
  const { step, cmd, body } = await rig();
  body.spawn('porch');
  assert.deepEqual(await cmd('goto', { spot: 'moon' }), { ok: false, why: 'unknown spot' });
  assert.deepEqual(await cmd('fly', {}), { ok: false, why: 'unknown op' });
  const first = cmd('goto', { spot: 'hillTop' });
  step(1);
  const second = cmd('goto', { spot: 'well' });
  assert.deepEqual(await first, { ok: false, why: 'replaced' });
  for (let i = 0; i < 60; i += 1) { step(0.5); await Promise.resolve(); }
  assert.deepEqual(await second, { ok: true, why: undefined });
});

test('every act and posture the brain may send is in act-map and plays; seated acts sit on a real seat (or stand instead)', async () => {
  for (const a of [...RES.acts, ...RES.postures]) assert.ok(ACT_MAP[a] || POSTURE_MAP[a], `act-map lacks ${a}`);
  const { stage, step, cmd, body } = await rig();
  body.spawn('porch');
  await cmd('body', { on: false });
  for (const a of [...RES.acts, ...RES.postures]) {
    assert.deepEqual(await cmd('act', { name: a, sec: 4 }), { ok: true, why: undefined }, a);
    step(2);
    assert.ok(stage.nana.motion, a);
  }
  // tea at the table: she goes to the chair (within reach) and sits
  cmd('goto', { spot: 'teaNorth' }); for (let i = 0; i < 120 && body.state.walk; i += 1) { step(0.5); await Promise.resolve(); }
  cmd('act', { name: 'home_tea', sec: 30 }); for (let i = 0; i < 40; i += 1) { step(0.25); await Promise.resolve(); }
  assert.match(stage.nana.motion, /sit/);
  assert.equal(body.snapshot().act, 'home_tea');
  // on the hill (no seat within 4 m): tea standing
  cmd('goto', { spot: 'telescope' }); for (let i = 0; i < 120 && body.state.walk; i += 1) { step(0.5); await Promise.resolve(); }
  cmd('act', { name: 'home_tea', sec: 30 }); for (let i = 0; i < 40; i += 1) { step(0.25); await Promise.resolve(); }
  assert.doesNotMatch(stage.nana.motion, /sit/);
  // to bed: lies down on it
  cmd('goto', { spot: 'bedSide' }); for (let i = 0; i < 120 && body.state.walk; i += 1) { step(0.5); await Promise.resolve(); }
  cmd('act', { name: 'sleep', sec: 20 }); for (let i = 0; i < 60; i += 1) { step(0.5); await Promise.resolve(); }
  assert.match(stage.nana.motion, /sleep/);
  assert.ok(stage.nana.position.y > 0.2, 'on the bed');
  // a goto from the bed: up first, then walks
  const g = cmd('goto', { spot: 'stove' }); for (let i = 0; i < 120 && body.state.walk; i += 1) { step(0.5); await Promise.resolve(); }
  assert.deepEqual(await g, { ok: true, why: undefined });
});

test('face and say: the face changes and comes back; talking while the line shows', async () => {
  const { stage, step, cmd } = await rig();
  assert.deepEqual(await cmd('face', { name: 'happy', sec: 2 }), { ok: true, why: undefined });
  assert.equal(stage.nana.explicitFace, 'happy');
  step(2.5);
  assert.equal(stage.nana.explicitFace, null);
  await cmd('say', { text: 'Chào cả nhà' });
  assert.ok(stage.nana.talking || stage.nana.anim, 'talking');
});

test('the state keeps its fields; describe() gives spots as [x, z] and yard things at known spots', async () => {
  const { body, step, out } = await rig();
  body.spawn('porch');
  step(2.5);
  const st = out.find((e) => e.t === 'state');
  assert.ok(st);
  for (const k of ['at', 'hour', 'night', 'weather', 'place', 'room', 'visitors', 'present', 'body', 'spot', 'x', 'z', 'act', 'moving', 'doing', 'activity', 'people']) assert.ok(k in st, k);
  const d = body.describe();
  for (const n of OLD) assert.ok(Array.isArray(d.spots[n]) && d.spots[n].length === 2, n);
  for (const n of TREE_SPOTS) assert.ok(d.spots[n], n);
  assert.ok(Object.keys(d.spots).every((n) => /^[A-Za-z0-9_]{1,40}$/.test(n)));
  assert.ok(d.things.length >= 8);
  for (const t of d.things) { assert.ok(d.spots[t.spot]); assert.ok(Array.isArray(t.acts) && t.acts.length, `${t.id} has acts`); }
});

test('left alone she lives: micro acts, then her idle loop walks between the loop\'s spots', async () => {
  const { stage, body, step } = await rig();
  body.spawn('porch');
  const seen = new Set();
  for (let i = 0; i < 240; i += 1) { step(0.5); await Promise.resolve(); seen.add(body.snapshot().doing); if (stage.nana.walk) seen.add('walking'); }
  assert.ok(seen.has('walking') || seen.has('walk'), [...seen].join());
});

test('sleep far from the bed (at the bookshelf, across the house): she walks to the bed and lies down, never asleep standing', async () => {
  const { stage, body, step, cmd } = await rig();
  body.spawn('porch');
  await cmd('body', { on: false });
  let there = false; cmd('goto', { spot: 'bookshelf' }).then(() => { there = true; });
  const tickOut = () => new Promise((r) => setTimeout(r, 0)); // (her walk ends in a promise)
  for (let i = 0; i < 60 && !there; i += 1) { step(1); await tickOut(); }
  const shelf = stage.spots.bookshelf, bed = Object.values(stage.spots).find((s) => s.lie);
  assert.ok(Math.hypot(bed.x - shelf.x, bed.z - shelf.z) > RES.seatReachM, 'the bed is out of the seat reach');
  const r = await cmd('act', { name: 'sleep', sec: 90 });
  assert.equal(r.ok, true);
  const seen = [];
  for (let i = 0; i < 60 && !/^(sleep|lie)/.test(stage.nana.motion || ''); i += 1) { step(1); await tickOut(); seen.push(stage.nana.motion); }
  assert.match(stage.nana.motion || '', /^(sleep|lie)/, `motion ${stage.nana.motion} at ${stage.nana.position.x.toFixed(1)},${stage.nana.position.z.toFixed(1)} spot ${stage.nana.atSpot} bed ${bed.name} ${bed.x},${bed.z} ${seen.join(',')}`);
  assert.ok(Math.hypot(stage.nana.position.x - bed.x, stage.nana.position.z - bed.z) < 0.8, 'in bed');
  assert.equal(body.snapshot().act, 'sleep');
});

test('brain-requests2: a nod (home_nod) over her act: done at once, her act and its hold go on', async () => {
  const { stage, body, step, cmd } = await rig();
  body.spawn('porch');
  await cmd('body', { on: false });
  await cmd('act', { name: 'life_hum', sec: 10 }); step(1);
  const hold = { ...body.state.hold };
  assert.equal(stage.nana.motion, 'hum');
  const r = await cmd('act', { name: 'home_nod', sec: 1.2 });
  assert.ok(r.ok);
  step(2);
  assert.equal(stage.nana.motion, 'hum', 'the song goes on');
  assert.equal(body.state.hold.act, hold.act, 'the act still held');
  assert.equal(body.state.hold.until, hold.until);
});

// fix-routes (live 20/12: "goto sink failed (no route)" in the morning): the home's paths (stage/data/home.json through
// the stage's walk grid, the one nana.walkTo follows) join every spot the brain uses to every other, and a goto right
// after any act is never stopped by what is left of that act's way in (out of bed, the turn to the window, the act's
// clip at the end): that was the live fault, not the grid.
const BRAIN_CFG = read('../../brain/config.json');
test('fix-routes: a way on the walk grid from every spot the brain uses to every other; each standing spot is by a free cell', async () => {
  const stage = await createStage(null, { library: false, rand });
  const all = [...new Set([...OLD, ...TREE_SPOTS])].filter((n) => stage.spots[n]);
  const bad = [];
  for (const a of all) {
    const A = stage.spots[a];
    if (!A.seat && !A.lie) { const f = stage.nav.nearestFree(A.x, A.z); if (!f || Math.hypot(f.x - A.x, f.z - A.z) > 0.3) bad.push(`${a}: no free cell within 0.3 m`); }
    for (const b of all) {
      if (a === b) continue;
      const B = stage.spots[b];
      const p = stage.nana.planner({ x: A.x, z: A.z }, { x: B.x, z: B.z });
      if (!p) bad.push(`${a} -> ${b}: no way`);
      else if (Math.hypot(p.at(-1).x - B.x, p.at(-1).z - B.z) > 1e-3) bad.push(`${a} -> ${b}: ends elsewhere`);
    }
  }
  assert.deepEqual(bad, [], `${all.length} spots`);
});

test('fix-routes: a goto right after any act the brain may send (standing at the tea table, or just woken in bed) gets there', async () => {
  const { step, cmd, body } = await rig();
  body.spawn('porch');
  await cmd('body', { on: false });
  const go = async (op, args, max = 60) => { let r = null; cmd(op, args).then((x) => { r = x; }); let s = 0; while (!r && s < max) { step(1 / 30); s += 1 / 30; await Promise.resolve(); await Promise.resolve(); } return r || { ok: false, why: 'no answer' }; };
  const acts = [...new Set([...RES.acts, ...RES.postures, ...(BRAIN_CFG.acts || []), ...(BRAIN_CFG.postures || [])])].filter((a) => ACT_MAP[a] || POSTURE_MAP[a]);
  const bad = []; let n = 0;
  for (const from of ['bed', 'table']) {
    for (const a of acts) {
      for (const wait of [0.4, 1.5]) {
        if (from === 'bed') { await go('goto', { spot: 'bedSide' }); await go('act', { name: 'home_sleep', sec: 30 }); step(12); } else await go('goto', { spot: 'teaNorth' });
        await go('act', { name: a, sec: 8 }); step(wait);
        const to = from === 'bed' ? 'sink' : 'porch';
        const r = await go('goto', { spot: to }); n += 1;
        if (!r.ok) bad.push(`${from}, ${a}, ${wait} s later -> ${to}: ${r.why}`);
      }
    }
  }
  assert.ok(n >= 150, `${n} cases`);
  assert.deepEqual(bad, []);
});

// owner 20/12: "Nana đứng xuyên bàn, ngồi ghế lọt thỏm": a stand point is clear of every furniture (her body 0.2 m), a seat's
// hips sit on its seat top (stage: 0.24 m pose seat), the toys' acts are known and have their spot
test('no standing through furniture, the seats\' heights, the toys\' acts', async () => {
  const { zooHome } = await import('../src/zoo-layout.js');
  const { ACT_SPOT, actEntry } = await import('../../stage/src/act-map.js');
  const stage = await createStage(null, { library: false, home: zooHome(), rand });
  const edge = (s, o) => { const c = Math.cos(o.rot || 0); const si = Math.sin(o.rot || 0); const dx = s.x - o.x; const dz = s.z - o.z; const u = dx * c - dz * si; const v = dx * si + dz * c; return Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), Math.max(0, Math.abs(v) - o.d / 2)); };
  const solid = stage.home.obstacles.filter((o) => !o.sit && !o.toggle);
  const bad = [];
  for (const [n, s] of Object.entries(stage.spots)) {
    if (s.seat || s.lie || s.floor) continue;
    for (const o of solid) if (edge(s, o) < 0.2) bad.push(`${n} stands in ${o.id}`);
  }
  assert.deepEqual(bad, [], 'stand points inside furniture');
  // a seat with a table before it: the body's goto leaves her beside it (the front of the seat is inside the table)
  const { body, step, cmd } = await (async () => { const t = { v: 0 }; const b = createBodyV2({ stage, emit: () => {}, now: () => t.v, data: RES, clock: { hour: () => 9.5, night: () => false, weather: () => 'clear' }, brainNames: OLD, rand }); return { body: b, step: (sec) => { for (let i = 0; i < sec * 30; i += 1) { t.v += 1000 / 30; b.tick(1 / 30); stage.update(1 / 30); } }, cmd: (op, a) => new Promise((r) => b.run(op, a, (ok, why) => r({ ok, why }))) }; })();
  body.spawn('porch'); await cmd('body', { on: false });
  let done = null; cmd('goto', { spot: 'table' }).then((r) => { done = r; });
  for (let i = 0; i < 60 && !done; i += 1) { step(1); await Promise.resolve(); await Promise.resolve(); }
  assert.deepEqual(done, { ok: true, why: undefined });
  const p = stage.nana.position; const t = solid.find((o) => o.id === 'diningTable');
  assert.ok(edge({ x: p.x, z: p.z }, t) >= 0.2, 'beside the chair, outside the table');
  // seat heights: hips on the seat top (her pose's seat is 0.24 m): the spot's y is the seat top - 0.24
  for (const [n, it] of [['armchair', 'armchair'], ['window', 'windowSeat'], ['porch_rocker', 'rocker']]) {
    const sit = stage.home.items[it].def.sit[1]; assert.ok(Math.abs(stage.spots[n].y - Math.max(0, sit - 0.24) - (stage.spots[n].y - Math.max(0, sit - 0.24))) < 1e-9);
    assert.ok(Math.abs((stage.spots[n].y + 0.24) - Math.max(0.24, sit)) < 0.03, `${n}: seat top`);
  }
  for (const a of ['life_swing', 'life_carousel', 'life_seesaw', 'life_rock_chair', 'sit_window', 'life_telescope', 'life_treehouse']) { assert.ok(actEntry(a), a); assert.ok(stage.spots[ACT_SPOT[a]], `${a} -> spot ${ACT_SPOT[a]}`); }
});

test('(owner 21/12) in her chair the small acts are done seated, through the body too: she does not get up and sit down again', async () => {
  const { stage, step, cmd } = await rig(); const n = stage.nana; const wait = async (sec) => { for (let i = 0; i < sec * 10; i += 1) { step(0.1); await new Promise((r) => setImmediate(r)); } };
  let there = false; cmd('goto', { spot: 'rocker' }).then(() => { there = true; }); for (let i = 0; i < 90 && !there; i += 1) await wait(1);
  await cmd('act', { name: 'life_read', sec: 20 }); await wait(6); assert.equal(pose(n.motion), 'sit', 'reading in the chair');
  for (const name of ['life_yawn', 'home_stretch', 'home_look', 'life_hum', 'life_sulk', 'life_fold', 'life_peel', 'life_taste', 'life_pour_honey']) {
    await cmd('act', { name, sec: 6 });
    for (let i = 0; i < 25; i += 1) { await wait(0.1); assert.equal(pose(n.motion), 'sit', `${name}: ${n.motion}`); assert.ok(!n.walk, name); }
    await cmd('act', { name: 'life_read', sec: 20 }); await wait(1); assert.equal(pose(n.motion), 'sit', `${name}, then reading`);
  }
});

test('the porch rocker (owner 21/12: she sat in the air before it, her face to it): she sits ON it, looking out, from wherever she comes', async () => {
  const { stage, body, step, cmd } = await rig(); const n = stage.nana; const s = stage.spots.porch_rocker;
  for (const from of ['porch', 'steps', 'well']) {
    body.spawn(from); cmd('act', { name: 'life_rock_chair', sec: 60 }); for (let i = 0; i < 80; i += 1) { step(0.5); await new Promise(setImmediate); }
    const h = n.hipPoint(); const d = Math.hypot(h.x - s.x, h.z - s.z); assert.match(n.motion, /^sit/, from); assert.ok(d < 0.15, `${from}: ${d.toFixed(2)} m off the seat`); assert.ok(Math.abs(n.heading - s.facing) < 0.2, `${from}: heading ${n.heading.toFixed(2)}`);
  }
});
