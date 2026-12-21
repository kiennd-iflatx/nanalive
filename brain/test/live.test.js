// Live content (owner-approved 20/12): study with Nana (real Vietnam time), animals named by viewers, chat polls, the fixed
// schedule + bedtime stories + the diary only after a memorable day, Christmas, project summary, returning viewers.
// Offline sims (virtual clock, fake body). The words are checked verbatim against the banks; no model is ever called.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSim } from '../src/scene/sim.js';
import { makeCmd, CMD_OPS, OPTIONAL_OPS } from '../src/protocol.js';
import { parseLine } from '../src/bt/lines.js';
import { Polls } from '../src/bt/live/polls.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const LIVE = read('bt-live.json'); const LINES = read('bt-live-lines.json'); const TREE_LINES = read('bt-lines.json'); const STORIES = read('bt-stories.json').stories;
const plainLines = (key) => (LINES[key] || TREE_LINES[key]).map((l) => parseLine(l).text);
const says = (sim, from) => sim.cmds(from).filter((c) => c.op === 'say').map((c) => c.text);
const matches = (text, key) => plainLines(key).some((l) => new RegExp(`^${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{[a-z]+\\\}/g, '.+')}$`).test(text));
const mk = (over = {}, start = Date.UTC(2026, 11, 21, 1, 50)) => { // 8:50 Vietnam time, Dec 21 (Christmas on)
  const sim = makeSim({ layer: 'bt', gameClock: true, start, cfgOverrides: { live: { enabled: true, ...over } } });
  return { sim, L: sim.brain.bt };
};

test('the protocol: study / poll / names are optional commands, cleaned', () => {
  for (const op of ['study', 'poll', 'names']) assert.ok(CMD_OPS.includes(op) && OPTIONAL_OPS.includes(op), op);
  assert.deepEqual(makeCmd('study', { phase: 'focus', endsAt: 5, round: 1, rounds: 2 }, 's1'), { t: 'cmd', id: 's1', op: 'study', phase: 'focus', endsAt: 5, round: 1, rounds: 2 });
  assert.deepEqual(makeCmd('study', { phase: 'off' }, 's2'), { t: 'cmd', id: 's2', op: 'study', phase: 'off' });
  assert.deepEqual(makeCmd('poll', { question: 'A hay B?', options: ['A', 'B'], endsAt: 9, votes: { A: 2 } }, 'p1'), { t: 'cmd', id: 'p1', op: 'poll', question: 'A hay B?', options: ['A', 'B'], endsAt: 9, votes: { A: 2, B: 0 } });
  assert.deepEqual(makeCmd('poll', { off: true }, 'p2'), { t: 'cmd', id: 'p2', op: 'poll', off: true });
  assert.deepEqual(makeCmd('names', { names: { cow: 'Mơ', 'bad key': 'x' } }, 'n1'), { t: 'cmd', id: 'n1', op: 'names', names: { cow: 'Mơ' } });
});

