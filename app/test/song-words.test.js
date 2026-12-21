// When each word is sung (scripts/song/words.mjs): the two answers of ElevenLabs -> the lines; no network here. And the library itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cleanLyrics, wordsOf, layWords, hashOf, applyWords, songWords } from '../../scripts/song/words.mjs';

const cut = (t) => wordsOf(t).map(([a, b]) => t.slice(a, b)); const say = (text, t0, step) => [...text].map((c, i) => ({ text: c, start: t0 + i * step, end: t0 + (i + 1) * step }));

test('the words of a line in every script', () => {
  assert.deepEqual(cut('Stomp, stomp, muddy boots! (hey!)'), ['Stomp,', 'stomp,', 'muddy', 'boots!', '(hey!)']); assert.deepEqual(cut('Dậy đi thôi!'), ['Dậy', 'đi', 'thôi!']);
  assert.deepEqual(cut('汤在唱歌！'), ['汤', '在', '唱', '歌！']); assert.deepEqual(cut('누가 먹었어?'), ['누가', '먹었어?']); assert.deepEqual(cut('¡Pío, pío!'), ['¡Pío,', 'pío!']);
  assert.deepEqual(cleanLyrics('[Chorus]\n a \r\n\nb'), ['a', 'b']);
});

test('the known words get their times; a word stretched over the band takes the time a listener heard; a line cut by the band becomes two', () => {
  const lines = ['Hello you', 'la la']; const ch = [...say('Hello', 1, 0.1), ...say(' ', 1.5, 0.1), ...say('you', 1.6, 0.1), ...say('la', 3, 4), ...say(' ', 11, 0.1), ...say('la', 12, 0.1)];
  const heard = { words: [{ type: 'word', text: 'Hello', start: 1, end: 1.5 }, { type: 'word', text: 'you', start: 1.6, end: 1.9 }, { type: 'word', text: 'la', start: 3.4, end: 3.7 }, { type: 'word', text: 'la', start: 12, end: 12.2 }] };
  const L = layWords(lines, { characters: ch }, heard); assert.deepEqual(L.map((l) => [l.i, l.text]), [[0, 'Hello you'], [1, 'la'], [1, 'la']]); assert.deepEqual(L[0].w, [[1, 1.5, 0, 5], [1.6, 1.9, 6, 9]]); assert.equal(L[1].t0, 3.4); assert.ok(L[1].t1 < 4); assert.equal(L[2].t0, 12);
  const alone = layWords(lines, { characters: ch }, null); assert.ok(alone[1].t1 - alone[1].t0 <= 1.4, 'no listener: cut short');
  assert.throws(() => layWords(['quite another song than this'], { characters: say('no', 0, 1) }), /letters/);
});

test('kept on disk, asked once; changed lyrics are not laid in; the key is in no error', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'words-')); fs.writeFileSync(path.join(d, 'lyrics.txt'), 'Hi you\n'); fs.writeFileSync(path.join(d, 'song.m4a'), 'x'); fs.writeFileSync(path.join(d, 'score.json'), JSON.stringify({ lines: [], linesFrom: 'spread', dur: 9 })); let n = 0;
  const net = async (u) => { n += 1; return /forced/.test(u) ? Response.json({ characters: say('Hi you', 1, 0.1) }) : new Response('no', { status: 500 }); };
  assert.equal((await songWords(d, { key: 'SECRET', fetchImpl: net })).asked, true); assert.equal((await songWords(d, { key: null, fetchImpl: net })).asked, false); assert.equal(n, 2);
  const s = JSON.parse(fs.readFileSync(path.join(d, 'score.json'), 'utf8')); assert.equal(s.linesFrom, 'heard'); assert.equal(s.dur, 9); assert.equal(s.lines[0].w.length, 2);
  fs.writeFileSync(path.join(d, 'lyrics.txt'), 'Other words\n'); assert.equal(applyWords(d), 0);
  await assert.rejects(songWords(d, { key: 'SECRET', fetchImpl: async () => new Response('bad key SECRET', { status: 401 }) }), (e) => /401/.test(e.message) && !/SECRET/.test(e.message)); fs.rmSync(d, { recursive: true });
});

test('the library: every song with lyrics has its words heard, in order, inside the song', () => {
  const S = new URL('../../music/songs/', import.meta.url).pathname;
  for (const s of fs.readdirSync(S)) { const d = path.join(S, s); if (!fs.existsSync(path.join(d, 'lyrics.txt'))) continue; const sc = JSON.parse(fs.readFileSync(path.join(d, 'score.json'), 'utf8')); assert.equal(sc.linesFrom, 'heard', s); const all = sc.lines.flatMap((l) => l.w);
    all.forEach((w, i) => { assert.ok(w[1] > w[0] && w[1] <= sc.dur + 0.5, `${s} word ${i}`); if (i) assert.ok(w[0] >= all[i - 1][0], `${s} order ${i}`); }); assert.ok(sc.lines.every((l) => l.t1 - l.t0 < 9.5), `${s}: a line stays too long`);
    assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'words.json'), 'utf8')).of, hashOf(cleanLyrics(fs.readFileSync(path.join(d, 'lyrics.txt'), 'utf8'))), s); }
});
