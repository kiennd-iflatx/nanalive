// (brain intent, docs/BRAIN-INTENT.md, owner-approved 21/12) "The AI understands, the code checks". A viewer line that passed
// the fast paths in code (spam, safety, poll votes, !commands) goes to ONE model call (a quiet room: the reply model; a
// crowded room: the cheap one): it gets the cached action registry, the moment's short delta, the viewer's thread and the
// line, and answers {actions, say, lang, to?, ask_back?}. The validator (validate.js) fixes or drops what is not in the
// registry or not possible now; the actions run through the routes that already exist (the wardrobe, the dances, the
// jobs, the pets…), their limits included; `later` is queued (with an expiry) and checked again when it is due.
// Words: the model's line when the action went through as asked; the route's own line when the route refused or the
// validator changed the choice (the line never promises what is not done).
// Fallback: an API error, no answer within maxSec, the hour's cost cap, a person's share used: the old dictionary routes
// (no model), then a canned line. Switch: config intent.mode off | on (off on the live until the owner's test).
import path from 'node:path';
import { appendJsonl, clip, guessLang, hourStamp, readJson, writeJson } from '../../util.js';
import { hasVi, en as toEn, pairEn } from '../../i18n.js';
import { plain } from '../replies.js';
import { onPerformAsk, ASKS } from '../perform.js';
import { THING_INFO } from '../things.js';
import { registryData, buildRegistry, staticText, availText, stateOf, wearSlot, FARM } from './registry.js';
import { validateReply, checkAction, labelsOf, parseArgs } from './validate.js';
import { intentSystem } from '../../mind/prompt.js';

