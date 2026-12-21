// (owner 21/12) The page side of "English is the main, big line": no panel puts the Vietnamese text in its big slot when the English
// is missing (the panel's own English words stand in, or the text is only the small line); and nothing of the brain before stays
// on the screen after a (re)connect: the real brain (fast-forward sim) drives the real panels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pair, setLangMode, setSubLang, setPair, T } from '../src/ui-kit.js';
import { infoLines, createInfoStrip } from '../src/ui-info.js';
import { createPollPanel } from '../src/ui-poll.js';
import { createStudyPanel } from '../src/ui-study.js';
import { createBoardV2, checkBoard, boardHtml, GENRES } from '../src/board-v2.js';
import { createWorldV2 } from '../src/world-v2.js';
import { subtitleLines } from '../src/subtitle.js';
import { createStaleSweep } from '../src/stale-sweep.js';

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
// a small DOM: elements with a style, text and children (enough for the panels)
function dom() {
  const doc = {};
  const mk = () => {
    const e = { style: { setProperty() {} }, className: '', children: [], _t: '', innerHTML: '', offsetHeight: 0, ownerDocument: doc, append(...k) { this.children.push(...k.filter(Boolean)); }, remove() {} };
    Object.defineProperty(e, 'textContent', { get() { return this._t + this.children.map((c) => c.textContent).join(' '); }, set(v) { this._t = String(v); this.children = []; } });
    return e;
  };
  doc.createElement = mk; return mk();
}
/** every text of the tree that is NOT in a small line (fontSize < 100 % of its parent = the second line) */
const small = (e) => /^\d+%$/.test(e.style.fontSize || '') && parseFloat(e.style.fontSize) < 100;
function big(e, out = []) { if (small(e)) return out; if (e._t) out.push(e._t); for (const c of e.children) big(c, out); return out; }
const allText = (e) => e.textContent;
const noViBig = (list, what) => assert.deepEqual(list.filter((t) => VI.test(t)), [], what);

