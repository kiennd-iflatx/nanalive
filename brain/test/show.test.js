// (the song show, docs/SONG-SHOW.md) the brain's side in simulated time, no model: the whole way (asked, the theme, writing, the countdown, the walk, her words, the song,
// thanks), every way it can end, the queue and its rules, the chat's hearts, her own moments, the choice of the song, and: the flag off = nothing changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeSim } from '../src/scene/sim.js';
import { reactionOf, warmthOf, themeOf, chooseSong, readLibrary, asksSong, asksKnown, THEMES } from '../src/bt/live/show.js';
import { repertoire, songsBlock, songName, langIn, yesNo } from '../src/bt/live/repertoire.js';
import { MockMind } from '../src/mind/mock.js';
import { intentMessage, turnMessage } from '../src/mind/prompt.js';
import { parseTabMessage, makeCmd } from '../src/protocol.js';
import { buildRegistry, registryData } from '../src/bt/intent/registry.js';
import { fakeScore } from '../../stage/test/song-fake.js';

const ROOT_SONGS = new URL('../../music/songs', import.meta.url).pathname;
const VN = (d, h, mi = 0) => Date.UTC(2027, 0, d, h - 7, mi); const MIN = 60e3;
const SONGS = [['candle-day', { title: 'Candle Day', themes: ['birthday', 'happy'], mood: 'happy', lang: 'en' }], ['mua-dem', { title: 'Mưa Đêm', themes: ['rain', 'missing'], mood: 'tender', lang: 'vi' }], ['stay', { title: 'Stay', themes: ['love'], mood: 'warm', lang: 'en', volume: 0.8 }]];
function library(songs = SONGS) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nana-show-test-')); for (const [slug, info] of songs) { const d = path.join(dir, 'songs', slug); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'info.json'), JSON.stringify(info)); fs.writeFileSync(path.join(d, 'score.json'), JSON.stringify(fakeScore())); fs.writeFileSync(path.join(d, 'song.m4a'), 'x'); } return dir; }
const dirs = []; test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
/** A sim whose page plays op song: prepare takes `walk` ms (the sim's own done), start -> started, ended after the part (or as `page` says). */
async function world({ h = 13, on = true, songs = SONGS, show = {}, page = 'sings', over = {}, mind = null } = {}) {
  const music = library(songs); dirs.push(music); const real = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8')); void real;
  const sim = makeSim({ layer: 'bt', seed: 5, ...(mind ? { mind } : {}), start: VN(6, h), cfgOverrides: { live: { enabled: true, polls: false, study: false, incidents: false, pets: false, prompts: false }, visitors: { enabled: false }, intent: { mode: 'off' }, songShow: { enabled: on, self: { chance: 0 }, ...show }, ...over } });
  sim.brain.bt.live.show.dir = path.join(music, 'songs'); await sim.start(); await sim.advance(8000); const S = sim.brain.bt.live.show; const run = sim.advance; let k = sim.out.length; const due = [];
  const pump = () => { for (; k < sim.out.length; k += 1) { const c = sim.out[k].cmd; if (c.op !== 'song') continue; if (c.action === 'start') { if (page === 'silent') continue; due.push([sim.now() + 200, { action: 'started' }]); const sec = 48.2 + 3.6 + 4.2; if (page === 'sings') due.push([sim.now() + sec * 1000, { action: 'ended', why: 'done' }]); else if (page !== 'hangs') due.push([sim.now() + 12e3, { action: 'ended', why: page }]); } if (c.action === 'stop') due.length = 0; } for (let i = due.length - 1; i >= 0; i -= 1) if (due[i][0] <= sim.now()) { const [, e] = due.splice(i, 1)[0]; sim.send({ t: 'event', kind: 'song', ...e }); } };
  sim.advance = async (ms, until = null) => { for (let x = 0; x < ms; x += 250) { await run(250); pump(); if (until && until()) return true; } return false; };
  return { sim, S, L: sim.brain.bt, songs: (a) => sim.cmds().filter((c) => c.op === 'song' && (!a || c.action === a)), says: (from = 0) => sim.cmds(from).filter((c) => c.op === 'say') };
}
const until = (w, st, ms = 6 * MIN) => w.sim.advance(ms, () => w.S.st === st);

