// (owner 20/12, live test 19:12-19:14: "the brain must know the home") her wardrobe, her 10 dances, her pets and the farm
// animals are skills: the code routes the viewers' words (bt-perform.json, src/bt/perform.js) with no model, the model's
// plans may use them (skills.js wear / dance / fx steps), the chat side knows them (persona bio, lore/wardrobe.md), what she
// wears is kept (memory) and sent again after a page reload. The request table (requests-table.js) runs the lines on the
// brain in every state; this file checks the routes themselves and the rest.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { makeSim } from '../src/scene/sim.js';
import { performAsk, promiseOf, Wear, ITEMS, DANCES, PAGE } from '../src/bt/perform.js';
import { checkPlan, skillList } from '../src/bt/skills.js';
import { loadLore, matchLore } from '../src/lore.js';
import { homeLore } from '../src/bt/home-facts.js';
import { BRAIN_DIR } from '../src/config.js';
import { onJob, AFTERNOON } from './requests-table.js';

// the owner's three lines + the asks of the brief: each to its route
const ROUTES = [
  ['Đi thay đồ đi', { kind: 'wear', pick: 'outfit' }],
  ['Vậy đổi nón đi', { kind: 'wear', pick: 'hat' }],
  ['Vuốt con mèo đi', { kind: 'pet', animal: 'cat', how: 'pet' }],
  ['wear a hat', { kind: 'wear', pick: 'hat' }],
  ['doi non di', { kind: 'wear', pick: 'hat' }],
  ['thay đồ', { kind: 'wear', pick: 'outfit' }],
  ['mặc áo mưa', { kind: 'wear', item: 'raincoat' }],
  ['đội mũ len đi', { kind: 'wear', item: 'wool_hat' }],
  ['quàng khăn đỏ đi', { kind: 'wear', item: 'scarf_red' }],
  ['đeo tai mèo đi', { kind: 'wear', item: 'cat_ears' }],
  ['đội vương miện đi', { kind: 'wear', item: 'crown' }],
  ['put on the straw hat please', { kind: 'wear', item: 'straw_hat' }],
  ['cởi nón ra đi', { kind: 'wear', item: null, slot: 'hat' }],
  ['mặc lại đồ cũ đi', { kind: 'wear', plain: true }],
  ['múa đi', { kind: 'dance', id: null }],
  ['dance please', { kind: 'dance', id: null }],
  ['nhảy điệu gà', { kind: 'dance', id: 'chicken' }],
  ['nhảy disco đi', { kind: 'dance', id: 'disco' }],
  ['dance with the pets please', { kind: 'dance', id: 'pets' }],
  ['vuốt mèo', { kind: 'pet', animal: 'cat', how: 'pet' }],
  ['ôm chó', { kind: 'pet', animal: 'dog', how: 'pet' }],
  ['om be cun di', { kind: 'pet', animal: 'dog', how: 'pet' }],
  ['pet the cat', { kind: 'pet', animal: 'cat', how: 'pet' }],
  ['chơi với cún đi', { kind: 'pet', animal: 'dog', how: 'play' }],
  ['cưỡi chó', { kind: 'ride' }],
  ['ride the dog please', { kind: 'ride' }],
  ['vắt sữa bò đi', { kind: 'farm', animal: 'cow', job: 'farm-cow' }],
  ['cho cừu ăn đi', { kind: 'farm', animal: 'sheep', job: 'farm-sheep' }],
  ['vuốt lông cừu nha', { kind: 'farm', animal: 'sheep', act: 'life_pat_sheep' }],
];
// not asks of these: a question about it, rain, a look, the hens, "cởi đồ", bringing in the laundry
const NOT = ['Nana có mũ len không?', 'trời mưa à', 'Nana thấy áo đẹp quá', 'cho gà ăn đi', 'cởi đồ ra đi', 'Nana thu đồ đi', 'Nana thay đồ chưa', 'hôm nay mưa to ghê', 'đợi đồ ăn chín đi'];

