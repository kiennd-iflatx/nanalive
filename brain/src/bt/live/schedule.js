// The fixed daily schedule viewers can learn (live content 4) + the bedtime story + the morning summary of the projects
// (live content 6). Pins are DATA (bt-live.json schedule.pins): at game hour `at` the pinned job starts (the animals at 7:00
// and 17:00, the diary in the evening, the story at 21:00), once a game day, as soon as her hands are free (never over a
// viewer's job, a meal, waking or sleeping); the line of the pin tells the time. The stories are DATA (bt-stories.json):
// one a night, 3-5 lines, said one by one by the story job (trees/story.json) through the dynamic key story.line.
// No model call.
import fs from 'node:fs';
import path from 'node:path';

const inH = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);

export class Schedule {
  constructor(live) {
    this.live = live; this.L = live.L; this.S = live.data.schedule;
    this.stories = JSON.parse(fs.readFileSync(path.resolve(live.base, live.S.storiesFile), 'utf8')).stories;
    this.cur = null; // the story being told: { story, i }
    this.progressDay = null;
  }

  step(now) {
    const L = this.L; const m = L.b.memory.meta;
    if (L.job?.id === 'story' && !this.cur) this.pickStory();
    else if (L.job?.id !== 'story' && this.cur) this.endStory();
    this.pins(now, m);
    this.morningProgress(now);
  }

  pins(now, m) {
    const L = this.L; const h = L.hour();
    if (L.asleep() || L.crisis()) return;
    if (m.livePin?.day !== L.gameDay) m.livePin = { day: L.gameDay, jobs: [] };
    for (const pin of this.S.pins || []) {
      if (m.livePin.jobs.includes(pin.job) || !inH(h, pin.at, pin.until)) continue;
      if (pin.dayMod && L.gameDay % pin.dayMod[0] !== pin.dayMod[1]) continue; // (alternating days: the animals morning / evening)
      if (pin.needs === 'memorable' && !this.live.memorable()) continue;   // (the diary: only a day with something to write)
      const entry = L.jobs.find((j) => j.id === pin.job);
      if (!entry || L.doneToday(pin.job) || !L.requestFits(entry)) continue;
      const line = pin.line ? L.pickLine(pin.line, { kind: 'own' }) : null;
      if (this.live.launch(pin.job, { why: 'lịch cố định', open: line })) { m.livePin.jobs.push(pin.job); L.b.memory.save(); L.journal(now, { kind: 'pin', job: pin.job }); }
      return; // one at a time
    }
  }

  // the story of tonight: the one not told for the longest (memory meta.liveStoryDone = ids in the order told)
  pickStory() {
    const m = this.L.b.memory.meta;
    const told = m.liveStoryDone || [];
    const rank = (s) => { const i = told.lastIndexOf(s.id); return i < 0 ? -1 : i; };
    const sorted = [...this.stories].sort((a, b) => rank(a) - rank(b));
    const pool = sorted.filter((s) => rank(s) === rank(sorted[0]));
    this.cur = { story: pool[Math.floor(this.L.rand() * pool.length) % pool.length], i: 0 };
    m.liveStoryDone = [...told.filter((x) => x !== this.cur.story.id), this.cur.story.id].slice(-40);
    this.L.b.memory.save();
    this.L.journal(this.L.now(), { kind: 'story', id: this.cur.story.id });
  }

  endStory() { this.cur = null; }

  /** the dynamic bank key story.line: the next line of tonight's story ([] once told: she reads quietly) */
  storyLine() {
    if (!this.cur && this.L.job?.id === 'story') this.pickStory();
    if (!this.cur) return null;
    const l = this.cur.story.lines[this.cur.i++];
    return l ? [l] : [];
  }

  // live content 6: in the morning (once a game day) one line on the project she is in: "Luống hoa tới ngày 3/5 …"
  morningProgress(now) {
    const L = this.L; const P = this.live.data.progress; const h = L.hour();
    if (this.progressDay === L.gameDay || L.asleep() || !L.job || h < P.hours[0] || h >= P.hours[1]) return;
    const act = (L.projectDefs?.projects || []).map((p) => ({ p, st: L.projectState(p.id) })).filter(({ p, st }) => st.finished == null && st.done > 0 && st.done < p.days.length);
    this.progressDay = L.gameDay;
    if (!act.length) return;
    const { p, st } = act[Math.floor(L.rand() * act.length) % act.length];
    const next = p.days[st.done];
    const line = L.pickLine('project.summary', { vars: { title: p.title.toLowerCase(), day: String(st.done), days: String(p.days.length), step: String(next?.text || 'tiếp tục').toLowerCase() }, kind: 'event' });
    if (line) L.say(line, { kind: 'event' });
    L.journal(now, { kind: 'progress_line', project: p.id, day: st.done });
  }
}
