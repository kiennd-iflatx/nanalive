// The brain: one worker that receives tab messages, keeps the durable inbox, mood and memory,
// asks the gate when to wake the mind, validates what the mind proposes, and sends commands
// to the tab one at a time (outbox with rate limits). Time comes from this.now().
import path from 'node:path';
import { Inbox } from './inbox.js';
import { Gate } from './gate.js';
import { Mood } from './mood.js';
import { Memory } from './memory.js';
import { Safety } from './safety.js';
import { CostMeter } from './cost.js';
import { loadLore, matchLore } from './lore.js';
import { homeLore } from './bt/home-facts.js';
import { loadCatalog, MusicPlayer, trackUrl } from './music.js';
import { validateCommands, SayLimiter, TAB_OPS } from './commands.js';
import { parseTabMessage, makeCmd, OPTIONAL_OPS } from './protocol.js';
import { Feed } from './feed.js';
import { MockMind } from './mind/mock.js';
import { appendJsonl, guessLang, clip, dayStamp, seededRandom } from './util.js';
import { SceneLayer } from './scene/index.js';
import { BtLayer } from './bt/layer.js';
import { setClockMode } from './bt/clock.js';
import { I18nGuard } from './i18n-guard.js';
import { onMissed, enOf } from './i18n.js';

const BODY_IDLE_SEC = 30;

export class Brain {
  constructor({ cfg, mind = null, now = () => Date.now(), log = () => {}, durable = true, seed = 7 }) {
    this.cfg = cfg;
    setClockMode(process.env.NANA_CLOCK || cfg.clock); // (interaction-first: the live clock, real Vietnam time by default)
    this.now = now;
    this.log = log;
    const data = cfg.paths.data;
    this.dataDir = data;
    this.tracks = loadCatalog(cfg.paths.music);
    this.lore = [...loadLore(path.join(cfg.paths.persona, 'lore')), ...homeLore()];
    this.safety = new Safety(cfg);
    this.mock = new MockMind(cfg, { seed });
    this.mind = mind || this.mock;
    this.inbox = new Inbox(durable ? path.join(data, 'inbox.jsonl') : null, { dedupeSec: cfg.gate.dedupeSec });
    this.gate = new Gate(cfg.gate);
    this.mood = new Mood({}, now());
    this.memory = new Memory(data, cfg.paths.persona);
    this.cost = new CostMeter(data, cfg);
    this.limiter = new SayLimiter(cfg.limits);
    this.state = {};
    this.seenSpots = new Set(cfg.spots);
    this.send = null;
    this.busy = false;
    this.queue = [];
    this.inFlight = null;
    this.idleSince = now();
    this.bodyOn = null;
    this.musicNow = null;
    this.musicOn = true; // (test profile: the owner's button; in memory only)
    this.music = new MusicPlayer({ cfg, rand: seededRandom(seed + 11) });
    this.studyOn = false;
    this.catalogAt = now();
    this.lastRealAt = null;
    this.sent = []; // every command sent (for tests / replay)
    this.feed = new Feed(); // (interact) the viewers' lines and Nana's, for the owner's page (:7790)
    this.seed = seed;
    // (owner 21/12: English is the main line everywhere) every shown text that goes out without English: a log line, /health i18n
    this.i18n = new I18nGuard({ log: (s) => this.log(s), names: () => (this.bt ? this.bt.namesNow() : []) });
    onMissed((hole, value) => this.i18n.note(`word ${hole}`, value));
    this.memory.backup(now());
    // Brain v2 (BRAIN-V2-DEV, config bt.enabled): the acting map (behaviour trees, src/bt/). Else the scene layer
    // (SCENES-DEV, config scenes.enabled). Either way Nana always has a job; the gate/think loop then only runs the
    // nightly reflection. Both have the same small interface, so the rest of the brain does not care which.
    this.scenes = cfg.bt?.enabled ? new BtLayer(this) : cfg.scenes?.enabled ? new SceneLayer(this) : null;
    this.bt = this.scenes instanceof BtLayer ? this.scenes : null;
  }

  attach(send) { this.send = send; }

  detach() {
    this.send = null;
    this.queue = [];
    this.inFlight = null;
    this.bodyOn = null;
  }

