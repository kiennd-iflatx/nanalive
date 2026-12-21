// A song's script (docs/SONG-SHOW.md "Kịch bản theo lời"): written once from its lyrics, what she, the pets, the lens and the effects do on which WORD. Pure.
//   scriptFor(score)  -> the script whose `of` is the hash of this song's lyrics (words.mjs hashOf: a changed lyric drops its script), or null
//   layScript(raw, { score, part, seed })  -> the running part's cues at the song's own times (every take of a song has other times, the script is the same):
//     { acts: [{ g, t, flip, sec, go }], faces: [{ t0, t1, name }], pets: [{ t, kind, step }], yard: [{ t, kind, sec }], shots: [{ t0, t1, move, side, k }], fx: [{ t, kind, … }],
//       wow: s | null, stamp, bow, notes: [what was left out and why] }
// The file: { song, of, stamp: 'mud' | 'dust' (what a stamp throws up), bow: false (no petals at the end), wow: { line, at },
//   lines: { "<i, the line of lyrics.txt>": [entry…] | [[entry…], [entry…]] (two ways, the seed picks one) }, gaps: { "<i>": [entry…] } (between line i and the next; at: 0..1 of the way) }
// An entry: { at: the word (its number, or itself: "stomp", "stomp#2"; "end": where the line ends), by: seconds off it, do, flip, sec, go: [x, z] (where she gets to), face, faceSec,
//   dog / cat: a step of bits.js or the name of a bit, cow / sheep / pig / duck: seconds it stands for the lens, cam: a move of camera.js or { move, side, sec, by, k }, fx: a name, { kind, … }, or a list }
//   `do`, `face`, `cam` may be a list: the seed picks. A name nobody knows is left out with a note, never an error.
import { GESTURE } from '../nana/sing-clips.js';
import { SING_FACE } from '../nana/sing-face.js';
import { POSES, FACES } from '../home/pets/poses.js';
import { BITS } from '../home/pets/bits.js';
import { MOVES } from './camera.js';
import { rng, clamp } from './score.js';
import { SCRIPTS } from './scripts.js';

/** What the effects can do on a word (app/src/song/fx.js word()). text: a big drawn word or sign over somebody. */
export const WORD_FX = ['mud', 'dust', 'splash', 'puddle', 'shine', 'dry', 'text', 'notes', 'confetti', 'zzz', 'drops', 'leaves', 'hay', 'feathers', 'fireflies', 'hearts', 'sparkle', 'petals'];
export const YARD = ['cow', 'sheep', 'pig', 'duck', 'chicken'];