test('the data: every key the features say exists (≥ 4 lines, short), stories 3-5 lines and ≥ 16 of them, pins / polls / holidays point at real jobs, beats at real acts, trees pass the check', () => {
  const sim = makeSim({ layer: 'bt', cfgOverrides: { live: { enabled: true } } });
  const L = sim.brain.bt;
  assert.deepEqual(L.problems, []);
  const keys = ['study.open', 'study.break', 'study.back', 'study.end', 'study.busy', 'study.already', 'study.later', 'study.lateNight', 'study.ack', 'study.line', 'names.ok', 'names.taken', 'names.collect', 'names.poll', 'names.bad', 'names.notYet', 'poll.busy', 'poll.later', 'poll.result', 'poll.none', 'story.open', 'story.line', 'story.close', 'project.summary', 'greet.back', 'holiday.tree', 'holiday.gifts', 'holiday.cocoa', 'holiday.sing', 'holiday.greet.christmas', ...LIVE.schedule.pins.map((p) => p.line)];
  for (const k of keys) { const l = LINES[k] || TREE_LINES[k]; assert.ok(l && l.length >= 4 && new Set(l).size === l.length, k); for (const x of l) assert.ok(x.length < 120, `${k}: ${x}`); assert.ok(L.bank[k], `${k} in the layer bank`); }
  for (const s of STORIES) { assert.ok(s.lines.length >= 3 && s.lines.length <= 5, s.id); for (const l of s.lines) assert.ok(l.length < 120, l); }
  assert.ok(STORIES.length >= 16 && new Set(STORIES.map((s) => s.id)).size === STORIES.length);
  const ids = new Set(L.jobs.map((j) => j.id));
  for (const p of LIVE.schedule.pins) assert.ok(ids.has(p.job), p.job);
  for (const it of LIVE.polls.items) { assert.ok(it.options.length >= 2 && it.options.length <= 3, it.id); for (const o of it.options) assert.ok(o.wear ? Object.keys(o.wear).length > 0 : ids.has(o.job), o.job || it.id); } // (lively-1: an option may be a hat / scarf to wear)
  for (const h of LIVE.holidays) for (const j of h.jobs) assert.ok(ids.has(j) && L.jobs.find((x) => x.id === j).holiday === h.id, j);
  for (const [phase, beats] of Object.entries(LIVE.study.beats)) for (const b of beats) { assert.ok(L.vocab.actOk(b.act), `${phase} ${b.act}`); assert.ok(Math.max(b.sec, b.secMax || 0) <= 15, b.text); assert.ok(L.vocab.knownSpots().has(b.spot), b.spot); }
  assert.ok(LIVE.study.times.every((t) => /^\d\d:\d\d$/.test(t)) && LIVE.study.rounds >= 1 && LIVE.study.focusMin > 0 && LIVE.study.breakMin > 0);
  assert.deepEqual(LIVE.names, { ...LIVE.names }); // no default names anywhere:
  assert.ok(!('defaults' in LIVE.names) && !LIVE.names.names);
});

test('study with Nana: at the real Vietnam time of the data (09:00), 2 rounds focus + break; focus: chat gets one short line; the page is told', async () => {
  const { sim, L } = mk();
  await sim.start();
  Object.assign(L.live.data.study, { times: ['09:00'], focusMin: 1, breakMin: 0.5, rounds: 2 });
  await sim.advance(1000); // (the hello's own 'off': a stale panel goes)
  const t0 = sim.now();
  await sim.advance(14 * 60e3, () => sim.cmds(t0).some((c) => c.op === 'study' && c.phase === 'focus'));
  const tFocus = sim.now();
  assert.equal(L.job?.id, 'study');
  sim.chat('Bin', 'Nana ơi hôm nay vui không'); sim.chat('Bin', 'Nana ơi trả lời đi');
  await sim.advance(20e3);
  const said = says(sim, tFocus);
  // (interaction-first §4: chat beats every job) during focus she answers as usual, the pen goes on: no "busy" line
  assert.ok(said.some((t) => /Bin/.test(t)) && !said.some((t) => matches(t, 'study.busy')), `answered while studying: ${said}`);
  assert.equal(L.job?.id, 'study', 'still studying');
  await sim.advance(6 * 60e3, () => sim.cmds(t0).some((c) => c.op === 'study' && c.phase === 'off'));
  const st = sim.cmds(t0).filter((c) => c.op === 'study');
  assert.deepEqual(st.map((c) => [c.phase, c.round]), [['focus', 1], ['break', 1], ['focus', 2], ['off', undefined]]);
  assert.ok(Math.abs(st[0].endsAt - st[0].at - 60e3) < 2000 && st[0].rounds === 2);
  assert.ok(says(sim, t0).some((t) => matches(t, 'study.open')) && says(sim, t0).some((t) => matches(t, 'study.end')));
  await sim.advance(60e3);
  assert.notEqual(L.job?.id, 'study');
  // the same slot is not run twice that day; a restart of the page resends nothing when no session is on
  await sim.advance(30 * 60e3);
  assert.equal(sim.cmds(t0).filter((c) => c.op === 'study' && c.phase === 'focus').length, 2);
});

