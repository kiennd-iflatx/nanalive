// Viewer flags (docs/COMMANDS.md "!flag"): the parser (codes, names en / vi with and without accents, the emoji, small typos,
// junk, ambiguous words ask back), the chat command with visitors OFF and ON, memory across a restart, the change cooldown,
// the welcome line (≥ 8 variations, en + vi, none in a busy chat), the intent route ("I'm from Brazil", never a guess).
// No network, no model call (the intent test uses a fake mind).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolveCountry, flagEmoji, countryName, loadCountries } from '../src/bt/countries.js';
import { makeSim } from '../src/scene/sim.js';
import { MockMind } from '../src/mind/mock.js';
import { Flags } from '../src/bt/live/flags.js';
import { parseSpots } from '../src/bt/live/visitors.js';
import { registryData, buildRegistry } from '../src/bt/intent/registry.js';
import { validateReply, labelsOf } from '../src/bt/intent/validate.js';
import { makeCmd } from '../src/protocol.js';

const code = (x) => { const r = resolveCountry(x); return r.kind === 'ok' ? r.code : r.kind === 'ask' ? `ask:${r.codes.join(',')}` : r.kind; };

test('data: ISO 3166-1 alpha-2 only, en + vi on each, the emoji from the code', () => {
  const D = loadCountries();
  assert.equal(D.list.length, 249);
  for (const x of D.list) { assert.match(x.c, /^[A-Z]{2}$/); assert.ok(x.en && x.vi, x.c); assert.equal([...flagEmoji(x.c)].length, 2, x.c); }
  for (const c of ['VN', 'JP', 'BR', 'GB', 'KR', 'KP', 'US']) assert.ok(D.byCode.has(c), c);
  for (const c of ['EU', 'UN', 'XK', 'UK', 'SU', 'YU']) assert.ok(!D.byCode.has(c), `${c} is not an ISO country`);
  assert.equal(flagEmoji('JP'), '🇯🇵'); assert.equal(flagEmoji('xx'), '');
  assert.equal(countryName('JP', 'vi'), 'Nhật Bản'); assert.equal(countryName('BR', 'en'), 'Brazil');
});

test('parser: codes, English and Vietnamese names (accents or not), the emoji, aliases', () => {
  for (const [x, c] of [['vn', 'VN'], ['VN', 'VN'], ['jp', 'JP'], ['br', 'BR'], ['uk', 'GB'], ['gb', 'GB'], ['japan', 'JP'], ['Japan', 'JP'], ['south korea', 'KR'], ['usa', 'US'], ['united states', 'US'], ['US', 'US'],
    ['nhật bản', 'JP'], ['nhat ban', 'JP'], ['Hàn Quốc', 'KR'], ['han quoc', 'KR'], ['mỹ', 'US'], ['Việt Nam', 'VN'], ['viet nam', 'VN'], ['thái lan', 'TH'], ['germany', 'DE'], ['deutschland', 'DE'], ['hoa kỳ', 'US'], ['vương quốc anh', 'GB'], ['north korea', 'KP'], ['bắc hàn', 'KP'],
    ['🇯🇵', 'JP'], ['🇧🇷', 'BR'], ['🇻🇳 vietnam', 'VN'], ['from japan', 'JP'], ['the usa', 'US'], ['  Brazil! ', 'BR'], [':flag_fr:', 'FR'], ['türkiye', 'TR'], ['áo', 'AT'], ['niger', 'NE'], ['nigeria', 'NG']]) assert.equal(code(x), c, x);
});

test('parser: off words', () => { for (const x of ['off', 'none', 'clear', 'Remove', 'xóa', 'reset']) assert.equal(code(x), 'off', x); });

