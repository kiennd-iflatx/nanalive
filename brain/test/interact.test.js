// interact (docs/INTERACT-DEV.md, docs/INTERACT-NOP.md): the owner's interaction list. A quiet chat gets every line
// answered quickly (a face ≤ 2 s, words ≤ 5 s, nothing dropped); a crowded one keeps ≤ 3 lines a minute, everyone
// gets a reaction and the light lines one line with the names; "ghi công thức đi" while cooking canh bí: words ≤ 5 s
// and the recipe on the board (knowledge/recipes/canh-bi.json), the lit step following the job; a dish she does not
// know: a promise at once, one lookup when she is idle (a test mind), kept in knowledge/, the asker told by name,
// and the next time no model at all. Offline: mock / test mind, virtual clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { knowAsk, splitQty, Talk } from '../src/bt/talk.js';
import { makeCmd, CMD_OPS, OPTIONAL_OPS } from '../src/protocol.js';

const MORNING = new Date(2026, 11, 19, 10, 0, 0).getTime();
const AFTERNOON = new Date(2026, 11, 19, 14, 0, 0).getTime();

async function onJob(id, { start = /^read/.test(id) ? AFTERNOON : MORNING, after = 20_000, topic = null, ...over } = {}) {
  const sim = makeSim({ layer: 'bt', start, ...over });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id, score: 1 }], null);
  if (topic) { L.decision.ready.topic = topic; L.decision.ready.title = null; }
  await sim.advance(90_000, () => L.job?.id === id && sim.now() - L.job.startedAt > after);
  assert.equal(L.job?.id, id, `on ${id}`);
  return sim;
}
const says = (sim, from, to = Infinity) => sim.cmds(from).filter((c) => c.op === 'say' && c.at < to);
const faceNear = (sim, t) => sim.cmds(t - 1500).some((c) => (c.op === 'face' || (c.op === 'act' && c.name === 'home_nod')) && c.at <= t + 2000);

// a test mind: answers like the mock, looks things up from a fixed page (counts every call)
class LearnMind extends CostedMind {
  constructor(cfg) { super(cfg); this.calls = { think: 0, research: 0 }; this.asked = []; }
  async think(input) { this.calls.think += 1; return super.think(input); }
  async research(q) {
    this.calls.research += 1; this.asked.push(q);
    return { data: { fit: true, title: 'Bánh chuối nướng', summary: 'Nghiền chuối chín với trứng, sữa, bột rồi nướng cho vàng.', ingredients: ['4 quả chuối chín', '2 quả trứng', '200g bột mì', 'chút đường'], steps: [{ text: 'Nghiền chuối chín cho nhuyễn' }, { text: 'Đánh trứng với đường, trộn chuối' }, { text: 'Rây bột vào, trộn đều' }, { text: 'Đổ khuôn, nướng 40 phút', wait: true, min: 40 }, { text: 'Để nguội, cắt miếng' }], sources: ['https://example.org/banh-chuoi'] }, usage: { input_tokens: 4000, output_tokens: 600 }, model: 'claude-haiku-5-5', ms: 1 };
  }
}

