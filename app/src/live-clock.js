/**
 * The LIVE's clock (owner 20/12, docs/INTERACTION-FIRST.md §1): the ONE place the hour of the live is stated. The page (sky,
 * light, info strip, the director's phase), the brain (its day, its jobs' hours, real minutes left) and the sims all read
 * THIS. Plain JS with no imports, so node tests and the brain can load it.
 *
 *   clock 'real' (default): real Vietnam time (Asia/Ho_Chi_Minh, UTC+7, no summer time): one live day = 24 real hours.
 *   clock 'game': the game's clock (app/game-copy/shared/game-data/rules.json clock: a 90-minute day, offsetMs), the old way.
 * The flag: the page ?clock=game|real, the brain config.json `clock` (or env NANA_CLOCK); else LIVE_CLOCK.clock.
 * The game numbers below are a COPY of rules.json clock (a test checks they agree); game-copy/ itself is not edited.
 */
export const LIVE_CLOCK = {
  clock: 'real',
  tz: 'Asia/Ho_Chi_Minh',
  tzOffsetMin: 7 * 60,
  // where each part of the day sits on a 24-hour clock (the same as director/film/rules.js PHASE_HOURS)
  phaseHours: { morning: [6, 12], afternoon: [12, 17], evening: [17, 20], night: [20, 30] },
  // her one short sleep a day (owner 20/12: "12h đêm mới cho đi ngủ, 12h30 là dậy"); the brain's jobs (bt-jobs.json) follow it
  sleep: { bedtime: 23.75, from: 0, to: 0.5 },
  sleepGame: { bedtime: 21.5, from: 22, to: 5.3 }, // (the game clock keeps the old night)
  // the game's clock (rules.json clock): phases in real minutes, the day's start offset on the 90-minute grid from 00:00 UTC
  game: { offsetMs: 1800000, phases: [['morning', 20, 6, 12], ['afternoon', 20, 12, 17], ['evening', 20, 17, 20], ['night', 30, 20, 30]] },
};

const MODES = new Set(['real', 'game']);
/** the mode from a flag value ('real' | 'game'); anything else: the data's default */
export const clockMode = (flag) => (MODES.has(String(flag || '').toLowerCase()) ? String(flag).toLowerCase() : LIVE_CLOCK.clock);

const GAME_DAY_MIN = (C = LIVE_CLOCK) => C.game.phases.reduce((s, p) => s + p[1], 0);
const wrap24 = (h) => ((h % 24) + 24) % 24;

/** real Vietnam hour 0..24 at ms since epoch */
export function vnHourAt(now, C = LIVE_CLOCK) {
  return wrap24((now / 60e3 + C.tzOffsetMin) / 60);
}

/** the game clock's t (0..1 through the game day) at ms since epoch (= world-clock timeOfDay(now).t) */
export function gameTAt(now, C = LIVE_CLOCK) {
  const dayMs = GAME_DAY_MIN(C) * 60e3;
  return ((((now - C.game.offsetMs) % dayMs) + dayMs) % dayMs) / dayMs;
}

/** the game clock's hour 0..24 at ms since epoch (the phases mapped onto their hours, as director hourOfDayT) */
export function gameHourAt(now, C = LIVE_CLOCK) {
  let x = gameTAt(now, C) * GAME_DAY_MIN(C);
  for (const [, min, h0, h1] of C.game.phases) { if (x < min) return wrap24(h0 + (h1 - h0) * (x / min)); x -= min; }
  return 6;
}

/** the live's hour 0..24 at ms since epoch, by mode */
export const hourAt = (now, mode = LIVE_CLOCK.clock, C = LIVE_CLOCK) => (clockMode(mode) === 'game' ? gameHourAt(now, C) : vnHourAt(now, C));

/** the part of the day of an hour: morning 6-12, afternoon 12-17, evening 17-20, night 20-6 */
export function phaseOfHour(h, C = LIVE_CLOCK) {
  const x = wrap24(h) < 6 ? wrap24(h) + 24 : wrap24(h);
  for (const [id, [a, b]] of Object.entries(C.phaseHours)) if (x >= a && x < b) return id;
  return 'night';
}
export const phaseAt = (now, mode = LIVE_CLOCK.clock, C = LIVE_CLOCK) => phaseOfHour(hourAt(now, mode, C), C);

/** a day number that changes once a live day: real = the Vietnam date (days since 1970), game = the game day */
export function dayAt(now, mode = LIVE_CLOCK.clock, C = LIVE_CLOCK) {
  if (clockMode(mode) === 'game') return Math.floor((now - C.game.offsetMs) / (GAME_DAY_MIN(C) * 60e3));
  return Math.floor((now + C.tzOffsetMin * 60e3) / 864e5);
}

/** real minutes from hour h forward to hour `to` (across midnight if needed), by mode */
export function realMinUntil(h, to, mode = LIVE_CLOCK.clock, C = LIVE_CLOCK) {
  if (clockMode(mode) !== 'game') return wrap24(to - h) * 60;
  const of = (x) => {
    const hh = wrap24(x) < 6 ? wrap24(x) + 24 : wrap24(x);
    let m = 0;
    for (const [, min, h0, h1] of C.game.phases) { if (hh < h1) return m + (min * (hh - h0)) / (h1 - h0); m += min; }
    return m;
  };
  const d = of(to) - of(h);
  return d >= 0 ? d : d + GAME_DAY_MIN(C);
}

/** how many hours of the clock pass in `min` real minutes around hour h (real: min/60; game: by the phase's pace) */
export function hoursOfRealMin(min, h, mode = LIVE_CLOCK.clock, C = LIVE_CLOCK) {
  if (clockMode(mode) !== 'game') return min / 60;
  const p = C.game.phases.find(([id]) => id === phaseOfHour(h, C)) || C.game.phases[0];
  return (min * (p[3] - p[2])) / p[1];
}
