// Study with Nana (live content 1): a pomodoro the brain runs. A session = `rounds` x (focusMin focus + breakMin break);
// it starts at the game-hour windows of bt-live.json study.sessions (once each game day) or when a viewer asks ("học cùng
// Nana", "pomodoro", "study with me"); the job is trees/study.json (jobs: id study). The page is told by the `study` command
// ({phase, endsAt, round, rounds}; phase off = over). During focus chat goes the usual way too (interaction-first: chat beats
// every job; study.busyAnswers false = the old one short line study.busy and nothing else). A meal / bedtime does not cut a round: it ends the
// session at the next break (an anchor due) or at once (bedtime).
import { plain } from '../replies.js';

export class Study {
  constructor(live) { this.live = live; this.L = live.L; this.S = live.data.study; this.st = null; this.want = null; this.lastBeat = null; this.lastAskAt = -Infinity; this.lastBusyAt = -Infinity; }

  get cfg() { return this.S; }
  active() { return !!this.st; }
  isFocus() { return this.st?.phase === 'focus'; }
  vars() { const s = this.st || {}; return { focus: String(this.S.focusMin), break: String(this.S.breakMin), round: String(s.round || 1), rounds: String(this.S.rounds) }; }

  // a viewer's ask -> true when it was one (and answered)
  onAsk(who, text, now) {
    const p = plain(text);
    if (!this.S.ask.some((k) => p.includes(k))) return false;
    return this.request(who, now);
  }
  /** (brain intent) a study session asked -> true (answered) */
  request(who, now) {
    const L = this.L;
    const v = { who, ...this.vars() };
    const say = (key) => L.say(L.pickLine(key, { vars: v, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    if (this.st || this.want) { say('study.already'); return true; }
    if (L.bedTime() || L.hour() >= 21) { say('study.lateNight'); return true; }
    if (now - this.lastAskAt < this.S.askGapMin * 60e3 || L.crisis()) { say('study.later'); return true; }
    this.lastAskAt = now;
    this.want = { why: 'request', who, at: now };
    say('study.ack');
    L.light({ op: 'face', name: 'happy', sec: 4 });
    return true;
  }

  // during focus every chat line gets one short line, at most every busyGapSec; true = the line was taken
  // (interaction-first §4, owner 20/12: chat beats every job) unless bt-live.json study.busyAnswers is false, the line goes the
  // usual way: she answers while she studies (a quiet answer, the pen goes on)
  onChatBusy(who, now) {
    if (!this.isFocus() || this.S.busyAnswers !== false) return false;
    if (now - this.lastBusyAt >= this.S.busyGapSec * 1000) {
      this.lastBusyAt = now;
      const L = this.L;
      L.say(L.pickLine('study.busy', { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 1, who });
    }
    return true;
  }

  beat() {
    const list = this.S.beats[this.st?.phase === 'break' ? 'break' : 'focus'] || [];
    const pool = list.filter((b) => b.text !== this.lastBeat);
    const b = (pool.length ? pool : list)[Math.floor(this.L.rand() * (pool.length || list.length)) % (pool.length || list.length || 1)];
    this.lastBeat = b?.text || null;
    return b || null;
  }

  send(now) {
    const s = this.st;
    this.live.send(s ? { op: 'study', phase: s.phase, endsAt: s.endsAt, round: s.round, rounds: this.S.rounds } : { op: 'study', phase: 'off' });
    void now;
  }

  onHello(now) { this.send(now); } // (no session: 'off', a panel of the brain before a restart goes)

  step(now) {
    const L = this.L; const S = this.S;
    if (!this.st) {
      if (!this.want) this.schedule(now);
      if (this.want) this.tryLaunch(now);
      if (L.job?.id === 'study' && !L.job.wrap) this.begin(now);
      return;
    }
    const j = L.job;
    if (!j || j.id !== 'study' || j.wrap || L.asleep() || L.crisis() || L.bedTime()) { this.finish(now, false); return; }
    if (now < this.st.endsAt) return;
    if (this.st.phase === 'focus') {
      if (this.st.round >= S.rounds || L.anchorDue(L.hour(), L.lateH())) { this.finish(now, true); return; }
      this.st = { ...this.st, phase: 'break', endsAt: now + S.breakMin * 60e3 };
      this.send(now);
      L.say(L.pickLine('study.break', { vars: this.vars(), kind: 'event' }), { kind: 'event' });
    } else {
      this.st = { ...this.st, phase: 'focus', round: this.st.round + 1, endsAt: now + S.focusMin * 60e3 };
      this.send(now);
      L.say(L.pickLine('study.back', { vars: this.vars(), kind: 'event' }), { kind: 'event' });
    }
  }

  // the scheduled sessions: REAL Vietnam time (UTC+7, bt-live.json study.times "HH:MM"), each time once a real day, within
  // lateMin after it (kept in memory: a restart does not repeat it). The game's day and night go on meanwhile.
  schedule(now) {
    const L = this.L; const m = L.b.memory.meta;
    const vn = new Date(now + 7 * 3600e3);
    const min = vn.getUTCHours() * 60 + vn.getUTCMinutes(); const day = vn.toISOString().slice(0, 10);
    m.liveStudy = m.liveStudy || { done: [] };
    const t = (this.S.times || []).find((x) => { const [hh, mm] = x.split(':').map(Number); const at = hh * 60 + mm; return min >= at && min < at + this.S.lateMin && !m.liveStudy.done.includes(`${day} ${x}`); });
    if (!t || L.asleep()) return;
    m.liveStudy.done = [...m.liveStudy.done, `${day} ${t}`].slice(-12);
    this.want = { why: 'schedule', at: now };
    L.b.memory.save();
  }

  tryLaunch(now) {
    const L = this.L;
    if (now - this.want.at > this.S.waitMin * 60e3) { this.want = null; return; } // not possible for waitMin minutes: dropped
    if (L.job?.id === 'study' || this.live.polls.isOn()) return; // (a poll's winner is done first)
    if (this.live.launch('study', { why: this.want.why === 'request' ? `${this.want.who} nhờ` : 'lịch học', open: null })) this.want.launched = true;
  }

  begin(now) {
    const L = this.L;
    const who = this.want?.who;
    this.want = null;
    this.st = { phase: 'focus', round: 1, endsAt: now + this.S.focusMin * 60e3, startedAt: now, who: who || null };
    this.send(now);
    L.say(L.pickLine('study.open', { vars: this.vars(), kind: 'event' }), { kind: 'event' });
    L.journal(now, { kind: 'study_start', who: who || 'schedule' });
  }

  finish(now, done) {
    const L = this.L;
    const rounds = this.st.round;
    this.st = null;
    this.send(now);
    if (L.job?.id === 'study') L.job.wrap = 'study';
    if (done) L.say(L.pickLine('study.end', { vars: { ...this.vars(), rounds: String(rounds) }, kind: 'event' }), { kind: 'event' });
    L.journal(now, { kind: 'study_end', rounds, done });
  }
}
