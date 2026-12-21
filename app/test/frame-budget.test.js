// The frame budget (src/frame-budget-rules.js, frame-budget.js): nothing with a normal load, a step at a time when the page's own
// work is too much, back slowly, never for the GPU's sake.
import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, START, reasonOf, upper, cutAt, UP_WINDOWS, WINDOW_MS, SETTLE_MS } from '../src/frame-budget-rules.js';
import { createFrameBudget } from '../src/frame-budget.js';

const ALL = [true, true, true];
const play = (st, windows, now0 = 0, uses = ALL) => { let t = now0; const levels = []; for (const [ms, work] of windows) { t += WINDOW_MS; st = judge(st, { ms, work, now: t, uses }); levels.push(st.level); } return { st, t, levels }; };
const rep = (n, w) => Array.from({ length: n }, () => w);

test('a normal load: nothing, for as long as it lasts', () => {
  assert.equal(play(START, [...rep(100, [33.4, 8]), ...rep(100, [16.7, 11]), ...rep(50, [34, 19])]).st.level, 0);
});
test('the GPU or the screen is late, not the page: nothing is given up (it would not help), and it says so', () => {
  const { st } = play(START, rep(50, [48, 6])); assert.equal(st.level, 0); assert.equal(st.reason, 'gpu'); assert.equal(reasonOf(48, 30), 'page'); assert.equal(reasonOf(33, 30), 'ok');
});
test('the page is late: a step every two windows, one when it is severe, no further than the steps there are', () => {
  assert.deepEqual(play(START, rep(8, [42, 38])).levels, [0, 1, 1, 2, 2, 3, 3, 3]);
  assert.deepEqual(play(START, rep(4, [70, 66])).levels, [1, 2, 3, 3]);
  assert.deepEqual(play(START, [[42, 38], [33, 12], [42, 38], [33, 12]]).levels, [0, 0, 0, 0], 'one slow window is a hitch');
});
test('a step that would cut nothing is jumped over', () => {
  assert.equal(cutAt(0, [false, true]), 1); assert.equal(cutAt(0, [false, false]), -1);
  assert.deepEqual(play(START, rep(4, [42, 38]), 0, [false, true, false]).levels, [0, 2, 2, 2]);
});
test('back one step after a long easy stretch only; in between it stays; a step that bounces waits twice as long', () => {
  const a = play(START, rep(4, [42, 38])); assert.equal(a.st.level, 2);
  assert.equal(play(a.st, rep(60, [33, 16]), a.t).st.level, 2, 'neither slow nor easy: no going to and fro');
  const b = play(a.st, rep(UP_WINDOWS, [33, 10]), a.t); assert.deepEqual(b.levels, [...rep(UP_WINDOWS - 1, 2), 1]);
  const c = play(b.st, rep(2, [42, 38]), b.t); assert.equal(c.st.level, 2); assert.equal(c.st.up, UP_WINDOWS * 2);
  assert.deepEqual(play(c.st, rep(UP_WINDOWS * 2, [33, 10]), c.t).levels, [...rep(UP_WINDOWS * 2 - 1, 2), 1]);
});
test('70 % of the frames: a few hitches do not count, every other frame late does', () => {
  assert.equal(upper([...rep(80, 33), ...rep(20, 200)]), 33); assert.equal(upper([33, 50, 33, 50, 33, 50, 33, 50, 33, 50]), 50); assert.equal(upper([]), 0);
});

test('the page side: judged after its first half minute, each step set once on and once off, one line a change', () => {
  const calls = [], lines = []; const mk = (name) => ({ name, set: (on) => calls.push(`${name}:${on}`) });
  const b = createFrameBudget({ steps: [mk('a'), mk('b')], log: (l) => lines.push(l) }); let t = 0;
  const run = (sec, ms, work) => { for (const end = t + sec * 1000; t < end;) { t += ms; b.note(t, work); } };
  run(SETTLE_MS / 1000 - 1, 80, 70); assert.deepEqual(calls, []);
  run(20, 33, 8); assert.deepEqual(calls, []); assert.equal(b.state.level, 0); assert.equal(b.state.reason, 'ok');
  run(30, 45, 40); assert.deepEqual(calls, ['a:true', 'b:true']); assert.deepEqual(b.state.steps, ['a', 'b']); assert.equal(b.state.reason, 'page');
  run(180, 33, 8); assert.deepEqual(calls, ['a:true', 'b:true', 'b:false', 'a:false']); assert.equal(lines.length, 4); assert.match(lines[0], /level 0 -> 1 .*45 ms/);
  t += 60000; b.note(t, 5); run(10, 33, 8); assert.equal(b.state.level, 0, 'a pause is no slow frame');
});
