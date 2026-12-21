// (brain intent, docs/BRAIN-INTENT.md) The registry, the validator and the flow on the brain (virtual clock, fake body, a
// fake mind that answers the intent call as the model would): unknown intent, an item she does not have, not possible now,
// later -> queued and done when due, cancel, conflicts, cooldowns, the fallback when the API fails or is slow, the cost cap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim } from '../src/scene/sim.js';
import { MockMind } from '../src/mind/mock.js';
import { registryData, buildRegistry, staticText, availText } from '../src/bt/intent/registry.js';
import { validateReply, checkAction, labelsOf, nearest, normLater, parseArgs } from '../src/bt/intent/validate.js';
import { INTENT_SCHEMA, intentMessage } from '../src/mind/prompt.js';
import { goAsk } from '../src/bt/things.js';
import { measure } from './schema-union.test.js';
import { sceneOf } from './intent-golden/cases.js';

const d = registryData(null); const reg = buildRegistry(d); const labels = labelsOf(d);
const view = (scene = 'day', extra = {}) => ({ reg, st: { ...sceneOf(scene), ...extra }, labels, who: 'Bin', textOk: (t) => !/fuck|địt/i.test(t) });

test('the registry comes from the data: every wardrobe item, dance, job kind, pick, visitor command; small', () => {
  const items = reg.get('wear').args.item.values;
  for (const w of d.wardrobe) assert.ok(items.includes(w.id), w.id);
  for (const x of d.dances) assert.ok(reg.get('dance').args.dance.values.includes(x.id));
  for (const id of ['hens', 'fish', 'tea', 'stargaze', 'walk']) assert.ok(reg.get('job').args.job.values.includes(id), id);
  assert.deepEqual(reg.get('pick').args.pick.values.sort(), ['eat', 'exam', 'lucky', 'yesno']);
  assert.ok(reg.get('visitor').args.cmd.values.includes('hug') && !reg.get('visitor').args.cmd.values.includes('leave'));
  assert.ok(d.recipes.includes('Bánh flan'));
  const t = staticText(reg, d);
  assert.ok(t.length < 5000, `${t.length} chars`); // (~2.2k tokens: the cached block)
  assert.ok(!t.includes('fish-night') && t.includes('fish '));
});

test('the moment\'s delta: night = no farm, the jobs that do not fit, what she wears', () => {
  const a = JSON.parse(availText(reg, sceneOf('night')));
  assert.ok(a.notNow.some((x) => x.startsWith('farm')));
  assert.ok(a.jobsNotNow.includes('walk'));
  const b = JSON.parse(availText(reg, sceneOf('hat')));
  assert.equal(b.wearing.hat, 'straw_hat');
});

test('the schema: no union-typed and no optional params (the API refuses "too complex"), intent from the registry', () => {
  assert.deepEqual(measure(INTENT_SCHEMA), { props: 8, optional: 0, unions: 0 });
  for (const name of INTENT_SCHEMA.properties.actions.items.properties.intent.enum) assert.ok(reg.has(name), name);
  assert.ok(intentMessage({ avail: '{}', chat: [{ from: 'Bin', text: 'hi' }] }).includes('<chat'));
});

test('args and later: the compact strings', () => {
  assert.deepEqual(parseArgs('item=other_hat; topic= sách mới '), { item: 'other_hat', topic: 'sách mới' });
  assert.deepEqual(parseArgs('options=trà sữa|cà phê'), { options: ['trà sữa', 'cà phê'] });
  assert.deepEqual(normLater('atMin=5'), { atMin: 5 });
  assert.deepEqual(normLater('atClock=20:00'), { atClock: '20:00' });
  assert.deepEqual(normLater('afterJob'), { afterJob: true });
  assert.equal(normLater(''), null);
});