test('what a line asks to know: recipe / garden / craft / a short fact; the dish from the words; never looked up: health, money, politics…', () => {
  const k = (t) => { const a = knowAsk(t); return a ? `${a.kind}:${a.topic ?? '-'}${a.blocked ? ':no' : ''}` : null; };
  assert.equal(k('Ghi công thức cho mình đi'), 'recipes:-');
  assert.equal(k('Ghi công thức đi'), 'recipes:-');
  assert.equal(k('cho mình xin công thức bánh flan với'), 'recipes:bánh flan');
  assert.equal(k('Nana ơi cách làm bánh chuối'), 'recipes:bánh chuối');
  assert.equal(k('canh bí nấu thế nào vậy'), 'recipes:canh bí');
  assert.equal(k('cach nau che dau xanh'), 'recipes:che dau xanh');
  assert.equal(k('cách nấu canh cua'), 'recipes:canh cua');
  assert.equal(k('cách trồng cà chua'), 'garden:cà chua');
  assert.equal(k('cách đan khăn len'), 'crafts:khăn len');
  assert.equal(k('vì sao gà gáy buổi sáng?'), 'facts:vì sao gà gáy buổi sáng');
  assert.equal(k('công thức pha rượu'), 'recipes:pha rượu:no');
  assert.equal(k('vì sao Nana buồn'), null);
  assert.equal(k('tại sao bạn không trả lời'), null);
  assert.equal(k('nana đang làm gì'), null);
  assert.equal(k('hôm nay trời đẹp ghê'), null);
  assert.deepEqual(splitQty('nửa quả bí đỏ'), { qty: 'nửa quả', name: 'bí đỏ' });
  assert.deepEqual(splitQty('rau mùi'), { name: 'rau mùi' });
});

test('board: a command the body may not know (optional op); fields clipped; show:false hides', () => {
  assert.ok(CMD_OPS.includes('board') && OPTIONAL_OPS.includes('board'));
  const c = makeCmd('board', { show: true, genre: 'weird', title: 'x'.repeat(80), forName: 'Bin', materials: [{ name: 'bí', qty: 'nửa quả' }, { name: '' }], steps: [{ text: 'a' }, { text: 'b' }], current: 9, done: false });
  assert.equal(c.genre, 'recipe'); assert.equal(c.title.length, 40); assert.equal(c.materials.length, 1); assert.equal(c.current, 2);
  assert.deepEqual(Object.keys(makeCmd('board', { show: false, title: 'x' })).sort(), ['id', 'op', 'show', 't']);
  const b = Talk.boardOf({ title: 'Canh bí đỏ', ingredients: ['nửa quả bí đỏ', 'rau mùi'], steps: [{ text: 'Gọt bí' }, { text: 'Nấu' }] }, { forName: 'Bin', current: 1 });
  assert.deepEqual(b.materials.map(({ qty, name }) => (qty ? { qty, name } : { name })), [{ qty: 'nửa quả', name: 'bí đỏ' }, { name: 'rau mùi' }]);
  assert.equal(b.forName, 'Bin'); assert.equal(b.current, 1);
});

test('board: the English lines go with it (titleEn, forNameEn, materials nameEn, steps en) and through the protocol', () => {
  const k = JSON.parse(fs.readFileSync(new URL('../knowledge/recipes/canh-bi.json', import.meta.url), 'utf8'));
  const b = Talk.boardOf(k, { forName: 'Bin với Lan', current: 1 });
  assert.equal(b.titleEn, 'Pumpkin soup'); assert.equal(b.forNameEn, 'Bin and Lan');
  assert.ok(b.materials.every((m) => m.nameEn), JSON.stringify(b.materials)); assert.equal(b.materials[1].nameEn, '1 shallot');
  assert.ok(b.steps.every((s) => s.en)); assert.match(b.steps[0].en, /Peel the pumpkin/);
  const c = makeCmd('board', b);
  assert.equal(c.titleEn, 'Pumpkin soup'); assert.equal(c.forNameEn, 'Bin and Lan'); assert.equal(c.materials[1].nameEn, '1 shallot'); assert.match(c.steps[0].en, /Peel/);
  // a project's board (owner 20/12: "LUỐNG HOA" all Vietnamese): every project carries its English in bt-projects.json, as jobBoard sends it
  const defs = JSON.parse(fs.readFileSync(new URL('../bt-projects.json', import.meta.url), 'utf8')).projects;
  for (const def of defs) {
    assert.ok(def.titleEn && def.days.every((d) => d.en), `${def.id}: titleEn + days[].en`);
    const pb = makeCmd('board', Talk.boardOf({ title: def.title, titleEn: def.titleEn, ingredients: [], steps: def.days.map((d) => ({ text: d.text, en: d.en })) }, { genre: def.board || 'garden', current: 1 }));
    assert.equal(pb.titleEn, def.titleEn); assert.deepEqual(pb.steps.map((x) => x.en), def.days.map((d) => d.en));
  }
});

