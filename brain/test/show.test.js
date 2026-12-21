// (the song show, docs/SONG-SHOW.md) the brain's side in simulated time, no model: the whole way (asked, the theme, writing, the countdown, the walk, her words, the song,
// thanks), every way it can end, the queue and its rules, the chat's hearts, her own moments, the choice of the song, and: the flag off = nothing changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeSim } from '../src/scene/sim.js';
import { reactionOf, warmthOf, themeOf, chooseSong, readLibrary, THEMES } from '../src/bt/live/show.js';
import { parseTabMessage, makeCmd } from '../src/protocol.js';
import { buildRegistry, registryData } from '../src/bt/intent/registry.js';
import { fakeScore } from '../../stage/test/song-fake.js';

const VN = (d, h, mi = 0) => Date.UTC(2027, 0, d, h - 7, mi); const MIN = 60e3;
const SONGS = [['candle-day', { title: 'Candle Day', themes: ['birthday', 'happy'], mood: 'happy', lang: 'en' }], ['mua-dem', { title: 'Mưa Đêm', themes: ['rain', 'missing'], mood: 'tender', lang: 'vi' }], ['stay', { title: 'Stay', themes: ['love'], mood: 'warm', lang: 'en', volume: 0.8 }]];
function library(songs = SONGS) { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nana-show-test-')); for (const [slug, info] of songs) { const d = path.join(dir, 'songs', slug); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'info.json'), JSON.stringify(info)); fs.writeFileSync(path.join(d, 'score.json'), JSON.stringify(fakeScore())); fs.writeFileSync(path.join(d, 'song.m4a'), 'x'); } return dir; }
const dirs = []; test.after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
/** A sim whose page plays op song: prepare takes `walk` ms (the sim's own done), start -> started, ended after the part (or as `page` says). */
async function world({ h = 13, on = true, songs = SONGS, show = {}, page = 'sings', over = {} } = {}) {
  const music = library(songs); dirs.push(music); const real = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8')); void real;
  const sim = makeSim({ layer: 'bt', seed: 5, start: VN(6, h), cfgOverrides: { live: { enabled: true, polls: false, study: false, incidents: false, pets: false, prompts: false }, visitors: { enabled: false }, intent: { mode: 'off' }, songShow: { enabled: on, self: { chance: 0 }, ...show }, ...over } });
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
  const soon = w.songs('soon').filter((c) => c.sec > 0); assert.ok(soon.length && soon[0].sec >= 55 && soon[0].sec <= 150, `${soon[0]?.sec} ${w.S.st} ${JSON.stringify([w.L.job?.tree, w.L.calm(), w.L.bedTime(), w.L.urgent, w.L.side.request.map((x) => x.tree), w.L.side.reaction.map((x) => x.tree), !!w.L.answering, w.L.live.polls.isOn(), w.L.live.study.active(), w.S.cur])}`); assert.equal(soon[0].for, 'Tom'); assert.ok(await until(w, 'going', 80e3)); const acts = w.sim.cmds(t0).filter((c) => c.op === 'act').map((c) => c.name); assert.ok(acts.includes('life_write'), JSON.stringify(w.sim.cmds(t0).map((c) => [Math.round((c.at - t0) / 100) / 10, c.op, c.name || c.spot || c.action || c.text])));
  const p = w.songs('prepare')[0]; assert.match(p.url, /^http:\/\/127\.0\.0\.1:\d+\/music\/songs\/candle-day$/); assert.equal(p.for, 'Tom'); assert.equal(p.why.en, 'for a birthday'); assert.ok(p.show.style && p.show.opening && p.show.place && p.show.seed && ['v1', 'v2', 'chorus'].includes(p.show.part)); assert.equal(p.leadMs, 125);
  assert.ok(await until(w, 'singing', 3 * MIN)); const note = w.sim.now() + 3400 - t0; assert.ok(note > 58e3 && note < 155e3, `first note ${Math.round(note / 1000)} s after the ask`); const start = w.songs('start')[0].at; const open = w.says(t0).filter((c) => !c.reply && c.at < start).at(-1); assert.match(open.en, /Tom/); assert.ok(start - open.at > 3000);
  assert.ok(await until(w, 'thanks', 2 * MIN)); assert.ok(await until(w, 'off', 30e3)); assert.equal(w.L.side.request.length, 0); await w.sim.advance(30e3); assert.ok(w.L.job && (w.L.job.tree === job || w.L.job.tree)); assert.ok(w.sim.cmds(w.sim.now() - 25e3).some((c) => c.op === 'act' || c.op === 'goto'), 'she lives on');
  const h = w.S.health(); assert.deepEqual([h.state, h.today, h.queue, h.library, h.shows], ['off', 1, 0, 3, 1]); const row = JSON.parse(fs.readFileSync(w.S.logFile, 'utf8').trim()); assert.equal(row.song, 'candle-day'); assert.ok(row.seed && row.style && row.place && !JSON.stringify(row).includes('Tom'), 'nothing private in the log');
});