test('hearts are read by code: only when the line is nothing else; three people fill a quiet room; a crowd needs more', () => {
  for (const [t, k] of [['❤️❤️❤️', 'heart'], ['🥰', 'heart'], ['👏👏 👏', 'clap'], ['🔥!!', 'fire'], ['😭', 'tear'], ['<3 <3', 'heart'], ['love you Nana ❤', 'heart'], ['Yêu Nana 😍', 'heart'], ['clap clap', 'clap'], ['PogChamp', 'clap'], ['huhu', 'tear']]) assert.equal(reactionOf(t), k, t);
  for (const t of ['I love you so much, how are you?', '❤️ what song is this', 'hát bài khác đi', '', 'lovely cat', 'what', 'fire the cannon']) assert.equal(reactionOf(t), null, t);
  const h = (n) => Array.from({ length: n }, (_, i) => ({ who: `p${i}`, at: 1000 })); assert.deepEqual([0, 1, 2, 3].map((n) => warmthOf(h(n), 3, 2000)), [0, 1, 2, 3]); assert.ok(warmthOf(h(3), 20, 2000) < 2); assert.equal(warmthOf(h(12), 30, 2000), 3); assert.equal(warmthOf(h(3), 3, 20000), 0); assert.ok(warmthOf(Array.from({ length: 9 }, () => ({ who: 'one', at: 1000 })), 3, 2000) < 3, 'one person alone is not a crowd');
  assert.equal(themeOf('hát tặng sinh nhật bạn mình đi'), 'birthday'); assert.equal(themeOf('a song about the moon please'), 'moon'); assert.equal(themeOf('mình vừa chia tay người yêu'), 'breakup'); assert.equal(themeOf('hát đi'), null);
});

test('the song: the theme, then the language, then what was not heard; a broken folder is no song', () => {
  const dir = library([...SONGS, ['broken', { title: 'x' }]]); dirs.push(dir); fs.writeFileSync(path.join(dir, 'songs', 'broken', 'score.json'), '{'); const lib = readLibrary(path.join(dir, 'songs')); assert.equal(lib.length, 3); const pick = (theme, lang, history = []) => chooseSong(lib, { theme, lang, history, rand: () => 0.5 });
  assert.equal(pick('birthday', 'en').song.slug, 'candle-day'); assert.equal(pick('rain', 'vi').song.slug, 'mua-dem'); assert.equal(pick('birthday', 'en').exact, true); const near = pick('friendship', 'en'); assert.equal(near.exact, false); assert.equal(near.song.slug, 'candle-day');
  const seen = new Set(); let H = []; for (let i = 0; i < 3; i += 1) { const c = pick('love', 'en', H); assert.equal(c.song.slug, 'stay'); seen.add(c.part); H = [{ song: 'stay', part: c.part }, ...H]; } assert.equal(seen.size, 3, 'one song gives three shows'); assert.equal(chooseSong([], { theme: 'love' }), null);
});

test('the whole way: asked with a theme -> writing with the countdown -> the walk -> her words -> the song -> thanks -> her job goes on', async () => {
  const w = await world(); const job = w.L.job?.tree; const t0 = w.sim.now(); w.sim.chat('Tom', "sing me a song for my birthday please"); await w.sim.advance(1500); assert.equal(w.S.st === 'writing' || w.S.st === 'asking', true, w.S.st); await until(w, 'writing', 40e3); await w.sim.advance(1000); assert.ok(w.L.asleep() === false);
  const soon = w.songs('soon').filter((c) => c.sec > 0); assert.ok(soon.length && soon[0].sec >= 44 && soon[0].sec <= 150, `${soon[0]?.sec} ${w.S.st} ${JSON.stringify([w.L.job?.tree, w.L.calm(), w.L.bedTime(), w.L.urgent, w.L.side.request.map((x) => x.tree), w.L.side.reaction.map((x) => x.tree), !!w.L.answering, w.L.live.polls.isOn(), w.L.live.study.active(), w.S.cur])}`); assert.equal(soon[0].for, 'Tom'); assert.ok(await until(w, 'going', 80e3)); const acts = w.sim.cmds(t0).filter((c) => c.op === 'act').map((c) => c.name); assert.ok(acts.includes('life_write'), JSON.stringify(w.sim.cmds(t0).map((c) => [Math.round((c.at - t0) / 100) / 10, c.op, c.name || c.spot || c.action || c.text])));
  const p = w.songs('prepare')[0]; assert.match(p.url, /^http:\/\/127\.0\.0\.1:\d+\/music\/songs\/candle-day$/); assert.equal(p.for, 'Tom'); assert.equal(p.why.en, 'for a birthday'); assert.ok(p.show.style && p.show.opening && p.show.place && p.show.seed && p.show.part === 'full'); assert.equal(p.leadMs, 125);
  assert.ok(await until(w, 'singing', 3 * MIN)); const note = w.sim.now() + 3400 - t0; assert.ok(note > 44e3 && note < 155e3, `first note ${Math.round(note / 1000)} s after the ask`); const start = w.songs('start')[0].at; const open = w.says(t0).filter((c) => !c.reply && c.at < start).at(-1); assert.match(open.en, /Tom/); assert.ok(start - open.at > 3000);
  assert.ok(await until(w, 'thanks', 4 * MIN)); assert.ok(await until(w, 'off', 30e3)); assert.equal(w.L.side.request.length, 0); await w.sim.advance(30e3); assert.ok(w.L.job && (w.L.job.tree === job || w.L.job.tree)); assert.ok(w.sim.cmds(w.sim.now() - 25e3).some((c) => c.op === 'act' || c.op === 'goto'), 'she lives on');
  const h = w.S.health(); assert.deepEqual([h.state, h.today, h.queue, h.library, h.shows], ['off', 1, 0, 3, 1]); const row = JSON.parse(fs.readFileSync(w.S.logFile, 'utf8').trim()); assert.equal(row.song, 'candle-day'); assert.ok(row.seed && row.style && row.place && !JSON.stringify(row).includes('Tom'), 'nothing private in the log');
});

