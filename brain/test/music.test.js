// The music director: catalog table -> scored picks by the live situation, loudness gain, no repeats, silence breaks,
// song changes only at song end (a strong scene change cross-fades). Includes a 24 h simulated run (table of plays).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCatalog, selectTrack, trackVolume, MusicPlayer, SCENES } from '../src/music.js';
import { seededRandom, mkTmp } from '../src/util.js';
import { tmpCfg } from './helpers.js';

const MUSIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../music');
const cfg = tmpCfg();
const M = cfg.music;
const tracks = loadCatalog(MUSIC_DIR, { requireFiles: false }); // (the mp3 files are not in git: the table alone)
const JUN = Date.UTC(2026, 5, 10, 5), DEC = Date.UTC(2026, 11, 20, 5);
const pick = (sit, o = {}) => selectTrack(tracks, { now: JUN, ...sit }, M, { rand: seededRandom(3), ...o });

test('the catalog: one table, every row complete, every scene has tracks', () => {
  assert.ok(tracks.length >= 35, `${tracks.length} tracks`);
  const files = fs.readdirSync(MUSIC_DIR).filter((f) => f.endsWith('.mp3'));
  for (const f of files) assert.ok(tracks.some((t) => t.file === f), `${f} has a row`);
  for (const t of tracks) {
    assert.ok(t.scenes.length && t.scenes.every((s) => SCENES.includes(s)), `${t.file}: ${t.scenes}`);
    assert.ok(t.lufs < -5 && t.lufs > -40 && t.durSec >= 60 && t.set && t.energy >= 1 && t.energy <= 3, t.file);
  }
  const per = Object.fromEntries(SCENES.map((s) => [s, tracks.filter((t) => t.scenes.includes(s)).length]));
  for (const s of SCENES) assert.ok(per[s] >= 3, `scene ${s}: ${per[s]}`);
  assert.ok(tracks.find((t) => t.fav && /garden-nocturne/.test(t.file)));
});

test('loudness: the gain brings every track to the target level (up to the volume 1)', () => {
  let capped = 0;
  for (const t of tracks) {
    const v = trackVolume(t, M);
    assert.ok(v > 0 && v <= 1);
    const level = t.lufs + 20 * Math.log10(v);
    if (v < 1) assert.ok(Math.abs(level - M.targetLufs) < 0.2, `${t.file} ${level}`); else { capped++; assert.ok(level < M.targetLufs); }
  }
  assert.ok(capped <= 4, `${capped} tracks too quiet to reach the target`);
  assert.equal(trackVolume({ lufs: M.targetLufs }, M), 1);
});

test('situations give plausible picks', () => {
  const has = (t, ...s) => s.some((x) => t.scenes.includes(x));
  let study = 0;
  for (let i = 0; i < 10; i++) {
    const r = seededRandom(i + 1);
    assert.ok(has(pick({ hour: 2, weather: 'clear' }, { rand: r }), 'sleep', 'night'));
    assert.ok(has(pick({ hour: 14, weather: 'rain' }, { rand: r }), 'rain', 'day', 'kitchen'));
    assert.ok(has(pick({ hour: 14, weather: 'snow' }, { rand: r }), 'snow', 'day'));
    assert.ok(has(pick({ hour: 9, weather: 'clear', act: 'life_cook' }, { rand: r }), 'kitchen', 'morning'));
    if (has(pick({ hour: 12, weather: 'clear', study: true }, { rand: r }), 'study')) study += 1;
    assert.ok(has(pick({ hour: 15, weather: 'clear', asleep: true }, { rand: r }), 'sleep'));
  }
  assert.ok(study >= 7, `a study song nearly every time (${study}/10; six are left since the guqin ones went)`);
  const fav = new Set(); for (let i = 0; i < 20; i++) fav.add(pick({ hour: 17, weather: 'clear', act: 'life_swing' }, { rand: seededRandom(i + 1) }).file);
  assert.ok([...fav].some((f) => /garden-nocturne/.test(f)), 'the favourite comes up at the swing / sunset');
});

test('christmas tracks only inside the holiday window (real Vietnam date)', () => {
  for (let i = 0; i < 30; i++) {
    assert.ok(!pick({ hour: 19 }, { rand: seededRandom(i + 1) }).scenes.includes('christmas'), 'June');
  }
  const xm = new Set(); for (let i = 0; i < 40; i++) xm.add(pick({ hour: 19, now: DEC }, { rand: seededRandom(i + 1) }).scenes.includes('christmas'));
  assert.ok(xm.has(true), 'December evening: some christmas song');
});