test('validator: unknown intent dropped, an item by its name fixed to its id, an item she lacks dropped', () => {
  let v = validateReply({ actions: [{ intent: 'fly', args: '' }], say: 'x', lang: 'vi' }, view());
  assert.equal(v.actions.length, 0); assert.match(v.drops[0].why, /unknown intent/);
  v = validateReply({ actions: [{ intent: 'wear', args: 'item=Mũ len' }], say: 'x' }, view());
  assert.equal(v.actions[0].args.item, 'wool_hat'); assert.ok(v.actions[0].fixed);
  v = validateReply({ actions: [{ intent: 'wear', args: 'item=pajamas' }], say: 'x' }, view());
  assert.equal(v.actions.length, 0); assert.match(v.drops[0].why, /not in the registry/);
  assert.equal(nearest('wool hat', reg.get('wear').args.item.values, labels), 'wool_hat');
  assert.equal(nearest('swng', reg.get('thing').args.thing.values, labels), 'swing');
});

test('validator: what she wears now -> another of that slot; not possible now -> dropped (or kept as later)', () => {
  let v = validateReply({ actions: [{ intent: 'wear', args: 'item=straw_hat' }], say: 'x' }, view('hat'));
  assert.equal(v.actions[0].args.item, 'other_hat');
  v = validateReply({ actions: [{ intent: 'wear', args: 'item=off_hat' }], say: 'x' }, view('day'));
  assert.equal(v.actions.length, 0); // (nothing on her head)
  v = validateReply({ actions: [{ intent: 'farm', args: 'animal=cow' }], say: 'x' }, view('night'));
  assert.equal(v.actions.length, 0); assert.match(v.drops[0].notNow, /asleep/);
  v = validateReply({ actions: [{ intent: 'farm', args: 'animal=cow', later: 'atClock=07:00' }], say: 'x' }, view('night'));
  assert.deepEqual(v.actions[0].later, { atClock: '07:00' });
  v = validateReply({ actions: [{ intent: 'dance', args: 'dance=disco' }], say: 'x' }, view('danced'));
  assert.equal(v.actions.length, 0);
  v = validateReply({ actions: [{ intent: 'job', args: 'job=walk' }], say: 'x' }, view('night'));
  assert.equal(v.actions.length, 0); assert.match(v.drops[0].why, /not at this hour/);
});

test('validator: targets only among the visitors here; at most 3 actions; no duplicates; cancel first', () => {
  let v = validateReply({ actions: [{ intent: 'visitor', args: 'cmd=hug; target=mai' }], say: 'x' }, view('visitors'));
  assert.equal(v.actions[0].args.target, 'Mai');
  v = validateReply({ actions: [{ intent: 'visitor', args: 'cmd=hug; target=Lan' }], say: 'x' }, view('visitors'));
  assert.equal(v.actions.length, 0);
  v = validateReply({ actions: [{ intent: 'visitor', args: 'cmd=hug' }], say: 'x' }, view('day'));
  assert.equal(v.actions.length, 0);
  v = validateReply({ actions: [{ intent: 'dance', args: '' }, { intent: 'dance', args: '' }, { intent: 'sing', args: '' }, { intent: 'story', args: '' }, { intent: 'cancel', args: '' }] }, view());
  assert.deepEqual(v.actions.map((a) => a.intent), ['dance', 'sing', 'story']);
  v = validateReply({ actions: [{ intent: 'dance', args: '' }, { intent: 'cancel', args: '' }] }, view());
  assert.equal(v.actions[0].intent, 'cancel');
  assert.equal(checkAction({ intent: 'name_animal', args: 'animal=cat; name=địt' }, view()).ok, false); // (a rude name: refused)
});

