// The brain's side of the live clock. The ONE source is app/src/live-clock.js (data + the flag real | game); this file
// only keeps the mode the brain runs on (config.json `clock`, env NANA_CLOCK; default real Vietnam time) and the helpers
// the layer uses. The hour itself comes from the page's state report (state.hour), which reads the same module.
// Also the script's four parts of the day (docs/NANA-SCRIPT.md §2.1), which a job must not cross.
import { LIVE_CLOCK, clockMode, hourAt, realMinUntil as minUntil, hoursOfRealMin as hoursOf, vnHourAt } from '../../../app/src/live-clock.js';

export { LIVE_CLOCK, vnHourAt };
let MODE = clockMode(process.env.NANA_CLOCK);
/** the mode the brain runs on ('real' | 'game'); set once by the Brain from its config */
export function setClockMode(flag) { MODE = clockMode(flag ?? process.env.NANA_CLOCK); return MODE; }
export const getClockMode = () => MODE;
/** the live hour at ms since epoch (before the page's first state report) */
export const clockHourAt = (now) => hourAt(now, MODE);

// The game clock as the old sims used it: the game hour at ms real time after a game 6:00.
export const PHASES = LIVE_CLOCK.game.phases.map(([, min, h0, h1]) => [min, h0, h1]);
const DAY_MIN = PHASES.reduce((s, p) => s + p[0], 0);
export function gameHourAt(ms) {
  let x = (((ms / 60e3) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  for (const [min, h0, h1] of PHASES) { if (x < min) return (h0 + (h1 - h0) * (x / min)) % 24; x -= min; }
  return 6;
}

/** Real minutes from hour h forward to hour `to` (across midnight if needed), on the brain's clock. */
export const realMinUntil = (h, to) => minUntil(h, to, MODE);
/** The clock hours that `min` real minutes make around hour h. */
export const hoursOfRealMin = (min, h) => hoursOf(min, h, MODE);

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