export const INTENT_DEFAULTS = {
  mode: 'off',            // off | on (config.json: off on the live; config.dev.json: on)
  quietModel: null,       // null = models.reply (Sonnet)
  crowdModel: 'claude-haiku-5-5',
  effort: 'low', maxTokens: 1500,
  maxSec: 6,              // no answer by then: the dictionary routes (a late answer is dropped)
  usdPerHour: 0.6,        // the hour's cap for these calls: above it, the dictionary and canned lines until the next hour
  perPersonPer10Min: 8,   // a person's share of calls; more: the dictionary
  maxInFlight: 3,
  downSec: 60,            // after an API error: the dictionary only, this long
  conflict: 'first',      // two viewers on the same slot within conflictSec: first | poll
  conflictSec: 30,
  // cooldowns [per viewer, per room] in seconds, by action
  cooldowns: { default: [30, 8], wear: [40, 12], pet: [60, 20], farm: [120, 30], thing: [90, 25], go: [60, 20], ride_dog: [120, 60], job: [90, 0], cook: [120, 0], poll: [120, 60], pick: [20, 0], story: [300, 60], study: [300, 60], visitor: [6, 0], name_animal: [60, 0], flag: [0, 0], know: [10, 0], moment: [0, 0], cancel: [0, 0], cannot: [0, 0], dance: [0, 0], sing: [0, 0] },
  laterPerViewer: 2, laterMax: 6, laterAfterJobMin: 20, laterMaxMin: 180, laterClockMaxH: 12,
};
// the bank keys of a route that said no / not now: its own words go out, not the model's
const escRe = (l) => l.map((w) => plain(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const UNKNOWN_WEAR = (ASKS.wear?.unknownItems || []).length ? new RegExp(` (?:${escRe(ASKS.wear.verbs || ['mac', 'deo', 'doi', 'thay', 'wear', 'put on'])}) (?:(?:cai|doi|bo|chiec|mot|a|some|my|the) )*(?:${escRe(ASKS.wear.unknownItems)}) `) : null;
const REFUSED = /(^|\.)(later|again|already|busy|full|calm|asleep|lateNight|sleepDay|quota|unfit|notYet|taken|bad|none|expired|learnNo|learnWhat)(\.en)?$|^(danceAgain|songAgain|danceCalm)(\.en)?$/;

export class Intent {
  constructor(layer) {
    this.L = layer;
    const c = layer.cfg.intent;
    this.S = { ...INTENT_DEFAULTS, ...(typeof c === 'string' ? { mode: c } : c || {}) };
    this.S.cooldowns = { ...INTENT_DEFAULTS.cooldowns, ...(c?.cooldowns || {}) };
    this.waiting = [];            // lines to call for: { rec, at }
    this.inflight = new Map();    // who -> the call on its way
    this.later = [];              // queued actions: { who, rec, action, at, dueAt|afterJob, expires }
    this.used = new Map();        // intent -> [{ who, at }] (cooldowns)
    this.claims = new Map();      // slot -> { who, at, item } (conflicts)
    this.downUntil = -Infinity;
    this.hour = { h: null, usd: 0 };
    this.stats = { lines: 0, calls: 0, hits: 0, chat: 0, actions: 0, fixes: 0, drops: 0, fallbacks: 0, late: 0, errors: 0, capped: 0, shareOut: 0, laterQueued: 0, laterRun: 0, laterDropped: 0, cancels: 0, conflicts: 0, cooldowns: 0, ms: 0, usd: 0, byModel: {} };
    this.log = (s) => layer.log(`intent: ${s}`);
    this.lastSaved = null;
    this.loadLater(layer.b.now()); // (a "later" promise survives a restart: <data dir>/intent-later.json)
  }

  get b() { return this.L.b; }
  /** the registry and its fixed prompt text: built once (the cached part must not change while the brain runs) */
  get reg() {
    if (!this._reg) { this.data = registryData(this.L); this._reg = buildRegistry(this.data); this.labels = labelsOf(this.data); this.text = staticText(this._reg, this.data); }
    return this._reg;
  }
  get system() { if (!this._system) { void this.reg; this._system = intentSystem(this.L.cfg, this.text); } return this._system; }

  enabled() { return this.S.mode === 'on' || this.S.mode === true; }
  /** the flag on, a real mind that can do it (no key / the mock: the old routes) */
  on() { const m = this.b.mind; return this.enabled() && !!m && m.kind !== 'mock' && typeof m.intent === 'function'; }

  view(now, who) { return { reg: this.reg, st: stateOf(this.L, now, who), labels: this.labels, who, textOk: (t) => this.textOk(t) }; }
  textOk(t) { const sf = this.b.safety; return sf.sayIsSafe(t) && !sf.hasBlocked(t) && !sf.hasPersonalData(t); }

  hourUsd(now) { const h = hourStamp(now); if (this.hour.h !== h) this.hour = { h, usd: 0 }; return this.hour.usd; }

  /** A line past the fast paths: true = taken here (its answer comes from the call, or the fallback). false: the old way. */
  takes(rec, now) {
    if (!this.on()) return false;
    const L = this.L; const who = rec.ev.from; const text = rec.ev.text || '';
    if (now < this.downUntil) return false;
    if (this.hourUsd(now) >= this.S.usdPerHour || this.b.cost.overBudget(now)) { this.stats.capped += 1; return false; }
    // a crowded room: the light lines (a greeting, thanks, a laugh…) keep the code's grouped answers, no call
    if (L.talk.busyRoom(now) && L.lightLine(text)) return false;
    this.share = (this.share || []).filter((x) => now - x.at < 10 * 60e3);
    if (this.share.filter((x) => x.who === who).length >= this.S.perPersonPer10Min) { this.stats.shareOut += 1; return false; }
    this.share.push({ who, at: now });
    this.stats.lines += 1;
    this.waiting.push({ rec, at: now });
    L.heard(now);
    L.journal(now, { kind: 'chat_intent', who });
    this.pump(now);
    return true;
  }

  /** start the calls: one viewer's waiting lines (≤ 3) in one call; one call per viewer at a time */
  pump(now) {
    while (this.waiting.length && this.inflight.size < this.S.maxInFlight) {
      const first = this.waiting.find((x) => !this.inflight.has(x.rec.ev.from));
      if (!first) return;
      const who = first.rec.ev.from;
      const mine = this.waiting.filter((x) => x.rec.ev.from === who).slice(-3);
      this.waiting = this.waiting.filter((x) => x.rec.ev.from !== who);
      this.start(who, mine.map((x) => x.rec), now);
    }
  }

  /** the input of one call (also used by the golden-set recorder) */
  input(who, recs, now) {
    const L = this.L; const b = this.b;
    const st = stateOf(L, now, who);
    const M = L.cfg.models;
    const crowd = L.talk.busyRoom(now);
    const p = b.memory.people?.[who];
    return {
      system: this.system, avail: availText(this.reg, st), chat: b.cleanChat(recs),
      thread: L.threadFor([who], now, recs), queued: this.later.filter((x) => x.who === who).map((x) => ({ intent: x.action.intent, args: x.action.args })),
      person: p?.facts?.length ? { name: who, facts: p.facts.slice(-4) } : null,
      songs: L.live?.show?.block(recs, now) || null, // (the song show: what she can sing, what she offered this viewer)
      model: crowd ? this.S.crowdModel : (this.S.quietModel || M.reply), effort: this.S.effort, maxTokens: this.S.maxTokens,
    };
  }

  start(who, recs, now) {
    const input = this.input(who, recs, now);
    const call = { who, recs, at: now, done: false, late: false, model: input.model };
    this.inflight.set(who, call);
    this.stats.calls += 1; this.stats.byModel[input.model] = (this.stats.byModel[input.model] || 0) + 1;
    Promise.resolve(this.b.mind.intent(input))
      .then((res) => this.onAnswer(call, res))
      .catch((err) => { this.log(`error: ${err.message}`); this.fail(call, 'error'); });
  }

  step(now) {
    for (const call of [...this.inflight.values()]) {
      if (!call.done && now - call.at > this.S.maxSec * 1000) { call.late = true; this.inflight.delete(call.who); this.stats.late += 1; this.fail(call, 'slow'); }
    }
    this.pump(now);
    this.runLater(now);
  }

  onAnswer(call, res) {
    const L = this.L; const now = L.now();
    const usd = L.cost(res, 'intent') || 0;
    this.hourUsd(now); this.hour.usd += usd; this.stats.usd += usd;
    if (res?.ms) this.stats.ms += res.ms;
    if (call.late) { this.log(`answer for ${call.who} after ${Math.round((now - call.at) / 100) / 10} s: dropped (the old routes answered)`); return; }
    call.done = true;
    if (this.inflight.get(call.who) === call) this.inflight.delete(call.who);
    if (!res || res.error || !res.data) { this.stats.errors += 1; this.fail(call, res?.error || 'no answer'); return; }
    this.stats.hits += 1;
    this.act(call, res.data, now);
    this.pump(now);
  }

  /** the old way for these lines: the dictionary routes with no model, then a canned line */
  fail(call, why) {
    const L = this.L; const now = L.now();
    if (!call.late) call.done = true;
    if (this.inflight.get(call.who) === call) this.inflight.delete(call.who);
    this.stats.fallbacks += 1;
    if (why !== 'slow') this.downUntil = now + this.S.downSec * 1000;
    this.log(`fallback (${why}) for ${call.who}: the dictionary`);
    for (const rec of call.recs) { rec.noModel = true; L.legacyRoute(rec, now); }
  }

  /** the model's answer -> checked -> done and said */
  act(call, data, now) {
    const L = this.L; const rec = call.recs[call.recs.length - 1]; const who = call.who;
    const view = this.view(now, who);
    const v = validateReply(data, view);
    this.stats.fixes += v.fixes.length; this.stats.drops += v.drops.length;
    if (!v.actions.length) this.stats.chat += 1;
    const lang = this.langOf(rec, v.lang);
    if (/^[a-z]{2}$/.test(v.lang || '')) L.setViewerLang(who, v.lang); // (it read the line: every later line to them is in it)
    // (TEST 21/12: "what songs do you know?" got only her question back) with no action: her answer AND her question when both fit, else the answer; no answer: the question
    const both = v.askBack && !v.actions.length ? (!v.say || v.askBack.includes(v.say) ? v.askBack : v.say.includes(v.askBack) || v.say.length + v.askBack.length + 1 > L.cfg.limits.sayMaxChars ? v.say : `${v.say} ${v.askBack}`) : v.say;
    let say = this.cleanSay(both, rec, lang);
    const results = [];
    for (const a of v.actions) results.push(this.run(a, rec, now, { asked: true, say }));
    // an action dropped as not possible now: its route says why (a dance a moment ago…), else the bank's "not now"
    for (const d of v.drops) {
      if (!d.notNow) continue;
      const raw = (data.actions || []).find((x) => x?.intent === d.intent) || { intent: d.intent, args: {} };
      const r = ['dance', 'sing', 'story', 'study', 'farm', 'ride_dog', 'poll'].includes(d.intent) ? this.capture(() => this.exec({ intent: d.intent, args: { ...(d.intent === 'sing' ? parseArgs(raw.args) : raw.args || {}) } }, rec, now)) : null;
      results.push({ ok: false, refused: true, lines: r?.lines?.length ? r.lines : [this.bankLine('intent.notNow', rec)].filter(Boolean) });
    }
    const said = [];
    const refused = results.filter((r) => r.refused);
    const good = results.filter((r) => r.ok && !r.refused);
    // the words: the model's line when everything went as asked; the route's when it refused or the choice changed
    if (good.length && !refused.length && say && !good.some((r) => r.fixed || r.routeWords)) said.push({ text: say });
    else if (refused.length && !good.length) said.push(...refused[0].lines);
    else if (good.length) {
      const own = good.find((r) => r.lines.length && (r.fixed || r.routeWords || !say));
      if (own) said.push(...own.lines.slice(0, own.show ? 2 : 1)); else if (say) said.push({ text: say });
      if (refused.length && refused[0].lines[0]) said.push(refused[0].lines[0]);
    } else if (say) said.push({ text: say });
    // never silent (dev 21/12: "bay đi" -> cannot with no usable line): a cute no for cannot, else a canned line
    if (!said.length) said.push(this.bankLine(v.actions.some((a) => a.intent === 'cannot') ? 'intent.cannot' : 'canned', rec));
    for (const s of said.slice(0, 2)) {
      if (s.opts) L.say(s.text, s.opts);
      else L.say(s.text, { kind: 'reply', pri: 2, who, lang });
    }
    this.stats.actions += v.actions.length;
    this.b.inbox.ack(call.recs.map((r) => r.seq));
    const row = { at: now, who, text: call.recs.map((r) => r.ev.text).join(' / '), model: call.model, ms: now - call.at, actions: v.actions.map((a) => ({ intent: a.intent, args: a.args, ...(a.later ? { later: a.later } : {}) })), fixes: v.fixes, drops: v.drops, say: said.map((s) => s.text), ...(said[0]?.text !== v.say ? { modelSay: v.say } : {}) };
    try { appendJsonl(path.join(this.b.dataDir, 'intent-review.jsonl'), row); } catch { /* the review file is best-effort */ }
    L.journal(now, { kind: 'intent', who, actions: v.actions.map((a) => a.intent), fixes: v.fixes.length, drops: v.drops.length });
    this.log(`${who}: ${v.actions.map((a) => `${a.intent}${Object.keys(a.args).length ? JSON.stringify(a.args) : ''}${a.later ? ` later ${JSON.stringify(a.later)}` : ''}`).join(', ') || 'chat'}${v.fixes.length ? ` | fixed: ${v.fixes.join('; ')}` : ''}${v.drops.length ? ` | dropped: ${v.drops.map((d) => `${d.intent} (${d.why})`).join('; ')}` : ''}`);
  }

  /** the viewer's language: the model's when it gave one (it reads "doi non khac plz" as Vietnamese, the code's guess says en) */
  langOf(rec, modelLang) {
    const m = /^[a-z]{2}$/.test(modelLang || '') ? modelLang : null;
    return m || this.L.langOf(rec) || 'vi';
  }

  /** the model's line, filtered: safety, length, no links, the viewer's language (an English viewer never gets Vietnamese),
   *  no garment she does not have */
  cleanSay(s, rec, lang = this.langOf(rec, null)) {
    if (!s || typeof s !== 'string') return null;
    let t = s.replace(/https?:\/\/\S+|www\.\S+/g, '').replace(/\s+/g, ' ').trim();
    if (!t || !this.textOk(t)) return null;
    // a garment she does not have, right after a wear verb ("mặc đồ ngủ", "đi dép"): never said. (dev 21/12: the bare word list
    // took "đẹp" for "dép" once the accents are gone, so only verb + item counts)
    const bare = (this.L.live?.show?.titles() || []).reduce((x, n) => x.split(n).join(' '), t); // (a song's title is a name: "Ò Ó O…" in an English line is fine)
    const p = ` ${plain(bare).replace(/[^a-z0-9]+/g, ' ')} `;
    if (UNKNOWN_WEAR && UNKNOWN_WEAR.test(p)) return null;
    const g = lang;
    if (g === 'en' && hasVi(bare)) t = toEn(t) || null;
    else if (g === 'vi' && !hasVi(bare) && /[a-z]{3,} [a-z]{3,}/i.test(t)) t = null; // (dev 21/12: "doi non khac plz" got English: a Vietnamese viewer gets Vietnamese, the route's line then)
    return t ? clip(t, this.L.cfg.limits.sayMaxChars) : null;
  }

  bankLine(key, rec, vars = {}) {
    const L = this.L; const vi = L.pickLine(key, { vars: { who: rec.ev.from, ...vars }, kind: 'reply' });
    const en = L.langOf(rec) === 'en' ? toEn(vi) : null; // (an English viewer: its English, i18n/intent.en.json)
    return { text: en || vi, opts: { kind: 'reply', pri: 2, who: rec.ev.from, ...(en ? { lang: 'en' } : {}) } };
  }

  /** a route run with its words held: { r, keys, lines } */
  capture(fn) { return this.L.capture(fn); }

  /** one checked action: now, or queued as later -> { ok, refused, fixed, routeWords, lines } */
  run(a, rec, now, { asked = false, say = null } = {}) {
    const who = rec.ev.from;
    if (a.later && asked) return this.queueLater(a, rec, now);
    if (a.intent === 'cancel') return { ok: true, routeWords: true, lines: [this.cancel(who, rec, now)] };
    if (a.intent === 'cannot') { if (a.args.wish) this.b.memory.wish(a.args.wish, now); return { ok: true, lines: [] }; }
    const cf = this.conflict(a, who, now);
    if (cf) return cf === true ? { ok: true, routeWords: true, lines: [] } : { ok: false, refused: true, lines: [this.bankLine('intent.conflict', rec, { other: cf })] };
    const cd = this.cooldown(a.intent, who, now);
    if (cd) { this.stats.cooldowns += 1; return { ok: false, refused: true, lines: [this.bankLine('intent.cooldown', rec)] }; }
    const c = this.capture(() => this.exec(a, rec, now, say));
    if (c.r === false && !c.lines.length) return { ok: false, refused: true, lines: [this.bankLine('intent.notNow', rec)] };
    const refused = c.keys.some((k) => REFUSED.test(k));
    if (!refused) this.mark(a.intent, who, now);
    return { ok: true, refused, fixed: a.fixed && !(a.intent === 'sing' && this.L.live?.show?.on()), routeWords: a.intent === 'know' || c.r === 'later' || c.r === 'show' || (a.intent === 'flag' && c.lines.length > 0), show: c.r === 'show', lines: c.lines };
  }

  cooldown(intent, who, now) {
    const [vs, rs] = this.S.cooldowns[intent] || this.S.cooldowns.default;
    const list = (this.used.get(intent) || []).filter((x) => now - x.at < Math.max(vs, rs) * 1000);
    this.used.set(intent, list);
    return list.some((x) => (x.who === who ? now - x.at < vs * 1000 : now - x.at < rs * 1000));
  }
  mark(intent, who, now) { const list = this.used.get(intent) || []; list.push({ who, at: now }); this.used.set(intent, list); }

  /** the same slot (a hat, the outfit, her next job) from another viewer within conflictSec: their name (first come), or
   *  true when a quick poll was started (conflict: poll), or null (no clash) */
  conflict(a, who, now) {
    const key = a.intent === 'wear' ? `wear:${wearSlot(a.args.item)}` : a.intent === 'job' || a.intent === 'cook' ? 'job' : null;
    if (!key) return null;
    const c = this.claims.get(key);
    if (c && c.who !== who && now - c.at < this.S.conflictSec * 1000) {
      this.stats.conflicts += 1;
      const polls = this.L.live?.on?.('polls') ? this.L.live.polls : null;
      if (this.S.conflict === 'poll' && a.intent === 'wear' && polls && !polls.isOn()) {
        const mine = a.args.item; const theirs = c.item;
        const label = (id) => (this.data.wardrobe.find((w) => w.id === id)?.vi || id);
        if (polls.start({ question: `${c.who} vs ${who}: Nana mặc gì đây?`, questionEn: `${c.who} vs ${who}: which one?`, options: [{ label: label(theirs) }, { label: label(mine) }], durationMin: 1, source: 'conflict', onWin: (o) => { const id = o.label === label(mine) ? mine : theirs; if (this.data.wardrobe.some((w) => w.id === id)) this.L.wear.choose({ item: id, who: null }); return true; } }, now)) return true;
      }
      return c.who;
    }
    this.claims.set(key, { who, at: now, item: a.args.item || a.args.job || a.args.dish || null });
    return null;
  }

  /** an action through its route (the words go to the capture) -> what the route returned */
  exec(a, rec, now, say = null) {
    const L = this.L; const live = L.live; const who = rec.ev.from; const x = a.args;
    const lang = L.langOf(rec) === 'en' ? 'en' : 'vi';
    if (x.dish && x.dish_en) pairEn(x.dish, x.dish_en); // (the English the model gave with a Vietnamese dish / topic)
    if (x.topic && x.topic_en) pairEn(x.topic, x.topic_en);
    switch (a.intent) {
      case 'wear': {
        const m = /^(other|off)_(hat|neck|outfit)$/.exec(x.item);
        const pa = x.item === 'own' ? { kind: 'wear', plain: true } : m ? (m[1] === 'other' ? { kind: 'wear', pick: m[2], slot: m[2] } : { kind: 'wear', item: null, slot: m[2] }) : { kind: 'wear', item: x.item, slot: wearSlot(x.item) };
        return onPerformAsk(L, rec, pa, now);
      }
      case 'dance': return onPerformAsk(L, rec, { kind: 'dance', id: x.dance && x.dance !== 'any' ? x.dance : null }, now);
      case 'sing': L.onRequest(rec, { kind: 'perform', title: 'Hát cho người xem', act: 'life_hum', short: true, wish: null, topic: 'hát', song: { ...x, say } }, now); return live?.show?.ownWords ? 'show' : true; // (ownWords: the show's line goes out, not the model's)
      case 'job': { // (the kind asked: the entry of that kind that fits the hour now)
        const g = this.data.jobs.find((j) => j.id === x.job); const ents = (g?.ids || [x.job]).map((id) => L.jobs.find((j) => j.id === id)).filter(Boolean);
        const e = ents.find((j) => !j.variant && L.requestFits(j)) || ents.find((j) => L.requestFits(j)) || ents[0]; if (!e) return false; L.onRequest(rec, { kind: 'job', jobId: e.id, title: e.title, topic: x.topic || null, short: false }, now); return true; }
      case 'cook': L.onRequest(rec, { kind: 'cook', title: `Làm ${x.dish}`, topic: x.dish, short: false }, now); return true;
      case 'know': L.talk.onAsk(rec, { kind: x.kind || 'recipes', topic: x.topic || null, blocked: false }, now); return true;
      case 'pet': return onPerformAsk(L, rec, { kind: 'pet', animal: x.animal, how: x.how || 'pet' }, now);
      case 'farm': {
        const pat = x.how === 'pat' && (this.data.patFarm || []).includes(x.animal);
        const f = (ASKS.farm || []).find((y) => y.animal === x.animal && (pat ? y.act : y.job));
        return onPerformAsk(L, rec, pat ? { kind: 'farm', animal: x.animal, act: f?.act || 'life_pat_sheep' } : { kind: 'farm', animal: x.animal, job: FARM[x.animal] }, now);
      }
      case 'ride_dog': return live?.on?.('pets') ? live.pets.request(who, now) : onPerformAsk(L, rec, { kind: 'ride' }, now);
      case 'thing': { const info = THING_INFO.find((t) => t.kinds.includes(x.thing)); return info ? L.director.onThing(rec, info, now) : false; }
      case 'go': return L.director.onPlace(rec, x.place, now);
      case 'story': return live?.on?.('schedule') ? live.schedule.request(who, now) : false;
      case 'study': return live?.on?.('study') ? live.study.request(who, now) : false;
      case 'poll': return live?.on?.('polls') ? live.polls.create(who, rec.ev.text || '', x.options || null, now, x.options_en || null) : false;
      case 'pick': return live?.on?.('picks') ? live.picks.play(x.pick, who, lang, now) : false;
      case 'name_animal': return live?.on?.('names') ? live.names.propose(who, x.animal, x.name, now) : false;
      case 'visitor': {
        const V = live?.visitorsOn?.() ? live.visitors : null; if (!V) return false;
        const v = x.target ? [...V.present.values()].find((y) => y.name === x.target) : V.byKey(V.keyOf(rec.ev));
        return v ? V.runCommand(v, x.cmd, now) : false;
      }
      case 'flag': return live?.on?.('flags') ? live.flags.fromIntent(rec, x.code, now) : false; // (the viewer said where they are from: the flag on their tag, a canned welcome)
      case 'moment': return L.director.onMoment(rec, { kind: x.kind }, now, { code: true });
      default: return false;
    }
  }

  // ---------- later ----------

  queueLater(a, rec, now) {
    const who = rec.ev.from; const S = this.S;
    if (this.later.filter((x) => x.who === who).length >= S.laterPerViewer || this.later.length >= S.laterMax) return { ok: false, refused: true, lines: [this.bankLine('intent.full', rec)] };
    const l = a.later; const item = { who, rec: { ev: { ...rec.ev }, seq: rec.seq, at: rec.at }, action: { intent: a.intent, args: a.args }, at: now };
    if (l.afterJob) { item.afterJob = this.L.job || null; item.expires = now + S.laterAfterJobMin * 60e3; }
    else if (l.atMin) { item.dueAt = now + l.atMin * 60e3; item.expires = item.dueAt + 15 * 60e3; }
    else if (l.atClock) {
      const [hh, mm] = l.atClock.split(':').map(Number); const dh = ((hh + mm / 60 - this.L.hour()) % 24 + 24) % 24;
      if (dh > S.laterClockMaxH) return { ok: false, refused: true, lines: [this.bankLine('intent.notNow', rec)] };
      item.dueAt = now + dh * 3600e3; item.expires = item.dueAt + 20 * 60e3;
    }
    this.later.push(item);
    this.saveLater();
    this.stats.laterQueued += 1;
    this.log(`later for ${who}: ${a.intent} ${JSON.stringify(a.args)} ${JSON.stringify(l)}`);
    this.L.journal(now, { kind: 'intent_later', who, what: a.intent });
    return { ok: true, lines: [this.bankLine('intent.later', rec)] };
  }

  // ---------- later, kept on disk (<data dir>/intent-later.json: the profile's own, git-ignored with the data dirs) ----------
  // Only what is needed to do it later: who, the viewer's line (from, text, src), the action, when it was asked, when it is due /
  // expires. afterJob is a flag (the job object is gone after a restart). Intent mode off: no file is read or written.
  laterFile() { return path.join(this.b.dataDir, 'intent-later.json'); }

  saveLater() {
    if (!this.enabled()) return;
    try {
      const items = this.later.map((x) => ({ who: x.who, ev: { from: x.rec.ev.from, text: x.rec.ev.text, ...(x.rec.ev.src ? { src: x.rec.ev.src } : {}) }, action: x.action, at: x.at, ...(x.dueAt != null ? { dueAt: x.dueAt } : {}), ...(x.afterJob !== undefined ? { afterJob: true } : {}), expires: x.expires }));
      const body = JSON.stringify(items);
      if (body === this.lastSaved) return;
      writeJson(this.laterFile(), { v: 1, items });
      this.lastSaved = body;
    } catch (err) { this.log(`later not saved: ${err.message}`); }
  }

  /** at start: what is on the disk, each item checked again (shape, limits, time); a missing / broken / tampered file: an empty queue and a log line */
  loadLater(now) {
    if (!this.enabled()) return;
    let raw;
    try { raw = readJson(this.laterFile(), undefined); } catch { raw = undefined; }
    if (raw === undefined) return;
    const S = this.S; const items = Array.isArray(raw?.items) ? raw.items : null;
    if (!items) { this.log('later file unreadable: ignored'); return; }
    const num = (v) => typeof v === 'number' && Number.isFinite(v);
    const str = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;
    const maxLife = (Math.max(S.laterClockMaxH * 60, S.laterMaxMin) + 40) * 60e3; // the furthest a real item can expire from its asking
    const out = []; let bad = 0; let expired = 0; let over = 0;
    for (const x of items.slice(0, 50)) {
      try {
        const a = x?.action; const ev = x?.ev;
        const ok = x && typeof x === 'object' && str(x.who, 60) && ev && typeof ev === 'object' && ev.from === x.who && typeof ev.text === 'string' && ev.text.length <= 600 && (ev.src == null || str(ev.src, 20))
          && a && typeof a === 'object' && str(a.intent, 40) && /^[a-z_]+$/i.test(a.intent) && a.args && typeof a.args === 'object' && !Array.isArray(a.args) && JSON.stringify(a.args).length <= 600
          && num(x.at) && num(x.expires) && (x.dueAt == null || num(x.dueAt)) && (x.afterJob == null || x.afterJob === true) && (num(x.dueAt) || x.afterJob === true);
        if (!ok || x.expires > now + maxLife || (num(x.dueAt) && x.dueAt > now + maxLife)) { bad += 1; continue; }
        if (now > x.expires) { expired += 1; this.stats.laterDropped += 1; this.log(`later expired while off: ${a.intent} for ${x.who}`); continue; }
        if (out.filter((y) => y.who === x.who).length >= S.laterPerViewer || out.length >= S.laterMax) { over += 1; continue; }
        const item = { who: x.who, rec: { ev: { from: x.who, text: ev.text, ...(ev.src ? { src: ev.src } : {}) }, seq: null, at: x.at }, action: { intent: a.intent, args: JSON.parse(JSON.stringify(a.args)) }, at: x.at, expires: x.expires };
        // afterJob: the job she was in is gone with the old brain, so "after it" is over: due once the brain has settled (20 s), the
        // asking time and the expiry stay (laterAfterJobMin from asking)
        if (num(x.dueAt)) item.dueAt = x.dueAt;
        if (x.afterJob === true) item.dueAt = Math.max(num(x.dueAt) ? x.dueAt : 0, now + 20e3);
        out.push(item);
      } catch { bad += 1; }
    }
    this.later = out;
    this.log(`later loaded: ${out.length} kept${expired ? `, ${expired} expired` : ''}${bad ? `, ${bad} unreadable` : ''}${over ? `, ${over} over the limits` : ''}${items.length > 50 ? ', file cut at 50' : ''}`);
    if (out.length !== items.length) this.saveLater();
  }

  /** a due later action: checked again now (the moment changed), then done; one a step */
  runLater(now) {
    if (!this.later.length) return;
    const L = this.L;
    const gone = this.later.filter((y) => now > y.expires);
    for (const x of gone) { this.stats.laterDropped += 1; this.log(`later expired: ${x.action.intent} for ${x.who}`); }
    if (gone.length) { this.later = this.later.filter((y) => now <= y.expires); this.saveLater(); }
    if (L.asleep() || L.crisis() || L.side.request.length) return;
    const due = this.later.find((y) => (y.dueAt != null ? now >= y.dueAt : (L.job !== y.afterJob || now - y.at > 4 * 60e3)));
    if (!due) return;
    this.later = this.later.filter((y) => y !== due);
    this.saveLater(); // (taken out before it is done: a crash in the middle never does it twice)
    const c = checkAction(due.action, this.view(now, due.who));
    if (!c.ok) { this.stats.laterDropped += 1; this.log(`later dropped at its time: ${c.why}`); try { appendJsonl(path.join(this.b.dataDir, 'intent-review.jsonl'), { at: now, who: due.who, later: due.action, drop: c.why }); } catch { /* */ } return; }
    this.stats.laterRun += 1;
    const r = this.run({ ...c.action, later: null }, due.rec, now);
    for (const s of r.lines.slice(0, 1)) L.say(s.text, s.opts || { kind: 'reply', pri: 2, who: due.who });
    this.log(`later done: ${due.action.intent} for ${due.who}`);
  }

  /** "thôi khỏi": what this viewer asked and is still waiting goes (the later queue, a queued job, a wanted ride / story /
   *  study, a promise, a short request not started) -> the line to say */
  cancel(who, rec, now) {
    const L = this.L; let n = 0;
    const drop = (arr, f) => { const k = arr.filter(f); n += k.length; return arr.filter((x) => !f(x)); };
    this.later = drop(this.later, (x) => x.who === who);
    this.saveLater();
    if (L.queue?.items) L.queue.items = drop(L.queue.items, (x) => x.who === who);
    L.promised = drop(L.promised || [], (x) => x.who === who);
    const running = L.sideInst?.request ? L.side.request[0] : null;
    L.side.request = drop(L.side.request, (x) => x.who === who && x !== running);
    for (const k of ['pets', 'schedule', 'study']) { const m = L.live?.[k]; if (m?.want?.who === who) { m.want = null; n += 1; } }
    if (L.decision?.ready?.requestedBy === who) { L.decision.ready = null; n += 1; }
    this.stats.cancels += 1;
    L.journal(now, { kind: 'intent_cancel', who, n });
    return this.bankLine(n ? 'intent.cancel' : 'intent.cancelNone', rec);
  }

  health() {
    const s = this.stats; const answered = s.hits || 0;
    return { mode: this.enabled() ? 'on' : 'off', active: this.on(), lines: s.lines, calls: s.calls, hits: s.hits, chatOnly: s.chat, actions: s.actions, fixes: s.fixes, drops: s.drops, fallbacks: s.fallbacks, late: s.late, errors: s.errors, capped: s.capped, shareOut: s.shareOut, avgMs: answered ? Math.round(s.ms / answered) : null, usd: Math.round(s.usd * 1e4) / 1e4, usdPerLine: answered ? Math.round((s.usd / answered) * 1e5) / 1e5 : null, usdThisHour: Math.round(this.hour.usd * 1e4) / 1e4, later: this.later.length, laterRun: s.laterRun, laterDropped: s.laterDropped, cancels: s.cancels, conflicts: s.conflicts, cooldowns: s.cooldowns, byModel: s.byModel };
  }
}
