// A song's script (stage/src/song/script.js): it holds only for its own lyrics, forgives what it does not know, lands on every take's own times; a stamp is on its word
// (measured on her bones, not on the plan); the moods' effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { ACTS, GESTURE, GESTURES } from '../src/nana/sing-clips.js';
import { SING_FACE, SING_EYES, SING_BROW, SING_MOUTH, SING_CHEEK } from '../src/nana/sing-face.js';
import { readScore } from '../src/song/score.js';
import { planShow } from '../src/song/plan.js';
import { effectsOf, DATA } from '../src/song/choose.js';
import { createPerformer } from '../src/song/performer.js';
import { scriptFor, layScript, sha1, timeOf, wordsAt } from '../src/song/script.js';
import { SCRIPTS } from '../src/song/scripts.js';
import { clearShots } from '../src/song/camera.js';
import { cleanLyrics, hashOf } from '../../scripts/song/words.mjs';
import { createNana } from '../src/nana/nana.js';
import { CLIPS } from '../src/nana/clips.js';
import { fakeScore } from './song-fake.js';

const ROOT = new URL('../../music/songs/', import.meta.url); const read = (slug, f) => fs.readFileSync(new URL(`${slug}/${f}`, ROOT), 'utf8');
const song = (slug) => ({ score: readScore(JSON.parse(read(slug, 'score.json'))), info: JSON.parse(read(slug, 'info.json')) }); const slugs = fs.readdirSync(ROOT).filter((d) => fs.existsSync(new URL(`${d}/score.json`, ROOT)));
const show = (o = {}) => ({ seed: 1, part: 'v2', style: 'beat_cut', opening: 'spin_on', place: 'porch', palette: 'gold', ...o });
const A = song('muddy-boots-a'); const B = song('muddy-boots-b'); const PARTS = ['v1', 'v2', 'chorus', 'full'];

test('a script is found by the lyrics alone: both takes have the same one, every song its own, changed lyrics lose it', () => {
  assert.equal(sha1('abc'), 'a9993e364706816aba3e25717850c26c9cd0d89d'); for (const f of fs.readdirSync(new URL('../data/song-scripts/', import.meta.url))) assert.ok(SCRIPTS.some((s) => s.of === JSON.parse(fs.readFileSync(new URL(`../data/song-scripts/${f}`, import.meta.url))).of), `${f} is not in scripts.js`);
  for (const slug of slugs) { const { score } = song(slug); const h = hashOf(cleanLyrics(read(slug, 'lyrics.txt'))); const s = scriptFor(score, [{ of: h }]); assert.ok(s, `${slug}: its hash is read from its score`); assert.equal(scriptFor(score)?.of, h, `${slug}: its script`); }
  assert.equal(new Set(SCRIPTS.map((s) => s.of)).size, SCRIPTS.length);
  const raw = JSON.parse(read('muddy-boots-a', 'score.json')); raw.lines[3].text = raw.lines[3].text.replace('tea', 'cocoa'); assert.equal(scriptFor(readScore(raw)), null); assert.equal(scriptFor(readScore(fakeScore())), null);
});

test('what nobody knows is left out with a note, never an error', () => {
  const raw = { of: 'x', lines: { 12: [{ at: 'cat', do: 'moonwalk', face: 'grumpy', cam: 'drone', fx: 'lasers', cat: { pose: 'yoga', face: 'judge' }, dog: 'tango' }, { at: 'unicorn', do: 'shh' }, { at: 'mad', do: 'shrug' }], 77: [{ at: 0, do: 'shh' }] } };
  const X = layScript(raw, { score: A.score, part: A.score.parts.v2 }); assert.deepEqual(X.acts.map((a) => a.g), ['shrug']); assert.equal(X.pets.length, 1); assert.equal(X.pets[0].step.pose, undefined); assert.equal(X.notes.length, 8, X.notes.join('\n'));
  const P = planShow({ ...A, show: show(), script: raw }); assert.ok(P.acting.cues.length > 5 && P.shots.length > 4, 'the rest is filled as before');
  for (const slug of slugs) for (const part of PARTS) { const { score } = song(slug); const s = scriptFor(score); assert.deepEqual(layScript(s, { score, part: score.parts[part] }).notes.filter((n) => !/^gap/.test(n)), [], slug); }
  for (const [n, f] of Object.entries(SING_FACE)) assert.ok(SING_EYES[f.eyes] && SING_BROW[f.brow] && SING_MOUTH[f.mouth] && (!f.cheek || SING_CHEEK[f.cheek]), n);
});

