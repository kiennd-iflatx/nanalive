#!/usr/bin/env node
// npm run song:words -- <slug> [<slug>…] | --all [--redo]
// When every word of a song is sung (owner 21/12, the way of NamiMusic): the song and its own lyrics go to ElevenLabs, the times come back. Two answers are asked
// for: the known words laid on the sound (forced alignment: every word, right spelling) and what a listener hears (Scribe): where the first one stretched a word over
// a stretch without voice, the second one's time is taken. ~0.4 cents a song, once: the answer is kept in music/songs/<slug>/words.json (in git) and laid into
// score.json (lines with `w`, linesFrom 'heard'); npm run song:add lays it in again. The key ELEVENLABS_API_KEY: from the environment or .env.song, never logged.
//   lines: [{ i, t0, t1, text, w: [[t0, t1, from, to]…] }]   i: the line of lyrics.txt; from, to: the letters of text
//   voice: how loud the singing itself is (voice.py; kept when the words are asked for again)
//   letters: [[from, how long]…] hundredths of a second, every letter of the lyrics: what her lips are written from (lips.mjs -> score.json mouth)
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lipsOf } from './lips.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'); const API = 'https://api.elevenlabs.io/v1/';
const r2 = (x) => Math.round(x * 100) / 100; const letter = (c) => /[\p{L}\p{N}]/u.test(c); const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;
export const cleanLyrics = (t) => String(t).normalize('NFC').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !/^\[.*\]$/.test(l));
export const hashOf = (lines) => createHash('sha1').update(lines.join('\n')).digest('hex').slice(0, 12);

/** The words of a line as [from, to] letters: by spaces; Chinese and Japanese: letter by letter. A mark stays with the word before it, an opening one with the next. */
export function wordsOf(text) {
  const out = []; let a = -1;
  for (let i = 0; i <= text.length; i += 1) {
    const c = text[i]; if (c === undefined || /\s/.test(c)) { if (a >= 0) out.push([a, i]); a = -1; continue; }
    if (a >= 0 && CJK.test(c) && [...text.slice(a, i)].some(letter)) { out.push([a, i]); a = i; } else if (a < 0) a = i;
  }
  return out.reduce((o, w) => { if (![...text.slice(w[0], w[1])].some(letter) && o.length) o.at(-1)[1] = w[1]; else o.push(w); return o; }, []);
}

/** Letters of an answer with their times. chars: [{ text, start, end }] */
const lettersOf = (chars) => chars.flatMap((c) => { const L = [...c.text.normalize('NFC')].filter(letter); return L.map((x, i) => ({ c: x.toLowerCase(), t0: c.start + ((c.end - c.start) * i) / L.length, t1: c.start + ((c.end - c.start) * (i + 1)) / L.length })); });

/** The letters of A found in B, in order (longest common subsequence in a band; both are the same song). -> Map index in A -> index in B */
export function match(A, B) {
  const n = A.length; const m = B.length; const w = m + 1; const D = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i -= 1) for (let j = m - 1; j >= 0; j -= 1) D[i * w + j] = A[i].c === B[j].c && Math.abs(A[i].t0 - B[j].t0) < 6 ? D[(i + 1) * w + j + 1] + 1 : Math.max(D[(i + 1) * w + j], D[i * w + j + 1]);
  const M = new Map(); let i = 0; let j = 0; while (i < n && j < m) { if (A[i].c === B[j].c && Math.abs(A[i].t0 - B[j].t0) < 6 && D[i * w + j] === D[(i + 1) * w + j + 1] + 1) { M.set(i, j); i += 1; j += 1; } else if (D[(i + 1) * w + j] >= D[i * w + j + 1]) i += 1; else j += 1; } return M;
}

/** Every letter's time as words.json keeps it. */
export const layLetters = (laid) => lettersOf(laid.characters || []).map((x) => [Math.round(x.t0 * 100), Math.max(0, Math.round((x.t1 - x.t0) * 100))]);
/** The two answers -> the lines with their words' times (pure). laid: { characters }, heard: { words } | null */
export function layWords(lines, laid, heard = null) {
  const A = lettersOf(laid.characters || []); const B = heard ? lettersOf(heard.words.filter((x) => x.type === 'word').map((x) => ({ text: x.text, start: x.start, end: x.end }))) : [];
  const want = lines.reduce((s, l) => s + [...l].filter(letter).length, 0); if (Math.abs(want - A.length) > Math.max(3, want * 0.02)) throw new Error(`the answer has ${A.length} letters, the lyrics ${want}`);
  const M = B.length ? match(A, B) : new Map(); let k = 0; let last = 0;
  return lines.flatMap((text, i) => {
    const w = wordsOf(text).map(([a, b]) => {
      const n = [...text.slice(a, b)].filter(letter).length; const i0 = k; k += n; const L = A.slice(i0, i0 + n); if (!L.length) return null; let t0 = L[0].t0; let t1 = L.at(-1).t1;
      if (t1 - t0 > 0.5 + 0.4 * n) { // (longer than a voice holds so few letters: stretched over the band)
        const H = []; for (let i = i0; i < i0 + n; i += 1) if (M.has(i)) H.push(B[M.get(i)]); const h0 = H[0]?.t0; const h1 = H.at(-1)?.t1;
        if (H.length >= n * 0.6 && h1 - h0 < t1 - t0 && h0 >= last - 0.05) { t0 = h0; t1 = Math.max(h1, h0 + 0.12 * n); } else t1 = t0 + 0.5 + 0.4 * n;
      }
      t0 = Math.max(t0, last); t1 = Math.max(t1, t0 + 0.06); last = t0; return [r2(t0), r2(t1), a, b];
    }).filter(Boolean);
    for (let i = 0; i + 1 < w.length; i += 1) w[i][1] = Math.min(w[i][1], Math.max(w[i + 1][0], w[i][0] + 0.04));
    // (the band plays on in the middle of a line: two lines on the picture, one line `i` of the lyrics)
    const cuts = [0]; for (let q = 1; q < w.length; q += 1) if (w[q][0] - w[q - 1][1] > 2.5) cuts.push(q); cuts.push(w.length);
    return cuts.slice(0, -1).map((c, q) => { const p = w.slice(c, cuts[q + 1]); const a = p[0][2]; const b = q + 2 < cuts.length ? w[cuts[q + 1]][2] : text.length; return { i, t0: p[0][0], t1: r2(p.at(-1)[1]), text: text.slice(a, b).trim(), w: p.map((x) => [x[0], r2(x[1]), x[2] - a, x[3] - a]) }; });
  });
}

