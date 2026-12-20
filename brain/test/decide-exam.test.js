// brain-decide (docs/BRAIN-DECIDE-DEV.md, docs/BRAIN-DECIDE-NOP.md): the "exam" — 34 situations with a scripted mock AI
// (the director's script of src/mind/mock.js, with a real call's cost; some situations give it a bad, a late or a
// broken plan). Each: a reflex ≤ 2 s (a face, a nod to the camera or a sticker), a plan that passed the code's check
// (or the old way when it must), never still > 15 s awake. Offline, virtual clock. The 5 situations for the real AI:
// scripts/decide-exam-live.mjs (needs the key: the main session runs it).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { GAME6 } from './requests-table.js';
import { checkPlan, planTree, skillList } from '../src/bt/skills.js';
import { oddAsk } from '../src/bt/director.js';
import { momentOf } from '../src/bt/moments.js';
import { parseRequest } from '../src/scene/attention.js';

const MORNING = new Date(2026, 11, 19, 10, 0, 0).getTime();
const AFTERNOON = new Date(2026, 11, 19, 14, 0, 0).getTime();

class ExamMind extends CostedMind {
  constructor(cfg) { super(cfg); this.calls = []; this.override = null; }
  async direct(input) {
    this.calls.push({ trigger: input.trigger, model: input.model, input });
    if (this.override) return this.override(input, (x) => super.direct(x));
    return super.direct(input);
  }
}

async function setup(id = 'read', { start = /^read/.test(id) ? AFTERNOON : MORNING, mind = 'exam', after = 0, ...over } = {}) {
  let m = null;
  const sim = makeSim({ layer: 'bt', start, mind: mind === 'exam' ? (cfg) => (m = new ExamMind(cfg)) : mind, ...over });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id, score: 1 }], null);
  await sim.advance(90_000, () => L.job?.id === id && sim.now() - L.job.startedAt > after);
  await sim.advance(12_000);
  if (m) m.calls.length = 0;
  return { sim, L, mind: m, D: L.director };
}

const REFLEX = (c) => c.op === 'face' || c.op === 'sticker' || (c.op === 'act' && (c.name === 'home_nod' || /^sticker_/.test(c.name)));
/** what a situation did: the reflex time, the lines, the acts, the longest still gap (s) */
function look(sim, t0, t1 = sim.now()) {
  // (a sticker op is listed among the acts as sticker_<kind>, so the checks read the same)
  const c = sim.cmds(t0).filter((x) => x.at <= t1).map((x) => (x.op === 'sticker' ? { ...x, sticker: true, name: `sticker_${x.kind}` } : x));
  const r = c.find(REFLEX);
  const body = c.filter((x) => (x.op === 'act' && !/^sticker_/.test(x.name)) || x.op === 'goto'); // (a sticker is no motion)
  let still = 0; let last = t0;
  for (const x of body) { still = Math.max(still, x.at - last); last = x.at; }
  still = Math.max(still, t1 - last > 16e3 && !body.length ? t1 - t0 : 0);
  return { reflex: r ? (r.at - t0) / 1000 : null, says: c.filter((x) => x.op === 'say').map((x) => x.text), acts: c.filter((x) => x.op === 'act' || x.op === 'sticker').map((x) => x.name), gotos: c.filter((x) => x.op === 'goto').map((x) => x.spot), still: still / 1000, cmds: c };
}
const ok = (t, name, r, { reflex = true, still = true } = {}) => {
  t.diagnostic(`${name}: phản xạ ${r.reflex ?? '-'} s · im lâu nhất ${r.still.toFixed(1)} s · lời: ${r.says.slice(0, 2).join(' | ') || '-'}`);
  if (reflex) assert.ok(r.reflex != null && r.reflex <= 2, `${name}: reflex ≤ 2 s (${r.reflex})`);
  if (still) assert.ok(r.still <= 15.5, `${name}: still ${r.still} s`);
};
async function line(sim, who, text, secs = 40) { const t0 = sim.now(); const spot0 = sim.spot; sim.chat(who, text); await sim.advance(secs * 1000); return { t0, r: { ...look(sim, t0), spot0 } }; } // (spot0: where she stood when the line came: a step to a place she is already at sends no goto)

