// i18n (owner 20/12): every Vietnamese text the stream can show has an English line (data brain/i18n/*.en.json); the
// commands carry it (say.en, activity.job/jobEn, pet_say.en, poll questionEn/optionsEn); chat in other languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { Translator, loadDict } from '../src/i18n.js';
import { allShownStrings } from '../src/i18n-code.js';
import { guessLang } from '../src/util.js';
import { Safety } from '../src/safety.js';
import { loadConfig } from '../src/config.js';
import { makeCmd } from '../src/protocol.js';

const dict = loadDict();
const tr = new Translator(dict);
const holes = (s) => [...new Set(String(s).match(/\{\w+\}/g) || [])].sort().join();

test('every Vietnamese string of the data banks has English, with the same {placeholders}', () => {
  const all = allShownStrings();
  assert.ok(all.length > 1700, `strings: ${all.length}`);
  const missing = all.filter((s) => !dict[s]);
  assert.deepEqual(missing.slice(0, 8), [], `${missing.length} without English`);
  const bad = all.filter((s) => holes(s) !== holes(dict[s])).slice(0, 8);
  assert.deepEqual(bad, [], 'placeholders differ');
});

test('the translator fills a template: values are translated when known (a job title, a dish, names, a clock)', () => {
  assert.equal(tr.en('Hôm nay ăn canh bí nè.'), 'We\'re having pumpkin soup today.');
  assert.equal(tr.en('Giờ Nana nấu cháo trắng nha.'), 'Time for cooking plain rice porridge.');
  assert.equal(tr.en('Nana đang chăm luống: nhổ cỏ, bắt sâu nè Minh!'), 'Nana\'s tending the beds: weeding, picking off bugs, Minh!');
  assert.equal(tr.en('Meo~ giờ này là 14 giờ 30 nè Bin.'), 'Meow~ it\'s 2:30 pm now, Bin.');
  assert.match(tr.en('Chào An với Bình nè~'), /Hi An and Bình~/);
  assert.equal(tr.en('Câu này không có trong bảng'), null);
  assert.equal(tr.en('[mưa] Mưa rồi nè.'), 'It\'s raining.');
});

test('language guess: scripts and stopwords', () => {
  const cases = { 'chào Nana': 'vi', 'hello nana': 'en', 'こんにちは': 'ja', '안녕하세요': 'ko', '你好呀': 'zh', 'สวัสดีค่ะ': 'th', 'Привет!': 'ru', 'Hola Nana, qué linda!': 'es', 'Bonjour Nana, ça va ?': 'fr', 'Hallo, wie geht es dir': 'de', 'Olá, tudo bem?': 'pt', 'Halo apa kabar': 'id', 'nana oiii': 'vi', 'ok': 'en' };
  for (const [t, l] of Object.entries(cases)) assert.equal(guessLang(t), l, t);
});

test('safety: profanity and crisis words of the other languages, a crisis reply in the viewer\'s language', () => {
  const s = new Safety(loadConfig());
  assert.ok(s.hasBlocked('eres un cabrón') && s.hasBlocked('これはクソだ') && s.hasBlocked('сука'));
  assert.ok(s.isCrisis('quiero morir') && s.isCrisis('死にたい'));
  assert.ok(!s.hasBlocked('hola nana, qué bonita casa'));
  assert.match(s.crisisReply('死にたい'), /ひとり/);
  assert.match(s.crisisReply('Hallo ich will sterben'), /nicht allein/);
});

test('protocol: the English fields travel with say, activity, pet_say, poll', () => {
  assert.equal(makeCmd('say', { text: 'Chào', en: 'Hi' }).en, 'Hi');
  const a = makeCmd('activity', { text: 'x', job: 'Cho gà ăn', jobEn: 'Feeding the hens' });
  assert.equal(a.job, 'Cho gà ăn'); assert.equal(a.jobEn, 'Feeding the hens');
  assert.equal(makeCmd('pet_say', { text: 'Meo', en: 'Meow', feeling: 'happy' }).en, 'Meow');
  const p = makeCmd('poll', { question: 'q', options: ['a', 'b'], questionEn: 'Q', optionsEn: ['A', 'B'] });
  assert.equal(p.questionEn, 'Q'); assert.deepEqual(p.optionsEn, ['A', 'B']);
});

test('on a normal morning: her lines carry English, the activity card the job title in both languages', async () => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start: new Date(2026, 11, 19, 6, 0, 0).getTime() });
  await sim.start();
  const t0 = sim.now();
  await sim.advance(2 * 3600e3);
  const c = sim.cmds(t0);
  const says = c.filter((x) => x.op === 'say');
  const acts = c.filter((x) => x.op === 'activity');
  assert.ok(says.length >= 3, `says ${says.length}`);
  const withEn = says.filter((x) => x.en);
  assert.ok(withEn.length / says.length >= 0.9, `English on ${withEn.length} of ${says.length} lines: ${says.filter((x) => !x.en).map((x) => x.text).join(' | ')}`);
  assert.ok(acts.length >= 3 && acts.every((x) => x.job && x.jobEn), `cards ${acts.length}, without job title: ${acts.filter((x) => !(x.job && x.jobEn)).map((x) => x.text).join(' | ')}`);
  assert.ok(acts.every((x) => !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(x.jobEn)), 'jobEn in English');
});

test('a viewer writing Japanese: one model call per limit, then a short bilingual line instead (config i18n)', async () => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start: new Date(2026, 11, 19, 10, 0, 0).getTime() });
  await sim.start();
  const L = sim.brain.bt;
  const now = sim.now();
  const rec = (n) => ({ seq: n, ev: { from: 'Yuki', text: 'こんにちはナナ、今日は何をしているの？' } });
  const ok = [1, 2, 3].map((n) => L.langBudgetOk(rec(n), now + n));
  assert.deepEqual(ok, [true, true, false], 'per person 2 per 10 min');
  assert.equal(L.langBudgetOk({ seq: 9, ev: { from: 'Bin', text: 'chào Nana' } }, now), true, 'Vietnamese is never limited');
});