// ---------- on the brain ----------
function brainWith(replies, { mode = 'on', late = 0, error = null, cfg = {}, start = new Date('2026-12-21T03:00:00Z').getTime() } = {}) {
  class Fake extends MockMind {
    constructor(c) { super(c); this.kind = 'claude'; this.inputs = []; }
    async intent(input) {
      this.inputs.push(input);
      if (error) return { error, model: input.model, ms: 10 };
      const r = replies.shift();
      if (late) await new Promise((ok) => { setTimeout(ok, late); });
      return { data: r, usage: { input_tokens: 600, output_tokens: 90, cache_read_input_tokens: 6000 }, model: input.model, ms: 1500 };
    }
    async direct() { return { error: 'test: no director' }; }
  }
  return makeSim({ layer: 'bt', mind: (c) => new Fake(c), cfgOverrides: { intent: { mode, ...cfg }, live: { enabled: true } }, start });
}
const said = (sim, t0) => sim.cmds(t0).filter((c) => c.op === 'say').map((c) => c.text);
const ops = (sim, t0, op) => sim.cmds(t0).filter((c) => c.op === op);
const tick = () => new Promise((ok) => { setImmediate(ok); });
async function line(sim, who, text, ms = 15000) { sim.chat(who, text); await tick(); await sim.advance(ms); }

test('flow: "Đồ khác đi" -> one call, a different outfit on camera, the model\'s words', async () => {
  const sim = brainWith([{ actions: [{ intent: 'wear', args: 'item=other_outfit', later: '' }], say: 'Okela Kiennd, Nana thay bộ khác liền nè!', lang: 'vi', to: 'Kiennd', ask_back: '' }]);
  await sim.start(); await sim.advance(20000);
  const t0 = sim.now(); await line(sim, 'Kiennd', 'Đồ khác đi', 25000);
  assert.equal(sim.brain.mind.inputs.length, 1);
  assert.ok(ops(sim, t0, 'wear').some((c) => c.slot === 'outfit' && c.item), JSON.stringify(sim.cmds(t0)));
  assert.ok(said(sim, t0).includes('Okela Kiennd, Nana thay bộ khác liền nè!'), said(sim, t0).join(' | '));
  const h = sim.brain.bt.intent.health();
  assert.equal(h.hits, 1); assert.ok(h.usdPerLine > 0); assert.equal(h.fallbacks, 0);
});

test('flow: two actions in order; a dance a moment ago -> the route\'s own "later" words, never the model\'s promise', async () => {
  const sim = brainWith([
    { actions: [{ intent: 'wear', args: 'item=other_hat', later: '' }, { intent: 'dance', args: 'dance=any', later: '' }], say: 'Đổi nón rồi múa nè Bin!', lang: 'vi', to: '', ask_back: '' },
    { actions: [{ intent: 'dance', args: 'dance=disco', later: '' }], say: 'Múa disco liền nè!', lang: 'vi', to: '', ask_back: '' },
  ]);
  await sim.start(); await sim.advance(20000);
  let t0 = sim.now(); await line(sim, 'Bin', 'đổi nón rồi múa đi', 60000);
  assert.ok(ops(sim, t0, 'wear').some((c) => c.slot === 'hat'));
  assert.ok(ops(sim, t0, 'dance').length >= 2, 'the twirl of the change + the dance');
  t0 = sim.now(); await line(sim, 'Mai', 'múa disco đi', 15000);
  const s = said(sim, t0);
  assert.ok(!s.includes('Múa disco liền nè!'), s.join(' | '));
  assert.ok(s.length >= 1);
});

test('flow: later atMin -> queued, done when due (checked again); cancel removes it', async () => {
  const sim = brainWith([
    { actions: [{ intent: 'dance', args: 'dance=chicken', later: 'atMin=2' }], say: 'Hai phút nữa Nana múa nha!', lang: 'vi', to: '', ask_back: '' },
    { actions: [{ intent: 'sing', args: '', later: 'atMin=3' }], say: 'Ba phút nữa Nana hát nha', lang: 'vi', to: '', ask_back: '' },
    { actions: [{ intent: 'cancel', args: '', later: '' }], say: 'Okela, Nana bỏ nha', lang: 'vi', to: '', ask_back: '' },
  ]);
  await sim.start(); await sim.advance(20000);
  const t0 = sim.now(); await line(sim, 'Bin', '2 phút nữa múa điệu gà nha', 5000);
  const I = sim.brain.bt.intent;
  assert.equal(I.later.length, 1);
  assert.equal(ops(sim, t0, 'dance').length, 0);
  await sim.advance(150000);
  assert.ok(ops(sim, t0, 'dance').some((c) => c.dance === 'chicken'), JSON.stringify(ops(sim, t0, 'dance')));
  assert.equal(I.stats.laterRun, 1);
  await line(sim, 'Mai', '3 phút nữa hát nha', 5000);
  assert.equal(I.later.length, 1);
  await line(sim, 'Mai', 'thôi khỏi', 5000);
  assert.equal(I.later.length, 0);
  assert.equal(I.stats.cancels, 1);
});

