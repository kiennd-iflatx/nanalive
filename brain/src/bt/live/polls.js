// Polls (live content 3): Nana asks the chat a 2-3 option question, counts the votes for a few real minutes, announces the
// winner and DOES it (the winner's job starts: cook it, plant it, play it). The questions are DATA (bt-live.json polls.items),
// the words are the bank's (poll.*). A vote is a number (1 2 3 or a b c) or the option's own words, one per viewer (the
// last one counts). The page is told by `poll` {question, options, endsAt, votes} (every change, ≥ 2 s apart) and
// {off:true}. Also used by the animal names (several names for one animal). No model call.
import { plain } from '../replies.js';
import { en as toEn } from '../../i18n.js';

export const QUEUED_LINE = 'Xong việc này Nana làm liền nha!';
export const QUEUED_EN = 'As soon as I finish this, I\'ll do it!';
const LETTERS = ['a', 'b', 'c', 'd'];

export class Polls {
  constructor(live) { this.live = live; this.L = live.L; this.S = live.data.polls; this.active = null; this.lastAskAt = -Infinity; this.lastStartAt = -Infinity; this.dirty = false; this.sentAt = -Infinity; this.pending = null; }

  isOn() { return !!this.active; }

  /** question (already filled), options [{label, ...}], onWin(option), lead: say the question; -> true when started */
  start({ question, questionEn = null, options, onWin, durationMin = this.S.durationMin, source = 'code' }, now) {
    if (this.active || !options || options.length < 2) return false;
    const opts = options.slice(0, 4);
    this.active = { question, questionEn: questionEn || toEn(question), options: opts, votes: new Map(), endsAt: now + durationMin * 60e3, onWin, source };
    this.lastStartAt = now;
    this.live.L.b.memory.meta.livePollAt = now;
    const hint = opts.length === 2 ? ' Gõ 1 hoặc 2 nha!' : ` Gõ ${opts.map((_, i) => i + 1).slice(0, -1).join(', ')} hay ${opts.length} nha!`;
    const text = (question + hint).length <= this.L.cfg.limits.sayMaxChars ? question + hint : question;
    const qEn = this.active.questionEn; const hintEn = opts.length === 2 ? ' Type 1 or 2!' : ` Type ${opts.map((_, i) => i + 1).slice(0, -1).join(', ')} or ${opts.length}!`; // (i18n)
    this.L.say(text, { kind: 'event', again: true, en: qEn ? (text === question ? qEn : qEn + hintEn) : null });
    this.push(now, true);
    this.L.journal(now, { kind: 'poll_start', q: question, options: opts.map((o) => o.label), source });
    return true;
  }