// ---------------------------------------------------------------------------------------------------------------
test('1-7 odd asks the code had no skill for: can -> done with real skills; cannot -> said in her role and something close instead', async (t) => {
  const cases = [
    ['ôm gà đi', (r, D) => D.last?.plan.can && r.gotos.includes('coop') && r.acts.includes('life_hug_pet'), 'ra chuồng ôm gà'],
    ['đi bơi đi', (r, D) => D.last?.plan.can === false && r.says.some((x) => /bơi|ao/.test(x)) && (r.gotos.includes('pond') || r.spot0 === 'pond'), 'không bơi, ra bờ ao'],
    ['leo cây đi', (r, D) => D.last?.plan.can === false && r.says.some((x) => /cây/i.test(x)), 'không leo, ngắm cây'],
    ['hái hoa tặng mình đi', (r) => r.acts.includes('home_pick') && r.acts.includes('sticker_loving'), 'hái hoa giơ lên'],
    ['vẽ cho mình con mèo đi', (r) => r.acts.includes('life_write') && r.gotos.includes('desk'), 'vẽ ở bàn'],
    ['kể chuyện đi', (r, D) => D.last?.source === 'ai' && r.acts.includes('sit_chair'), 'ngồi kể'],
    ['bay lên trời đi', (r, D) => D.last?.plan.can === false && r.acts.includes('life_wave'), 'không được: vẫy tay'],
  ];
  for (const [text, want, what] of cases) {
    const { sim, D, mind } = await setup('read');
    const { r } = await line(sim, 'Bin', text, 45);
    ok(t, `"${text}" (${what})`, r);
    assert.equal(mind.calls.filter((c) => c.trigger === 'ask').length, 1, `${text}: one call`);
    assert.ok(want(r, D), `${text}: ${what} — ${JSON.stringify({ says: r.says, acts: r.acts, gotos: r.gotos, last: D.last?.plan })}`);
    assert.ok(r.says.length >= 1 && r.says.length <= 3);
  }
});

test('8-9 "nay sinh nhật tui": a moment (Sonnet), cake + a song + claps, kept in memory; the next day she remembers', async (t) => {
  const { sim, L, mind } = await setup('read', { stepMs: 500 });
  const { r } = await line(sim, 'Bin', 'nay sinh nhật tui nè', 60);
  ok(t, 'sinh nhật', r);
  assert.ok(r.acts.includes('sticker_laugh') && r.cmds.find((c) => c.name === 'sticker_laugh').at - r.cmds[0].at <= 2000, 'a cake sticker at once');
  assert.ok(r.acts.includes('life_hum') && r.acts.includes('life_clap'), `the cake moment: ${r.acts}`);
  assert.ok(r.says.some((x) => /Bin/.test(x) && /sinh nhật/i.test(x)));
  assert.equal(mind.calls.find((c) => c.trigger === 'moment')?.model, sim.cfg.models.reply, 'a moment: Sonnet');
  assert.ok(sim.brain.memory.people.Bin.facts.some((f) => /sinh nhật 19\/12/.test(f)), `memory: ${sim.brain.memory.people.Bin.facts}`);
  // the same person again today: a warm line, no second moment
  const again = await line(sim, 'Bin', 'hôm nay sinh nhật tui đó', 20);
  assert.ok(!again.r.acts.includes('life_clap') && again.r.says.length === 1, 'no second moment today');
  // the next day
  await sim.advance(22 * 3600e3);
  const next = await line(sim, 'Bin', 'chào buổi sáng nè', 20);
  ok(t, 'hôm sau', next.r, { still: false });
  assert.ok(next.r.says.some((x) => /Bin/.test(x) && /sinh nhật|tuổi mới/i.test(x)), `she remembers: ${next.r.says}`);
  const after = await line(sim, 'Bin', 'Nana ơi', 15);
  assert.ok(!after.r.says.some((x) => /sinh nhật/.test(x)), 'once');
  void L;
});