test('parser: a small typo only when ONE country is that close; junk and unknown are never a flag', () => {
  for (const [x, c] of [['jappan', 'JP'], ['sout korea', 'KR'], ['deutchland', 'DE'], ['brasill', 'BR'], ['vietnm', 'VN'], ['germnay', 'DE'], ['thailnad', 'TH']]) assert.equal(code(x), c, x);
  for (const x of ['', '   ', 'banana', 'xx', '🇽🇽', '🏳️', 'http://evil.example', 'my country is great', 'england', 'scotland', 'a'.repeat(80), 'hello world', 'nana', '12345', 'fuck', '<script>']) assert.equal(code(x), 'none', JSON.stringify(x));
  assert.equal(code('nigera'), 'none'); // (two close: niger / nigeria)
});

test('parser: ambiguous words ask back (korea, congo, guinea, "my", virgin islands)', () => {
  assert.equal(code('korea'), 'KR'); assert.equal(code('Korea'), 'KR'); assert.equal(code('north korea'), 'KP');
  assert.equal(code('congo'), 'ask:CD,CG');
  assert.match(code('guinea'), /^ask:GN,GW,GQ/);
  assert.equal(code('my'), 'ask:US,MY'); assert.equal(code('mỹ'), 'US');
  assert.equal(code('virgin islands'), 'ask:VG,VI');
  assert.equal(code('south korea'), 'KR'); assert.equal(code('papua new guinea'), 'PG');
});

// ---------- on the brain ----------
const START = new Date(2026, 11, 19, 9, 0).getTime();
const mk = (cfg = {}, visitors = false) => {
  const sim = makeSim({ layer: 'bt', start: START, cfgOverrides: { live: { enabled: true }, ...(visitors ? { visitors: { enabled: true } } : {}), ...cfg } });
  const L = sim.brain.bt; const F = L.live.flags;
  if (visitors) L.live.visitors.spots = function spots() { return this.spotCache || (this.spotCache = parseSpots(this.D.fallbackSpots), this.spotsFrom = 'fallback', this.spotCache); };
  const yt = (from, text, uid = `uid-${from}`) => sim.send({ t: 'event', kind: 'chat', from, text, src: 'youtube', uid });
  const said = (t0 = 0) => sim.cmds(t0).filter((c) => c.op === 'say' && c.reply);
  return { sim, L, F, yt, said };
};
const enters = (sim, t0 = 0) => sim.cmds(t0).filter((c) => c.op === 'visitor' && c.action === 'enter');

test('visitors OFF: "!flag vn" is stored and answered (a warm line with the country and the flag), no visitor op', async () => {
  const { sim, F, yt, said } = mk();
  await sim.start(); await sim.advance(5000);
  assert.equal(sim.brain.bt.live.visitorsOn(), false);
  yt('Bin', '!flag japan');
  await sim.advance(8000);
  assert.equal(F.get('youtube:uid-Bin'), 'JP');
  const s = said();
  assert.equal(s.length, 1, JSON.stringify(s));
  assert.match(s[0].text, /ようこそ、Bin/); assert.match(s[0].text, /🇯🇵/); assert.equal(s[0].lang, 'ja'); // (the flag's own language)
  assert.equal(sim.cmds().filter((c) => c.op === 'visitor').length, 0);
  assert.equal(sim.brain.bt.live.flags.health().set, 1);
});

test('the welcome is in the flag\'s language whatever the viewer wrote in; a country without its own line: English', async () => {
  const { sim, yt, said, L } = mk();
  await sim.start(); await sim.advance(5000);
  L.setViewerLang('Ann', 'en');
  yt('Ann', '!flag br');
  await sim.advance(8000);
  const s = said()[0];
  assert.ok(s, 'a line'); assert.match(s.text, /Que bom te ver, Ann/); assert.match(s.text, /🇧🇷/); assert.equal(s.lang, 'pt');
  yt('Zed', '!flag fiji'); await sim.advance(12000);
  assert.match(said()[1].text, /Fiji/); assert.equal(said()[1].lang, 'en');
});

