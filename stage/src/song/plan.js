// A whole show from its parts (pure): what she does, how she looks, how it is filmed. The page plays it, the offline render plays it again.
import { readScore, feelOf } from './score.js';
import { writeActing, writeEyes } from './acting.js';
import { writeShots } from './camera.js';
import { byId, effectsOf } from './choose.js';
import { scriptFor, layScript } from './script.js';

/** show: { part, seed, style, opening, place, palette } (choose.js); info, score: the song's files; guest: there is someone to look at; script: the song's (null: none; left out: looked for by its lyrics). */
export function planShow({ info = {}, score: raw, show, guest = true, script: text }) {
  const score = raw.beat ? raw : readScore(raw); const name = score.parts[show.part] ? show.part : 'chorus'; const part = { name, ...score.parts[name] };
  const feel = feelOf(info, score, part); const seed = show.seed || 1; const style = byId('styles', show.style) || byId('styles', 'beat_cut'); const set = effectsOf(info); const found = text === undefined ? scriptFor(score) : text; const script = found ? layScript(found, { score, part, seed }) : null;
  let o = byId('openings', show.opening); if (o && set.spin === false && (o.gesture === 'spin' || o.lead === 'butterfly')) o = byId('openings', 'eyes_open'); const opening = o ? { ...o, flip: ((seed * 2654435761) >>> 8) % 2 === 1 && !o.keep } : null;
  const acting = writeActing({ score, part, feel, seed, opening, script, set }); const eyes = writeEyes({ score, part, acting, seed });
  const shots = writeShots({ score, part, style, opening, acting, feel, seed, guest, script, set });
  return { set, script, score, part, feel, style, opening, acting, eyes, shots, palette: byId('palettes', show.palette) || byId('palettes', 'gold'), place: byId('places', show.place) || byId('places', 'porch') };
}
/** Her face at t (pure): { eyes, brow, mouth, cheek } into out. m: a mouth reader (score.mouth), lead: seconds the mouth is ahead. */
export function faceAt(P, t, lead, out, singMouth, M = {}) {
  const { score, part, eyes, acting, feel, opening } = P; score.mouth(t + lead, M);
  const singing = t > part.t0 - 0.1 && t < part.t1 + 0.1; const near = M.on ?? score.phraseAt(t + lead) >= 0; let br = false;
  for (const b of score.breaths) { const d = t - b; if (d > 0.04 && d < 0.32) { br = true; break; } }
  out.mouth = singMouth(singing ? M.open : 0, M.shape, near && singing, br && singing);
  let e = 'open'; let edge = 9;
  if (opening && opening.eyes && t < part.t0 + opening.eyes) { e = 'closed'; edge = part.t0 + opening.eyes - t; }
  for (const s of eyes.stretches) if (t >= s[0] && t <= s[1]) { e = s[2]; edge = Math.min(t - s[0], s[1] - t); break; }
  if (e !== 'open' && edge < 0.07) e = 'half';
  if (e === 'open') for (const b of eyes.blinks) { const d = t - b; if (d >= 0 && d < 0.16) { e = d > 0.045 && d < 0.11 ? 'closed' : 'half'; break; } }
  if (e === 'open') { let g = null; for (let i = acting.cues.length - 1; i >= 0; i -= 1) if (t >= acting.cues[i].in) { g = acting.cues[i]; break; } const z = g && P.gazeOf(g); if (z === 'sky') e = 'up'; else if (z === 'down') e = 'down'; }
  out.eyes = e; const hi = score.pitch(t); const long = score.longAt(t); const loud = score.energy(t);
  out.brow = (e === 'closed' || e === 'down' || long) && feel < 0.75 ? 'yearn' : hi > 0.62 || e === 'smile' ? 'up' : P.firm && P.firm(t) ? 'firm' : hi > 0.5 && feel < 0.5 ? 'yearn' : 'rest';
  out.cheek = 'warm';
  const own = P.script && P.script.faceAt(t); // (the script's face: the eyes and brows at once, the mouth where no voice opens it)
  if (own) { out.eyes = own.eyes; out.brow = own.brow; if (own.cheek) out.cheek = own.cheek; if (own.mouth && !(singing && near && (M.on || M.open >= 0.07))) out.mouth = own.mouth; }
  return out;
}