test('no repeat within noRepeatHours, never two in a row of the same set', () => {
  const pl = new MusicPlayer({ cfg, rand: seededRandom(5) });
  let now = DEC; const seq = [];
  for (let i = 0; i < 40; i++) {
    const a = pl.start(tracks, { hour: 19, weather: 'clear', now }, now, 1, 'test');
    seq.push({ file: a.track.file, set: a.track.set, at: now });
    now += 3 * 60e3;
  }
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i].set, seq[i - 1].set, `${i}: ${seq[i].set}`);
  for (let i = 0; i < seq.length; i++) for (let j = 0; j < i; j++) if (seq[i].file === seq[j].file) assert.ok(seq[i].at - seq[j].at >= M.noRepeatHours * 3600e3 || i - j > 30, `repeat ${i} ${j}`);
});

test('the player: change only at song end, silence break after 2-4 songs for 3-8 min, strong scene = long cross-fade', () => {
  const pl = new MusicPlayer({ cfg, rand: seededRandom(9) });
  const sit = { hour: 19, weather: 'clear', act: '' };
  let now = DEC; const acts = [];
  const first = pl.tick(tracks, sit, now); assert.equal(first.op, 'play');
  let cur = first, songs = 1, breaks = 0, since = 1;
  for (let t = 0; t < 4 * 3600; t++) { // 4 h, 1 s ticks
    now += 1000;
    const a = pl.tick(tracks, sit, now);
    if (!a) continue;
    acts.push({ a, at: now });
    if (a.op === 'play') {
      if (cur.op === 'play') { const left = pl.cur && (cur.endsAt ?? 0); void left; }
      songs++; since++; cur = a;
    } else { assert.equal(a.op, 'stop'); breaks++; assert.ok(since >= M.tracksBeforeBreak[0], `${since} songs before the break`); since = 0; cur = a; }
  }
  assert.ok(breaks >= 2, `breaks ${breaks}`);
  // timing: every play after a play comes within endLead of the previous song's end
  for (let i = 1; i < acts.length; i++) {
    const p = acts[i - 1], c = acts[i];
    if (p.a.op === 'play' && c.a.op === 'play') assert.ok(Math.abs((c.at - p.at) - p.a.track.durSec * 1000) <= M.endLeadSec * 1000 + 1000, `song cut: ${c.at - p.at} vs ${p.a.track.durSec}s`);
    if (p.a.op === 'stop' && c.a.op === 'play') { const gap = (c.at - p.at) / 60e3; assert.ok(gap >= M.breakMin[0] && gap <= M.breakMin[1] + 0.2, `break ${gap} min`); }
    if (p.a.op === 'play' && c.a.op === 'stop') assert.ok(Math.abs((c.at - p.at) - p.a.track.durSec * 1000) <= M.endLeadSec * 1000 + 1000);
  }
  // strong scene: study starts in the middle of a song -> a study-fitting song after >= strongMinPlaySec, long fade
  const pl2 = new MusicPlayer({ cfg, rand: seededRandom(2) });
  let n = DEC; pl2.tick(tracks, { hour: 12, weather: 'clear' }, n);
  n += 20e3; assert.equal(pl2.tick(tracks, { hour: 12, weather: 'clear', study: true }, n), null, 'too soon after the start');
  n += (M.strongMinPlaySec + 1) * 1000;
  const s = pl2.tick(tracks, { hour: 12, weather: 'clear', study: true }, n);
  assert.ok(s && s.op === 'play' && s.fade === M.strongFadeSec && s.track.scenes.includes('study'), JSON.stringify(s && { op: s.op, f: s.fade }));
  assert.equal(pl2.tick(tracks, { hour: 12, weather: 'clear', study: true }, n + 5000), null, 'answered once');
});

test('catalog table: a new row is picked up (columns by header), a missing mp3 is skipped', () => {
  const dir = mkTmp('nana-m-');
  fs.writeFileSync(path.join(dir, 'catalog.md'), '| File | Title | Set | Scenes | E | LUFS | Dur | Fav |\n|---|---|---|---|---|---|---|---|\n| a.mp3 | A | s1 | rain night | 1 | -18.5 | 2:30 | 1 |\n| b.mp3 | B | s2 | day | 2 | -12 | 1:05:00 | |\n');
  fs.writeFileSync(path.join(dir, 'a.mp3'), 'x');
  const t = loadCatalog(dir);
  assert.deepEqual(t.map((x) => [x.file, x.durSec, x.fav, x.lufs]), [['a.mp3', 150, true, -18.5]]);
  assert.equal(loadCatalog(dir, { requireFiles: false })[1].durSec, 3900);
});

