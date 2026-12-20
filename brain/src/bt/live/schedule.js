// The fixed daily schedule viewers can learn (live content 4) + the bedtime story + the morning summary of the projects
// (live content 6). Pins are DATA (bt-live.json schedule.pins): at game hour `at` the pinned job starts (the animals at 7:00
// and 17:00, the diary in the evening, the story at 21:00), once a game day, as soon as her hands are free (never over a
// viewer's job, a meal, waking or sleeping); the line of the pin tells the time. The stories are DATA (bt-stories.json):
// one a night, 3-5 lines, said one by one by the story job (trees/story.json) through the dynamic key story.line.
// (owner 20/12) The funny stories (bt-stories-fun.json) are told by the job story-fun (trees/story-fun.json, same key
// story.line): once in the daytime (its pin) and when a viewer asks ("kể chuyện đi", "tell me a story": bt-live.json
// stories.ask), as soon as her hands are free. Bedtime stays a gentle one. Each set has its own rotation in memory
// (meta.liveStoryDone, meta.liveFunDone): a story is not told again until all of its set have been told. No model call.
import fs from 'node:fs';
import path from 'node:path';
import { plain } from '../replies.js';

const STORY_JOBS = new Set(['story', 'story-fun']);
const inH = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);

export class Schedule {
  constructor(live) {
    this.live = live; this.L = live.L; this.S = live.data.schedule;
    this.stories = JSON.parse(fs.readFileSync(path.resolve(live.base, live.S.storiesFile), 'utf8')).stories;
    const funFile = path.resolve(live.base, live.S.funStoriesFile || 'bt-stories-fun.json');
    this.fun = fs.existsSync(funFile) ? JSON.parse(fs.readFileSync(funFile, 'utf8')).stories : [];
    this.A = { ask: [], notIf: [], askGapMin: 6, waitMin: 10, lateHour: 20.5, ...(live.data.stories || {}) };
    this.cur = null; // the story being told: { story, i, job }
    this.want = null; // a viewer's ask for a funny story, waiting for her hands: { who, at }
    this.lastAskAt = -Infinity;
    this.progressDay = null;
  }

  step(now) {
    const L = this.L; const m = L.b.memory.meta;
    const id = L.job?.id;
    if (this.cur && this.cur.job !== id) this.endStory();
    if (STORY_JOBS.has(id) && !this.cur) this.pickStory(id);
    if (this.want) this.tryLaunch(now);
    this.pins(now, m);
    this.morningProgress(now);
  }

  pins(now, m) {
    const L = this.L; const h = L.hour();
    if (L.asleep() || L.crisis()) return;
    if (m.livePin?.day !== L.gameDay) m.livePin = { day: L.gameDay, jobs: [] };
    for (const pin of this.S.pins || []) {
      const pid = pin.id || pin.job; // (interaction-first: the same job pinned twice a day carries its own id)
      if (m.livePin.jobs.includes(pid) || !inH(h, pin.at, pin.until)) continue;
      if (pin.dayMod && L.gameDay % pin.dayMod[0] !== pin.dayMod[1]) continue; // (alternating days: the animals morning / evening)
      if (pin.needs === 'memorable' && !this.live.memorable()) continue;   // (the diary: only a day with something to write)
      const entry = L.jobs.find((j) => j.id === pin.job);
      if (!entry || (!pin.id && L.doneToday(pin.job)) || !L.requestFits(entry)) continue;
      const line = pin.line ? L.pickLine(pin.line, { kind: 'own' }) : null;
      if (this.live.launch(pin.job, { why: 'lịch cố định', open: line })) { m.livePin.jobs.push(pid); L.b.memory.save(); L.journal(now, { kind: 'pin', job: pin.job }); }
      return; // one at a time
    }
  }

  // the story of now: the one of its set not told for the longest (memory meta.liveStoryDone / liveFunDone = ids in the
  // order told); job story = tonight's gentle one, story-fun = a funny one
  pickStory(job = 'story') {
    const m = this.L.b.memory.meta;
    const fun = job === 'story-fun' && this.fun.length;
    const kind = fun ? this.L.job?.topic : null; // (interaction-first: a poll chose the kind: folk / sky / sea / home)
    const all = fun ? this.fun : this.stories; const key = fun ? 'liveFunDone' : 'liveStoryDone';
    const set = kind && all.some((s) => s.kind === kind) ? all.filter((s) => s.kind === kind) : all;
    const told = m[key] || [];
    const rank = (s) => { const i = told.lastIndexOf(s.id); return i < 0 ? -1 : i; };
    const sorted = [...set].sort((a, b) => rank(a) - rank(b));
    const pool = sorted.filter((s) => rank(s) === rank(sorted[0]));
    this.cur = { story: pool[Math.floor(this.L.rand() * pool.length) % pool.length], i: 0, job };
    m[key] = [...told.filter((x) => x !== this.cur.story.id), this.cur.story.id].slice(-Math.max(40, set.length));
    this.L.b.memory.save();
    this.L.journal(this.L.now(), { kind: 'story', id: this.cur.story.id, fun: !!fun });
  }

  // (owner 20/12) a viewer asks for a story -> true when it was one (and answered): a funny one as soon as her hands are free
  onAsk(who, text, now) {
    const p = ` ${plain(text).replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `; // ("story time!", "i'll tell" -> "ill tell")
    if (!this.A.ask.some((k) => p.includes(` ${k} `)) || this.A.notIf.some((k) => p.includes(` ${k} `))) return false;
    return this.request(who, now);
  }
  /** (brain intent) a funny story asked (the words already understood) -> true (answered) */
  request(who, now) {
    const L = this.L;
    const say = (key) => L.say(L.pickLine(key, { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    if (STORY_JOBS.has(L.job?.id) || this.want) { say('story.fun.already'); return true; }
    // (interaction-first) only her bedtime and the hour of the bedtime story say "later": she is awake the rest of the night
    if (L.bedTime() || inH(L.hour(), this.A.lateHour, this.A.lateUntil ?? 22)) { say('story.fun.lateNight'); return true; }
    if (now - this.lastAskAt < this.A.askGapMin * 60e3 || L.crisis()) { say('story.fun.later'); return true; }
    this.lastAskAt = now;
    this.want = { who, at: now };
    say('story.fun.ack');
    L.light({ op: 'face', name: 'happy', sec: 4 });
    L.journal(now, { kind: 'story_ask', who });
    this.tryLaunch(now);
    return true;
  }

  tryLaunch(now) {
    const L = this.L; const w = this.want;
    if (now - w.at > this.A.waitMin * 60e3 || L.asleep() || L.bedTime()) { this.want = null; return; } // (not possible for waitMin: dropped)
    if (L.job?.id === 'story-fun' || this.live.study.active() || this.live.polls.isOn()) return;
    if (this.live.launch('story-fun', { why: `${w.who} nhờ kể chuyện` })) this.want = null;
  }

  endStory() { this.cur = null; }

  /** the dynamic bank key story.line: the next line of tonight's story ([] once told: she reads quietly) */
  storyLine() {
    if (!this.cur && STORY_JOBS.has(this.L.job?.id)) this.pickStory(this.L.job.id);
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