test('flow: two viewers on the same slot within 30 s: first come; the second hears who asked first', async () => {
  const sim = brainWith([
    { actions: [{ intent: 'wear', args: 'item=straw_hat', later: '' }], say: 'Mũ rơm nè Bin!', lang: 'vi', to: '', ask_back: '' },
    { actions: [{ intent: 'wear', args: 'item=wool_hat', later: '' }], say: 'Mũ len nè Mai!', lang: 'vi', to: '', ask_back: '' },
  ]);
  await sim.start(); await sim.advance(20000);
  const t0 = sim.now(); await line(sim, 'Bin', 'đội mũ rơm đi', 8000);
  await line(sim, 'Mai', 'đội mũ len đi', 8000);
  const s = said(sim, t0);
  assert.ok(!s.includes('Mũ len nè Mai!'));
  assert.ok(s.some((x) => /Bin/.test(x) && /trước/.test(x)), s.join(' | '));
  assert.equal(sim.brain.bt.intent.stats.conflicts, 1);
});

test('flow: the API fails -> the old dictionary routes (no model), the flag off -> no call at all', async () => {
  let sim = brainWith([], { error: 'api error 500' });
  await sim.start(); await sim.advance(20000);
  let t0 = sim.now(); await line(sim, 'Bin', 'đổi nón đi', 25000);
  assert.ok(ops(sim, t0, 'wear').some((c) => c.slot === 'hat'), 'the dictionary still changed the hat');
  assert.equal(sim.brain.bt.intent.stats.fallbacks, 1);
  sim = brainWith([], { mode: 'off' });
  await sim.start(); await sim.advance(20000);
  t0 = sim.now(); await line(sim, 'Bin', 'đổi nón đi', 25000);
  assert.equal(sim.brain.mind.inputs.length, 0);
  assert.ok(ops(sim, t0, 'wear').some((c) => c.slot === 'hat'));
});

test('flow: too slow (> maxSec) -> the dictionary answers, the late answer is dropped', async () => {
  const sim = brainWith([{ actions: [{ intent: 'dance', args: 'dance=any', later: '' }], say: 'Múa nè!', lang: 'vi', to: '', ask_back: '' }], { late: 200, cfg: { maxSec: 0.5 } });
  await sim.start(); await sim.advance(20000);
  const t0 = sim.now(); sim.chat('Bin', 'Bin đây, mấy giờ rồi Nana'); await sim.advance(3000); await new Promise((ok) => { setTimeout(ok, 300); }); await sim.advance(5000);
  const I = sim.brain.bt.intent;
  assert.equal(I.stats.late, 1); assert.equal(I.stats.fallbacks, 1);
  assert.ok(!said(sim, t0).includes('Múa nè!'));
});

test('flow: the hour\'s cost cap -> no call (the dictionary) until the next hour', async () => {
  const sim = brainWith([], { cfg: { usdPerHour: 0 } });
  await sim.start(); await sim.advance(20000);
  await line(sim, 'Bin', 'đổi nón đi', 5000);
  assert.equal(sim.brain.mind.inputs.length, 0);
  assert.equal(sim.brain.bt.intent.stats.capped, 1);
});

