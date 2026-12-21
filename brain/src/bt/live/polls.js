// Polls (live content 3): Nana asks the chat a 2-3 option question, counts the votes for a few real minutes, announces the
// winner and DOES it (the winner's job starts: cook it, plant it, play it). The questions are DATA (bt-live.json polls.items),
// the words are the bank's (poll.*). A vote is a number (1 2 3 or a b c) or the option's own words, one per viewer (the
// last one counts). The page is told by `poll` {question, options, endsAt, votes} (every change, ≥ 2 s apart) and
// {off:true}. Also used by the animal names (several names for one animal). No model call.
import { plain } from '../replies.js';
import { enOf as toEn, pairEn } from '../../i18n.js';
import { topicIsFit } from '../../scene/planner.js';
// (interaction-first §6, owner 20/12) the polls at the centre: the winner done AT ONCE (a poll starts only when her job can
// give way), more kinds (a story, where to go, which animal first, stars or a book), the pace follows the chat (busy: one
// every ~17 min, a quiet room: rare), 2-3 minutes each, the voters named. And a VIEWER's poll ("tạo bình chọn", "cả chat
// chọn giùm", "make a poll"): their options or A B C D, the topic from their thread; one running: queued, its time told.
const NOT_FREE = /^(wake|wake-night|bedtime|sleep|story|story-fun)$/;
const nameList = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} với ${a[a.length - 1]}`);

export const QUEUED_LINE = 'Xong việc này Nana làm liền nha!';
export const QUEUED_EN = 'As soon as I finish this, I\'ll do it!';
const LETTERS = ['a', 'b', 'c', 'd'];
// (parseVote) words before a vote ("chọn", "tôi chọn", "i vote for", "option", "số") and particles after it ("đi", "nha", "pls")
const VOTE_LEAD = /^(?:(?:toi|minh|tui|em|to|i|my)\s+)?(?:chon|vote for|vote|bau|cho|choose|pick|go with|option|so|phuong an|dap an|cau)\s+/;
const VOTE_TAIL = new Set(['di', 'nha', 'nhe', 'nhaa', 'nhee', 'ne', 'a', 'luon', 'pls', 'plz', 'please', 'nhe', 'nghen', 'hen', 'nhaaa', 'thoi', 'lun', 'nka']);
const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'and', 'or', 'some', 'mot', 'cai', 'cac', 'nhung', 'va', 'hay', 'voi', 'di', 'cho', 'nha']);
const stem = (x) => (x.length > 4 && x.endsWith('ing') ? x.slice(0, -3) : x.length > 3 && x.endsWith('es') ? x.slice(0, -2) : x.length > 3 && x.endsWith('s') ? x.slice(0, -1) : x.length > 4 && x.endsWith('ed') ? x.slice(0, -2) : x);
const contentWords = (label) => [...new Set(plain(label).replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((x) => x && !STOP.has(x)).map(stem))];

export class Polls {
  constructor(live) { this.live = live; this.L = live.L; this.S = live.data.polls; this.active = null; this.lastAskAt = -Infinity; this.lastStartAt = -Infinity; this.dirty = false; this.sentAt = -Infinity; this.pending = null; this.chat = []; this.waiting = []; }

  // the chat's pace (every awake line): busy → a poll every ~17 min, a quiet room → rare, nobody → rarer still
  noteChat(who, now) { this.chat = [...this.chat.filter((x) => now - x.at < 30 * 60e3), { who, at: now }]; }
  everyMin(now) {
    const P = { busyPeople: 2, busyLines: 6, windowMin: 10, busyEveryMin: 17, quietEveryMin: 45, idleEveryMin: 90, ...(this.S.pace || {}) };
    const recent = this.chat.filter((x) => now - x.at < P.windowMin * 60e3);
    if (new Set(recent.map((x) => x.who)).size >= P.busyPeople || recent.length >= P.busyLines) return P.busyEveryMin;
    return this.chat.length ? P.quietEveryMin : P.idleEveryMin;
  }
  /** her job can give way now (the winner is acted out at once): not a viewer's job, a meal, waking / sleeping, a story */
  canLaunch() { const j = this.L.job; return !j || !(j.requestedBy || this.L.isAnchor(j) || NOT_FREE.test(j.tree)); }

  isOn() { return !!this.active; }

  /** question (already filled), options [{label, ...}], onWin(option), lead: say the question; -> true when started */
  start({ question, questionEn = null, options, onWin, durationMin = this.S.durationMin, source = 'code', forWho = null }, now) {
    if (this.active || !options || options.length < 2) return false;
    const opts = options.slice(0, 4);
    this.active = { question, questionEn: questionEn || toEn(question), options: opts, votes: new Map(), endsAt: now + durationMin * 60e3, onWin, source, forWho };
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

  // the index of the option a line votes for, or -1. (live 20/12: "A đi", "chọn B nha", "I vote A", "option 2 pls", "Singing a
  // song" counted nothing: the letter had to end the line, the words matched only the Vietnamese label.) Leading words (chọn,
  // vote, i pick…) and trailing particles (đi, nha, nhé, pls…) go; one letter / number left = a vote; else the words of the line
  // against BOTH labels (vi and en, light stemming): ≥ 60 % of a label's content words, exactly one option, a short line only.
  parseVote(text) {
    const a = this.active;
    if (!a) return -1;
    let w = plain(text).replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
    if (!w.length) return -1;
    for (let k = 0; k < 4; k += 1) { const s = w.join(' '); const m = VOTE_LEAD.exec(s); if (!m || m[0].length >= s.length) break; w = s.slice(m[0].length).trim().split(' '); }
    while (w.length > 1 && VOTE_TAIL.has(w.at(-1))) w.pop();
    if (w.length === 1 && /^([1-4]|[a-d])$/.test(w[0])) { const i = /\d/.test(w[0]) ? Number(w[0]) - 1 : LETTERS.indexOf(w[0]); return i >= 0 && i < a.options.length ? i : -1; }
    const mine = new Set(w.map(stem));
    const hits = [];
    a.options.forEach((o, i) => {
      for (const label of [o.label, o.labelEn || toEn(o.label) || '']) {
        const cw = contentWords(label); if (!cw.length) continue;
        const got = cw.filter((x) => mine.has(x)).length;
        if (got / cw.length >= 0.6 && w.length <= cw.length + 3) { hits.push(i); break; }
      }
    });
    return hits.length === 1 ? hits[0] : -1;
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

  // (live 20/12: the brain restarted mid-poll, the page kept a dead panel at 00:00) a page that connects hears the poll as it stands, or a clear
  onHello(now) { if (this.active) this.push(now, true); else this.live.send({ op: 'poll', off: true }); }

  // a question of the data that fits now (hour of the game, its job can run now), or null
  pickItem(now) {
    const L = this.L; const h = L.hour();
    const inH = (a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);
    // (interaction-first) rotation: an item is not asked again within rotationMin (24 h), kept in memory
    const asked = L.b.memory.meta.livePollItems || {};
    const fresh = (it) => now - (asked[it.id] ?? -Infinity) >= (this.S.rotationMin ?? 0) * 60e3;
    const fit = (this.S.items || []).filter((it) => fresh(it) && inH(it.hours[0], it.hours[1]) && it.options.length >= 2 && (!it.when || (it.when === 'cold' && this.live.outfit?.cold())) && it.options.every((o) => { if (o.wear) return this.live.on('outfit'); const e = L.jobs.find((j) => j.id === o.job); return e && L.requestFits(e) && !(e.oncePerDay && L.doneToday(e.id)); }));
    return fit.length ? fit[Math.floor(L.rand() * fit.length) % fit.length] : null;
  }

  startItem(it, now) {
    const labels = it.options.map((o) => o.label);
    const joined = labels.length === 2 ? `${labels[0]} hay ${labels[1]}` : `${labels.slice(0, -1).join(', ')} hay ${labels[labels.length - 1]}`;
    const q = it.q.replace(/\{A\} hay \{B\}/, joined).replace('{A}', labels[0]).replace('{B}', labels[1] || '');
    // (i18n) the English question is built from the English names of the options (not the Vietnamese ones left in the template)
    const names = it.options.map((o) => o.labelEn || toEn(o.label) || o.label);
    const joinedEn = names.length === 2 ? `${names[0]} or ${names[1]}` : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
    const qt = it.qEn || toEn(it.q);
    const questionEn = qt ? qt.replace(/\{A\} or \{B\}/, joinedEn).replace('{A}', names[0]).replace('{B}', names[1] || '') : null;
    const ok = this.start({ question: q, questionEn, options: it.options, source: it.id, onWin: (o) => this.launchWinner(o, now) }, now);
    if (ok) { const m = this.L.b.memory.meta; m.livePollItems = { ...(m.livePollItems || {}), [it.id]: now }; this.L.b.memory.save(); }
    return ok;
  }

  /** the winner's job now; when she is in a fixed job (cooking, sleeping, a viewer's request) it waits for her next job (poll-queue) */
  launchWinner(o, now) {
    if (o.wear) { this.live.outfit.vote(o.wear, now); return true; } // (lively-1) a vote on her hat / scarf: she wears it for the rest of the day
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

  // ---------- a viewer's own poll ----------

  /** the options a line gives: "A B C D" letters, or words split by , / hay / hoặc / or / vs (2-4 of them); else null */
  parseOptions(text) {
    const C = this.S.create || {};
    const p = ` ${plain(text).replace(/[^a-z0-9,:/]+/g, ' ')} `;
    const letters = [...new Set([...p.matchAll(/(?:^|[\s,/])([a-d])(?=[\s,/])/g)].map((m) => m[1].toUpperCase()))];
    if (letters.length >= 2) return letters.sort();
    let raw = String(text);
    if (raw.includes(':')) raw = raw.slice(raw.indexOf(':') + 1);
    else { const words = (C.ask || []).map((w) => plain(w)); const pt = plain(raw); const w = words.find((x) => pt.includes(x)); if (!w) return null; raw = raw.slice(Math.min(raw.length, pt.indexOf(w) + w.length)); }
    const parts = raw.split(/,|\/|\s+(?:hay là|hay|hoặc|hoac|or|vs\.?)\s+/i).map((x) => x.replace(/[?!.~]+$/g, '').replace(/^\s*(giữa|giua|between|đi|di)\s+/i, '').trim()).filter((x) => x && x.length <= (C.maxLen || 24));
    return parts.length >= 2 && parts.length <= 4 ? parts : null;
  }

  // "tạo bình chọn", "cả chat chọn giùm", "make a poll" -> true when it was one (and answered: never "bình chọn đang mở")
  onCreate(who, text, now) {
    const C = { durationMin: 1.5, queueMax: 3, ...(this.S.create || {}) };
    const p = plain(text);
    if (!(C.ask || []).some((k) => p.includes(plain(k)))) return false;
    return this.create(who, text, null, now);
  }
  /** (brain intent) a viewer's poll: the options given (2-4), else read from the line / their last lines -> true (answered) */
  create(who, text, given, now, givenEn = null) {
    if (given && givenEn?.length === given.length) given.forEach((o, i) => pairEn(o, givenEn[i])); // (the model's English of a viewer's Vietnamese options)
    const C = { durationMin: 1.5, queueMax: 3, ...(this.S.create || {}) };
    const L = this.L;
    const say = (key, vars = {}) => L.say(L.pickLine(key, { vars: { who, ...vars }, kind: 'reply' }), { kind: 'reply', pri: 3, who });
    if (L.crisis()) { say('poll.later'); return true; }
    // the options: in the line, else in this viewer's last lines, else their pick of today (the exam: A B C D), else A B C D
    let opts = given && given.length >= 2 ? given : this.parseOptions(text);
    const mine = (L.convo || []).filter((x) => x.who === who && x.from === 'viewer' && now - x.at < 30 * 60e3).slice(-4, -1).reverse();
    for (const x of mine) { if (opts) break; opts = this.parseOptions(x.text); }
    const pick = L.b.memory.meta.livePicks?.[who];
    const exam = !!pick && pick.id === 'exam' && now - pick.at < 60 * 60e3;
    if (!opts) opts = C.defaultOptions || ['A', 'B', 'C', 'D'];
    opts = opts.map((o) => String(o).trim()).filter((o) => o && L.b.safety.sayIsSafe(o) && !L.b.safety.hasBlocked(o) && topicIsFit(o)).slice(0, 4);
    if (opts.length < 2) { say('poll.viewer.bad'); return true; }
    const req = { who, opts, exam, at: now };
    if (this.active || this.waiting.length) {
      if (this.waiting.length >= C.queueMax) { say('poll.viewer.full'); return true; }
      this.waiting.push(req);
      const left = Math.max(0, Math.round(((this.active?.endsAt ?? now) - now) / 1000));
      say('poll.viewer.queued', { left: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` });
      L.journal(now, { kind: 'poll_queued', who });
      return true;
    }
    this.startViewer(req, now);
    return true;
  }

  startViewer({ who, opts, exam }, now) {
    const L = this.L; const C = { durationMin: 1.5, ...(this.S.create || {}) };
    const joined = opts.length === 2 ? `${opts[0]} hay ${opts[1]}` : `${opts.slice(0, -1).join(', ')} hay ${opts[opts.length - 1]}`;
    // (owner 21/12) a viewer's Vietnamese option with no English: "option B" in the big line, the words small (the page does the same)
    const oEn = opts.map((o, i) => toEn(o) || `option ${LETTERS[i].toUpperCase()}`);
    const joinedEn = opts.length === 2 ? `${oEn[0]} or ${oEn[1]}` : `${oEn.slice(0, -1).join(', ')} or ${oEn[oEn.length - 1]}`;
    const q = (exam ? 'Cả chat chọn giùm {who} đáp án nè: {opts}?' : 'Cả chat chọn giùm {who}: {opts}?').replace('{who}', who).replace('{opts}', joined);
    const qEn = (exam ? 'Chat, help {who} pick an answer: {opts}?' : 'Chat, help {who} choose: {opts}?').replace('{who}', who).replace('{opts}', joinedEn);
    return this.start({ question: q, questionEn: qEn, options: opts.map((label, i) => ({ label, labelEn: oEn[i] })), durationMin: C.durationMin, source: 'viewer', forWho: who, onWin: () => true }, now);
  }

  // "bình chọn đi" -> true when it was an ask
  onAsk(who, text, now) {
    if (this.onCreate(who, text, now)) return true;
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
    const wi = top[Math.floor(L.rand() * top.length) % top.length];
    const win = a.options[wi];
    // (interaction-first) the voters named: "Bin với Mai chọn bánh flan, vậy làm bánh flan nha!"
    const voters = [...a.votes].filter(([, v]) => v === wi).map(([w]) => w);
    const names = voters.length > 3 ? [...voters.slice(0, 2), `${voters.length - 2} bạn nữa`] : voters;
    const key = a.source === 'viewer' ? (best > 0 ? 'poll.viewer.result' : 'poll.viewer.none') : best > 0 ? (names.length ? 'poll.resultWho' : 'poll.result') : 'poll.none';
    const more = voters.length > 3 ? voters.length - 2 : 0;
    if (win.labelEn) pairEn(win.label, win.labelEn);
    if (more) pairEn(nameList(names), `${names.slice(0, -1).join(', ')} and ${more} more`);
    L.say(L.pickLine(key, { vars: { label: win.label, who: nameList(names), for: a.forWho || '' }, kind: 'event' }), { kind: 'event', again: true });
    L.journal(now, { kind: 'poll_end', q: a.question, winner: win.label, votes: best, voters: a.votes.size, who: [...a.votes.keys()].slice(0, 12) }); // (who: the diary thanks the voters by name)
    try { a.onWin?.(win, best); } catch (err) { L.log(`poll winner error: ${err.message}`); }
    if (this.waiting.length) this.startViewer(this.waiting.shift(), now); // (a viewer's poll waiting: now)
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
    if (this.bornAt == null) this.bornAt = now; // (her own first poll: a pace after the brain starts, never at once)
    const last = Math.max(this.lastStartAt, L.b.memory.meta.livePollAt || -Infinity, this.bornAt);
    if (this.waiting.length) { this.startViewer(this.waiting.shift(), now); return; }
    if (now - last < this.everyMin(now) * 60e3) return;
    if (L.asleep() || L.crisis() || L.bedTime() || this.live.study.active() || this.live.study.want || /^story/.test(L.job?.id || '') || this.live.schedule.want || !this.canLaunch()) return;
    const it = this.pickItem(now);
    if (it) this.startItem(it, now);
  }
}
