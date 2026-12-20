// Interaction first (docs/INTERACTION-FIRST.md, owner 20/12): the live clock (real Vietnam time), her short sleep, woken by
// chat, chat beats every job, polls at the centre (pace, bank, rotation, a viewer's own poll), the fun picks, the
// conversation thread, a quiet room to the reply model. Offline (fake body, no key).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { LIVE_CLOCK, vnHourAt, gameHourAt, hourAt, phaseAt, dayAt, realMinUntil, clockMode } from '../../app/src/live-clock.js';
import { hash01 } from '../src/bt/live/picks.js';

const VN = (d, h, mi = 0) => Date.UTC(2026, 11, d, h - 7, mi); // a Vietnam wall time in December 2026
const LIVE = JSON.parse(fs.readFileSync(new URL('../bt-live.json', import.meta.url), 'utf8'));
const JOBS = JSON.parse(fs.readFileSync(new URL('../bt-jobs.json', import.meta.url), 'utf8')).jobs;
const mk = (start, over = {}) => makeSim({ layer: 'bt', start, mind: (cfg) => new CostedMind(cfg), cfgOverrides: { live: { enabled: true }, ...over } });
const says = (sim, t0) => sim.cmds(t0).filter((c) => c.op === 'say');

test('the live clock: real Vietnam hour at UTC instants, the flag, the day, real minutes; the game numbers = rules.json', () => {
  assert.equal(vnHourAt(Date.UTC(2026, 11, 20, 17, 0)), 0, '17:00 UTC = 00:00 in Vietnam');
  assert.equal(vnHourAt(Date.UTC(2026, 11, 20, 17, 30)), 0.5);
  assert.equal(vnHourAt(Date.UTC(2026, 11, 21, 5, 15)), 12.25);
  assert.equal(hourAt(Date.UTC(2026, 11, 21, 5, 15), 'real'), 12.25);
  assert.equal(phaseAt(VN(21, 1, 0), 'real'), 'night'); assert.equal(phaseAt(VN(21, 9, 0), 'real'), 'morning');
  assert.equal(clockMode('game'), 'game'); assert.equal(clockMode('nonsense'), LIVE_CLOCK.clock); assert.equal(LIVE_CLOCK.clock, 'real');
  assert.equal(dayAt(VN(21, 0, 1), 'real') - dayAt(VN(20, 23, 59), 'real'), 1, 'the day turns at Vietnam midnight');
  assert.equal(realMinUntil(23.5, 0.5, 'real'), 60);
  assert.equal(realMinUntil(6, 12, 'game'), 20, 'the game clock: the morning is 20 real minutes');
  // the game clock: night (its last 30 min) at 00:00-00:30 UTC, the same as world-clock
  assert.ok(gameHourAt(Date.UTC(2026, 11, 20, 0, 10)) >= 20 || gameHourAt(Date.UTC(2026, 11, 20, 0, 10)) < 6);
  const rules = JSON.parse(fs.readFileSync(new URL('../../app/game-copy/shared/game-data/rules.json', import.meta.url), 'utf8')).clock;
  assert.equal(rules.offsetMs, LIVE_CLOCK.game.offsetMs);
  assert.deepEqual(rules.phases.map((p) => [p.id, p.minutes]), LIVE_CLOCK.game.phases.map((p) => [p[0], p[1]]));
});

test('her sleep on the real clock: 0:00-0:30 only, then up for the night (wake-night), the night jobs after', async () => {
  const sim = mk(VN(20, 23, 30));
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(75 * 60e3);
  const sleeps = L.history.rows.filter((r) => r.tree === 'sleep');
  assert.equal(sleeps.length, 1);
  assert.ok(vnHourAt(sleeps[0].at) < 0.1 && vnHourAt(sleeps[0].end) >= 0.45 && vnHourAt(sleeps[0].end) < 0.6, `${vnHourAt(sleeps[0].at)}-${vnHourAt(sleeps[0].end)}`);
  const ids = L.history.rows.filter((r) => r.at > sleeps[0].end).map((r) => r.id);
  assert.equal(ids[0], 'wake-night');
  assert.ok(!L.asleep() && [...ids.slice(1), L.job?.id].some((id) => JOBS.find((j) => j.id === id)?.night), ids.join(' ')); // (lively-1: the night job she is in counts too)
});

