// (donate, docs/DONATE-NOP.md) a donation makes Nana perform: the amount in VND by the rate table, the tiers, the tags of
// the message, the "forgot to thank" gag (its rate, never huge / tiny), the queue (small ones merged, medium and up alone,
// the chat first), the records (count, top fan) and the diary, the page's ops, the fake donate box of the owner's page, safety.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { makeSim } from '../src/scene/sim.js';
import { parseAmount, formatAmount } from '../src/bt/live/donate.js';
import { makeCmd, parseTabMessage, CMD_OPS, OPTIONAL_OPS } from '../src/protocol.js';
import { testPageHandler } from '../src/server.js';

const VN = (d, h, mi = 0) => Date.UTC(2027, 0, d, h - 7, mi);
const mk = async (h = 15, over = {}) => { const sim = makeSim({ layer: 'bt', seed: 5, start: VN(6, h), cfgOverrides: { live: { enabled: true }, donate: { enabled: true }, ...over } }); await sim.start(); await sim.advance(30e3); return sim; };
const donate = (sim, from, amount, currency = null, text = '') => sim.send({ t: 'event', kind: 'donate', from, amount, currency, text, src: 'dev' });
const SHOW_OPS = ['fx', 'dance', 'wear', 'pet_slap'];

test('amounts: parsed from numbers and strings, turned into VND by the rate table, capped; said back in the donor\'s currency', async () => {
  assert.deepEqual(parseAmount('20.000đ'), { value: 20000, currency: 'VND' });
  assert.deepEqual(parseAmount('50k'), { value: 50000, currency: 'VND' });
  assert.deepEqual(parseAmount('$2.5'), { value: 2.5, currency: 'USD' });
  assert.deepEqual(parseAmount('2,50 €'), { value: 2.5, currency: 'EUR' });
  assert.deepEqual(parseAmount('3 sgd'), { value: 3, currency: 'SGD' });
  assert.deepEqual(parseAmount('1,000', 'JPY'), { value: 1000, currency: 'JPY' });
  assert.equal(parseAmount('abc'), null);
  assert.equal(formatAmount(50000, 'VND', 'vi'), '50.000 đồng');
  assert.equal(formatAmount(50000, 'VND', 'en'), '50,000 VND');
  assert.equal(formatAmount(2, 'USD', 'en', { USD: '$' }), '$2');
  assert.equal(formatAmount(2.5, 'EUR', 'vi', { EUR: '€' }), '€2.50');
  const sim = await mk();
  const D = sim.brain.bt.live.donate;
  assert.equal(D.normalise(3, 'USD').vnd, 3 * D.D.rates.USD);
  assert.equal(D.normalise(1000, 'JPY').vnd, 1000 * D.D.rates.JPY);
  assert.equal(D.normalise(-5, 'USD'), null, 'negative');
  assert.equal(D.normalise(5, 'XYZ'), null, 'unknown currency');
  assert.equal(D.normalise(Number.NaN, 'VND'), null);
  const big = D.normalise(1e12, 'VND');
  assert.ok(big.capped && big.vnd === D.D.maxVnd, 'capped');
  // the tiers (bt-donate.json: small 10.000, medium 50.000, large 200.000, huge 500.000)
  for (const [vnd, t] of [[5000, 'tiny'], [10000, 'small'], [49999, 'small'], [50000, 'medium'], [199999, 'medium'], [200000, 'large'], [500000, 'huge'], [9e9, 'huge']]) assert.equal(D.tierOf(vnd), t, `${vnd}`);
  // a parsed event (protocol): the amount stays a number, the currency 3 letters, src known
  const p = parseTabMessage({ t: 'event', kind: 'donate', from: 'Tom', amount: 2, currency: 'usd', text: 'hi', src: 'kofi' });
  assert.deepEqual([p.msg.amount, p.msg.currency, p.msg.src], [2, 'USD', 'kofi']);
  assert.equal(parseTabMessage({ t: 'event', kind: 'donate', from: 'X', amount: '20.000đ', src: 'evil' }).msg.src, 'dev');
});