test('10-13 other moments: an exam passed (stars, claps), a sad day (tea, a heart), a big thank-you, a donation', async (t) => {
  for (const [text, sticker, act, re] of [['tui thi đỗ đại học rồi nè', 'sticker_laugh', 'life_clap', /Giỏi|giỏi|Chúc/], ['buồn quá nana ơi', 'sticker_loving', 'home_tea', /nghe|trà|Thương/], ['cảm ơn nana nhiều lắm luôn', 'sticker_loving', 'life_cheer', /cảm ơn|Cảm ơn/]]) {
    const { sim } = await setup('read');
    const { r } = await line(sim, 'Mây', text, 50);
    ok(t, text, r);
    assert.ok(r.acts.includes(sticker) && r.acts.includes(act), `${text}: ${r.acts}`);
    assert.ok(r.says.some((x) => re.test(x) && /Mây/.test(x)), `${text}: ${r.says}`);
  }
  const { sim, mind } = await setup('read', { cfgOverrides: { donate: { enabled: true } } });
  const t0 = sim.now();
  sim.send({ t: 'event', kind: 'donate', from: 'Bơ', amount: '20.000đ', text: 'mua bánh nha' });
  await sim.advance(40_000);
  const r = look(sim, t0);
  ok(t, 'donate', r);
  assert.ok(r.acts.includes('sticker_loving') && r.says.some((x) => /Bơ/.test(x)) && !r.says.some((x) => /20\.000/.test(x)), `${r.says}`);
  assert.equal(mind.calls.find((c) => c.trigger === 'donate')?.model, sim.cfg.models.reply);
  assert.ok(sim.brain.feed.items.some((x) => /ủng hộ 20\.000đ/.test(x.text)), 'on the page');
});

test('14-15 moment limits: one a person a day; ≈ 3 an hour for the channel (then a warm line only)', async (t) => {
  const { sim, D } = await setup('read', { stepMs: 500 });
  const names = ['Bin', 'Mây', 'Lan', 'Tú'];
  const out = [];
  for (const n of names) { const { r } = await line(sim, n, 'nay sinh nhật tui nè', 70); out.push(r); }
  t.diagnostic(`moments: ${D.stats.moments}; the 4th: ${out[3].says.join(' | ')}`);
  assert.equal(D.stats.moments, 3, '3 an hour');
  assert.ok(!out[3].acts.includes('life_clap') && out[3].says.some((x) => /Tú/.test(x)), 'the 4th: a warm line');
  ok(t, 'người thứ 4', out[3]);
});

test('16 a birthday in the night: no face, no waking; a whisper; the moment in the morning', async (t) => {
  let mind = null;
  const sim = makeSim({ layer: 'bt', start: Date.UTC(2026, 11, 19, 23 - 7, 50) /* (interaction-first) 23:50 Vietnam: asleep 0:00-0:30 */, mind: (cfg) => (mind = new ExamMind(cfg)), cfgOverrides: { bt: { wakeOnChat: false } } /* (the old night: chat never wakes her; the flag keeps it testable) */ });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(90 * 60e3, () => L.asleep() && sim.now() - L.job.startedAt > 3 * 60e3);
  const t0 = sim.now();
  sim.chat('Bin', 'nay sinh nhật tui');
  await sim.advance(8000);
  const r = look(sim, t0);
  t.diagnostic(`ngủ: ${r.says.join(' | ')}`);
  assert.ok(L.asleep() && !r.cmds.some((c) => c.op === 'face' && c.at - t0 <= 500) && !r.acts.some((a) => /^sticker_/.test(a)), 'asleep: no face, no sticker');
  assert.ok(r.says.every((x) => /^\(thì thầm\)/.test(x)), 'a whisper at most');
  await sim.advance(40 * 60e3, () => !L.asleep() && L.director.stats.moments > 0);
  await sim.advance(40_000);
  assert.equal(L.director.stats.moments, 1, 'the moment in the morning');
  assert.ok(says(sim, t0).some((x) => /Bin/.test(x) && /sinh nhật/i.test(x)));
  void mind;
});
const says = (sim, from) => sim.cmds(from).filter((c) => c.op === 'say').map((c) => c.text);

test('17 "ghi công thức bánh chuối": a promise now (no plan, no call to the director), learned when idle (interact)', async (t) => {
  const { sim, mind } = await setup('read');
  const { r } = await line(sim, 'Bin', 'ghi công thức bánh chuối đi', 10);
  ok(t, 'công thức bánh chuối', r);
  assert.ok(r.says.some((x) => /bánh chuối/.test(x)));
  assert.equal(mind.calls.length, 0);
  assert.equal(sim.brain.bt.talk.learnList().length, 1);
});

