// (owner 20/12) Nana's voice: humorous, a bit silly, always polite; where she comes from (an AI character made by kiennd,
// "một lão già vô dụng"); funny stories in the daytime and when a viewer asks, gentle ones at bedtime. Offline sims
// (virtual clock, mock mind): the words are checked against the data; no model is ever called.
import test from 'node:test';
import assert from 'node:assert/strict';
import { en as toEn } from '../src/i18n.js';
import fs from 'node:fs';
import { makeSim } from '../src/scene/sim.js';
import { parseLine } from '../src/bt/lines.js';
import { Translator, loadDict } from '../src/i18n.js';
import { fixedSystem } from '../src/mind/prompt.js';
import { loadConfig } from '../src/config.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const FUN = read('bt-stories-fun.json').stories; const GENTLE = read('bt-stories.json').stories;
const LINES = { ...read('bt-lines.json'), ...read('bt-live-lines.json') };
const LIVE = read('bt-live.json');
const says = (sim, from) => sim.cmds(from).filter((c) => c.op === 'say');
const matches = (text, key) => LINES[key].map((l) => parseLine(l).text).some((l) => new RegExp(`^${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{[a-z]+\\\}/g, '.+')}$`).test(text));
const mk = (start = Date.UTC(2026, 11, 21, 1, 50)) => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start, cfgOverrides: { live: { enabled: true } } });
  return { sim, L: sim.brain.bt };
};
// on to a quiet daytime moment (game hour 9-13, her own job running, nothing pinned soon)
async function daytime(sim, L) {
  await sim.advance(3 * 3600e3, () => L.hour() >= 9 && L.hour() < 13 && L.job && !L.asleep() && !L.job.requestedBy && !/^(wake|bedtime|sleep)$/.test(L.job.tree));
  assert.ok(L.hour() >= 9 && L.hour() < 13, `game hour ${L.hour()}`);
}

test('the funny stories: 40 (10 folk, 10 sky, 10 sea, 10 home), 4-5 short lines, each with its English (the translator finds it)', () => {
  assert.equal(FUN.length, 40);
  const kinds = {}; for (const s of FUN) kinds[s.kind] = (kinds[s.kind] || 0) + 1;
  assert.deepEqual(kinds, { sky: 10, sea: 10, folk: 10, home: 10 });
  assert.equal(new Set(FUN.map((s) => s.id)).size, 40);
  assert.ok(!FUN.some((s) => GENTLE.some((g) => g.id === s.id)), 'ids apart from the bedtime set');
  const tr = new Translator(loadDict());
  for (const s of FUN) {
    assert.ok(s.lines.length >= 4 && s.lines.length <= 5 && s.en.length === s.lines.length && s.titleEn, s.id);
    for (const [i, l] of s.lines.entries()) { assert.ok(l.length < 120, `${s.id}: ${l}`); assert.equal(tr.en(l), s.en[i], `${s.id} line ${i}`); }
  }
});

test('a story ask: the phrases (vi / en) are one, a viewer telling their own story is not; the data has a daytime pin of story-fun', async () => {
  const { sim, L } = mk();
  await sim.start();
  const S = L.live.schedule;
  const isAsk = (t) => { const keep = { want: S.want, last: S.lastAskAt }; S.want = { who: 'x', at: L.now() }; const r = S.onAsk('x', t, L.now()); S.want = keep.want; S.lastAskAt = keep.last; return r; };
  for (const t of ['kể chuyện đi', 'Nana kể chuyện cho mình nghe nha', 'ke chuyen di nana', 'kể một chuyện vui đi', 'tell me a story', 'Nana, tell us a story please', 'story time!']) assert.ok(isAsk(t), t);
  for (const t of ['để mình kể chuyện cho Nana nghe', 'let me tell you a story', 'hôm nay vui quá', 'Nana nấu gì vậy']) assert.ok(!isAsk(t), t);
  const pin = LIVE.schedule.pins.find((p) => p.job === 'story-fun');
  assert.ok(pin && pin.at >= 9 && pin.until <= 18, 'a daytime pin');
  assert.ok(L.jobs.some((j) => j.id === 'story-fun' && j.tree === 'story-fun'));
});

test('"kể chuyện đi" in the daytime: an answer at once, then a FUNNY story told line by line in order with its English; asked again: already', async () => {
  const { sim, L } = mk();
  await sim.start();
  L.requestFits = () => true; // (the sim has no things on the page)
  await daytime(sim, L);
  const t0 = sim.now();
  sim.chat('Bin', 'Nana ơi kể chuyện đi');
  await sim.advance(12e3);
  assert.ok(says(sim, t0).some((c) => matches(c.text, 'story.fun.ack')), says(sim, t0).map((c) => c.text).join('|'));
  await sim.advance(5 * 60e3, () => L.job?.id === 'story-fun');
  assert.equal(L.job?.id, 'story-fun', `job ${L.job?.id}`);
  sim.chat('Lan', 'tell me a story');
  await sim.advance(12e3);
  const already = L.lines('story.fun.already').map((x) => toEn(x.replaceAll('{who}', 'Lan'))); // (owner 21/12: Lan wrote English, the answer is English)
  assert.ok(says(sim, t0).some((c) => already.includes(c.text) && c.lang === 'en'), `already telling one: ${says(sim, t0).map((c) => c.text).join(' | ')}`);
  await sim.advance(6 * 60e3, () => L.job?.id !== 'story-fun');
  const told = L.b.memory.meta.liveFunDone.at(-1);
  const story = FUN.find((s) => s.id === told);
  assert.ok(story, `a funny story: ${told}`);
  const lines = says(sim, t0).filter((c) => story.lines.includes(c.text));
  assert.deepEqual(lines.map((c) => c.text), story.lines, 'every line, in order');
  assert.deepEqual(lines.map((c) => c.en), story.en, 'with its English');
  assert.ok(says(sim, t0).some((c) => matches(c.text, 'story.fun.open')) && says(sim, t0).some((c) => matches(c.text, 'story.fun.close')));
  assert.ok(!(L.b.memory.meta.liveStoryDone || []).includes(told), 'the bedtime rotation is untouched');
});

