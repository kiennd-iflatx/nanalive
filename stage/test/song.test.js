// The song show's pure parts (docs/SONG-SHOW.md): the acting, the body, the film and the dice, from a synthetic score.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GESTURES, GESTURE } from '../src/nana/sing-clips.js';
import { SING_MOUTH, SING_EYES, SING_BROW, singMouth } from '../src/nana/sing-face.js';
import { readScore, feelOf } from '../src/song/score.js';
import { planShow, faceAt } from '../src/song/plan.js';
import { createPerformer } from '../src/song/performer.js';
import { MOVES, shotAt, lensOf, framing, clearShots } from '../src/song/camera.js';
import { chooseShow, lookOf, DATA } from '../src/song/choose.js';
import { createNana } from '../src/nana/nana.js';
import { CLIPS } from '../src/nana/clips.js';
import { fakeScore } from './song-fake.js';

const S = readScore(fakeScore()); const info = { mood: 'warm' };
const show = (o = {}) => ({ seed: 1, part: 'chorus', style: 'beat_cut', opening: 'spin_on', place: 'porch', palette: 'gold', ...o });

test('every gesture is a pose for hands: no T-pose, hands in reach and out of her body', () => {
  assert.ok(GESTURES.length >= 18 && GESTURES.length <= 24, `${GESTURES.length}`);
  for (const g of GESTURES) for (const k of g.keys) {
    const L = k.L; const R = k.R; const level = (h, s) => h && Math.abs(h[1] - 2.12) < 0.12 && Math.abs(h[0] - s * 0.7) > 0.8 && Math.abs(h[2]) < 0.25; assert.ok(!(level(L, 1) && level(R, -1)), `${g.id}: a T-pose`);
    for (const [h, s] of [[L, 1], [R, -1]]) if (h) { assert.ok(Math.hypot(h[0] - s * 0.7, h[1] - 2.12, h[2]) < 1.35, `${g.id}: too far`); assert.ok(!(Math.abs(h[0]) < 0.5 && h[1] > 1.4 && h[1] < 2.3 && h[2] < 0.4), `${g.id}: in her chest`); }
  }
});

test('the acting: hits land on beats, every cue has its time, one wow, the last line has its own, tender and lively differ', () => {
  for (const part of ['v1', 'v2', 'chorus']) for (let seed = 1; seed <= 8; seed += 1) {
    const P = planShow({ info, score: S, show: show({ part, seed }) }); const C = P.acting.cues;
    assert.equal(C.filter((c) => c.why === 'wow').length, 1, `${part} ${seed}`); assert.equal(C.at(-1).g, 'last_reach');
    C.forEach((c, i) => { if (c.why !== 'opening') assert.ok(Math.abs(S.nearestBeat(c.t) - c.t) < 0.02, `${c.g} on the beat`); assert.ok(c.in < c.t && c.out > c.t); if (i) assert.ok(c.in >= C[i - 1].t && c.t - C[i - 1].t > 1, `${part} ${seed}: ${C[i - 1].g} -> ${c.g} ${(c.t - C[i - 1].t).toFixed(2)}`); });
  }
  const ids = (part) => new Set([1, 2, 3, 4, 5, 6].flatMap((seed) => planShow({ info, score: S, show: show({ part, seed }) }).acting.cues.filter((c) => !['wow', 'last', 'opening'].includes(c.why)).map((c) => c.g)));
  const a = ids('v1'); const b = ids('chorus'); assert.ok([...a].filter((x) => !b.has(x)).length >= 3 && [...b].filter((x) => !a.has(x)).length >= 3, `v1 ${[...a]} / chorus ${[...b]}`);
});