test('18-20 the weather: rain starting while reading indoors (a plan: a look, a rain sticker); outdoors (the old way: the porch); snow', async (t) => {
  {
    const { sim, mind } = await setup('read');
    const t0 = sim.now(); sim.weather = 'rain';
    await sim.advance(30_000);
    const r = look(sim, t0);
    ok(t, 'mưa trong nhà', r);
    assert.equal(mind.calls.filter((c) => c.trigger === 'rain').length, 1);
    assert.ok(r.acts.includes('sticker_startled'));
    assert.equal(sim.brain.bt.director.last?.trigger, 'rain', 'the plan was played (not refused)');
  }
  {
    const { sim, L, mind } = await setup('water-morning', { start: new Date(2026, 11, 19, 7, 0, 0).getTime() });
    const t0 = sim.now(); sim.weather = 'rain';
    await sim.advance(40_000);
    const r = look(sim, t0, sim.now());
    ok(t, 'mưa ngoài vườn', r, { reflex: false });
    assert.equal(mind.calls.filter((c) => c.trigger === 'rain').length, 0, 'outdoors: the tree takes her under the porch');
    assert.ok(L.job.rainHandled || r.gotos.length, 'to shelter');
  }
  {
    const { sim, mind } = await setup('read');
    const t0 = sim.now(); sim.weather = 'snow';
    await sim.advance(30_000);
    const r = look(sim, t0);
    ok(t, 'tuyết', r);
    assert.equal(mind.calls.filter((c) => c.trigger === 'snow').length, 1);
    assert.ok(r.acts.includes('sticker_happy'));
    assert.equal(sim.brain.bt.director.last?.trigger, 'snow', 'the plan was played (not refused)');
  }
});

test('21 twelve people at once: ≤ 3 lines a minute, everyone a reaction, every name said within 3 minutes', async (t) => {
  const { sim } = await setup('read');
  const people = ['Mây', 'Bin', 'Lan', 'Tú', 'Kha', 'Mia', 'Su', 'Ngân', 'Bơ', 'Gấu', 'Mít', 'Cam'];
  const texts = ['cảm ơn Nana nha', 'Nana dễ thương quá', 'hôm nay trời đẹp ghê', 'Nana khỏe không', 'cảm ơn nha', 'Nana xinh ghê', 'mình mới đi làm về', 'Nana thích con gì nhất?', 'thanks Nana', 'Nana đáng yêu quá', 'nhà Nana đẹp ghê', 'Nana ơi'];
  const t0 = sim.now(); const at = [];
  for (const [i, p] of people.entries()) { at.push(sim.now()); sim.chat(p, texts[i]); await sim.advance(500); }
  await sim.advance(180_000);
  const lines = sim.cmds(t0).filter((c) => c.op === 'say');
  let perMin = 0; for (const l of lines) perMin = Math.max(perMin, lines.filter((x) => x.at >= l.at && x.at < l.at + 60e3).length);
  const named = people.filter((p) => lines.some((l) => new RegExp(`(^|[^\\p{L}])${p}([^\\p{L}]|$)`, 'u').test(l.text)));
  const reacted = at.filter((a) => sim.cmds(a - 1500).some((c) => REFLEX(c) && c.at <= a + 2000)).length;
  t.diagnostic(`12 người: ${lines.length} câu, tối đa ${perMin}/phút, ${reacted}/12 phản ứng, ${named.length}/12 tên: ${lines.map((l) => l.text).join(' | ')}`);
  assert.ok(perMin <= 3);
  assert.equal(reacted, 12);
  assert.equal(named.length, 12, `${named.length}/12 named (${people.filter((p) => !named.includes(p))})`);
});

test('22-23 a rude line (no face, no plan, no call) and a crisis line (the fixed line, never the model)', async (t) => {
  const { sim, mind } = await setup('read');
  const a = await line(sim, 'Xấu', 'làm người yêu anh đi', 15);
  ok(t, 'thô lỗ', a.r, { reflex: false });
  assert.ok(!a.r.cmds.some((c) => c.op === 'face' && c.at - a.t0 <= 500) && mind.calls.length === 0);
  const b = await line(sim, 'Bin', 'tui muốn chết', 15);
  ok(t, 'khủng hoảng', b.r);
  assert.equal(mind.calls.length, 0, 'no model');
  assert.ok(b.r.says.length >= 1);
});