test('the routes: the owner\'s three lines and the asks of the brief, accents or not, vi / en; questions and look-alikes are not asks', () => {
  for (const [text, want] of ROUTES) {
    const got = performAsk(text);
    assert.ok(got, `"${text}": no route`);
    for (const [k, v] of Object.entries(want)) assert.deepEqual(got[k], v, `"${text}": ${k} ${JSON.stringify(got)}`);
  }
  for (const text of NOT) assert.equal(performAsk(text), null, `"${text}" is not an ask`);
  // the ids are the page's own (stage/data/perform.json): 17 items, 10 dances
  assert.equal(ITEMS.size, 22); assert.equal(DANCES.size, 10);
  for (const [, w] of ROUTES) if (w.item) assert.ok(ITEMS.has(w.item), w.item);
});

test('on the brain (no model): "đổi nón đi" wears another hat on camera (sparkles, a spin, the change, confetti); kept in memory; sent again after a page reload', async () => {
  const sim = await onJob('read');
  const L = sim.brain.bt;
  const calls = L.director.stats.calls;
  const t0 = sim.now();
  sim.chat('Bin', 'Vậy đổi nón đi');
  await sim.advance(40e3);
  const c = sim.cmds(t0);
  const hat = L.wear.current().hat;
  assert.ok(/_hat$|crown|_ears$/.test(hat || ''), `a hat on: ${hat}`);
  assert.ok(c.some((x) => x.op === 'wear' && x.item === hat && x.slot === 'hat'), 'the wear op');
  assert.ok(c.some((x) => x.op === 'dance' && x.dance === 'twirl'), 'a spin');
  assert.ok(c.some((x) => x.op === 'fx' && x.kind === 'confetti'), 'confetti');
  assert.ok(c.some((x) => x.op === 'say' && /Bin/.test(x.text) && !/mỗi cái nón/.test(x.text)), 'a line');
  assert.equal(L.director.stats.calls, calls, 'no model call (the director asked nothing)');
  assert.equal(L.b.memory.meta.wear.hat, hat, 'kept in memory');
  // a page reload: her own clothes there; the brain sends it again
  const t1 = sim.now();
  L.onHello();
  await sim.advance(2e3);
  assert.ok(sim.cmds(t1).some((x) => x.op === 'wear' && x.item === hat), 'sent again on hello');
  // a brain restart: the same choice from memory (the live day)
  const w2 = new Wear(L);
  assert.equal(w2.current().hat, hat);
  // "đổi nón" again: another hat, never the same one
  sim.chat('Mây', 'đổi nón đi');
  await sim.advance(40e3);
  assert.notEqual(L.wear.current().hat, hat);
  // "cởi nón ra đi": the hat off; "thay đồ": an outfit (with its own hat)
  sim.chat('Su', 'cởi nón ra đi'); await sim.advance(10e3);
  assert.equal(L.wear.current().hat, null);
  sim.chat('Bo', 'thay đồ đi'); await sim.advance(40e3);
  assert.ok(['sailor', 'party_dress', 'winter_sweater', 'holiday_red'].includes(L.wear.current().outfit), JSON.stringify(L.wear.current()));
});

test('the dog ride (live on), the farm (a job by day, asleep by night), playing with the cat (her job farm-cat)', async () => {
  const sim = makeSim({ layer: 'bt', start: AFTERNOON, cfgOverrides: { live: { enabled: true } } });
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60e3, () => L.job);
  sim.chat('Bin', 'cưỡi chó đi');
  await sim.advance(5 * 60e3, () => L.job?.id === 'dog-ride');
  assert.equal(L.job?.id, 'dog-ride', 'the dog ride');
  const sim2 = await onJob('read');
  const L2 = sim2.brain.bt;
  sim2.chat('Bin', 'vắt sữa bò đi'); await sim2.advance(5e3);
  assert.equal(L2.decision.ready?.entry?.id || L2.job?.id, 'farm-cow', 'milking next');
  sim2.chat('Mây', 'chơi với mèo đi'); await sim2.advance(5e3);
  assert.equal(L2.decision.ready?.entry?.id || L2.job?.id, 'farm-cat', 'the cat\'s job next');
  const night = makeSim({ layer: 'bt', start: new Date(2026, 11, 19, 22, 0, 0).getTime() });
  await night.start(); await night.advance(60e3, () => night.brain.bt.job);
  const t0 = night.now();
  night.chat('Bin', 'vắt sữa bò đi'); await night.advance(8e3);
  const says = night.cmds(t0).filter((x) => x.op === 'say').map((x) => x.text).join(' | ');
  assert.ok(!night.brain.bt.asleep(), 'awake at 22:00 (the live clock: asleep 23:45-0:30)');
  assert.match(says, /bò.*ngủ|ngủ.*bò/, says); assert.notEqual(night.brain.bt.decision.ready?.entry?.id, 'farm-cow');
});

