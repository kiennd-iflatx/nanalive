// (brain-decide, docs/BRAIN-DECIDE-DEV.md) The model directs, the trees are the skills. At a decision point (the next
// job, a viewer's ask the code does not know, a moment of a viewer's life, rain or snow starting, a visitor, a
// donation) the model gets the whole picture (what she does, where, the hour, the weather, the season, the home and
// its spots, every skill with a line of what it is, what she remembers of the person, the chat, her projects, what
// she knows) and answers a plan (skills.js): can she, why, the steps, a line, what instead. Code checks it, plays it
// as a side tree (her job pauses and goes on after), keeps what to remember. Meanwhile code's quick reflex (a face, a
// nod to the camera, a sticker over her head) comes at once, and her job goes on (she never stands still waiting).
// No model (mock, over budget, too many calls), a plan that fails the check, or no answer in planMaxSec: the old way
// (the trees, the code's choice, the old reply). Haiku for most, Sonnet for a viewer's moment.
// Learning (§5): an odd ask the model handled is kept (its type, its plan); each night (with the reflection, the same
// call) the types seen ≥ 2 times become plan templates (data, checked by code): the next such ask plays its template
// with no model; a template that works twice is kept, one that fails twice is dropped; data/bt/learned-plans.md lists
// them for the owner.
import fs from 'node:fs';
import path from 'node:path';
import { checkPlan, planTree, skillList, MOMENTS, STICKERS } from './skills.js';
import { MOMENT_KINDS, momentOf, Moments } from './moments.js';
import { pickThing, THING_INFO } from './things.js';
import { nowOf, GO_PLACES, goOutside, goSpot } from './places.js';
import { normalize, clip, dayStamp, guessLang } from '../util.js';
import { en as toEn, pairEn } from '../i18n.js';

/** (strip) a request's line for the info strip, both languages: { strip: { vi, en } }, or {} when it has no English (then the strip is left alone) */
export const stripOf = (vi, en) => { const v = clip(String(vi || '').trim(), 80); const e = String(en || '').trim() || toEn(v); return v && e ? { strip: { vi: v, en: clip(e, 100) } } : {}; };

export const DIRECT_DEFAULTS = {
  enabled: true,
  planMaxSec: 6,        // no plan by then: the old way (a late plan is dropped)
  planMaxSecImportant: 12, // a viewer's moment, a donation (Sonnet is slower; the reflex and her job fill the wait)
  perMin: 3,            // plans played a minute at most (more: the old way)
  callsPerHour: 40,     // calls to the model for plans an hour at most
  momentsPerHour: 3,    // viewer moments an hour for the whole channel
  momentGatherSec: 8,   // a crowded chat: moments of the same kind within this go together (one moment, every name)
  learnMin: 2,          // an odd ask seen this many times becomes a template at night
  keepOk: 2,            // a template that worked this many times is kept
  dropFail: 2,          // one that failed this many times is dropped
  nextByAI: true,       // the next job through the director too (else the old decide)
  stickerGapSec: 3,     // stickers at most this often
  refusedAlert: 3,      // this many plan calls in a row refused by the API (400): an ERROR line, /health plan.ok = false
};

const POLITE = /\s*(đi|đii+|nha|nhé|nhe|nhá|giùm|dùm|với|đc không|được không|dc ko|đi mà|please|pls)[\s!.~]*$/iu;
const CALL = /^\s*(nana|chị nana|bé nana|chị|bé)\s*(ơi|oi)?\s*[,!:]?\s*/iu;
const VERB = /^(đi|ôm|bế|bơi|leo|trèo|chạy|nhảy|hái|tặng|vẽ|kể|làm|trồng|bắt|thả|chơi|ngồi|đứng|nằm|xoay|quay|lăn|ném|tắm|giặt|dọn|mở|đóng|bật|tắt|thổi|đốt|thắp|ngắm|đan|may|khâu|xây|sửa|đào|cắt|uống|ăn|ra|vào|lên|xuống|về|chụp|nuôi|cho|gọi|thử|tập|nướng|pha|hát|vẫy|vỗ|cầm|giơ|đếm|tìm|đuổi|dắt|thăm|hôn gió|bay|cưỡi|lái|bơi)(?=\s|$)/u;

