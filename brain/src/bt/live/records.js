// Records (owner 20/12): running counters viewers follow day after day ("12 days and this rod has caught zero fish!").
// The records are DATA (bt-records.json): id, words (vi + en), kind, milestones, lines. The values live in
// data/memory/records.json (kept across restarts). The API other features call (a hook is one line):
//   inc(id, n = 1)        a count: polls run, stories told, cat-vs-dog squabbles, hen-pick guesses
//   add(id, name)         a distinct count: viewers greeted (all time)
//   peak(id, n)           the highest value seen (kind max): the most visitors at once
//   streakDay(id, hit)    a streak of game days: hit = one more day (the rod caught nothing), false = back to 0
//   reset(id)             the event that ends a streak (a fish was caught)
// Crossing a milestone queues one line (said when she may speak: never asleep, never over a viewer's answer); a streak
// that beats its best says so. Now and then (rare, data) she mentions one record in her own quiet job. No model call.
import fs from 'node:fs';
import path from 'node:path';
import { readJson, writeJson } from '../../util.js';
import { pairEn } from '../../i18n.js';

const fill = (s, v) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x)), String(s));

export class Records {
  /** live: the Live module (its layer L); file / defs: tests may give their own */
  constructor(live, { file = null, defs = null } = {}) {
    this.live = live; this.L = live?.L || null;
    const base = live?.base || null;
    this.D = defs || JSON.parse(fs.readFileSync(path.resolve(base, live?.S?.recordsFile || 'bt-records.json'), 'utf8'));
    this.defs = new Map((this.D.records || []).map((r) => [r.id, r]));
    this.file = file || (this.L?.b?.memory?.dir ? path.join(this.L.b.memory.dir, 'records.json') : null);
    this.v = (this.file && readJson(this.file, null)) || {};
    this.queue = [];             // lines waiting to be said: { id, vi, en }
    this.lastMentionAt = null;
    this.touched = new Map();    // id -> ms of the last change (the diary cites the freshest)
  }

  /** (donate) a record of donations (def.donate) is silent while the master flag is off; its numbers stay */
  hidden(id) { return !!this.def(id)?.donate && !!this.live?.donateOn && !this.live.donateOn(); }
  def(id) { return this.defs.get(id) || null; }
  rec(id) { return (this.v[id] ||= { n: 0, best: 0, said: [] }); }
  value(id) { const r = this.v[id]; const d = this.def(id); if (!r || !d) return 0; return d.kind === 'distinct' ? (r.names?.length || 0) : r.n || 0; }
  save() { if (this.file) writeJson(this.file, this.v); }

  inc(id, n = 1) {
    const d = this.def(id); if (!d || d.kind !== 'count' || !(n > 0)) return this.value(id);
    const r = this.rec(id); const before = r.n; r.n += n;
    this.after(id, before, r.n);
    return r.n;
  }

  add(id, name) {
    const d = this.def(id); if (!d || d.kind !== 'distinct') return this.value(id);
    const k = String(name || '').trim().toLowerCase();
    if (!k || k === 'bạn' || k === 'ai đó' || k === 'mọi người') return this.value(id);
    const r = this.rec(id); r.names ||= [];
    if (r.names.includes(k)) return r.names.length;
    const before = r.names.length; r.names.push(k);
    if (r.names.length > 20000) r.names = r.names.slice(-20000);
    this.after(id, before, r.names.length);
    return r.names.length;
  }

  /** (donate) a total per name (kind 'total': the top fan by VND): name's total += n */
  addTotal(id, name, n) {
    const d = this.def(id); if (!d || d.kind !== 'total' || !(n > 0)) return 0;
    const k = String(name || '').trim().toLowerCase();
    if (!k || k === 'bạn' || k === 'ai đó') return 0;
    const r = this.rec(id); r.totals ||= {}; r.display ||= {};
    r.totals[k] = (r.totals[k] || 0) + n; r.display[k] = String(name).trim();
    const before = r.n || 0; r.n = Object.values(r.totals).reduce((a, b) => a + b, 0);
    this.after(id, before, r.n);
    return r.totals[k];
  }
  /** the name with the biggest total: {name (lower case), display, total} or null */
  top(id) {
    const r = this.v[id]; if (!r?.totals) return null;
    const [name, total] = Object.entries(r.totals).sort((a, b) => b[1] - a[1])[0] || [];
    return name ? { name, display: r.display?.[name] || name, total } : null;
  }

  /** (visitors wave 1) the highest value seen (kind 'max': the most visitors at once): kept when n beats it */
  peak(id, n) {
    const d = this.def(id); if (!d || d.kind !== 'max' || !(n > 0)) return this.value(id);
    const r = this.rec(id); const before = r.n || 0;
    if (n <= before) return before;
    r.n = n; r.best = n;
    this.after(id, before, n);
    return n;
  }

  /** a streak: one more game day (hit) or back to 0 */
  streakDay(id, hit = true) {
    const d = this.def(id); if (!d || d.kind !== 'streak') return this.value(id);
    if (!hit) return this.reset(id);
    const r = this.rec(id); const before = r.n; r.n += 1;
    const beat = r.n > (r.best || 0) && (r.best || 0) > 0;
    r.best = Math.max(r.best || 0, r.n);
    this.after(id, before, r.n, { beat });
    return r.n;
  }