test('the acts: poses for hands as the gestures are; every one of them is known and never picked by the energy alone', () => {
  assert.ok(ACTS.length >= 14); for (const g of ACTS) { assert.ok(!GESTURES.includes(g) && GESTURE[g.id] === g); for (const k of g.keys) for (const [h, s] of [[k.L, 1], [k.R, -1]]) if (h) { assert.ok(Math.hypot(h[0] - s * 0.7, h[1] - 2.12, h[2]) < 1.42, `${g.id}: too far`); assert.ok(!(Math.abs(h[0]) < 0.5 && h[1] > 1.4 && h[1] < 2.3 && h[2] < 0.4), `${g.id}: in her chest`); assert.ok(!(Math.abs(h[0]) < 0.6 && h[1] > 2.32 && h[2] < 0.6), `${g.id}: in her head`); } }
  const S = readScore(fakeScore()); for (let seed = 1; seed < 20; seed += 1) assert.ok(planShow({ score: S, show: show({ seed }) }).acting.cues.every((c) => !GESTURE[c.g].act));
});

/** Her feet in the world through a part: when each comes down (from the bones). */
function feetOf({ score, info }, part, seed) {
  const P = planShow({ info, score, show: show({ part, seed }) }); const p = createPerformer({ score, part: P.part, acting: P.acting, seed }); const n = createNana({ rand: () => 0.5 }); let t = 0; CLIPS.song_test = { name: 'song_test', dur: 4, loop: true, keys: [[0, {}]], live: (out) => p.pose(t, out) }; n.play('song_test', { fade: 0 });
  const V = new THREE.Vector3(); const land = []; const up = { Left: 0, Right: 0 }; const prev = {}; let worst = 0; let where = ''; let deep = 9; const dt = 1 / 120;
  for (t = P.part.t0; t < P.part.t1; t += dt) {
    n.anim.update(dt); n.object3d.updateMatrixWorld(true);
    for (const f of ['Left', 'Right']) { n.model.bones[`${f}Foot`].getWorldPosition(V); deep = Math.min(deep, V.y); const down = V.y < 0.0735; if (down && up[f] > 0.1) land.push({ t, f, from: up[f] }); up[f] = down ? 0 : Math.max(up[f], V.y); }
    for (const b in n.model.bones) if (/Arm|Spine|Head|Neck/.test(b)) { const q = n.model.bones[b].quaternion; assert.ok(Number.isFinite(q.x + q.w), b); if (prev[b]) { const v = prev[b].angleTo(q) / dt; if (v > worst) { worst = v; where = `${b} at ${t.toFixed(2)} (${p.cueAt(t)?.g})`; } prev[b].copy(q); } else prev[b] = q.clone(); }
  }
  delete CLIPS.song_test; return { P, p, land, worst, where, deep };
}
test('every "stomp" has a foot coming down on it (0.08 s), in both takes, whole song and parts; "through": she lands in the puddle; no jerk, no foot in the ground', () => {
  for (const [name, s] of [['a', A], ['b', B]]) for (const part of name === 'a' ? ['v2', 'full'] : ['full']) for (const seed of [1, 5]) {
    const { P, land, worst, where, deep } = feetOf(s, part, seed); const words = s.score.lines.flatMap((l) => l.w.map((w) => ({ t: w[0], i: l.i, w: l.text.slice(w[2], w[3]) }))).filter((w) => (/^stomp/i.test(w.w) || /^through/i.test(w.w)) && w.t > P.part.t0 && w.t < P.part.t1 - 0.2); assert.ok(words.length >= 14); let max = 0;
    for (const w of words) { const d = Math.min(...land.map((l) => Math.abs(l.t - w.t))); max = Math.max(max, d); assert.ok(d <= 0.08, `${name} ${part} ${w.w} at ${w.t}: nearest landing ${d.toFixed(3)} s`); }
    console.log(`# take ${name}, ${part}, seed ${seed}: ${words.length} stamps, the farthest from its word ${(max * 1000).toFixed(0)} ms; fastest joint ${worst.toFixed(0)} rad/s, ${where}`); assert.ok(worst < 50, `${worst.toFixed(0)} rad/s: ${where}`); assert.ok(deep > 0.03, `a foot under the ground: ${deep.toFixed(3)}`);
  }
});

