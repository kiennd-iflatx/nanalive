// Brain v2 (BRAIN-V2-DEV): Nana's acting map as behaviour trees (Behavior3 Editor files in brain/trees/).
// The trees play every second in plain code (no tokens). The model is called only at decision nodes (AskAI):
// the next job (pick + opening / closing line) and answers to chat. New things cut in by priority, in nana.json:
//   body:  safety > greet a visitor > a viewer's request (dance…) > weather / khịa > the current job > choose the next
//          job > background
//   mouth: answer a question > answer chatter (she talks while her hands keep working)
// Plugs into the brain in the place of the scene layer (config.json bt.enabled), with the same small interface
// (onHello, onChat, onEvent, onCrisis, step, runner.onDone, vocab). The commands to the body are the v1 ones.
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../config.js';
import { appendJsonl, readJsonl, seededRandom, dayStamp, clip, normalize } from '../util.js';
import { matchLore } from '../lore.js';
import { validateCommands } from '../commands.js';
import { Vocab, normCam } from '../scene/vocab.js';
import { classify, parseRequest, RequestQueue, LINES, fillLine } from '../scene/attention.js';
import { topicIsFit } from '../scene/planner.js';
import { NanaContext, readTreeDir } from './context.js';
import { weightedIndex } from './nodes.js';
import { checkTrees } from './check.js';

const RUNNING = 'running';
const SUCCESS = 'success';
const FAILURE = 'failure';

export const BT_DEFAULTS = {
  enabled: true,
  treesDir: 'trees',
  root: 'nana',
  jobsFile: 'bt-jobs.json',
  aiDecide: true,           // the next job by the model (else by code); never while she sleeps, never over budget
  holdLineSec: 5,           // a question not answered by then gets a short holding line (answer ≤ 6 s)
  lateAnswerSec: 25,        // a model answer later than this is dropped
  chatterBatchSec: 20,
  chatterMaxLines: 8,
  chatterAnswerLines: 2,
  requestQueueMax: 3,
  requestMaxAgeMin: 60,
  requestsPerHour: 3,
  visitorCooldownMin: 10,
  weatherLineGapSec: 120,
  crisisPauseSec: 90,
};

const BT_LINES = {
  hold: ['Đợi Nana xíu nha {who}, để Nana nghĩ đã~', 'Ừa {who}, Nana nghe nè, đợi chút nha.', 'Hmm {who} hỏi hay ghê, đợi Nana xíu.'],
  open: ['Giờ Nana {title} nha.', 'Nào, {title} thôi~', 'Tới giờ {title} rồi nè.'],
  close: ['Xong rồi nè~', 'Vậy là xong, nghỉ xíu nha.', 'Ổn rồi, giờ làm việc khác thôi.'],
  rainIn: LINES.rainIn, rainOut: LINES.rainOut, sun: LINES.sun, greet: LINES.greet, greetBack: LINES.greetBack, shortNow: LINES.shortNow,
  sleepyShort: ['Ưm… khuya rồi {who} ơi, mai Nana múa nhé~', 'Hả… Nana đang ngủ mà {who}, mai nha…', 'Khuya rồi, để sáng mai Nana làm cho {who} nha…'],
  sleepyLong: ['Ưm… khuya rồi {who} ơi, sáng mai Nana {topic} nha~', 'Nana buồn ngủ quá, mai Nana {topic} cho {who} nhé…'],
  khiaLost: ['Huhu thua mất rồi… lần sau Nana cố hơn.', 'Thua rồi, buồn xíu thôi nha.'],
  khiaWon: ['Yay! Nana thắng rồi nè!', 'Thắng rồi, vui ghê!'],
  khiaOther: ['Ơ, ai đang nhắm Nana đó?!', 'Bắt đầu rồi, hồi hộp ghê!'],
};
const KHIA = { lost: { act: 'life_sulk', face: 'sad', key: 'khiaLost' }, won: { act: 'life_cheer', face: 'happy', key: 'khiaWon' }, targeted: { act: 'life_shock', face: 'scared', key: 'khiaOther' }, start: { act: 'life_shock', face: 'scared', key: 'khiaOther' } };

const isRain = (w) => /rain|storm|mua|mưa|drizzle/i.test(w || '');
const inHours = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);

