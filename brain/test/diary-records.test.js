// Nana's diary read aloud and the records board (owner 20/12, docs/DIARY-RECORDS-NOP.md): the diary is built from a
// day's facts (names capped, nothing private, vi + en on every line); the records persist, say their milestones, keep a
// streak and its reset; the hooks (polls, stories, greetings, fishing; inc() for the features still being built); and
// a sim: the diary job once a game day, a little before the bedtime story, its lines on the subtitle.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeSim } from '../src/scene/sim.js';
import { Records } from '../src/bt/live/records.js';
import { weatherKind } from '../src/bt/live/diary.js';

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const mk = (over = {}, start = new Date(2026, 11, 19, 6, 0).getTime()) => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start, cfgOverrides: { live: { enabled: true, ...over } } });
  return { sim, L: sim.brain.bt };
};

test('the diary of a fake day: 3-5 lines, vi + en, at most 5 names, none private, nothing a viewer wrote', async () => {
  const { sim, L } = mk();
  await sim.start();
  await sim.advance(60e3);
  const D = L.live.diary; const t = D.day(sim.now());
  // the day: a poll with its voters, a viewer's request, a funny story, rain, 9 chatters (two of them with private data in the name)
  L.live.noteJournal({ kind: 'poll_end', q: 'x', winner: 'canh chua', votes: 3, voters: 3, who: ['Bin', 'Mây', 'Lan'] });
  L.live.noteJournal({ kind: 'story', id: L.live.schedule.fun[0].id, fun: true });
  L.history.add({ at: sim.now(), end: sim.now(), gameDay: L.gameDay, id: 'bake', tree: 'bake', title: 'Làm bánh cho Tú', requestedBy: 'Tú', result: 'done' });
  L.history.add({ at: sim.now(), end: sim.now(), gameDay: L.gameDay, id: 'water-morning', tree: 'water', title: 'Kéo nước giếng, tưới luống', result: 'done' });
  t.weathers.push('rain');
  const m = L.b.memory.meta; m.liveSeen = {};
  for (const [i, n] of ['Bin', 'Mây', 'Lan', 'Tú', 'Kha', 'Mia', 'Su', '0901234567', 'an@gmail.com'].entries()) m.liveSeen[n] = sim.now() + i;
  sim.chat('Kha', 'nhà tui ở 12 Lê Lợi nè');
  for (let k = 0; k < 12; k += 1) {
    const lines = D.build(sim.now());
    assert.ok(lines.length >= 3 && lines.length <= 5, `${lines.length} lines`);
    for (const l of lines) {
      assert.ok(l.vi && l.en, JSON.stringify(l));
      assert.ok(!VI.test(l.en.replace(/Mây|Tú/g, '')), `English line: ${l.en}`);
      assert.ok(L.b.safety.sayIsSafe(l.vi) && !/\{|\}/.test(l.vi + l.en), l.vi);
      assert.ok(!/0901234567|@|Lê Lợi|nhà tui/.test(l.vi + l.en), `private: ${l.vi}`);
    }
    const all = lines.map((l) => l.vi).join(' ');
    const names = ['Bin', 'Mây', 'Lan', 'Tú', 'Kha', 'Mia', 'Su'].filter((n) => new RegExp(`(^|[^\\p{L}])${n}([^\\p{L}]|$)`, 'u').test(all));
    assert.ok(names.length >= 2 && names.length <= 5, `names ${names}`);
    if (k === 0) t.diagnostic?.(lines.map((l) => `${l.vi} | ${l.en}`).join('\n'));
  }
  // a quiet day: no facts but the weather: still 3 lines, no names
  m.diaryDay = { day: L.gameDay, startAt: sim.now() + 1e9, polls: [], stories: [], weathers: ['clear'], read: false };
  L.history.rows = [];
  const quiet = D.build(sim.now());
  assert.ok(quiet.length >= 3 && quiet.every((l) => l.vi && l.en), JSON.stringify(quiet));
  assert.equal(weatherKind('light rain'), 'rain'); assert.equal(weatherKind('Snow'), 'snow'); assert.equal(weatherKind('clear'), 'clear'); assert.equal(weatherKind('cloudy'), 'other');
});