test('no theme: she asks once; the answer, "anything", or 25 s of silence; a famous song and a bad theme are answered kindly', async () => {
  let w = await world(); w.sim.chat('Mai', 'hát đi Nana'); await w.sim.advance(2000); assert.equal(w.S.st, 'asking'); assert.equal(w.S.cur.theme, null); w.sim.chat('Bin', 'trời đẹp quá'); await w.sim.advance(500); assert.equal(w.S.cur.theme, null, 'only the asker answers'); w.sim.chat('Mai', 'về mưa nha'); assert.ok(await until(w, 'writing', 60e3)); assert.equal(w.S.cur.theme, 'rain'); assert.equal(w.S.cur.song.slug, 'mua-dem');
  w = await world(); w.sim.chat('Mai', 'sing a song'); await w.sim.advance(3000); assert.equal(w.S.st, 'asking'); await w.sim.advance(18e3); assert.equal(w.S.st, 'asking'); assert.ok(await until(w, 'writing', 30e3), 'chosen for them after 25 s'); assert.ok(THEMES.some((t) => t.id === w.S.cur.theme));
  w = await world(); w.sim.chat('Lee', 'hát bài về chính trị đi'); await w.sim.advance(1500); assert.equal(w.S.st, 'off'); assert.equal(w.S.queue.length, 0);
  const rec = (who, text) => ({ ev: { from: who, text, src: 'dev' } }); assert.equal(w.S.request(rec('Ann', 'sing a blackpink song about love'), {}, w.sim.now()), true); assert.equal(w.S.st, 'off', 'somebody else\'s song: her own is offered, not sung'); assert.equal([...w.S.offers.values()][0].title, 'Stay');
});

test('a whole song: every song of the library is sung from its beginning to its end, whatever the dice say', () => {
  const lib = readLibrary(path.join(ROOT_SONGS), { whole: true }); if (!lib.length) return; // (a machine without the songs' sound)
  for (const s of lib) { assert.deepEqual(Object.keys(s.parts), ['full']); const dur = JSON.parse(fs.readFileSync(path.join(ROOT_SONGS, s.slug, 'score.json'), 'utf8')).dur; assert.ok(Math.abs(s.parts.full.sec - dur) < 0.2, `${s.slug}: ${s.parts.full.sec} of ${dur} s`); assert.ok(s.parts.full.feel >= 0 && s.parts.full.feel <= 1); }
  let H = []; const seen = new Set(); for (let i = 0; i < lib.length; i += 1) { const c = chooseSong(lib, { theme: 'happy', want: null, lang: 'en', history: H, rand: () => 0.4 }); assert.equal(c.part, 'full'); seen.add(c.song.slug); H = [{ song: c.song.slug, part: c.part }, ...H]; } assert.ok(seen.size >= lib.length * 0.7, `${seen.size} songs in ${lib.length} shows`); for (let i = 1; i < H.length; i += 1) assert.notEqual(H[i].song.replace(/-[ab]$/, ''), H[i - 1].song.replace(/-[ab]$/, ''), 'not the same song twice running');
});

test('a viewer waits for it: the place nearest to where she stands, written on her feet when no desk is near; her own moments go anywhere', async () => {
  for (const [x, z, h, place, near] of [[0.6, -7.6, 10, 'porch', false], [1.5, 0.8, 10, 'porch', false], [-5, -30, 10, 'meadow', true], [22, 9, 10, 'lawn', true], [27, 31, 20, 'jetty', true], [27, 31, 10, 'lawn', true]]) {
    const w = await world({ h, show: { self: { perDay: 0 } } }); const b = w.L.b; let st = { ...b.state, x, z }; Object.defineProperty(b, 'state', { get: () => st, set: (m) => { st = { ...m, x, z }; }, configurable: true }); // (the page says where she is with every state)
    w.S.request({ ev: { from: 'A', text: 'x' } }, { theme: 'love' }, w.sim.now()); assert.ok(await until(w, 'writing'), 'writing'); assert.equal(w.S.cur.src, 'request'); assert.equal(w.S.cur.show.place, place, `${x},${z} at ${h}`); assert.equal(w.S.cur.near, near); const t0 = w.sim.now(); assert.ok(await until(w, 'going', 80e3)); if (near) assert.ok(!w.sim.cmds(t0 - 1500).some((c) => c.op === 'goto' && /desk|porch_table/.test(c.spot || '')), 'no way home first');
  }
});