export class BtLayer {
  constructor(brain) {
    const cfg = brain.cfg;
    this.b = brain;
    this.cfg = cfg;
    this.S = { ...BT_DEFAULTS, ...(cfg.bt || {}) };
    this.rand = seededRandom((brain.seed || 7) * 53 + 5);
    this.log = (s) => brain.log(`[bt] ${s}`);
    this.vocab = new Vocab(cfg, { seenSpots: brain.seenSpots });
    const base = cfg.paths.brain || BRAIN_DIR;
    this.data = readTreeDir(path.resolve(base, this.S.treesDir));
    this.jobs = JSON.parse(fs.readFileSync(path.resolve(base, this.S.jobsFile), 'utf8')).jobs;
    this.ctx = new NanaContext(this.data);
    const problems = checkTrees(this.data, { cfg, vocab: this.vocab, jobs: this.jobs, root: this.S.root, defs: this.ctx.nodeDefs });
    for (const p of problems) this.log(`tree check: ${p}`);
    this.problems = problems;
    this.bodyGen = 0;      // +1 for every heavy command: a leaf whose command was overtaken sends it again
    this.gameDay = 0;      // +1 each game morning (state.hour passes 5.5): "once a day" is per game day
    this.lastHour = null;
    this.root = this.instance(this.S.root, {});
    this.runner = { onDone: (id, ok, why, now) => this.onDone(id, ok, why, now) };
    // what happened, for the trees' conditions
    this.questions = [];
    this.chatter = [];
    this.side = { request: [], reaction: [] };
    this.sideInst = { request: null, reaction: null };
    this.visitor = null;
    this.greeted = new Map();
    this.queue = new RequestQueue({ max: this.S.requestQueueMax, maxAgeMin: this.S.requestMaxAgeMin, perHour: this.S.requestsPerHour });
    this.crisisUntil = 0;
    this.lastWeatherLineAt = -Infinity;
    // the body
    this.sent = new Set();
    this.done = new Map();
    this.failedSpots = new Set();
    this.fixes = [];
    this.lastAct = null;
    // jobs and decisions
    this.job = null;
    this.decision = { pending: null, ready: null };
    this.answering = null;
    this.history = new BtHistory(cfg.paths.data);
    this.stats = { jobs: 0, calls: { decide: 0, answer: 0 }, usd: 0, aiDecides: 0, codeDecides: 0, holds: 0 };
  }

  // A Tree (its own running state) of one tree file; owner = what its nodes read: { layer, job?, side? }.
  instance(name, owner) { return this.ctx.instance(name, { layer: this, ...owner }); }

  // ---------- facts for the nodes ----------

  now() { return this.b.now(); }
  // The game hour (state.hour from the body: a game day is 90 real minutes); the machine's clock only before the first state.
  hour() { const h = this.b.state.hour; if (typeof h === 'number') return h; const d = new Date(this.now()); return d.getHours() + d.getMinutes() / 60; }

  // A new game day starts when the hour passes 5.5 (dawn).
  trackDay() {
    const h = this.hour();
    if (this.lastHour != null && this.lastHour < 5.5 && h >= 5.5 && h < 12) this.gameDay += 1;
    this.lastHour = h;
  }
  raining() { return isRain(this.b.state.weather); }
  night() { return typeof this.b.state.night === 'boolean' ? this.b.state.night : (this.hour() >= 19 || this.hour() < 6); }
  crisis() { return this.now() < this.crisisUntil; }
  asleep() { return /^sleep/.test(this.job?.tree || ''); }
  isAt(spot) { return !!spot && this.b.state.spot === spot; }
  spotOf(name) { return name ? this.vocab.resolveSpot(name, this.failedSpots).spot : null; }
  alternativeSpot(spot) { this.failedSpots.add(spot); return this.vocab.alternativeSpot(spot, this.failedSpots); }
  timeoutMs(op) { return (this.cfg.limits.cmdTimeoutSec[op] || 10) * 1000; }
  clampSec(s) { const L = this.cfg.limits; return Math.max(L.actSecMin, Math.min(L.actSecMax, Math.round(s * 2) / 2)); }
  fix(x) { this.fixes.push(x); this.log(`goto ${x.spot} failed (${x.why || '?'})${x.alt ? `: trying ${x.alt}` : ': staying here'}`); }
  lines(key) { return BT_LINES[key] || LINES[key] || []; }

