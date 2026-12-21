// A small song made up for the tests: 100 bpm, 160 s, phrases of 4 s every 5.4 s, a held note at the end of every second one, a loud middle.
export function fakeScore() {
  const bs = 0.6; const dur = 160; const beats = Array.from({ length: Math.floor(dur / bs) }, (_, i) => +(i * bs).toFixed(3)); const phrases = []; for (let t = 6; t < 150; t += 5.4) phrases.push([+t.toFixed(3), +(t + 4).toFixed(3)]);
  const long = phrases.filter((_, i) => i % 2).map((p) => [p[1] - 1.4, p[1] - 0.1]); const E = Array.from({ length: dur * 2 + 1 }, (_, i) => (i / 2 > 100 ? 0.9 : i / 2 > 55 ? 0.6 : 0.3)); let open = ''; let shape = ''; let pitch = '';
  for (let i = 0; i <= dur * 25; i += 1) { const t = i / 25; const p = phrases.find((q) => t >= q[0] && t <= q[1]); const l = long.some((q) => t >= q[0] && t <= q[1]); open += p ? (l ? '7' : String(5 + Math.round(2 * Math.sin(t * 6)))) : '0'; shape += p ? (l ? 'o' : 'aeo'[Math.floor(t / 0.5) % 3]) : '-'; }
  for (let i = 0; i <= dur * 5; i += 1) pitch += phrases.some((q) => i / 5 >= q[0] && i / 5 <= q[1]) ? String(4 + Math.round(3 * Math.sin(i / 7))) : '-';
  const part = (t0, t1, energy) => ({ t0, t1, fadeIn: 0.35, fadeOut: 1.4, energy, voice: 0.7 });
  return { v: 1, dur, bpm: 100, beats, downbeats: beats.filter((_, i) => i % 4 === 0), sections: [], parts: { v1: part(5.6, 54, 0.3), v2: part(54.2, 103, 0.6), chorus: part(102.8, 151, 0.9) }, energy: { fps: 2, v: E }, accents: beats.filter((_, i) => i % 8 === 0).map((b) => [b, 0.9]), long, pitch: { fps: 5, v: pitch }, breaths: phrases.map((p) => p[0] - 0.35), phrases, lines: [], linesFrom: 'none', voiceFrom: 'centre', mouth: { fps: 25, open, shape } };
}