  reset(id) {
    const d = this.def(id); if (!d) return 0;
    const r = this.rec(id);
    if (d.kind === 'streak') { r.n = 0; r.said = []; } // (a new streak says its milestones again)
    this.save();
    return 0;
  }

  // a milestone crossed (or a streak's best beaten): one line in the queue
  after(id, before, now, { beat = false } = {}) {
    const d = this.def(id); const r = this.rec(id);
    this.touched.set(id, this.L ? this.L.now() : Date.now());
    const crossed = (d.milestones || []).filter((m) => before < m && now >= m && !(r.said || []).includes(m));
    if (crossed.length && !this.hidden(id)) {
      r.said = [...(r.said || []), ...crossed].slice(-40);
      const key = d.kind === 'streak' && beat ? 'streakBest' : 'milestone';
      const own = d.lines?.milestone;
      this.queueLine(id, (key === 'milestone' && own) || this.D.lines?.[key] || this.D.lines?.milestone || [], now);
    }
    this.save();
  }

  /** a line of a record ({vi, en}, filled): for the queue, the mention, the diary */
  line(id, list, n = this.value(id)) {
    const d = this.def(id); if (!d || !list?.length) return null;
    const rnd = this.L ? this.L.rand() : Math.random();
    const t = list[Math.floor(rnd * list.length) % list.length];
    const v = { n, label: d.vi, labelEn: d.en };
    return { id, vi: fill(t.vi, v), en: fill(t.en, v) };
  }

  queueLine(id, list, n) { const l = this.line(id, list, n); if (l) { this.queue.push(l); if (this.queue.length > 4) this.queue.shift(); } }

  // ---------- the hooks of what already happens (the layer's journal: live/index.js noteJournal) ----------
  onJournal(e) {
    if (!e) return;
    if (e.kind === 'poll_end') this.inc('polls');
    else if (e.kind === 'story') this.inc('stories');
    else if (e.kind === 'greet') for (const n of e.who || []) this.add('viewersGreeted', n);
    else if (e.kind === 'viewer_back') this.add('viewersGreeted', e.who);
    else if (e.kind === 'job_end' && /^fish/.test(String(e.job || '')) && e.result !== 'failed' && this.L) { (this.v._days ||= {}).fished = this.L.gameDay; this.save(); }
  }
  /** a fish was caught (the hook for a catch event, when the fishing gets one): the streak of empty days ends */
  catchFish() { if (this.L) (this.v._days ||= {}).caught = this.L.gameDay; return this.reset('fishNoCatch'); }

  // a new game day: yesterday she fished and caught nothing -> the streak goes on
  dayTurn() {
    const L = this.L; const d = (this.v._days ||= {});
    if (d.last == null) { d.last = L.gameDay; this.save(); return; }
    if (d.last === L.gameDay) return;
    if (d.fished === d.last && d.caught !== d.last) this.streakDay('fishNoCatch', true);
    d.last = L.gameDay; this.save();
  }

  /** say a queued line when she may (an event line: the budget of the layer decides; kept for a later try otherwise) */
  step(now) {
    const L = this.L; if (!L) return;
    this.dayTurn();
    if (this.queue.length && !L.asleep() && !L.crisis()) {
      const l = this.queue[0];
      if (L.say(pairEn(l.vi, l.en), { kind: 'event', en: l.en })) { this.queue.shift(); L.journal(now, { kind: 'record_line', id: l.id }); }
    }
    this.mention(now);
  }

  // now and then, in her own quiet job: one record worth telling (its value ≥ mentionMin)
  mention(now) {
    const L = this.L; const D = this.D;
    if (this.lastMentionAt == null) { this.lastMentionAt = now; return; }
    if (now - this.lastMentionAt < (D.mentionEveryMin || 70) * 60e3) return;
    const h = L.hour(); const [a, b] = D.mentionHours || [8, 20];
    if (L.asleep() || h < a || h >= b || !L.job || L.job.requestedBy || L.job.source === 'live' || this.queue.length) return;
    this.lastMentionAt = now;
    if (L.rand() >= (D.mentionChance ?? 0.5)) return;
    const pool = [...this.defs.values()].filter((d) => this.value(d.id) >= (d.mentionMin || 1) && !this.hidden(d.id));
    if (!pool.length) return;
    const d = pool[Math.floor(L.rand() * pool.length) % pool.length];
    const l = this.line(d.id, D.lines?.mention);
    if (l && L.say(pairEn(l.vi, l.en), { kind: 'own', en: l.en })) L.journal(now, { kind: 'record_mention', id: d.id, n: this.value(d.id) });
  }

  /** the record for the diary: the freshest one changed since `since` (ms), else none */
  cite(since) {
    const fresh = [...this.touched].filter(([id, t]) => t >= since && !this.hidden(id) && this.value(id) >= (this.def(id).mentionMin || 1)).sort((x, y) => y[1] - x[1]);
    if (!fresh.length) return null;
    return this.line(fresh[0][0], this.D.lines?.diary);
  }
}
