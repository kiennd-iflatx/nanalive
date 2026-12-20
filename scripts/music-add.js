#!/usr/bin/env node
// npm run music:add -- <file> [--title T] [--scenes "a b"] [--set S] [--energy 1-3] [--notes N]
// Copies a music file (mp3 / m4a / wav) into music/ with a clean name, measures LUFS and duration (ffmpeg), and appends a
// row to music/catalog.md. Scenes: --scenes, else guessed from the title and the prompt rows already in catalog.md
// (a row with the same title there -> its words), else from words of the title. Check the row by hand afterwards.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MUSIC = path.join(ROOT, 'music');
const KEYWORDS = { christmas: 'christmas evening', xmas: 'christmas evening', kitchen: 'kitchen day', waltz: 'day', snow: 'snow night', winter: 'snow evening', rain: 'rain chill', night: 'night sleep', sleep: 'sleep night', lullaby: 'sleep night', morning: 'morning day', garden: 'garden day', sunset: 'sunset evening', study: 'study', desk: 'study', moon: 'night', evening: 'evening', porch: 'evening chill', fjord: 'night snow' };
const PROMPT_WORDS = [[/christmas|xmas|giáng sinh/i, 'christmas evening'], [/kitchen|bếp|cooking/i, 'kitchen day'], [/snow|tuyết/i, 'snow'], [/rain|mưa/i, 'rain'], [/night|sleep|lullaby|ngủ/i, 'night sleep'], [/study|học/i, 'study'], [/sunset|hoàng hôn/i, 'sunset evening'], [/morning|sáng/i, 'morning'], [/garden|vườn/i, 'garden day']];

export const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const fmtDur = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

/** Scenes guessed from the title and from the prompt rows of catalog.md (| Title | words | `prompt` |). */
export function guessScenes(title, catalogText = '') {
  const set = new Set(); const t = title.toLowerCase();
  for (const line of catalogText.split('\n')) {
    const c = line.split('|').slice(1, -1).map((x) => x.trim());
    if (c.length === 3 && c[0].toLowerCase() === t) for (const [re, sc] of PROMPT_WORDS) if (re.test(`${c[1]} ${c[2]}`)) sc.split(' ').forEach((x) => set.add(x));
  }
  for (const [k, sc] of Object.entries(KEYWORDS)) if (t.includes(k)) sc.split(' ').forEach((x) => set.add(x));
  return set.size ? [...set] : ['chill', 'day'];
}

function measure(file) {
  const r = spawnSync('ffmpeg', ['-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' });
  const out = `${r.stderr}`; const sum = out.slice(out.lastIndexOf('Summary:'));
  const m = /I:\s+(-?\d+(?:\.\d+)?) LUFS/.exec(sum); const d = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(out);
  if (!m || !d) throw new Error('ffmpeg could not measure ' + file);
  return { lufs: Number(m[1]), sec: Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) };
}

function main() {
  const args = process.argv.slice(2); const opt = {}; const files = [];
  for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i]; else files.push(args[i]); }
  if (!files.length) { console.error('usage: npm run music:add -- <file> [--title T] [--scenes "a b"] [--set S] [--energy 1-3] [--notes N]'); process.exit(1); }
  const catFile = path.join(MUSIC, 'catalog.md');
  let cat = fs.readFileSync(catFile, 'utf8');
  for (const src of files) {
    const ext = path.extname(src).toLowerCase();
    if (!['.mp3', '.m4a', '.wav'].includes(ext)) { console.error('skip (not mp3/m4a/wav): ' + src); continue; }
    const title = opt.title || path.basename(src, path.extname(src)).replace(/^MAP-/i, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const name = `${slug(title)}${ext}`; const dest = path.join(MUSIC, name);
    if (cat.includes(`| ${name} |`)) { console.error(`already in the catalog: ${name}`); continue; }
    fs.copyFileSync(src, dest);
    const { lufs, sec } = measure(dest);
    const scenes = opt.scenes ? opt.scenes.split(/[\s,]+/) : guessScenes(title, cat);
    const row = `| ${name} | ${title} | ${opt.set || 'suno-' + slug(title)} | Suno (của chủ nhân) | ${scenes.join(' ')} | ${opt.energy || 1} | ${lufs.toFixed(1)} | ${fmtDur(sec)} |  | ${opt.notes || 'thêm bằng music:add; scenes đoán từ tên / prompt, sửa tay nếu lệch'} |`;
    const lines = cat.split('\n'); let last = -1;
    for (let i = 0; i < lines.length; i++) if (/^\| .*\.(mp3|m4a|wav) \|/.test(lines[i])) last = i;
    lines.splice(last + 1, 0, row); cat = lines.join('\n');
    console.log(`${name}: ${lufs.toFixed(1)} LUFS, ${fmtDur(sec)}, scenes: ${scenes.join(' ')}`);
  }
  fs.writeFileSync(catFile, cat);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