  // "{topic}", "{title}", "{who}", "{act}" from the job / the request of this tree instance
  fill(s, ctx = {}) {
    const j = ctx.job || this.job || {};
    const side = ctx.side || {};
    const who = side.who || (ctx.job ? ctx.job.requestedBy : null) || this.visitor?.who || 'bạn';
    return fillLine(String(s), { topic: side.topic || j.topic || lower(j.title || ''), title: lower(j.title || side.title || ''), who, act: side.act || '' });
  }

  // ---------- out to the body ----------

  heavy(op, fields) {
    if (op === 'act') {
      if (!this.vocab.actOk(fields.name) && !(this.cfg.postures || []).includes(fields.name)) { this.log(`unknown act ${fields.name}: home_look`); fields = { ...fields, name: 'home_look' }; }
      this.lastAct = fields.name;
    }
    const id = this.b.sendHeavy(op, fields);
    if (id) { this.sent.add(id); this.bodyGen += 1; }
    return id;
  }

  onDone(id, ok, why) {
    if (!this.sent.has(id)) return false;
    this.sent.delete(id);
    this.done.set(id, { ok, why });
    if (this.done.size > 200) this.done.delete(this.done.keys().next().value);
    return true;
  }

  doneOf(id) { return this.done.get(id) || null; }

  light(c) {
    if (c.op === 'face') { const f = this.vocab.face(c.name); if (!f) return; this.b.queue.push({ op: 'face', name: f, sec: Math.max(1, Math.min(120, Math.round(c.sec || 6))) }); return; }
    this.b.queue.push(c);
  }

  say(text, { reply = false } = {}) {
    if (!text || !this.b.safety.sayIsSafe(text)) return;
    this.b.queue.push({ op: 'say', text: clip(text, this.cfg.limits.sayMaxChars), reply });
  }

  activity(text, cam, mood) {
    const t = clip(text, this.cfg.limits.activityMaxChars);
    if (!t || !this.b.safety.sayIsSafe(t)) return;
    const c = { op: 'activity', text: t, cam: normCam(cam), mood: ['calm', 'happy', 'emotional'].includes(mood) ? mood : 'calm' };
    const key = `${c.text}|${c.cam}|${c.mood}`;
    if (key === this.lastActivity) return; // the same card again: nothing new for the page or the camera
    this.lastActivity = key;
    this.b.queue.push(c);
  }

  music(tag) { this.b.queueMusicTag(tag, this.lastAct || '', this.now()); }

  // ---------- events from the brain ----------

  onHello() {
    this.sent.clear();
    this.done.clear();
    this.root.interrupt();
    this.bodyGen += 1; // the body was reset: running leaves send again
    for (const k of ['request', 'reaction']) { this.sideInst[k] = null; }
  }

  onCrisis(rec, now) {
    this.crisisUntil = now + this.S.crisisPauseSec * 1000;
    const who = rec.ev.from;
    this.questions = this.questions.filter((r) => r.ev.from !== who);
    this.chatter = this.chatter.filter((r) => r.ev.from !== who);
    this.log(`crisis: hands still ${this.S.crisisPauseSec} s`);
  }

  onChat(rec, now) {
    const kind = classify(rec.ev.text);
    if (kind === 'request') { this.onRequest(rec, parseRequest(rec.ev.text), now); this.b.inbox.ack([rec.seq]); return; }
    if (kind === 'question') this.questions.push(rec);
    else this.chatter.push(rec);
  }

