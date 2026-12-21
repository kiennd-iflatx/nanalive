/**
 * The frame budget's rules (pure: test/frame-budget.test.js), after the Zoo's frame-budget-rules.js (ZooOnline client/src/game:
 * the window, the 70 % frame, slow twice in a row, back after a long smooth stretch, a step that bounces waits twice as long).
 * What differs: the Zoo lowers the picture's resolution first; the live never does (quality over performance). And a frame is
 * late for two reasons here: the page's own work, or the GPU and the screen (at the live's 5116 x 2878 the page works 5 ms and
 * waits 35). Only the first can be helped by working less, so only then is something given up: slow frames AND much work.
 */
export const SLOW_MS = 36;       // 70 % of a window's frames stay under this, or it is slow (under ~28 a second)
export const WORK_MS = 20;       // … and the page itself worked this long in them: its own fault
export const EASY_MS = 13;       // the page works less than this: a step may come back (far under WORK_MS: no going to and fro)
export const WINDOW_MS = 4000;   // one judgement per window
export const SLOW_WINDOWS = 2;   // slow windows in a row before a step (8 s)
export const SEVERE_MS = 55;     // … one is enough under ~18 a second
export const UP_WINDOWS = 8;     // easy windows in a row before a step comes back (32 s)
export const UP_MAX = 64;
export const BOUNCE_MS = 30000;  // slow again this soon after a step came back: the next return waits twice as long
export const SETTLE_MS = 30000;  // the page's first seconds (models, shaders, the season) are not judged
export const GAP_MS = 1000;      // longer than this is a pause, not a slow frame

/** The value 70 % of the list stay under (the Zoo's: a few hitches do not count, a pace slipping to every other frame does). */
export function upper(list, q = 0.7) {
  if (!list.length) return 0;
  const s = list.slice().sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
}
/** Why frames are late: 'ok' | 'page' (its own work) | 'gpu' (the page waits: nothing it gives up would help). */
export const reasonOf = (ms, work) => (!(ms > SLOW_MS) ? 'ok' : work > WORK_MS ? 'page' : 'gpu');

/** The first step from `level` on that would cut something now, or -1 (the Zoo's cutAt: one that cuts nothing is jumped over). */
export function cutAt(level, uses) { for (let n = level; n < uses.length; n += 1) if (uses[n]) return n; return -1; }

export const START = Object.freeze({ level: 0, slow: 0, easy: 0, up: UP_WINDOWS, upAt: -Infinity, reason: 'ok' });
/** One window's judgement: `st` as START, `ms` / `work` its 70 % frame and work, `uses[n]`: step n + 1 would cut something. A new state. */
export function judge(st, { ms, work, now, uses }) {
  const s = { ...st, reason: reasonOf(ms, work) };
  if (s.reason === 'page') {
    s.easy = 0; s.slow += 1;
    const at = cutAt(s.level, uses);
    if (at < 0 || s.slow < (ms > SEVERE_MS ? 1 : SLOW_WINDOWS)) return s;
    if (now - s.upAt < BOUNCE_MS) s.up = Math.min(UP_MAX, s.up * 2);
    s.slow = 0; s.level = at + 1;
    return s;
  }
  s.slow = 0;
  if (!s.level || !(work < EASY_MS)) { s.easy = 0; return s; }
  if ((s.easy += 1) >= s.up) { s.easy = 0; s.level -= 1; s.upAt = now; }
  return s;
}