  // Raw message from the tab.
  onMessage(raw) {
    const now = this.now();
    const p = parseTabMessage(raw);
    if (!p.ok) { this.log(`ignored tab message: ${p.why}`); return; }
    const m = p.msg;
    if (m.t === 'hello') {
      this.limiter.start(now);
      this.queue = []; this.inFlight = null; this.bodyOn = null; this.musicNow = null;
      this.gate.push({ ev: m }, now);
      if (this.scenes) {
        this.scenes.onHello(now);
        for (const rec of this.inbox.recover(now)) if (rec.ev.kind === 'chat') this.scenes.onChat(rec, now); else this.inbox.ack([rec.seq]);
      } else {
        for (const rec of this.inbox.recover(now)) this.gate.push(rec, now); // events from before a restart
      }
      if (!this.musicOn) this.queue.push({ op: 'music', url: null, title: null, volume: null, fade: 0.5 });
      this.sendNow('body', { on: true });
      return;
    }
    if (m.t === 'state') {
      const prevWeather = this.state.weather;
      this.state = m; this.stateAt = now;
      this.mood.setHour(m.hour);
      if (m.spot) this.seenSpots.add(m.spot);
      if (m.spots && typeof m.spots === 'object') { for (const k of Object.keys(m.spots).slice(0, 200)) this.seenSpots.add(k); if (this.scenes) this.scenes.vocab.setWorld(m); if (this.bt) this.bt.vocab.setWorld(m); }
      if (prevWeather && m.weather && prevWeather !== m.weather) this.onEvent({ t: 'event', kind: 'weather', from: prevWeather, to: m.weather }, now);
      return;
    }
    this.onEvent(m, now);
  }

  /** spam line (promo / "buy viewers" bots): true = dropped silently (no reply, no feed, no viewer, no diary); counted per day */
  dropSpam(from, text, src, now = this.now()) {
    if (!this.safety.isSpam(from, text)) return false;
    const d = new Date(now).toISOString().slice(0, 10);
    if (this.spamDay !== d) { this.spamDay = d; this.spamDropped = 0; }
    this.spamDropped += 1;
    this.log(`[chat] spam dropped (${src || 'chat'}) ${String(from).slice(0, 40)}`);
    return true;
  }

  onEvent(ev, now) {
    if (ev.kind === 'done') { this.onDone(ev, now); return; }
    // (bug batch 20/12) every chat line seen is logged; a rude NAME is never kept nor said: the viewer is "bạn" (the line is still answered)
    // (visitors wave 1) the page's visitor events (arrived / left / near): the visitors' own state only, never the model
    if (ev.kind === 'visitor' && ev.action) { if (this.bt?.live?.visitorsOn()) this.bt.live.visitors.onPage(ev, now); return; }
    if (ev.kind === 'song') { this.bt?.live?.show?.onPage(ev, now); return; } // (the song show: started / ended)
    if (ev.kind === 'chat') {
      if (this.dropSpam(ev.from, ev.text, ev.src, now)) return;
      if (ev.vkey == null) ev = { ...ev, vkey: String(ev.from || '').trim().toLowerCase().slice(0, 40) }; // (visitors: who they are, before a rude name is masked)
      const bad = typeof ev.from === 'string' && this.safety.hasBlocked(ev.from);
      const mask = (t) => (this.safety.hasBlocked(t) ? '[lời thô ẩn]' : t);
      this.log(`[chat] ${bad ? 'bạn (tên thô ẩn)' : ev.from}${ev.src ? ` (${ev.src})` : ''}: ${mask(String(ev.text || '')).slice(0, 140)}`);
      if (bad) ev = { ...ev, from: 'bạn', badName: true };
    }
    const rec = this.inbox.add(ev, now);
    if (!rec) return; // duplicate
    switch (ev.kind) {
      case 'chat':
        this.mood.apply('chat', now);
        this.feed.push('viewer', ev.from, ev.text, now, { src: ev.src });
        if (this.safety.isCrisis(ev.text)) { this.onCrisis(rec, now); return; }
        this.memory.seePerson(ev.from, now);
        if (this.scenes) { this.scenes.onChat(rec, now); return; }
        break;
      case 'visitor': case 'near':
        this.mood.apply(ev.kind, now);
        this.memory.seePerson(ev.who.name, now);
        this.memory.journal(now, { kind: ev.kind, who: ev.who.name });
        break;
      case 'left': this.mood.apply('left', now); break;
      case 'weather': if (ev.to) this.state.weather = ev.to; this.mood.apply(/rain|storm|mua|mưa/i.test(ev.to || '') ? 'rain' : 'sun', now); this.memory.journal(now, { kind: 'weather', to: ev.to }); break;
      case 'khia': this.mood.apply(`khia_${ev.what}`, now); this.memory.journal(now, { kind: 'khia', what: ev.what }); break;
      case 'donate': if (this.cfg?.donate?.enabled !== true) break; this.mood.apply('chat', now); this.feed.push('viewer', this.safety.hasBlocked(ev.from || '') ? '[tên ẩn]' : ev.from, `🎁 ủng hộ${ev.amount != null && ev.amount !== '' ? ` ${ev.amount}${ev.currency && typeof ev.amount === 'number' ? ` ${ev.currency}` : ''}` : ''}${ev.text ? `: ${this.safety.hasBlocked(ev.text) ? '[lời thô ẩn]' : ev.text}` : ''}`, now); this.memory.journal(now, { kind: 'donate', who: ev.from }); break; // (donate: the name and the words masked like a chat line)
      default: break;
    }
    if (this.scenes) { this.scenes.onEvent(rec, now); this.inbox.ack([rec.seq]); return; }
    this.gate.push(rec, now);
  }

