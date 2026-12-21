/**
 * The frame budget (perf 21/12; the Zoo's frame-budget.js): when the page's own work makes the frames late for a while, it gives up
 * what nobody sees, a step at a time, and takes it back slowly (./frame-budget-rules.js). Never Nana, the near things, the
 * resolution. With a normal load it only counts. The steps are the page's (main-v2.js): `set(true)` = give it up.
 *
 *   const budget = createFrameBudget({ steps: [{ name, set, uses? }], log })
 *   budget.note(now, workMs)   at the end of each frame    budget.state -> { level, reason, steps, ms, work }
 */
import { START, judge, upper, WINDOW_MS, SETTLE_MS, GAP_MS } from './frame-budget-rules.js';

export function createFrameBudget({ steps, log = () => {} }) {
  let st = START, last = 0, from = 0, born = null, ms = 0, work = 0, times = [], works = [], off = false;
  function level(n, why) {
    const was = st.level; if (n === was) return; st = { ...st, level: n };
    steps.forEach((s, i) => { if ((i < n) !== (i < was)) s.set(i < n); });
    log(`level ${was} -> ${n} (${why}): given up: ${steps.slice(0, n).map((s) => s.name).join(', ') || 'nothing'}`);
  }
  return {
    note(now, workMs) {
      if (born == null) born = now;
      const d = now - last; last = now;
      if (off || now - born < SETTLE_MS) { from = now; return; }
      if (d < GAP_MS) { times.push(d); works.push(workMs); }
      if (now - from < WINDOW_MS) return;
      from = now; if (times.length < 5) { times.length = works.length = 0; return; }
      ms = upper(times); work = upper(works); times.length = works.length = 0;
      const next = judge(st, { ms, work, now, uses: steps.map((s) => !s.uses || !!s.uses()) }), to = next.level;
      st = { ...next, level: st.level };
      level(to, `${ms.toFixed(0)} ms a frame, ${work.toFixed(0)} of them the page's work`);
    },
    /** (the lab) a fixed level, not judged any more; null: judged again. */
    force(n) { off = n != null; if (off) level(Math.max(0, Math.min(steps.length, n)), 'forced'); else st = { ...START, level: st.level }; },
    get state() { return { level: st.level, reason: st.reason, steps: steps.slice(0, st.level).map((s) => s.name), ms: Math.round(ms * 10) / 10, work: Math.round(work * 10) / 10 }; },
  };
}