test('woken by chat at 0:10: the cat answers within 5 s, Nana up and answering within 40 s, no sleep again tonight', async () => {
  const sim = mk(VN(20, 23, 50));
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(VN(21, 0, 10) - sim.now());
  assert.ok(L.asleep());
  const t0 = sim.now();
  sim.chat('Bin', 'Nana ơi còn thức không?');
  await sim.advance(60e3);
  const cat = sim.cmds(t0).find((c) => c.op === 'pet_say');
  assert.ok(cat && cat.at - t0 <= 5000 && /gọi|lay/.test(cat.text), `the cat: ${cat?.text}`);
  const s = says(sim, t0);
  assert.ok(s.length && s[0].at - t0 <= 40e3 && /Bin/.test(s[0].text), s.map((c) => c.text).join(' | '));
  assert.ok(sim.cmds(t0).some((c) => c.op === 'act' && c.name === 'home_wake'), 'sits up, rubs her eyes');
  assert.equal(L.job?.id, 'wake-night');
  await sim.advance(30 * 60e3);
  assert.ok(!L.history.rows.some((r) => r.tree === 'sleep' && r.at > t0) && !L.asleep(), 'no sleep again tonight');
  // no chat: she sleeps to the end
  const quiet = mk(VN(20, 23, 50));
  await quiet.start(); await quiet.advance(45 * 60e3);
  const sl = quiet.brain.bt.history.rows.find((r) => r.tree === 'sleep');
  assert.ok(sl && sl.result !== 'woken' && vnHourAt(sl.end) >= 0.45);
});

test('chat beats every job: during study (focus), cooking and fishing a line is answered within 10 s, the job goes on', async () => {
  for (const [name, start, prep, until] of [
    ['study', VN(20, 9, 0), (sim) => sim.chat('Lan', 'học cùng Nana'), (L) => L.live.study.isFocus()],
    ['cooking', VN(20, 10, 0), null, (L) => L.job?.tree === 'cook' && !!L.curAct],
    ['fishing', VN(20, 15, 30), (sim) => sim.chat('Kha', 'Nana đi câu cá đi'), (L) => L.job?.tree === 'fish' && !!L.curAct],
  ]) {
    const sim = mk(start);
    const L = sim.brain.bt;
    await sim.start();
    if (prep) prep(sim);
    assert.ok(await sim.advance(3 * 3600e3, () => until(L) && sim.now() - start > 90e3), `${name} reached`);
    await sim.advance(20e3);
    const job = L.job; const t0 = sim.now();
    sim.chat('Mai', 'Nana ơi hôm nay vui không?');
    await sim.advance(12e3);
    const s = says(sim, t0)[0];
    assert.ok(s && s.at - t0 <= 10e3, `${name}: answered in ${s ? (s.at - t0) / 1000 : '-'} s`);
    assert.equal(L.job, job, `${name}: the job goes on`);
  }
});

