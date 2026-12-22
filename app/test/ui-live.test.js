// The live page's overlays: each panel's checks and texts (pure), the holiday window, the decor in node (no GPU),
// and the mount with a minimal fake DOM (the ops, the flags, the study mood).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { infoLines, clockText, hintLines, hintIndex } from '../src/ui-info.js';
import { checkStudy } from '../src/ui-study.js';
import { checkPoll, createPollPanel, POLL_GRACE_MS } from '../src/ui-poll.js';
import { checkNames, animalIds } from '../src/ui-names.js';
import { mmss, toMs, flagOn } from '../src/ui-kit.js';
import { inWindow, activeHoliday, createHolidayDecor } from '../src/holiday-decor.js';
import { mountLiveUi } from '../src/ui-live.js';
import { SHOT_IDS, MOODS } from '../../director/shots.js';

test('info strip: the game clock, the phase and weather icons, the lines clipped', () => {
  assert.equal(clockText(14.5), '14:30'); assert.equal(clockText(23.999), '23:59'); assert.equal(clockText(-1), '23:00');
  const L = infoLines({ hour: 21.25, phase: 'night', weather: 'clear', night: true, doing: 'Làm bánh '.repeat(20), music: 'Lofi' });
  assert.equal(L.time, '21:15'); assert.equal(L.phaseIcon, 'moon'); assert.equal(L.weatherIcon, 'star'); assert.ok(L.doing.length <= 48);
  assert.equal(infoLines({ phase: 'afternoon', weather: 'rain' }).weatherIcon, 'rain');
  // (owner 20/12) the English job line is never cut mid-word: it wraps (two lines), a very long one ends at a word
  const en = 'Tending the beds: weeding, picking off bugs by hand, watering the roots and tying up the long pumpkin vines';
  const d = infoLines({ doing: 'Chăm luống', doingEn: en }).doingEn;
  assert.ok(d.length <= 84 && d.endsWith('…') && en.startsWith(d.slice(0, -1)) && /[a-z]$/.test(d.slice(0, -1)) && en[d.length - 1] === ' ', d);
  assert.equal(infoLines({ doingEn: 'Tending the beds: weeding, picking off bugs' }).doingEn, 'Tending the beds: weeding, picking off bugs');
});

test('study: focus / break need a time, off needs nothing, junk refused', () => {
  const t = Date.now() + 1500000;
  assert.deepEqual(checkStudy({ phase: 'focus', endsAt: t, round: 2 }), { ok: true, phase: 'focus', endsAt: t, round: 2, rounds: 0 });
  assert.equal(checkStudy({ phase: 'break', endsAt: Math.floor(t / 1000) }).endsAt, Math.floor(t / 1000) * 1000); // seconds accepted
  assert.deepEqual(checkStudy({ phase: 'off' }), { ok: true, phase: 'off' });
  for (const bad of [null, {}, { phase: 'nap', endsAt: t }, { phase: 'focus' }, { phase: 'focus', endsAt: 'x' }]) assert.equal(checkStudy(bad).ok, false);
  assert.equal(mmss(61000), '01:01'); assert.equal(mmss(-5), '00:00'); assert.equal(toMs(0), null);
});

test('poll: 2-3 options, votes by option text, percentages, off', () => {
  const c = checkPoll({ question: 'Nana nấu gì?', options: ['Phở', 'Bún', 'Cơm', 'Xôi'], votes: { Phở: 3, Bún: 1, Cơm: 'x' } });
  assert.deepEqual(c.options.map((o) => [o.text, o.votes, o.pct]), [['Phở', 3, 75], ['Bún', 1, 25], ['Cơm', 0, 0]]); assert.equal(c.total, 4);
  assert.equal(checkPoll({ question: 'q', options: ['a', 'b'] }).total, 0);
  assert.deepEqual(checkPoll({ off: true }), { ok: true, off: true });
  for (const bad of [{ question: '', options: ['a', 'b'] }, { question: 'q', options: ['a'] }, null]) assert.equal(checkPoll(bad).ok, false);
});

test('names: ids checked, names clipped, the pairs inline or under names; animal ids', () => {
  assert.deepEqual(checkNames({ t: 'cmd', op: 'names', id: 5, cat: 'Mướp', dog: 'x'.repeat(40) }).names, { cat: 'Mướp', dog: 'x'.repeat(15) + '…' });
  assert.deepEqual(checkNames({ names: { hen1: 'Cục Tác', 'Bad Id': 'no', cow1: '' } }).names, { hen1: 'Cục Tác', cow1: '' });
  assert.equal(checkNames({ names: {} }).ok, false);
  const o = (n) => ({ object3d: { n } });
  const ids = animalIds({ stageAnimals: { cat: o('c'), dog: o('d'), hens: [o('h1'), o('h2')] }, yardList: [{ g: 1, type: 'cow' }, { g: 2, type: 'cow' }, { g: 3, type: 'sheep' }] }).map((a) => a.id);
  assert.deepEqual(ids, ['cat', 'dog', 'hen1', 'hen2', 'cow1', 'cow2', 'sheep1']);
});