test('records: counts, distinct names, a streak with its best and its reset, milestones said once, kept on disk', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rec-'));
  const file = path.join(dir, 'records.json');
  const defs = JSON.parse(fs.readFileSync(new URL('../bt-records.json', import.meta.url), 'utf8'));
  const R = new Records({ base: null }, { file, defs });
  assert.equal(R.inc('polls'), 1);
  assert.equal(R.queue.length, 1, 'milestone 1');
  assert.ok(/1/.test(R.queue[0].vi) && /1 chat polls/.test(R.queue[0].en), JSON.stringify(R.queue[0]));
  R.queue = [];
  for (let i = 0; i < 3; i += 1) R.inc('polls');
  assert.equal(R.queue.length, 0, 'no milestone at 2-4');
  R.inc('polls'); assert.equal(R.queue.length, 1, 'milestone 5'); R.queue = [];
  for (const n of ['Bin', 'bin', ' Bin ', 'Mây', 'bạn', 'mọi người']) R.add('viewersGreeted', n);
  assert.equal(R.value('viewersGreeted'), 2, 'distinct, case-blind, no generic words');
  for (let d = 0; d < 3; d += 1) R.streakDay('fishNoCatch', true);
  assert.equal(R.value('fishNoCatch'), 3);
  assert.equal(R.queue.length, 1, 'milestone 3 of the streak');
  assert.match(R.queue[0].en, /3 days/);
  R.queue = [];
  R.reset('fishNoCatch');
  assert.equal(R.value('fishNoCatch'), 0); assert.equal(R.rec('fishNoCatch').best, 3, 'the best stays');
  for (let d = 0; d < 4; d += 1) R.streakDay('fishNoCatch', true);
  assert.ok(R.queue.some((l) => /4/.test(l.vi)) || R.queue.some((l) => /3/.test(l.vi)), `the new streak says its milestone again: ${JSON.stringify(R.queue)}`);
  assert.equal(R.rec('fishNoCatch').best, 4, 'a new best');
  R.inc('catDogFights', 2); R.inc('henPickCorrect');
  assert.equal(R.inc('no-such-record'), 0, 'an unknown id: nothing');
  // kept on disk
  const R2 = new Records({ base: null }, { file, defs });
  assert.equal(R2.value('polls'), 5); assert.equal(R2.value('viewersGreeted'), 2); assert.equal(R2.value('fishNoCatch'), 4);
  assert.equal(R2.value('catDogFights'), 2); assert.equal(R2.value('henPickCorrect'), 1);
  assert.equal(R2.rec('fishNoCatch').best, 4);
  R2.inc('polls', 0); assert.equal(R2.queue.length, 0, 'milestone 5 is not said twice');
  for (const r of defs.records) for (const [k, l] of Object.entries({ ...defs.lines, ...(r.lines || {}) })) for (const x of l) assert.ok(x.vi && x.en && !VI.test(x.en), `${r.id} ${k}: vi + en`);
});