test('the chorus comes four times and is never done the same way; two seeds are two shows; little is shared with another song', () => {
  const P = planShow({ ...A, show: show({ part: 'full', seed: 3 }) }); const of = (i) => { const W = wordsAt(A.score, i); return JSON.stringify(P.script.acts.filter((a) => a.t >= W[0].t0 - 0.05 && a.t <= W.at(-1).t1).map((a) => [a.g, a.flip])) + P.script.shots.filter((s) => s.t0 >= W[0].t0 - 0.3 && s.t0 < W.at(-1).t1).map((s) => s.move) + P.script.faces.filter((f) => f.t0 >= W[0].t0 - 0.1 && f.t0 < W.at(-1).t1).map((f) => f.name); };
  for (const L of [[8, 18, 25], [9, 19, 26], [10, 20], [11, 21], [6, 16], [7, 17], [22, 23]]) assert.equal(new Set(L.map(of)).size, L.length, `lines ${L}`);
  const pio = song('pio-pio-a-bailar-a'); let sum = 0; let n = 0; let most = 0;
  for (const seed of [1, 2, 3]) for (const part of ['v1', 'v2', 'chorus']) { const a = planShow({ ...A, show: show({ part, seed }) }).acting.cues.map((c) => c.g); for (const q of ['v1', 'v2', 'chorus']) { const b = new Set(planShow({ ...pio, show: show({ part: q, seed }) }).acting.cues.map((c) => c.g)); const k = a.filter((g) => b.has(g)).length / a.length; sum += k; n += 1; most = Math.max(most, k); } }
  console.log(`# moves shared with a Pio Pio show: ${Math.round((100 * sum) / n)} % on average, ${Math.round(100 * most)} % at most`); assert.ok(most < 0.4);
  for (const part of ['v1', 'v2', 'chorus', 'full']) { const sig = (seed) => { const p = planShow({ ...A, show: show({ part, seed }) }); return JSON.stringify([p.acting.cues.map((c) => [c.g, c.flip, Math.round(c.t * 10)]), p.shots.map((s) => [s.move, s.side]), p.script.faces.map((f) => f.name)]); }; assert.equal(new Set([1, 2, 3, 4].map(sig)).size, 4, part); }
});

const TITLES = [...new Set(slugs.map((s) => s.replace(/-[ab]$/, '')))];
test('the other songs: no jerk, no foot in the ground, from the first note to the last word', () => {
  for (const t of slugs.filter((x) => /-a$/.test(x) && !/^muddy/.test(x))) { const { worst, where, deep } = feetOf(song(t), 'full', 1); console.log(`# ${t}: fastest joint ${worst.toFixed(0)} rad/s, ${where}; lowest foot ${deep.toFixed(3)}`); assert.ok(worst < 70, `${t} ${worst.toFixed(0)} rad/s: ${where}`); assert.ok(deep > 0.03, `${t}: a foot under the ground: ${deep.toFixed(3)}`); }
});
test('every line of every song has its own idea; a refrain line that comes again is another picture (her acts, the lens or the pets)', () => {
  for (const t of TITLES) for (const take of ['a', 'b']) {
    const { score } = song(`${t}-${take}`); const X = layScript(scriptFor(score), { score, part: score.parts.full, seed: 2 }); const said = {}; assert.ok(X.texts.length <= 16, t);
    for (const i of new Set(score.lines.map((l) => l.i))) {
      const W = wordsAt(score, i); const own = (l) => l.filter((x) => x.where === undefined || new RegExp(`^line ${i}\\.`).test(x.where)); const inLine = (l, k = 't') => l.filter((x) => x[k] >= W[0].t0 - 0.35 && x[k] <= W.at(-1).t1 + 0.05);
      const acts = own(X.acts).filter((a) => a.where.startsWith(`line ${i}.`)); const shots = inLine(X.shots, 't0'); assert.ok(acts.length + inLine(X.pets).length + inLine(X.fx).length + inLine(X.yard.map((y) => ({ t: y.t + 1 }))).length > 0 && acts.length + shots.length > 0, `${t} line ${i}: nothing of its own`);
      (said[W.map((w) => w.w).join(' ')] ||= []).push(JSON.stringify([shots.map((s) => s.move), inLine(X.pets).map((p) => [p.kind, p.bit || p.step.pose, p.bit || p.step.face])]));
    }
    for (const [text, list] of Object.entries(said)) if (list.length > 1) assert.equal(new Set(list).size, list.length, `${t}: "${text}" is the same picture twice`);
  }
});
test('the seven songs are seven comedies: two of them share under 15 % of their acts; an act that is not the refrain\'s own stands on few lines', () => {
  const list = Object.fromEntries(TITLES.map((t) => [t, [1, 2, 3].flatMap((seed) => ['v1', 'v2', 'chorus'].map((part) => ({ seed, cues: planShow({ ...song(`${t}-a`), show: show({ part, seed }) }).acting.cues.map((c) => c.g) })))])); const way = (x, y) => { let sum = 0; let n = 0; for (const a of list[x]) for (const b of list[y]) if (a.seed === b.seed) { sum += a.cues.filter((g) => b.cues.includes(g)).length / a.cues.length; n += 1; } return sum / n; };
  let sum = 0; let n = 0; let most = [0]; for (let i = 0; i < TITLES.length; i += 1) for (let j = i + 1; j < TITLES.length; j += 1) { const v = (way(TITLES[i], TITLES[j]) + way(TITLES[j], TITLES[i])) / 2; sum += v; n += 1; if (v > most[0]) most = [v, TITLES[i], TITLES[j]]; }
  console.log(`# acts shared by two songs: ${(100 * sum / n).toFixed(1)} % on average, at most ${(100 * most[0]).toFixed(1)} % (${most[1]}, ${most[2]})`); assert.ok(most[0] < 0.15, most.join(' '));
  const OWN = { 'ahiru-no-koushin': ['waddle', 'salute'], 'gulu-gulu-tang': ['stir'], 'la-vache-a-mon-chapeau': ['hands_face'], 'nuga-meogeosseo': ['wag_no'], 'o-o-o-day-di-thoi': ['crow', 'hug_pillow'], 'pio-pio-a-bailar': ['clap', 'hop', 'hip_sway'] };
  for (const t of Object.keys(OWN)) { const { score } = song(`${t}-a`); const at = {}; for (const a of layScript(scriptFor(score), { score, part: score.parts.full }).acts) if (a.where.startsWith('line')) (at[a.g] ||= new Set()).add(a.where.split('.')[0]); for (const [g, L] of Object.entries(at)) assert.ok(OWN[t].includes(g) || L.size <= 5, `${t}: ${g} on ${L.size} lines`); }
});