  // Crisis words: a calm fixed reply (no model), a log line for the owner, never sent to the mind.
  onCrisis(rec, now) {
    const text = this.safety.crisisReply(rec.ev.text);
    this.queue.unshift({ op: 'say', text, bypass: true, reply: true, lang: guessLang(rec.ev.text) });
    appendJsonl(path.join(this.dataDir, 'owner-alerts.jsonl'), { at: now, day: dayStamp(now), from: rec.ev.from, text: rec.ev.text, src: rec.ev.src, replied: text });
    this.inbox.ack([rec.seq]);
    if (this.scenes) this.scenes.onCrisis(rec, now);
    this.log('crisis words seen: fixed reply sent, logged in owner-alerts.jsonl');
  }

  onDone(ev, now) {
    const mine = this.scenes ? this.scenes.runner.onDone(ev.id, ev.ok, ev.why, now) : false;
    if (this.inFlight && this.inFlight.id === ev.id) {
      this.inFlight = null;
      if (this.queue.length === 0) this.idleSince = now;
    }
    const optional = this.optionalSent?.get(ev.id);
    if (optional) this.optionalSent.delete(ev.id);
    if (!ev.ok && optional) { this.log(`body does not show ${optional} (${ev.why || '?'}): fine, an older body`); return; }
    if (!ev.ok) {
      this.mood.apply('act_failed', now);
      if (!this.scenes) this.gate.push({ ev }, now);
      this.log(`command ${ev.id} failed: ${ev.why || '?'}${mine ? ' (scene runner picks another way)' : ''}`);
    }
  }

  sendNow(op, fields) {
    if (!this.send) return null;
    const c = makeCmd(op, fields);
    if (this.cfg.i18n?.enabled !== false) this.i18n.check(c);
    if (op === 'body') this.bodyOn = !!fields.on;
    if (op === 'study') this.studyOn = fields.phase === 'focus' || fields.phase === 'break';
    if (OPTIONAL_OPS.includes(op)) {
      this.optionalSent = this.optionalSent || new Map();
      this.optionalSent.set(c.id, op);
      if (this.optionalSent.size > 50) this.optionalSent.delete(this.optionalSent.keys().next().value);
    }
    this.sent.push(c);
    this.send(c);
    if (op === 'say') this.feed.push('nana', 'Nana', c.text, this.now()); // (interact: her line on the owner's page at once)
    if (op === 'pet_say') this.feed.push('nana', 'Mèo', c.text, this.now()); // (night cat)
    return c;
  }

  // One step of the worker. Called every ~250 ms (or by the replay with a virtual clock).
  async step() {
    const now = this.now();
    this.mood.decay(now);
    if (!this.send) return;
    this.stepMusic(now);
    this.stepOutbox(now);
    if (this.scenes) {
      if (!this.busy && this.gate.reflectDue(this.state.hour, now, this.memory.meta.lastReflectAt)) { await this.reflect(); return; }
      this.scenes.step(now);
      this.stepOutbox(now); // what the scene just queued (a reply, the beat's line) goes out in the same tick
      return;
    }
    const outboxEmpty = !this.inFlight && this.queue.length === 0;
    if (this.busy) return;
    if (this.gate.reflectDue(this.state.hour, now, this.memory.meta.lastReflectAt)) {
      await this.reflect();
      return;
    }
    const wake = this.gate.poll(now, { busy: this.busy, outboxEmpty, idleSince: outboxEmpty ? this.idleSince : null, hasState: this.state.t === 'state' });
    if (wake) { await this.think(wake); return; }
    if (outboxEmpty && this.bodyOn === false && now - this.idleSince >= BODY_IDLE_SEC * 1000) this.sendNow('body', { on: true });
  }