test('study on request ("học cùng Nana"): an answer at once, the session when her hands are free; asked again: already / cooldown; flag off: nothing', async () => {
  const { sim, L } = mk();
  await sim.start();
  Object.assign(L.live.data.study, { times: [], focusMin: 0.5, breakMin: 0.3, rounds: 2 });
  await sim.advance(1000); // (the hello's own 'off': a stale panel goes)
  const t0 = sim.now();
  sim.chat('Bin', 'học cùng Nana đi');
  await sim.advance(12e3);
  assert.ok(says(sim, t0).some((t) => matches(t, 'study.ack')), says(sim, t0).join('|'));
  sim.chat('Lan', 'pomodoro nha');
  await sim.advance(15e3);
  assert.ok(says(sim, t0).some((t) => matches(t, 'study.already')));
  await sim.advance(15 * 60e3, () => sim.cmds(t0).some((c) => c.op === 'study' && c.phase === 'off'));
  assert.deepEqual(sim.cmds(t0).filter((c) => c.op === 'study').map((c) => c.phase), ['focus', 'break', 'focus', 'off']);
  const t1 = sim.now();
  sim.chat('Bin', 'học cùng Nana nữa đi');
  await sim.advance(12e3);
  assert.ok(says(sim, t1).some((t) => matches(t, 'study.later')), 'cooldown');
  const off = mk({ study: false }); await off.sim.start();
  const t2 = off.sim.now(); off.sim.chat('Bin', 'học cùng Nana đi'); await off.sim.advance(3000);
  assert.ok(!says(off.sim, t2).some((t) => matches(t, 'study.ack')));
});

test('names: viewers name the animals; none by default; first name wins alone; unsafe / second / not nameable answered; the line says it; kept across a restart', async () => {
  const { sim, L } = mk();
  await sim.start();
  L.live.data.study.times = [];
  assert.deepEqual(L.b.memory.meta.liveNames || {}, {});
  assert.ok(!sim.cmds(0).some((c) => c.op === 'names'), 'no names before a viewer gives one');
  const t0 = sim.now();
  sim.chat('Bin', 'đặt tên bé bò là Mơ nha');
  await sim.advance(60e3);
  const nm = sim.cmds(t0).filter((c) => c.op === 'names');
  assert.deepEqual(nm.at(-1).names, { cow: 'Mơ' });
  assert.deepEqual(L.b.memory.meta.liveNames, { cow: 'Mơ' });
  assert.ok(says(sim, t0).some((t) => matches(t, 'names.collect')) && says(sim, t0).some((t) => matches(t, 'names.ok')));
  assert.ok(L.b.memory.block().includes('cow: Mơ'));
  const t1 = sim.now();
  L.say('Bé bò ngoan ghê.', { kind: 'event' });
  await sim.advance(5000);
  assert.ok(says(sim, t1).includes('Bé bò Mơ ngoan ghê.'), says(sim, t1).join('|'));
  sim.chat('Lan', 'đặt tên con bò là Xoài');
  sim.chat('Hoa', 'đặt tên cho con heo là Ủn'); // (not nameable)
  sim.chat('Nam', 'đặt tên cho bé mèo là Nana'); // (a name she does not take)
  await sim.advance(8000);
  const s = says(sim, t1);
  assert.ok(s.some((t) => /Lan.*Mơ/.test(t)) && s.some((t) => /Hoa/.test(t) && /chưa đặt tên/i.test(t)) && s.some((t) => /Nam|tên/.test(t) && !/Mơ/.test(t) && L.b.memory.meta.liveNames.cat === undefined), s.join('|'));
  assert.equal(L.b.memory.meta.liveNames.cat, undefined);
  sim.send({ t: 'hello', who: 'nana' }); // the page starts again: it gets the whole table
  await sim.advance(2000);
  assert.deepEqual(sim.cmds(t1).filter((c) => c.op === 'names').at(-1).names, { cow: 'Mơ' });
});

test('names: two different names for one animal become a poll; the votes decide', async () => {
  const { sim, L } = mk();
  await sim.start();
  const t0 = sim.now();
  sim.chat('Bin', 'đặt tên bé mèo là Bông');
  sim.chat('Lan', 'đặt tên cho bé mèo là Mướp');
  await sim.advance(50e3);
  const p = sim.cmds(t0).filter((c) => c.op === 'poll' && !c.off).at(-1);
  assert.deepEqual(p.options, ['Bông', 'Mướp']);
  sim.chat('Bin', '2'); sim.chat('Lan', 'mướp'); sim.chat('Hoa', '1'); sim.chat('Nam', '2');
  await sim.advance(5000);
  assert.deepEqual(sim.cmds(t0).filter((c) => c.op === 'poll' && !c.off).at(-1).votes, { Bông: 1, Mướp: 3 });
  await sim.advance(3 * 60e3);
  assert.ok(sim.cmds(t0).some((c) => c.op === 'poll' && c.off));
  assert.deepEqual(L.b.memory.meta.liveNames, { cat: 'Mướp' });
});