test('the queue: one a viewer, three waiting, a pause between two shows', async () => {
  const w = await world(); const now = () => w.sim.now(); const ask = (who) => w.S.request({ ev: { from: who, text: 'a love song please' } }, { theme: 'love' }, now()); const n = () => w.S.queue.length + (w.S.cur ? 1 : 0);
  assert.equal(ask('A'), true); ask('A'); assert.equal(n(), 1); ask('B'); ask('C'); assert.equal(n(), 3); ask('D'); assert.equal(n(), 3, 'full'); assert.ok(await until(w, 'singing')); assert.equal(w.S.cur.who, 'A'); assert.ok(await until(w, 'off')); const end = now(); ask('A'); assert.equal(n(), 2, 'A had one'); assert.ok(await until(w, 'writing', 15 * MIN)); assert.ok(now() - end >= 4.9 * MIN, `${(now() - end) / MIN} min`); assert.equal(w.S.cur.who, 'B');
});

test('every way it can end: no sound, a stall, the page silent, hung, refused, asked to stop, a crisis, a page reload, the flag off; nothing is left stuck', async () => {
  const free = (w, name) => { assert.equal(w.S.st, 'off', name); assert.equal(w.L.side.request.length, 0, name); assert.equal(w.S.busy(), false); };
  for (const page of ['sound', 'stall', 'silent', 'hangs']) { const w = await world({ page }); w.S.request({ ev: { from: 'A', text: 'x' } }, { theme: 'love' }, w.sim.now()); assert.ok(await until(w, 'ready')); await w.sim.advance(6 * MIN, () => w.S.st === 'off'); free(w, page); assert.ok(w.songs('stop').length >= 1, page); await w.sim.advance(30e3); if (page === 'sound') assert.ok(w.says().some((c) => /speaker/.test(c.en || ''))); assert.ok(w.sim.cmds(w.sim.now() - 28e3).some((c) => c.op === 'act' || c.op === 'goto'), `${page}: she lives on`); }
  const to = async (st) => { const w = await world(); w.S.request({ ev: { from: 'A', vkey: 'a', text: 'x' } }, { theme: 'love' }, w.sim.now()); assert.ok(await until(w, st), st); return w; };
  let w = await to('singing'); w.sim.chat('B', 'stop'); await w.sim.advance(500); assert.equal(w.S.st, 'singing', 'only the asker'); w.sim.chat('A', 'dừng hát đi'); await w.sim.advance(500); free(w, 'asked');
  w = await to('singing'); w.sim.chat('B', 'mình muốn chết quá'); await w.sim.advance(500); free(w, 'crisis'); assert.ok(w.songs('stop').length); assert.ok(w.says(w.sim.now() - 2000).length, 'the soft line at once');
  for (const st of ['writing', 'going', 'singing']) { w = await to(st); w.sim.send({ t: 'hello', who: 'nana' }); await w.sim.advance(1000); free(w, `reload in ${st}`); }
  w = await to('going'); w.L.cfg.songShow.enabled = false; await w.sim.advance(500); free(w, 'off'); assert.equal(w.S.health().state, 'disabled');
});

test('while she sings: hearts go to the page in groups, the level climbs and falls, the other lines wait and are answered after; no model call', async () => {
  const w = await world(); w.S.request({ ev: { from: 'A', text: 'x' } }, { theme: 'love' }, w.sim.now()); assert.ok(await until(w, 'singing')); const t = w.sim.now(); let calls = 0; for (const k of ['think', 'decide', 'direct', 'intent']) { const f = w.sim.brain.mind[k]; if (typeof f === 'function') w.sim.brain.mind[k] = (...a) => { calls += 1; return f.apply(w.sim.brain.mind, a); }; }
  for (const who of ['Kai', 'Su', 'Linh']) w.sim.chat(who, '❤️❤️'); w.sim.chat('Kai', '❤️'); w.sim.chat('Q', 'Nana ơi hôm nay bạn ăn gì thế?'); await w.sim.advance(1500); const R = w.songs('react'); assert.ok(R.length >= 1 && R.length <= 6); assert.equal(R.at(-1).level, 3); assert.deepEqual(R.flatMap((c) => c.items.map((i) => i.name)), ['Kai', 'Su', 'Linh'], 'one a person in 3 s');
  assert.equal(w.says(t).length, 0, 'not a word over the song'); assert.equal(w.S.held.length, 1); await w.sim.advance(35e3); assert.equal(w.S.level, 0); assert.equal(calls, 0, 'no model while she sings'); assert.ok(await until(w, 'off')); const thanks = w.says(t).find((c) => /hearts/.test(c.en || '')); assert.match(thanks.en, /Kai, Su and Linh/); await w.sim.advance(40e3); assert.ok(w.L.live.show.held.length === 0 && w.says(w.sim.now() - 45e3).length >= 1, 'Q is answered after');
});