  // Scene layer: a body command (goto / act) sent at once; the runner waits for its done. Returns the id.
  sendHeavy(op, fields) {
    if (!this.send) return null;
    if (this.bodyOn !== false) this.sendNow('body', { on: false });
    const c = this.sendNow(op, fields);
    if (!c) return null;
    this.inFlight = { id: c.id, op, sec: fields.sec, sentAt: this.now() };
    return c.id;
  }

  // Music: the catalog is re-read every cfg.music.reloadMin; the player decides what and when (src/music.js).
  musicSit() {
    return { hour: this.state.hour ?? 12, weather: this.state.weather || '', act: this.state.act || '', asleep: !!(this.bt && this.bt.asleep()), study: this.studyOn };
  }

  stepMusic(now) {
    if (this.state.t !== 'state') return;
    if (now - this.catalogAt >= this.cfg.music.reloadMin * 60e3) {
      this.catalogAt = now;
      const fresh = loadCatalog(this.cfg.paths.music);
      if (fresh.length) this.tracks = fresh;
    }
    this.emitMusic(this.music.tick(this.tracks, this.musicSit(), now), now);
  }

  // The owner's music switch (test profile only; the page server refuses it on the live brain). Off = fade out, no new track
  // whatever the director decides; on = the player starts a fitting track at once.
  setMusic(on, now = this.now()) {
    on = on === true;
    if (on === this.musicOn) return;
    this.musicOn = on;
    if (!on) { this.queue.push({ op: 'music', url: null, title: null, volume: null, fade: 1.5 }); this.musicNow = null; return; }
    this.music.cur = null; this.music.breakUntil = 0; // (the director starts one: 'first')
    this.stepMusic(now);
  }

  emitMusic(a, now) {
    if (!a) return;
    if (!this.musicOn) { if (a.op === 'play') this.music.cur = null; return; }
    if (a.op === 'stop') { this.queue.push({ op: 'music', url: null, title: null, volume: null, fade: a.fade }); this.musicNow = null; return; }
    this.queue.push({ op: 'music', url: trackUrl(this.cfg, a.track), title: a.track.title, volume: a.volume, fade: a.fade });
    this.musicNow = { file: a.track.file, title: a.track.title, at: now, why: a.why };
  }

  // Scene mood tag (calm, rain, night, bright, focus): only a hint for the next song, never a cut.
  queueMusicTag(tag, act, now) { this.music.hintTag(tag, now); }

  // How long a goto sent at `sentAt` may take (the way can be 90 s long, the old flat 60 s cut it half way). The base limit
  // (cmdTimeoutSec.goto) holds for a page that is not walking; while the page's own state (every ~2 s, field `moving`: old
  // pages send it too) says she is still walking, a fresh one since the goto was sent, the limit is the hard ceiling
  // (cmdTimeoutSec.gotoMax): a really stuck walk still ends there, a silent page at the base limit.
  gotoLimitMs(sentAt, now = this.now()) {
    const c = this.cfg.limits.cmdTimeoutSec;
    const base = (c.goto || 60) * 1000;
    const max = Math.max(base, (c.gotoMax || 0) * 1000);
    const walking = this.state.t === 'state' && this.state.moving && this.stateAt >= sentAt && now - this.stateAt <= 8000;
    return walking ? max : base;
  }