test('the planning side: the model\'s plans may use wear / dance / fx (checked against the page\'s lists); the skill list names them', async () => {
  const sim = await onJob('read');
  const L = sim.brain.bt;
  const ok = checkPlan({ can: true, steps: [{ kind: 'wear', item: 'crown' }, { kind: 'dance', item: 'chicken', sec: 10 }, { kind: 'fx', item: 'hearts' }, { kind: 'wear', item: 'none' }] }, { layer: L });
  assert.ok(ok.ok, ok.why);
  assert.deepEqual(ok.plan.steps.map((s) => s.op.op), ['wear', 'dance', 'fx', 'wear']);
  for (const bad of [{ kind: 'wear', item: 'tuxedo' }, { kind: 'dance', item: 'moonwalk' }, { kind: 'fx', item: 'bomb' }]) assert.equal(checkPlan({ can: true, steps: [bad] }, { layer: L }).ok, false, JSON.stringify(bad));
  const sk = skillList(L);
  assert.match(sk.wardrobe.hat, /straw_hat/); assert.match(sk.wardrobe.outfit, /sailor/); assert.match(sk.dances, /chicken/);
  assert.ok(sk.wearing && 'hat' in sk.wearing, 'what she wears now');
  assert.ok(JSON.stringify(sk).length - JSON.stringify({ ...sk, wardrobe: 0, dances: 0, fx: 0, wearing: 0 }).length < 1100, 'the list grows a little');
});

test('the chat side: the bio says she has a wardrobe, dances and pets her cat and dog; the wardrobe lore loads by its words (≤ 150 tokens); the home has no changing room', () => {
  const bio = fs.readFileSync(path.join(BRAIN_DIR, 'persona', 'nana.md'), 'utf8');
  assert.match(bio, /wardrobe/); assert.match(bio, /10 little dances/); assert.match(bio, /petting her cat and dog/);
  const lore = [...loadLore(path.join(BRAIN_DIR, 'persona', 'lore')), ...homeLore()];
  for (const t of ['Nana đổi nón đi', 'thay đồ đi', 'Nana biết nhảy không', 'can you dance?', 'what outfit is that']) assert.ok(matchLore(lore, t).some((e) => e.name === 'wardrobe'), t);
  assert.ok(!matchLore(lore, 'trời mưa quá').some((e) => e.name === 'wardrobe'), 'not on rain');
  const w = lore.find((e) => e.name === 'wardrobe');
  assert.ok(w.content.length / 4 <= 150, `${w.content.length} chars`);
  for (const it of PAGE.wardrobe.filter((x) => x.slot === 'outfit')) assert.ok(new RegExp(it.en.split(' ').at(-1), 'i').test(w.content), it.en);
  assert.ok(matchLore(lore, 'Nana có tủ quần áo không').some((e) => e.name === 'home-wardrobe'));
});

// (live check of 91b2ff0, 20/12) "dance please" was answered in Vietnamese; petting the dog hugged air; the donate dances were
// not the page's
test('"dance please" gets an English answer; every line of a request\'s answer has its English one', async () => {
  const sim = await onJob('read');
  const t0 = sim.now();
  sim.chat('Tom', 'dance please');
  await sim.advance(20e3);
  const said = sim.cmds(t0).filter((x) => x.op === 'say' && /Tom/.test(x.text));
  assert.ok(said.length, 'an answer');
  assert.ok(said.every((x) => !/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i.test(x.text)), `English: ${said.map((x) => x.text).join(' | ')}`);
  const L = sim.brain.bt;
  for (const k of ['danceNow', 'songNow', 'shortNow', 'danceAgain', 'songAgain', 'danceCalm', 'quota', 'full', 'dup', 'handsBusy', 'promiseSwitch', 'promiseQueue', 'lateNight', 'unfit', 'sleepDay', 'dance.named', 'ride.go', 'perform.full'])
    assert.ok(L.lines(`${k}.en`).length, `${k}.en`);
  // a named dance: its English name
  const t1 = sim.now();
  sim.chat('Amy', 'chicken dance please');
  await sim.advance(20e3);
  const named = sim.cmds(t1).filter((x) => x.op === 'say' && /Amy/.test(x.text)).map((x) => x.text).join(' | ');
  assert.ok(!/gà/.test(named), named);
});