test('tags: only in the message, only for large and huge: #hat #scarf #outfit, #dance [name], #cook <dish> (checked)', async () => {
  const sim = await mk();
  const D = sim.brain.bt.live.donate;
  assert.deepEqual(D.parseTags('tặng Nana #scarf xanh #dance robot'), { scarf: 'blue', dance: 'disco' });
  assert.deepEqual(D.parseTags('#hat len'), { hat: 'wool' });
  assert.deepEqual(D.parseTags('#outfit khăn đỏ'), { scarf: 'red' });
  assert.deepEqual(D.parseTags('#dance'), { danceAny: true });
  assert.deepEqual(D.parseTags('#cook canh chua'), { cook: 'canh chua' });
  assert.deepEqual(D.parseTags('#cook http://x.com'), {}, 'a link is no dish');
  assert.deepEqual(D.parseTags('#cook fuck'), {}, 'a rude word is no dish');
  assert.deepEqual(D.parseTags('no tags here'), {});
  const it = D.onDonate({ from: 'Bin #cook pho', amount: 300000, currency: 'VND', text: 'yêu Nana' }, sim.now());
  assert.deepEqual(it.tags, {}, 'the name is never read for tags');
  const med = D.onDonate({ from: 'Lan', amount: 60000, currency: 'VND', text: '#dance robot' }, sim.now());
  assert.deepEqual(med.tags, {}, 'medium: no choice');
  const big = D.onDonate({ from: 'Mai', amount: 250000, currency: 'VND', text: '#scarf hong' }, sim.now());
  assert.deepEqual(big.tags, { scarf: 'pink' });
});

test('the "forgot to thank" gag: about 1 in 8, never for huge or tiny; its show: busy, pet_slap, a jump, the double thanks, an extra dance', async () => {
  const sim = await mk();
  const D = sim.brain.bt.live.donate;
  let n = 0; const N = 800;
  for (let i = 0; i < N; i += 1) if (D.onDonate({ from: `V${i % 30}`, amount: 60000, currency: 'VND' }, sim.now()).gag) n += 1;
  assert.ok(n > N / 8 * 0.6 && n < N / 8 * 1.4, `${n} of ${N}`);
  for (let i = 0; i < 200; i += 1) assert.ok(!D.onDonate({ from: 'Rich', amount: 900000, currency: 'VND' }, sim.now()).gag, 'never huge');
  for (let i = 0; i < 200; i += 1) assert.ok(!D.onDonate({ from: 'Coin', amount: 1000, currency: 'VND' }, sim.now()).gag, 'never tiny');
  D.queue = [];
  // the gag played
  D.D.gagChance = 1;
  const t0 = sim.now();
  donate(sim, 'Tom', 3, 'USD', 'love you');
  await sim.advance(90e3, () => D.stats.gags > 0 && !D.cur);
  const c = sim.cmds(t0);
  const slap = c.find((x) => x.op === 'pet_slap');
  assert.ok(slap && slap.target === 'nana' && slap.by.includes('cat') && slap.by.includes('dog'), 'the cat and the dog slap her');
  const shock = c.find((x) => x.op === 'act' && x.name === 'life_shock');
  assert.ok(shock && shock.at >= slap.at, 'she jumps after the slap');
  assert.ok(c.some((x) => x.op === 'say' && /Tom/.test(x.en || '') && /sorry|forgot|double|Ouch|Ow/i.test(x.en || '')), 'the sorry line');
  assert.equal(c.filter((x) => x.op === 'dance').length, 2, 'the tier dance and the extra one');
});