test('the welcome bank: ≥ 8 variations, en + vi, every one with the country and no politics', () => {
  const D = JSON.parse(fs.readFileSync(new URL('../bt-flags.json', import.meta.url), 'utf8'));
  assert.ok(D.lines.set.length >= 8);
  for (const x of D.lines.set) { assert.ok(x.vi && x.en); assert.ok(x.vi.includes('{country}') || x.vi.includes('{flag}')); assert.ok(x.en.includes('{country}') || x.en.includes('{flag}')); assert.ok(!/war|border|conflict|president|chiến tranh|biên giới/i.test(x.en + x.vi)); }
  for (const k of ['usage', 'ask', 'off', 'change']) assert.ok(D.lines[k].length >= 3, k);
});

test('!flag alone / unknown country: one short how-to line, once in a while per viewer, never a flag', async () => {
  const { sim, F, yt, said } = mk();
  await sim.start(); await sim.advance(5000);
  yt('Bin', '!flag'); await sim.advance(8000);
  assert.equal(said().length, 1); assert.match(said()[0].text, /🌍/);
  yt('Bin', '!flag atlantis'); await sim.advance(8000);
  yt('Bin', '!flag'); await sim.advance(8000);
  assert.equal(said().length, 1, 'the second hint within 10 min is silent');
  assert.equal(F.get('youtube:uid-Bin'), null); assert.equal(F.size(), 0);
  yt('Mai', '!flag xyzzy'); await sim.advance(8000);
  assert.equal(said().length, 2, 'another viewer gets their own hint');
  await sim.advance(11 * 60e3);
  yt('Bin', '!flag nowhere'); await sim.advance(8000);
  assert.equal(said().length, 3, 'a hint again after a while');
});

test('!flag alone: she asks where they are from; the plain answer sets the flag; other forms of the command', async () => {
  const { sim, F, yt, said } = mk();
  await sim.start(); await sim.advance(5000);
  yt('Bin', '!flag'); await sim.advance(8000); assert.match(said()[0].text, /🌍/);
  yt('Mai', 'japan'); await sim.advance(3000); assert.equal(F.get('youtube:uid-Mai'), null, 'nobody asked Mai');
  yt('Bin', 'japan!'); await sim.advance(8000); assert.equal(F.get('youtube:uid-Bin'), 'JP');
  for (const [i, t] of ['!Flag: Japan', '/flag jp', '！flag jp', '!flagjapan', '!flags jp'].entries()) { yt(`V${i}`, t); await sim.advance(3000); assert.equal(F.get(`youtube:uid-V${i}`), 'JP', t); }
});

test('ambiguous: she asks which one, with the commands; nothing is stored', async () => {
  const { sim, F, yt, said } = mk();
  await sim.start(); await sim.advance(5000);
  yt('Bin', '!flag congo'); await sim.advance(8000);
  assert.equal(F.size(), 0);
  assert.match(said()[0].text, /!flag cd/); assert.match(said()[0].text, /!flag cg/);
  yt('Bin', '!flag kr'); await sim.advance(8000);
  assert.equal(F.get('youtube:uid-Bin'), 'KR');
});

test('off removes it; change has a small cooldown; the same flag again does nothing; the channel\'s own names and the owner are ignored', async () => {
  const { sim, F, yt, said } = mk();
  await sim.start(); await sim.advance(5000);
  yt('Bin', '!flag vn'); await sim.advance(8000);
  assert.equal(F.get('youtube:uid-Bin'), 'VN');
  yt('Bin', '!flag jp'); await sim.advance(2000);
  assert.equal(F.get('youtube:uid-Bin'), 'VN', 'cooldown: 20 s');
  await sim.advance(30e3);
  yt('Bin', '!flag jp'); await sim.advance(8000);
  assert.equal(F.get('youtube:uid-Bin'), 'JP');
  const n = said().length;
  await sim.advance(30e3);
  yt('Bin', '!flag 🇯🇵'); await sim.advance(5000);
  assert.equal(said().length, n, 'the same country: no new line');
  await sim.advance(30e3);
  yt('Bin', '!flag off'); await sim.advance(8000);
  assert.equal(F.get('youtube:uid-Bin'), null);
  sim.send({ t: 'event', kind: 'chat', from: 'nanalivefarm', text: '!flag vn', src: 'twitch', uid: 'self1' });
  sim.send({ t: 'event', kind: 'chat', from: 'Owner', text: '!flag vn', src: 'youtube', uid: 'own1', isOwner: true });
  await sim.advance(5000);
  assert.equal(F.size(), 0);
});