test('her own moments: the sunset, the moon, the rain; three a day at most, far apart, never on a viewer\'s job', async () => {
  const w = await world({ h: 17, show: { self: { chance: 1 } } }); assert.ok(await until(w, 'singing', 12 * MIN)); assert.equal(w.S.cur.src, 'self'); assert.equal(w.S.cur.why.en, 'because the sunset is so pretty'); assert.equal(w.songs('prepare')[0].for, undefined); assert.ok(await until(w, 'off')); assert.equal(await until(w, 'writing', 60 * MIN), false, 'not again within 90 min'); let n = 0; for (let i = 0; i < 12; i += 1) { if (await until(w, 'singing', 60 * MIN)) n += 1; await until(w, 'off', 10 * MIN); } assert.ok(n <= 2 && w.S.today.self <= 3, `${n} more`);
  const day = await world({ h: 12, show: { self: { chance: 1 } } }); assert.equal(await until(day, 'writing', 60 * MIN), false, 'noon is no moment'); const no = await world({ h: 17, show: { sources: { self: false }, self: { chance: 1 } } }); assert.equal(await until(no, 'writing', 45 * MIN), false); assert.equal(no.S.donate({ who: 'X' }, no.sim.now()), false, 'closed by config');
});

test('the flag off, or an empty library: "sing" is her humming, word for word as before; the protocol and the registry', async () => {
  const cmds = async (o) => { const w = await world(o); const t = w.sim.now(); w.sim.chat('Tom', 'hát đi'); await w.sim.advance(60e3); return { w, list: w.sim.cmds(t).filter((c) => c.op !== 'song').map((c) => `${c.op} ${c.name || c.text || c.spot || ''}`) }; };
  const off = await cmds({ on: false }); const empty = await cmds({ songs: [] }); assert.ok(off.list.some((c) => c === 'act life_hum'), off.list.join(' | ')); assert.deepEqual(empty.list, off.list); assert.equal(off.w.songs().length, 0, 'not one song command'); assert.equal(off.w.S.st, 'off');
  assert.deepEqual(buildRegistry({ ...registryData(null) }).get('sing').args, {}); const reg = buildRegistry({ ...registryData(null), songThemes: THEMES }).get('sing'); assert.ok(reg.args.theme.values.includes('birthday') && reg.args.because.text);
  assert.deepEqual(parseTabMessage({ t: 'event', kind: 'song', action: 'ended', why: 'done' }).msg, { t: 'event', kind: 'song', action: 'ended', why: 'done' }); assert.equal(parseTabMessage({ t: 'event', kind: 'song', action: 'x' }).ok, false); assert.throws(() => makeCmd('song', { action: 'dig' }, 'c1')); assert.equal(makeCmd('song', { action: 'soon', sec: 90, for: 'Tom' }, 'c1').sec, 90);
});

/* ── what she can sing, and what she says when she has not got it (docs/SONG-SHOW.md "Kho bài và lời mời") ── */
const TWO = [['boots-a', { title: 'Muddy Boots (A)', themes: ['happy'], mood: 'happy', lang: 'en' }], ['boots-b', { title: 'Muddy Boots (B)', themes: ['happy'], mood: 'happy', lang: 'en' }], ['o-o-o', { title: 'Ò Ó O, Dậy Đi Thôi', themes: ['happy', 'home'], mood: 'happy', lang: 'vi' }]];
const texts = (w, from) => w.says(from).filter((c) => c.reply).map((c) => { assert.ok(!/[{}]|undefined/.test(c.text) && c.text.length <= 140, c.text); return c.text; });
const nothing = (w) => { assert.equal(w.S.st, 'off'); assert.equal(w.S.queue.length, 0); assert.equal(w.S.sang.size, 0); };
const offered = (w) => [...w.S.offers.values()][0];
/** one line, 6 s, her answers */
const ask = async (w, who, text, ms = 6000) => { const t = w.sim.now(); w.sim.chat(who, text); await new Promise((r) => { setImmediate(r); }); await w.sim.advance(ms); return texts(w, t); };

