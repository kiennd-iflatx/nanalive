// app-sound: 60 s of the place's sound, rendered offline on the real stage (no browser, no GPU), with its loudness.
//   cd app && npm i --no-save node-web-audio-api && node scripts/sound-wav.mjs [out.wav] [--creatures | --hum]
// (node-web-audio-api needs libpipewire-0.3 on Linux; without it the stream's recording is the way: nana-ops.)
// The story (the camera beside her, as a medium shot): a spring morning in the yard (birds, the hens fed), her walk in
// over the stepping stones and the porch to the kitchen, the knife on the board by the boiling pot and the stove, the
// rinse at the basin; then a rainy night: inside (the rain on the roof), then out on the porch (on the leaves).
// Prints each part's loudness (LUFS, ITU BS.1770 integrated) and peak.
import { writeFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { createStage } from '../../stage/src/index.js';
import { sense, createPlanner, createVoices, mulberry } from '../src/sound-v2.js';

let WA;
try { WA = await import('node-web-audio-api'); } catch (e) { console.error('node-web-audio-api is not here:', e.message.split('\n')[0], '\n  npm i --no-save node-web-audio-api'); process.exit(2); }
const out = process.argv[2] || 'ambience-60s.wav';
// --creatures: each creature's voice once, 2.5 s apart (robin, sparrow, bulbul, a flock, the dove, the frog, a tree frog,
// a hen murmuring, clucking, calling, the cat), at full level, to listen to them one by one
if (process.argv.includes('--creatures')) {
  const SRc = 48000; const items = [['bird', 0], ['bird', 1], ['bird', 2], ['bird', 3], ['coo'], ['frog', 0, 0.37], ['frog', 0, 0.05], ['tuk'], ['cluck', 0, 0.1], ['cluck', 0, 0.9], ['meow']];
  const c = new WA.OfflineAudioContext({ numberOfChannels: 2, length: SRc * items.length * 2.5, sampleRate: SRc });
  const v = createVoices(c, c.destination, { rand: mulberry(3) });
  items.forEach(([k, song, seed], i) => v.apply({ beds: {}, events: [{ kind: k, t: 0.3 + i * 2.5, g: 1, pan: 0, m: 0, song: song ?? 0, seed: seed ?? 0.37, n: 3 }], soft: 1 }, 0.3 + i * 2.5));
  const b = await c.startRendering(); writeWav(out, b.getChannelData(0), b.getChannelData(1), SRc, 3); console.log('wrote', out, items.map((x) => x[0]).join(' ')); process.exit(0);
}
// --hum (docs-hum): 20 s of her humming on the porch on a spring afternoon, the camera beside her (a medium shot), on the
// beat of 'drifting into moonlight' (70 bpm, the director's bpmOf) as if it played from 0 s; her mouth as the stage
// moves it. Prints the notes, the mouth's opening/closing, the loudness with and without her.
if (process.argv.includes('--hum')) {
  const { bpmOf } = await import('../../director/scripts.js');
  const SRh = 48000; const SECh = 20; const FPSh = 30; const bpm = bpmOf('drifting into moonlight');
  const mk = (seed) => { const c = new WA.OfflineAudioContext({ numberOfChannels: 2, length: SRh * SECh, sampleRate: SRh }); return { c, v: createVoices(c, c.destination, { rand: mulberry(7) }), p: createPlanner({ rand: mulberry(seed) }) }; };
  const withHer = mk(11); const without = mk(11); const herOnly = mk(11);
  const st = await createStage(null, { library: false, rand: mulberry(3) }); const nn = st.nana; const fl = async () => { for (let k = 0; k < 8; k += 1) await null; };
  st.setSeason('spring', { instant: true }); st.setTimeOfDay(15.5, { instant: true }); st.setWeather({ kind: 'clear', intensity: 0, wind: 0.2, instant: true });
  const at = st.spots.porch || st.spots.yard; nn.position.set(at.x, st.heightAt(at.x, at.z), at.z); nn.heading = 0;
  const cam = new PerspectiveCamera(45, 16 / 9, 0.15, 400);
  let notes = 0; let opens = 0; let was = false; const log = [];
  for (let i = 0; i < SECh * FPSh; i += 1) {
    const t = i / FPSh;
    if (i === 45) nn.actor.act('life_hum', 30);
    await fl(); st.update(1 / FPSh); nn.object3d.updateMatrixWorld(true);
    const hp = nn.hipPoint(new Vector3()); cam.position.set(hp.x + 1.4, hp.y + 1.3, hp.z + 1.0); cam.lookAt(hp.x, hp.y + 0.6, hp.z); cam.updateMatrixWorld(true);
    const sc = sense(st, cam, { beat: { pos: t * bpm / 60, bpm, playing: true } });
    if (sc.nana.mouth && !was && sc.nana.motion === 'hum') opens += 1; was = sc.nana.mouth;
    const a = withHer.p.step(sc, t, 1 / FPSh); const b = without.p.step({ ...sc, nana: { ...sc.nana, motion: 'idle' } }, t, 1 / FPSh);
    for (const e of a.events) if (e.kind === 'humNote') { notes += e.rest ? 0 : 1; log.push(e.rest ? '|' : `${(e.t * bpm / 60).toFixed(1)}:${Math.round(e.f)}`); }
    withHer.v.apply(a, t); without.v.apply(b, t); herOnly.v.apply({ beds: {}, events: a.events.filter((e) => e.kind === 'humNote'), hum: a.hum, soft: a.soft }, t);
  }
  console.log(`motion ${nn.motion}; ${notes} notes at ${bpm} bpm (beat:Hz): ${log.join(' ')}\nmouth opened ${opens} times`);
  const [A, B, H] = await Promise.all([withHer.c.startRendering(), without.c.startRendering(), herOnly.c.startRendering()]);
  const L = A.getChannelData(0); const R = A.getChannelData(1); const hs = Math.floor(2 * SRh);
  const herL = H.getChannelData(0); const herR = H.getChannelData(1);
  console.log(`with her ${lufs(L.subarray(hs), R.subarray(hs), SRh).toFixed(1)} LUFS, the place alone ${lufs(B.getChannelData(0).subarray(hs), B.getChannelData(1).subarray(hs), SRh).toFixed(1)} LUFS, her hum alone ${lufs(herL.subarray(hs), herR.subarray(hs), SRh).toFixed(1)} LUFS, peak ${peak(L, R).toFixed(1)} dBFS`);
  writeWav(out, L, R, SRh, 1); writeWav(out.replace(/\.wav$/, '-alone.wav'), herL, herR, SRh, 1); console.log('wrote', out, '(and her hum alone: -alone.wav)'); process.exit(0);
}
const SR = 48000; const SEC = 60; const FPS = 30;
const ctx = new WA.OfflineAudioContext({ numberOfChannels: 2, length: SR * SEC, sampleRate: SR });
const voices = createVoices(ctx, ctx.destination, { rand: mulberry(7) });
const planner = createPlanner({ rand: mulberry(11) });

const s = await createStage(null, { library: false, rand: mulberry(3) });
const n = s.nana; const flush = async () => { for (let k = 0; k < 8; k += 1) await null; };
const camera = new PerspectiveCamera(45, 16 / 9, 0.15, 400);
s.setSeason('spring', { instant: true }); s.setTimeOfDay(6.8, { instant: true }); s.setWeather({ kind: 'clear', intensity: 0, wind: 0.25, instant: true });
const go = (spot) => n.walkTo(spot).catch(() => false);
const sp = s.spots.yard; n.position.set(sp.x, s.heightAt(sp.x, sp.z), sp.z);
const PARTS = [[0, 'sáng xuân ngoài sân, cho gà ăn, đi vào bếp'], [19, 'thái rau, nồi sôi, bếp lửa'], [38, 'vo gạo ở chậu'], [50, 'đêm mưa, trong nhà'], [55, 'đêm mưa, ngoài hiên']];
let phase = 0; const camOff = { side: 2.2, up: 1.35, back: 0.6 };
let camOutside = null;
const steps = []; const counts = PARTS.map(() => ({})); const partOf = (t) => PARTS.reduce((k, p, j) => (t >= p[0] ? j : k), 0);
for (let i = 0; i < SEC * FPS; i += 1) {
  const t = i / FPS;
  if (i === 1) { s.feedHens(); go('kitchenCounter').then(() => { n.actor.act('life_chop', 18); s.setState('steam', 1); }); }
  if (phase === 0 && t >= 38) { phase = 1; n.actor.cancel?.(); go('basin').then(() => n.actor.act('life_rinse', 12)); }
  if (phase === 1 && t >= 50) {
    phase = 2; n.actor.cancel?.(); s.setState('steam', 0); s.setSeason('summer', { instant: true });
    s.setTimeOfDay(22, { instant: true }); s.setWeather({ kind: 'rain', intensity: 0.75, wind: 0.4, instant: true });
    const r = s.spots.armchair; n.walkTo('armchair').catch(() => {}); camOutside = null; camera.position.set(r.x + 1.5, 1.5, r.z + 1.5); camera.lookAt(r.x, 0.8, r.z);
  }
  if (phase === 2 && t >= 55) { phase = 3; camOutside = true; camera.position.set(1.5, 1.6, 2.0); camera.lookAt(0, 1, 5); }
  await flush(); s.update(1 / FPS); n.object3d.updateMatrixWorld(true);
  if (phase < 2) { // the camera beside her, a little ahead (a medium shot)
    const hp = n.hipPoint(new Vector3()); const f = { x: Math.sin(n.heading), z: Math.cos(n.heading) }; const r = { x: f.z, z: -f.x };
    camera.position.set(hp.x + r.x * camOff.side + f.x * camOff.back, hp.y + camOff.up, hp.z + r.z * camOff.side + f.z * camOff.back); camera.lookAt(hp.x, hp.y + 0.4, hp.z);
  }
  camera.updateMatrixWorld(true);
  const plan = planner.step(sense(s, camera), t, 1 / FPS);
  for (const e of plan.events) { if (e.kind === 'step') steps.push(`${t.toFixed(1)}:${e.surface}`); const c = counts[partOf(t)]; c[e.kind] = (c[e.kind] || 0) + 1; }
  if (i % (FPS * 5) === 0) console.log(`${t.toFixed(0).padStart(2)} s  ${n.motion}${n.walk ? ' (walking)' : ''}  beds: ${Object.entries(plan.beds).filter(([, b]) => b.g > 0.01).map(([k, b]) => `${k} ${b.g.toFixed(2)}`).join(', ')}`);
  voices.apply(plan, t);
}
console.log('steps', steps.length, [...new Set(steps.map((x) => x.split(':')[1]))].join(','), '| camera outside at the end:', !!camOutside);
const buf = await ctx.startRendering();
const L = buf.getChannelData(0); const R = buf.getChannelData(1);

// ITU BS.1770 loudness (K-weighting at 48 kHz, 400 ms blocks, 75 % overlap, the -70 / -10 gates)
function kweight(x) {
  const biq = (b, a, inp) => { const o = new Float32Array(inp.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < inp.length; i += 1) { const y = b[0] * inp[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = inp[i]; y2 = y1; y1 = y; o[i] = y; } return o; };
  return biq([1.0, -2.0, 1.0], [1, -1.99004745483398, 0.99007225036621], biq([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], x));
}
function lufs(a, b, sr = 48000) {
  const ka = kweight(a); const kb = kweight(b); const blk = Math.floor(0.4 * sr); const hop = Math.floor(0.1 * sr); const z = [];
  for (let s0 = 0; s0 + blk <= ka.length; s0 += hop) { let m = 0; for (let i = s0; i < s0 + blk; i += 1) m += ka[i] * ka[i] + kb[i] * kb[i]; z.push(m / blk); }
  const L = (m) => -0.691 + 10 * Math.log10(m);
  const g1 = z.filter((m) => L(m) > -70); if (!g1.length) return -Infinity;
  const rel = L(g1.reduce((p, q) => p + q, 0) / g1.length) - 10;
  const g2 = g1.filter((m) => L(m) > rel); return L(g2.reduce((p, q) => p + q, 0) / g2.length);
}
function peak(a, b) { let p = 0; for (let i = 0; i < a.length; i += 1) p = Math.max(p, Math.abs(a[i]), Math.abs(b[i])); return 20 * Math.log10(p || 1e-9); }
const rows = [];
for (let k = 0; k < PARTS.length; k += 1) {
  const a = Math.floor(PARTS[k][0] * SR); const b = Math.floor((PARTS[k + 1]?.[0] ?? SEC) * SR);
  rows.push(`${String(PARTS[k][0]).padStart(2)}–${String(PARTS[k + 1]?.[0] ?? SEC).padStart(2)} s  ${lufs(L.subarray(a, b), R.subarray(a, b)).toFixed(1)} LUFS  peak ${peak(L.subarray(a, b), R.subarray(a, b)).toFixed(1)} dBFS  ${PARTS[k][1]}\n        ${Object.entries(counts[k]).map(([q, c]) => `${q} ${c}`).join(', ')}`);
}
console.log(rows.join('\n'));
console.log(`all   ${lufs(L, R).toFixed(1)} LUFS  peak ${peak(L, R).toFixed(1)} dBFS`);

writeWav(out, L, R, SR, 1); console.log('wrote', out);
process.exit(0);

// 16-bit stereo WAV (gain: the creatures' sheet is played louder to listen to)
function writeWav(file, L, R, sr, gain) {
  const N = L.length; const wav = Buffer.alloc(44 + N * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i += 1) { wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * gain)) * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * gain)) * 32767), 46 + i * 4); }
  writeFileSync(file, wav);
}