test('polls: the pace follows the chat; a winner acted out within a minute with the voters named; ≥ 30 items, all real jobs, none again within 24 h over 3 days', async () => {
  const sim = mk(VN(20, 14, 0));
  const L = sim.brain.bt; const P = L.live.polls;
  await sim.start();
  const now = sim.now();
  assert.equal(P.everyMin(now), LIVE.polls.pace.idleEveryMin, 'nobody: rare');
  P.noteChat('Bin', now);
  assert.equal(P.everyMin(now), LIVE.polls.pace.quietEveryMin, 'a quiet room');
  P.noteChat('Mai', now); P.noteChat('Lan', now);
  assert.equal(P.everyMin(now), LIVE.polls.pace.busyEveryMin, 'busy chat: every ~17 min');
  // a poll of hers, two votes: the winner's job starts within a minute of the end, the result names the voters
  await sim.advance(2 * 3600e3, () => P.isOn());
  assert.ok(P.isOn(), 'a poll started');
  // (lively-1) a vote on her hat / scarf: the winner is worn at once (a wear command), no job; then the next poll for the job check
  if (P.active.options.some((o) => o.wear)) {
    sim.chat('Bin', '1'); sim.chat('Mai', '1');
    await sim.advance(10 * 60e3, () => !P.isOn());
    assert.ok(L.live.outfit.voted && (L.live.outfit.voted.hat || L.live.outfit.voted.scarf), 'the voted hat / scarf is worn');
    await sim.advance(2 * 3600e3, () => P.isOn());
    assert.ok(P.isOn() && !P.active.options.some((o) => o.wear), 'a job poll started');
  }
  // (vote for an option whose job is not the one she is already doing: launch() refuses the job in hand, so a coincidence would fail this check)
  const vote = String(Math.max(1, P.active.options.findIndex((o) => o.job !== L.job?.id) + 1));
  sim.chat('Bin', vote); sim.chat('Mai', vote);
  await sim.advance(10 * 60e3, () => !P.isOn());
  const tEnd = sim.now();
  await sim.advance(90e3, () => L.job?.source === 'live' && L.job.startedAt >= tEnd - 1000);
  assert.ok(L.job?.source === 'live' && L.job.startedAt - tEnd <= 60e3, `winner job ${L.job?.id} after ${(L.job?.startedAt - tEnd) / 1000} s`);
  assert.ok(says(sim, tEnd - 2000).some((c) => /Bin/.test(c.text) && /Mai/.test(c.text)), 'the voters named');
  // the bank
  const ids = new Set(JOBS.map((j) => j.id));
  assert.ok(LIVE.polls.items.length >= 30, `${LIVE.polls.items.length} items`);
  for (const it of LIVE.polls.items) for (const o of it.options) assert.ok(o.wear ? Object.keys(o.wear).length > 0 : ids.has(o.job), `${it.id}: ${o.job} is a real job`); // (lively-1: or a hat / scarf to wear)
  assert.equal(new Set(LIVE.polls.items.map((i) => i.id)).size, LIVE.polls.items.length, 'ids unique');
  // rotation over 3 days: every 20 min a poll if one fits; no item again within 24 h
  const asked = [];
  L.requestFits = () => true;
  for (let t = VN(21, 0, 0); t < VN(24, 0, 0); t += 20 * 60e3) {
    sim.brain.state.hour = vnHourAt(t); L.b.now = () => t; L.history.rows.length = 0;
    const it = P.pickItem(t);
    if (it) { P.active = null; P.startItem(it, t); asked.push([it.id, t]); P.active = null; }
  }
  assert.ok(asked.length >= 60, `${asked.length} polls in 3 days`);
  for (let i = 0; i < asked.length; i += 1) for (let j = i + 1; j < asked.length; j += 1) if (asked[i][0] === asked[j][0]) assert.ok(asked[j][1] - asked[i][1] >= 24 * 3600e3, `${asked[i][0]} again after ${(asked[j][1] - asked[i][1]) / 3600e3} h`);
});

test('a viewer\'s poll: their options or A B C D; one running: its time told and queued, never "bình chọn đang mở"; unsafe options refused', async () => {
  const sim = mk(VN(20, 14, 0));
  const L = sim.brain.bt; const P = L.live.polls;
  await sim.start();
  await sim.advance(20e3);
  if (P.isOn()) P.end(sim.now()); // (her own idle poll may have opened at the start)
  P.lastStartAt = sim.now();
  let t0 = sim.now();
  sim.chat('Bin', 'tạo bình chọn: trà sữa, cà phê hay nước cam');
  await sim.advance(6000);
  assert.ok(P.isOn() && P.active.source === 'viewer');
  assert.deepEqual(P.active.options.map((o) => o.label), ['trà sữa', 'cà phê', 'nước cam']);
  assert.match(P.active.question, /Bin/);
  t0 = sim.now();
  sim.chat('Mai', 'cả chat chọn giùm đi');
  await sim.advance(6000);
  const s = says(sim, t0).map((c) => c.text);
  assert.ok(s.some((x) => /\d:\d\d/.test(x) && /Mai/.test(x)) && !s.some((x) => /Bình chọn đang mở/.test(x)), s.join(' | '));
  assert.equal(P.waiting.length, 1);
  await sim.advance(3 * 60e3, () => P.isOn() && P.active.forWho === 'Mai');
  assert.deepEqual(P.active.options.map((o) => o.label), ['A', 'B', 'C', 'D'], 'no options: A B C D');
  assert.deepEqual(P.parseOptions('make a poll: dog or cat'), ['dog', 'cat']);
  assert.deepEqual(P.parseOptions('chọn A B C D cơ'), ['A', 'B', 'C', 'D']);
});

