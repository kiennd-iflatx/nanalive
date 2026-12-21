// Reading a song's score.json (scripts/song/score.py) at a time of the song. Pure; nothing made per call.

const bs = (a, t) => { let lo = 0; let hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= t) lo = m + 1; else hi = m; } return lo - 1; };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (u) => { const x = clamp(u); return x * x * (3 - 2 * x); };
/** mulberry32: the show's dice (the same seed: the same show). */
export function rng(seed) { let s = seed >>> 0; const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.pick = (l) => l[Math.floor(r() * l.length)]; r.in = (a, b) => a + (b - a) * r(); return r; }
export function weighted(r, list, w) { const W = list.map((x) => Math.max(0, w(x))); const sum = W.reduce((a, b) => a + b, 0); if (!(sum > 0)) return null; let k = r() * sum; for (let i = 0; i < list.length; i += 1) { k -= W[i]; if (k <= 0) return list[i]; } return list.at(-1); }

const r3 = (x) => Math.round(x * 1000) / 1000;
export function readScore(s) {
  const mouth = s.mouth || { fps: 25, open: '', shape: '' }; const lips = s.mouthFrom === 'words'; /* (lips: written from the words, scripts/song/lips.mjs; else from the loudness of the voice) */ const E = s.energy || { fps: 2, v: [0.5] }; const P = s.pitch || { fps: 5, v: '' };
  const beats = s.beats && s.beats.length > 1 ? s.beats : Array.from({ length: Math.ceil((s.dur || 60) / 0.6) }, (_, i) => i * 0.6);
  // the melody's height smoothed (0..1; held through the pauses), 5 a second
  const pv = new Float32Array(Math.max(2, P.v.length)); let last = 0.45;
  for (let i = 0; i < pv.length; i += 1) { const c = P.v[i]; const want = c && c !== '-' ? Number(c) / 9 : 0.4; last += (want - last) * 0.35; pv[i] = last; }
  for (let i = pv.length - 2; i >= 0; i -= 1) pv[i] += (pv[i + 1] - pv[i]) * 0.4;
  const at = (arr, f, t) => { const x = clamp(t * f, 0, arr.length - 1); const i = Math.floor(x); return lerp(+arr[i], +arr[Math.min(arr.length - 1, i + 1)], x - i); };
  // (the whole song as one part beside the three of score.json: from the start to where its sound ends)
  const own = Object.values(s.parts || {}); const mean = (k) => own.reduce((a, p) => a + (p[k] ?? 0.5), 0) / (own.length || 1); const dur = s.dur || beats.at(-1); const parts = { ...s.parts, full: { t0: 0, t1: r3(dur - 0.05), fadeIn: 0.05, fadeOut: 1.4, energy: r3(mean('energy')), voice: r3(mean('voice')) } };
  return {
    // (words only shared out over the song, nobody heard them: they ran ahead of the singing, owner 21/12: not shown)
    raw: s, dur: s.dur, bpm: s.bpm, beats, downbeats: s.downbeats || beats.filter((_, i) => i % 4 === 0), phrases: s.phrases || [], long: s.long || [], accents: s.accents || [], breaths: s.breaths || [], lines: s.linesFrom === 'spread' ? [] : s.lines || [], sections: s.sections || [], parts,
    /** The beat's count at t, with its fraction. */
    beat(t) { const i = clamp(bs(beats, t), 0, beats.length - 2); return i + (t - beats[i]) / (beats[i + 1] - beats[i] || 0.5); },
    beatSec(t) { const i = clamp(bs(beats, t), 0, beats.length - 2); return beats[i + 1] - beats[i]; },
    energy: (t) => at(E.v, E.fps, t),
    pitch: (t) => at(pv, P.fps, t),
    /** Her mouth: { open 0..1, shape 'a' | 'e' | 'i' | 'o' | 'u' | 'm' | 'f' | '-', on: in a word (null: not known) } into out. */
    mouth(t, out) { const x = t * mouth.fps; const i = Math.floor(x); const a = (mouth.open.charCodeAt(i) || 48) - 48; const b = (mouth.open.charCodeAt(i + 1) || 48) - 48; out.open = clamp((a + (b - a) * (x - i)) / 9); out.shape = mouth.shape[lips ? i : Math.round(x)] || '-'; if (lips && (out.shape === 'm' || out.shape === 'f')) out.open = a / 9; out.on = lips ? out.shape !== '-' : null; return out; },
    phraseAt(t) { const L = s.phrases || []; for (let i = 0; i < L.length; i += 1) if (t >= L[i][0] && t <= L[i][1]) return i; return -1; },
    longAt(t) { for (const l of s.long || []) if (t >= l[0] - 0.05 && t <= l[1]) return l; return null; },
    nearestBeat(t, list = beats) { const i = bs(list, t); const a = list[Math.max(0, i)]; const b = list[Math.min(list.length - 1, i + 1)]; return Math.abs(a - t) <= Math.abs(b - t) ? a : b; },
    section(t) { return (s.sections || []).find((x) => t >= x.t0 && t < x.t1) || null; },
  };
}
/** How alive a part is, 0 tender … 1 lively: its energy first, then the tempo and the owner's mood word. */
export function feelOf(info = {}, score, part) {
  const e = part.energy ?? 0.5; const b = clamp(((score.bpm || 90) - 70) / 70);
  const m = { tender: -0.2, sad: -0.25, calm: -0.2, dreamy: -0.15, warm: -0.05, hopeful: 0.05, happy: 0.15, lively: 0.2, playful: 0.2 }[info.mood] || 0;
  return clamp(0.08 + 0.7 * e + 0.15 * b + m);
}