test('flow: the say is filtered: an English viewer never gets Vietnamese, a garment she lacks is never named', async () => {
  const sim = brainWith([
    { actions: [], say: 'Chào bạn nha!', lang: 'en', to: '', ask_back: '' },
    { actions: [], say: 'Nana mặc đồ ngủ rồi nè', lang: 'vi', to: '', ask_back: '' },
  ]);
  await sim.start(); await sim.advance(20000);
  let t0 = sim.now(); await line(sim, 'Tom', 'hello nana how are you', 8000);
  assert.ok(!said(sim, t0).some((x) => /Chào bạn/.test(x)));
  t0 = sim.now(); await line(sim, 'Bin', 'nana mặc gì vậy', 8000);
  assert.ok(!said(sim, t0).some((x) => /đồ ngủ/.test(x)));
});

test('the promise-catcher is off behind the flag (promises come only as later actions)', async () => {
  const sim = brainWith([]);
  await sim.start(); await sim.advance(20000);
  assert.equal(sim.brain.bt.intent.enabled(), true);
  assert.equal(sim.brain.bt.promised.length, 0);
});

// ---------- going somewhere (places.js GO_PLACES), the rain (dev 21/12: "mặc áo mưa ra vườn đi" only changed her clothes) ----------
test('validator: go = a place of the home; unknown dropped, a thing\'s name goes to the thing, rain is fine, a thunderstorm is not', () => {
  const go = (place, scene = 'day', extra = {}) => validateReply({ actions: [{ intent: 'go', args: `place=${place}`, later: '' }], say: 'x', lang: 'vi' }, view(scene, extra));
  for (const [raw, id] of [['garden', 'garden'], ['pond', 'pond'], ['the pond', 'pond'], ['trong nhà', 'house'], ['sân', 'yard']]) assert.deepEqual(go(raw).actions[0]?.args, { place: id }, raw);
  assert.deepEqual([go('well').actions[0].intent, go('well').actions[0].args.thing], ['thing', 'well']);
  assert.equal(go('siêu thị').actions.length, 0);
  assert.equal(go('garden', 'rain').actions[0].args.place, 'garden');
  assert.equal(go('garden', 'night').actions[0].args.place, 'garden'); // (asked by a viewer: any hour she is awake)
  const s = go('garden', 'rain', { storm: true }); assert.equal(s.actions.length, 0); assert.match(s.drops[0].notNow, /thunderstorm/);
  assert.equal(go('house', 'rain', { storm: true }).actions.length, 1);
  assert.equal(go('hill', 'day', { places: ['garden', 'house'] }).actions.length, 0); // (a page without that place)
  assert.equal(go('garden', 'day', { asleep: true }).actions.length, 0);
  assert.deepEqual(JSON.parse(availText(reg, { ...sceneOf('rain'), storm: true })).placesNotNow.includes('house'), false);
});

test('validator: a job in the raincoat can be asked in the rain, the other outdoor jobs cannot', () => {
  const job = (id, scene) => validateReply({ actions: [{ intent: 'job', args: `job=${id}`, later: '' }], say: 'x' }, view(scene));
  assert.equal(job('rain-round', 'rain').actions.length, 1);
  assert.equal(job('rain-round', 'day').actions.length, 0);
  assert.equal(job('walk', 'rain').actions.length, 0);
});

const RAINY = { actions: [{ intent: 'wear', args: 'item=raincoat', later: '' }, { intent: 'go', args: 'place=garden', later: '' }], say: 'Mặc áo mưa ra vườn liền nè Bin!', lang: 'vi', to: 'Bin', ask_back: '' };
test('flow: "mặc áo mưa ra vườn đi" in the rain -> the raincoat, then the rain job in the garden', async () => {
  const sim = brainWith([RAINY]);
  sim.weather = 'rain';
  await sim.start(); await sim.advance(20000);
  const t0 = sim.now(); await line(sim, 'Bin', 'mặc áo mưa ra vườn đi', 1000);
  const L = sim.brain.bt;
  await sim.advance(8 * 60e3, () => L.job?.tree === 'rainout');
  assert.equal(L.job?.tree, 'rainout', L.job?.id); assert.equal(L.job.requestedBy, 'Bin');
  assert.ok(ops(sim, t0, 'wear').some((c) => c.item === 'raincoat'));
  await sim.advance(60e3);
  assert.equal(L.wear.current().outfit, 'raincoat');
  assert.ok(said(sim, t0).includes(RAINY.say), said(sim, t0).join(' | '));
});