test('24 h simulated run (game clock: 90 real minutes a game day, rain / snow days, meals, a swing hour, one study session, sleep at night, December)', (t) => {
  const pl = new MusicPlayer({ cfg, rand: seededRandom(11) });
  const counts = new Map(tracks.map((x) => [x.file, 0])); const secs = new Map(tracks.map((x) => [x.file, 0]));
  let now = DEC, last = null, silence = 0, silenceAsleep = 0, asleepSec = 0, plays = 0, lastAt = now;
  const END = DEC + 24 * 3600e3;
  const situation = (ms) => {
    const gd = (ms - DEC) / (90 * 60e3), day = Math.floor(gd), hour = (gd - day) * 24;
    const weather = ['clear', 'clear', 'rain', 'clear', 'snow', 'clear'][day % 6];
    const act = hour >= 8 && hour < 9 ? 'life_water' : hour >= 11 && hour < 12.5 ? 'life_cook' : hour >= 17 && hour < 18 ? 'life_swing' : '';
    const real = (ms - DEC) / 3600e3;
    return { hour, weather, act, asleep: hour >= 22.5 || hour < 5, study: real >= 10 && real < 10.25 };
  };
  let playing = false;
  const log = [];
  for (; now < END; now += 1000) {
    const sit = situation(now);
    const a = pl.tick(tracks, sit, now);
    if (sit.asleep) asleepSec++;
    if (playing) secs.set(last, secs.get(last) + 1); else { silence++; if (sit.asleep) silenceAsleep++; }
    if (a?.op === 'play') { counts.set(a.track.file, counts.get(a.track.file) + 1); last = a.track.file; playing = true; plays++; log.push({ at: now, file: a.track.file, set: a.track.set, vol: a.volume, why: a.why, sit }); }
    if (a?.op === 'stop') playing = false;
  }
  const rows = tracks.map((x) => ({ file: x.file.replace(/^yt-|\.mp3$/g, '').slice(0, 42), plays: counts.get(x.file), min: Math.round(secs.get(x.file) / 60), scenes: x.scenes.join(' ') })).sort((a, b) => b.plays - a.plays);
  const lines = rows.map((r) => `${String(r.plays).padStart(3)}x ${String(r.min).padStart(4)} min  ${r.file}  [${r.scenes}]`);
  t.diagnostic(`24 h: ${plays} songs, silence ${Math.round(silence / 60)} min of 1440, ${rows.filter((r) => r.plays).length}/${tracks.length} tracks used\n${lines.join('\n')}`);
  if (process.env.MUSIC_SIM) console.log(lines.join('\n'), `\n${plays} songs, silence ${Math.round(silence / 60)} min, vol range ${Math.min(...log.map((l) => l.vol))}..${Math.max(...log.map((l) => l.vol))}`);
  assert.ok(rows.filter((r) => r.plays).length >= 20, 'variety');
  assert.ok(silence / 60 >= 100 && silence / 60 <= 450, `silence ${silence / 60} min`);
  for (let i = 1; i < log.length; i++) { if (!/strong|asked/.test(log[i].why)) assert.notEqual(log[i].set, log[i - 1].set); }
  const repeats = log.filter((l, i) => log.slice(0, i).some((p) => p.file === l.file && l.at - p.at < M.noRepeatHours * 3600e3 && !/strong/.test(l.why)) && !l.sit.asleep);
  assert.ok(repeats.length <= 2, `${repeats.length} repeats within ${M.noRepeatHours} h (asleep excluded: relaxed)`);
  assert.ok(asleepSec > 3600, 'the sim has sleeping hours');
  assert.ok(silenceAsleep <= 3, `silence while asleep: ${silenceAsleep} s (no breaks at night)`);
  const night = log.filter((l) => l.sit.asleep && /strong|song-end/.test(l.why));
  assert.ok(night.length && night.every((l) => tracks.find((x) => x.file === l.file).scenes.some((s) => ['sleep', 'night'].includes(s))), 'sleeping hours: sleep / night songs');
});

test('asleep: no silence break, tracks follow each other; a break running when she falls asleep is cut', () => {
  const pl = new MusicPlayer({ cfg, rand: seededRandom(5) });
  let now = DEC; const sit = { hour: 2, weather: 'clear', asleep: true };
  const acts = []; const end = now + 8 * 3600e3;
  for (; now < end; now += 1000) { const a = pl.tick(tracks, sit, now); if (a) acts.push(a); }
  assert.ok(acts.length >= 3 && acts.every((a) => a.op === 'play'), 'only plays, never a stop: ' + acts.map((a) => a.op).join());
  const pl2 = new MusicPlayer({ cfg, rand: seededRandom(6) });
  pl2.tick(tracks, { hour: 12, weather: 'clear' }, DEC); pl2.startBreak(DEC + 1000, 'test');
  const a = pl2.tick(tracks, { hour: 23, weather: 'clear', asleep: true }, DEC + 5000);
  assert.ok(a && a.op === 'play', 'sleep ends the break at once');
});
