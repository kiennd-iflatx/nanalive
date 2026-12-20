// (lively-1, owner 20/12: "random, not fixed") the day's flavour: each live day (from 5:00 real Vietnam time to the next
// 5:00) gets one flavour of bt-live.json flavours.list, drawn from the date (the same day always gets the same flavour, the
// days after it a different one, never the same two days running). A flavour shifts the job weights (weights: {tree or
// job id: factor}) and lets in its own jobs (bt-jobs.json entries with flavour:<id>). In the morning she says what kind of
// day it is (its line: a bank key), once. Also the weather's weights (bt-live.json weatherWeights: sun / rain / fog / wind /
// snow -> {tree or job id or "outdoor": factor}). No model call.
const DAY0 = 5; // the live day starts at 5:00 (the layer's trackDay)

/** the live day's date 'YYYY-MM-DD' (Vietnam time, a day from 5:00 to 5:00) */
export const liveDate = (ms) => new Date(ms + (7 - DAY0) * 3600e3).toISOString().slice(0, 10);
// a small string hash (FNV-1a): the same date, the same number
export function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h; }

export class Flavours {
  constructor(live) {
    this.live = live; this.L = live.L;
    this.S = live.data.flavours || { list: [] };
    this.W = live.data.weatherWeights || {};
    this.cache = null;
  }

  /** the flavour of the live day at ms (null: a plain day) */
  of(ms) {
    const list = this.S.list || [];
    if (!list.length) return null;
    const date = liveDate(ms);
    if (this.cache?.date === date) return this.cache.f;
    const raw = (d) => { const n = hash(`${this.S.salt || 'nana'}:${d}`); return (n % 1000) / 1000 < (this.S.plainChance ?? 0) ? -1 : (n >>> 10) % list.length; };
    const dayBefore = (d) => new Date(Date.parse(`${d}T00:00:00Z`) - 864e5).toISOString().slice(0, 10);
    // never the same flavour two days running (the day before as it was itself chosen, a week back at most)
    const pick = (d, depth) => {
      const r = raw(d);
      if (r < 0 || depth <= 0 || list.length < 2) return r;
      return r === pick(dayBefore(d), depth - 1) ? (r + 1 + (hash(d) % (list.length - 1))) % list.length : r;
    };
    const i = pick(date, 7);
    const f = i >= 0 ? list[i] : null;
    this.cache = { date, f };
    return f;
  }

  today() { return this.of(this.L.now()); }
  is(id) { return this.today()?.id === id; }

  /** a job's factor from today's flavour (its id first, then its tree) */
  weight(j) {
    const w = this.today()?.weights;
    if (!w) return 1;
    const x = w[j.id] ?? w[j.tree];
    return typeof x === 'number' ? x : 1;
  }

  /** a job's factor from the weather now ({sunny, rain, snow, fog, wind}: the layer's own reading) */
  weatherWeight(j, now) {
    let k = 1;
    for (const [cond, w] of Object.entries(this.W)) {
      if (cond.startsWith('_') || !now[cond === 'sun' ? 'sunny' : cond]) continue;
      const x = w[j.id] ?? w[j.tree] ?? (j.outdoor && !j.rainGear ? w.outdoor : undefined);
      if (typeof x === 'number') k *= x;
    }
    return k;
  }

  // once a live day, in the morning, when her hands are free between two jobs or at the start of one: what kind of day it is
  step(now) {
    const L = this.L; const f = this.today();
    if (!f?.line || L.asleep() || !L.job) return;
    const h = L.hour();
    const [a, b] = this.S.sayHours || [6.5, 11];
    if (h < a || h >= b || /^(wake|wake-night|sleep|bedtime)$/.test(L.job.tree)) return;
    const m = L.b.memory.meta;
    const date = liveDate(now);
    if (m.liveFlavour === date) return;
    const line = L.pickLine(L.lines(f.line), { kind: 'event' });
    if (!line) { m.liveFlavour = date; return; }
    if (L.say(line, { kind: 'event' })) { m.liveFlavour = date; L.b.memory.save(); L.journal(now, { kind: 'flavour', flavour: f.id }); }
  }
}