test('flow: "ra ao chơi" -> she walks there and is busy a while; in the rain with the raincoat on, off again after', async () => {
  for (const weather of ['clear', 'rain']) {
    const sim = brainWith([{ actions: [{ intent: 'go', args: 'place=pond', later: '' }], say: 'Ra ao liền nè!', lang: 'vi', to: '', ask_back: '' }]);
    sim.weather = weather;
    await sim.start(); await sim.advance(20000);
    const L = sim.brain.bt; if (/^(cook|bake)$/.test(L.job?.tree)) L.endJob('test');
    const t0 = sim.now(); let coat = false;
    await line(sim, 'Bin', 'ra ao chơi', 1000);
    await sim.advance(120e3, () => { coat ||= sim.spot === 'pond' && L.wear.current().outfit === 'raincoat'; return false; });
    const c = sim.cmds(t0); const at = c.findIndex((x) => x.op === 'goto' && x.spot === 'pond');
    assert.ok(at >= 0, `${weather}: ${JSON.stringify(c.map((x) => x.spot || x.op))}`);
    assert.ok(c.slice(at).filter((x) => x.op === 'act').length >= 3);
    assert.equal(coat, weather === 'rain', weather);
    if (weather === 'rain' && !L.job?.rainGear) assert.notEqual(L.wear.current().outfit, 'raincoat');
  }
});

test('the dictionary (no model): a line that only sends her somewhere; other lines are not taken', () => {
  for (const [t, id] of [['ra vườn đi', 'garden'], ['Nana ơi ra ao chơi', 'pond'], ['vào nhà đi', 'house'], ['vô nhà nha nana', 'house'], ['go to the pond', 'pond'], ['go outside please', 'yard'], ['ra sân chơi đi', 'yard']]) assert.equal(goAsk(t), id, t);
  for (const t of ['nhà có gì', 'ra vườn tưới cây đi', 'Nana ra vườn chưa', 'về nhà mình đi', 'đi bơi đi', 'ao sâu ko']) assert.equal(goAsk(t), null, t);
});

test('flow: "ra vườn đi" with the stove on -> after the dish, and she says so (not the model\'s "right now")', async () => {
  const sim = brainWith([{ actions: [{ intent: 'go', args: 'place=garden', later: '' }], say: 'Nana ra vườn liền nè!', lang: 'vi', to: '', ask_back: '' }]);
  await sim.start(); await sim.advance(20000);
  const L = sim.brain.bt; const e = L.jobs.find((j) => j.tree === 'cook');
  L.endJob('test'); L.decision.ready = L.codeDecision([{ id: e.id, score: 1 }], null);
  await sim.advance(30000, () => L.job?.tree === 'cook'); assert.equal(L.job?.tree, 'cook');
  const t0 = sim.now(); await line(sim, 'Bin', 'ra vườn đi', 12000);
  const s = said(sim, t0); assert.ok(!s.includes('Nana ra vườn liền nè!'), s.join(' | ')); assert.ok(s.length >= 1);
  assert.equal(L.side.request[0]?.afterJob, L.job);
});

test('flow: an answer and a question back in one reply: both are said (TEST 21/12: only the question came); no answer: the question alone', async () => {
  for (const [say, ask, want] of [['I know seven songs so far.', 'Want to hear one?', 'I know seven songs so far. Want to hear one?'], ['', 'Which one do you mean?', 'Which one do you mean?'], ['x'.repeat(8) + ' is long '.repeat(14), 'And a question that does not fit any more?', null]]) {
    const sim = brainWith([{ actions: [], say, lang: 'en', to: '', ask_back: ask }]); await sim.start(); await sim.advance(20000);
    const t0 = sim.now(); await line(sim, 'Bin', 'so what do you know about all of this, tell me', 6000); const s = said(sim, t0).join(' | ');
    if (want) assert.ok(s.includes(want), s); else assert.ok(!s.includes(ask), s);
  }
});