  // Outbox: act/goto move the body, so they run one at a time (wait for done or a timeout).
  // Light commands (say, face, activity, music) go at once when they are at the head of the
  // queue, so a chat reply is not stuck behind a long act. Order of the queue is kept.
  stepOutbox(now) {
    if (this.inFlight) {
      const tmo = this.inFlight.op === 'goto' ? this.gotoLimitMs(this.inFlight.sentAt, now) : (this.cfg.limits.cmdTimeoutSec[this.inFlight.op] || 10) * 1000 + (this.inFlight.op === 'act' ? (this.inFlight.sec || 0) * 1000 : 0);
      if (now - this.inFlight.sentAt >= tmo) {
        this.log(`command ${this.inFlight.id} (${this.inFlight.op}) timed out`);
        this.inFlight = null;
        if (!this.queue.length) this.idleSince = now;
      }
    }
    while (this.queue.length) {
      const c = this.queue[0];
      const heavy = (c.op === 'act' && !c.overlay) || c.op === 'goto'; // (overlay: a nod over her act, brain-requests2: goes at once, her act goes on)
      if (heavy && this.inFlight) return;
      if (c.op === 'say' && !c.bypass) {
        const v = this.limiter.allow(now, { reply: !!c.reply });
        if (v === 'wait') return;
        if (v === 'drop') { this.queue.shift(); this.log('say dropped by rate limit'); if (!this.queue.length && !this.inFlight) this.idleSince = now; continue; }
      }
      this.queue.shift();
      if (this.bodyOn !== false) this.sendNow('body', { on: false });
      const { bypass, overlay, ...fields } = c; // (reply goes along: the page shows an answer in the viewer's language only)
      const sent = this.sendNow(c.op, fields);
      if (!sent) return;
      if (heavy) this.inFlight = { id: sent.id, op: c.op, sec: c.sec, sentAt: now };
      else if (!this.queue.length && !this.inFlight) this.idleSince = now;
    }
  }

  // Which mind to use now: real when available and within budget; frugal mode over budget.
  pickMind(wake, now) {
    if (this.mind.kind === 'mock') return this.mock;
    if (!this.cost.overBudget(now)) return this.mind;
    const gap = this.cfg.budget.frugalEveryMin * 60e3;
    if (wake.chat.length && (this.lastRealAt == null || now - this.lastRealAt >= gap)) return this.mind;
    return this.mock;
  }

  cleanChat(lines) {
    return lines.map((r) => {
      let text = r.ev.text;
      if (this.safety.hasBlocked(text)) text = '[lời thô đã ẩn / rude words hidden]';
      text = text.replace(/\b\d{6,}\b/g, '[số]').replace(/\S+@\S+/g, '[email]').replace(/https?:\/\/\S+/g, '[link]');
      return { from: r.ev.from, text: clip(text, 200), lang: guessLang(r.ev.text) };
    });
  }

  async think(wake) {
    const now = this.now();
    this.busy = true;
    try {
      const { take, skipped } = this.safety.fairPick(wake.chat, now);
      const chat = this.cleanChat(take);
      const events = wake.events.map((r) => {
        const e = { ...r.ev };
        delete e.t;
        return e;
      });
      const loreText = [chat.map((c) => c.text).join(' '), this.state.weather, this.state.act, wake.reasons.join(' '), this.state.night ? 'night' : ''].join(' ');
      const lore = matchLore(this.lore, loreText);
      const mood = this.mood.snapshot();
      const input = {
        reasons: wake.reasons, state: this.state, mood, chat, events, lore,
        seenSpots: [...this.seenSpots], musicNow: this.musicNow?.file || null, memoryBlock: this.memory.block(),
      };
      const mind = this.pickMind(wake, now);
      const subL = this.bt?.audience?.current(now); input.subLang = subL && subL !== 'vi' && subL !== 'en' && this.cfg.i18n?.enabled !== false ? subL : null; // (i18n: the AI line also gives the sub-language line)
      let res = await mind.think(input);
      if (mind !== this.mock) this.lastRealAt = now;
      let usd = 0;
      if (res.usage) usd = this.cost.add(res.model, res.usage, this.now(), 'turn');
      let fallback = false;
      if (!Array.isArray(res.commands)) {
        fallback = true;
        res = { ...res, commands: chat.length ? [{ op: 'say', text: this.cfg.fallbackLine[chat[0].lang] || this.cfg.fallbackLine.en }] : [] };
      }
      const { ok, dropped } = validateCommands(res.commands, { cfg: this.cfg, safety: this.safety, tracks: this.tracks, seenSpots: this.seenSpots });
      if (!ok.length && chat.length && res.commands.length) {
        fallback = true;
        ok.push({ op: 'say', text: this.cfg.fallbackLine[chat[0].lang] || this.cfg.fallbackLine.en });
      }
      for (const c of ok) if (c.op === 'say') { if (input.subLang && c.sub) { c.subLang = input.subLang; this.bt?.trans?.put(c.text, input.subLang, c.sub); } else delete c.sub; }
      this.apply(ok, wake, now);
      appendJsonl(path.join(this.dataDir, 'calls.jsonl'), {
        at: now, kind: 'turn', mind: mind.kind, model: res.model, reasons: wake.reasons,
        input: { chat: chat.length, skipped: skipped.length, events: events.length, lore: lore.map((l) => l.name), mood: mood.word },
        output: ok, dropped, error: res.error || null, fallback, ms: res.ms, usage: res.usage || null, usd,
      });
      this.memory.journal(now, { kind: 'turn', reasons: wake.reasons, chat: chat.map((c) => `${c.from}: ${c.text}`), did: ok.map((c) => (c.op === 'say' ? `say: ${c.text}` : `${c.op}:${c.name || c.text || c.spot || ''}`)) });
      this.memory.save();
      this.inbox.ack([...wake.chat, ...wake.events].map((r) => r.seq).filter(Boolean));
      this.log(`[${wake.reasons.join(',')}] ${mind.kind}: ${ok.map((c) => c.op).join(' ') || '(quiet)'}${res.error ? ` (error: ${res.error})` : ''}${dropped.length ? ` dropped ${dropped.length}` : ''}`);
      return ok;
    } finally {
      this.busy = false;
    }
  }