test('the film with a script: no hole, on its words, whom it is of; the whole song is a part of its own', () => {
  for (const s of [A, B]) for (const part of PARTS) for (const st of DATA.styles) for (const seed of [1, 2]) { const P = planShow({ ...s, show: show({ part, seed, style: st.id }) }); const L = clearShots(P.shots, { x: 0, y: 0, z: 0, front: 0 }, 16 / 9, () => null); assert.equal(L[0].t0, P.part.t0); assert.ok(Math.abs(L.at(-1).t1 - P.part.t1) < 0.01, `${part} ends at ${L.at(-1).t1}`); for (let i = 1; i < L.length; i += 1) { assert.ok(Math.abs(L[i].t0 - L[i - 1].t1) < 0.01, 'a hole'); assert.ok(L[i].t1 - L[i].t0 > 0.3, `${L[i].move} ${L[i].t1 - L[i].t0}`); } }
  const c = planShow({ ...A, show: show() }).shots.find((x) => x.a.on === 'cat'); const t = timeOf(wordsAt(A.score, 12), 'cat'); assert.ok(c.t0 <= t && c.t1 > timeOf(wordsAt(A.score, 12), 'mad') + 0.3); const F = A.score.parts.full; assert.ok(F.t0 === 0 && F.t1 > 91 && F.t1 < A.score.dur && F.fadeOut > 1); assert.deepEqual(Object.keys(A.score.raw.parts), ['v1', 'v2', 'chorus'], 'score.json is as it was');
});

test('effects by the mood: the lively one is what it was; a sad song has no stars, no butterflies, no spin, and long shots', () => {
  assert.equal(effectsOf({ mood: 'happy' }).id, 'lively'); assert.equal(effectsOf({}).id, 'lively'); assert.equal(effectsOf({ mood: 'happy', themes: ['breakup'] }).id, 'lively'); assert.equal(effectsOf({ mood: '', themes: ['breakup'] }).id, 'sad'); assert.deepEqual(effectsOf({ mood: 'happy' }).wow, { stars: 46, petals: 60 });
  const sad = effectsOf({ mood: 'sad' }); assert.ok(!sad.wow.stars && !sad.hits && !sad.butterflies && !sad.petals && !sad.lanterns && sad.rain > 0 && sad.key); const pio = song('pio-pio-a-bailar-a'); let cutsSad = 0; let cuts = 0;
  for (let seed = 1; seed <= 12; seed += 1) for (const part of ['v1', 'v2', 'chorus']) for (const o of ['spin_on', 'butterfly', 'hand_light']) { const P = planShow({ info: { ...pio.info, mood: 'sad' }, score: pio.score, script: null, show: show({ seed, part, opening: o }) }); assert.ok(P.acting.cues.every((c) => c.g !== 'spin')); assert.ok(P.shots.every((s) => s.move !== 'orbit')); assert.ok(!P.opening || P.opening.lead !== 'butterfly'); cutsSad += P.shots.length; cuts += planShow({ ...pio, script: null, show: show({ seed, part, opening: o }) }).shots.length; }
  assert.ok(cutsSad < cuts * 0.85, `${cutsSad} shots, lively ${cuts}`);
});