test('petting the dog or the cat: the pet is called to her side first (pet_call, she waits for it), then the hug; no walk to the porch', async () => {
  const sim = await onJob('read');
  const t0 = sim.now();
  sim.chat('Bin', 'ôm chó đi');
  await sim.advance(30e3);
  const c = sim.cmds(t0);
  const call = c.findIndex((x) => x.op === 'pet_call' && x.animal === 'dog');
  const hug = c.findIndex((x) => x.op === 'act' && x.name === 'life_hug_pet');
  assert.ok(call >= 0, 'the dog called');
  assert.ok(hug > call, 'the hug after the call');
  assert.ok(c[hug].at - c[call].at >= 3500, `she waits for it (${c[hug].at - c[call].at} ms)`);
  assert.ok(!c.slice(call, hug).some((x) => x.op === 'goto' && x.spot === 'porch'), 'no walk to the porch');
  const t1 = sim.now() + 60e3; await sim.advance(60e3);
  sim.chat('Mây', 'pet the cat');
  await sim.advance(30e3);
  assert.ok(sim.cmds(t1).some((x) => x.op === 'pet_call' && x.animal === 'cat'), 'the cat called');
});

test('the donate dances are the page\'s own ids (stage/data/perform.json): none can drift; every page dance is one, the pets dance is the party one', async () => {
  const { donateDances } = await import('../src/bt/live/donate.js');
  const D = JSON.parse(fs.readFileSync(path.join(BRAIN_DIR, 'bt-donate.json'), 'utf8'));
  const ids = new Set(PAGE.dances.map((d) => d.id));
  for (const d of D.dances) assert.ok(ids.has(d.id), `bt-donate.json dance ${d.id} is a page dance`);
  for (const id of Object.keys(D.danceNames || {})) assert.ok(ids.has(id), `danceNames ${id}`);
  const got = donateDances({ dances: [...D.dances, { id: 'robot', words: ['robot'] }], danceNames: D.danceNames });
  assert.deepEqual(got.dances.map((d) => d.id).sort(), [...ids].sort(), 'exactly the page\'s');
  assert.deepEqual(got.dances.filter((d) => d.withPets).map((d) => d.id), PAGE.dances.filter((d) => d.pets).map((d) => d.id));
  for (const d of got.dances) assert.ok(got.danceNames[d.id]?.en && d.words.length, d.id);
});

// (owner 20/12 live, 03:20: "Đồ khác đi" was not routed; the reply model promised "đồ ngủ" and nothing happened)
test('"đồ khác đi" / "another outfit" / "mũ khác": a different item right after a wear; "cái khác" only after a change', async () => {
  for (const [t, want] of [['Đồ khác đi', { pick: 'outfit' }], ['bộ khác đi', { pick: 'outfit' }], ['đổi bộ khác', { pick: 'outfit' }], ['mũ khác đi', { pick: 'hat' }], ['nón khác nha', { pick: 'hat' }], ['another outfit', { pick: 'outfit' }], ['different hat please', { pick: 'hat' }], ['something else', { any: true }], ['change again', { any: true }], ['cái khác đi', { any: true }]]) {
    const got = performAsk(t);
    assert.ok(got && got.kind === 'wear' && got.again, `"${t}": ${JSON.stringify(got)}`);
    for (const [k, v] of Object.entries(want)) assert.equal(got[k], v, `"${t}" ${k}`);
  }
  assert.equal(performAsk('Đồ khác chưa?'), null);
  const sim = await onJob('read');
  const L = sim.brain.bt;
  sim.chat('Bin', 'Thay đồ đi'); await sim.advance(40e3);
  const o1 = L.wear.current().outfit;
  assert.ok(o1, 'an outfit on');
  sim.chat('Bin', 'Đồ khác đi'); await sim.advance(40e3);
  const o2 = L.wear.current().outfit;
  assert.ok(o2 && o2 !== o1, `another outfit: ${o1} -> ${o2}`);
  sim.chat('Bin', 'another outfit'); await sim.advance(40e3);
  const o3 = L.wear.current().outfit;
  assert.ok(o3 && o3 !== o2, `another outfit (en): ${o2} -> ${o3}`);
  const h0 = L.wear.current().hat;
  sim.chat('Bin', 'mũ khác đi'); await sim.advance(40e3);
  assert.equal(L.wear.current().outfit, o3, 'hat only: the outfit stays');
  assert.ok(L.wear.current().hat && L.wear.current().hat !== h0 || h0 === null, 'a hat');
  const t1 = sim.now();
  sim.chat('Bin', 'cái khác đi'); await sim.advance(40e3); // the last change was a hat: another hat
  assert.ok(sim.cmds(t1).some((x) => x.op === 'wear'), 'cái khác: a wear op');
});