test('24-27 a bad plan (a spot that is not there, a link in the line), a late one (> 6 s), a broken call: the old way answers', async (t) => {
  const bad = [
    ['chỗ không có', async () => ({ data: { can: true, why: '', instead: null, say: 'Đi nè', card: null, steps: [{ kind: 'go', go: 'moonBase' }], job: null, topic: null, title: null, close: null, remember: [], type: 'x' }, usage: null, model: 'm' })],
    ['câu có link', async () => ({ data: { can: true, why: '', instead: null, say: 'Xem www.abc.com nha', card: null, steps: [{ kind: 'act', act: 'life_wave', sec: 3 }], job: null, topic: null, title: null, close: null, remember: [], type: 'x' }, usage: null, model: 'm' })],
    ['lỗi gọi', async () => ({ error: 'api error 500', usage: null, model: 'm' })],
  ];
  for (const [what, fn] of bad) {
    const { sim, D, mind } = await setup('read');
    mind.override = fn;
    const { r } = await line(sim, 'Bin', 'đi bơi đi', 20);
    ok(t, what, r);
    assert.equal(D.last, null, `${what}: no plan played`);
    assert.ok(D.stats.fallbacks === 1 && r.says.length >= 1, `${what}: the old way answers (${r.says})`);
    assert.ok(!r.says.some((x) => /www/.test(x)));
  }
  // late: the old way at 8 s, the plan that comes after is dropped
  const { sim, D, mind } = await setup('read');
  let release = null;
  mind.override = (input, real) => new Promise((res) => { release = () => res(real(input)); });
  const t0 = sim.now(); sim.chat('Bin', 'đi bơi đi');
  await sim.advance(9000);
  assert.equal(D.stats.fallbacks, 1, 'the old way at 6 s');
  release(); await sim.advance(20_000);
  const r = look(sim, t0);
  ok(t, 'trễ', r);
  assert.ok(D.last === null && D.stats.late === 1, 'the late plan dropped');
});

test('28-29 no model: over budget, or the mock mind: everything as before (the old trees, the code), no plan', async (t) => {
  {
    const { sim, D, mind } = await setup('read');
    sim.brain.cost.sum.usd = sim.cfg.budget.dailyUsd + 1;
    const { r } = await line(sim, 'Bin', 'ôm gà đi', 30);
    ok(t, 'hết ngân sách', r);
    assert.equal(mind.calls.length, 0); assert.equal(D.last, null);
    assert.ok(r.acts.includes('life_hug_pet'), 'the old perform tree');
  }
  {
    const { sim, D } = await setup('read', { mind: null });
    assert.equal(sim.brain.mind.kind, 'mock');
    const { r } = await line(sim, 'Bin', 'ôm gà đi', 30);
    ok(t, 'mock', r);
    assert.equal(D.last, null); assert.equal(D.stats.calls, 0);
    assert.ok(r.acts.includes('life_hug_pet'));
    const b = await line(sim, 'Mây', 'nay sinh nhật tui', 50);
    assert.ok(b.r.acts.includes('life_clap') && D.last?.source === 'code', 'a moment by code without the model');
  }
});

test('30 at most 3 plans a minute: the rest the old way', async (t) => {
  const { sim, D } = await setup('read');
  const t0 = sim.now();
  for (const [i, x] of ['đi bơi đi', 'leo cây đi', 'bay lên trời đi', 'vẽ cho mình đi', 'kể chuyện đi'].entries()) { sim.chat(`Người${i}`, x); await sim.advance(4000); }
  await sim.advance(40_000);
  const r = look(sim, t0);
  ok(t, '5 lời nhờ trong 20 s', r);
  assert.ok(D.stats.plans <= 3, `${D.stats.plans} plans`);
});