  onRequest(rec, req, now) {
    const who = rec.ev.from;
    if (req.wish) this.b.memory.wish(req.wish, now);
    if (!topicIsFit(req.topic) || !topicIsFit(rec.ev.text)) {
      const alt = req.kind === 'cook' ? 'bánh flan' : 'trà gừng';
      this.say(fillLine(pick(LINES.unfit, this.rand), { who, alt }), { reply: true });
      req = { kind: req.kind === 'cook' ? 'cook' : 'tea', title: `Làm ${alt}`, topic: alt, short: false };
    }
    const v = { who, topic: req.topic || lower(req.title), doing: lower(this.job?.title || 'việc này'), current: lower(this.job?.title || 'việc này') };
    // Asleep: every request still gets an answer within seconds. She sits up, rubs her eyes, says softly that it is
    // late and she will do it tomorrow, and lies down again (the request is not kept: the night is quiet).
    if (this.asleep()) {
      this.say(fillLine(pick(req.short ? BT_LINES.sleepyShort : BT_LINES.sleepyLong, this.rand), v), { reply: true });
      if (!this.side.request.some((x) => x.tree === 'wake-sleepy')) this.side.request.push({ tree: 'wake-sleepy', who, title: req.title, topic: req.topic, at: now });
      this.journal(now, { kind: 'request', who, what: req.title, how: 'asleep' });
      return;
    }
    if (req.short) {
      if (this.queue.quotaLeft(who, now) <= 0) { this.say(fillLine(pick(LINES.quota, this.rand), v), { reply: true }); return; }
      this.queue.countAsk(who, now);
      if (this.side.request.length >= 2) { this.say(fillLine(pick(LINES.full, this.rand), v), { reply: true }); return; }
      this.side.request.push({ tree: 'perform', act: req.act || 'life_dance', who, title: req.title, topic: req.topic, at: now });
      this.say(fillLine(pick(LINES.shortNow, this.rand), v), { reply: true });
      this.journal(now, { kind: 'request', who, what: req.title, how: 'now' });
      return;
    }
    const r = this.queue.offer({ who, ...req }, now);
    if (r !== 'ok') { this.say(fillLine(pick(LINES[r], this.rand), v), { reply: true }); return; }
    if (this.job && !this.job.requestedBy) {
      this.job.wrap = true; // her own job wraps up (its closing part plays), then the request
      this.say(fillLine(pick(LINES.promiseSwitch, this.rand), v), { reply: true });
    } else if (this.job) {
      this.say(fillLine(pick(LINES.promiseQueue, this.rand), v), { reply: true });
    } else {
      this.say(fillLine(pick(LINES.shortNow, this.rand), v), { reply: true });
    }
    // a decision for her own next job that is not started yet is replaced by the request
    if (this.decision.ready && !this.decision.ready.requestedBy) this.decision.ready = null;
    this.journal(now, { kind: 'request', who, what: req.title, how: r });
  }

  onEvent(rec, now) {
    const ev = rec.ev;
    if (ev.kind === 'weather') {
      if (now - this.lastWeatherLineAt < this.S.weatherLineGapSec * 1000) return;
      if (isRain(ev.to)) {
        // outdoors the tree takes her under the porch (RainOnJob); indoors one line
        if (!(this.job && this.job.outdoor && !this.job.rainHandled) && !this.asleep()) { this.say(pick(BT_LINES.rainIn, this.rand)); this.lastWeatherLineAt = now; }
      } else if (isRain(ev.from) && !this.asleep()) { this.say(pick(BT_LINES.sun, this.rand)); this.lastWeatherLineAt = now; }
      return;
    }
    if (ev.kind === 'visitor' || ev.kind === 'near') {
      const id = ev.who.id;
      const last = this.greeted.get(id);
      if (last != null && now - last < this.S.visitorCooldownMin * 60e3) return;
      this.greeted.set(id, now);
      if (this.asleep()) return; // asleep: no greeting
      const known = (this.b.memory.people[ev.who.name]?.visits || 0) > 2;
      this.visitor = { who: ev.who.name, known, at: now };
      return;
    }
    if (ev.kind === 'khia') {
      const k = KHIA[ev.what] || KHIA.targeted;
      if (this.side.reaction.length < 2) this.side.reaction.push({ tree: 'react', act: k.act, face: k.face, key: k.key, what: ev.what, at: now });
    }
  }

  clear(what) { if (what === 'visitor') this.visitor = null; }

  // ---------- the loop ----------

  step(now) {
    this.trackDay();
    this.checkAnswer(now);
    if (!this.job && !this.decision.ready && !this.decision.pending) this.requestDecision(now);
    this.root.tick();
  }

  // ---------- side trees: a viewer's short request, a reaction ----------

  hasSide(k) { return this.side[k].length > 0; }