test('no English: the Vietnamese is never the big line (pair, subtitle, strip, poll, board, diary page)', () => {
  setLangMode('both'); setSubLang('vi');
  assert.deepEqual(pair('Pha trà', ''), [{ text: 'Pha trà', en: true }], 'the small line only');
  assert.deepEqual(pair('Pha trà', '', 'At home'), [{ text: 'At home', en: false }, { text: 'Pha trà', en: true }]);
  assert.deepEqual(pair('Pha trà', 'Making tea').map((l) => [l.text, l.en]), [['Making tea', false], ['Pha trà', true]]);
  // the subtitle: her own line without English = small only; a reply = the viewer's language, big
  const draw = (raw) => { const el = dom(); const l = subtitleLines(raw); if (l.plain) return { plain: l.text }; setPair(el, l.text, l.en); return { el }; };
  noViBig(big(draw({ op: 'say', text: 'Trời mưa rồi nè' }).el), 'subtitle');
  assert.deepEqual(big(draw({ op: 'say', text: 'Trời mưa rồi nè', en: 'It is raining' }).el), ['It is raining']);
  assert.equal(draw({ op: 'say', text: 'Ừa Bin nha', reply: true, lang: 'vi' }).plain, 'Ừa Bin nha');
  noViBig(big(draw({ op: 'pet_say', text: 'Meo, trời mưa' }).el), 'the cat');
  assert.deepEqual(big(draw({ op: 'pet_say', text: 'Meo, trời mưa', en: 'Meow, rain' }).el), ['🐱 Cat: Meow, rain']);
  assert.equal(draw({ op: 'pet_say', text: 'Meow Tom', lang: 'en' }).plain, '🐱 Cat: Meow Tom');
  // the info strip
  assert.equal(infoLines({ doing: 'Nana đang hái rau trong vườn' }).doingEn, T.home.en);
  const root = dom(); const info = createInfoStrip({ root });
  info.update({ hour: 9, phase: 'morning', weather: 'rain', doing: 'Nana đang hái rau trong vườn' });
  noViBig(big(info.el), 'strip'); noViBig(big(info.hint), 'hint');
  assert.ok(allText(info.el).includes('Nana đang hái rau trong vườn'), 'the Vietnamese small under it');
  // poll
  const pRoot = dom(); const poll = createPollPanel({ root: pRoot });
  poll.run({ op: 'poll', question: 'Hôm nay ăn gì đây?', options: ['phở bò', 'bún chả'], endsAt: Date.now() + 60e3 });
  noViBig(big(poll.el), 'poll'); assert.ok(allText(poll.el).includes('Option A') && allText(poll.el).includes('phở bò'));
  // study: its fixed words
  const study = createStudyPanel({ root: dom() }); study.run({ op: 'study', phase: 'focus', endsAt: Date.now() + 60e3, round: 1 }); noViBig(big(study.el), 'study');
  // the board: every genre, nothing in English
  for (const genre of GENRES) {
    const html = boardHtml(checkBoard({ show: true, genre, title: 'Canh bí đỏ', forName: 'Bin', materials: [{ name: 'bí đỏ', qty: '1 quả' }], steps: [{ text: 'Gọt bí' }, { text: 'Nấu nước sôi' }], current: 0 }));
    const bigHtml = html.replace(/<span style="display:block;[^>]*>[^<]*<\/span>/g, '').replace(/<[^>]+>/g, ' ');
    noViBig([bigHtml], `board ${genre}`); assert.ok(/Step 1/.test(bigHtml), bigHtml);
  }
  // the diary page
  const wRoot = dom(); const world = createWorldV2({ stage: { setSeason() {}, setState() {} }, root: wRoot, log: () => {} });
  world.run({ op: 'diary', text: 'Hôm nay vui ghê' }, () => {}); noViBig(big(world.page.el), 'diary');
  world.run({ op: 'diary', text: 'Hôm nay vui ghê', en: 'Such a nice day' }, () => {});
  assert.deepEqual(big(world.page.el), ['Such a nice day']); assert.ok(allText(world.page.el).includes("Nana's diary"));
  world.page.hide();
});

test('ui-text.json: every fixed word has English and Vietnamese; the squabble\'s pop words are English', () => {
  const src = readFileSync(new URL('../src/pet-show.js', import.meta.url), 'utf8'); noViBig([/POP_WORDS = (\[.*?\])/.exec(src)[1]], 'pop words'); // (the file itself needs a GPU page)
  const walk = (o, at) => { if (o && typeof o === 'object') { if ('vi' in o || 'en' in o) { assert.ok(o.vi && o.en && !VI.test(o.en), at); return; } for (const [k, v] of Object.entries(o)) if (!k.startsWith('_')) walk(v, `${at}.${k}`); } };
  walk(T, 'ui-text');
});

/** the page's screen as main-v2.js wires it (the panels and the sweep), with a clock of the test */
function screen(now) {
  const seen = { job: '', jobEn: '' }; const gone = []; const visitors = new Map();
  const board = createBoardV2({ root: dom(), frame: () => 1920, log: () => {} });
  const study = createStudyPanel({ root: dom(), now }); const poll = createPollPanel({ root: dom(), now });
  const sweep = createStaleSweep({ now, items: [
    { name: 'strip', is: (c) => c.op === 'activity', shown: () => !!seen.job, clear: () => { seen.job = ''; seen.jobEn = ''; } },
    { name: 'board', is: (c) => c.op === 'board', shown: () => !!board.seen.board, clear: () => board.run({ op: 'board', show: false }) },
    { name: 'study', is: (c) => c.op === 'study', shown: () => !!study.active, clear: () => study.run({ op: 'study', phase: 'off' }) },
    { name: 'poll', is: (c) => c.op === 'poll', shown: () => poll.active, clear: () => poll.run({ op: 'poll', off: true }) },
    { name: 'visitors', is: (c) => c.op === 'visitor' && String(c.vid), shown: () => visitors.size > 0, clear: (keep) => { for (const id of [...visitors.keys()]) if (!keep.has(id)) { visitors.delete(id); gone.push(id); } } },
  ] });
  const run = (c) => {
    sweep.note(c);
    if (c.op === 'activity') { seen.job = c.job || c.text; seen.jobEn = c.jobEn || c.en; } else if (c.op === 'board') board.run(c); else if (c.op === 'study') study.run(c); else if (c.op === 'poll') poll.run(c);
    else if (c.op === 'visitor' && c.action === 'enter') visitors.set(c.vid, c.name); else if (c.op === 'visitor' && c.action === 'leave') visitors.delete(c.vid);
  };
  const tick = () => { sweep.tick(); poll.tick(); study.tick(); };
  return { seen, board, study, poll, visitors, sweep, run, tick, state: () => ({ job: seen.jobEn, board: board.seen.board && board.seen.board.titleEn, boardShown: board.el ? board.el.style.opacity : '0', study: study.active, poll: poll.active, visitors: [...visitors.values()] }) };
}

test('a fresh brain after a restart: the old board, study, poll, strip and visitors are gone within 5 s, and what really runs is shown again', async () => {
  const { makeSim } = await import('../../brain/src/scene/sim.js');
  const mk = (start) => makeSim({ layer: 'bt', start, cfgOverrides: { live: { enabled: true }, visitors: { enabled: true } } });
  const T0 = Date.UTC(2026, 11, 21, 3, 0); // 10:00 in Vietnam
  let sim = mk(T0); const now = () => sim.now();
  const page = screen(now);
  let from = 0;
  const flow = async (ms) => { for (let t = 0; t < ms; t += 250) { await sim.advance(250); for (; from < sim.out.length; from += 1) page.run(sim.out[from].cmd); page.tick(); } };
  // the brain before: a recipe on the board, a study session, a poll, a visitor
  page.sweep.hello(); await sim.start(); await flow(30e3);
  let L = sim.brain.bt;
  sim.chat('Bin', 'ghi công thức canh bí đi'); await flow(8e3);
  L.live.study.step = () => {}; // (a session on, whatever her job in this short sim)
  L.live.study.st = { phase: 'focus', round: 1, endsAt: now() + 20 * 60e3, startedAt: now() }; L.live.study.send(now());
  L.live.polls.start({ question: 'Trà hay sữa?', questionEn: 'Tea or milk?', options: [{ label: 'trà' }, { label: 'sữa' }], onWin: () => true }, now());
  await flow(1500);
  const before = page.state();
  assert.deepEqual([before.board, before.study, before.poll, before.visitors], ['Pumpkin soup', 'focus', true, ['Bin']], JSON.stringify(before));
  assert.ok(before.job, 'the strip');
  // the same brain, the page (or the line) comes back: everything that runs is shown again
  page.sweep.hello(); sim.send({ t: 'hello', who: 'nana' }); await flow(5000);
  const again = page.state();
  assert.deepEqual([again.board, again.study, again.poll, again.visitors], ['Pumpkin soup', 'focus', true, ['Bin']], `still running: ${JSON.stringify(again)}`);
  assert.ok(again.job);
  // the brain restarts: a new one with nothing running
  sim = mk(now() + 3000); from = 0; L = sim.brain.bt;
  page.sweep.hello(); await sim.start(); await flow(5000);
  const after = page.state();
  assert.equal(after.board, null, `the old recipe: ${JSON.stringify(after)}`); assert.equal(after.boardShown, '0');
  assert.equal(after.study, null); assert.equal(after.poll, false); assert.deepEqual(after.visitors, []);
  assert.equal(after.job, L.job ? sim.cmds().filter((c) => c.op === 'activity').at(-1)?.jobEn : '', 'the strip tells the new brain\'s job, or nothing');
});

test('the sweep alone: an old brain that says nothing is swept by the page; a brain away for 30 s: everything goes', () => {
  let t = 0; const S = screen(() => t);
  S.run({ op: 'board', show: true, title: 'Canh bí', titleEn: 'Pumpkin soup', steps: [{ text: 'a', en: 'a' }] });
  S.run({ op: 'visitor', action: 'enter', vid: 'a', name: 'Bin' }); S.run({ op: 'visitor', action: 'enter', vid: 'b', name: 'Tom' }); S.run({ op: 'activity', job: 'Nấu', jobEn: 'Cooking' });
  S.sweep.hello(); t = 1000; S.run({ op: 'visitor', action: 'enter', vid: 'b', name: 'Tom' }); S.tick();
  assert.equal(S.state().board, 'Pumpkin soup', 'the new brain gets its 4 s');
  t = 4000; S.tick();
  assert.deepEqual(S.state(), { job: '', board: null, boardShown: '0', study: null, poll: false, visitors: ['Tom'] });
  S.sweep.gone(); t = 20000; S.tick(); assert.equal(S.visitors.size, 1); t = 34001; S.tick(); assert.equal(S.visitors.size, 0);
});
