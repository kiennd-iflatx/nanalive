// The game clock (app/game-copy/shared/world-clock.ts + director/film/rules.js hourOfDayT; the owner keeps it as it
// is): one game day = 90 real minutes, phases morning 20' (6-12 h), afternoon 20' (12-17 h), evening 20' (17-20 h),
// night 30' (20-6 h). And the script's four parts of the day (docs/NANA-SCRIPT.md §2.1), which a job must not cross.
export const PHASES = [[20, 6, 12], [20, 12, 17], [20, 17, 20], [30, 20, 30]];
const DAY_MIN = PHASES.reduce((s, p) => s + p[0], 0);

// The game hour at ms real time after a game 6:00.
export function gameHourAt(ms) {
  let x = (((ms / 60e3) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  for (const [min, h0, h1] of PHASES) { if (x < min) return (h0 + (h1 - h0) * (x / min)) % 24; x -= min; }
  return 6;
}

// Real minutes from game 6:00 to game hour h.
export function realMinOf(h) {
  const hh = ((h % 24) + 24) % 24 < 6 ? (h % 24) + 24 : h % 24;
  let x = 0;
  for (const [min, h0, h1] of PHASES) { if (hh < h1) return x + (min * (hh - h0)) / (h1 - h0); x += min; }
  return x;
}

// Real minutes from game hour h forward to game hour to (across midnight if needed).
export function realMinUntil(h, to) {
  const d = realMinOf(to) - realMinOf(h);
  return d >= 0 ? d : d + DAY_MIN;
}

// NANA-SCRIPT §2.1: Sáng 5-11, Chiều 11-17, Tối 17-21, Đêm 21-5.
export const SCRIPT_PHASES = [['morning', 5, 11], ['afternoon', 11, 17], ['evening', 17, 21], ['night', 21, 29]];
export function phaseOf(h) {
  const hh = h < 5 ? h + 24 : h;
  return (SCRIPT_PHASES.find(([, a, b]) => hh >= a && hh < b) || SCRIPT_PHASES[3])[0];
}
export function phaseEnd(h) {
  const hh = h < 5 ? h + 24 : h;
  return ((SCRIPT_PHASES.find(([, a, b]) => hh >= a && hh < b) || SCRIPT_PHASES[3])[2]) % 24;
}