  tickSide(k) {
    const item = this.side[k][0];
    if (!item) return FAILURE;
    if (!this.sideInst[k]) {
      this.sideInst[k] = this.instance(item.tree, { side: item });
      if (item.key) this.say(pick(BT_LINES[item.key] || [], this.rand));
      if (item.face) this.light({ op: 'face', name: item.face, sec: 6 });
    }
    const s = this.sideInst[k].tick();
    if (s === RUNNING || s === 'interrupted') return RUNNING;
    this.side[k].shift();
    this.sideInst[k] = null;
    return SUCCESS;
  }

  haltSide(k) { if (this.sideInst[k]) { this.sideInst[k].interrupt(); this.sideInst[k] = null; } }

  // ---------- jobs ----------

  rainOnJob() { return !!this.job && this.job.outdoor && !this.job.rainHandled && this.raining(); }

  tickJob() {
    const j = this.job;
    if (!j) return FAILURE;
    const s = j.inst.tick();
    if (s === RUNNING || s === 'interrupted') return RUNNING;
    if (s !== SUCCESS && s !== FAILURE) this.log(`job tree ${j.tree}: ${s}`);
    this.endJob(s !== SUCCESS ? 'failed' : j.wrap ? 'wrapped' : 'done');
    return SUCCESS;
  }

  // Wrap the job up (its closing part plays): a viewer's request waits, or the part of the game day it belongs to is
  // over ("đổi buổi thì kết thúc việc gọn rồi chọn việc mới hợp giờ"). Jobs a viewer asked for run to their end.
  wrapUp(owner) {
    const j = owner?.job || this.job;
    if (!j) return false;
    if (j.wrap) return true;
    if (j.requestedBy || j.fallback) return false;
    const e = this.jobs.find((x) => x.id === j.id);
    if (e && !inHours(this.hour(), [(e.hours[0] - 0.6 + 24) % 24, (e.hours[1] + 0.75) % 24 || 24])) j.wrap = 'hour';
    return !!j.wrap;
  }

  endJob(why) {
    const j = this.job;
    if (!j) return;
    const now = this.now();
    this.job = null;
    this.history.add({ at: j.startedAt, end: now, day: dayStamp(j.startedAt), gameDay: j.gameDay, id: j.id, tree: j.tree, title: j.title, topic: j.topic || null, requestedBy: j.requestedBy || null, result: why, source: j.source });
    if (j.projectId && why === 'done') this.b.memory.project(j.projectId, j.step || j.title, now);
    this.journal(now, { kind: 'job_end', job: j.id, title: j.title, result: why, min: Math.round((now - j.startedAt) / 6e4) });
    this.b.memory.save();
    this.log(`end "${j.title}" (${why}, ${Math.round((now - j.startedAt) / 6e4)} min)`);
    if (!this.decision.pending && !this.decision.ready) this.requestDecision(now);
  }

  // The decision node: a decision that is in starts the job (success); else one is asked for (failure meanwhile).
  takeDecision() {
    const d = this.decision.ready;
    if (!d) { if (!this.decision.pending) this.requestDecision(this.now()); return false; }
    this.decision.ready = null;
    this.startJob(d);
    return true;
  }

  prefetchNext() { if (!this.decision.pending && !this.decision.ready) this.requestDecision(this.now()); }