test('rotation: the funny set is never repeated before all 40 are told; bedtime picks only from the gentle set', async () => {
  const { sim, L } = mk();
  await sim.start();
  const S = L.live.schedule;
  const ids = [];
  for (let i = 0; i < 40; i += 1) { S.pickStory('story-fun'); ids.push(S.cur.story.id); S.endStory(); }
  assert.equal(new Set(ids).size, 40, 'all different');
  S.pickStory('story-fun'); assert.equal(S.cur.story.id, ids[0], 'then the oldest first'); S.endStory();
  for (let i = 0; i < 5; i += 1) { S.pickStory('story'); assert.ok(GENTLE.some((g) => g.id === S.cur.story.id), S.cur.story.id); S.endStory(); }
});

test('late in the evening a story ask gets "the bedtime story comes soon"; the bedtime job still tells a gentle story', async () => {
  const { sim, L } = mk();
  await sim.start();
  L.requestFits = () => true;
  await sim.advance(3 * 3600e3, () => L.hour() >= 20.6 && L.hour() < 20.8 && !L.asleep());
  const t0 = sim.now();
  sim.chat('Bin', 'kể chuyện đi Nana');
  await sim.advance(12e3);
  assert.ok(says(sim, t0).some((c) => matches(c.text, 'story.fun.lateNight')), says(sim, t0).map((c) => c.text).join('|'));
  await sim.advance(2 * 3600e3, () => (L.b.memory.meta.liveStoryDone || []).length > 0 && L.job?.id !== 'story');
  const g = GENTLE.find((s) => s.id === L.b.memory.meta.liveStoryDone.at(-1));
  assert.ok(g, 'a gentle story at bedtime');
  assert.ok(says(sim, t0).filter((c) => g.lines.includes(c.text)).length >= 3);
  assert.ok(!says(sim, t0).some((c) => FUN.some((s) => s.lines.includes(c.text))), 'no funny line at night');
});

test('her voice: where she comes from (kiennd, vi / en), a troll or a flirt gets a joke, kiennd teased gets a defence, "hello" in English', async () => {
  const cases = [
    ['are you real?', /kiennd/, /^[^àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+$/i],
    ['Are you ChatGPT?', /kiennd/, /^[A-Za-z]/],
    ['ai tạo ra Nana vậy', /lão kiennd/, /nhân vật AI/],
    ['Nana là người thật hả', /lão kiennd/, /nhân vật AI/],
    ['kiennd ngu quá', /chỉ Nana được chê lão/, /./],
    ['Nana ngu quá', /Nana/, /IQ|não|con gà/],
    ['làm người yêu mình nha', /chổi|hàng xóm/, /./],
    ['hello Nana', /Bin/, /^(Hi+|Hey|Hello|Welcome)\b/],
  ];
  for (const [text, re1, re2] of cases) {
    const { sim, L } = mk();
    await sim.start();
    await daytime(sim, L);
    const t0 = sim.now();
    sim.chat('Bin', text);
    await sim.advance(40e3);
    const s = says(sim, t0).map((c) => c.text);
    assert.ok(s.some((x) => re1.test(x) && re2.test(x)), `${text} -> ${s.join(' | ')}`);
  }
});

test('the prompt: the voice, the maker and the trend words are in the fixed part; it stays small', () => {
  const cfg = loadConfig();
  const sys = fixedSystem(cfg, []);
  assert.match(sys, /kiennd/);
  assert.match(sys, /<slang[^>]*>vi: khum \(không/);
  assert.ok(!/keo lỳ|touch grass|NPC moment/.test(sys), 'the words that get misused are out');
  const sl = JSON.parse(fs.readFileSync(new URL('../persona/slang.json', import.meta.url), 'utf8'));
  for (const x of [...sl.vi, ...sl.en]) assert.ok(x.w && x.m && x.ex && x.ex.toLowerCase().includes(x.w.toLowerCase()), JSON.stringify(x));
  assert.match(sys, /NEVER the viewer/);
  assert.ok(sys.length < 12000, `fixed prompt without tracks: ${sys.length} chars`);
});

test('an English viewer always gets English: a Vietnamese line of the mind is swapped for its own English', async () => {
  const { sim, L } = mk();
  await sim.start();
  await daytime(sim, L);
  L.mockAnswer = async () => ({ commands: [{ op: 'say', text: 'Câu hỏi hay nè! Nana thích nhất là đàn gà họp mặt mỗi sáng.', en: 'Great question! My favorite part is the hens\' morning meeting.' }], model: 'mock', usage: null });
  const t0 = sim.now();
  sim.chat('Amy', 'What\'s the best thing about living on a farm?');
  await sim.advance(30e3);
  const s = says(sim, t0).map((c) => c.text);
  assert.ok(s.some((x) => /Great question! My favorite part/.test(x)), s.join(' | '));
  assert.ok(!s.some((x) => /Câu hỏi hay nè/.test(x)), 'no Vietnamese answer');
});
