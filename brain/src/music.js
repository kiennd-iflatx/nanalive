// Music: music/catalog.md is the ONE source of tracks (file, set, scenes, energy, loudness, duration, fav);
// brain/config.json "music" holds the numbers. selectTrack() scores the live situation; MusicPlayer decides WHEN
// (song change only at song end, a silence break every few songs, a long crossfade on a strong scene change).
import fs from 'node:fs';
import path from 'node:path';

export const SCENES = ['morning', 'day', 'garden', 'kitchen', 'chill', 'sunset', 'evening', 'night', 'sleep', 'rain', 'snow', 'study', 'christmas'];

const H = { file: 'file', title: 'title', set: 'set', license: 'license', scenes: 'scenes', e: 'energy', lufs: 'lufs', dur: 'dur', fav: 'fav', notes: 'notes' };

function parseDur(s) {
  const m = String(s || '').match(/^(?:(\d+):)?(\d+):(\d+)$/);
  return m ? (+(m[1] || 0)) * 3600 + (+m[2]) * 60 + (+m[3]) : 0;
}

// Reads the table (columns found by the header names, so a column can be added or moved). A row whose mp3 is missing
// is skipped, unless requireFiles is false (tests).
export function loadCatalog(musicDir, { requireFiles = true } = {}) {
  const file = path.join(musicDir, 'catalog.md');
  const tracks = [];
  if (!fs.existsSync(file)) return tracks;
  let cols = null;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cells[0]?.toLowerCase() === 'file') { cols = {}; cells.forEach((c, i) => { const k = H[c.toLowerCase()]; if (k) cols[k] = i; }); continue; }
    if (!cols || cols.file == null || !/\.(mp3|m4a|wav)$/i.test(cells[cols.file] || '')) continue;
    const get = (k) => (cols[k] == null ? '' : cells[cols[k]] || '');
    const fileName = get('file');
    if (requireFiles && !fs.existsSync(path.join(musicDir, fileName))) continue;
    const scenes = get('scenes').split(/[\s,]+/).filter(Boolean);
    const lufs = parseFloat(get('lufs'));
    tracks.push({
      file: fileName, title: get('title') || fileName, set: get('set') || fileName, license: get('license'),
      scenes, energy: Math.max(1, Math.min(3, parseInt(get('energy'), 10) || 2)), lufs: Number.isFinite(lufs) ? lufs : null,
      durSec: parseDur(get('dur')), fav: /^(1|x|yes)$/i.test(get('fav')),
      feel: get('notes'), fits: scenes.join(', '),
    });
  }
  return tracks;
}

// Per-track gain from the measured loudness: every track lands at M.targetLufs (the volume is the page's
// <audio>.volume, 0..1, so a track quieter than the target can only be raised up to 1).
export function trackVolume(track, M) {
  const master = M.master ?? 1;
  if (track.lufs == null) return Math.round(master * 0.5 * 1000) / 1000;
  return Math.round(Math.min(1, master * 10 ** ((M.targetLufs - track.lufs) / 20)) * 1000) / 1000;
}