/** words.json (when it is of these lyrics) into score.json. -> the number of lines, 0: there was nothing to lay in */
export function applyWords(dir) {
  const f = (n) => path.join(dir, n); if (!fs.existsSync(f('words.json')) || !fs.existsSync(f('score.json')) || !fs.existsSync(f('lyrics.txt'))) return 0;
  const W = JSON.parse(fs.readFileSync(f('words.json'), 'utf8')); if (W.of !== hashOf(cleanLyrics(fs.readFileSync(f('lyrics.txt'), 'utf8')))) return 0;
  const s = JSON.parse(fs.readFileSync(f('score.json'), 'utf8')); s.lines = W.lines; s.linesFrom = 'heard'; if (W.letters) { let lang = 'en'; try { lang = JSON.parse(fs.readFileSync(f('info.json'), 'utf8')).lang || lang; } catch { /* (a new song: told by its letters) */ } s.mouth = lipsOf(W.lines, W.letters, lang, s.dur, W.voice); s.mouthFrom = 'words'; } fs.writeFileSync(f('score.json'), JSON.stringify(s)); return W.lines.length;
}

export function songKey() { if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY; try { return /^ELEVENLABS_API_KEY=(\S+)/m.exec(fs.readFileSync(path.join(ROOT, '.env.song'), 'utf8'))?.[1] || null; } catch { return null; } }
/** One song: asked (or read from words.json) and laid in. */
export async function songWords(dir, { redo = false, key = songKey(), fetchImpl = fetch } = {}) {
  const f = (n) => path.join(dir, n); const lines = cleanLyrics(fs.readFileSync(f('lyrics.txt'), 'utf8')); if (!redo && applyWords(dir)) return { lines: lines.length, asked: false };
  if (!key) throw new Error('no ELEVENLABS_API_KEY (.env.song)'); const file = () => new Blob([fs.readFileSync(f('song.m4a'))], { type: 'audio/mp4' });
  const ask = async (url, fields) => {
    const F = new FormData(); F.append('file', file(), 'song.m4a'); for (const [k, v] of Object.entries(fields)) F.append(k, v);
    const r = await fetchImpl(API + url, { method: 'POST', headers: { 'xi-api-key': key }, body: F, signal: AbortSignal.timeout(180000) }); if (!r.ok) throw new Error(`${url} ${r.status}: ${(await r.text()).split(key).join('***').slice(0, 200)}`); return r.json();
  };
  const [laid, heard] = await Promise.all([ask('forced-alignment', { text: lines.join('\n') }), ask('speech-to-text', { model_id: 'scribe_v2', timestamps_granularity: 'word' }).catch(() => null)]);
  let voice; try { voice = JSON.parse(fs.readFileSync(f('words.json'), 'utf8')).voice; } catch { /* (its first time) */ }
  fs.writeFileSync(f('words.json'), `${JSON.stringify({ v: 1, from: 'elevenlabs', of: hashOf(lines), lines: layWords(lines, laid, heard), letters: layLetters(laid), voice })}\n`); applyWords(dir); return { lines: lines.length, asked: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2); const root = process.env.NANA_SONGS || path.join(ROOT, 'music', 'songs'); const list = a.includes('--all') ? fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, 'lyrics.txt'))) : a.filter((x) => !x.startsWith('--'));
  if (!list.length) { console.error('usage: npm run song:words -- <slug>… | --all [--redo]'); process.exit(1); }
  for (const s of list) try { const r = await songWords(path.join(root, s), { redo: a.includes('--redo') }); console.log(`${s}: ${r.lines} lines, ${r.asked ? 'asked' : 'from words.json'}`); } catch (e) { console.error(`${s}: ${e.message}`); process.exitCode = 1; }
}