test('remembered per viewer across a restart (the brain\'s own data dir, atomic file), and a busy chat gets the flag but no line', async () => {
  const { sim, L, F, yt, said } = mk();
  await sim.start(); await sim.advance(5000);
  yt('Bin', '!flag vn'); await sim.advance(8000);
  const file = path.join(L.b.memory.dir, 'flags.json');
  assert.ok(fs.existsSync(file) && !fs.existsSync(`${file}.tmp`));
  assert.ok(file.startsWith(sim.data), 'in this brain\'s data dir');
  const F2 = new Flags(L.live);
  assert.equal(F2.get('youtube:uid-Bin'), 'VN'); assert.equal(F2.size(), 1);
  // a busy chat: only the flag
  L.talk.crowded = () => true;
  const n = said().length;
  yt('Kai', '!flag kr'); await sim.advance(8000);
  assert.equal(F.get('youtube:uid-Kai'), 'KR'); assert.equal(said().length, n);
});

test('the number kept is limited (the oldest go)', async () => {
  const { sim, L, F } = mk({ flags: { keep: 5 } });
  await sim.start();
  for (let i = 0; i < 9; i += 1) { F.set({ ev: { from: `P${i}` } }, `dev:p${i}`, 'VN', START + i * 1000, { quiet: true }); }
  assert.equal(F.size(), 5); assert.equal(F.get('dev:p0'), null); assert.equal(F.get('dev:p8'), 'VN');
  assert.equal(JSON.parse(fs.readFileSync(path.join(L.b.memory.dir, 'flags.json'), 'utf8')).flags['dev:p8'].c, 'VN');
});

test('visitors ON: the flag goes in the enter op; one set while they are inside updates the tag; a returning viewer comes in with it; a queued one too', async () => {
  const { sim, L, yt } = mk({}, true);
  await sim.start(); await sim.advance(5000);
  yt('Bin', 'chào Nana'); await sim.advance(2000);
  let e = enters(sim);
  assert.equal(e.length, 1); assert.equal(e[0].flag, undefined, 'no flag: nothing');
  yt('Bin', '!flag jp'); await sim.advance(2000);
  e = enters(sim);
  assert.equal(e.length, 2); assert.equal(e[1].flag, 'JP'); assert.equal(e[1].vid, e[0].vid);
  // the page reloads: everyone walks in again, with the flag
  const t0 = sim.now();
  L.live.visitors.onHello(); await sim.advance(1000);
  assert.equal(enters(sim, t0).length, 1); assert.equal(enters(sim, t0)[0].flag, 'JP');
  // gone and back later
  await sim.advance(11 * 60e3);
  const t1 = sim.now();
  yt('Bin', 'tui quay lại nè'); await sim.advance(2000);
  assert.equal(enters(sim, t1)[0].flag, 'JP');
  // off: the tag updates (an enter without a flag)
  const t2 = sim.now();
  await sim.advance(30e3); yt('Bin', '!flag off'); await sim.advance(2000);
  assert.equal(enters(sim, t2).at(-1).flag, undefined);
});

test('protocol: the enter op carries a valid ISO code only; an old brain\'s enter without flag stays valid', () => {
  const ok = makeCmd('visitor', { action: 'enter', vid: 'v1', name: 'Bin', platform: 'yt', look: 3, flag: 'JP' });
  assert.equal(ok.flag, 'JP');
  for (const bad of ['jp', 'JPN', '🇯🇵', 5, '<b>', null]) assert.equal(makeCmd('visitor', { action: 'enter', vid: 'v1', name: 'Bin', platform: 'yt', look: 3, flag: bad }).flag, undefined, String(bad));
  assert.equal(makeCmd('visitor', { action: 'enter', vid: 'v1', name: 'Bin', platform: 'yt', look: 3 }).flag, undefined);
});