  // Candidates by code: hour (game), weather, mood, what she did this game day; never the job she just did.
  // First the jobs whose hours have a little time left; else the ones that are about to start or end; else the fallback.
  candidates(now) {
    const hour = this.hour();
    const rain = this.raining();
    const mood = this.b.mood.snapshot();
    const today = this.history.rows.filter((r) => r.gameDay === this.gameDay);
    const recent = this.history.rows.slice(-3);
    const cur = this.job ? [{ id: this.job.id, tree: this.job.tree }] : [];
    const lastTree = this.job?.tree || this.history.rows[this.history.rows.length - 1]?.tree;
    const fits = [
      (j) => inHours(hour, [j.hours[0], (j.hours[1] - 1 + 24) % 24]), // at least ~3 real minutes of its hours left
      (j) => inHours(hour, [(j.hours[0] - 0.6 + 24) % 24, j.hours[1]]),
    ];
    for (const fit of fits) {
      const out = [];
      for (const j of this.jobs) {
        if (j.tree === lastTree) continue;            // no job twice in a row
        if (!fit(j)) continue;
        if (j.rainOnly && !rain) continue;
        if (j.oncePerDay && [...today, ...cur].some((r) => r.id === j.id)) continue; // a meal, the hens' breakfast: once a game day
        let s = j.w;
        if (rain && j.outdoor) s *= 0.15;
        if (mood.energy < 0.3 && /tea|read|write|porch|craft/.test(j.tree)) s *= 1.3;
        if (mood.joy > 0.7 && /garden|hens|cook|sweep/.test(j.tree)) s *= 1.2;
        const doneToday = today.filter((r) => r.tree === j.tree).length;
        if (!j.night) s *= 1 / (1 + doneToday * 0.8);
        if (recent.some((r) => r.tree === j.tree) && !j.night) s *= 0.5;
        s *= 0.85 + this.rand() * 0.3;
        const topic = j.topics?.length ? j.topics[Math.floor(this.rand() * j.topics.length)] : null;
        out.push({ id: j.id, tree: j.tree, title: j.title, topic, score: Math.round(s * 100) / 100 });
      }
      if (out.length) return out.sort((a, b) => b.score - a.score);
    }
    const f = this.jobs.find((x) => x.fallback && x.tree !== lastTree) || this.jobs.find((x) => x.tree !== lastTree && !x.night && !x.oncePerDay);
    return [{ id: f.id, tree: f.tree, title: f.title, topic: null, score: 0, fallback: true }];
  }

  useAI(now) {
    const b = this.b;
    if (!this.S.aiDecide || b.mind.kind === 'mock' || typeof b.mind.decide !== 'function') return false;
    if (b.cost.overBudget(now)) return false;
    const h = this.hour();
    if (this.asleep() || h >= 22.5 || h < 5.5) return false; // the night: code only
    return true;
  }

  requestDecision(now) {
    const { next, expired } = this.queue.take(now);
    for (const x of expired) this.say(fillLine(pick(LINES.expired, this.rand), { who: x.who, topic: x.topic || lower(x.title) }));
    const ending = this.job ? { title: this.job.title, topic: this.job.topic } : null;
    if (next) { this.decision.ready = this.requestJob(next, ending); this.stats.codeDecides += 1; return; }
    const cands = this.candidates(now);
    const top = cands.slice(0, 5);
    if (!this.useAI(now)) { this.decision.ready = this.codeDecision(top, ending); this.stats.codeDecides += 1; return; }
    const b = this.b;
    const input = { state: b.state, mood: b.mood.snapshot(), candidates: top.map((c) => ({ id: c.id, title: c.title, topic: c.topic, score: c.score })), ending, recent: this.history.rows.slice(-6).map((r) => r.title), memoryBlock: b.memory.block() };
    const asked = now;
    this.decision.pending = (async () => {
      const res = await b.mind.decide(input);
      this.cost(res, 'decide');
      this.stats.aiDecides += 1;
      const d = this.fromModel(res.data, top, ending);
      if (this.decision.ready || this.queue.length) return; // a request came in meanwhile: it goes first
      this.decision.ready = d || this.codeDecision(top, ending);
      void asked;
    })().catch((err) => { this.log(`decide error: ${err.message}`); this.decision.ready = this.codeDecision(top, ending); })
      .finally(() => { this.decision.pending = null; });
  }

  fromModel(data, top, ending) {
    if (!data) return null;
    const c = top.find((x) => x.id === data.pick);
    if (!c) return null;
    const safe = (s, n) => (typeof s === 'string' && s.trim() && this.b.safety.sayIsSafe(s) && topicIsFit(s) ? clip(s.trim(), n) : null);
    const entry = this.jobs.find((j) => j.id === c.id);
    return { entry, topic: safe(data.topic, 40) || c.topic, title: safe(data.title, 50) || null, open: safe(data.open, 140), close: ending ? safe(data.close, 140) : null, why: clip(String(data.why || ''), 80), source: 'ai' };
  }

  // By code: one of the best three, by weight (some variety without the model).
  codeDecision(top, ending) {
    const best = top.slice(0, 3);
    const c = best[weightedIndex(best.map((x) => x.score), this.rand)] || top[0];
    const entry = this.jobs.find((j) => j.id === c.id);
    return { entry, topic: c.topic, title: null, open: null, close: null, why: 'code', source: 'code', ending, fallback: !!c.fallback };
  }