test('a quiet chat: one viewer, 10 lines 6-10 s apart: each gets a face ≤ 2 s and words ≤ 5 s, none dropped', async (t) => {
  const texts = ['Nana đang nấu gì vậy?', 'hôm nay trời đẹp ghê', 'Nana thích con gì nhất?', 'nhà Nana xinh ghê á', 'mình mới đi học về nè', 'cảm ơn Nana nha', 'Nana có nuôi mèo không?', 'hôm nay mình ăn phở', 'Nana dễ thương quá', 'mai mình thi toán rồi'];
  for (const state of ['read', 'cook-lunch']) {
    const sim = await onJob(state, { after: 0 });
    let rnd = 7; const gap = () => { rnd = (rnd * 9301 + 49297) % 233280; return 6000 + Math.round((rnd / 233280) * 4000); };
    await sim.advance(12_000);
    const at = []; const bad = []; const t0 = sim.now();
    for (const x of texts) { at.push(sim.now()); sim.chat('Bin', x); await sim.advance(gap()); }
    await sim.advance(10_000);
    const lines = says(sim, t0);
    const words = [];
    for (const [i, a] of at.entries()) {
      const w = lines.find((l) => l.at >= a && l.at <= a + 5000);
      words.push(w ? (w.at - a) / 1000 : null);
      if (!faceNear(sim, a)) bad.push(`"${texts[i]}": no face ≤ 2 s`);
      if (!w) bad.push(`"${texts[i]}": no words ≤ 5 s`);
    }
    t.diagnostic(`${state}: words after ${words.map((w) => (w == null ? '-' : w.toFixed(1))).join(' ')} s; ${lines.length} lines for ${texts.length}`);
    assert.deepEqual(bad, []);
  }
});

test('a crowded chat: 12 people at once: ≤ 3 lines a minute, everyone a reaction, the light lines in one line with the names', async (t) => {
  const sim = await onJob('read', { after: 0 });
  await sim.advance(12_000);
  const L = sim.brain.bt;
  const people = ['Mây', 'Bin', 'Lan', 'Tú', 'Kha', 'Mia', 'Su', 'Ngân', 'Bơ', 'Gấu', 'Mít', 'Cam'];
  const texts = ['cảm ơn Nana nha', 'Nana dễ thương quá', 'hôm nay trời đẹp ghê', 'Nana khỏe không', 'cảm ơn nha', 'Nana xinh ghê', 'mình mới đi làm về', 'Nana thích con gì nhất?', 'thanks Nana', 'Nana đáng yêu quá', 'nhà Nana đẹp ghê', 'Nana ơi'];
  const t0 = sim.now(); const at = [];
  for (const [i, p] of people.entries()) { at.push(sim.now()); sim.chat(p, texts[i]); await sim.advance(500); }
  await sim.advance(150_000);
  const lines = says(sim, t0);
  let perMin = 0; for (const l of lines) perMin = Math.max(perMin, lines.filter((x) => x.at >= l.at && x.at < l.at + 60e3).length);
  const reacted = at.filter((a) => faceNear(sim, a)).length;
  const named = new Set(people.filter((p) => lines.some((l) => l.text.includes(p))));
  const groups = lines.filter((l) => people.filter((p) => l.text.includes(p)).length >= 2);
  t.diagnostic(`${lines.length} lines in 2.6 min, at most ${perMin} a minute; ${reacted}/12 a reaction; ${named.size}/12 named; group lines: ${groups.map((g) => g.text).join(' | ')}`);
  assert.ok(L.talk.crowded(t0 + 6000), 'a crowd');
  assert.ok(perMin <= 3, `${perMin} lines in a minute`);
  assert.equal(reacted, 12, 'everyone a reaction');
  assert.ok(groups.length >= 1, 'a line with several names');
  assert.ok(named.size >= 8, `names in the lines: ${[...named]}`);
});

