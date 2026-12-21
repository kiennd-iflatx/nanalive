#!/usr/bin/env node
// npm run song:add -- <audio> [--lyrics words.txt] [--title "…"] [--themes love,moon] [--mood tender] [--lang en] [--slug name] [--parts '{"v1":[12,60]}'] [--whisper model]
// A finished song (any audio file) -> a folder of Nana's song library, music/songs/<slug>/:
//   song.m4a    the sound (AAC; copied as it is when it is one already; git-ignored)
//   info.json   title, themes, mood, energy, lang, volume: what is not given is guessed; edit it by hand (a run again keeps your edits, unless --redo)
//   score.json  what her performance is written from (scripts/song/score.py): beats, phrases, the mouth, three parts of 45-60 s. "parts" in info.json moves them.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { applyWords } from './song/words.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const THEMES = JSON.parse(fs.readFileSync(path.join(ROOT, 'stage', 'data', 'song-show.json'), 'utf8')).themes;
export const slugOf = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

/** The language of the words (by their letters; Latin without marks: English). */
export function guessLang(text) {
  const t = String(text || ''); if (!t.trim()) return null;
  if (/[\uac00-\ud7af]/.test(t)) return 'ko'; if (/[\u3040-\u30ff]/.test(t)) return 'ja'; if (/[\u4e00-\u9fff]/.test(t)) return 'zh'; if (/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(t)) return 'vi';
  if (/[ñ¿¡]|\b(que|el|los|mi|para|corazón)\b/i.test(t) && /\b(el|la|de|que)\b/i.test(t)) return 'es'; return 'en';
}
/** Up to three themes from the title and the words. */
export function guessThemes(title, words = '') {
  const t = `${title} ${title} ${title} ${words}`.toLowerCase();
  const hits = THEMES.map((th) => ({ id: th.id, n: th.words.reduce((n, w) => n + (/^[\x20-\x7e]+$/.test(w) ? (t.match(new RegExp(`\\b${w.replace(/[^a-z' ]/g, '.')}`, 'g')) || []).length : t.split(w.toLowerCase()).length - 1), 0) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return hits.slice(0, 3).map((x) => x.id);
}
/** The mood word from the themes and how the song sounds. */
export function guessMood(themes, score) {
  const th = THEMES.find((x) => x.id === themes[0]); if (th) return th.mood; const e = Object.values(score.parts || {}).reduce((m, p) => m + (p.energy || 0), 0) / 3;
  return e > 0.62 && score.bpm > 100 ? 'happy' : e < 0.38 ? 'tender' : score.bpm < 85 ? 'calm' : 'warm';
}
const run = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { encoding: 'utf8', maxBuffer: 64e6, ...o }); if (r.status !== 0) throw new Error(`${path.basename(cmd)}: ${(r.stderr || r.error?.message || '').slice(-600)}`); return r; };
function args(argv) { const o = { _: [] }; for (let i = 0; i < argv.length; i += 1) { const a = argv[i]; if (a === '--redo') o.redo = true; else if (a.startsWith('--')) { o[a.slice(2)] = argv[i + 1]; i += 1; } else o._.push(a); } return o; }

export function addSong(file, o = {}, { root = process.env.NANA_SONGS || path.join(ROOT, 'music', 'songs'), log = console.log } = {}) {
  if (!fs.existsSync(file)) throw new Error(`no file ${file}`);
  const title = o.title || path.basename(file, path.extname(file)).replace(/[-_]+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase()); const slug = o.slug || slugOf(title) || `song-${Date.now().toString(36)}`;
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug)) throw new Error(`slug "${slug}"`);
  const dir = path.join(root, slug); fs.mkdirSync(dir, { recursive: true }); const out = path.join(dir, 'song.m4a'); const infoFile = path.join(dir, 'info.json');
  const old = fs.existsSync(infoFile) && !o.redo ? JSON.parse(fs.readFileSync(infoFile, 'utf8')) : {};
  if (path.resolve(file) !== path.resolve(out)) { if (path.extname(file).toLowerCase() === '.m4a') fs.copyFileSync(file, out); else run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vn', '-c:a', 'aac', '-b:a', '224k', '-movflags', '+faststart', out]); }
  const wav = path.join(dir, '.score.wav');
  try {
    run('ffmpeg', ['-v', 'error', '-y', '-i', out, '-ac', '2', '-ar', '22050', wav]);
    const eb = run('ffmpeg', ['-nostats', '-i', out, '-af', 'ebur128', '-f', 'null', '-']).stderr; const lufs = Number((/I:\s+(-?\d+(?:\.\d+)?) LUFS/.exec(eb.slice(eb.lastIndexOf('Summary:'))) || [])[1]);
    if (o.lyrics) fs.copyFileSync(o.lyrics, path.join(dir, 'lyrics.txt')); const lyr = path.join(dir, 'lyrics.txt'); const words = fs.existsSync(lyr) ? fs.readFileSync(lyr, 'utf8') : '';
    const parts = o.parts ? JSON.parse(o.parts) : old.parts || null;
    const r = run(process.env.PYTHON || 'python3', [path.join(ROOT, 'scripts', 'song', 'score.py'), wav, path.join(dir, 'score.json'), ...(words ? ['--lyrics', lyr] : []), ...(parts ? ['--parts', JSON.stringify(parts)] : []), ...(o.whisper ? ['--whisper', o.whisper] : [])]);
    applyWords(dir); // (when each word is sung, if it was asked for before: npm run song:words)
    const score = JSON.parse(fs.readFileSync(path.join(dir, 'score.json'), 'utf8')); const heard = words || score.lines.map((l) => l.text).join(' ');
    const given = o.themes ? o.themes.split(/[,\s]+/).filter(Boolean) : old.themes; const bad = (given || []).filter((t) => !THEMES.some((x) => x.id === t)); if (bad.length) log(`(themes not in stage/data/song-show.json, kept: ${bad.join(', ')})`);
    const themes = given && given.length ? given : guessThemes(title, heard); const mood = o.mood || old.mood || guessMood(themes, score);
    const energy = old.energy ?? Math.round(((score.parts.v1.energy + score.parts.v2.energy + score.parts.chorus.energy) / 3) * 100) / 100;
    const info = { title: o.title || old.title || title, themes: themes.length ? themes : ['calm'], mood, energy, lang: o.lang || old.lang || guessLang(heard) || score.langHeard || 'en', volume: old.volume ?? (Number.isFinite(lufs) ? Math.round(Math.min(1, 10 ** ((-15 - lufs) / 20)) * 100) / 100 : 0.8), lufs, bpm: score.bpm, sec: score.dur, ...(parts ? { parts } : {}), added: old.added || new Date().toISOString().slice(0, 10) };
    fs.writeFileSync(infoFile, `${JSON.stringify(info, null, 2)}\n`);
    log(`${slug}: ${Object.entries(score.parts).map(([k, p]) => `${k} ${p.t0.toFixed(0)}-${p.t1.toFixed(0)}s`).join(', ')} · ${score.bpm} bpm · ${info.themes.join('/')} · ${info.mood} · ${info.lang} · ${score.lines.length} lines (${score.linesFrom})`); if (r.stderr.trim()) log(r.stderr.trim().split('\n').slice(-3).join('\n'));
    return { slug, dir, info };
  } finally { fs.rmSync(wav, { force: true }); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = args(process.argv.slice(2)); if (!o._.length) { console.error('usage: npm run song:add -- <audio> [--lyrics words.txt] [--title "…"] [--themes love,moon] [--mood tender] [--lang en]\nthemes: ' + THEMES.map((t) => t.id).join(' ')); process.exit(1); }
  for (const f of o._) { try { const r = addSong(f, o); console.log(`-> ${r.dir}  (listen, then check info.json; try it: npm run song:render -- ${r.slug} --part chorus)`); } catch (e) { console.error(`${f}: ${e.message}`); process.exitCode = 1; } }
}