  requestJob(req, ending) {
    const byKind = { cook: 'cook', garden: 'water-garden', hens: 'feed-hens', read: 'read', write: 'write-diary', tea: 'tea', sweep: 'sweep-yard', walk: 'walk', stargaze: 'porch-sky', sleep: 'sleep', free: 'craft', fish: 'porch-sky', perform: 'idle-house' };
    const tree = byKind[req.kind] || 'craft';
    if (req.kind === 'fish') this.b.memory.wish('việc: câu cá', this.now());
    const entry = this.jobs.find((j) => j.tree === tree) || this.jobs[0];
    return { entry, topic: req.topic || null, title: clip(`${req.title} cho ${req.who}`, 50), open: null, close: null, why: `${req.who} nhờ`, source: 'request', requestedBy: req.who, ending };
  }

  startJob(d) {
    const now = this.now();
    const e = d.entry;
    if (d.close) this.say(d.close);
    const title = d.title || (d.topic && e.titleWithTopic ? fillLine(e.titleWithTopic, { topic: d.topic }) : e.title);
    const job = { id: d.requestedBy ? `request-${e.tree}` : e.id, tree: e.tree, gameDay: this.gameDay, fallback: !!d.fallback, title, topic: d.topic || null, outdoor: !!e.outdoor, requestedBy: d.requestedBy || null, startedAt: now, source: d.source, wrap: false, rainHandled: false };
    const proj = !job.requestedBy && e.project ? this.openProject() : null;
    if (proj) { job.projectId = proj.id; job.step = proj.step; job.topic = job.topic || proj.goal; }
    job.inst = this.instance(e.tree, { job });
    this.job = job;
    if (d.open) this.say(d.open);
    this.stats.jobs += 1;
    this.journal(now, { kind: 'job_start', job: e.id, title, by: job.requestedBy, source: d.source, why: d.why });
    this.log(`start "${title}" (${d.source}${job.requestedBy ? `, for ${job.requestedBy}` : ''})`);
  }

  openProject() {
    for (const p of (this.b.memory.projects || []).filter((x) => !x.finished)) {
      const step = (p.steps || []).find((x) => !x.done);
      if (step) return { id: p.id, goal: p.goal, step: step.text };
    }
    return null;
  }

  // ---------- answers (the model, or the mock offline) ----------

  hasChat(kind) {
    if (this.answering) return false;
    if (kind === 'question') return this.questions.length > 0;
    return this.chatter.length > 0 && (this.now() - this.chatter[0].at >= this.S.chatterBatchSec * 1000 || this.chatter.length >= this.S.chatterMaxLines);
  }