// ---------- the intent router ----------
const d = registryData(null); const reg = buildRegistry(d);
const view = () => ({ reg, st: { visitors: [], night: false }, labels: labelsOf(d), who: 'Bin', textOk: () => true });

test('intent: "flag" is in the ONE registry; the validator resolves the country to a code, drops an unknown / ambiguous one', () => {
  assert.ok(reg.has('flag'));
  let v = validateReply({ actions: [{ intent: 'flag', args: 'country=Brazil' }], say: 'x' }, view());
  assert.equal(v.actions[0].args.code, 'BR');
  v = validateReply({ actions: [{ intent: 'flag', args: 'country=nhật' }], say: 'x' }, view());
  assert.equal(v.actions[0].args.code, 'JP');
  for (const c of ['congo', 'the moon', 'my friend', '']) { v = validateReply({ actions: [{ intent: 'flag', args: c ? `country=${c}` : '' }], say: 'x' }, view()); assert.equal(v.actions.length, 0, c); }
});

test('intent flow: "I\'m from Brazil" sets the flag with the canned welcome (one model call, as for any line); "I love Japan" (chat only) sets nothing', async () => {
  const replies = [
    { actions: [{ intent: 'flag', args: 'country=Brazil', later: '' }], say: 'Hello Brazil!', lang: 'en', to: '', ask_back: '' },
    { actions: [], say: 'Japan is lovely!', lang: 'en', to: '', ask_back: '' },
  ];
  class Fake extends MockMind {
    constructor(c) { super(c); this.kind = 'claude'; this.calls = 0; }
    async intent(input) { this.calls += 1; return { data: replies.shift(), usage: { input_tokens: 600, output_tokens: 90, cache_read_input_tokens: 6000 }, model: input.model, ms: 1500 }; }
    async direct() { return { error: 'test: no director' }; }
  }
  const sim = makeSim({ layer: 'bt', mind: (c) => new Fake(c), cfgOverrides: { intent: { mode: 'on' }, live: { enabled: true } }, start: new Date('2026-12-21T03:00:00Z').getTime() });
  const F = sim.brain.bt.live.flags;
  await sim.start(); await sim.advance(20000);
  sim.chat('Ann', "I'm from Brazil"); await new Promise((r) => setImmediate(r)); await sim.advance(15000);
  assert.equal(F.get('dev:ann'), 'BR');
  assert.equal(sim.brain.mind.calls, 1);
  const s = sim.cmds().filter((c) => c.op === 'say' && c.reply).map((c) => c.text);
  assert.ok(s.some((t) => /Que bom/.test(t) && /🇧🇷/.test(t)), s.join(' | '));
  sim.chat('Bob', 'I love Japan'); await new Promise((r) => setImmediate(r)); await sim.advance(15000);
  assert.equal(F.get('dev:bob'), null); assert.equal(sim.brain.mind.calls, 2);
});

test('an answer in French, Spanish or Portuguese is not taken for Vietnamese; a Vietnamese one still is', async () => {
  const { viFor } = await import('../src/i18n.js');
  for (const [l, t] of [['fr', 'Bonjour à toi! Je vais à la cuisine'], ['es', '¿Cómo estás?'], ['pt', 'Olá, você voltou, fique à vontade'], ['it', 'È bello qui, perché no'], ['de', 'Schön, dass du da bist']]) assert.equal(viFor(t, l), false, t);
  for (const l of ['fr', 'es', 'en']) for (const t of ['Nana đang nấu canh nè', 'Hay ghê, để Nana nghĩ thêm xíu nha']) assert.equal(viFor(t, l), true, `${l}: ${t}`);
});
