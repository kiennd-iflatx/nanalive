// The watchdog's copy of the picture without waiting for the GPU (src/frame-probe.js), on a fake page whose reader answers when told.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameProbe, createWatch, LOST_MAX } from '../src/frame-probe.js';
import { createWatchdog } from '../src/cam-watchdog.js';

/** A page with a canvas of one colour and a reader that answers when told: jobs[i].answer(), .fail(). */
function fakePage() {
  const st = { colour: [200, 120, 40], jobs: [], drawn: [], live: 0 };
  const worker = () => {
    st.live += 1; const w = { onmessage: null, onerror: null, terminate() { st.live -= 1; }, postMessage({ id, bitmap }, move) { assert.deepEqual(move, [bitmap]); st.jobs.push({ state: 'wait', answer() { this.state = 'done'; w.onmessage?.({ data: { id, px: Uint8ClampedArray.from({ length: 32 * 18 * 4 }, (_, i) => (i % 4 === 3 ? 255 : bitmap.colour[i % 4])) } }); }, fail() { this.state = 'fail'; w.onerror?.({}); } }); } };
    return w;
  };
  const surface = (w, h) => ({ getContext: () => ({ drawImage: (...a) => st.drawn.push(a), getImageData() { throw new Error('read on the page thread'); } }), transferToImageBitmap: () => ({ width: w, height: h, colour: [...st.colour] }) });
  return { st, canvas: { name: 'the canvas' }, opts: { canvas: { name: 'the canvas' }, worker, surface, has: true } };
}

test('the copy is read by the worker, one at a time, and comes back with its tag', () => {
  const F = fakePage(), p = createFrameProbe(F.opts);
  assert.ok(p.take(0, 'a')); assert.deepEqual(F.st.drawn[0].slice(1), [0, 0, 32, 18]);
  F.st.colour = [1, 2, 3]; assert.equal(p.poll(16), null); assert.equal(p.take(16, 'b'), false, 'one at a time');
  F.st.jobs[0].answer();
  const got = p.poll(33); assert.equal(got.tag, 'a'); assert.deepEqual([...got.px.slice(0, 4)], [200, 120, 40, 255]);
  assert.equal(p.poll(50), null); assert.ok(p.take(50, 'b')); assert.equal(F.st.live, 1, 'the same reader');
});

test('a copy that never comes back, or fails, is given up and the next works; lost again and again: the probe says so', () => {
  const F = fakePage(), p = createFrameProbe({ ...F.opts, lostMs: 2000 });
  p.take(0, 'a'); assert.equal(p.poll(1999), null); assert.ok(p.busy); assert.equal(p.poll(2001), null); assert.ok(!p.busy); assert.equal(F.st.live, 0, 'its reader is gone too');
  assert.ok(p.take(2010, 'b')); F.st.jobs[0].answer(); assert.equal(p.poll(2015), null, 'the lost one, late: not taken for this one'); F.st.jobs[1].answer(); assert.equal(p.poll(2030).tag, 'b'); assert.ok(p.ok);
  for (let i = 0; i < LOST_MAX; i += 1) { assert.ok(p.ok); p.take(3000 + i, 'c'); F.st.jobs.at(-1).fail(); p.poll(3001 + i); }
  assert.equal(p.ok, false); assert.equal(p.take(9000), false); assert.equal(F.st.live, 0);
});

test('no worker here, or one that cannot be made: never throws', () => {
  const p = createFrameProbe({ canvas: {}, has: false }); assert.equal(p.ok, false); assert.equal(p.poll(0), null); assert.equal(p.take(0), false);
  const q = createFrameProbe({ ...fakePage().opts, worker: () => { throw new Error('no'); } }); for (let i = 0; i < LOST_MAX; i += 1) assert.equal(q.take(i), false); assert.equal(q.ok, false);
});

/** The page's loop at 30 fps, an answer `lag` frames after its copy; `at(sec)` = { cut, colour?, dark? }. */
function run({ sec, lag = 2, at = () => ({}), slow = null, answers = true }) {
  const F = fakePage(), p = createFrameProbe(F.opts), cuts = []; let now = 0, S = { cut: 0 }, n = 0, recuts = 0;
  const wd = createWatchdog({ recut: () => { cuts.push({ t: now / 1000, cut: S.cut }); recuts += 1; } });
  const watch = createWatch({ probe: p, watchdog: wd, cut: () => `${S.cut}:${recuts}`, shown: () => !S.dark, info: () => ({ shot: `s${S.cut}` }), slow: slow || (() => { throw new Error('the old way asked for'); }) });
  const born = new Map();
  for (n = 0; n < sec * 30; n += 1) {
    now = n * 1000 / 30; S = { cut: 0, ...at(now / 1000) };
    F.st.jobs.forEach((f) => { if (!born.has(f)) born.set(f, n - 1); if (answers && f.state === 'wait' && n - born.get(f) >= lag) f.answer(); });
    watch(now);
  }
  return { cuts, wd, p };
}

test('a flat picture for over a second is re-cut, a few frames later than the old way at most', () => {
  const { cuts, wd } = run({ sec: 2 });
  assert.equal(cuts.length, 1); assert.ok(cuts[0].t > 1 && cuts[0].t < 1.7, `at ${cuts[0].t}`); assert.match(wd.log[0].line, /shot s0/);
});

test('a copy that comes in after its shot was cut is not judged: the new shot is never blamed for the old one', () => {
  // every copy of shot 0 comes in under shot 1 (the lag spans the cut), and shot 1 is dark or cut again before any of its own
  const a = run({ sec: 3, lag: 4, at: (t) => ({ cut: Math.floor((t * 30 + 0.01) / 4) }) });
  assert.equal(a.wd.last, null); assert.equal(a.cuts.length, 0);
  const b = run({ sec: 1.5, at: (t) => ({ dark: Math.floor(t * 30 + 0.01) % 8 !== 0 }) }); assert.equal(b.wd.last, null, 'nor under a fade');
});

test('a reader that never answers: the watchdog goes on with the old way and still catches it', () => {
  let asked = 0; const px = new Uint8Array(32 * 18 * 4).fill(90);
  const { cuts, p } = run({ sec: 12, answers: false, slow: () => { asked += 1; return px; } });
  assert.equal(p.ok, false); assert.equal(p.stats.lost, LOST_MAX); assert.ok(asked > 5); assert.ok(cuts.length >= 1);
});
