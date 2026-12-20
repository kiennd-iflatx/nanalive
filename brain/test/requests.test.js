// brain-requests: whatever a viewer writes, Nana reacts the right way (docs/BRAIN-REQUESTS-NOP.md, the table in
// test/requests-table.js): a face ≤ 1 s, a reaction ≤ 5 s, an answer ≤ 6 s (grouped greetings ≤ 35 s, §5.2),
// awake with her hands free, with busy hands (the act waits for the end of the beat), asleep (nothing: she never
// wakes), just after a dance (a song or a dance again: a cheerful no); and the whole table at once keeps the slow
// rhythm of §5.2 (≤ 3 lines a minute, ≥ 10 s apart, no act over 15 s). Offline: mock mind, virtual clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { understand } from '../src/bt/replies.js';
import { ROWS, STATES, GAME6, runLine, faults } from './requests-table.js';

for (const state of ['free', 'busy', 'danced']) {
  test(`the table, ${state === 'free' ? 'her hands free' : state === 'busy' ? 'her hands busy (a knife, a pot)' : 'just after a dance'}: every line gets its right reaction in time`, async (t) => {
    const bad = [];
    for (const row of ROWS) {
      const sim = await STATES[state]();
      assert.ok(sim, `${state}: set up`);
      const r = await runLine(sim, row.text);
      const f = faults(row, r, state);
      if (f.length) bad.push(`"${row.text}": ${f.join('; ')}`);
    }
    t.diagnostic(`${ROWS.length - bad.length}/${ROWS.length} right`);
    assert.deepEqual(bad, []);
  });
}

test('the table while she sleeps: nothing wakes her, no line, no face; the card says it at most once in 5 minutes', async (t) => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start: GAME6 });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(90 * 60e3, () => L.asleep() && sim.now() - L.job.startedAt > 3 * 60e3);
  assert.ok(L.asleep(), 'asleep');
  const t0 = sim.now(); const bad = [];
  for (const [i, row] of ROWS.entries()) {
    if (!L.asleep()) break;
    const r = await runLine(sim, row.text, { who: `Bạn${i}`, secs: 8 });
    const f = faults(row, r, 'asleep');
    if (f.length) bad.push(`"${row.text}": ${f.join('; ')}`);
  }
  const cards = sim.cmds(t0).filter((c) => c.op === 'activity' && /đang ngủ/.test(c.text));
  const mins = (sim.now() - t0) / 60e3;
  t.diagnostic(`${ROWS.length - bad.length}/${ROWS.length} right over ${mins.toFixed(1)} min, the card ${cards.length}×`);
  assert.deepEqual(bad, []);
  assert.ok(cards.length >= 1 && cards.length <= Math.ceil(mins / 5), `the card ${cards.length}× in ${mins.toFixed(1)} min`);
});

test('the whole table at once from many viewers (one line every 8 s): the slow rhythm holds (§5.2)', async (t) => {
  const sim = await STATES.free();
  const t0 = sim.now();
  for (const [i, row] of ROWS.entries()) { sim.chat(`Bạn${i % 12}`, row.text); await sim.advance(8000); }
  await sim.advance(60_000);
  const lines = sim.cmds(t0).filter((c) => c.op === 'say');
  let perMin = 0; for (const l of lines) perMin = Math.max(perMin, lines.filter((x) => x.at >= l.at && x.at < l.at + 60e3).length);
  const gaps = lines.slice(1).map((l, i) => l.at - lines[i].at);
  const acts = sim.cmds(t0).filter((c) => c.op === 'act');
  const dances = lines.filter((l) => /^Múa nè|hát nè/.test(l.text)); // (a dance she agrees to; her own humming dance in a cooking loop is not one)
  t.diagnostic(`${lines.length} lines in ${((sim.now() - t0) / 60e3).toFixed(1)} min, at most ${perMin} a minute, shortest gap ${(Math.min(...gaps) / 1000).toFixed(0)} s; ${dances.length} dance(s)`);
  assert.ok(lines.length >= 12, `she does answer (${lines.length})`);
  assert.ok(perMin <= 3, `${perMin} lines in a minute`);
  assert.ok(Math.min(...gaps) >= 10e3, `gap ${Math.min(...gaps)} ms`);
  assert.ok(acts.every((c) => c.sec <= 15), 'no act over 15 s');
  assert.ok(dances.length <= 1, `a dance at most once / 10 min (${dances.length})`);
});

test('spam: one person writing fast gets one answer at most, then nothing for a minute; the others are still answered', async () => {
  const sim = await STATES.free();
  const t0 = sim.now();
  for (let i = 0; i < 8; i += 1) { sim.chat('Spam', `nana oi ${'a'.repeat(i + 1)}`); await sim.advance(1500); }
  sim.chat('Mây', 'mấy giờ rồi');
  await sim.advance(20_000);
  const lines = sim.cmds(t0).filter((c) => c.op === 'say');
  assert.ok(lines.filter((l) => /Spam/.test(l.text)).length <= 1, lines.map((l) => l.text).join(' | '));
  assert.ok(lines.some((l) => /Mây/.test(l.text) && /giờ/.test(l.text)), 'Mây answered');
});

test('what code understands (no model): accents or not, teencode; a weather remark is not a question, "điện thoại" is no insult', () => {
  const k = (s) => { const u = understand(s); return u ? (u.what || u.mood || u.kind) : null; };
  assert.equal(k('may gio roi'), 'time'); assert.equal(k('nana oiii'), 'call'); assert.equal(k('an com chua'), 'ate');
  assert.equal(k('hôm nay trời đẹp ghê'), null); assert.equal(k('trời mưa à'), 'weather');
  assert.equal(k('điện thoại Nana đâu'), null); assert.equal(k('ngu'), 'insult'); assert.equal(k('ngủ ngon nha'), 'night');
  assert.equal(k('buồn chán quá'), 'bored'); assert.equal(k('đi bơi đi'), 'cant'); assert.equal(k('bơi giỏi ghê'), 'compliment');
});