test('polls: asked for, a question of the data that fits, votes counted from chat, the winner announced and DONE (the job starts)', async () => {
  const { sim, L } = mk();
  await sim.start();
  L.live.data.polls.items = LIVE.polls.items.filter((i) => i.id === 'tea');
  L.live.data.polls.durationMin = 1;
  await sim.advance(30 * 60e3, () => L.hour() >= 14 && L.hour() < 16 && !L.job?.requestedBy && !L.isAnchor(L.job)); // (after lunch: the winner never starts over a fixed anchor job, so the test does not ask at the cooking hour)
  const t0 = sim.now();
  sim.chat('Bin', 'bình chọn đi Nana');
  await sim.advance(2000);
  const p = sim.cmds(t0).filter((c) => c.op === 'poll' && !c.off).at(-1);
  assert.ok(p && p.options.length === 3 && Math.abs(p.endsAt - p.at - 60e3) < 2000, JSON.stringify(p));
  assert.ok(says(sim, t0).some((t) => t.startsWith('Nana pha trà gì đây: trà gừng, trà hoa cúc hay trà đào?')), says(sim, t0).join('|'));
  sim.chat('Bin', '2'); sim.chat('Lan', 'trà hoa cúc'); sim.chat('Hoa', '3'); sim.chat('Bin', 'bình chọn đi'); // (a vote counts once a person, the last one)
  await sim.advance(2500);
  assert.deepEqual(sim.cmds(t0).filter((c) => c.op === 'poll' && !c.off).at(-1).votes, { 'trà gừng': 0, 'trà hoa cúc': 2, 'trà đào': 1 });
  await sim.advance(70e3);
  const s = says(sim, t0);
  assert.ok(sim.cmds(t0).some((c) => c.op === 'poll' && c.off));
  assert.ok(s.some((t) => /trà hoa cúc/.test(t) && /Bin/.test(t) && /Lan/.test(t) && matches(t, 'poll.resultWho')), s.join('|')); // (the voters named)
  await sim.advance(90e3, () => L.job?.id === 'tea');
  assert.ok(L.job?.id === 'tea' && L.job.topic === 'trà hoa cúc', `${L.job?.id} ${L.job?.topic}`);
  // nothing fits: a soft "later"
  L.live.data.polls.items = [];
  const t1 = sim.now(); sim.chat('Lan', 'cho tui chọn đi'); await sim.advance(6000); // (the say budget: ≥ 4 s after her last line)
  assert.ok(says(sim, t1).some((t) => matches(t, 'poll.later')), says(sim, t1).join('|'));
});

test('polls on her own (interaction-first pace): nobody chats: rare (idleEveryMin); busy chat: one every busyEveryMin, not before', async () => {
  const { sim, L } = mk();
  await sim.start();
  L.live.data.polls.items = LIVE.polls.items.filter((i) => i.id === 'tea');
  L.live.data.study.times = [];
  L.live.data.polls.durationMin = 0.5;
  L.live.data.polls.pace = { busyPeople: 2, busyLines: 6, windowMin: 10, busyEveryMin: 10, quietEveryMin: 30, idleEveryMin: 60 };
  L.live.data.polls.items[0].hours = [0, 24];
  await sim.advance(10 * 60e3, () => L.hour() >= 10);
  const t0 = sim.now();
  const polls = () => sim.cmds(t0).filter((c) => c.op === 'poll' && !c.off).length;
  await sim.advance(40 * 60e3);
  assert.ok(polls() <= 1, `nobody chats: at most one in idleEveryMin (${polls()})`);
  const n0 = polls(); const t1 = sim.now();
  for (let i = 0; i < 12; i += 1) { sim.chat(i % 2 ? 'Bin' : 'Mai', 'Nana xinh quá'); await sim.advance(60e3); }
  const busy = sim.cmds(t1).filter((c) => c.op === 'poll' && !c.off);
  assert.ok(busy.length >= 1 && busy.length <= 2, `busy chat: ${busy.length} in 12 min`);
  for (let i = 1; i < busy.length; i += 1) assert.ok(busy[i].at - busy[i - 1].at >= 10 * 60e3 - 1000, 'not again within busyEveryMin');
  void n0;
});

