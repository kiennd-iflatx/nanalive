// Live content (owner-approved 20/12): study with Nana, animal names, chat polls, the fixed daily schedule + bedtime story,
// holidays, project progress in the morning, returning viewers. One small module each (study.js names.js polls.js
// schedule.js holiday.js viewers.js), joined here; the layer (layer.js) only calls: onChat, step, onHello, lines, decorate,
// holidayOn. Everything that is not code is data: bt-live.json (times, questions, names, holidays), bt-stories.json,
// bt-live-lines.json (the words). Each feature is switched off by one flag in config.json live.<name> (live.enabled: all).
// No model call anywhere in here (the line bank and code rules): the AI cost does not change.
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../../config.js';
import { plain } from '../replies.js';
import { Study } from './study.js';
import { Names } from './names.js';
import { Polls } from './polls.js';
import { Schedule } from './schedule.js';
import { Holidays } from './holiday.js';
import { Viewers } from './viewers.js';
import { Picks } from './picks.js';
import { Diary } from './diary.js';
import { Records } from './records.js';

export const LIVE_DEFAULTS = { enabled: true, file: 'bt-live.json', linesFile: 'bt-live-lines.json', storiesFile: 'bt-stories.json', funStoriesFile: 'bt-stories-fun.json', picksFile: 'bt-picks.json', diaryFile: 'bt-diary.json', recordsFile: 'bt-records.json', picks: true, diary: true, records: true, study: true, names: true, polls: true, pollQueue: true, schedule: true, holidays: true, viewers: true, progress: true };

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const NOT_BUSY = /^(wake|wake-night|bedtime|sleep|diary)$/; // (diary: the story waits for the diary's last line)

export class Live {
  constructor(layer) {
    this.L = layer;
    this.S = { ...LIVE_DEFAULTS, ...(layer.cfg.live || {}) };
    this.base = layer.cfg.paths.brain || BRAIN_DIR;
    this.data = readJson(path.resolve(this.base, this.S.file));
    // the words of the features join the bank (the tree keys of the same features are in bt-lines.json)
    if (this.S.enabled) Object.assign(layer.bank, Object.fromEntries(Object.entries(readJson(path.resolve(this.base, this.S.linesFile))).filter(([k]) => !k.startsWith('_') && !layer.bank[k])));
    this.lastChatAt = null;
    this.study = new Study(this);
    this.names = new Names(this);
    this.polls = new Polls(this);
    this.schedule = new Schedule(this);
    this.holidays = new Holidays(this);
    this.viewers = new Viewers(this);
    this.picks = new Picks(this);
    this.records = new Records(this); // (owner 20/12: the running records; other features call live.records.inc(id))
    this.diary = new Diary(this);     // (owner 20/12: the diary read aloud before the bedtime story)
  }

  on(name) { return !!this.S.enabled && this.S[name] !== false; }

  send(cmd) { this.L.b.queue.push(cmd); }

  /** the job of a bt-jobs.json entry as her next job (the current one of her own wraps up first). false: not now. */
  launch(id, { topic = null, title = null, open = null, why = 'live' } = {}) {
    const L = this.L;
    const entry = L.jobs.find((j) => j.id === id);
    if (!entry || L.asleep() || L.crisis()) return false;
    if (id !== 'study' && this.study.active()) return false; // (a study session is never cut by a pin or a poll)
    const cur = L.job;
    if (cur && (cur.requestedBy || L.isAnchor(cur) || NOT_BUSY.test(cur.tree) || cur.id === id)) return false;
    const ready = L.decision.ready;
    if (ready && (ready.requestedBy || ready.entry?.anchor || ready.source === 'live')) return ready.source === 'live' && ready.entry?.id === id;
    L.decision.ready = { entry, topic, title, open, close: null, why, source: 'live', requestedBy: null, ending: null };
    if (cur) cur.wrap = 'live';
    L.log(`live job: ${id} (${why})`);
    return true;
  }

  // what made the game day memorable (the diary pin waits for one): a naming, a poll, a moment of a viewer, a donation, a project step
  noteJournal(e) {
    if (this.on('records')) this.records.onJournal(e);
    if (this.on('diary')) this.diary.onJournal(e);
    if (!['animal_named', 'poll_end', 'project_step', 'project_done', 'chat_moment', 'donate'].includes(e?.kind)) return;
    const m = this.L.b.memory.meta;
    if (m.liveMemorable?.day !== this.L.gameDay) m.liveMemorable = { day: this.L.gameDay, what: [] };
    m.liveMemorable.what.push(e.kind);
  }

  memorable() { const m = this.L.b.memory.meta.liveMemorable; return m?.day === this.L.gameDay ? m.what.length : 0; }

  holidayOn(id) { return this.on('holidays') && this.holidays.on(id); }

  /** a bank key whose lines are made now (the story's next line); null = the bank's own lines */
  dynamicLines(key) {
    if (key === 'diary.line') return this.diary.nextLine();
    if (key.startsWith('pick.')) return this.picks.dynamicLines(key);
    return key === 'story.line' && this.on('schedule') ? this.schedule.storyLine() : null;
  }

  /** the animals' names in a line she says */
  decorate(text) { return this.on('names') ? this.names.decorate(text) : text; }

  nameBlock() { return this.on('names') ? this.names.block() : ''; }

  onHello(now) { this.study.onHello(now); this.polls.onHello(now); if (this.on('names')) this.names.onHello(); }

  // a chat line (after the rude / spam checks): true = taken here (the layer acks it and goes no further)
  onChat(rec, now) {
    if (!this.S.enabled) return false;
    const who = rec.ev.from; const text = rec.ev.text || '';
    this.lastChatAt = now;
    this.polls.noteChat(who, now);
    const L = this.L;
    const personal = L.b.safety.hasPersonalData(text);
    if (this.on('polls') && this.polls.isOn() && this.polls.onVote(who, text, now)) return true;
    let back = null;
    if (this.on('viewers')) back = this.viewers.onChat(who, text, now);
    if (back === 'back+greeting') return true;
    if (personal) return false;
    if (this.on('names') && this.names.onChat(who, text, now)) return true;
    if (this.on('picks') && this.picks.onChat(who, text, now)) return true; // (fun picks: the hens peck an answer…)
    if (this.on('study') && this.study.onAsk(who, text, now)) return true;
    if (this.on('polls') && this.polls.onAsk(who, text, now)) return true;
    if (this.on('study') && this.study.onChatBusy(who, now)) return true;
    if (this.on('schedule') && this.schedule.onAsk(who, text, now)) return true; // (owner 20/12: "kể chuyện đi" -> a funny story)
    void plain;
    return false;
  }

  step(now) {
    if (!this.S.enabled) return;
    if (this.on('study')) this.study.step(now);
    if (this.on('names')) this.names.step(now);
    if (this.on('polls')) this.polls.step(now);
    if (this.on('schedule')) this.schedule.step(now);
    else if (this.on('progress')) this.schedule.morningProgress(now);
    if (this.on('holidays')) this.holidays.step(now);
    if (this.on('diary')) this.diary.step(now);
    if (this.on('records')) this.records.step(now);
  }
}