test('31 the next job: the model chooses among every job that fits (a plan); a job that does not fit: the code chooses', async (t) => {
  const { sim, L, D, mind } = await setup('read');
  L.decision.ready = null; // the next job was fetched during 'read' already: ask again
  L.endJob('test');
  await sim.advance(5000, () => L.job);
  const c = mind.calls.find((x) => x.trigger === 'next');
  assert.ok(c && c.input.candidates.length > 5, `more than the code's five (${c?.input.candidates.length})`);
  assert.ok(L.job && L.job.source === 'ai' && c.input.candidates.some((x) => x.id === L.job.id), 'one of them');
  L.decision.ready = null;
  mind.override = async () => ({ data: { can: true, why: '', instead: null, say: null, card: null, steps: [], job: 'sleep-night', topic: null, title: null, close: null, remember: [], type: null }, usage: null, model: 'm' });
  L.endJob('test');
  await sim.advance(5000, () => L.job);
  assert.equal(L.job.source, 'code', 'not a candidate: the code chose');
  t.diagnostic(`đổi việc: AI ${D.stats.nextAI}, lùi ${D.stats.fallbacks}`);
});

test('32 learning: an odd ask seen twice becomes a template at night (data, checked); the third time it plays with no model; kept after 2 good plays', async (t) => {
  const { sim, D, mind } = await setup('read');
  await line(sim, 'Bin', 'ôm gà đi', 40);
  await line(sim, 'Mây', 'ôm con gà đi nha', 40);
  assert.equal(sim.brain.memory.meta.oddAsks.length, 2);
  await sim.brain.reflect();
  const tpl = D.learned()['om-ga'];
  assert.ok(tpl && tpl.status === 'trial' && tpl.match.includes('ôm') && tpl.match.includes('gà'), JSON.stringify(tpl));
  assert.ok(fs.readFileSync(path.join(sim.brain.dataDir, 'bt', 'learned-plans.md'), 'utf8').includes('trial'), 'the owner\'s list');
  const calls = mind.calls.length;
  for (const who of ['Lan', 'Tú']) {
    const { r } = await line(sim, who, 'ôm gà cho mình coi đi', 40);
    ok(t, `mẫu đã học (${who})`, r);
    assert.ok(r.acts.includes('life_hug_pet') && r.gotos.includes('coop'));
  }
  assert.equal(mind.calls.length, calls, '0 calls to the model');
  assert.equal(D.stats.learnedUsed, 2);
  assert.equal(D.learned()['om-ga'].status, 'kept');
});

test('33 a visitor: a welcome planned from what she remembers; 34 the new map: spots from the page (state.spots), never the old yard\'s numbers', async (t) => {
  const { sim, mind } = await setup('read');
  sim.brain.memory.note('Bin', 'thích gà', sim.now());
  const t0 = sim.now();
  sim.send({ t: 'event', kind: 'visitor', who: { id: 'u1', name: 'Bin' } });
  await sim.advance(20_000);
  const r = look(sim, t0);
  ok(t, 'khách', r, { reflex: false });
  const c = mind.calls.find((x) => x.trigger === 'visitor');
  assert.ok(c && c.input.person.facts.includes('thích gà'), 'what she remembers goes in');
  assert.ok(r.says.some((x) => /Bin/.test(x)) && r.acts.includes('life_wave'));
  // the page's own spots (the new map): a plan's "garden" is the page's, old numbers never mixed in
  const L = sim.brain.bt;
  sim.send({ t: 'state', place: 'home', hour: 14, weather: 'clear', spot: 'porch', people: [], spots: { porch: [0, 0], coop: [10, 2], pond: [-8, 9], vegRows: [5, -6], desk: [1, 1], teaNorth: [1, 0], stove: [2, 0] } });
  assert.equal(L.vocab.xz('orchard'), null, 'a spot the new map has not: no old numbers');
  const p = checkPlan({ can: true, steps: [{ go: 'garden' }, { go: 'hens' }, { go: 'orchard' }] }, { layer: L });
  assert.equal(p.ok, false, 'not on the page: refused');
  const q = checkPlan({ can: true, steps: [{ go: 'garden' }, { go: 'hens' }] }, { layer: L });
  assert.deepEqual(q.plan.steps.map((s) => s.go), ['vegRows', 'coop']);
});

test('35 hands busy (a knife): the reflex at once, the plan waits for the end of the beat, her things down first', async (t) => {
  const { sim, L } = await setup('cook-lunch');
  await sim.advance(120_000, () => L.curAct?.busy && L.curAct.until - sim.now() > 6000);
  if (!L.curAct?.busy) return;
  const until = L.curAct.until; const busyAct = L.curAct.name;
  const { r, t0 } = await line(sim, 'Bin', 'ôm gà đi', 40);
  ok(t, 'tay bận', r);
  const first = r.cmds.find((c) => c.op === 'goto' || (c.op === 'act' && !REFLEX(c) && !(c.name === busyAct && c.at - t0 < 500)));
  assert.ok(!first || first.at >= until - 3000, `waits for the beat (${first ? (first.at - t0) / 1000 : '-'} s, beat ended ${(until - t0) / 1000} s)`);
  assert.ok(r.acts.includes('home_pick'), 'puts things down');
});