test('the repertoire: the takes (A) and (B) are one song; the block lists each once, follows the folder, stays short with 60', async () => {
  assert.deepEqual([songName('Muddy Boots (A)'), songName('Stay (With Me)'), songName('Hey')], ['Muddy Boots', 'Stay (With Me)', 'Hey']); const w = await world({ songs: TWO }); const R = w.S.songs(); assert.deepEqual(R.map((s) => [s.title, s.lang, s.slugs.length]), [['Muddy Boots', 'en', 2], ['Ò Ó O, Dậy Đi Thôi', 'vi', 1]]); assert.equal(w.S.library().length, 3); assert.equal(w.S.facts(R).countEn, '2 songs');
  const rec = (text, who = 'Bin') => [{ ev: { from: who, text } }]; let b = JSON.parse(w.S.block(rec('hi'))); assert.equal(b.learned, 2); assert.deepEqual(b.songs, ['Muddy Boots | English (en) | happy', 'Ò Ó O, Dậy Đi Thôi | Vietnamese (vi) | happy, home']);
  const d = path.join(w.S.dir, 'ame'); fs.mkdirSync(d); for (const [f, x] of [['info.json', JSON.stringify({ title: 'あめのうた', themes: ['rain'], mood: 'tender', lang: 'ja' })], ['score.json', JSON.stringify(fakeScore())], ['song.m4a', 'x']]) fs.writeFileSync(path.join(d, f), x); await w.sim.advance(61e3); b = JSON.parse(w.S.block(rec('hi'))); assert.equal(b.learned, 3); assert.ok(b.songs.includes('あめのうた | Japanese (ja) | rain'));
  const many = repertoire(Array.from({ length: 60 }, (_, i) => ({ slug: `s${i}`, title: `Some Longer Song Title ${i}`, lang: ['en', 'vi', 'ja', 'ko', 'zh', 'fr', 'es'][i % 7], mood: 'happy', themes: [THEMES[i % 14].id, THEMES[(i + 3) % 14].id] }))); const big = songsBlock(many, { score: (s) => (s.lang === 'ko' ? 1 : 0) }); assert.ok(big.length < 900, `${big.length} chars`); assert.equal(JSON.parse(big).learned, 60); assert.ok(JSON.parse(big).nearest_to_this_line.every((x) => / \| Korean/.test(x)));
  assert.match(intentMessage({ avail: '{}', chat: [], songs: w.S.block(rec('hi')) }), /<songs .*Muddy Boots/); assert.ok(!/<songs/.test(intentMessage({ avail: '{}', chat: [] }))); assert.match(turnMessage({ chat: [{ from: 'A', text: 'x' }], songs: w.S.block(rec('hi')) }), /<songs .*Muddy Boots/);
});

test('a plain yes or no in many languages; anything more is for the model', () => {
  for (const t of ['yes', 'Yes please!', 'ok', 'ok nana', 'okela', 'có', 'có nha Nana', 'dạ', 'ừ hát đi', 'muốn nghe', 'được', 'sure, sing it', "I'd love to", 'why not', 'はい', 'はい！お願いします', '聴きたいです', '네', '네!!', '좋아요', 'oui', "oui s'il te plaît", 'sí', 'Sí, por favor', 'sim', 'ja gerne', '好', '好的', '好啊！', '👍', 'да']) assert.equal(yesNo(t), 'yes', t);
  for (const t of ['no', 'no thanks', 'nah', 'không', 'ko', 'thôi khỏi', 'không cần', 'dạ thôi', 'không muốn', 'non merci', 'no gracias', 'いいえ', '아니요', '不要', '不用了谢谢', 'not now', '👎']) assert.equal(yesNo(t), 'no', t);
  for (const t of ['ok but in Korean', 'yes, what is your cat called?', 'có bài khác không', 'không sao, bài khác đi', 'hello', 'no idea what you mean', '❤️', 'hmm', '', 'what song?']) assert.equal(yesNo(t), null, t);
  const D = JSON.parse(fs.readFileSync(new URL('../bt-show.json', import.meta.url), 'utf8')); for (const [t, l] of [['sing in Korean please', 'ko'], ['hát tiếng Nhật đi', 'ja'], ['日本語で歌って', 'ja'], ['chante en français', 'fr'], ['cántame en español', 'es'], ['I love Japan, sing', null]]) assert.equal(langIn(t, D.langWords), l, t);
  for (const t of ['hát tiếng Hàn đi', '歌って！', '노래 불러줘', '唱首歌吧', 'canta para mí', 'chante pour moi']) assert.ok(asksSong(t), t); for (const t of ['how was your day', 'I love this song', 'nhà đẹp quá']) assert.ok(!asksSong(t) && !asksKnown(t), t); for (const t of ['what songs do you know?', 'Nana biết hát mấy bài rồi', 'how many languages can you sing in', 'hát được mấy thứ tiếng vậy']) assert.equal(asksKnown(t), /lang|tiếng/.test(t) ? 'lang' : 'songs', t);
  for (const k of ['missTheme', 'missLang', 'missOther', 'offer', 'yes', 'no', 'own', 'know']) assert.ok(D.lines[k].length >= 3 && D.lines[k].every((x) => x.vi && x.en), k); for (const l of ['ja', 'ko', 'zh', 'fr', 'es']) assert.deepEqual(Object.keys(D.in[l]), ['missLang', 'offer', 'know', 'yes', 'no']);
});