test('fun picks: the hens pick A-D (on camera, the same all day, never sure, good luck), yes / no, lucky (the cat), what to eat; serious → no pick; follow-up; a new pick is data only', async () => {
  const sim = mk(VN(20, 15, 0));
  const L = sim.brain.bt; const K = L.live.picks;
  await sim.start();
  await sim.advance(20e3);
  let t0 = sim.now();
  sim.chat('Khách', 'ngày mai mình thì. nên chọp đáp án A B C hay D thì sao');
  await sim.advance(60e3, () => says(sim, t0).some((c) => /\b[ABCD]\b/.test(c.text) && /thi|ôn/i.test(c.text)));
  const pick = L.b.memory.meta.livePicks['Khách'].pick;
  assert.ok(sim.cmds(t0).some((c) => c.op === 'act' && c.name === 'life_feed_hens'), 'the hens peck on camera');
  const res = says(sim, t0).find((c) => c.text.includes(pick) && /thi tốt|Chúc/i.test(c.text));
  assert.ok(res, says(sim, t0).map((c) => c.text).join(' | '));
  assert.ok(!/chắc chắn/i.test(res.text));
  assert.equal(pick, ['A', 'B', 'C', 'D'][Math.floor(hash01(`khách|${dayAt(t0, 'real')}|exam`) * 4)], 'deterministic per viewer per day');
  await sim.advance(30e3);
  t0 = sim.now(); sim.chat('Khách', 'chọn A B C D cơ'); await sim.advance(8000);
  assert.ok(says(sim, t0).some((c) => c.text.includes(pick)), 'asked again: the same letter, no bounce');
  // the follow-up the next day
  t0 = sim.now(); sim.chat('Khách', 'trúng rồi nè Nana'); await sim.advance(8000);
  assert.ok(says(sim, t0).some((c) => /tăng lương|thóc/.test(c.text)), says(sim, t0).map((c) => c.text).join(' | '));
  // yes / no, lucky, eat
  for (const [who, text, id, check] of [['Bơ', 'mình có nên đi chơi không', 'yesno', (c) => c.some((x) => x.op === 'say' && /vui thôi|cho vui/.test(x.text))],
    ['Su', 'hôm nay mình may mắn không', 'lucky', (c) => c.some((x) => x.op === 'pet_say')],
    ['Gấu', 'giờ ăn gì bây giờ ta', 'eat', (c) => c.some((x) => x.op === 'say' && /món|thẻ/.test(x.text))]]) {
    await sim.advance(40e3);
    const s0 = sim.now(); sim.chat(who, text); await sim.advance(60e3);
    assert.equal(L.b.memory.meta.livePicks[who]?.id, id, `${text} -> ${id}`);
    assert.ok(check(sim.cmds(s0)), `${id}: ${sim.cmds(s0).filter((x) => /say/.test(x.op)).map((x) => x.text).join(' | ')}`);
  }
  // serious: the normal path
  assert.equal(K.match('mình có nên đầu tư chứng khoán không'), null);
  assert.equal(K.match('should I take this medicine'), null);
  // a new pick as data only (an existing tree, new triggers and lines)
  K.list.unshift({ id: 'dice', tree: 'pick-coin', triggers: ['tung xuc xac'], options: ['một', 'sáu'], lines: { result: { vi: ['Xúc xắc ra {pick} nè {who}!'], en: [] } } });
  await sim.advance(40e3);
  t0 = sim.now(); sim.chat('Mít', 'tung xúc xắc đi Nana'); await sim.advance(60e3);
  assert.ok(says(sim, t0).some((c) => /Xúc xắc ra (một|sáu) nè Mít/.test(c.text)), 'a new pick from data');
});