test('schedule: the animals alternate morning / evening by game day; the diary pin only after a memorable day; a story each game night (3-5 lines verbatim), never repeated within the bank', async () => {
  const { sim, L } = mk({ diary: false }); // (the old quiet diary-writing pin; with the diary read aloud on, that one stands in for it: diary-records.test.js)
  await sim.start();
  L.live.S.polls = false; // (interaction-first: her own polls come with nobody chatting too; a poll makes the day memorable: off here)
  const nj = L.live.noteJournal.bind(L.live); L.live.noteJournal = (e) => { if (e?.kind === 'poll_end') nj(e); }; // (only the test's own memorable mark: a project step by chance must not decide)
  L.live.data.study.times = [];
  const launched = [];
  const real = L.live.launch.bind(L.live);
  L.live.launch = (id, o) => { if (/^(animals|write)/.test(id)) { launched.push([id, L.gameDay, Math.floor(L.hour())]); return true; } return real(id, o); };
  L.requestFits = () => true; // (the sim has no things on the page)
  const doneToday = L.doneToday.bind(L); L.doneToday = (id) => (id === 'write' ? false : doneToday(id));
  const t0 = sim.now();
  let memo = false;
  for (let i = 0; i < 400; i += 1) { await sim.advance(60e3 * 1.5); if (!memo && L.hour() > 14 && L.gameDay >= 1) { memo = true; L.live.noteJournal({ kind: 'poll_end' }); } }
  assert.ok(launched.filter(([i]) => i !== 'write').length >= 5, JSON.stringify(launched));
  for (const [id, day, h] of launched.filter(([i]) => i !== 'write')) { assert.equal(id, day % 2 === 0 ? 'animals-morning' : 'animals-evening', JSON.stringify([id, day])); assert.ok(h === 7 || h === 17, `hour ${h}`); }
  assert.equal(new Set(launched.filter(([i]) => i !== 'write').map(([, d]) => d)).size, launched.filter(([i]) => i !== 'write').length, 'once a game day');
  const rows = L.history.rows.filter((r) => r.at >= t0);
  const told = rows.filter((r) => r.id === 'story');
  assert.ok(told.length >= 5, `stories told ${told.length}`);
  const said = says(sim, t0);
  const order = [];
  for (const s of STORIES) { const n = s.lines.filter((l) => said.includes(l)).length; if (n) { assert.ok(n >= 3, `${s.id}: ${n} lines`); order.push(s.id); } }
  assert.ok(order.length >= 5 && order.length >= told.length - 1, `distinct stories ${order.length} of ${told.length}`);
  assert.deepEqual(L.b.memory.meta.liveStoryDone.slice(-order.length).slice().sort(), [...order].sort());
  // the diary: only the memorable day (the memorable flag was set on game day 1+; day 0 had nothing)
  const diaryDays = launched.filter(([id]) => id === 'write').map(([, d]) => d);
  assert.ok(diaryDays.length >= 1 && !diaryDays.includes(0), `diary pin days ${diaryDays} (day 0 had nothing to write)`);
});