test('the hooks: polls, stories, greetings, a fishing day; inc() for the cat-vs-dog and hen-pick features; the story waits for the diary', async () => {
  const { sim, L } = mk();
  await sim.start();
  await sim.advance(60e3);
  const R = L.live.records;
  const v0 = { polls: R.value('polls'), stories: R.value('stories'), g: R.value('viewersGreeted') };
  L.journal(sim.now(), { kind: 'poll_end', q: 'x', winner: 'canh chua', votes: 1, voters: 1, who: ['Bin'] });
  L.journal(sim.now(), { kind: 'story', id: 'x', fun: true });
  L.journal(sim.now(), { kind: 'greet', who: ['Bin', 'Mây'] });
  L.journal(sim.now(), { kind: 'viewer_back', who: 'Lan' });
  assert.equal(R.value('polls'), v0.polls + 1); assert.equal(R.value('stories'), v0.stories + 1); assert.equal(R.value('viewersGreeted'), v0.g + 3);
  assert.equal(L.live.records.inc('catDogFights'), 1, 'the hook for the cat-vs-dog feature');
  assert.equal(L.live.records.inc('henPickCorrect'), 1, 'the hook for the hen-pick feature');
  // a fishing day with no catch: the streak goes on at the next game day; a catch ends it
  if (L.live.incidents) L.live.incidents.D.fish.base = 0; // (incidents: this fishing catches nothing)
  L.journal(sim.now(), { kind: 'job_end', job: 'fish', title: 'Câu cá', result: 'done' });
  const day = L.gameDay;
  await sim.advance(100 * 60e3, () => L.gameDay > day);
  await sim.advance(5000);
  assert.equal(R.value('fishNoCatch'), 1, 'one empty fishing day');
  R.catchFish(); assert.equal(R.value('fishNoCatch'), 0, 'a catch resets it');
  // the queued milestone lines are said (event lines, with their English)
  await sim.advance(3 * 60e3);
  const says = sim.cmds(0).filter((c) => c.op === 'say');
  assert.ok(says.some((c) => /bình chọn/.test(c.text) && /poll/.test(c.en || '')), `a milestone line: ${says.map((c) => c.text).slice(-6).join(' | ')}`);
  // the story pin waits while the diary is read
  L.job = { id: 'diary', tree: 'diary', title: 'Đọc nhật ký', gameDay: L.gameDay, startedAt: sim.now() };
  assert.equal(L.live.launch('story'), false, 'no story over the diary');
  L.job = null;
});

test('a sim of 3 game days: the diary once a day, a little before the bedtime story, its lines on the subtitle (EN + vi)', async (t) => {
  const { sim, L } = mk();
  await sim.start();
  const names = ['Bin', 'Mây', 'Lan', 'Tú', 'Kha', 'Mia', 'Su'];
  const t0 = sim.now();
  for (let i = 0; i < 3 * 90; i += 1) { await sim.advance(60e3); if (i % 7 === 0) sim.chat(names[(i / 7) % names.length], 'chào Nana nha'); }
  const rows = L.history.rows.filter((r) => r.at >= t0);
  const byDay = new Map();
  for (const r of rows.filter((x) => x.id === 'diary' || x.id === 'story')) byDay.set(r.gameDay, [...(byDay.get(r.gameDay) || []), r]);
  let days = 0;
  for (const [day, rs] of byDay) {
    const d = rs.filter((r) => r.id === 'diary'); const s = rs.filter((r) => r.id === 'story');
    assert.ok(d.length <= 1, `day ${day}: diary ${d.length} times`);
    if (d.length && s.length) { days += 1; assert.ok(d[0].at < s[0].at, `day ${day}: the diary before the story`); }
  }
  assert.ok(days >= 2, `diary + story on ${days} game days`);
  const c = sim.cmds(t0);
  const opens = c.map((x, i) => [x, i]).filter(([x]) => x.op === 'activity' && /mở nhật ký/.test(x.text));
  for (const [, i] of opens) {
    const lines = c.slice(i, i + 60).filter((x) => x.op === 'say').slice(0, 5);
    const read = lines.filter((x) => x.en && !VI.test(x.en.replace(/Mây|Tú/g, '')));
    assert.ok(read.length >= 3, `diary lines with English: ${lines.map((x) => x.text).join(' | ')}`);
    t.diagnostic(`sim ${new Date(c[i].at).toISOString().slice(11, 16)} UTC: ${lines.map((x) => `${x.text} [${x.en}]`).join(' / ')}`);
  }
});