test('router off: a theme she has is sung as before; one she has not: honest, the nearest offered, nothing sung; yes sings it, no is gracious, silence lapses', async () => {
  let w = await world({ songs: TWO }); await ask(w, 'Tom', 'sing me a happy song please'); assert.ok(w.S.cur?.theme === 'happy' || w.S.queue.length === 1); assert.equal(w.S.offers.size, 0);
  for (const yes of ['yes', 'ok', 'có', 'はい', '네', 'oui', 'sí', '好']) { w = await world({ songs: TWO }); const a = await ask(w, 'Tom', 'sing me a song for my birthday please'); nothing(w); assert.match(a.join(' '), /birthday/); assert.match(a.join(' '), /2 songs|Muddy Boots|Ò Ó O/); assert.match(a.join(' '), /\?/); const o = offered(w); assert.ok(o); const b = await ask(w, 'Tom', yes); assert.ok(b.length >= 1, yes); assert.ok(await until(w, 'singing'), yes); assert.ok(o.slugs.includes(w.S.cur.song.slug)); assert.ok(w.songs('prepare')[0].title === o.title); assert.equal(w.S.cur.exact, true); }
  assert.ok(await until(w, 'off')); assert.ok(!w.says().some((c) => /very song/.test(c.en || '')));
  w = await world({ songs: TWO }); await ask(w, 'Mai', 'hát bài về mưa đi'); const a = await ask(w, 'Mai', 'thôi khỏi'); assert.ok(a.length === 1 && !/\?/.test(a[0]), a.join('|')); nothing(w); assert.equal(w.S.offers.size, 0); await ask(w, 'Mai', 'có'); nothing(w);
  w = await world({ songs: TWO }); await ask(w, 'Mai', 'hát bài về mưa đi'); await ask(w, 'Bin', 'có'); nothing(w); assert.equal(w.S.offers.size, 1, 'only the one asked'); await w.sim.advance(90e3); await ask(w, 'Mai', 'có'); nothing(w); await ask(w, 'Mai', 'hát bài vui đi'); assert.ok(w.S.cur?.who === 'Mai', 'a lapsed offer took no turn');
  w = await world({ songs: TWO }); const said = new Set(); for (const who of ['A', 'B', 'C']) for (const x of await ask(w, who, 'sing about the rain please', 15000)) said.add(x.replaceAll(who, '')); assert.ok(said.size >= 2, 'not the same words each time');
});

test('router off: a wanted language, title, other topic, a famous song, no wish at all, what she knows; the answer to "about what?"', async () => {
  let w = await world({ songs: TWO }); let a = await ask(w, 'Tom', 'can you sing in Korean?'); nothing(w); assert.match(a.join(' '), /Korean/); assert.match(a.join(' '), /English|Muddy|Ò Ó O/);
  w = await world({ songs: TWO }); await ask(w, 'Tom', 'sing in Vietnamese please'); assert.ok(await until(w, 'writing', 60e3)); assert.equal(w.S.cur.song.slug, 'o-o-o'); w = await world({ songs: TWO }); await ask(w, 'Mai', 'hát bài Ò Ó O dậy đi thôi đi'); assert.equal(w.S.cur.pick[0], 'o-o-o');
  w = await world({ songs: TWO }); a = await ask(w, 'Tom', 'sing a song about cats'); nothing(w); assert.ok(offered(w)); w = await world({ songs: TWO }); a = await ask(w, 'Tom', 'sing a taylor swift song', 12000); nothing(w); assert.match(a.join(' '), /own|myself/); assert.match(a.join(' '), /Muddy Boots|Ò Ó O/);
  w = await world({ songs: TWO }); a = await ask(w, 'ユキ', '歌って！'); nothing(w); assert.match(a.join(' '), /「(Muddy Boots|Ò Ó O, Dậy Đi Thôi)」、?/); assert.match(a.join(' '), /日本語.*英語、ベトナム語/); a = await ask(w, 'ユキ', 'はい'); assert.match(a.join(' '), /やったぁ/); assert.ok(await until(w, 'singing'));
  w = await world({ songs: TWO }); a = await ask(w, 'Tom', 'what songs do you know?'); nothing(w); assert.match(a.join(' '), /2 songs/); a = await ask(w, 'Tom', 'sure!'); assert.ok(w.S.cur);
  w = await world({ songs: TWO }); a = await ask(w, 'Mai', 'hát đi Nana'); assert.equal(w.S.st, 'asking'); assert.match(a.join(' '), /một ngày vui/); assert.ok(!/sinh nhật/.test(a.join(' ')), 'asks only about what she has'); a = await ask(w, 'Mai', 'về mưa nha'); nothing(w); assert.match(a.join(' '), /mưa/); await ask(w, 'Mai', 'ok'); assert.ok(await until(w, 'singing'));
  w = await world({ songs: TWO }); await ask(w, 'Mai', 'hát đi Nana'); await ask(w, 'Mai', 'gì cũng được'); assert.ok(await until(w, 'singing')); assert.ok(!w.says().some((c) => /very song/.test(c.en || '')));
});