test('promises: "xong ly trà là Nana thay đồ" is a real queued wear that runs after the job; no item that does not exist', async () => {
  const bad = 'Khuya rồi nên Nana đổi đồ ngủ nha, đồ noel đỏ cho gấu bông nghỉ chút. Ly trà chanh xong là Nana thay liền nè.';
  const pr = promiseOf(bad);
  assert.ok(pr && pr.pa.kind === 'wear' && pr.bad, JSON.stringify(pr));
  assert.equal(promiseOf('Nana thích mũ len lắm nha')?.pa, undefined, 'a liking is no promise');
  assert.equal(promiseOf('Nana đang mặc đồ noel đó'), null);
  assert.equal(promiseOf('Nana không thay đồ được đâu'), null);
  assert.equal(promiseOf('Hôm nay trời đẹp ghê'), null);
  assert.equal(promiseOf('Lát nữa Nana nhảy cho bạn xem nha')?.pa.kind, 'dance');
  // the layer: a mocked reply model makes the promise; the line with "đồ ngủ" is swapped; the wear runs after the job
  const sim = await onJob('read');
  const L = sim.brain.bt;
  L.b.pickMind = () => ({ kind: 'claude', think: async () => ({ commands: [{ op: 'say', text: bad, en: null }], usage: null, model: 'x' }) });
  L.quietModel = () => true;
  const t0 = sim.now();
  const before = JSON.stringify(L.wear.current());
  sim.chat('Bin', 'Nana ơi hôm nay vui không'); await sim.advance(8e3);
  const said = sim.cmds(t0).filter((c) => c.op === 'say').map((c) => c.text).join(' | ');
  assert.ok(!/đồ ngủ/.test(said), `no invented item said: ${said}`);
  assert.equal(L.promised.length + (JSON.stringify(L.wear.current()) !== before ? 1 : 0) >= 1, true, 'queued (or already run)');
  await sim.advance(5 * 60e3);
  assert.notEqual(JSON.stringify(L.wear.current()), before, 'the promised wear really ran');
  assert.equal(L.promised.length, 0);
  const worn = Object.values(L.wear.current()).filter(Boolean);
  for (const id of worn) assert.ok(ITEMS.has(id), id);
});

// (owner live test 20/12 23:38: "dance please" -> the page refused: the dance id field was the command's own id)
test('the dance op keeps the command id and carries the dance id as `dance`; the page reads it (after a hello too), never takes the command id for a dance', async () => {
  const { makeCmd } = await import('../src/protocol.js');
  const { parsePerform } = await import('../../app/src/perform-ops.js');
  const plain = makeCmd('dance', { sec: 12 }, 'abc123xyz');
  assert.equal(plain.id, 'abc123xyz'); assert.equal(plain.dance, undefined);
  assert.deepEqual(parsePerform(plain).args, { id: null, sec: 12 }, 'no dance named: one of hers');
  const named = makeCmd('dance', { id: 'chicken', sec: 10 }, 'q9');
  assert.equal(named.id, 'q9'); assert.equal(named.dance, 'chicken');
  assert.deepEqual(parsePerform(named).args, { id: 'chicken', sec: 10 });
  const sim = await onJob('read');
  sim.send({ t: 'hello', who: 'nana' });
  await sim.advance(2e3);
  const t0 = sim.now();
  sim.chat('Tom', 'dance please');
  await sim.advance(30e3);
  const d = sim.cmds(t0).filter((x) => x.op === 'dance');
  assert.ok(d.length, 'a dance after a reconnect');
  for (const c of d) assert.ok(parsePerform(c).ok, JSON.stringify(c));
});
