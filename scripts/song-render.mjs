#!/usr/bin/env node
// npm run song:render -- <slug> [--part chorus] [--style one_take] [--opening spin_on] [--place meadow] [--palette rose] [--seed 7] [--hour 21] [--weather clear]
//   [--size 1080x1920] [--fps 30|60] [--clean] [--lyrics] [--for Tom] [--why "for his birthday"] [--crowd 6] [--hearts 0..3] [--mood sad (another mood than the song's: its effects, its light)] [--part full (the whole song)] [--from 0] [--sec 60] [--out file.mp4]
//   [--strip 12 (a contact sheet of 12 pictures instead of a video)] [--songs music/songs] [--dist folder (a build that is ready)] [--port 24700] [--cdp 24922]
// A song show rendered offline, picture by picture (the page's clock is stepped: never a dropped frame, whatever the machine does), with the song's own sound cut
// at the same clock. The same seed and choices give the same show: a show of the live (brain/data/song-shows.jsonl) can be rendered again as a tall clip.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { ROOT, build, serve, openPage } from './song/page.mjs';
import { readScore } from '../stage/src/song/score.js';

export function args(argv) { const o = { _: [] }; for (let i = 0; i < argv.length; i += 1) { const a = argv[i]; if (!a.startsWith('--')) { o._.push(a); continue; } const k = a.slice(2); const n = argv[i + 1]; if (n === undefined || n.startsWith('--')) o[k] = true; else { o[k] = n; i += 1; } } return o; }
export function ffmpegBin() { if (process.env.NANA_FFMPEG) return process.env.NANA_FFMPEG; for (const b of [ROOT, path.resolve(ROOT, '..', '..', '..')]) { const d = path.join(b, 'bin', 'ffmpeg-n8.1'); if (!fs.existsSync(d)) continue; for (const x of ['.', ...fs.readdirSync(d)]) for (const f of [path.join(d, x, 'bin', 'ffmpeg'), path.join(d, x, 'ffmpeg')]) if (fs.existsSync(f)) return f; } return 'ffmpeg'; }