test('the queue: small ones close together merge into one line with the names; medium and up get their own show; the chat first', async () => {
  const sim = await mk();
  const L = sim.brain.bt; const D = L.live.donate;
  D.D.gagChance = 0;
  const t0 = sim.now();
  donate(sim, 'Bin', 20000, 'VND'); await sim.advance(1000);
  donate(sim, 'Lan', '15.000đ'); await sim.advance(1000);
  donate(sim, 'Tom', 3, 'USD', 'love you'); await sim.advance(1000);
  donate(sim, 'Mây', 12000, 'VND');
  await sim.advance(4 * 60e3, () => !D.queue.length && !D.cur);
  assert.equal(D.stats.merged, 1, 'one merged line');
  const says = sim.cmds(t0).filter((x) => x.op === 'say').map((x) => x.text);
  assert.ok(says.some((x) => /Bin/.test(x) && /Lan/.test(x) && /Mây/.test(x)), `one line with the three names: ${says.join(' | ')}`);
  assert.ok(says.some((x) => /Tom/.test(x) && /\$3/.test(x)), 'Tom alone, his amount in dollars');
  assert.ok(!says.some((x) => /love you/.test(x)), 'the message is never said');
  assert.equal(sim.cmds(t0).filter((x) => x.op === 'dance').length, 1, 'the medium dance');
  // a viewer's question first: the show waits for her answer
  const t1 = sim.now();
  sim.chat('Kha', 'Nana ơi hôm nay nấu gì vậy?');
  donate(sim, 'Mai', 80000, 'VND');
  await sim.advance(60e3, () => !D.queue.length && !D.cur);
  const c = sim.cmds(t1);
  const ans = c.find((x) => x.op === 'say' && (x.reply || /Kha/.test(x.text))); // her answer to Kha (a reply, or a light line naming Kha)
  const show = c.find((x) => x.op === 'say' && /Mai/.test(x.text));
  assert.ok(ans && show && ans.at <= show.at, 'the answer to the chat first');
});

test('records and diary: the donations count, the top fan by total VND (kept), tonight\'s diary names the donors (5 at most)', async () => {
  const sim = await mk();
  const L = sim.brain.bt; const D = L.live.donate; const R = L.live.records;
  const n0 = R.value('donations');
  for (const [w, a, c] of [['Bin', 20000, 'VND'], ['Tom', 3, 'USD'], ['Bin', 40000, 'VND'], ['An', 10000, 'VND'], ['Bo', 10000, 'VND'], ['Ce', 10000, 'VND'], ['Di', 10000, 'VND']]) D.onDonate({ from: w, amount: a, currency: c }, sim.now());
  assert.equal(R.value('donations') - n0, 7);
  assert.deepEqual([R.top('topFan').display, R.top('topFan').total], ['Tom', 75000]);
  D.onDonate({ from: 'Bin', amount: 20000, currency: 'VND' }, sim.now());
  assert.deepEqual([R.top('topFan').display, R.top('topFan').total], ['Bin', 80000], 'Bin overtakes with 80.000');
  const lines = L.live.diary.build(sim.now());
  const named = ['Bin', 'Tom', 'An', 'Bo', 'Ce', 'Di'].filter((n) => lines.some((l) => new RegExp(`\\b${n}\\b`).test(l.vi)));
  assert.ok(named.length >= 4 && named.length <= 5, `${named.join(' ')}: ${lines.map((l) => l.vi).join(' / ')}`);
  assert.ok(lines.some((l) => /ủng hộ|quà/.test(l.vi) && /gift/i.test(l.en)), 'the donors line');
});

test('safety: a rude or private name is not said (she says "bạn"); a rude message is never read; asleep: a whisper, the show after', async () => {
  const sim = await mk();
  const D = sim.brain.bt.live.donate;
  assert.equal(D.onDonate({ from: 'fuck you', amount: 20000, currency: 'VND' }, sim.now()).who, 'bạn');
  assert.equal(D.onDonate({ from: '0912345678', amount: 20000, currency: 'VND' }, sim.now()).who, 'bạn');
  assert.equal(D.onDonate({ from: 'www.spam.com', amount: 20000, currency: 'VND' }, sim.now()).who, 'bạn');
  const it = D.onDonate({ from: 'Ba', amount: 300000, currency: 'VND', text: 'đéo #cook canh chua' }, sim.now());
  assert.deepEqual(it.tags, {}, 'a message with a rude word: no tag read');
  D.queue = [];
  const night = makeSim({ layer: 'bt', seed: 5, start: VN(6, 23, 50), cfgOverrides: { live: { enabled: true }, donate: { enabled: true } } });
  await night.start();
  await night.advance(20 * 60e3, () => night.brain.bt.asleep());
  assert.ok(night.brain.bt.asleep());
  const t0 = night.now();
  donate(night, 'Bin', 60000, 'VND');
  await night.advance(5000);
  assert.ok(night.cmds(t0).some((x) => x.op === 'say' && /thì thầm/.test(x.text)), 'a whisper');
  assert.ok(!night.cmds(t0).some((x) => x.op === 'dance'), 'no show while asleep');
  await night.advance(45 * 60e3, () => night.cmds(t0).some((x) => x.op === 'dance'));
  assert.ok(night.cmds(t0).some((x) => x.op === 'dance'), 'the show once awake');
});