  startAnswer(kind) {
    const now = this.now();
    let recs;
    if (kind === 'question') recs = this.questions.splice(0, 3);
    else {
      const all = this.chatter.splice(0);
      const people = new Set();
      recs = [...all].sort((a, c) => c.ev.text.length - a.ev.text.length).filter((r) => (people.has(r.ev.from) ? false : people.add(r.ev.from))).slice(0, this.S.chatterAnswerLines);
      this.b.inbox.ack(all.filter((r) => !recs.includes(r)).map((r) => r.seq));
    }
    const b = this.b;
    const tagged = recs.map((r) => ({ ...r, from: r.ev.from }));
    const { take } = b.safety.fairPick(tagged, now);
    b.inbox.ack(tagged.filter((r) => !take.includes(r)).map((r) => r.seq));
    if (!take.length) return false;
    const chat = b.cleanChat(take);
    const j = this.job;
    const scene = j ? { title: j.title, doing: j.title, kind: j.tree, talkable: !this.asleep(), for: j.requestedBy } : null;
    const lore = matchLore(b.lore, chat.map((c) => c.text).join(' '));
    // the model by need: a real question -> models.reply (Sonnet); chatter -> models.answerQuick (Haiku, short and cheap)
    const M = this.cfg.models;
    const model = kind === 'question' ? M.reply : (M.answerQuick || M.reply);
    const input = { reasons: ['chat'], state: b.state, mood: b.mood.snapshot(), chat, events: [], lore, seenSpots: [...b.seenSpots], musicNow: b.musicNow?.file || null, memoryBlock: b.memory.block(), scene, model, effort: (kind === 'question' ? M.answerEffort : M.answerQuickEffort) || 'low' };
    const mind = b.pickMind({ chat: take }, now);
    const a = { at: now, who: chat[0].from, lang: chat[0].lang, held: false, said: false };
    this.answering = a;
    (async () => {
      const res = mind === b.mock ? await this.mockAnswer(input) : await mind.think(input);
      if (mind !== b.mock) { b.lastRealAt = now; this.cost(res, 'answer'); }
      if (this.now() - a.at > this.S.lateAnswerSec * 1000) { this.log('answer too late: dropped'); return; }
      const { ok } = validateCommands(res.commands || [], { cfg: this.cfg, safety: b.safety, tracks: b.tracks, seenSpots: b.seenSpots });
      let says = ok.filter((c) => c.op === 'say').slice(0, 2);
      if (!says.length) says = [{ op: 'say', text: this.cfg.fallbackLine[chat[0].lang] || this.cfg.fallbackLine.vi }];
      for (const c of says) b.queue.push({ ...c, reply: true });
      a.said = true;
      const face = ok.find((c) => c.op === 'face');
      if (face) b.queue.push(face);
      for (const c of ok) {
        if (c.op === 'note') b.memory.note(c.name, c.text, now);
        else if (c.op === 'wish') b.memory.wish(c.text, now);
      }
      b.inbox.ack(take.map((r) => r.seq));
      this.journal(now, { kind: 'answer', chat: chat.map((c) => `${c.from}: ${c.text}`), said: says.map((c) => c.text), mind: mind.kind });
    })().catch((err) => this.log(`answer error: ${err.message}`)).finally(() => { if (this.answering === a) this.answering = null; });
    return true;
  }

  // A model answer not back by holdLineSec: a short holding line (the answer follows when it comes).
  checkAnswer(now) {
    const a = this.answering;
    if (!a || a.held || a.said) return;
    if (now - a.at >= this.S.holdLineSec * 1000) {
      a.held = true;
      this.stats.holds += 1;
      this.say(fillLine(pick(BT_LINES.hold, this.rand), { who: a.who }), { reply: true });
    }
    if (now - a.at > this.S.lateAnswerSec * 1000) this.answering = null; // never stuck on a call that hangs
  }

  async mockAnswer(input) {
    const c = input.chat[0];
    const q = normalize(c.text);
    const s = input.scene;
    if (s && /(đang )?làm gì|đang làm/.test(q)) return { commands: [{ op: 'say', text: clip(`Nana đang ${lower(s.doing || s.title)} nè ${c.from}!`, 140) }], model: 'mock', usage: null };
    const r = await this.b.mock.think(input);
    return { ...r, commands: (r.commands || []).filter((x) => x.op === 'say' || x.op === 'face') };
  }

  cost(res, kind) {
    const b = this.b;
    if (!res) return 0;
    this.stats.calls[kind] = (this.stats.calls[kind] || 0) + 1;
    let usd = 0;
    if (res.usage) usd = b.cost.add(res.model, res.usage, b.now(), kind);
    this.stats.usd += usd;
    appendJsonl(path.join(b.dataDir, 'calls.jsonl'), { at: b.now(), kind, mind: b.mind.kind, model: res.model, error: res.error || null, ms: res.ms, usage: res.usage || null, usd });
    return usd;
  }

  journal(now, e) { this.b.memory.journal(now, e); }
}

class BtHistory {
  constructor(dataDir) {
    this.file = dataDir ? path.join(dataDir, 'bt', 'history.jsonl') : null;
    this.rows = this.file && fs.existsSync(this.file) ? readJsonl(this.file).slice(-400) : [];
  }

  add(row) {
    this.rows.push(row);
    if (this.rows.length > 600) this.rows = this.rows.slice(-400);
    if (this.file) appendJsonl(this.file, row);
  }

  since(ms) { return this.rows.filter((r) => r.at >= ms); }
}

const pick = (arr, rand) => (arr.length ? arr[Math.floor(rand() * arr.length)] : '');
const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