/** One render on an open server; returns { out, show, frames }. */
export async function render(o, { base, cdp = 24922, songs, log = console.log }) {
  const [W, H] = String(o.size || '1280x720').split('x').map(Number); const fps = Number(o.fps) || 30; const slug = o._[0]; const q = new URLSearchParams({ stage: 'v2', offline: '1', sound: '0', stream: '1', song: slug, songs: '/songs', hour: String(o.hour ?? 18.2), weather: o.weather || 'clear' });
  for (const k of ['part', 'style', 'opening', 'place', 'palette', 'outfit', 'company', 'seed', 'for', 'why', 'crowd', 'hearts', 'mood']) if (o[k] != null && o[k] !== true) q.set(k, o[k]); if (o.clean) q.set('clean', '1'); if (o.lyrics) q.set('lyrics', '1');
  const page = await openPage({ url: `${base}/?${q}`, width: W, height: H, cdp, log: !!o.verbose });
  try {
    await page.until('window.__nana && window.__nana.ready && __nana.director && window.__songGo', 120000); await new Promise((r) => { setTimeout(r, 3500); });
    await page.ev('__clock.freeze()'); const ms = 1000 / fps; for (let i = 0; i < 8; i += 1) await page.ev(`__clock.step(${ms})`);
    await page.ev('__songGo()'); for (let i = 0; i < 400 && !(await page.ev('window.__songReady||0')); i += 1) { await page.ev(`__clock.step(${ms})`); await new Promise((r) => { setTimeout(r, 20); }); }
    if ((await page.ev('window.__songReady')) !== 1) throw new Error('the show did not get ready');
    await page.ev('__clock.step(33);__clock.step(33);__nana.song.run({op:"song",action:"start"},()=>{})');
    const P = await page.ev('(()=>{const p=__nana.song.running.plan;return {t0:p.part.t0,t1:p.part.t1,show:__nana.song.running.show,shots:p.shots.map(s=>[+(s.t0-p.part.t0).toFixed(1),s.move,s.why]),wow:p.acting.wow-p.part.t0,cues:p.acting.cues.map(c=>[+(c.t-p.part.t0).toFixed(1),c.g])}})()');
    if (o.verbose || o.plan) log(JSON.stringify(P));
    const from = Number(o.from) || 0; const card = o.card ? -3.6 : 0; const start = P.t0 + from + card; const sec = Math.min(Number(o.sec) || 999, P.t1 - start + (o.bow ? 4 : 0)); const n = Math.floor(sec * fps); const T = 'window.__nana.song.state().t';
    while ((await page.ev(T)) < start - ms / 1000) await page.ev(`__clock.step(${ms})`);
    { const t = await page.ev(T); if (t < start) await page.ev(`__clock.step(${(start - t) * 1000})`); } // (the first picture is the song at `start` exactly, as the sound is)
    if (o.strip) {
      const k = Number(o.strip); const dir = fs.mkdtempSync(path.join(o.tmp || path.dirname(path.resolve(o.out || 'x')), 'strip-')); const pic = o.at ? String(o.at).split(',').map(Number) : Array.from({ length: k }, (_, i) => ((i + 0.5) * sec) / k); let t = 0; let i = 0;
      for (const p of pic) { while (t < p) { await page.ev(`__clock.step(${ms})`); t += ms / 1000; } fs.writeFileSync(path.join(dir, `${String(i++).padStart(3, '0')}.jpg`), await page.shot('jpeg', 88)); }
      const cols = Number(o.cols) || Math.min(6, k); const tw = Number(o.thumb) || 420; const r = spawnSync(ffmpegBin(), ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(dir, '%03d.jpg'), '-vf', `scale=${tw}:-1,tile=${cols}x${Math.ceil(pic.length / cols)}:padding=4:color=black`, '-frames:v', '1', '-q:v', '3', path.resolve(o.out)], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); fs.rmSync(dir, { recursive: true, force: true });
      return { out: path.resolve(o.out), plan: P, frames: pic.length };
    }
    const out = path.resolve(o.out || `${slug}-${P.show.part}-${P.show.style}-${W}x${H}.mp4`); const sp = readScore(JSON.parse(fs.readFileSync(path.join(songs, slug, 'score.json'), 'utf8'))).parts[P.show.part];
    const ff = spawn(ffmpegBin(), ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-ss', String(Math.max(0, start)), '-t', String(sec), '-i', path.join(songs, slug, 'song.m4a'), '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(o.crf || 18), '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-vf', 'scale=in_range=full:out_range=tv', '-af', [...(from ? [] : [`afade=t=in:d=${sp.fadeIn}`]), `afade=t=out:st=${Math.max(0, P.t1 - start - sp.fadeOut)}:d=${sp.fadeOut}`, 'apad'].join(','), '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now(); let lastT = start; let drift = 0;
    for (let i = 0; i < n; i += 1) { if (i) await page.ev(`__clock.step(${ms})`); const b = await page.shot('jpeg', 95); if (!ff.stdin.write(b)) await new Promise((r) => { ff.stdin.once('drain', r); }); if (i % 150 === 0) { lastT = await page.ev(T); drift = Math.max(drift, Math.abs(lastT - (start + i / fps))); if (o.verbose) log(`${i}/${n} ${((Date.now() - t0) / 1000).toFixed(0)}s`); } }
    ff.stdin.end(); await new Promise((ok, no) => { ff.on('close', (c) => (c ? no(new Error(`ffmpeg ${c}`)) : ok())); });
    return { out, plan: P, frames: n, drift: Math.round(drift * 1000) / 1000, sec: (Date.now() - t0) / 1000 };
  } finally { await page.close(); }
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const o = args(process.argv.slice(2)); if (!o._[0]) { console.error('usage: npm run song:render -- <slug> [--part chorus] [--style …] [--opening …] [--place …] [--seed n] [--size 1080x1920] [--fps 60] [--clean] [--out file.mp4] (all options: the top of scripts/song-render.mjs)'); process.exit(1); }
  const songs = path.resolve(o.songs || path.join(ROOT, 'music', 'songs')); const port = Number(o.port) || 24700; const dist = o.dist ? path.resolve(o.dist) : fs.mkdtempSync('/tmp/nana-song-dist-');
  if (!o.dist) { console.log('building the page…'); build(dist); } const s = await serve(dist, songs, port);
  try { const r = await render(o, { base: `http://127.0.0.1:${port}`, cdp: Number(o.cdp) || 24922, songs }); console.log(JSON.stringify({ out: r.out, frames: r.frames, drift: r.drift, sec: r.sec, show: r.plan.show })); } catch (e) { console.error(e.message); process.exitCode = 1; } finally { s.close(); if (!o.dist) fs.rmSync(dist, { recursive: true, force: true }); }
}
