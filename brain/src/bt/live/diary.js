// The diary read aloud (owner 20/12): at the end of the day, a little before the bedtime story, Nana sits at the desk and
// reads 3-5 short lines about TODAY, naming the viewers who took part (at most maxNames, the chat names only, never what
// they wrote). Built from the day's facts with the templates of bt-diary.json (no model): the weather, a poll and its
// voters, a viewer's request, the funny story, the jobs she did, a record (records.js), the viewers who chatted. Every
// line has vi + en (the English is the big subtitle line; pairEn gives the sub-line its source). The job 'diary'
// (trees/diary.json) says them through the dynamic key diary.line; its time is an offset before the story's pin (data),
// so a change of the clock moves both. The facts of the day are kept in memory (meta.diaryDay), a restart keeps them.
import fs from 'node:fs';
import path from 'node:path';
import { pairEn, en as toEn } from '../../i18n.js';

const inH = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);
const fill = (s, v) => Object.entries(v).reduce((a, [k, x]) => a.replaceAll(`{${k}}`, String(x ?? '')), String(s));
const low = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const joinVi = (a) => (a.length <= 1 ? a[0] || '' : `${a.slice(0, -1).join(', ')} và ${a[a.length - 1]}`);
const joinEn = (a) => (a.length <= 1 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const NOT_A_JOB = /^(wake|sleep|bedtime|story|story-fun|diary|study|write)$/; // (write: the quiet diary writing is the diary itself)

export class Diary {
  constructor(live, { defs = null } = {}) {
    this.live = live; this.L = live.L;
    this.D = defs || JSON.parse(fs.readFileSync(path.resolve(live.base, live.S.diaryFile || 'bt-diary.json'), 'utf8'));
    this.cur = null; // tonight's lines being read: { lines: [{vi, en}], i }
  }

  get m() { return this.L.b.memory.meta; }

  /** today's facts (memory): reset on a new game day */
  day(now = this.L.now()) {
    const m = this.m; const d = this.L.gameDay;
    if (m.diaryDay?.day !== d) m.diaryDay = { day: d, startAt: now, polls: [], stories: [], weathers: [], read: false };
    return m.diaryDay;
  }

  /** the journal of the layer (live/index.js noteJournal): what today's diary may tell */
  onJournal(e) {
    const t = this.day();
    if (e.kind === 'poll_end' && e.winner) t.polls.push({ winner: String(e.winner).slice(0, 40), who: (Array.isArray(e.who) ? e.who : []).slice(0, 12) });
    if (e.kind === 'story' && e.fun && e.id) t.stories.push(String(e.id));
    if (e.kind === 'donate' && e.who) { t.donors ||= []; if (!t.donors.includes(e.who)) t.donors.push(String(e.who).slice(0, 24)); if (t.donors.length > 20) t.donors = t.donors.slice(-20); } // (donate: tonight's diary thanks them by name)
    if (e.kind === 'incident' && e.what) { t.incidents ||= {}; t.incidents[e.what] = (t.incidents[e.what] || 0) + 1; } // (incidents: "Hôm nay gà xổng chuồng 2 lần…")
    if (e.kind === 'incident_help' && e.who) { t.helpers ||= []; if (!t.helpers.includes(e.who)) t.helpers.push(String(e.who).slice(0, 24)); if (t.helpers.length > 10) t.helpers = t.helpers.slice(-10); }
    if (e.kind === 'visitor_enter' && e.who && e.who !== 'Guest') { t.visitors ||= []; if (!t.visitors.includes(e.who)) t.visitors.push(String(e.who).slice(0, 24)); if (t.visitors.length > 30) t.visitors = t.visitors.slice(-30); } // (visitors wave 1: "Bin and Mai came into my yard")
    if (t.polls.length > 6) t.polls = t.polls.slice(-6);
  }

  step(now) {
    const L = this.L; const t = this.day(now);
    const w = weatherKind(L.b.state.weather);
    if (w && !t.weathers.includes(w)) t.weathers.push(w);
    const P = this.pin();
    if (!P || t.read || L.asleep() || L.crisis()) return;
    // the old pin it stands in for (the quiet diary writing): not today
    const m = this.m;
    if (P.replacesPin && m.livePin?.day === L.gameDay && !m.livePin.jobs.includes(P.replacesPin)) m.livePin.jobs.push(P.replacesPin);
    if (!inH(L.hour(), P.at, P.until)) return;
    if (L.doneToday('diary')) { t.read = true; return; }
    if (this.live.study?.active?.() || this.live.polls?.isOn?.()) return;
    this.cur = { lines: this.build(now), i: 0 };
    if (this.live.launch('diary', { why: 'nhật ký cuối ngày' })) {
      t.read = true; L.b.memory.save();
      L.journal(now, { kind: 'diary_read', lines: this.cur.lines.length });
    } else this.cur = null;
  }

  /** the pin: `offset` before the start of the pin of job `before` (bt-live.json schedule.pins), for `window` */
  pin() {
    const P = this.D.pin || {};
    const ref = (this.live.data.schedule?.pins || []).find((p) => p.job === (P.before || 'story'));
    if (!ref) return null;
    const at = (ref.at - (P.offset ?? 0.5) + 24) % 24;
    return { at, until: (at + (P.window ?? 0.45)) % 24, replacesPin: P.replacesPin || null };
  }

  /** the dynamic key diary.line: the next line ([] once read: she reads quietly) */
  nextLine() {
    if (!this.cur) { if (this.L.job?.id !== 'diary') return null; this.cur = { lines: this.build(this.L.now()), i: 0 }; }
    const l = this.cur.lines[this.cur.i++];
    return l ? [pairEn(l.vi, l.en)] : [];
  }
  left() { if (!this.cur && this.L.job?.id === 'diary') this.cur = { lines: this.build(this.L.now()), i: 0 }; return !!this.cur && this.cur.i < this.cur.lines.length; }

  // ---------------- building the lines ----------------

  /** a viewer name fit to be read aloud: a chat name, short, nothing private in it */
  cleanName(n) {
    const s = String(n || '').trim();
    const safety = this.L.b.safety;
    if (!s || s.length > 24 || /^(bạn|ai đó|mọi người)$/i.test(s) || /\d{4,}|@|https?:|www\.|\.(com|vn|net)\b/i.test(s)) return null;
    if (!safety.sayIsSafe(s) || safety.hasPersonalData(s)) return null;
    return s;
  }

  /** one template of a list, not the one used last time when another is left (memory meta.diaryLast) */
  pick(kind, list) {
    if (!list?.length) return null;
    const last = (this.m.diaryLast ||= {});
    let i = Math.floor(this.L.rand() * list.length) % list.length;
    if (list.length > 1 && i === last[kind]) i = (i + 1) % list.length;
    last[kind] = i;
    return list[i];
  }

  /** the job title in both languages (lower case, as part of a sentence), or null without English */
  titles(id) {
    const e = this.L.jobs.find((j) => j.id === id);
    if (!e) return null;
    const enT = toEn(e.title);
    return enT ? { vi: low(e.title), en: low(enT) } : null;
  }

  facts(now) {
    const L = this.L; const t = this.day(now);
    const rows = L.history.rows.filter((r) => r.gameDay === L.gameDay && r.result !== 'failed' && !NOT_A_JOB.test(r.tree) && !NOT_A_JOB.test(r.id));
    if (L.job && L.job.gameDay === L.gameDay && !NOT_A_JOB.test(L.job.tree) && !NOT_A_JOB.test(L.job.id)) rows.push({ id: L.job.id, requestedBy: L.job.requestedBy || null });
    const requests = rows.filter((r) => r.requestedBy && this.cleanName(r.requestedBy)).map((r) => ({ who: this.cleanName(r.requestedBy), t: this.titles(r.id) })).filter((r) => r.t);
    const seen = new Set(); const jobs = [];
    for (const r of rows.filter((x) => !x.requestedBy)) { if (seen.has(r.id)) continue; seen.add(r.id); const ti = this.titles(r.id); if (ti) jobs.push(ti); }
    const fun = this.live.schedule?.fun || [];
    const story = t.stories.map((id) => fun.find((s) => s.id === id)).filter((s) => s && s.titleEn).pop() || null;
    const liveSeen = this.m.liveSeen || {};
    const chatters = Object.entries(liveSeen).filter(([, at]) => at >= t.startAt).sort((a, b) => a[1] - b[1]).map(([n]) => this.cleanName(n)).filter(Boolean);
    const weather = ['snow', 'rain', 'clear', 'other'].find((k) => t.weathers.includes(k)) || null;
    const record = this.live.records?.cite(t.startAt) || null;
    const donors = (this.live.donateOn?.() === false ? [] : (t.donors || [])).map((n) => this.cleanName(n)).filter(Boolean);
    const incidents = t.incidents || {}; const helpers = (t.helpers || []).map((n) => this.cleanName(n)).filter(Boolean);
    const visitors = (t.visitors || []).map((n) => this.cleanName(n)).filter(Boolean);
    return { weather, polls: t.polls, requests, jobs, story, chatters, record, donors, incidents, helpers, visitors };
  }

  /** tonight's lines: [{vi, en}], minLines..maxLines, at most maxNames viewer names */
  build(now = this.L.now()) {
    const D = this.D; const F = this.facts(now);
    const max = D.maxLines || 5; const min = D.minLines || 3; const capN = D.maxNames || 5;
    const named = [];
    const take = (names, n) => { const out = []; for (const x of names) { if (out.length >= n || named.length >= capN) break; if (!named.includes(x)) { named.push(x); out.push(x); } else if (!out.includes(x)) out.push(x); } return out; };
    const line = (kind, list, v, vEn = v) => { const tpl = this.pick(kind, list); if (!tpl) return null; const vi = fill(tpl.vi, v); const enL = fill(tpl.en, vEn); return this.L.b.safety.sayIsSafe(vi) ? { vi: cap(vi), en: cap(enL), kind } : null; };
    const facts = [];
    // (donate) the donors first: they are thanked by name (the names count toward maxNames)
    if (F.donors.length && D.facts.donors) {
      const who = take(F.donors, capN);
      const more = F.donors.length > who.length;
      if (who.length) facts.push(line(more ? 'donorsMany' : 'donors', more ? D.facts.donorsMany : D.facts.donors, { names: more ? who.join(', ') : joinVi(who) }, { names: more ? who.join(', ') : joinEn(who) }));
    }
    // (incidents) today's surprises in one line, the viewers who helped named (they count toward maxNames)
    const inc = this.live.incidents;
    if (inc && Object.keys(F.incidents).length) {
      const who = take(F.helpers, Math.min(2, Math.max(0, capN - named.length)));
      const l = inc.diaryLine(F.incidents, who, (list) => this.pick('incidents', list));
      if (l && this.L.b.safety.sayIsSafe(l.vi)) facts.push({ vi: cap(l.vi), en: cap(l.en), kind: 'incidents' });
    }
    // (visitors wave 1) the viewers who came into her yard today, named (they count toward maxNames)
    if (F.visitors?.length && D.facts.visitors && named.length < capN) {
      const who = take(F.visitors, Math.min(3, capN - named.length));
      const more = F.visitors.length > who.length;
      if (who.length) facts.push(line(more ? 'visitorsMany' : 'visitors', more ? (D.facts.visitorsMany || D.facts.visitors) : D.facts.visitors, { names: more ? who.join(', ') : joinVi(who) }, { names: more ? who.join(', ') : joinEn(who) }));
    }
    const poll = F.polls.find((p) => p.winner);
    if (poll) {
      const winnerEn = toEn(poll.winner);
      if (winnerEn) {
        const who = take(poll.who.map((n) => this.cleanName(n)).filter(Boolean), 2);
        const v = { winner: poll.winner, winnerEn: low(winnerEn) };
        facts.push(who.length ? line('pollWin', D.facts.pollWin, { ...v, who: joinVi(who) }, { ...v, who: joinEn(who) }) : line('pollWinAll', D.facts.pollWinAll, v));
      }
    }
    const req = F.requests[0];
    if (req && named.length < capN) { const who = take([req.who], 1); if (who.length) facts.push(line('request', D.facts.request, { who: who[0], title: req.t.vi, titleEn: req.t.en })); }
    if (F.story) facts.push(line('story', D.facts.story, { story: F.story.title, storyEn: F.story.titleEn }));
    if (F.record) facts.push({ ...F.record, kind: 'record' });
    if (F.jobs.length) { const j = F.jobs.slice(-3); facts.push(line('jobs', D.facts.jobs, { jobs: joinVi(j.map((x) => x.vi)), jobsEn: joinEn(j.map((x) => x.en)) })); }
    const out = [line('opening', D.opening, {})];
    const weather = F.weather ? line(`weather.${F.weather}`, D.weather[F.weather], {}) : null;
    const rest = F.chatters.filter((n) => !named.includes(n));
    const chatNames = take(rest, Math.max(0, capN - named.length));
    const many = rest.length > chatNames.length || F.chatters.length > capN;
    const chat = chatNames.length ? line(many ? 'chattersMany' : 'chatters', many ? D.chattersMany : D.chatters, { names: many ? chatNames.join(', ') : joinVi(chatNames) }, { names: many ? chatNames.join(', ') : joinEn(chatNames) }) : null; // (many: "A, B, C và nhiều bạn nữa")
    const room = max - 1 - (chat ? 1 : 0) - 1; // (opening, chatters, closing)
    // the facts first; the weather when there is room (a quiet day: the weather and the jobs)
    const ff = facts.filter(Boolean);
    const body = (ff.length >= room ? ff : [ff[0], weather, ...ff.slice(1)]).filter(Boolean).slice(0, Math.max(1, room));
    if (body.length + 1 + (chat ? 1 : 0) < min - 1 && !facts.length) body.push(line('quiet', D.facts.quiet, {}));
    out.push(...body);
    if (chat) out.push(chat);
    if (out.length < max) out.push(line('closing', D.closing, {}));
    for (let k = 0; out.filter(Boolean).length < min && k < 3; k += 1) out.splice(1, 0, line('quiet', D.facts.quiet, {}));
    return out.filter(Boolean).slice(0, max);
  }
}

export function weatherKind(w) {
  const s = String(w || '').toLowerCase();
  if (!s) return null;
  if (/snow|tuyết/.test(s)) return 'snow';
  if (/rain|storm|drizzle|shower|thunder|mưa|bão/.test(s)) return 'rain';
  if (/clear|sun|nắng|quang/.test(s)) return 'clear';
  return 'other';
}
