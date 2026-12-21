// What she does when: the gestures of one part of a song, written from the score (pure: the same score, part and seed give the same
// acting). Acting first: each phrase gets a pose, a gaze and a weight from its place in the song (its energy, a held note, a pause, the
// last line); the hit lands ON a beat; then the eyes and the mouth.
// Where the song has a script (script.js) its acts are put first, on their words; this fills only what is left free between them.
//   writeActing({ score, part, feel, seed, opening, script, set }) -> { cues: [{ g, flip, t (the hit), in, out, beat }], wow, eyes: [...], gaze: [...] }
import { GESTURES, GESTURE, SOFT, mirrorKey } from '../nana/sing-clips.js';
import { rng, weighted, clamp } from './score.js';

export function writeActing({ score, part, feel, seed = 1, opening = null, script = null, set = null }) {
  const own = script ? scripted(script.acts, part, score) : []; const spins = !(set && set.spin === false);
  const r = rng(seed * 7 + 13); const { t0, t1 } = part; const cues = []; const recent = [];
  const phr = score.phrases.map((p, i) => ({ i, a: p[0], b: p[1] })).filter((p) => p.b > t0 + 0.2 && p.a < t1 - 0.4).map((p) => ({ ...p, a: Math.max(t0, p.a), b: Math.min(t1, p.b) }));
  if (!phr.length) for (let t = t0; t < t1 - 3; t += 6) phr.push({ i: phr.length, a: t, b: Math.min(t1, t + 5) });
  const E0 = part.energy ?? 0.5; const local = (t) => clamp(feel + (score.energy(t) - E0) * 0.7);
  const beatsAfter = (t) => { const b = score.nearestBeat(t); return b < t - 0.12 ? score.nearestBeat(t + score.beatSec(t) * 0.75) : b; };
  // a gesture has its room: the way in (0.65-1.4 s) after the one before has said its own; no room: later, on a beat, else not at all
  const bodyEnd = (c) => c.t + c.body * c.bs + 0.35;
  const place = (g, at, end, why) => {
    let hit = at; const force = why === 'wow' || why === 'last'; const bs = clamp(score.beatSec(hit), 0.34, 0.95); const first = Math.min(0, g.keys[0].at) * bs; const pre = clamp(g.pre * bs, 0.65, 1.4);
    if (force) while (cues.length && cues.at(-1).why !== 'opening' && bodyEnd(cues.at(-1)) + pre * 0.8 > hit + first) { cues.pop(); recent.shift(); }
    const prev = cues.at(-1); let free = prev ? Math.max(bodyEnd(prev), prev.t + 1.3) : t0 - 1.5; let room = Infinity;
    if (own.length) { const b = own.findLast((c) => c.in <= hit); const n = own.find((c) => c.in > hit); if (b) free = Math.max(free, b.busy); if (n) room = n.in; }
    if (hit + first - free < pre * 0.8) { hit = beatsAfter(free + pre - first); if (!force && hit > end - Math.min(1.2, g.keys.at(-1).at * bs + 0.6)) return null; }
    const from = Math.max(free, hit + first - pre); if (prev) prev.out = Math.min(prev.out, from);
    const flip = !g.turn && r() < 0.5; const body = g.keys.at(-1).at; if (own.length && (hit + (body + 0.4) * bs > room || own.some((c) => c.in < hit && c.busy > from + 0.05))) return null;
    const c = { g: g.id, flip, t: hit, in: from, out: Math.max(hit + body * bs, Math.min(end, hit + (body + g.hold + 2) * bs)), bs, body, why };
    cues.push(c); recent.unshift(g.id); if (recent.length > 6) recent.pop(); return c;
  };
  const choose = (test, f) => weighted(r, GESTURES.filter((g) => !g.last && !recent.includes(g.id) && test(g)), (g) => {
    const [a, b] = g.feel; const d = f < a ? a - f : f > b ? f - b : 0; if (d > 0.12) return 0;
    const lastG = cues.length ? GESTURE[cues.at(-1).g] : null; const mid = Math.exp(-(((f - (a + b) / 2) / 0.3) ** 2)); // (what is made for this feel first: tender and lively are two different singers)
    return (g.w ?? 1) * mid * (1 - d * 4) * (lastG && lastG.hands === g.hands ? 0.6 : 1.2);
  });
  // the wow: one spin with everything: on a strong beat 45-75 % into the part, best where the voice rests or a phrase begins
  const strong = own.length ? [] : score.downbeats.filter((b) => b > t0 + (t1 - t0) * 0.42 && b < t0 + (t1 - t0) * 0.78);
  const wowAt = strong.length ? strong.map((b) => ({ b, s: score.energy(b) + (score.phraseAt(b) < 0 ? 0.35 : 0) + (phr.some((p) => Math.abs(p.a - b) < 0.6) ? 0.25 : 0) + r() * 0.1 })).sort((x, y) => y.s - x.s)[0].b : script ? script.wow ?? -99 : t0 + (t1 - t0) * 0.6;
  // the opening's own gesture: already in it at the first picture
  if (opening && opening.gesture && GESTURE[opening.gesture] && !(own.length && own[0].in < t0 + 1)) { const g = GESTURE[opening.gesture]; const c = { g: g.id, flip: !!opening.flip, t: t0 - 0.4 + (opening.at || 0), in: t0 - 1.6, bs: clamp(score.beatSec(t0), 0.4, 0.8), body: g.keys.at(-1).at, why: 'opening' }; c.out = c.t + (c.body + 1) * c.bs; cues.push(c); recent.unshift(g.id); }
  let wowDone = !!script;
  const spinSec = 3.2;
  for (let k = 0; k < phr.length; k += 1) {
    const p = phr[k]; const next = phr[k + 1]; const end = next ? next.a : t1; const last = !next || t1 - p.a < 7;
    const nearWow = !wowDone && wowAt - 1.6 < end && wowAt + 1 >= p.a;
    const f = local((p.a + p.b) / 2);
    if (last && t1 - p.a < 7 && !(cues.at(-1) && cues.at(-1).g === 'last_reach')) { const c = place(GESTURE.last_reach, beatsAfter(Math.max(p.a + 0.3, t1 - 5)), t1 + 1, 'last'); if (c) { c.out = t1 + 2; break; } }
    let t = p.a + 0.15;
    if (nearWow) {
      if (wowAt - t > 2.6) { const g = choose((x) => !x.gap && !x.wow && x.hands !== 'body', f); if (g) place(g, beatsAfter(t), wowAt - 1.2, 'phrase'); }
      place(spins ? GESTURE.spin : GESTURE[r() < 0.5 ? 'both_heart' : 'look_sky'], wowAt, wowAt + spinSec, 'wow'); wowDone = true; t = wowAt + spinSec;
      if (end - t < 2.2) continue;
    }
    const held = score.long.find((l) => l[0] >= t && l[0] < p.b);
    const g1 = (held && held[0] - t < 1.2) ? choose((x) => x.long, f) || choose((x) => !x.gap && !x.wow, f) : choose((x) => !x.gap && !x.wow, f);
    if (g1) place(g1, beatsAfter(held && held[0] - t < 1.2 ? held[0] : t), end, held ? 'long' : 'phrase');
    if (held && held[0] - t >= 2.4) { const g2 = choose((x) => x.long, f); if (g2) place(g2, beatsAfter(held[0]), end, 'long'); }
    else if (p.b - t > 5) { const g2 = choose((x) => !x.gap && !x.wow, f); if (g2) place(g2, beatsAfter(t + (p.b - t) * 0.55), end, 'phrase'); }
    // the voice rests: a small move of the body (a turn, a clap on the beat, the head down), never frozen
    if (next && next.a - p.b > 2.2 && !(wowAt > p.b - 1 && wowAt < next.a + 1)) { const g3 = choose((x) => x.gap && !x.wow, f); if (g3) place(g3, beatsAfter(p.b + 0.5), next.a, 'gap'); }
  }
  if (own.length) { const all = [...cues, ...own].sort((a, b) => a.in - b.in); all.forEach((c, i) => { const n = all[i + 1]; if (!n) return; c.out = Math.min(c.out, n.in); if (c.t + c.body * c.bs > n.in) c.cut = n.in; }); return { cues: all, wow: wowAt, phrases: phr, feel }; }
  return { cues, wow: wowAt, phrases: phr, feel };
}
/** The least time her hands need from one act to the next (s): the farther, the longer (a jerk is no comedy). */
function wayIn(prev, a) {
  const from = prev.flip ? mirrorKey(GESTURE[prev.g].keys.at(-1)) : GESTURE[prev.g].keys.at(-1); const to = a.flip ? mirrorKey(GESTURE[a.g].keys[0]) : GESTURE[a.g].keys[0];
  const far = Math.max(...['L', 'R'].map((c) => Math.hypot(...(to[c] || SOFT[c]).map((v, i) => v - (from[c] || SOFT[c])[i])))); return clamp(0.3 * far, 0.18, 0.46);
}
/** The script's acts as cues: each on its word; the way in is as short as the words leave it, and an act whose time is over makes room for the next. */
function scripted(acts, part, score) {
  const L = [];
  for (const a of acts) {
    const g = GESTURE[a.g]; const bs = g.unit || 0.55; const first = Math.min(0, g.keys[0].at) * bs; const body = g.keys.at(-1).at; while (L.length > 1 && L.at(-1).t > a.t + first - 0.2) L.pop(); const prev = L.at(-1); let start = a.t + first - (g.unit ? g.pre : clamp(g.pre * bs, 0.5, 0.9));
    if (prev) { const least = Math.max(prev.t + 0.05, a.t + first - wayIn(prev, a)); const end = prev.t + prev.body * prev.bs; start = Math.max(start, Math.min(end + 0.02, least)); if (start <= prev.in + 0.1) start = prev.in + 0.1; if (start > a.t + first - 0.06) continue; if (end > start) prev.cut = start; prev.out = Math.min(prev.out, start); prev.busy = Math.min(prev.busy, start); }
    const sec = a.sec ?? body * bs + g.hold * bs; const c = { g: g.id, flip: a.flip, t: a.t, in: start, out: Math.max(a.t + body * bs + 0.1, a.t + sec), bs, body, why: 'script', go: a.go }; c.busy = c.out + 0.1; if (part.t1 - c.out < 1.2) c.out = part.t1 + 2; L.push(c);
  }
  const end = L.at(-1); if (end && !score.lines.some((l) => l.t0 > end.t)) end.out = end.busy = part.t1 + 2; // (the last word is hers: she stays as it left her)
  return L;
}

