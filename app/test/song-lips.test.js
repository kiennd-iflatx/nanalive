// Her lips on the words of a song (scripts/song/lips.mjs): which sounds the letters stand for, in seven languages; when the mouth opens, shuts and presses together;
// every song of the library: with the voice itself, not with the band (owner 21/12: "lipsync chưa khớp lắm").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { soundsOf, lipsOf, FPS } from '../../scripts/song/lips.mjs';
import { readScore } from '../../stage/src/song/score.js';
import { singMouth, SING_MOUTH } from '../../stage/src/nana/sing-face.js';

const SONGS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'music', 'songs');
const say = (w, l) => soundsOf(w, l).map((x) => x[1]).join('');

test('letters -> sounds: a word of each language', () => {
  for (const [w, l, s] of [['boots', 'en', 'mull'], ['move', 'en', 'muf'], ['right', 'en', 'lail'], ['stuck', 'en', 'llal'], ['chapeau', 'fr', 'lamo'], ['les', 'fr', 'le'], ['quiere', 'es', 'liele'], ['phút', 'vi', 'ful'], ['thơm', 'vi', 'lem'], ['ネコ', 'ja', 'lelo'], ['ま', 'ja', 'ma'], ['跑', 'zh', 'mau'], ['방', 'ko', 'mal'], ['섬', 'ko', 'lom']]) assert.equal(say(w, l), s, w);
  for (const [w, l] of [['through', 'en'], ['sleeping', 'en'], ['ruisseau', 'fr'], ['izquierdo', 'es'], ['nghiêng', 'vi'], ['ぜんいん', 'ja'], ['肚子', 'zh'], ['꼬꼬댁', 'ko']]) assert.equal(soundsOf(w, l).reduce((n, x) => n + x[0], 0), w.length, `${w}: every letter once`);
});

test('a word: pressed on m and p, open on the vowel, shut before and after; a held note as long as the voice', () => {
  const lines = [{ i: 0, t0: 1, t1: 1.5, text: 'mama', w: [[1, 1.4, 0, 4]] }]; const letters = [[100, 10], [110, 10], [120, 10], [130, 10]]; const at = (m, t) => [Number(m.open[Math.round(t * FPS)]), m.shape[Math.round(t * FPS)]];
  const m = lipsOf(lines, letters, 'en', 4); assert.equal(at(m, 0.5)[1], '-'); assert.deepEqual(at(m, 1.0), [0, 'm']); assert.ok(at(m, 1.08)[0] >= 5 && at(m, 1.08)[1] === 'a'); assert.deepEqual(at(m, 1.21), [0, 'm']); assert.equal(at(m, 1.8)[1], '-');
  const voice = Array.from({ length: 200 }, (_, i) => (i >= 50 && i < 125 ? 8 : 0)).join(''); const h = lipsOf(lines, letters, 'en', 4, voice); assert.ok(at(h, 2.3)[0] >= 5, 'held'); assert.equal(at(h, 2.8)[1], '-', 'and let go');
});

test('every song: the mouth goes with the voice', () => {
  for (const s of fs.readdirSync(SONGS)) {
    const f = path.join(SONGS, s, 'score.json'); const wf = path.join(SONGS, s, 'words.json'); if (!fs.existsSync(f) || !fs.existsSync(wf)) continue; const W = JSON.parse(fs.readFileSync(wf, 'utf8')); if (!W.letters || !W.voice) continue; const score = readScore(JSON.parse(fs.readFileSync(f, 'utf8'))); const M = {}; assert.equal(score.raw.mouthFrom, 'words', s);
    let silent = 0; let wrong = 0; let sung = 0; let shut = 0; const seen = new Set();
    for (let t = 1; t < score.dur - 1; t += 1 / 30) { score.mouth(t, M); const k = singMouth(M.open, M.shape, M.on); seen.add(k); assert.ok(SING_MOUTH[k], k); const v = W.voice.slice(Math.round(t * FPS) - 5, Math.round(t * FPS) + 6); const open = M.open >= 0.12; if (/^0+$/.test(v)) { silent += 1; if (open) wrong += 1; } else if (!/[0-4]/.test(v)) { sung += 1; if (!M.on) shut += 1; } }
    assert.ok(wrong / silent < 0.05, `${s}: open while she is silent ${((100 * wrong) / silent).toFixed(0)} %`); assert.ok(shut / sung < 0.15, `${s}: no word while she sings ${((100 * shut) / sung).toFixed(0)} %`); assert.ok(seen.has('press') && seen.size > 12, `${s}: ${seen.size} mouths`);
  }
});