  // Internal ops change memory; tab ops go to the outbox. Music goes through the house rule.
  apply(cmds, wake, now) {
    const want = cmds.filter((c) => c.op === 'music').map((c) => c.name).pop() ?? null;
    const act = cmds.find((c) => c.op === 'act')?.name || this.state.act || '';
    this.queueMusic(want || 'auto', act, now, wake.reasons.includes('start') || want != null);
    for (const c of cmds) {
      if (c.op === 'wish') this.memory.wish(c.text, now);
      else if (c.op === 'note') this.memory.note(c.name, c.text, now);
      else if (c.op === 'project') this.memory.project(c.name, c.text, now);
      else if (c.op !== 'music' && TAB_OPS.includes(c.op)) this.queue.push(c.op === 'say' ? (wake.chat.length ? { ...c, reply: true, lang: guessLang(c.text) } : { ...c, en: c.en || enOf(c.text) }) : c);
    }
  }

  queueMusic(want, act, now, force) {
    if (want === 'auto') return; // (the player already chooses by itself)
    this.emitMusic(this.music.request(want, this.tracks, { ...this.musicSit(), now }, now), now);
  }

  // Nightly reflection: compress the day into memory blocks; backup the memory folder.
  async reflect() {
    const now = this.now();
    this.busy = true;
    try {
      const day = dayStamp(now);
      const rows = this.memory.journalOf(day).slice(-300);
      const journal = rows.map((r) => clip(JSON.stringify(r), 220)).join('\n') || '(yên ắng cả ngày)';
      const mind = this.mind.kind !== 'mock' && !this.cost.overBudget(now) ? this.mind : this.mock;
      const oddAsks = this.bt ? this.bt.director.learnInput() : []; // (brain-decide §5: the odd asks seen ≥ 2 times -> plan templates)
      const res = await mind.reflect({ day, journal, memoryBlock: this.memory.block(), oddAsks });
      let usd = 0;
      if (res.usage) usd = this.cost.add(res.model, res.usage, this.now(), 'reflect');
      if (res.data) this.memory.applyReflection(res.data, now, this.safety);
      else this.memory.meta.lastReflectAt = now;
      if (this.bt && oddAsks.length) { const added = this.bt.director.learnFrom(res.data?.plans, now); if (added.length) this.log(`learned plans: ${added.join(', ')}`); }
      this.memory.save();
      const backup = this.memory.backup(now);
      appendJsonl(path.join(this.dataDir, 'calls.jsonl'), { at: now, kind: 'reflect', mind: mind.kind, model: res.model, input: { journalLines: rows.length }, output: res.data ? { summary: res.data.summary } : null, error: res.error || null, ms: res.ms, usage: res.usage || null, usd, backup: !!backup });
      this.log(`reflection done (${mind.kind})${res.error ? ` error: ${res.error}` : ''}`);
    } finally {
      this.busy = false;
    }
  }
}
