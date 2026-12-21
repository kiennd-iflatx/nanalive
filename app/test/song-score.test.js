// The song tool (scripts/song/score.py, scripts/song-add.js) on a song made here: 100 bpm, a voice-like tone in phrases over a kick, a hat and a pad in stereo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { guessLang, guessThemes, slugOf, guessMood } from '../../scripts/song-add.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); const has = spawnSync('python3', ['-c', 'import librosa, scipy'], { encoding: 'utf8' }).status === 0;
const SR = 22050; const DUR = 168; const BEAT = 0.6; const PH = []; for (let t = 4.8; t < 160; t += 6) PH.push([t, t + 4.1]);
function song(file) {
  const n = SR * DUR; const b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  const NOTE = [330, 370, 415, 494, 440, 392]; let ph = 0; let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  for (let i = 0; i < n; i += 1) {
    const t = i / SR; const loud = t > 108 ? 1.7 : t > 55 ? 1.2 : 0.8; const q = t % BEAT; const bar = Math.floor(t / BEAT) % 4; const kick = Math.sin(2 * Math.PI * (55 + 60 * Math.exp(-q * 40)) * q) * Math.exp(-q * 14) * (bar === 0 ? 0.42 : 0.24) * loud; const hat = rnd() * Math.exp(-((t + 0.3) % BEAT) * 60) * 0.07 * loud;
    const root = [110, 98, 130.8, 82.4][Math.floor(t / 2.4) % 4]; const pad = (Math.sin(2 * Math.PI * root * t) + Math.sin(2 * Math.PI * root * 1.5 * t)) * 0.035 * loud; const side = Math.sin(2 * Math.PI * root * 4.01 * t) * 0.03 * loud;
    let v = 0; const p = PH.find((x) => t >= x[0] && t < x[1]); if (p) { const u = t - p[0]; const s = Math.floor(u / 0.6); const f0 = NOTE[(s + Math.floor(p[0])) % 6] * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * t)); ph += f0 / SR; const env = Math.min(1, (u % 0.6) / 0.05 + 0.35) * Math.min(1, u / 0.06, (p[1] - t) / 0.12); for (let h = 1; h <= 8; h += 1) v += Math.sin(2 * Math.PI * ph * h) * [0, 0.5, 0.9, 0.7, 0.3, 0.22, 0.16, 0.1, 0.06][h]; v *= 0.13 * env * loud; }
    const L = kick + hat + pad + side + v; const R = kick + hat + pad - side + v; b.writeInt16LE(Math.max(-1, Math.min(1, L * 0.6)) * 32767, 44 + i * 4); b.writeInt16LE(Math.max(-1, Math.min(1, R * 0.6)) * 32767, 46 + i * 4);
  }
  fs.writeFileSync(file, b);
}

test('a song -> its score: the beat, the phrases, the mouth, three parts, the lines', { skip: !has && 'no python librosa here', timeout: 240000 }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nana-song-test-'));
  try {
    const wav = path.join(dir, 's.wav'); song(wav); const words = path.join(dir, 'l.txt'); fs.writeFileSync(words, `[Verse]\n${PH.map((_, i) => `this is the line number ${i}`).join('\n')}\n`);
    const r = spawnSync('python3', [path.join(ROOT, 'scripts/song/score.py'), wav, path.join(dir, 'score.json'), '--lyrics', words], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr.slice(-600));
    const s = JSON.parse(fs.readFileSync(path.join(dir, 'score.json'), 'utf8')); const bpm = s.bpm; assert.ok([0.5, 1, 2].some((k) => Math.abs(bpm - 100 * k) < 2.5), `bpm ${bpm}`);
    const near = PH.filter((p) => s.phrases.some((q) => Math.abs(q[0] - p[0]) < 0.35)).length; assert.ok(near / PH.length > 0.8, `phrases found ${near}/${PH.length}`);
    // the mouth: open in the phrases, shut between them, no flutter
    let on = 0; let off = 0; let nOn = 0; let nOff = 0; let flips = 0; let was = false; const open = [...s.mouth.open].map(Number);
    open.forEach((o, i) => { const t = i / 25; const p = PH.some((x) => t > x[0] + 0.3 && t < x[1] - 0.3); const quiet = !PH.some((x) => t > x[0] - 0.4 && t < x[1] + 0.5); if (p) { nOn += 1; on += o > 0; } else if (quiet) { nOff += 1; off += o > 1; } if ((o > 1) !== was) { was = !was; flips += 1; } });
    assert.ok(on / nOn > 0.85, `open ${on / nOn}`); assert.ok(off / nOff < 0.08, `open in the pauses ${off / nOff}`); assert.ok(flips / 2 < PH.length * 5, `${flips} flips`);
    for (const [k, p] of Object.entries(s.parts)) { assert.ok(p.t1 - p.t0 >= 44 && p.t1 - p.t0 <= 61, `${k} ${p.t1 - p.t0}`); assert.ok(s.phrases.some((q) => q[0] - p.t0 > 0.2 && q[0] - p.t0 < 0.6), `${k} starts on a sung phrase`); }
    assert.ok(s.parts.chorus.energy > s.parts.v1.energy); assert.ok(s.parts.v1.t0 < s.parts.v2.t0); const ov = (a, b) => Math.max(0, Math.min(a.t1, b.t1) - Math.max(a.t0, b.t0)); assert.ok(ov(s.parts.v1, s.parts.v2) < 12 && ov(s.parts.v1, s.parts.chorus) < 12, JSON.stringify(s.parts));
    assert.equal(s.lines.length, PH.length); assert.ok(s.lines.every((l, i) => l.t1 > l.t0 && (!i || l.t0 >= s.lines[i - 1].t0))); assert.equal(s.mouth.shape.length, s.mouth.open.length);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('the guesses: slug, language, themes, mood', () => {
  assert.equal(slugOf('Đêm Trăng & Em'), 'dem-trang-em'); assert.equal(guessLang('Em ơi đừng khóc'), 'vi'); assert.equal(guessLang('사랑해요'), 'ko'); assert.equal(guessLang('ありがとう'), 'ja'); assert.equal(guessLang('晚安'), 'zh'); assert.equal(guessLang('hold me tonight'), 'en'); assert.equal(guessLang(''), null);
  assert.equal(guessThemes('Happy Birthday Song')[0], 'birthday'); assert.ok(guessThemes('Under the Moon', 'I miss you tonight, the moon is high').includes('missing')); assert.equal(guessMood(['breakup'], {}), 'sad');
});