test('"Ghi công thức đi" while cooking canh bí: words ≤ 5 s, the recipe on the board (canh-bi.json) for the asker, the lit step moves with the job, all ticked at the end, then hidden', async (t) => {
  const sim = await onJob('cook-lunch', { topic: 'canh bí', after: 0 });
  const L = sim.brain.bt;
  const jobStart = sim.cmds(0).filter((c) => c.op === 'board' && c.show).at(-1);
  assert.ok(jobStart && jobStart.title === 'Canh bí đỏ', `the dish on the board when the job starts (${jobStart?.title})`);
  await sim.advance(15_000);
  const t0 = sim.now();
  sim.chat('Bin', 'Ghi công thức đi');
  await sim.advance(6000);
  const w = says(sim, t0)[0];
  assert.ok(w && w.at - t0 <= 5000, `words ≤ 5 s (${w ? (w.at - t0) / 1000 : '-'} s)`);
  assert.ok(/Bin/.test(w.text) && /bảng|canh bí|bí đỏ/i.test(w.text), `about the recipe: "${w.text}"`);
  assert.ok(!/cảm tính/.test(w.text));
  t.diagnostic(`"Ghi công thức đi" -> ${((w.at - t0) / 1000).toFixed(1)} s: "${w.text}"`);
  const b = sim.cmds(t0).filter((c) => c.op === 'board' && c.show)[0];
  assert.ok(b, 'the board');
  assert.equal(b.forName, 'Bin');
  assert.deepEqual(b.materials.map((m) => m.name), ['bí đỏ', 'hành tím', 'rau mùi', 'muối']);
  assert.equal(b.steps.length, 5);
  const job = L.job;
  await sim.advance(20 * 60e3, () => L.job !== job);
  const boards = sim.cmds(jobStart.at).filter((c) => c.op === 'board');
  const lit = boards.filter((c) => c.show).map((c) => c.current);
  t.diagnostic(`lit steps over the job: ${lit.join(' → ')}; then ${boards.filter((c) => c.show && c.done).length ? 'all ticked' : '?'}`);
  for (let i = 1; i < lit.length; i += 1) assert.ok(lit[i] >= lit[i - 1], `never back: ${lit}`);
  assert.ok(new Set(lit.filter((x) => x < 5)).size >= 4, `the lit step moves through the steps (${lit})`);
  const end = boards.find((c) => c.show && c.done);
  assert.ok(end && end.current === 5, 'every step ticked at the end');
  await sim.advance(40_000);
  const after = sim.cmds(end.at + 1).filter((c) => c.op === 'board');
  // (then hidden, or the next job's own board in its place: a project's day)
  assert.ok(after.some((c) => c.show === false || c.title !== end.title), `then hidden (${after.map((c) => JSON.stringify(c).slice(0, 80))})`);
});

