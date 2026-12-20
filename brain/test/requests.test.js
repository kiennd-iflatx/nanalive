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
import fs from 'node:fs';

const BANK = JSON.parse(fs.readFileSync(new URL('../bt-lines.json', import.meta.url), 'utf8'));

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

test('the table while she sleeps (wakeOnChat off): nothing wakes her, no line, no face; the card says it at most once in 5 minutes', async (t) => {
  const sim = makeSim({ layer: 'bt', start: Date.UTC(2026, 11, 19, 23 - 7, 50) /* (interaction-first) 23:50 Vietnam: asleep 0:00-0:30 */, cfgOverrides: { bt: { wakeOnChat: false } } /* (the old night: chat never wakes her; the flag keeps it testable) */ });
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
  const catLines = sim.cmds(t0).filter((c) => c.op === 'pet_say').length; // (the card shows only when the cat is quiet)
  const mins = (sim.now() - t0) / 60e3;
  t.diagnostic(`${ROWS.length - bad.length}/${ROWS.length} right over ${mins.toFixed(1)} min, the card ${cards.length}×`);
  assert.deepEqual(bad, []);
  assert.ok(cards.length + catLines >= 1 && cards.length <= Math.ceil(mins / 5), `the card ${cards.length}× in ${mins.toFixed(1)} min`);
});

test('the whole table at once from many viewers (one line every 8 s): the slow rhythm holds (§5.2)', async (t) => {
  const sim = await STATES.free();
  const t0 = sim.now();
  for (const [i, row] of ROWS.entries()) { sim.chat(`Bạn${i % 12}`, row.text); await sim.advance(8000); }
  await sim.advance(60_000);
  // (interact) a crowd from the 4th viewer on (24 s): the slow rhythm from then; before, a quiet chat answers quickly
  const lines = sim.cmds(t0 + 40e3).filter((c) => c.op === 'say');
  let perMin = 0; for (const l of lines) perMin = Math.max(perMin, lines.filter((x) => x.at >= l.at && x.at < l.at + 60e3).length);
  const gaps = lines.slice(1).map((l, i) => l.at - lines[i].at);
  const acts = sim.cmds(t0).filter((c) => c.op === 'act');
  const agreed = new RegExp(`^(${[...BANK.danceNow, ...(JSON.parse(fs.readFileSync(new URL('../bt-perform.json', import.meta.url), 'utf8')).lines['danceNow.en'] || [])].map((x) => x.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('{who}', '.*')).join('|')})$`);
  const dances = lines.filter((l) => agreed.test(l.text)); // (a dance she agrees to (bt-lines.json danceNow; a song has its own limit); her own humming dance in a cooking loop is not one)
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

test('brain-requests2: "hát đi" is a song of her own (life_hum 8–12 s and a short line), at most once / 10 min like the dance; a song after a dance is fine', async () => {
  const sim = await STATES.free();
  const L = sim.brain.bt;
  let t0 = sim.now();
  sim.chat('Bin', 'Nana hát đi');
  await sim.advance(40_000, () => !L.side.request.length && sim.now() - t0 > 3000);
  const hum = sim.cmds(t0).filter((c) => c.op === 'act' && c.name === 'life_hum');
  assert.equal(hum.length, 1, `one song (${sim.cmds(t0).filter((c) => c.op === 'act').map((c) => c.name)})`);
  assert.ok(hum[0].sec >= 8 && hum[0].sec <= 12 && hum[0].at - t0 <= 5000, `8–12 s, within 5 s (${hum[0].sec} s at ${(hum[0].at - t0) / 1000} s)`);
  assert.ok(!sim.cmds(t0).some((c) => ((c.op === 'act' && /dance/.test(c.name)) || c.op === 'dance')), 'no dance for a song');
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /[Hh]át|ngân|la la/.test(c.text) && c.at - t0 <= 6000), 'a short line');
  await sim.advance(20_000);
  t0 = sim.now();
  sim.chat('Mia', 'hát nữa đi Nana');
  await sim.advance(30_000);
  assert.ok(!sim.cmds(t0).some((c) => c.op === 'act' && c.name === 'life_hum'), 'no second song');
  assert.ok(sim.cmds(t0).some((c) => c.op === 'say' && /lát|giọng/.test(c.text)), 'a cheerful no');
  t0 = sim.now();
  sim.chat('Tú', 'Nana múa đi');
  await sim.advance(40_000);
  assert.ok(sim.cmds(t0).some((c) => ((c.op === 'act' && /dance/.test(c.name)) || c.op === 'dance')), 'a dance still (its own limit)');
});

test('brain-requests2: busy chat with the speech budget spent: the ones who asked still get a smile and a nod toward the camera at once, over her act (not after it)', async () => {
  const sim = await STATES.busy();
  const L = sim.brain.bt;
  const t0 = sim.now();
  const asks = [['Mây', 'mấy giờ rồi'], ['Bin', 'Nana ơi'], ['Lan', 'cảm ơn Nana'], ['Tú', 'Nana xinh quá'], ['Kha', 'ăn cơm chưa'], ['Mia', 'trời mưa à']];
  const heardBy = {};
  for (const [who, text] of asks) { const at = sim.now(); sim.chat(who, text); await sim.advance(6000); heardBy[who] = sim.cmds(at).filter((c) => c.at - at <= 1000); }
  await sim.advance(20_000);
  const lines = sim.cmds(t0).filter((c) => c.op === 'say');
  const nods = sim.cmds(t0).filter((c) => c.op === 'act' && c.name === 'home_nod');
  const unanswered = asks.filter(([who]) => !lines.some((l) => l.text.includes(who)));
  assert.ok(lines.length <= 3 && unanswered.length >= 2, `the budget: ${lines.length} lines, ${unanswered.length} without words`);
  for (const [who] of unanswered) {
    const h = heardBy[who];
    assert.ok(h.some((c) => c.op === 'face'), `${who}: a smile within 1 s`);
  }
  assert.ok(nods.length >= 2, `nods: ${nods.length}`);
  assert.ok(nods.every((n) => n.sec <= 1.5), 'a short nod');
  const gaps = nods.slice(1).map((n, i) => n.at - nods[i].at);
  assert.ok(gaps.every((g) => g >= 5000), `≤ 1 nod / 5 s (${gaps})`);
  // over her act: the nod is sent while her work act is still running (not queued behind it)
  const work = sim.cmds(t0 - 20_000).filter((c) => c.op === 'act' && c.name !== 'home_nod');
  assert.ok(nods.some((n) => work.some((w) => w.at < n.at && w.at + w.sec * 1000 > n.at)), 'a nod in the middle of a work act');
  assert.ok(L.stats.nods >= 2);
});