test('her body: a pure function of the time, smooth, both hands and both feet where they should be', () => {
  const P = planShow({ info, score: S, show: show({ seed: 4 }) }); const p = createPerformer({ score: S, part: P.part, acting: P.acting, seed: 4 });
  const n = createNana({ rand: () => 0.5 }); let t = 0; CLIPS.song_test = { name: 'song_test', dur: 4, loop: true, keys: [[0, {}]], live: (out) => p.pose(t, out) }; n.play('song_test', { fade: 0 });
  const V = new THREE.Vector3(); const foot = {}; let slide = 0; let deep = 0; let worst = 0; const prev = {}; let still = 0; let frames = 0;
  for (t = P.part.t0; t < P.part.t1; t += 1 / 60) {
    n.anim.update(1 / 60); n.object3d.updateMatrixWorld(true); frames += 1; let moved = 0;
    for (const b in n.model.bones) { const q = n.model.bones[b].quaternion; assert.ok(Number.isFinite(q.x + q.y + q.z + q.w), b); if (prev[b]) { const v = prev[b].angleTo(q) * 60; moved += v; if (/Arm|Spine|Head|Neck/.test(b)) worst = Math.max(worst, v); prev[b].copy(q); } else prev[b] = q.clone(); }
    if (moved < 0.05) still += 1;
    for (const f of ['Left', 'Right']) { n.model.bones[`${f}Foot`].getWorldPosition(V); const c = foot[f]; const down = V.y < 0.078; deep = Math.max(deep, 0.06 - V.y); if (c && c.down && down) slide = Math.max(slide, Math.hypot(V.x - c.x, V.z - c.z) * 60); foot[f] = { x: V.x, z: V.z, down }; }
  }
  delete CLIPS.song_test; assert.ok(slide < 0.35, `a planted foot slides ${slide.toFixed(2)} m/s`); assert.ok(deep < 0.02, `a foot under the ground ${deep.toFixed(3)}`); assert.ok(worst < 32, `a joint at ${worst.toFixed(0)} rad/s`); assert.ok(still / frames < 0.02, 'she is never still');
  const a = p.pose(P.part.t0 + 9).q.LeftArm.toArray(); p.pose(P.part.t0 + 30); assert.deepEqual(p.pose(P.part.t0 + 9).q.LeftArm.toArray(), a);
});

test('the mouth: shut in the pauses, a held vowel on a long note, open with the voice; the eyes close on a tender held note', () => {
  const P = planShow({ info: { mood: 'tender' }, score: S, show: show({ part: 'v1', opening: 'hand_light', seed: 2 }) }); P.gazeOf = (c) => GESTURE[c.g].gaze; const f = {}; let open = 0; let sung = 0; let quiet = 0; let changes = 0; let was = null; const long = S.long.find((l) => l[0] > P.part.t0 && l[1] < P.part.t1); let vowels = new Set(); let closed = 0;
  for (let t = P.part.t0; t < P.part.t1; t += 1 / 30) { faceAt(P, t, 0.06, f, singMouth); assert.ok(SING_MOUTH[f.mouth] && SING_EYES[f.eyes] && SING_BROW[f.brow], JSON.stringify(f)); const on = S.phrases.some((p) => t > p[0] + 0.3 && t < p[1] - 0.3); if (on) { sung += 1; if (/^[aeo]/.test(f.mouth)) open += 1; } else if (S.phraseAt(t) < 0 && S.phraseAt(t + 0.4) < 0 && S.phraseAt(t - 0.3) < 0 && /^[aeo][3-6]/.test(f.mouth)) quiet += 1; if (long && t > long[0] + 0.2 && t < long[1] - 0.2) { vowels.add(f.mouth[0]); if (f.eyes === 'closed') closed += 1; } if (f.mouth[0] !== was) { changes += 1; was = f.mouth[0]; } }
  assert.ok(open / sung > 0.8, `open ${open}/${sung}`); assert.equal(quiet, 0); assert.equal(vowels.size, 1, `a held note is one vowel: ${[...vowels]}`); assert.ok(closed > 0); assert.ok(changes / (P.part.t1 - P.part.t0) < 3.2, `${changes} shapes`);
});

test('the film: every style covers the part without a hole, cuts on the song, one look at the guest, the picture shape changes the framing', () => {
  for (const st of DATA.styles) for (const part of ['v1', 'chorus']) for (let seed = 1; seed <= 4; seed += 1) {
    const P = planShow({ info, score: S, show: show({ style: st.id, part, seed, opening: DATA.openings[(seed * 3) % 8].id }) }); const L = P.shots; assert.equal(L[0].t0, P.part.t0); assert.ok(Math.abs(L.at(-1).t1 - P.part.t1) < 0.01);
    for (let i = 1; i < L.length; i += 1) assert.ok(Math.abs(L[i].t0 - L[i - 1].t1) < 0.01, `${st.id}: a hole`);
    if (st.take) assert.equal(L.length, 1); else { assert.ok(L.length >= 5, `${st.id} ${L.length}`); assert.equal(L.filter((s) => s.why === 'guest').length, 1, `${st.id} ${part} ${seed}`); assert.ok(L.slice(1, -1).every((s) => s.t1 - s.t0 > 1.3)); }
    for (const s of L) for (let u = 0; u <= 1; u += 0.1) { const t = s.t0 + (s.t1 - s.t0) * u; const f = shotAt(s, t, 16 / 9, {}); const o = lensOf(f, { x: 0, y: 0, z: 0, front: 0 }, t, 16 / 9, { pos: {}, target: {}, fov: 0 }); assert.ok([o.pos.x, o.pos.y, o.pos.z, o.fov].every(Number.isFinite)); assert.ok(f.d > 0.8 && f.d < 12, `${st.id} ${s.move} d ${f.d}`); }
  }
  for (const size of ['face', 'chest', 'waist', 'full']) { const w = framing({ size }, 16 / 9); const t = framing({ size }, 9 / 16); assert.ok((t.h * 9) / 16 >= 0.6, `${size}: her width in a tall picture`); assert.ok(t.h > w.h * 0.9); }
  for (const [n, f] of Object.entries(MOVES)) { const [a, b] = f(null, 1); assert.ok(a.size && b.size, n); }
});

