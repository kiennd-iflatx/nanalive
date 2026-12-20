// Owner 20/12, live: "khi ngồi xích đu, được vài giây nó lại như loop lại thao tác leo lên xích đu. kiểu nhảy ra ngồi lại mà xích đu
// vẫn đu. giống bay ra rồi ngồi lại vào xích đu". The night-swing tree sends life_swing again every 10-15 s (the short-beat rule):
// each act used to put her back standing at the swing's spot and glide her up onto the seat again, and her act's time over took
// her off before the brain's next beat came. Now: the same seat act while she sits on that seat = she stays on, ONE mount, an
// in-seat beat (sky / point / wave / lean / nod); another act takes her off once. Sampled every 0.1 s: never off the seat, her
// hips rigid with the seat (no hop), for the swing, the seesaw and the rocking chair.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStage } from '../../stage/src/index.js';
import { createBodyV2, SEAT } from '../src/body-v2.js';
import { zooHome } from '../src/zoo-layout.js';

const RES = JSON.parse(fs.readFileSync(new URL('../game-copy/shared/game-data/resident.json', import.meta.url), 'utf8')).resident;

/** The yard's toys as zoo-yard.js gives them, moving by the clock: the swing's seat on 1.55 m ropes (±0.45 rad, the game's 2.2
 *  rad/s), the seesaw's ends tipping ±0.2 m; place() is where she sits (rigid with the moving part). */
function fakeToys(stage, time) {
  const at = { swing: stage.spots.swing, seesaw: stage.spots.seesaw, carousel: stage.spots.carousel };
  const rides = [];
  const ang = (kind) => (kind === 'swing' ? 0.45 * Math.sin(2.2 * time() / 1000) : 0);
  const place = (kind) => {
    const s = at[kind]; const f = s.facing || 0; const a = ang(kind);
    if (kind === 'seesaw') return { x: s.x, y: 0.3 + 0.2 * Math.sin(2.6 * time() / 1000), z: s.z, heading: f, pitch: 0, roll: 0.1 * Math.sin(2.6 * time() / 1000) };
    return { x: s.x + Math.sin(f) * 1.55 * Math.sin(a), y: 0.36 + 1.55 * (1 - Math.cos(a)), z: s.z + Math.cos(f) * 1.55 * Math.sin(a), heading: f, pitch: -a, roll: 0 };
  };
  return {
    rides,
    has: (k) => !!at[k], count: (k) => (at[k] ? 1 : 0),
    seat(k) { const p = place(k); return { x: p.x, z: p.z, y: 0, top: p.y + 0.24, facing: p.heading }; },
    place: (k) => place(k),
    grips: () => [],
    ride(k, i, on) { rides.push([k, on]); },
  };
}

async function world() {
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const stage = await createStage(null, { library: false, home: zooHome(), rand });
  let t = 0;
  const toys = fakeToys(stage, () => t);
  const body = createBodyV2({ stage, now: () => t, data: RES, clock: { hour: () => 23.6, night: () => true, weather: () => 'clear' }, brainNames: [], rand, toys, warn: () => {} });
  const plays = []; const play0 = stage.nana.play.bind(stage.nana); stage.nana.play = (c, o) => { plays.push(c); return play0(c, o); };
  body.spawn('porch'); await new Promise((r) => body.run('body', { on: false }, r));
  const each = [];
  let tick = 0;
  const step = async (sec) => { for (let i = 0; i < Math.round(sec * 30); i += 1) { t += 1000 / 30; body.tick(1 / 30); stage.update(1 / 30); body.followRide(); tick += 1; if (tick % 3 === 0) for (const f of each) f(t); if (i % 30 === 0) await new Promise(setImmediate); } };
  const cmd = (op, args) => new Promise((r) => body.run(op, args, (ok, why) => r({ ok, why })));
  return { stage, body, toys, step, cmd, each, plays, now: () => t };
}

/** The brain's rhythm: the act, its seconds, then the next beat a little later (its next step: the card, a face, a line). */
async function beats(w, name, list, gapSec) {
  for (const [sec, beat] of list) { assert.deepEqual(await w.cmd('act', { name, sec, ...(beat ? { beat } : {}) }), { ok: true, why: undefined }); await w.step(sec + gapSec); }
}