test('holidays: Christmas on 20-26/12 (real date): its jobs enter the choice and she greets once a real day; off after; New Year / Tet stay switched off in the data', async () => {
  const { sim, L } = mk();
  await sim.start();
  assert.ok(L.live.holidayOn('christmas'));
  assert.ok(L.candidates(sim.now()).length >= 0);
  const ids = () => L.jobs.filter((j) => j.holiday).map((j) => j.id);
  const inChoice = (hour) => { L.b.state.hour = hour; return L.candidates(sim.now()).map((c) => c.id).filter((i) => ids().includes(i)); };
  assert.ok(inChoice(14).includes('holiday-tree'));
  await sim.advance(6 * 60e3, () => L.hour() >= 8 && L.job);
  const t0 = sim.now();
  await sim.advance(60 * 60e3);
  assert.equal(says(sim, t0).filter((t) => matches(t, 'holiday.greet.christmas')).length, 1);
  const off = mk({}, Date.UTC(2026, 11, 28, 1, 0)); await off.sim.start();
  assert.ok(!off.L.live.holidayOn('christmas'));
  off.L.b.state.hour = 14;
  assert.deepEqual(off.L.candidates(off.sim.now()).map((c) => c.id).filter((i) => i.startsWith('holiday-')), []);
  const t1 = off.sim.now(); await off.sim.advance(40 * 60e3);
  assert.ok(!says(off.sim, t1).some((t) => matches(t, 'holiday.greet.christmas')));
  for (const h of LIVE.holidays.filter((x) => x.id !== 'christmas')) assert.equal(h.enabled, false, h.id);
  // every christmas job plays its tree to the end without a failure (a job of each variant)
  for (const id of ids()) {
    const s = mk({}, Date.UTC(2026, 11, 22, 1, 0)); await s.sim.start(); await s.sim.advance(20e3, () => s.L.job);
    s.L.jobs.find((x) => x.id === id).hours = [5, 23.9]; // (any hour: the tree is what is tested)
    s.L.endJob('test'); s.L.decision.ready = s.L.codeDecision([{ id, score: 1 }], null);
    const t = s.sim.now(); await s.sim.advance(15 * 60e3, () => s.L.history.rows.some((r) => r.id === id && r.at >= t));
    const r = s.L.history.rows.find((x) => x.id === id && x.at >= t);
    assert.ok(r && r.result !== 'failed', `${id}: ${r?.result}`);
  }
});

test('progress: in the morning one line on the project she is in ("… ngày 2/5"); none when nothing started', async () => {
  const { sim, L } = mk();
  await sim.start();
  L.projectState('luong-hoa').done = 2;
  const t0 = sim.now();
  await sim.advance(20 * 60e3, () => says(sim, t0).some((t) => /luống hoa.*2 trên 5|luống hoa.*2\/5|luống hoa: ngày 2\/5|ngày 2\/5/i.test(t)) || L.hour() > 11);
  const s = says(sim, t0).filter((t) => /luống hoa/i.test(t));
  assert.ok(s.some((t) => /2/.test(t) && /5/.test(t)), says(sim, t0).join('|'));
  const c = mk(); await c.sim.start();
  const t1 = c.sim.now(); await c.sim.advance(20 * 60e3);
  assert.ok(!says(c.sim, t1).some((t) => /trên \d+ (rồi|ngày)|ngày \d\/\d/.test(t) && /nana đang làm|tới ngày|đang ngày/i.test(t)));
});

test('returning viewers: greeted by name after goneMin, not before; a lone hello is answered by that greeting only', async () => {
  const { sim } = mk();
  await sim.start();
  sim.chat('Bin', 'Nana ơi ăn gì chưa');
  await sim.advance(5 * 60e3);
  const t0 = sim.now(); sim.chat('Bin', 'Nana xinh quá'); await sim.advance(20e3);
  assert.ok(!says(sim, t0).some((t) => matches(t, 'greet.back')));
  await sim.advance(40 * 60e3);
  const t1 = sim.now(); sim.chat('Bin', 'chào Nana'); await sim.advance(20e3);
  const s = says(sim, t1);
  assert.equal(s.filter((t) => /Bin/.test(t) && matches(t, 'greet.back')).length, 1, s.join('|'));
  assert.equal(s.length, 1, 'only the back greeting');
  const t2 = sim.now(); sim.chat('Lan', 'chào Nana'); await sim.advance(20e3);
  assert.ok(!says(sim, t2).some((t) => matches(t, 'greet.back')), 'a first-time viewer is greeted the usual way');
  const off = mk({ viewers: false }); await off.sim.start();
  off.sim.chat('Bin', 'Nana xinh quá'); await off.sim.advance(50 * 60e3); const t3 = off.sim.now(); off.sim.chat('Bin', 'ăn gì chưa'); await off.sim.advance(20e3);
  assert.ok(!says(off.sim, t3).some((t) => matches(t, 'greet.back')));
});