/** a mind that answers the intent call with the given data, as the model would */
const fake = (replies, inputs = []) => (c) => { const m = new MockMind(c); m.kind = 'fake'; m.intent = async (input) => { inputs.push(input); return { data: replies.shift(), usage: { input_tokens: 600, output_tokens: 90 }, model: input.model, ms: 900 }; }; m.think = async () => ({ commands: [] }); m.direct = async () => ({ error: 'none' }); return m; };
const R = (args, say, lang = 'en') => ({ actions: args == null ? [] : [{ intent: 'sing', args, later: '' }], say, lang, to: '', ask_back: '' });
const routed = (replies, o = {}, inputs = []) => world({ songs: TWO, mind: fake(replies, inputs), ...o, over: { intent: { mode: 'on' }, ...(o.over || {}) } });

test('router on: one call writes the answer in the viewer\'s language; the code checks the title, keeps the offer, takes the yes without a call', async () => {
  const inputs = []; const ja = 'ごめんね、雨の歌はまだ練習中なの。今は2曲だけ。「Muddy Boots」、聴いてみる？'; let w = await routed([R('do=offer; theme=rain; song=Muddy Boots', ja, 'ja')], {}, inputs); let a = await ask(w, 'ユキ', '雨の歌を歌って'); assert.deepEqual(a, [ja]); nothing(w); assert.match(inputs[0].songs, /Muddy Boots \| English/); assert.ok(!inputs[0].system.includes('Muddy Boots'), 'never in the cached part'); assert.match(inputs[0].system, /do=offer/); a = await ask(w, 'ユキ', 'はい'); assert.equal(inputs.length, 1, 'no second call'); assert.ok(await until(w, 'singing')); assert.match(w.S.cur.song.slug, /^boots-/);
  w = await routed([R('do=offer; theme=rain; song=Rainy Seoul', 'I have Rainy Seoul for you, want it?')]); a = await ask(w, 'Tom', 'a rain song please sing'); assert.ok(!a.join(' ').includes('Seoul') && /Muddy Boots|Ò Ó O/.test(a.join(' ')), a.join('|')); nothing(w);
  w = await routed([R('do=sing; theme=rain', 'Here comes your rain song!')]); a = await ask(w, 'Tom', 'sing about rain'); assert.ok(!a.join(' ').includes('Here comes')); nothing(w); assert.ok(offered(w));
  w = await routed([R('do=offer; song=Ò Ó O, Dậy Đi Thôi', 'I only know 2 songs so far! How about "Ò Ó O, Dậy Đi Thôi"?'), R('do=yes', 'Yay, off I go!')], {}, inputs); a = await ask(w, 'Tom', 'got any metal?'); assert.deepEqual(a, ['I only know 2 songs so far! How about "Ò Ó O, Dậy Đi Thôi"?']); a = await ask(w, 'Tom', 'go for it then, my cat is listening'); assert.match(inputs.at(-1).songs, /you_offered_this_viewer":"Ò Ó O/); assert.deepEqual(a, ['Yay, off I go!']); assert.equal((w.S.cur || w.S.queue[0]).pick[0], 'o-o-o');
  w = await routed([R('do=offer; song=Muddy Boots', 'Not yet! But "Muddy Boots"?'), R('do=no', 'All good, stay for tea!')]); await ask(w, 'Tom', 'rock song?'); a = await ask(w, 'Tom', 'meh, rather not today honestly'); assert.deepEqual(a, ['All good, stay for tea!']); nothing(w); assert.equal(w.S.offers.size, 0);
  w = await routed([R('do=sing; theme=happy', 'Happy song coming, Tom!')]); a = await ask(w, 'Tom', 'happy song plz'); assert.deepEqual(a, ['Happy song coming, Tom!']); assert.ok(w.S.cur);
});

test('router on: an empty library hums, the flag off has no block and the old registry; the rate limits stay, a refusal is said by the code', async () => {
  const inputs = []; let w = await routed([R('do=offer', 'la la')], { songs: [] }, inputs); let t = w.sim.now(); await ask(w, 'Tom', 'sing please', 40e3); assert.ok(w.sim.cmds(t).some((c) => c.op === 'act' && c.name === 'life_hum')); assert.equal(JSON.parse(inputs[0].songs).learned, 0);
  w = await routed([R('', 'Humming!')], { on: false }, inputs); t = w.sim.now(); await ask(w, 'Tom', 'sing please', 40e3); assert.equal(inputs.at(-1).songs, null); assert.ok(!inputs.at(-1).system.includes('do=offer')); assert.ok(w.sim.cmds(t).some((c) => c.op === 'act' && c.name === 'life_hum')); assert.equal(w.S.block([{ ev: { from: 'a', text: 'x' } }]), null); assert.deepEqual(w.S.titles(), []);
  w = await routed([R('do=offer; song=Muddy Boots', 'How about "Muddy Boots"?')], {}, inputs); w.S.sang.set('tom', w.sim.now()).set('Tom', w.sim.now()); const a = await ask(w, 'Tom', 'rock song?'); assert.match(inputs.at(-1).songs, /no_song_for_this_viewer_now/); assert.match(a.join(' '), /someone else/); assert.equal(w.S.offers.size, 0);
});