test('her face is in the picture: her back is only passed in a move that comes round, a shot of her feet turns up to her within a second and a bit', () => {
  for (const st of DATA.styles) for (let seed = 1; seed <= 6; seed += 1) for (const op of DATA.openings) {
    const P = planShow({ info, score: S, show: show({ style: st.id, seed, opening: op.id }) }); const at = { x: 0, y: 0, z: 0, front: 0 }; const L = clearShots(P.shots, at, 16 / 9, () => null); let back = 0; let worst = 0;
    for (const s of L) { if (s.move === 'guest') continue; for (let t = s.t0; t < s.t1; t += 0.1) { const f = shotAt(s, t, 16 / 9, {}); const a = Math.abs(((f.az % 360) + 540) % 360 - 180); back = a > 100 ? back + 0.1 : 0; worst = Math.max(worst, back); if (s.why === 'opening' && t > s.t0 + 1.3 && op.id === 'feet_beat') assert.ok(f.y + f.h / 2 > 1.1, `${op.id}: her face by 1.3 s`); } const e = shotAt(s, s.t1 - 0.05, 16 / 9, {}); assert.ok(Math.abs(((e.az % 360) + 540) % 360 - 180) < 85, `${st.id} ${s.move} ends on her back`); }
    assert.ok(worst < 2.6, `${st.id} ${op.id}: her back for ${worst.toFixed(1)} s`);
  }
});

test('the lens never goes where the place says no', () => {
  const P = planShow({ info, score: S, show: show({ style: 'circling' }) }); const at = { x: 0, y: 0, z: 0, front: 0 }; const wall = (p) => (p.x > 1.4 ? 'wall' : null); const L = clearShots(P.shots, at, 16 / 9, wall);
  for (const s of L) for (let u = 0; u <= 1; u += 0.125) { const t = s.t0 + (s.t1 - s.t0) * u; const o = lensOf(shotAt(s, t, 16 / 9, {}), at, t, 16 / 9, { pos: {}, target: {}, fov: 0 }); assert.ok(o.pos.x < 1.55, `${s.move} at ${o.pos.x.toFixed(2)}`); }
});

test('the dice: the same seed, the same show; 50 shows in a row do not look alike', () => {
  const a = chooseShow({ seed: 5, feel: 0.6, hour: 18.5 }); assert.deepEqual(chooseShow({ seed: 5, feel: 0.6, hour: 18.5 }), a); assert.equal(chooseShow({ seed: 5, want: { style: 'poem' } }).style, 'poem');
  assert.equal(lookOf(12), 'day'); assert.equal(lookOf(23), 'moon'); assert.equal(lookOf(3), 'moon');
  const last = []; const count = {}; const parts = ['v1', 'v2', 'chorus']; const hours = [17, 18.5, 21, 10, 22.5];
  for (let i = 0; i < 50; i += 1) {
    const c = chooseShow({ seed: 1000 + i * 7, feel: feelOf(info, S, S.parts[parts[i % 3]]), hour: hours[i % 5], last });
    for (const k of ['style', 'opening', 'place', 'palette']) { const n = DATA.memory - (k === 'style' || k === 'palette' ? 1 : 0); const seen = last.slice(0, n - 1).map((x) => x[k]); assert.ok(!seen.includes(c[k]), `show ${i}: ${k} ${c[k]} again after ${seen}`); (count[k] ||= {})[c[k]] = (count[k][c[k]] || 0) + 1; }
    if (i) assert.ok(!(c.outfit == null && last[0].outfit == null), 'the everyday clothes twice'); (count.outfit ||= {})[c.outfit] = (count.outfit[c.outfit] || 0) + 1; last.unshift(c);
  }
  console.log('# 50 shows:', JSON.stringify(count)); for (const k of ['style', 'opening', 'place', 'palette']) for (const v of Object.values(count[k])) assert.ok(v <= 20, `${k} ${JSON.stringify(count[k])}`);
  assert.equal(Object.keys(count.style).length, DATA.styles.length); assert.ok(Object.keys(count.opening).length >= 7);
  for (const w of ['rain', 'snow']) assert.ok(DATA.places.find((p) => p.id === chooseShow({ seed: 3, weather: w }).place).indoor);
});

test('nothing for the map in the data: places are points only', () => { for (const p of DATA.places) assert.ok(!Object.keys(p).some((k) => /prop|build|item|decor|lamp/.test(k)), p.id); });