for (const [kind, act, spot] of [['swing', 'life_swing', 'swing'], ['seesaw', 'life_seesaw', 'seesaw']]) {
  test(`3 ${act} in a row (the night-swing rhythm, the next beat 0.75-3 s after the last ends): ONE mount, on the seat at every 0.1 s, hips rigid with the seat`, { timeout: 300000 }, async () => {
    const w = await world();
    const { body, stage, toys } = w;
    // the first: she walks there and gets on
    await w.cmd('act', { name: act, sec: 12 });
    for (let i = 0; i < 120 && !body.state.ride; i += 1) await w.step(0.5);
    assert.ok(body.state.ride, 'on the toy');
    await w.step(1); // (the 0.8 s glide onto the seat)
    const ride = body.state.ride;
    const bad = []; let n = 0; let prevGap = null; let maxJump = 0;
    w.each.push(() => {
      n += 1;
      if (body.state.ride !== ride) { bad.push(`off at sample ${n} (ride ${body.state.ride ? 'new' : 'none'})`); return; }
      if (!/^sit_/.test(stage.nana.motion || '')) bad.push(`motion ${stage.nana.motion} at ${n}`);
      const P = toys.place(kind); const p = stage.nana.position;
      const gap = Math.hypot(p.x - P.x, p.y - P.y, p.z - P.z); // (her place vs the seat's mount: rigid = 0)
      if (gap > 0.01) bad.push(`${gap.toFixed(3)} m off the seat at ${n}`);
      if (prevGap != null) maxJump = Math.max(maxJump, Math.abs(gap - prevGap));
      prevGap = gap;
    });
    await w.step(11);
    await beats(w, act, [[10, 'point'], [10, 'wave'], [12, null]], 0.75);
    w.each.length = 0;
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} bad samples of ${n}`);
    assert.ok(n > 400, `${n} samples (0.1 s)`);
    assert.ok(maxJump < 0.05, `her hips beyond the seat's own motion: ${maxJump.toFixed(3)} m between frames`);
    assert.deepEqual(toys.rides.filter(([, on]) => on), [[kind, true]], 'one mount');
    assert.equal(body.state.mounts, 1); assert.equal(body.state.stays, 3, 'three acts kept her on');
    assert.equal(w.plays.filter((c) => /^(stand_up|sit_down)$/.test(c)).length, 0, 'never up and down again');
    // a gap longer than the brain's step (the act's time over, the next 3 s later): still on (SEAT.keepMs)
    await beats(w, act, [[8, 'sky']], 3);
    assert.equal(body.state.ride, ride, 'on through a 3 s gap');
    // nothing more from the brain: off once, standing
    await w.step(SEAT.keepMs / 1000 + 1);
    assert.equal(body.state.ride, null, 'off after the keep');
    assert.deepEqual(toys.rides, [[kind, true], [kind, false]]);
    assert.equal(w.plays.filter((c) => c === 'stand_up').length, 1, 'up once');
  });
}

test('the swing, then a walk to the steps: off once (no stand-up glide back onto the seat); a different toy: a new mount', { timeout: 300000 }, async () => {
  const w = await world();
  await w.cmd('act', { name: 'life_swing', sec: 10 });
  for (let i = 0; i < 120 && !w.body.state.ride; i += 1) await w.step(0.5);
  await w.step(5);
  w.cmd('goto', { spot: 'steps' }); await w.step(1);
  assert.equal(w.body.state.ride, null);
  assert.deepEqual(w.toys.rides, [['swing', true], ['swing', false]]);
  await w.cmd('act', { name: 'life_seesaw', sec: 10 });
  for (let i = 0; i < 120 && !w.body.state.ride; i += 1) await w.step(0.5);
  assert.equal(w.body.state.ride?.kind, 'seesaw'); assert.equal(w.body.state.mounts, 2);
});

test('3 life_rock_chair in a row: sits down ONCE, seated at every 0.1 s, her hips never hop (> 5 cm)', { timeout: 300000 }, async () => {
  const w = await world();
  const { body, stage } = w;
  await w.cmd('act', { name: 'life_rock_chair', sec: 12 });
  for (let i = 0; i < 160 && stage.nana.motion !== 'sit_rock'; i += 1) await w.step(0.5);
  assert.equal(stage.nana.motion, 'sit_rock', 'rocking');
  assert.equal(stage.nana.atSpot, 'porch_rocker');
  const bad = []; let n = 0; let prev = null; let maxJump = 0;
  w.each.push(() => {
    n += 1;
    if (!/^sit_/.test(stage.nana.motion || '')) bad.push(`motion ${stage.nana.motion} at ${n}`);
    const h = stage.nana.hipPoint(); const y = stage.nana.position.y;
    if (prev) maxJump = Math.max(maxJump, Math.abs(y - prev.y), Math.hypot(h.x - prev.x, h.z - prev.z));
    prev = { x: h.x, y, z: h.z };
  });
  await w.step(11);
  await beats(w, 'life_rock_chair', [[10, 'sky'], [10, 'wave'], [12, null]], 0.75);
  w.each.length = 0;
  assert.deepEqual(bad.slice(0, 5), [], `${bad.length} bad of ${n}`);
  assert.ok(maxJump < 0.05, `hips moved ${maxJump.toFixed(3)} m between samples`);
  assert.equal(w.plays.filter((c) => c === 'sit_down').length, 1, 'sat down once');
  assert.equal(w.plays.filter((c) => c === 'stand_up').length, 0);
  assert.equal(body.state.stays, 3);
});