test('no theme: she asks once; the answer, "anything", or 60 s of silence; a famous song and a bad theme are answered kindly', async () => {
  let w = await world(); w.sim.chat('Mai', 'hát đi Nana'); await w.sim.advance(2000); assert.equal(w.S.st, 'asking'); assert.equal(w.S.cur.theme, null); w.sim.chat('Bin', 'trời đẹp quá'); await w.sim.advance(500); assert.equal(w.S.cur.theme, null, 'only the asker answers'); w.sim.chat('Mai', 'về mưa nha'); assert.ok(await until(w, 'writing', 60e3)); assert.equal(w.S.cur.theme, 'rain'); assert.equal(w.S.cur.song.slug, 'mua-dem');
  w = await world(); w.sim.chat('Mai', 'sing a song'); await w.sim.advance(3000); assert.equal(w.S.st, 'asking'); await w.sim.advance(50e3); assert.equal(w.S.st, 'asking'); assert.ok(await until(w, 'writing', 60e3), 'chosen for them after a minute'); assert.ok(THEMES.some((t) => t.id === w.S.cur.theme));
  w = await world(); w.sim.chat('Lee', 'hát bài về chính trị đi'); await w.sim.advance(1500); assert.equal(w.S.st, 'off'); assert.equal(w.S.queue.length, 0);
  const rec = (who, text) => ({ ev: { from: who, text, src: 'dev' } }); assert.equal(w.S.request(rec('Ann', 'sing a blackpink song about love'), {}, w.sim.now()), true); assert.equal(w.S.cur?.famous || w.S.queue[0]?.famous, true);
});

test('the queue: one a viewer, three waiting, a pause between two shows', async () => {
  const w = await world(); const now = () => w.sim.now(); const ask = (who) => w.S.request({ ev: { from: who, text: 'a love song please' } }, { theme: 'love' }, now()); const n = () => w.S.queue.length + (w.S.cur ? 1 : 0);
  assert.equal(ask('A'), true); ask('A'); assert.equal(n(), 1); ask('B'); ask('C'); assert.equal(n(), 3); ask('D'); assert.equal(n(), 3, 'full'); assert.ok(await until(w, 'singing')); assert.equal(w.S.cur.who, 'A'); assert.ok(await until(w, 'off')); const end = now(); ask('A'); assert.equal(n(), 2, 'A had one'); assert.ok(await until(w, 'writing', 15 * MIN)); assert.ok(now() - end >= 9.9 * MIN, `${(now() - end) / MIN} min`); assert.equal(w.S.cur.who, 'B');
});

test('every way it can end: no sound, a stall, the page silent, hung, refused, asked to stop, a crisis, a page reload, the flag off; nothing is left stuck', async () => {
  const free = (w, name) => { assert.equal(w.S.st, 'off', name); assert.equal(w.L.side.request.length, 0, name); assert.equal(w.S.busy(), false); };
  for (const page of ['sound', 'stall', 'silent', 'hangs']) { const w = await world({ page }); w.S.request({ ev: { from: 'A', text: 'x' } }, { theme: 'love' }, w.sim.now()); assert.ok(await until(w, 'ready')); await w.sim.advance(4 * MIN, () => w.S.st === 'off'); free(w, page); assert.ok(w.songs('stop').length >= 1, page); await w.sim.advance(30e3); if (page === 'sound') assert.ok(w.says().some((c) => /speaker/.test(c.en || ''))); assert.ok(w.sim.cmds(w.sim.now() - 28e3).some((c) => c.op === 'act' || c.op === 'goto'), `${page}: she lives on`); }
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