test('a dish she does not know ("bánh chuối"): a promise at once; idle, one lookup; kept in knowledge/; the asker told by name; next time no model', async (t) => {
  let mind = null;
  const sim = await onJob('read', { after: 0, mind: (cfg) => (mind = new LearnMind(cfg)) });
  const L = sim.brain.bt;
  await sim.advance(12_000);
  const t0 = sim.now();
  sim.chat('Bin', 'Nana ơi cách làm bánh chuối');
  await sim.advance(6000);
  const promise = says(sim, t0)[0];
  assert.ok(promise && promise.at - t0 <= 5000 && /bánh chuối/.test(promise.text) && /Bin/.test(promise.text), `a promise ≤ 5 s: "${promise?.text}"`);
  assert.equal(mind.calls.research, 0, 'no lookup while the chat is on');
  sim.chat('Mây', 'Nana ơi cách làm bánh chuối với');
  await sim.advance(10 * 60e3, () => mind.calls.research > 0 && !L.talk.learning);
  assert.equal(mind.calls.research, 1, 'one lookup');
  assert.ok(sim.now() - t0 >= 90e3, `only when idle (${((sim.now() - t0) / 1000).toFixed(0)} s)`);
  const file = path.join(sim.cfg.paths.knowledge, 'recipes', 'banh-chuoi.json');
  assert.ok(fs.existsSync(file), 'kept: knowledge/recipes/banh-chuoi.json');
  const kept = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(kept.steps.length, 5);
  await sim.advance(30_000);
  const told = says(sim, t0).find((l) => /Bin/.test(l.text) && /Mây/.test(l.text) && /chuối/.test(l.text));
  assert.ok(told, `the askers told by name: ${says(sim, t0).map((l) => l.text).join(' | ')}`);
  assert.ok(sim.cmds(t0).some((c) => c.op === 'board' && c.show && /chuối/i.test(c.title)), 'and the board');
  // next time: what she knows, no model at all
  const calls = { ...mind.calls };
  const usd = L.stats.usd;
  await sim.advance(70_000);
  const t1 = sim.now();
  sim.chat('Lan', 'công thức bánh chuối là gì vậy');
  await sim.advance(6000);
  const again = says(sim, t1)[0];
  t.diagnostic(`promise "${promise.text}" · told "${told.text}" · again "${again?.text}"`);
  assert.ok(again && again.at - t1 <= 5000 && /Lan/.test(again.text), `answered from knowledge ≤ 5 s: "${again?.text}"`);
  assert.deepEqual(mind.calls, calls, '0 model calls the second time');
  assert.equal(L.stats.usd, usd);
  assert.ok(sim.cmds(t1).some((c) => c.op === 'board' && c.show && c.forName === 'Lan'), 'the board for Lan');
});

test('learning: never a lookup on health / money / politics (a fixed line); at most learnPerDay lookups a day (the rest waits)', async () => {
  let mind = null;
  const sim = await onJob('read', { after: 0, mind: (cfg) => (mind = new LearnMind(cfg)) });
  const L = sim.brain.bt;
  L.talk.S.learnPerDay = 1; L.talk.S.learnGapMin = 0;
  await sim.advance(12_000);
  const t0 = sim.now();
  sim.chat('Bin', 'công thức pha rượu');
  await sim.advance(6000);
  assert.ok(says(sim, t0).some((l) => /Bin/.test(l.text)), 'a fixed line');
  assert.equal(L.talk.learnList().length, 0, 'not on the list');
  sim.chat('Mây', 'cách làm bánh chuối');
  await sim.advance(8000);
  sim.chat('Lan', 'cách trồng cà chua');
  await sim.advance(15 * 60e3);
  assert.equal(mind.calls.research, 1, `one lookup a day (${mind.calls.research})`);
  assert.equal(L.talk.learnList().length, 1, 'the other waits for tomorrow');
});

test('what she knows goes into the model\'s answer (<knowledge> in the prompt): the dish on the stove', async () => {
  const sim = await onJob('cook-lunch', { topic: 'canh bí', after: 0 });
  const L = sim.brain.bt;
  const k = L.talk.relevant('bí đỏ nấu lâu không Nana', L.job);
  assert.equal(k[0]?.title, 'Canh bí đỏ');
  const { turnMessage } = await import('../src/mind/prompt.js');
  const msg = turnMessage({ reasons: ['chat'], state: {}, chat: [{ from: 'Bin', text: 'nấu lâu không' }], knowledge: k });
  assert.ok(/<knowledge[^>]*>.*Canh bí đỏ.*Gọt vỏ bí đỏ/.test(msg) && /Never say she cooks by feel/.test(msg));
});
