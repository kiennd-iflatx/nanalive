// Holidays (live content 5): the real date decides (bt-live.json holidays: 'MM-DD' from/to, or dates:[{from, to}] with the
// year for a lunar one such as Tet; enabled:false keeps one switched off until its lines and jobs are ready). While one is
// on: its jobs (bt-jobs.json entries with holiday:<id>) enter the choice, and once a real day she greets the viewers
// (the bank key `greet` of the holiday). Christmas 20-26/12. No model call.
// the REAL date in Vietnam (UTC+7), whatever the machine's time zone
const vn = (ms) => new Date(ms + 7 * 3600e3);
const md = (d) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
const ymd = (d) => `${d.getUTCFullYear()}-${md(d)}`;

export class Holidays {
  constructor(live) { this.live = live; this.L = live.L; this.list = live.data.holidays || []; }

  inRange(def, d) {
    if (def.enabled === false) return false;
    if (Array.isArray(def.dates) && def.dates.length) { const t = ymd(d); return def.dates.some((x) => t >= x.from && t <= x.to); }
    if (!def.from || !def.to) return false;
    const t = md(d);
    return def.from <= def.to ? t >= def.from && t <= def.to : t >= def.from || t <= def.to;
  }

  active() { const d = vn(this.L.now()); return this.list.filter((h) => this.inRange(h, d)); }
  on(id) { return this.active().some((h) => h.id === id); }

  step(now) {
    const L = this.L; const h = L.hour();
    if (L.asleep() || !L.job) return;
    for (const def of this.active()) {
      if (!def.greet || h < def.greetHours[0] || h >= def.greetHours[1]) continue;
      const m = L.b.memory.meta; m.liveHoliday = m.liveHoliday || {};
      const day = ymd(vn(now));
      if (m.liveHoliday[def.id] === day) continue;
      const line = L.pickLine(def.greet, { kind: 'event' });
      if (!line) { m.liveHoliday[def.id] = day; continue; }
      if (L.say(line, { kind: 'event' })) { m.liveHoliday[def.id] = day; L.b.memory.save(); L.director.sticker('happy', now); L.journal(now, { kind: 'holiday_greet', holiday: def.id }); }
      return;
    }
  }
}