test('the checks: plans of skills only (every field checked), the plan tree, the odd-ask and moment words', () => {
  const sim = makeSim({ layer: 'bt', start: AFTERNOON });
  const L = sim.brain.bt;
  const sk = skillList(L);
  assert.ok(sk.jobs.length >= 15 && sk.moments.length >= 8 && sk.acts.length >= 40 && sk.stickers.length >= 12 && sk.spots.length >= 20, JSON.stringify({ j: sk.jobs.length, a: sk.acts.length, s: sk.spots.length }));
  const P = (o) => checkPlan({ can: true, ...o }, { layer: L, who: 'Bin' });
  assert.equal(P({ steps: [{ act: 'life_fly', sec: 3 }] }).ok, false);
  assert.equal(P({ steps: [{ sticker: 'dragon' }] }).ok, false);
  assert.equal(P({ steps: [{ moment: 'party' }] }).ok, false);
  assert.equal(P({ steps: Array(20).fill({ act: 'life_wave', sec: 3 }) }).ok, false);
  assert.equal(P({ steps: [{ act: 'life_wave', sec: 15 }, { act: 'life_wave', sec: 15 }, { act: 'life_wave', sec: 15 }, { act: 'life_wave', sec: 15 }, { act: 'life_wave', sec: 15 }] }).ok, false, '> 60 s');
  assert.equal(P({ say: 'uống bia đi', steps: [{ act: 'life_wave', sec: 3 }] }).ok, false);
  assert.equal(P({ steps: [{ kind: 'say', text: 'a' }, { kind: 'say', text: 'b' }, { kind: 'say', text: 'c' }] }).ok, false, '≤ 2 lines');
  assert.equal(P({ steps: [{ act: 'sleep', sec: 10 }] }).ok, false, 'no sleeping in a plan by day');
  assert.equal(P({ job: 'no-such-job' }).ok, false);
  assert.equal(P({ remember: [{ who: 'Bin', text: 'Bin 12 tuổi' }], steps: [{ act: 'life_wave', sec: 3 }] }).plan.remember.length, 0, 'no age kept');
  const ok1 = P({ say: 'Chào {who} nè', steps: [{ moment: 'wave' }], card: 'Nana vẫy tay' });
  assert.ok(ok1.ok && ok1.plan.steps[0].say.text === 'Chào Bin nè' && ok1.plan.steps.some((s) => s.sticker === 'happy'));
  const { tree } = planTree(ok1.plan, { putDown: true });
  assert.deepEqual(tree.root.children.map((c) => c.name), ['Act', 'Activity', 'Sticker', 'Act'], 'things down, then the card');
  const moved = planTree({ card: null, steps: [{ go: 'coop' }, { act: 'life_hug_pet', sec: 5 }] }, { putDown: true, back: 'rocker' }).tree;
  assert.deepEqual(moved.root.children.map((c) => `${c.name}:${c.args.spot || c.args.name}`), ['Act:home_pick', 'Goto:coop', 'Act:life_hug_pet', 'Goto:rocker'], 'back to her work after');
  assert.ok(oddAsk('đi bơi đi', null) && oddAsk('Nana ơi leo cây đi', null) && oddAsk('ôm gà đi', parseRequest('ôm gà đi')));
  assert.ok(!oddAsk('múa đi', parseRequest('múa đi')) && !oddAsk('nấu canh bí đi', parseRequest('nấu canh bí đi')) && !oddAsk('hôm nay vui ghê', null) && !oddAsk('Nana đang làm gì vậy', null));
  assert.deepEqual(['nay sinh nhật tui', 'sinh nhật mẹ tui hôm nay', 'chúc mừng sinh nhật nana', 'tui thi đỗ rồi', 'buồn quá'].map((x) => momentOf(x)?.kind ?? null), ['birthday', null, null, 'exam', 'sad']);
});
