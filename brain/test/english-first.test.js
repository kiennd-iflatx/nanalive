// (owner 21/12, said many times: "đừng quên logic đó") English is the main, big line everywhere on the picture. A whole live day of
// the brain (test/english-day.js: everything on, a model that forgets its English), two seeds: no command may carry a text whose
// big line would be Vietnamese. A new text, feature or op that breaks the rule fails here with the list of its words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runDay } from './english-day.js';
import { gapsOf, I18nGuard } from '../src/i18n-guard.js';
import { looksVi, en, enOf, pairEn } from '../src/i18n.js';
import { makeCmd } from '../src/protocol.js';
import { makeSim } from '../src/scene/sim.js';
import { loadCatalog } from '../src/music.js';

for (const seed of [1, 2]) {
  test(`a live day (24 h, real Vietnam clock, seed ${seed}): no text reaches the page without its English`, async () => {
    const { sim, L, gaps, count } = await runDay({ seed });
    const list = [...new Set(gaps.map((g) => `${g.op}.${g.field}: ${g.text}`))];
    assert.deepEqual(list, [], `${gaps.length} commands with a Vietnamese big line, ${list.length} texts`);
    // (the day really had the things it is about)
    for (const op of ['say', 'activity', 'poll', 'board', 'visitor', 'incident', 'study', 'diary', 'pet_say', 'dance', 'names']) assert.ok(count[op] > 0, `the day had no ${op}`);
    const cards = sim.cmds().filter((c) => c.op === 'activity' && c.job);
    assert.ok(cards.length > 1000 && cards.every((c) => c.jobEn), 'every card has its English title');
    assert.ok(cards.some((c) => c.job === 'Pha trà nghỉ tay' && c.jobEn === 'Making tea for a break'), 'the model\'s own title, both languages');
    // a title the model gave no English for: the job kind's own English title big, its Vietnamese small, and the gap counted
    const odd = cards.filter((c) => c.job === 'Hái rau trong vườn');
    assert.ok(odd.length && odd.every((c) => !looksVi(c.jobEn)), 'the fixed English title of the job');
    assert.ok(sim.brain.i18n.health().missing > 0 && sim.brain.i18n.health().last.some((x) => /job\.title|say\.ai/.test(x)), 'counted for /health');
    // her answers: reply + the viewer's language; an English viewer never gets Vietnamese
    const says = sim.cmds().filter((c) => c.op === 'say');
    assert.ok(says.some((c) => c.reply && c.lang === 'en') && says.some((c) => c.reply && c.lang === 'vi'), 'answers in both languages');
    assert.ok(says.filter((c) => c.reply && /Tom|Kai|Lily/.test(c.text) && !/Bin|Mai|Tú|Kha|Hương/.test(c.text)).every((c) => c.lang === 'en'), 'English viewers are answered in English');
    void L;
  });
}

test('looksVi: Vietnamese with and without marks, names and dishes left alone', () => {
  for (const t of ['Nana đang pha trà', 'Nana dang nau canh bi nong', 'doi non khac di', 'Making canh chua cá lóc for Tom', 'đi bơi']) assert.ok(looksVi(t), t);
  for (const t of ['Making tea for a break', 'Hi Tú!', 'Tea with Hương and Bình', 'Phở', 'La la la~ ♪', 'A', 'go to the garden', 'to do', 'Chai latte', 'Ship it, no cap']) assert.ok(!looksVi(t), t);
  assert.ok(!looksVi('Hi tú béo!', ['tú béo']), 'a known viewer name');
});

test('names and places in code-made texts are English too: "Going to the xích đu" is "the swing"; an unknown word gives a general one, never half Vietnamese', () => {
  assert.equal(en('Đi xích đu nè Tom~'), 'Going to the swing, Tom~');
  assert.match(en('Ok Tom, Nana ra ao liền~'), /the pond/);
  const odd = en('Nana chưa biết cây xương rồng ngoài sân đâu Tom, để Nana học rồi kể nha.');
  assert.ok(odd && !looksVi(odd), odd);
  assert.equal(en('Để Nana làm việc này cho ấm nhà nha.'), null, 'a sentence with "cho" is not the template "{title} cho {who}"');
  pairEn('Lo cho đàn gà', 'Looking after the hens'); assert.equal(en('lo cho đàn gà'), 'looking after the hens');
  pairEn('vá áo', 'vá áo cũ'); assert.equal(en('vá áo'), null, 'Vietnamese is never kept as English');
  assert.equal(enOf('La la la~ ♪'), 'La la la~ ♪');
});

test('the guard: which commands have a gap; each text logged once, all counted', () => {
  const g = (op, f) => gapsOf(makeCmd(op, f)).map((x) => x.field);
  assert.deepEqual(g('say', { text: 'Trời mưa rồi' }), ['en']);
  assert.deepEqual(g('say', { text: 'Trời mưa rồi', en: 'It is raining' }), []);
  assert.deepEqual(g('say', { text: 'Ừa Bin, Nana nghe nè', reply: true, lang: 'vi' }), [], 'a reply in the viewer\'s language');
  assert.deepEqual(g('say', { text: 'Ừa Tom, Nana nghe nè', reply: true, lang: 'en' }), ['reply(en)']);
  assert.deepEqual(g('activity', { text: 'x', job: 'Pha trà' }), ['jobEn']);
  assert.deepEqual(g('board', { show: true, title: 'Canh bí', titleEn: 'Pumpkin soup', materials: [{ name: 'bí đỏ' }], steps: [{ text: 'Gọt bí', en: 'Peel it' }, { text: 'Nấu' }] }), ['materials[0].nameEn', 'steps[1].en']);
  assert.deepEqual(g('poll', { question: 'Ăn gì?', questionEn: 'What to eat?', options: ['phở', 'A'], optionsEn: ['', 'A'] }), ['optionsEn[0]']);
  assert.deepEqual(g('diary', { text: 'Hôm nay vui' }), ['en']);
  assert.deepEqual(g('visitor', { action: 'say', vid: 'a', text: 'chào Nana' }), [], 'the viewers\' own words');
  const log = []; const G = new I18nGuard({ log: (s) => log.push(s) });
  for (let i = 0; i < 3; i += 1) G.check(makeCmd('say', { text: 'Trời mưa rồi' }));
  assert.deepEqual(log, ['[i18n] no English: say.en Trời mưa rồi']); assert.equal(G.health().missing, 3); assert.equal(G.health().texts, 1);
});

test('a reply keeps its mark on the way out: reply + the viewer\'s language, no second line; "doi non khac plz" is a Vietnamese viewer', async () => {
  const sim = makeSim({ layer: 'bt', cfgOverrides: { live: { enabled: true } } });
  await sim.start(); await sim.advance(20e3);
  const ask = async (who, text) => { const t0 = sim.now(); sim.chat(who, text); await sim.advance(15e3); return sim.cmds(t0).filter((c) => c.op === 'say' && c.reply); };
  const a = await ask('Tom', 'go to the garden'); assert.ok(a.length && a.every((c) => c.lang === 'en' && !looksVi(c.text) && !c.en), JSON.stringify(a));
  const b = await ask('Bin', 'doi non khac plz'); assert.ok(b.length && b.every((c) => c.lang === 'vi'), JSON.stringify(b));
});

test('the song titles on the strip are not Vietnamese', () => {
  const tracks = loadCatalog(new URL('../../music', import.meta.url).pathname);
  assert.deepEqual(tracks.map((t) => t.title).filter((t) => looksVi(t)), []);
});