/** Her eyes over the part (pure): stretches [t0, t1, 'closed' | 'smile'] and the gaze stretches [t0, 'lens' | 'far' | …]; blinks fill the rest. */
export function writeEyes({ score, part, acting, seed = 1 }) {
  const r = rng(seed * 11 + 5); const eyes = []; const { feel } = acting;
  for (const l of score.long) { // a held note, tender: her eyes close on it and open on the next words
    if (l[1] < part.t0 + 1.5 || l[0] > part.t1) continue;
    if (r() < 0.95 - 0.6 * feel) eyes.push([l[0] + 0.12, Math.max(l[1] + 0.1, l[0] + 1.1), 'closed']);
  }
  for (const c of acting.cues) {
    if (['both_heart', 'hug_self', 'bow_head'].includes(c.g) && c.why !== 'opening') eyes.push([c.t - 0.15, Math.min(c.out - 0.3, c.t + 2.6), 'closed']);
    if (['clap', 'hop', 'hip_sway', 'spin', 'wave_high'].includes(c.g)) eyes.push([c.t - 0.2, Math.min(c.out, c.t + 2.2), 'smile']);
  }
  const op = acting.cues[0]; void op;
  const last = acting.cues.at(-1); if (last && last.g === 'last_reach') eyes.push([last.t + 4 * last.bs, part.t1 + 1.5, 'closed']);
  eyes.sort((a, b) => a[0] - b[0]);
  const out = []; for (const e of eyes) { const q = out.at(-1); if (q && e[0] < q[1] + 0.5) { if (q[2] === e[2]) q[1] = Math.max(q[1], e[1]); continue; } if (e[1] - e[0] > 0.4) out.push(e); }
  const blinks = []; for (let t = part.t0 + r.in(1.5, 3); t < part.t1; t += r.in(2.2, 4.6)) if (!out.some((e) => t > e[0] - 0.4 && t < e[1] + 0.3)) blinks.push(t);
  return { stretches: out, blinks };
}