/** An ask the code has no skill of its own for: a polite imperative ("…đi / …nha") that parseRequest does not map, or
 *  maps only loosely (kể / vẽ / hái / tập…, "ôm" what?). Dances, songs and known jobs stay with the code. */
export function oddAsk(text, req) {
  if (req && !(req.kind === 'free' || req.act === 'life_hug_pet' || req.act === 'life_balloon')) return false;
  const t = normalize(text).replace(CALL, '').trim();
  if (!POLITE.test(t) && !req) return false;
  return VERB.test(t.replace(POLITE, '').trim()) || !!req;
}

const words = (s) => normalize(s).replace(/[^\p{L}\p{N} ]+/gu, ' ').split(/\s+/).filter((w) => w.length >= 2);
const STOP = new Set(['đi', 'nha', 'nhé', 'nhe', 'nana', 'ơi', 'oi', 'với', 'giùm', 'dùm', 'chị', 'bé', 'cho', 'mình', 'tui', 'em', 'cái', 'con', 'một', 'đc', 'được', 'không', 'ko', 'đi mà']);
const joinNames = (names) => (names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} với ${names[names.length - 1]}`);

export class Director {
  constructor(layer) {
    this.L = layer;
    this.S = { ...DIRECT_DEFAULTS, ...(layer.cfg.bt?.director || {}) };
    this.moments = new Moments(layer, { perHour: this.S.momentsPerHour });
    this.planAt = [];      // ms of the plans played (≤ perMin)
    this.callAt = [];      // ms of the calls (≤ callsPerHour)
    this.waits = [];       // calls on their way: { at, late, done, fallback }
    this.stickerAt = -Infinity;
    this.gather = new Map(); // kind -> { names, at } (moments gathered in a crowd)
    this.calls = { refused: 0, refusedAll: 0, lastError: null, lastErrorAt: null, lastOkAt: null }; // the API's side of the plan calls (/health plan)
    this.last = null;      // the last plan played (for tests): { plan, source, who, trigger }
    this.stats = { asks: 0, calls: 0, plans: 0, fallbacks: 0, invalid: 0, late: 0, learnedUsed: 0, moments: 0, follows: 0, nextAI: 0, events: 0, byModel: {} };
  }

  get b() { return this.L.b; }
  get meta() { return this.b.memory.meta; }
  now() { return this.L.now(); }

  available(now = this.now()) {
    const m = this.b.mind;
    if (!this.S.enabled || !m || m.kind === 'mock' || typeof m.direct !== 'function' || this.b.cost.overBudget(now)) return false;
    this.callAt = this.callAt.filter((t) => now - t < 3600e3);
    return this.callAt.length < this.S.callsPerHour;
  }
  canChange(now = this.now()) { this.planAt = this.planAt.filter((t) => now - t < 60e3); return this.planAt.length < this.S.perMin; }

  // ---------- the reflex (code, ≤ 2 s, before any model) ----------
  sticker(kind, now = this.now(), force = false) {
    if (!STICKERS[kind] || (!force && now - this.stickerAt < this.S.stickerGapSec * 1000)) return false;
    this.stickerAt = now;
    this.L.sticker(kind);
    return true;
  }
  reflex(now, { face = 'happy', sticker = null } = {}) {
    this.L.heard(now, face);
    if (sticker) this.sticker(sticker, now);
  }

  // ---------- the scene for the model ----------
  scene(trigger, extra = {}) {
    const L = this.L; const b = this.b; const st = b.state; const j = L.job;
    const who = extra.who || null;
    const person = who ? b.memory.people[who] : null;
    const eligible = extra.eligible || L.candidates(this.now()).map((c) => c.id);
    return {
      trigger, ...extra,
      now: { game_hour: Math.round(L.hour() * 10) / 10, part: partName(L.hour()), weather: st.weather || null, ground: L.ground() === 'snow' ? 'snow covers the yard (white)' : L.ground() === 'wet' ? 'ground is wet after rain' : 'dry', season: L.season(), night: L.night() },
      doing: j ? { job: j.id, title: j.title, topic: j.topic || null, for: j.requestedBy || null, act: L.curAct?.name || null, handsBusy: !L.canCut() } : null,
      place: st.spot || null,
      person: person ? { name: who, facts: person.facts.slice(-5), visits: person.visits, firstSeen: person.firstSeen } : who ? { name: who, facts: [], new: true } : null,
      chat: b.feed.items.filter((x) => x.kind === 'viewer').slice(-6).map((x) => `${x.who}: ${x.text}`),
      projects: (L.projectDefs?.projects || []).map((p) => ({ title: p.title, day: L.projectState(p.id).done, of: p.days.length })).filter((p) => p.day > 0 && p.day < p.of),
      knowledge: extra.text ? L.talk.relevant(extra.text, j) : [],
      skills: skillList(L, { eligible }),
      ...(L.live?.visitorsOn() && L.live.visitors.count() ? { visitors: L.live.visitors.list() } : {}), // (visitors wave 1: who is in her yard)
      memoryBlock: b.memory.block(),
    };
  }

  /** One call: plan -> onPlan(plan) or fallback(why). important: Sonnet (a viewer's moment, a hard ask). */
  ask(trigger, extra, onPlan, fallback, { important = false, allowJob = true } = {}) {
    const now = this.now();
    const L = this.L; const M = L.cfg.models;
    this.callAt.push(now); this.stats.calls += 1;
    const model = important ? M.reply : (M.direct || M.decide || M.reply);
    this.stats.byModel[model] = (this.stats.byModel[model] || 0) + 1;
    const input = { ...this.scene(trigger, extra), model, effort: important ? (M.directImportantEffort || 'low') : (M.directEffort || 'low') };
    const w = { at: now, late: false, done: false, fallback, maxMs: (important ? this.S.planMaxSecImportant : this.S.planMaxSec) * 1000 };
    this.waits.push(w);
    Promise.resolve(this.b.mind.direct(input)).then((res) => {
      L.cost(res, 'direct');
      this.noteCall(res, trigger);
      if (w.late) { this.stats.late += 1; L.log(`plan too late (${trigger}): dropped`); return; }
      w.done = true;
      const r = res?.data ? checkPlan(res.data, { layer: L, eligible: extra.eligible || input.skills.jobs.filter((x) => x.fitsNow).map((x) => x.id), who: extra.who || null, allowJob }) : { ok: false, why: res?.error || 'no answer' };
      if (!r.ok) { this.stats.invalid += 1; L.journal(this.now(), { kind: 'plan_bad', trigger, why: r.why }); L.log(`plan refused (${trigger}): ${r.why}`); this.fall(fallback, r.why); return; }
      onPlan(r.plan, res.data);
    }).catch((err) => { if (!w.late) { w.done = true; L.log(`plan error: ${err.message}`); this.fall(fallback, 'error'); } });
  }
  /** (20-21/12: every plan call was refused for half a day, a line lost among the others) A call the API refuses (a 400: the
   *  request itself is wrong, it will not heal by itself) several times in a row: one clear ERROR line and /health plan */
  noteCall(res, trigger) {
    const c = this.calls;
    const alert = this.S.refusedAlert;
    if (res?.data) {
      if (c.refused >= alert) this.L.log(`plan calls accepted again (after ${c.refused} refused)`);
      c.refused = 0; c.lastOkAt = this.now();
      return;
    }
    c.lastError = String(res?.error || 'no answer').slice(0, 200); c.lastErrorAt = this.now();
    if (!/^bad request/.test(c.lastError)) return; // (a slow net, a rate limit: passes by itself)
    c.refused += 1; c.refusedAll += 1;
    if (c.refused === alert) this.L.log(`ERROR the AI does not choose Nana's jobs: ${c.refused} plan calls in a row refused by the API, code chooses instead (last: ${trigger}, ${c.lastError})`);
  }
  /** /health plan: ok = false while the API refuses the calls; lastOkAt null = no plan by the model since the start */
  health() {
    const c = this.calls; const iso = (t) => (t ? new Date(t).toISOString() : null);
    return { ok: c.refused < this.S.refusedAlert, refused: c.refused, refusedAll: c.refusedAll, lastError: c.lastError, lastErrorAt: iso(c.lastErrorAt), lastOkAt: iso(c.lastOkAt), calls: this.stats.calls, nextByAI: this.stats.nextAI, nextByCode: this.L.stats.codeDecides };
  }
  fall(fallback, why) { this.stats.fallbacks += 1; try { fallback?.(why); } catch (err) { this.L.log(`fallback error: ${err.message}`); } }

  /** Play a checked plan: its first line now, what to remember, the steps as a side tree, a job as the next job. */
  run(plan, { who = null, source = 'ai', trigger = 'ask', text = null, learned = null } = {}) {
    const L = this.L; const now = this.now();
    this.planAt.push(now); this.stats.plans += 1;
    this.last = { plan, source, who, trigger };
    const vars = { who: who || 'bạn' };
    for (const s of plan.steps.filter((x) => x.say && x.first)) L.say(s.say.key ? L.pickLine(s.say.key, { vars, kind: 'reply' }) : s.say.text, { kind: 'reply', pri: 2, who, en: s.say.en ? s.say.en.split('{who}').join(vars.who) : null });
    for (const r of plan.remember || []) if (r.who === who || !who) L.b.memory.note(r.who, r.text, now);
    if (plan.card && plan.cardEn) pairEn(plan.card, plan.cardEn);
    const body = plan.steps.filter((x) => !(x.say && x.first));
    if (body.length) {
      if (L.side.request.length >= 2) { // (two waiting already: the words and the sticker only)
        const st = body.find((x) => x.sticker); if (st) this.sticker(st.sticker, now, true);
      } else {
        const working = !!L.job && !L.asleep();
        const { name, tree } = planTree({ ...plan, steps: body }, { who, putDown: working, back: working ? L.b.state?.spot || null : null });
        L.addTree(name, tree);
        L.side.request.push({ tree: name, who, title: plan.card || 'kế hoạch', plan: true, learned, at: now, ...stripOf(plan.card, plan.cardEn) });
      }
    }
    if (plan.job) L.planJob(plan.job, who, source);
    L.journal(now, { kind: 'plan', trigger, source, who, can: plan.can, steps: plan.steps.length, type: plan.type || undefined, job: plan.job?.id });
    L.log(`plan (${trigger}, ${source}${who ? `, for ${who}` : ''}): ${plan.can ? 'can' : `can't (${plan.why})`}, ${plan.steps.length} steps${plan.job ? `, job ${plan.job.id}` : ''}`);
    if (trigger === 'ask' && source === 'ai' && text) this.keepOdd(text, plan, who);
  }

  // ---------- a viewer's ask the code has no skill for ----------
  /** -> true when the director takes it (the old way is the fallback) */
  onAsk(rec, req, now, fallback) {
    const who = rec.ev.from; const text = rec.ev.text;
    this.stats.asks += 1;
    const tpl = this.matchLearned(text);
    const useTpl = tpl && this.canChange(now);
    if (!useTpl && (!this.available(now) || !this.canChange(now))) return false;
    this.reflex(now, { sticker: useTpl ? 'happy' : 'puzzled' }); // (an easy, doable ask she knows: happy, not puzzled)
    if (useTpl) {
      const r = checkPlan(tpl.plan, { layer: this.L, who, allowJob: false });
      if (r.ok) { this.stats.learnedUsed += 1; tpl.uses = (tpl.uses || 0) + 1; this.b.memory.save(); this.run(r.plan, { who, source: 'learned', learned: tpl.type }); return true; }
      tpl.fail = (tpl.fail || 0) + 1; // (the home changed under it)
    }
    if (!this.available(now)) return false;
    this.ask('ask', { who, text }, (plan) => this.run(plan, { who, source: 'ai', trigger: 'ask', text }), fallback, { allowJob: true });
    return true;
  }

  // ---------- a viewer's "đi xích đu đi" (the home's things, things.js) ----------
  /** the thing is there: the code's own plan (no model): a line, to it, its act, a sticker. Not there: the model says
   *  so knowing the home's things (no made-up swing); no model: the code's line. -> false: the old way */
  onThing(rec, info, now, { morning = false } = {}) {
    const L = this.L; const who = rec.ev.from;
    if (!this.canChange(now)) return false;
    // (owner 20/12) asked by a viewer = honoured whenever she is awake; the hours and the weather only shape her own picks
    const t = pickThing(L, { kinds: info.kinds.join(','), asked: true });
    const cooking = !L.asleep() && /^(cook|bake)$/.test(L.job?.tree || '');
    const soon = !morning && !L.asleep() && cooking; // the stove is on: after the dish
    this.reflex(now, { sticker: t ? 'happy' : 'puzzled' });
    if (t) {
      const w = nowOf(L); const bad = t.fit === 0;
      const C = L.cfg.bt?.thingStay; const k = String(t.kind).toLowerCase();
      const grp = C ? (C.sitting.includes(k) ? 'sit' : C.toys.includes(k) ? 'toy' : null) : null;
      const [lo, hi] = grp ? C[grp + (bad || w.rain || w.snow ? 'Bad' : '')] : [12, 12];
      const stay = Math.round(lo + L.rand() * (hi - lo)); // (a viewer's ask: she stays and enjoys it; data/config thingStay)
      const key = soon ? 'thing.later.cook' : morning ? 'thing.later.morning' : !bad ? 'thing.go' : w.snow ? 'thing.go.snow' : w.rain ? 'thing.go.rain' : w.night ? 'thing.go.night' : 'thing.go.hour';
      const line = L.pickLine(key, { vars: { who, thing: t.name }, kind: 'reply' });
      const r = checkPlan({ can: true, say: line || null, card: `${t.title} cho ${who}`, cardEn: `${toEn(t.title) || 'A little fun'} for ${who}`, steps: [{ go: t.spot }, ...(stay > 20 ? [{ say: { key: 'thing.at' } }] : []), { act: t.act, sec: stay }, { sticker: 'laugh' }] }, { layer: L, who, allowJob: false, asked: true });
      if (r.ok) {
        const mark = L.side.request.length;
        this.run(r.plan, { who, source: 'code', trigger: 'thing' });
        if (soon && L.side.request.length > mark) L.side.request[L.side.request.length - 1].afterJob = L.job; // (waits for the dish to end)
        return true;
      }
    }
    const none = () => L.say(L.pickLine('thing.none', { vars: { who, thing: info.name }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    if (this.available(now)) { this.ask('ask', { who, text: rec.ev.text, thingMissing: info.name }, (plan) => this.run(plan, { who, source: 'ai', trigger: 'ask' }), none, { allowJob: false }); return true; }
    none();
    return true;
  }

  // ---------- a viewer's "ra vườn đi", "vào nhà đi" (the intent action go, places.js GO_PLACES) ----------
  /** She goes there and stays a while, her job pauses. Rain, a place in the open: the rain job of that place (the pens, the
   *  garden's ditch) when it fits the hour, else a short visit; the raincoat is on for both. -> false: not now; 'later': after the dish on
   *  the stove */
  onPlace(rec, id, now) {
    const L = this.L; const who = rec.ev.from; const g = GO_PLACES[id];
    const spot = g && goSpot(L, id);
    if (!spot) return false;
    const w = nowOf(L); const wet = w.rain && goOutside(id);
    const job = wet && g.rainJob ? L.jobs.find((j) => j.id === g.rainJob && L.requestFits(j)) : null;
    if (job) { L.onRequest(rec, { kind: 'job', jobId: job.id, title: job.title, topic: null, short: false }, now); return true; }
    if (!this.canChange(now) || L.side.request.length >= 2) return false;
    const soon = !L.asleep() && /^(cook|bake)$/.test(L.job?.tree || ''); // (the stove is on: after the dish)
    const key = `go.${soon ? 'later' : g.indoor ? 'in' : wet ? 'rain' : 'out'}`;
    const vi = L.pickLine(key, { vars: { who, place: g.vi }, kind: 'reply' });
    const r = checkPlan({ can: true, card: `Nana ${g.indoor ? 'vào' : 'ra'} ${g.vi.replace(/^trong /, '')} cho ${who}`, cardEn: `Nana goes to ${g.en} for ${who}`, steps: [{ go: spot }, ...[...g.acts, g.acts[0]].map((act) => ({ act, sec: 12 })), { sticker: 'happy' }] }, { layer: L, who, allowJob: false, asked: true });
    if (!r.ok) { L.log(`go ${id} refused: ${r.why}`); return false; }
    L.say(vi, { kind: 'reply', pri: 2, who });
    this.reflex(now, { sticker: 'happy' });
    const mark = L.side.request.length;
    this.run(r.plan, { who, source: 'code', trigger: 'go' });
    const mine = L.side.request.length > mark ? L.side.request[L.side.request.length - 1] : null;
    if (mine && soon) mine.afterJob = L.job;
    if (mine && wet) mine.rainGear = true; // (live/outfit.js: the raincoat while she is out)
    return soon ? 'later' : true; // ('later': the dish first, so the bank's words, not "right now")
  }

  // ---------- events: rain / snow starting, a visitor, a donation ----------
  onEvent(kind, extra, fallback, now = this.now()) {
    const sticker = kind === 'rain' ? 'startled' : kind === 'donate' ? 'loving' : 'happy';
    if (kind === 'donate') this.reflex(now, { face: 'love', sticker });
    if (!this.available(now) || !this.canChange(now) || this.L.asleep()) return false;
    if (kind !== 'donate') this.sticker(sticker, now);
    this.stats.events += 1;
    this.ask(kind, extra, (plan) => this.run(plan, { who: extra.who || null, source: 'ai', trigger: kind }), fallback, { important: kind === 'donate', allowJob: false });
    return true;
  }

  // ---------- a viewer's moment (§4) ----------
  /** a chat line that is a moment -> true when handled (a line and maybe a moment) */
  onMoment(rec, m, now, { code = false } = {}) { // (code: the code's own moment, no model call: the brain intent's one call already worded it)
    const L = this.L; const who = rec.ev.from; const K = MOMENT_KINDS[m.kind];
    if (!L.asleep()) this.reflex(now, { face: K.face, sticker: K.sticker }); // (asleep: no face, no sticker: she never wakes)
    const v = { who };
    if (L.asleep()) { // a whisper now (her sleep words), the moment in the morning
      L.say(L.pickLine(`moment.${m.kind}.whisper`, { vars: v, kind: 'reply' }), { kind: 'sleep' });
      if (!this.moments.pending.some((x) => x.who === who && x.kind === m.kind)) this.moments.pending.push({ who, kind: m.kind, at: now });
      this.moments.keep(who, m.kind, now);
      this.b.memory.save();
      return true;
    }
    const a = this.moments.allow(who, m.kind, now);
    if (a === 'done') { L.say(L.pickLine(`moment.${m.kind}.again`, { vars: v, kind: 'reply' }), { kind: 'reply', pri: 2, who }); return true; }
    this.moments.keep(who, m.kind, now);
    if (a === 'busy') { L.say(L.pickLine(`moment.${m.kind}.short`, { vars: v, kind: 'reply' }), { kind: 'reply', pri: 2, who }); return true; }
    if (L.talk.crowded(now)) { // gathered: one moment for all their names
      const g = this.gather.get(m.kind) || { names: [], at: now };
      if (!g.names.includes(who)) g.names.push(who);
      this.gather.set(m.kind, g);
      return true;
    }
    this.play(m.kind, [who], now, code);
    return true;
  }

  /** a moment for these names: the model chooses it (Sonnet), else the code's own (MOMENTS) */
  play(kind, names, now = this.now(), code = false) {
    const L = this.L; const K = MOMENT_KINDS[kind];
    const who = joinNames(names);
    this.stats.moments += 1;
    const byCode = () => {
      const r = checkPlan({ can: true, say: L.pickLine(`moment.${kind}`, { vars: { who }, kind: 'reply' }), steps: [{ moment: K.moment }], card: `Nana ${MOMENTS[K.moment].desc.split(',')[0]} cho ${who}`, cardEn: `A little moment for ${who}` }, { layer: L, who, allowJob: false });
      if (r.ok) this.run(r.plan, { who, source: 'code', trigger: 'moment' });
      else L.say(L.pickLine(`moment.${kind}`, { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    };
    if (code || !this.available(now) || !this.canChange(now)) { byCode(); return; }
    this.ask('moment', { who, moment: kind, names }, (plan) => this.run(plan, { who, source: 'ai', trigger: 'moment' }), byCode, { important: true, allowJob: false });
  }

  /** a person writes: an earlier moment to follow up (once), their birthday a year on */
  followUp(who, now) {
    const f = this.moments.followUp(who, now);
    if (!f) return false;
    this.stats.follows += 1;
    this.sticker(MOMENT_KINDS[f.kind].sticker, now, true);
    this.L.say(this.L.pickLine(f.key, { vars: { who }, kind: 'reply' }), { kind: 'reply', pri: 2, who });
    this.L.journal(now, { kind: 'moment_follow', who, what: f.kind });
    return true;
  }

  // ---------- each step ----------
  step(now) {
    for (const w of this.waits) if (!w.done && !w.late && now - w.at >= w.maxMs) { w.late = true; this.fall(w.fallback, 'late'); }
    this.waits = this.waits.filter((w) => !w.done && !w.late);
    for (const [kind, g] of this.gather) if (now - g.at >= this.S.momentGatherSec * 1000) { this.gather.delete(kind); this.play(kind, g.names, now); }
    // the morning: the home things a viewer asked for in the night (she was asleep): now
    const tm = this.meta.thingsMorning;
    // (interaction-first: she is awake all night but her half hour of sleep: "the morning" = when she is up again)
    if (Array.isArray(tm) && tm.length && !this.L.asleep() && !this.L.bedTime() && !/^(wake|wake-night|bedtime)$/.test(this.L.job?.tree || '') && this.canChange(now)) {
      const x = tm.shift();
      const info = THING_INFO.find((i) => i.kinds[0] === x.kind);
      if (info) this.onThing({ ev: { from: x.who, text: '' }, seq: 0 }, info, now, { morning: true });
      this.b.memory.save();
    }
    // the morning: the moments that came in the night
    const p = this.moments.pending;
    if (p.length && !this.L.asleep() && !this.L.bedTime() && !/^(wake|wake-night|bedtime)$/.test(this.L.job?.tree || '')) {
      const byKind = new Map();
      for (const x of p.splice(0)) byKind.set(x.kind, [...(byKind.get(x.kind) || []), x.who]);
      for (const [kind, names] of byKind) this.play(kind, [...new Set(names)], now);
      this.b.memory.save();
    }
  }

  // ---------- learning (§5) ----------
  keepOdd(text, plan, who = null) {
    const m = this.meta;
    if (!Array.isArray(m.oddAsks)) m.oddAsks = [];
    m.oddAsks.push({ text: clip(normalize(text), 80), type: plan.type || words(text).filter((w) => !STOP.has(w)).slice(0, 2).join('-') || null, plan: stripPlan(plan, who), at: this.now() });
    m.oddAsks = m.oddAsks.slice(-60);
    this.b.memory.save();
  }
  learned() { const m = this.meta; if (!m.learnedPlans || typeof m.learnedPlans !== 'object') m.learnedPlans = {}; return m.learnedPlans; }
  matchLearned(text) {
    const w = new Set(words(text));
    for (const t of Object.values(this.learned())) if (t.status !== 'dropped' && t.match?.length && t.match.every((x) => w.has(x))) return t;
    return null;
  }
  /** a learned template's side tree ended (ok) or broke */
  learnedResult(type, ok) {
    const t = this.learned()[type];
    if (!t) return;
    if (ok) t.ok = (t.ok || 0) + 1; else t.fail = (t.fail || 0) + 1;
    if (t.status === 'trial' && t.ok >= this.S.keepOk) t.status = 'kept';
    if ((t.fail || 0) >= this.S.dropFail) t.status = 'dropped';
    this.b.memory.save();
  }
  /** for the night's reflection: the odd asks grouped by type, the ones seen ≥ learnMin times */
  learnInput() {
    const groups = new Map();
    for (const a of this.meta.oddAsks || []) if (a.type) groups.set(a.type, [...(groups.get(a.type) || []), a]);
    return [...groups].filter(([type, l]) => l.length >= this.S.learnMin && !this.learned()[type]).map(([type, l]) => ({ type, examples: l.slice(-4).map((x) => x.text), plan: l[l.length - 1].plan }));
  }
  /** after the reflection: its plans (or, without them, the code's own from the groups) -> checked templates */
  learnFrom(plans, now = this.now()) {
    const input = this.learnInput();
    const byType = new Map((Array.isArray(plans) ? plans : []).filter((p) => p && p.type).map((p) => [p.type, p]));
    const added = [];
    for (const g of input) {
      const p = byType.get(g.type);
      const raw = p?.steps?.length ? { can: p.can !== false, say: p.say || null, sayEn: p.sayEn || null, steps: p.steps, card: p.card || g.plan.card, cardEn: p.card ? p.cardEn || null : g.plan.cardEn || null } : g.plan;
      const r = checkPlan(raw, { layer: this.L, allowJob: false });
      if (!r.ok) { this.L.log(`learned plan "${g.type}" refused: ${r.why}`); continue; }
      const common = g.examples.map((e) => new Set(words(e).filter((x) => !STOP.has(x))));
      const match = (Array.isArray(p?.match) && p.match.length ? p.match.map((x) => normalize(String(x))).filter((x) => x.length >= 2) : [...common[0]].filter((x) => common.every((s) => s.has(x)))).slice(0, 4);
      if (!match.length) continue;
      this.learned()[g.type] = { type: g.type, title: clip(String(p?.title || g.examples[0]), 60), match, plan: stripPlan(r.plan), status: 'trial', since: dayStamp(now), uses: 0, ok: 0, fail: 0 };
      added.push(g.type);
    }
    this.meta.oddAsks = (this.meta.oddAsks || []).filter((a) => !added.includes(a.type));
    this.writeList(now);
    this.b.memory.save();
    return added;
  }
  writeList(now) {
    const dir = this.b.dataDir ? path.join(this.b.dataDir, 'bt') : null;
    if (!dir) return;
    const rows = Object.values(this.learned()).map((t) => `| ${t.title} | ${t.match.join(', ')} | ${t.status} | ${t.uses || 0} | ${t.ok || 0} | ${t.fail || 0} | ${t.since} |`);
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'learned-plans.md'), `# Kỹ năng Nana tự học (cập nhật ${dayStamp(now)})\n\n| Việc | Từ khớp | Trạng thái | Lần dùng | Được | Hỏng | Từ ngày |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`);
    } catch (err) { this.L.log(`learned list: ${err.message}`); }
  }
}

// a template is for anyone: the name of the person it was made for becomes {who}
function stripPlan(plan, who = null) {
  const gen = (t) => (who && t ? String(t).split(who).join('{who}') : t);
  const steps = plan.steps.map((s) => (s.say ? { kind: 'say', ...(s.say.key ? { key: s.say.key } : { text: gen(s.say.text), ...(s.say.en ? { textEn: gen(s.say.en) } : {}) }), ...(s.first ? { first: true } : {}) } : s.go ? { go: s.go } : s.act ? { act: s.act, sec: s.sec, ...(s.face ? { face: s.face } : {}) } : s.sticker ? { sticker: s.sticker } : s.face ? { face: s.face, sec: s.sec } : s.op ? { kind: s.op.op, item: s.op.op === 'wear' ? (s.op.item || 'none') : s.op.op === 'dance' ? (s.op.id || 'random') : s.op.kind, ...(s.op.sec ? { sec: s.op.sec } : {}) } : null)).filter(Boolean);
  return { can: plan.can, card: gen(plan.card) || null, cardEn: gen(plan.cardEn) || null, steps };
}
function partName(h) { return h >= 5 && h < 11 ? 'sáng' : h >= 11 && h < 17 ? 'chiều' : h >= 17 && h < 21 ? 'tối' : 'đêm'; }