test('holiday window: inclusive, wraps the new year, flag overrides', () => {
  const d = (m, day) => new Date(2026, m - 1, day);
  assert.ok(inWindow('12-20', '12-26', d(12, 20)) && inWindow('12-20', '12-26', d(12, 26)));
  assert.ok(!inWindow('12-20', '12-26', d(12, 19)) && !inWindow('12-20', '12-26', d(12, 27)));
  assert.ok(inWindow('12-28', '01-02', d(12, 31)) && inWindow('12-28', '01-02', d(1, 1)) && !inWindow('12-28', '01-02', d(6, 1)));
  assert.equal(activeHoliday(undefined, d(12, 24)).id, 'christmas');
  assert.equal(activeHoliday(undefined, d(7, 1)), null);
  assert.equal(activeHoliday(undefined, d(7, 1), 'christmas').id, 'christmas');
  assert.equal(activeHoliday(undefined, d(12, 24), '0'), null);
});

test('decor: built only in the window, a tree, lights and a wreath, glow follows the night', () => {
  const scene = new THREE.Scene();
  assert.equal(createHolidayDecor({ scene, date: new Date(2026, 6, 1) }), null); assert.equal(scene.children.length, 0);
  const decor = createHolidayDecor({ scene, date: new Date(2026, 11, 22) });
  assert.ok(decor && scene.children.includes(decor.group));
  const names = []; decor.group.traverse((o) => o.name && names.push(o.name));
  assert.ok(names.includes('xmasTree') && names.includes('wreath'));
  let sprites = 0; decor.group.traverse((o) => { if (o.isSprite) sprites++; });
  assert.ok(sprites > 40, `bulbs ${sprites}`);
  decor.tick(0.016, 1, 1); const lit = decor.group.children.find((o) => o.isPointLight).intensity; assert.ok(lit > 1);
  decor.tick(0.016, 2, 0); assert.equal(decor.group.children.find((o) => o.isPointLight).intensity, 0);
});

test('decor follows the date while the page runs: the tree and its obstacle go when the holiday is over', () => {
  const scene = new THREE.Scene(); let day = new Date(2026, 11, 24, 12);
  const calls = [];
  const ui = mountLiveUi({ root: null, scene, query: new URLSearchParams('info=0&study=0&poll=0&names=0'), date: () => day, onDecor: (on, solids) => calls.push([on, solids.map((s) => s.id)]), log: () => {} });
  assert.equal(ui.decor.id, 'christmas'); assert.ok(scene.children.includes(ui.decor.group));
  assert.deepEqual(calls, [[true, ['holiday:christmas:tree0']]]);
  ui.checkDecor(); assert.equal(calls.length, 1); // (the same day: nothing changes)
  day = new Date(2026, 11, 27, 9); ui.checkDecor();
  assert.equal(ui.decor, null); assert.equal(scene.children.length, 0, 'the tree is gone from the scene');
  assert.deepEqual(calls[1], [false, ['holiday:christmas:tree0']], 'the obstacle is switched off');
  day = new Date(2027, 11, 21, 9); ui.checkDecor(); assert.equal(ui.decor.id, 'christmas'); assert.equal(calls[2][0], true);
});

test('mount: the ops follow the flags; the study mood exists for the director', () => {
  assert.ok(SHOT_IDS.length && MOODS.study && MOODS.study.hold > 1);
  const ui = mountLiveUi({ root: null, query: new URLSearchParams(''), log: () => {} });
  assert.deepEqual([...ui.ops].sort(), ['names', 'poll', 'study']);
  const off = mountLiveUi({ root: null, query: new URLSearchParams('study=0&poll=0&names=0&info=0'), log: () => {} });
  assert.deepEqual(off.ops, []);
  assert.equal(flagOn(new URLSearchParams('info=0'), 'info'), false); assert.equal(flagOn(new URLSearchParams(''), 'info'), true);
});

test('i18n: the info strip and the poll carry the English lines; the fixed words are in ui-text.json', async () => {
  const L = infoLines({ phase: 'afternoon', weather: 'rain', doing: 'Chăm luống: nhổ cỏ, bắt sâu', doingEn: 'Tending the beds: weeding, picking off bugs' });
  assert.equal(L.phaseEn, 'Afternoon'); assert.equal(L.weatherEn, 'Rain'); assert.equal(L.doingEn, 'Tending the beds: weeding, picking off bugs');
  const c = checkPoll({ question: 'q', questionEn: 'Q', options: ['cá kho', 'trứng chiên'], optionsEn: ['braised fish', 'fried eggs'] });
  assert.equal(c.questionEn, 'Q'); assert.deepEqual(c.options.map((o) => o.en), ['braised fish', 'fried eggs']);
  const { pair, setLangMode, T } = await import('../src/ui-kit.js');
  setLangMode('both'); assert.deepEqual(pair('Chào', 'Hi').map((x) => x.text), ['Hi', 'Chào']); // (the big line is English, the small one the audience's language)
  assert.deepEqual(pair('Chào', '').map((x) => x.text), ['Chào']);
  assert.deepEqual(pair('', 'Hi').map((x) => x.text), ['Hi']);
  const { setSubLang, tx } = await import('../src/ui-kit.js');
  setSubLang('ja'); assert.equal(tx(T.cat).vi, 'ねこ'); setSubLang('xx-'); assert.equal(tx(T.cat).vi, 'Mèo');
  const c2 = checkPoll({ question: 'Nana pha trà gừng, trà hoa cúc hay trà đào?', questionEn: 'Which tea: trà gừng, trà hoa cúc or peach tea?', options: ['trà gừng', 'trà hoa cúc', 'trà đào'], optionsEn: ['ginger tea', 'chamomile tea', 'peach tea'] });
  assert.equal(c2.questionEn, 'Which tea: ginger tea, chamomile tea or peach tea?');
  setLangMode('en'); assert.deepEqual(pair('Chào', 'Hi').map((x) => x.text), ['Hi']);
  setLangMode('both');
  for (const k of ['phase', 'weather']) for (const v of Object.values(T[k])) assert.ok(v.vi && v.en);
});