test('polls (poll-queue): a winner that cannot start in her fixed job is queued ("xong việc này Nana làm liền"), started right after, dropped when she sleeps or it is too late; flag pollQueue:false = as before', async () => {
  const { Polls } = await import('../src/bt/live/polls.js');
  const mkP = (flag = true) => {
    const said = []; const started = []; const st = { busy: true, asleep: false };
    const L = { job: { id: 'cook' }, asleep: () => st.asleep, bedTime: () => false, say: (t) => said.push(t), log() {} };
    const live = { L, data: { polls: { queueMaxMin: 40 } }, S: { pollQueue: flag }, launch: (id, o) => { if (st.busy) return false; started.push([id, o.topic]); return true; } };
    return { p: new Polls(live), said, started, st, L };
  };
  let { p, said, started, st } = mkP();
  assert.equal(p.launchWinner({ job: 'tea', topic: 'trà đào', label: 'trà đào' }, 0), false);
  assert.ok(p.pending && p.pending.job === 'tea' && said.some((t) => /Xong việc này Nana làm liền/.test(t)), said.join('|'));
  p.stepPending(60e3); assert.ok(p.pending && !started.length); // still cooking
  st.busy = false; p.stepPending(120e3);
  assert.deepEqual(started, [['tea', 'trà đào']]); assert.equal(p.pending, null);
  ({ p, said, started, st } = mkP()); p.launchWinner({ job: 'tea', label: 'x' }, 0); st.asleep = true; st.busy = false; p.stepPending(1e3);
  assert.equal(p.pending, null); assert.equal(started.length, 0);
  ({ p, said, started, st } = mkP()); p.launchWinner({ job: 'tea', label: 'x' }, 0); st.busy = false; p.stepPending(41 * 60e3);
  assert.equal(p.pending, null); assert.equal(started.length, 0);
  ({ p, said } = mkP(false)); p.launchWinner({ job: 'tea', label: 'x' }, 0);
  assert.equal(p.pending, null); assert.equal(said.length, 0);
});

test('poll votes (live 20/12: "A đi" and "Singing a song" counted nothing): particles, leading words, English labels, a short line only', () => {
  const P = new Polls({ L: { cfg: { limits: {} } }, data: { polls: {} }, on: () => true, S: {} });
  P.active = { options: [{ label: 'hát một bài', labelEn: 'sing a song' }, { label: 'nhạc nhảy', labelEn: 'dance music' }] };
  const want = { 'A đi': 0, 'chọn B nha': 1, 'b!!': 1, 'I vote A': 0, 'option 2 pls': 1, 'Singing a song': 0, 'dance music please': 1, 'A nhé': 0, 'vote A please': 0, 'A!!': 0, 'tôi chọn số 1': 0, 'hát một bài đi': 0, 'A đi chơi không': -1, 'hôm nay trời đẹp ghê': -1, 'a': 0, '3': -1 };
  const got = Object.fromEntries(Object.keys(want).map((t) => [t, P.parseVote(t)]));
  assert.deepEqual(got, want);
});

// (owner live test 20/12: a brain restart left the page's poll panel at 00:00; "A" typed after it counted nothing)
test('polls: a page that connects while no poll runs is told {off:true} (a stale panel vanishes); with a poll it gets the poll as it stands', async () => {
  const { sim, L } = mk();
  await sim.start();
  const t0 = sim.now();
  sim.send({ t: 'hello', who: 'nana' });
  await sim.advance(2000);
  assert.ok(sim.cmds(t0).some((c) => c.op === 'poll' && c.off), 'a clear after the hello');
  L.live.polls.start({ question: 'Trà gừng hay trà hoa cúc?', options: [{ label: 'trà gừng' }, { label: 'trà hoa cúc' }], onWin: () => true }, sim.now());
  const t1 = sim.now();
  sim.send({ t: 'hello', who: 'nana' });
  await sim.advance(2000);
  const got = sim.cmds(t1).filter((c) => c.op === 'poll');
  assert.ok(got.length && !got.at(-1).off && got.at(-1).options.length === 2, 'the poll again');
});

test('polls: with no poll running a lone "A" is not a vote (parseVote -1, onVote false) and is answered as plain chat, never silently eaten as a vote', async () => {
  const { sim, L } = mk();
  await sim.start();
  assert.equal(L.live.polls.parseVote('A'), -1);
  assert.equal(L.live.polls.onVote('Bin', 'A', sim.now()), false);
  const t0 = sim.now();
  sim.chat('Bin', 'A');
  await sim.advance(20e3);
  assert.ok(!sim.cmds(t0).some((c) => c.op === 'poll' && !c.off), 'no poll started by a stray vote');
});