test('the page ops: fx / dance / wear / pet_slap (optional for an old page, values cleaned); a large gift with tags and a huge one', async () => {
  for (const op of ['fx', 'dance', 'pet_slap', 'wear']) assert.ok(CMD_OPS.includes(op) && OPTIONAL_OPS.includes(op), op);
  assert.deepEqual((({ kind, sec }) => ({ kind, sec }))(makeCmd('fx', { kind: 'fireworks', sec: 99 })), { kind: 'fireworks', sec: 10 });
  assert.equal(makeCmd('fx', { kind: 'bomb' }).kind, 'hearts');
  const d = makeCmd('dance', { id: 'party<script>', sec: 12, with: ['dog', 'cat', 'tiger'] });
  assert.deepEqual([d.dance, d.sec, d.with], ['partyscript', 12, ['dog', 'cat']]);
  assert.deepEqual(makeCmd('pet_slap', { by: ['tiger'] }).by, ['cat', 'dog']);
  const sim = await mk();
  const L = sim.brain.bt; const D = L.live.donate;
  D.D.gagChance = 0;
  const t0 = sim.now();
  donate(sim, 'Mai', '250k', null, 'tặng Nana #scarf xanh #dance robot #cook canh chua');
  await sim.advance(2 * 60e3, () => !D.queue.length && !D.cur);
  let c = sim.cmds(t0);
  assert.ok(c.some((x) => x.op === 'wear' && x.item === 'scarf_blue'), 'the blue scarf (the same wear op as the weather outfit; one scarf a colour)');
  assert.ok(c.some((x) => x.op === 'dance' && x.dance === 'disco'), 'the robot dance is the page\'s disco');
  assert.ok(c.some((x) => x.op === 'fx' && x.kind === 'sparkles'));
  assert.ok(L.job?.requestedBy === 'Mai' || L.decision.ready?.requestedBy === 'Mai' || L.history.rows.some((r) => r.requestedBy === 'Mai'), 'the dish to cook next');
  const t1 = sim.now();
  donate(sim, 'Kha', 600000, 'VND', 'quẩy lên');
  await sim.advance(2 * 60e3, () => !D.queue.length && !D.cur);
  c = sim.cmds(t1);
  assert.ok(c.some((x) => x.op === 'fx' && x.kind === 'fireworks'), 'fireworks');
  assert.ok(c.some((x) => x.op === 'dance' && x.with?.includes('dog') && x.with?.includes('cat')), 'a dance with the dog and the cat');
  assert.ok(c.some((x) => x.op === 'wear' && x.item === 'santa_hat'), 'the outfit change');
  assert.ok(c.some((x) => x.op === 'say' && /Kha/.test(x.en || '') && /fan/i.test(x.en || '')), 'the top fan');
  assert.ok(c.filter((x) => x.op === 'say').every((x) => x.en), 'every line has its English big line');
  assert.ok(SHOW_OPS.every((op) => sim.cmds(t0).every((x) => x.op !== op || x.t === 'cmd')));
});