// (owner live test 20/12: the brain restarted mid-poll; the panel stayed at 00:00 for ever)
function fakeDoc() {
  const mk = () => { const e = { style: { setProperty() {} }, children: [], textContent: '', className: '', append(...k) { this.children.push(...k); } }; e.ownerDocument = doc; return e; };
  const doc = { createElement: mk };
  return doc;
}
test('poll panel: hides itself after endsAt + grace when no end came; an "off" (brain hello) clears it at once', () => {
  let t = 1_797_000_000_000;
  const doc = fakeDoc(); const root = doc.createElement('div');
  const panel = createPollPanel({ root, now: () => t });
  const poll = { op: 'poll', question: 'Trà gừng hay trà hoa cúc?', options: ['trà gừng', 'trà hoa cúc'], endsAt: t + 90_000, votes: {} };
  assert.equal(panel.run(poll).ok, true); assert.equal(panel.el.style.opacity, '1');
  t += 90_000 + POLL_GRACE_MS - 1; panel.tick(); assert.equal(panel.el.style.opacity, '1', 'still inside the grace');
  t += 2; panel.tick(); assert.equal(panel.el.style.opacity, '0', 'dead panel gone');
  panel.run({ ...poll, endsAt: t + 60_000 }); assert.equal(panel.el.style.opacity, '1');
  panel.run({ op: 'poll', off: true }); assert.equal(panel.el.style.opacity, '0', 'the clear sent on (re)connect');
});

test('chat hint card: only commands that work per config, cycles slowly', () => {
  const off = hintLines({ visitors: false }).map((l) => l.en), on = hintLines({ visitors: true }).map((l) => l.en);
  assert.ok(off.length >= 3 && on.length <= 4 && off.length <= 4);
  assert.ok(!off.some((t) => /!hug|!dance|!holdhands/.test(t)), 'touch commands hidden when visitors are off');
  assert.ok(on.some((t) => /!hug/.test(t)) && off.some((t) => /!flag vn/.test(t)));
  assert.ok(hintLines().every((l) => l.en && l.vi));
  assert.equal(hintIndex(0, 4), 0); assert.equal(hintIndex(9000, 4), 1); assert.equal(hintIndex(36000, 4), 0);
});

test('English only by default (owner 22/12): no Vietnamese second line; ?ui=both brings the pairs back', async () => {
  const { pair, setLangMode, langMode, showSecond, T, tx, setSubLang } = await import('../src/ui-kit.js');
  const q = (o) => ({ get: (k) => (k in o ? o[k] : null) });
  assert.equal(langMode(q({})), 'en'); assert.equal(langMode(q({ ui: 'both' })), 'both'); assert.equal(langMode(q({ lang: 'both' })), 'both'); assert.equal(langMode(q({ lang: 'vi' })), 'vi');
  setLangMode(langMode(q({}))); setSubLang('vi');
  assert.equal(showSecond(), false);
  assert.deepEqual(pair('Chào', 'Hi').map((x) => x.text), ['Hi']);
  assert.deepEqual(pair('Chào', '').map((x) => x.text), ['Chào']); // her own Vietnamese words stay when there is no English
  assert.deepEqual(hintLines().map((l) => l.en).every(Boolean), true);
  const doc = fakeDoc(); const root = doc.createElement('div');
  const { createInfoStrip } = await import('../src/ui-info.js');
  const strip = createInfoStrip({ root, icon: () => null });
  strip.update({ hour: 15, phase: 'afternoon', weather: 'rain', doing: 'Chăm luống', doingEn: 'Tending the beds', music: '' });
  const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
  const all = (e) => [e._t || e.textContent || '', ...(e.children || []).map(all)].join(' ');
  assert.ok(!VI.test(all(root)), 'no Vietnamese in the strip and the hint card: ' + all(root));
  setLangMode('both'); assert.equal(showSecond(), true); assert.equal(tx(T.hint).en.length > 0, true);
  setLangMode('en');
});