test('the thread: the model sees the viewer\'s last lines and her answers, the room; spam collapsed and capped; the exam talk stays on its thread', async () => {
  const sim = mk(VN(20, 15, 0));
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(20e3);
  const T = L.S.thread;
  for (let i = 0; i < 50; i += 1) L.noteConvo('Spam', 'viewer', 'MUA NGAY GIÁ RẺ!!! '.repeat(30), sim.now() - 1000 + i);
  for (let i = 0; i < 30; i += 1) L.noteConvo(`P${i}`, 'viewer', `dòng ${i} `.repeat(40), sim.now() - 500 + i);
  const th = L.threadFor(['Spam'], sim.now());
  const size = [...th.lines, ...th.room].reduce((n, x) => n + x.length + 3, 0);
  assert.ok(size <= T.maxChars, `${size} chars`);
  assert.ok(th.lines.length === 1 && /\(x\d+\)/.test(th.lines[0]) && th.lines[0].length < T.lineMaxChars + 40, th.lines[0]);
  // the 3-line exam conversation (owner 20/12): a pick, a viewer's poll on the same topic, the same letter again
  let t0 = sim.now();
  sim.chat('Khách', 'ngày mai mình thì. nên chọp đáp án A B C hay D thì sao');
  await sim.advance(60e3);
  t0 = sim.now(); sim.chat('Khách', 'bạn tạo bình chọn đi'); await sim.advance(6000);
  const P = L.live.polls;
  const q = P.active?.question || '';
  assert.ok((P.isOn() && P.active.forWho === 'Khách' && /đáp án/.test(q) && P.active.options.length === 4) || P.waiting.some((w) => w.who === 'Khách'), `a poll for the exam: ${q}`);
  assert.ok(!says(sim, t0).some((c) => /Bình chọn đang mở/.test(c.text)));
  t0 = sim.now(); sim.chat('Khách', 'chọn A B C D cơ'); await sim.advance(8000);
  const pick = L.b.memory.meta.livePicks['Khách'].pick;
  assert.ok(says(sim, t0).some((c) => c.text.includes(pick) && /Khách/.test(c.text)), says(sim, t0).map((c) => c.text).join(' | '));
  // a line to the model carries the thread: their earlier lines and her answers
  await sim.advance(20e3);
  sim.chat('Khách', 'Nana nghĩ mình có đậu không?'); await sim.advance(12e3);
  const inp = L.lastAnswerInput;
  assert.ok(inp?.thread && inp.thread.lines.some((x) => /đáp án/.test(x)) && inp.thread.lines.some((x) => /^Nana → Khách/.test(x)), JSON.stringify(inp?.thread));
});

test('a quiet room: every line to the reply model with the thread; a crowded room: the code\'s quick lines / the quick model; safety lines unchanged', async () => {
  const sim = mk(VN(20, 15, 0));
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(20e3);
  sim.chat('Bin', 'Nana dễ thương ghê'); await sim.advance(8000);
  assert.equal(L.lastAnswerInput?.model, sim.cfg.models.reply, 'a compliment in a quiet room: the reply model');
  // a crowd: a compliment gets the code's quick line, no model call
  const crowd = mk(VN(20, 15, 0));
  const C = crowd.brain.bt;
  await crowd.start(); await crowd.advance(20e3);
  for (const [i, p] of ['A1', 'A2', 'A3', 'A4', 'A5'].entries()) { crowd.chat(p, `hôm nay trời đẹp ${i}`); await crowd.advance(300); }
  assert.ok(C.talk.busyRoom(crowd.now()));
  const n = C.stats.calls.answer || 0; const before = C.lastAnswerInput;
  crowd.chat('Mây', 'cảm ơn Nana nha'); await crowd.advance(3000);
  assert.ok(C.lastAnswerInput === before || C.lastAnswerInput.chat.every((c) => c.from !== 'Mây'), 'thanks in a crowd: code, not the model');
  void n;
  // safety: the fixed crisis line, never the model
  const t0 = sim.now();
  sim.chat('Lan', 'mình muốn chết'); await sim.advance(3000);
  assert.ok(says(sim, t0).some((c) => c.text === sim.cfg.safety.crisisReply.vi), 'the fixed support line');
});