// Real Vietnam date as "MM-DD" (UTC+7), for the holiday windows.
export function vnMonthDay(ms) { const d = new Date(ms + 7 * 3600e3); return `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; }
function inWindow(md, from, to) { return from <= to ? md >= from && md <= to : md >= from || md <= to; }

// The scene weights of the situation: { w, fav, energy }.
// sit: { hour, weather, act, asleep, study, now(ms), hint: {tag}|null }
export function situationScenes(sit, M) {
  const w = {};
  const add = (obj) => { for (const [s, v] of Object.entries(obj || {})) w[s] = (w[s] || 0) + v; };
  const hour = Number.isFinite(sit.hour) ? sit.hour : 12;
  const band = M.hours.find((b) => hour >= b.from && hour < b.to) || M.hours[0];
  add(band.scenes);
  const wx = String(sit.weather || '').toLowerCase();
  for (const [k, sc] of Object.entries(M.weather || {})) if (wx.includes(k)) add(sc);
  let fav = !!(M.favHours && hour >= M.favHours[0] && hour < M.favHours[1]);
  const act = sit.act || '';
  for (const a of M.acts || []) if (new RegExp(a.match, 'i').test(act)) { add(a.scenes); if (a.fav) fav = true; }
  if (sit.study) add(M.study);
  if (sit.asleep) add(M.asleep);
  if (sit.hint?.tag) add(M.tags?.[sit.hint.tag]);
  const md = vnMonthDay(sit.now ?? Date.now());
  for (const h of M.holidays || []) if (inWindow(md, h.from, h.to)) w[h.scene] = (w[h.scene] || 0) + h.bonus;
  return { w, fav, energy: sit.asleep ? 1 : band.energy };
}

// Scores every track, high first. Hard rule: a holiday scene only inside its window.
export function scoreTracks(tracks, sit, M, { lastSet = null } = {}) {
  const { w, fav, energy } = situationScenes(sit, M);
  const md = vnMonthDay(sit.now ?? Date.now());
  const closed = new Set((M.holidays || []).filter((h) => !inWindow(md, h.from, h.to)).map((h) => h.scene));
  const out = [];
  for (const t of tracks) {
    if (t.scenes.some((s) => closed.has(s))) continue;
    let sc = 0;
    for (const s of t.scenes) sc += w[s] || 0;
    const matched = sc > 0;
    if (fav && t.fav) sc += M.favBonus;
    if (lastSet && t.set === lastSet) sc -= M.setPenalty;
    if (t.durSec > M.longSec && !sit.asleep) sc -= M.longPenalty; // (a 23-minute track is for sleeping)
    sc -= M.energyPenalty * Math.abs(t.energy - energy);
    out.push({ track: t, score: sc, matched });
  }
  return out.sort((a, b) => b.score - a.score);
}

// Picks among the best few (weighted by score), skipping what played in the last noRepeatHours. rand() in [0,1).
export function selectTrack(tracks, sit, M, { recent = [], now = sit.now ?? Date.now(), lastSet = null, curFile = null, rand = Math.random } = {}) {
  if (!tracks.length) return null;
  const ranked = scoreTracks(tracks, sit, M, { lastSet });
  if (!ranked.length) return null;
  const since = now - (sit.asleep ? Math.min(M.noRepeatHours, M.noRepeatAsleepHours ?? 0.5) : M.noRepeatHours) * 3600e3; // (asleep: the no-repeat window is short, the sleep + night tracks must last all night)
  const playedAt = new Map();
  for (const r of recent) playedAt.set(r.file, Math.max(playedAt.get(r.file) || 0, r.at));
  let fresh = ranked.filter((r) => r.track.file !== curFile && !((playedAt.get(r.track.file) || -Infinity) >= since));
  if (fresh.length < 2) { // small pool: the least recently played ones, never the current one
    fresh = ranked.filter((r) => r.track.file !== curFile).sort((a, b) => (playedAt.get(a.track.file) || 0) - (playedAt.get(b.track.file) || 0)).slice(0, Math.max(2, M.pickAmong));
  }
  const other = fresh.filter((r) => r.track.set !== lastSet); // never two in a row of the same set / artist, if anything else is left
  if (other.length) fresh = other;
  if (fresh.some((r) => r.matched)) fresh = fresh.filter((r) => r.matched);
  if (!fresh.length) return null;
  const top = fresh.slice(0, M.pickAmong).map((r) => ({ ...r, s: r.score + rand() * M.jitter }));
  top.sort((a, b) => b.s - a.s);
  const floor = top[top.length - 1].s;
  const wts = top.map((r) => r.s - floor + 0.5);
  let x = rand() * wts.reduce((a, b) => a + b, 0), i = 0;
  while (i < wts.length - 1 && x >= wts[i]) { x -= wts[i]; i++; }
  return top[i].track;
}

// The live DJ: tick() is called every brain step with the situation; returns null or an action
//   { op: 'play', track, volume, fade, why }  |  { op: 'stop', fade, why }.
export class MusicPlayer {
  constructor({ cfg, rand = Math.random }) {
    this.M = cfg.music;
    this.rand = rand;
    this.cur = null; // { track, startedAt, endsAt }
    this.recent = []; // { file, at }
    this.lastSet = null;
    this.sinceBreak = 0;
    this.playedSec = 0; // music since the last break
    this.breakAfter = this.between(this.M.tracksBeforeBreak, true);
    this.breakUntil = 0;
    this.handled = null; // the strong scene (sleep/study) already answered
    this.hint = null;
  }

  between([a, b], int = false) { const v = a + this.rand() * (b - a); return int ? Math.round(v) : v; }
  hintTag(tag, now) { this.hint = { tag, until: now + this.M.hintMin * 60e3 }; }
  strongScene(sit) { return sit.asleep ? 'sleep' : sit.study ? 'study' : null; }

  start(tracks, sit, now, fade, why, forced = null) {
    const t = forced || selectTrack(tracks, sit, this.M, { recent: this.recent, now, lastSet: this.lastSet, curFile: this.cur?.track.file ?? null, rand: this.rand });
    if (!t) return null;
    this.lastSet = t.set;
    this.cur = { track: t, startedAt: now, endsAt: now + (t.durSec || 240) * 1000 };
    this.recent.push({ file: t.file, at: now });
    if (this.recent.length > 200) this.recent.shift();
    this.breakUntil = 0;
    return { op: 'play', track: t, volume: trackVolume(t, this.M), fade, why };
  }

  startBreak(now, why) {
    const fade = this.M.crossfadeSec;
    this.breakUntil = now + (this.between(this.M.breakMin) * 60 + fade) * 1000;
    this.sinceBreak = 0;
    this.playedSec = 0;
    this.breakAfter = this.between(this.M.tracksBeforeBreak, true);
    this.cur = null;
    return { op: 'stop', fade, why };
  }

  // the mind / a viewer asked for a track (file name) or for silence ('stop')
  request(want, tracks, sit, now) {
    if (want === 'stop') {
      const had = !!this.cur;
      this.cur = null;
      this.breakUntil = now + this.between(this.M.breakMin) * 60e3;
      return had ? { op: 'stop', fade: this.M.crossfadeSec, why: 'asked' } : null;
    }
    const t = tracks.find((x) => x.file === want);
    return t ? this.start(tracks, sit, now, this.M.strongFadeSec, 'asked', t) : null;
  }

  tick(tracks, sit, now) {
    if (!tracks.length) return null;
    if (this.hint && now > this.hint.until) this.hint = null;
    sit = { ...sit, now, hint: this.hint };
    const strong = this.strongScene(sit);
    if (!strong) this.handled = null;
    else if (this.cur && this.cur.track.scenes.includes(strong)) this.handled = strong;
    if (strong && this.handled !== strong && (!this.cur || now - this.cur.startedAt >= this.M.strongMinPlaySec * 1000)) {
      const a = this.start(tracks, sit, now, this.cur ? this.M.strongFadeSec : this.M.crossfadeSec, `strong:${strong}`);
      if (a) { this.handled = strong; return a; }
    }
    if (this.breakUntil) {
      if (now < this.breakUntil && !sit.asleep) return null; // (asleep: no silence, the music comes back at once)
      return this.start(tracks, sit, now, this.M.crossfadeSec, 'after-break');
    }
    if (!this.cur) return this.start(tracks, sit, now, this.M.crossfadeSec, 'first');
    if (now >= this.cur.endsAt - this.M.endLeadSec * 1000) {
      this.sinceBreak++;
      this.playedSec += this.cur.track.durSec || 0;
      if (!sit.asleep && this.sinceBreak >= this.breakAfter && this.playedSec >= this.M.minMusicMin * 60) return this.startBreak(now, 'silence');
      return this.start(tracks, sit, now, this.M.crossfadeSec, 'song-end');
    }
    return null;
  }
}

export function trackUrl(cfg, track) {
  return `http://${cfg.host}:${cfg.port}/music/${encodeURIComponent(track.file)}`;
}