test('the fake donate box of the owner\'s page: POST /donate -> a donate event (src dev); a bad amount 400; off by config -> 404', async () => {
  const sim = await mk();
  const D = sim.brain.bt.live.donate;
  const srv = http.createServer(testPageHandler({ brain: sim.brain }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const post = (body) => fetch(`${base}/donate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const page = await (await fetch(`${base}/`)).text();
    assert.ok(/id="df"/.test(page) && /\/donate/.test(page), 'the box on the page');
    const n0 = D.stats.got;
    assert.equal((await post({ from: 'Bin', amount: 50000, currency: 'VND', text: 'hi' })).status, 200);
    assert.equal(D.stats.got, n0 + 1);
    assert.equal(D.queue.at(-1).src, 'dev');
    assert.equal((await post({ from: 'Bin', amount: -3 })).status, 400);
    assert.equal((await post({ from: 'Bin', amount: 'lots' })).status, 400);
    sim.brain.cfg.donate = { enabled: true, fakeInput: false };
    assert.equal((await post({ from: 'Bin', amount: 5 })).status, 404);
  } finally { srv.close(); }
});

// ---- the master flag: config donate.enabled (default false) ----
const mkOff = async (h = 15) => { const sim = makeSim({ layer: 'bt', seed: 5, start: VN(6, h), cfgOverrides: { live: { enabled: true } } }); await sim.start(); await sim.advance(30e3); return sim; };
test('master flag off (the default): a donate event is ignored (no show, no feed line, no record), logged once', async () => {
  const sim = await mkOff();
  assert.equal(sim.brain.cfg.donate.enabled, false, 'off by default');
  const L = sim.brain.bt; const D = L.live.donate; const t0 = sim.now();
  const n0 = L.live.records.value('donations'); const g0 = D.stats.got;
  const logs = []; const log0 = L.log; L.log = (s) => { logs.push(s); log0(s); };
  donate(sim, 'Bin', 500000, 'VND', '#dance hi'); donate(sim, 'Tom', 3, 'USD');
  await sim.advance(60e3);
  assert.equal(D.stats.got, g0); assert.equal(D.queue.length, 0);
  assert.equal(L.live.records.value('donations'), n0);
  assert.ok(!sim.cmds(t0).some((x) => ['fx', 'dance', 'pet_slap'].includes(x.op) || /Bin|Tom|ủng hộ/.test(x.text || '')), 'no show');
  assert.ok(!sim.brain.feed.items.some((x) => /ủng hộ/.test(x.text)), 'not on the feed');
  assert.equal(logs.filter((s) => /donate events ignored/.test(s)).length, 1, 'logged once');
});
test('master flag off: the page has no donate box and POST /donate is 404', async () => {
  const sim = await mkOff();
  const srv = http.createServer(testPageHandler({ brain: sim.brain }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const page = await (await fetch(`${base}/`)).text();
    assert.ok(!/id="df"|id="dd"|Thử donate/.test(page) && /id="f"/.test(page), 'no box, the chat form stays');
    assert.equal((await fetch(`${base}/donate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: 'Bin', amount: 50000 }) })).status, 404);
  } finally { srv.close(); }
});
test('master flag off: records stay but are never spoken; the diary has no donors; a 24 h sim says nothing of donating', async () => {
  const sim = await mkOff(7);
  const L = sim.brain.bt; const R = L.live.records;
  R.inc('donations', 30); R.addTotal('topFan', 'Bin', 900000); // data from an earlier run
  L.live.diary.onJournal({ kind: 'donate', who: 'Bin' });
  const lines = L.live.diary.build(sim.now());
  assert.ok(!lines.some((l) => /Bin|ủng hộ|quà|gift/i.test(l.vi + l.en)), 'diary without donors');
  assert.equal(R.queue.length, 0, 'no milestone line queued'); assert.equal(R.cite(0), null);
  const t0 = sim.now();
  for (let i = 0; i < 24; i++) await sim.advance(3600e3);
  const said = sim.cmds(t0).filter((x) => x.op === 'say').map((x) => `${x.text || ''} ${x.en || ''}`);
  assert.ok(said.length > 10, 'she talked');
  assert.ok(!said.some((s) => /donat|ủng hộ|top fan|fan cứng|Bin\b|quà tặng|gifts? from/i.test(s)), `no donate words: ${said.filter((s) => /donat|ủng hộ|fan|gift/i.test(s)).join(' | ')}`);
  assert.equal(R.value('donations'), 30, 'the records stay');
  // flag on: the same records are spoken again
  sim.brain.cfg.donate.enabled = true;
  assert.ok(L.live.donateOn()); assert.ok(R.cite(0) !== undefined && !R.hidden('donations'));
});