  // the index of the option a line votes for, or -1
  parseVote(text) {
    const a = this.active;
    if (!a) return -1;
    const p = plain(text);
    const m = /^(?:chon |vote |toi chon |minh chon |cho )?(?:so |phuong an |dap an )?([1-4a-d])\s*[.!)~]*$/.exec(p);
    if (m) { const i = /\d/.test(m[1]) ? Number(m[1]) - 1 : LETTERS.indexOf(m[1]); return i >= 0 && i < a.options.length ? i : -1; }
    const hits = a.options.map((o, i) => [i, plain(o.label)]).filter(([, l]) => l.length >= 3 && p.includes(l));
    return hits.length === 1 ? hits[0][0] : -1;
  }

  // a chat line: counted when it is a vote (true = consumed, no answer to it)
  onVote(who, text, now) {
    const i = this.parseVote(text);
    if (i < 0) return false;
    this.active.votes.set(who, i);
    this.push(now, false);
    return true;
  }

  counts() { const a = this.active; return a.options.map((o, i) => [o.label, [...a.votes.values()].filter((v) => v === i).length]); }

  push(now, force) {
    if (!this.active) return;
    if (!force && now - this.sentAt < 2000) { this.dirty = true; return; }
    this.sentAt = now; this.dirty = false;
    const a = this.active;
    const qEn = a.questionEn; const oEn = a.options.map((o) => o.labelEn || toEn(o.label) || '');
    this.live.send({ op: 'poll', question: a.question, options: a.options.map((o) => o.label), endsAt: a.endsAt, votes: Object.fromEntries(this.counts()), ...(qEn ? { questionEn: qEn } : {}), ...(oEn.some(Boolean) ? { optionsEn: oEn } : {}) });
  }

  onHello(now) { if (this.active) this.push(now, true); }

  // a question of the data that fits now (hour of the game, its job can run now), or null
  pickItem(now) {
    const L = this.L; const h = L.hour();
    const fit = (this.S.items || []).filter((it) => h >= it.hours[0] && h < it.hours[1] && it.options.length >= 2 && it.options.every((o) => { const e = L.jobs.find((j) => j.id === o.job); return e && L.requestFits(e) && !(e.oncePerDay && L.doneToday(e.id)); }));
    void now;
    return fit.length ? fit[Math.floor(L.rand() * fit.length) % fit.length] : null;
  }

  startItem(it, now) {
    const labels = it.options.map((o) => o.label);
    const joined = labels.length === 2 ? `${labels[0]} hay ${labels[1]}` : `${labels.slice(0, -1).join(', ')} hay ${labels[labels.length - 1]}`;
    const q = it.q.replace(/\{A\} hay \{B\}/, joined).replace('{A}', labels[0]).replace('{B}', labels[1] || '');
    // (i18n) the English question is built from the English names of the options (not the Vietnamese ones left in the template)
    const names = it.options.map((o) => o.labelEn || toEn(o.label) || o.label);
    const joinedEn = names.length === 2 ? `${names[0]} or ${names[1]}` : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
    const qt = toEn(it.q);
    const questionEn = qt ? qt.replace(/\{A\} or \{B\}/, joinedEn).replace('{A}', names[0]).replace('{B}', names[1] || '') : null;
    return this.start({ question: q, questionEn, options: it.options, source: it.id, onWin: (o) => this.launchWinner(o, now) }, now);
  }

  /** the winner's job now; when she is in a fixed job (cooking, sleeping, a viewer's request) it waits for her next job (poll-queue) */
  launchWinner(o, now) {
    const ok = this.live.launch(o.job, { topic: o.topic || null, title: o.title || null, why: 'bình chọn' });
    if (!ok && this.live.S.pollQueue !== false && !this.L.asleep() && !this.L.bedTime() && this.L.job?.id !== o.job) {
      this.pending = { job: o.job, topic: o.topic || null, title: o.title || null, label: o.label, at: now };
      this.L.say(this.S.queuedLine || QUEUED_LINE, { kind: 'event', again: true, en: this.S.queuedLine ? null : QUEUED_EN });
      this.L.log(`poll winner queued: ${o.job}`);
    }
    return ok;
  }

  /** a queued winner: tried every step until her current job is done (or it is too late: 40 min, she sleeps) */
  stepPending(now) {
    const p = this.pending; if (!p) return;
    const L = this.L;
    if (now - p.at > (this.S.queueMaxMin || 40) * 60e3 || L.asleep() || L.bedTime() || L.job?.id === p.job) { this.pending = null; L.log(`poll winner dropped: ${p.job}`); return; }
    if (this.live.launch(p.job, { topic: p.topic, title: p.title, why: 'bình chọn (xếp hàng)' })) this.pending = null;
  }

  // "bình chọn đi" -> true when it was an ask
  onAsk(who, text, now) {
    const p = plain(text);
    if (!this.S.ask.some((k) => p.includes(k))) return false;
    const L = this.L;
    const say = (key, vars = {}) => L.say(L.pickLine(key, { vars: { who, ...vars }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    if (this.active) { say('poll.busy'); return true; }
    const it = now - this.lastAskAt >= this.S.askGapMin * 60e3 ? this.pickItem(now) : null;
    if (!it || L.bedTime() || L.crisis()) { say('poll.later'); return true; }
    this.lastAskAt = now;
    this.startItem(it, now);
    return true;
  }

  end(now) {
    const a = this.active; const L = this.L;
    this.active = null;
    this.live.send({ op: 'poll', off: true });
    const counts = a.options.map((_, i) => [...a.votes.values()].filter((v) => v === i).length);
    const best = Math.max(...counts);
    const top = counts.map((c, i) => [c, i]).filter(([c]) => c === best).map(([, i]) => i);
    const win = a.options[top[Math.floor(L.rand() * top.length) % top.length]];
    L.say(L.pickLine(best > 0 ? 'poll.result' : 'poll.none', { vars: { label: win.label }, kind: 'event' }), { kind: 'event', again: true });
    L.journal(now, { kind: 'poll_end', q: a.question, winner: win.label, votes: best, voters: a.votes.size, who: [...a.votes.keys()].slice(0, 12) }); // (who: the diary thanks the voters by name)
    try { a.onWin?.(win, best); } catch (err) { L.log(`poll winner error: ${err.message}`); }
  }

  step(now) {
    const L = this.L;
    if (this.pending) this.stepPending(now);
    if (this.active) {
      if (this.dirty) this.push(now, false);
      if (now >= this.active.endsAt || L.asleep()) this.end(now);
      return;
    }
    // her own question: now and then, when someone is chatting, not during a study session, not at night
    const last = Math.max(this.lastStartAt, L.b.memory.meta.livePollAt || -Infinity);
    if (now - last < this.S.everyMin * 60e3 || now - (this.live.lastChatAt ?? -Infinity) > 10 * 60e3) return;
    if (L.asleep() || L.crisis() || L.bedTime() || this.live.study.active() || this.live.study.want || /^story/.test(L.job?.id || '') || this.live.schedule.want || L.talk.crowded(now)) return;
    const it = this.pickItem(now);
    if (it) this.startItem(it, now);
  }
}