/** SHA-1 of a text, in hex (the page may be served without a secure context: no crypto.subtle; and this is needed at once). */
export function sha1(text) {
  const b = new TextEncoder().encode(text); const n = ((b.length + 8) >> 6) + 1; const w = new Uint32Array(n * 16); b.forEach((x, i) => { w[i >> 2] |= x << (24 - (i % 4) * 8); }); w[b.length >> 2] |= 0x80 << (24 - (b.length % 4) * 8); w[n * 16 - 1] = b.length * 8;
  const H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]; const W = new Uint32Array(80); const rot = (x, k) => (x << k) | (x >>> (32 - k));
  for (let q = 0; q < n; q += 1) {
    let [a, c, d, e, f] = H; for (let i = 0; i < 80; i += 1) W[i] = i < 16 ? w[q * 16 + i] : rot(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
    for (let i = 0; i < 80; i += 1) { const [g, k] = i < 20 ? [(c & d) | (~c & e), 0x5a827999] : i < 40 ? [c ^ d ^ e, 0x6ed9eba1] : i < 60 ? [(c & d) | (c & e) | (d & e), 0x8f1bbcdc] : [c ^ d ^ e, 0xca62c1d6]; const t = (rot(a, 5) + g + f + k + W[i]) | 0; f = e; e = d; d = rot(c, 30); c = a; a = t; }
    [a, c, d, e, f].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
/** The lyrics' hashes a score's lines may stand for (a line the band cut is put together again: with a space between, or none: Chinese, Japanese). */
export function hashesOf(score) {
  const L = []; for (const l of score.lines || []) (L[l.i] ||= []).push(l.text); if (!L.length || Array.from(L, (x) => !x).some(Boolean)) return [];
  let all = ['']; L.forEach((x, i) => x.forEach((text, k) => { const joins = !k ? [i ? '\n' : ''] : all.length > 64 ? [' '] : [' ', '']; all = joins.flatMap((j) => all.map((a) => a + j + text)); })); return all.map((t) => sha1(t).slice(0, 12));
}
export function scriptFor(score, list = SCRIPTS) { if (!(score.lines || []).length) return null; const h = (score.hashes ||= hashesOf(score)); return list.find((s) => h.includes(s.of)) || null; }

const plain = (w) => w.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** The words of line i: [{ t0, t1, w }]. */
export function wordsAt(score, i) { return (score.lines || []).filter((l) => l.i === i).flatMap((l) => (l.w || []).map((w) => ({ t0: w[0], t1: w[1], w: plain(l.text.slice(w[2], w[3])) }))); }
/** When: a number (the word's place in the line, from 0), "word", "word#2" (the second one), "end". null: no such word. */
export function timeOf(words, at = 0) {
  if (!words.length) return null; if (at === 'end') return words.at(-1).t1; if (typeof at === 'number') return words[at < 0 ? words.length + at : at]?.t0 ?? null;
  const [w, n] = String(at).split('#'); return words.filter((x) => x.w === plain(w))[(Number(n) || 1) - 1]?.t0 ?? null;
}

export function layScript(raw, { score, part, seed = 1 }) {
  const { t0, t1 } = part; const notes = []; const out = { acts: [], faces: [], pets: [], yard: [], shots: [], fx: [], stamp: raw.stamp || null, bow: raw.bow !== false, wow: null, notes };
  const drop = (where, why) => { notes.push(`${where}: ${why}`); };
  const entry = (e, t, r, where) => {
    const one = (x) => (Array.isArray(x) ? r.pick(x) : x); const inside = t >= t0 - 0.05 && t < t1 - 0.12; if (!inside) return;
    if (e.do) { const id = one(e.do); if (GESTURE[id]) out.acts.push({ g: id, t, flip: !!e.flip, sec: e.sec, go: e.go || null, where }); else drop(where, `no act "${id}"`); }
    if (e.face) { const id = one(e.face); if (SING_FACE[id]) out.faces.push({ t0: t - 0.06, t1: t + (e.faceSec ?? e.sec ?? 1.6), name: id }); else drop(where, `no face "${id}"`); }
    for (const kind of ['dog', 'cat']) if (e[kind]) { const s = one(e[kind]); if (typeof s === 'string') { if (BITS[kind][s]) out.pets.push({ t, kind, bit: s }); else drop(where, `the ${kind} has no bit "${s}"`); continue; } const step = { t: s.sec || 1.5, ...s }; delete step.sec; if (step.pose && !POSES[kind][step.pose]) { drop(where, `the ${kind} has no pose "${step.pose}"`); delete step.pose; } if (step.face && !FACES[kind][step.face]) { drop(where, `the ${kind} has no face "${step.face}"`); delete step.face; } out.pets.push({ t, kind, step }); }
    for (const kind of YARD) if (e[kind]) out.yard.push({ t: t - 1, kind, sec: 1 + (Number(e[kind]) || 2) });
    if (e.cam) { const c = one(e.cam); const m = typeof c === 'string' ? { move: c } : c; if (MOVES[m.move]) out.shots.push({ t0: Math.max(t0, t + (m.by ?? -0.1)), sec: m.sec || 0, move: m.move, side: m.side || 0, k: m.k || 1 }); else drop(where, `no shot "${m.move}"`); }
    for (const f of [].concat(e.fx || [])) { const o = typeof f === 'string' ? { kind: f } : f; if (WORD_FX.includes(o.kind)) out.fx.push({ ...o, t: t + (o.by || 0) }); else drop(where, `no effect "${o.kind}"`); }
  };
  const both = (list, i, f) => { const r = rng(seed * 41 + i * 97 + 7); const L = Array.isArray(list[0]) ? list[Math.floor(r() * list.length)] : list; L.forEach((e, k) => f(e, r, k)); };
  for (const [key, list] of Object.entries(raw.lines || {})) { const i = Number(key); const W = wordsAt(score, i); if (!W.length) { drop(`line ${key}`, 'not in the song'); continue; } both(list, i, (e, r, k) => { const t = timeOf(W, e.at); if (t == null) drop(`line ${key}.${k}`, `no word "${e.at}"`); else entry(e, t + (e.by || 0), r, `line ${key}.${k}`); }); }
  for (const [key, list] of Object.entries(raw.gaps || {})) { const i = Number(key); const a = wordsAt(score, i).at(-1)?.t1; const b = wordsAt(score, i + 1)[0]?.t0; if (a == null || b == null || b - a < 1.5) { drop(`gap ${key}`, 'the band does not rest here'); continue; } both(list, i + 500, (e, r, k) => entry(e, a + (b - a) * clamp(Number(e.at) || 0) + (e.by || 0), r, `gap ${key}.${k}`)); }
  if (raw.wow) { const t = timeOf(wordsAt(score, raw.wow.line), raw.wow.at); if (t != null && t > t0 && t < t1 - 3) out.wow = t + (raw.wow.by || 0); }
  for (const k of ['acts', 'pets', 'yard', 'fx']) out[k].sort((a, b) => a.t - b.t);
  out.faces.sort((a, b) => a.t0 - b.t0); out.faces.forEach((f, i) => { const n = out.faces[i + 1]; if (n) f.t1 = Math.min(f.t1, n.t0); });
  out.shots.sort((a, b) => a.t0 - b.t0); out.shots.forEach((s, i) => { const n = out.shots[i + 1]; s.t1 = Math.min(s.sec ? s.t0 + s.sec : s.t0 + 6, n ? n.t0 : t1); }); out.shots = out.shots.filter((s) => s.t1 - s.t0 > 0.35);
  // (the words to be written in the air, drawn once before the show)
  out.texts = []; for (const f of out.fx) if (f.kind === 'text' || f.kind === 'zzz') { const q = { text: String(f.kind === 'zzz' ? 'z' : f.text), color: f.color, card: !!f.card }; if (!out.texts.some((x) => x.text === q.text)) out.texts.push(q); } if (out.texts.length > 16) drop('texts', `${out.texts.length}: only 16`);
  /** Her face the script asks for at t, or null. */
  out.faceAt = (t) => { for (let i = out.faces.length - 1; i >= 0; i -= 1) { const f = out.faces[i]; if (t >= f.t0) return t < f.t1 ? SING_FACE[f.name] : null; } return null; };
  return out;
}
