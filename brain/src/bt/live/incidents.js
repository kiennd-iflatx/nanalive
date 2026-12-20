// (incidents, owner-approved 20/12, docs/INCIDENTS-NOP.md) Small surprises when nothing else is happening, so the live is
// never flat: the hens escape, the duck parade, the cow kicks the milk bucket (only after milking), the cat stuck on the roof,
// the dog chases a butterfly, a snowman (snow on the ground only; it stays until the snow melts). Plus the fish-catch event:
// a fishing job that ends well sometimes catches a fish (bigger chance at dawn and dusk; a tiny fish is the funny one), which
// ends the "days without a fish" streak (records.catchFish).
// A live day gets a few planned slots (bt-incidents.json perDay, spread over the hours, seeded by the day); at a slot, when
// she is free (awake, not answering chat, no viewer line for quietSec, no show, no viewer's job, no anchor, no live job) and
// the last incident is minGapMin old, one incident is chosen by weight among the ones that fit now (hours, weather, snow on
// the ground, the animals awake, its own gap and daily cap). The 'after' ones (cow_kick) follow their job with a chance.
// Each one is a short show played as a side tree (her job pauses and goes on after it): her words (English big line, the
// small line in the audience's language), body acts, the page op `incident {kind, phase, …}` (the page shows the hens running,
// the ladder, the snowman…). Sometimes she asks the chat for help: the first viewer whose line has one of the words is thanked
// by name. Records: incidents + one count per kind; tonight's diary tells them ("Hôm nay gà xổng chuồng 2 lần…"). No model.
import fs from 'node:fs';
import path from 'node:path';
import { plain } from '../replies.js';
import { pairEn } from '../../i18n.js';
import { hash01 } from './picks.js';
import { animalAsleep } from '../places.js';
import { seededRandom } from '../../util.js';

const fill = (s, v) => Object.entries(v).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x ?? '')), String(s));
const inH = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);
const tidy = (s) => String(s).replace(/\s+/g, ' ').replace(/\s+([.,!?…])/g, '$1').trim();
const PETS_ALWAYS = new Set(['dog', 'cat']); // (the pets live with her: awake whenever she is)
const BUSY_JOBS = /^(dog-ride|pet-fight|diary|story|story-fun|study|wake|wake-night|bedtime|sleep)$/;
let seq = 0;

/** The day's planned slot hours: n (perDay) random hours spread over the hours (one per equal part), from a seed (the day). */
export function incidentPlan(day, D) {
  const [lo, hi] = D.perDay || [4, 6]; const n = lo + Math.floor(hash01(`incidents|${day}`) * (hi - lo + 1));
  const [a, b] = D.hours || [7, 21.5]; const part = (b - a) / n;
  return Array.from({ length: n }, (_, i) => a + part * (i + 0.1 + 0.6 * hash01(`incident|${day}|${i}`)));
}

/** Does incident `def` fit now? -> null (it fits) or the reason it does not.
 *  ctx: { hour, weather: 'rain'|'snow'|'clear'|…, ground: 'snow'|'wet'|null, sinceMin (this kind), today (this kind), season } */
export function whyNotIncident(def, ctx) {
  if (!def) return 'unknown';
  if (def.hours && !inH(ctx.hour, def.hours)) return 'hours';
  const falling = ctx.weather === 'rain' || ctx.weather === 'storm' || ctx.weather === 'snow';
  if (def.weather === 'dry' && falling) return 'weather';
  if (def.weather === 'rain' && ctx.weather !== 'rain') return 'weather';
  if (def.ground === 'snow' && ctx.ground !== 'snow') return 'ground';
  if (def.seasons && ctx.season && !def.seasons.includes(ctx.season)) return 'season';
  for (const a of def.animals || []) if (!PETS_ALWAYS.has(a) && animalAsleep(ctx.hour)) return 'animals';
  if ((ctx.today || 0) >= (def.perDay ?? 1)) return 'cap';
  if (ctx.sinceMin < (def.gapMin ?? 0)) return 'gap';
  return null;
}

export class Incidents {
  constructor(live, { defs = null } = {}) {
    this.live = live; this.L = live.L;
    this.D = defs || JSON.parse(fs.readFileSync(path.resolve(live.base, live.S.incidentsFile || 'bt-incidents.json'), 'utf8'));
    this.cur = null;      // the side request of the show being played
    this.pending = [];    // the 'after' ones waiting for their moment: { kind, until }
    this.ask = null;      // an open ask to the chat: { kind, words, until, who }
    this.stats = { shows: 0, asks: 0, helped: 0, fish: 0, skipped: 0 };
    this.log = [];        // (for the sims and the tests) { at, kind, hour }
    this.rand = seededRandom(((live.L.b?.seed || 7) * 71 + 13) >>> 0); // (its own dice: the layer's draws stay as they were)
  }

  get m() { return this.L.b.memory.meta; }
  def(kind) { return this.D.incidents?.[kind] || null; }

  /** today's counts (memory: a restart keeps them); the last times of each kind stay across days (their gaps) */
  mem() {
    const m = this.m; const day = this.L.gameDay;
    if (!m.liveIncidents || m.liveIncidents.day !== day) m.liveIncidents = { day, n: 0, slots: 0, by: {}, lastAt: m.liveIncidents?.lastAt ?? -1e15, lastBy: m.liveIncidents?.lastBy || {} };
    return m.liveIncidents;
  }

  ctx(kind, now) {
    const L = this.L; const M = this.mem();
    const w = L.weatherIs('snow') ? 'snow' : L.weatherIs('storm') ? 'storm' : L.weatherIs('rain') ? 'rain' : 'clear';
    return { hour: L.hour(), weather: w, ground: L.ground(), season: L.season?.() || null, today: M.by[kind] || 0, sinceMin: (now - (M.lastBy[kind] ?? -1e15)) / 60e3 };
  }

  /** why she may not start an incident now (null: she may) */
  blocked(now, { gap = true } = {}) {
    const L = this.L; const live = this.live; const M = this.mem();
    if (L.asleep()) return 'asleep';
    if (L.crisis()) return 'crisis';
    if (L.answering || L.questions.length || L.sayQueue.length) return 'answering';
    const chatAt = Math.max(live.lastChatAt ?? -Infinity, L.talk?.lastChatAt ?? -Infinity);
    if (now - chatAt < (this.D.quietSec ?? 60) * 1000) return 'chat';
    if (L.side.request.length || (this.cur && L.side.request.includes(this.cur))) return 'show';
    if (live.donate && (live.donate.queue?.length || live.donate.cur)) return 'donate';
    if (live.polls?.isOn?.() || live.study?.active?.()) return 'poll';
    const j = L.job;
    if (!j) return 'idle'; // (between two jobs, or the first moments after a start: her own job first)
    if ((j.requestedBy || L.isAnchor(j) || j.source === 'live' || BUSY_JOBS.test(j.id || '') || BUSY_JOBS.test(j.tree || '') || L.entry?.(j)?.urgent)) return 'job';
    if (gap && M.n >= (this.D.maxPerDay ?? 8)) return 'cap';
    if (gap && now - M.lastAt < (this.D.minGapMin ?? 30) * 60e3) return 'gap';
    return null;
  }

  /** the kinds that fit now (slot ones), by weight -> a kind or null */
  choose(now) {
    const fits = Object.entries(this.D.incidents || {}).filter(([k, d]) => d.trigger !== 'after' && !whyNotIncident(d, this.ctx(k, now)) && !(k === 'snowman' && !this.snowmanFree()));
    if (!fits.length) return null;
    const total = fits.reduce((a, [, d]) => a + (d.w ?? 1), 0);
    let r = this.rand() * total;
    for (const [k, d] of fits) { r -= d.w ?? 1; if (r <= 0) return k; }
    return fits[fits.length - 1][0];
  }

  step(now) {
    const L = this.L;
    this.snowStep(now);
    if (this.cur && L.side.request.includes(this.cur)) {
      // a viewer's request (a pick, a dance, a donation's show…) waits behind it: the viewer first, the surprise ends here
      if (L.side.request.length > 1 && L.side.request[0] === this.cur) this.cut(now);
      return;
    }
    this.cur = null;
    if (this.ask && now > this.ask.until + 5000) this.ask = null;
    const M = this.mem();
    // the ones that come with a job (cow_kick: during the milking, once its atSec have passed; one roll a run)
    const j = L.job;
    if (j && !j.incidentRolled) {
      for (const [k, d] of Object.entries(this.D.incidents || {})) {
        if (d.trigger !== 'after' || d.after !== j.id || now - (j.startedAt ?? now) < (d.atSec ?? 60) * 1000) continue;
        j.incidentRolled = true; this.rolledJob = j.id;
        if (this.rand() < (d.chance ?? 0.3)) this.pending.push({ kind: k, until: now + (d.windowMin ?? 5) * 60e3 });
      }
    }
    // the ones that follow a job: in their window, as soon as she is free
    this.pending = this.pending.filter((p) => now <= p.until);
    for (const p of this.pending) {
      if (this.blocked(now)) break;
      const d = this.def(p.kind);
      if (whyNotIncident(d, { ...this.ctx(p.kind, now), sinceMin: Infinity })) { this.pending = this.pending.filter((x) => x !== p); continue; }
      this.pending = this.pending.filter((x) => x !== p);
      this.start(p.kind, now);
      return;
    }
    // the day's slots
    const plan = incidentPlan(M.day, this.D);
    if (M.slots >= plan.length) return;
    const h = L.hour();
    if (h < plan[M.slots]) return;
    const end = (this.D.hours || [7, 21.5])[1];
    const late = M.slots + 1 < plan.length ? h >= plan[M.slots + 1] : h >= end;
    if (late) { M.slots += 1; this.stats.skipped += 1; return; } // (that slot found no free moment: the next one)
    if (this.blocked(now)) return;
    const kind = this.choose(now);
    if (!kind) return; // (nothing fits yet: the slot waits)
    M.slots += 1;
    this.start(kind, now);
  }

  /** cut the running show short (a viewer's request came): the page closes the moment, her job's side tree is freed */
  cut(now) {
    const L = this.L; const e = this.cur; const show = e?.show;
    if (!e) return;
    L.haltSide('request');
    L.side.request = L.side.request.filter((x) => x !== e);
    L.dropTree(e.tree);
    if (show && show.kind !== 'snowman') this.live.send({ op: 'incident', kind: show.kind, phase: 'end' }); // (a snowman half built stays as it is)
    this.ask = null; this.cur = null;
    this.stats.cut = (this.stats.cut || 0) + 1;
    L.log(`incident ${show?.kind} cut short: a viewer's request first`);
    void now;
  }

  /** a journal entry of the layer (live/index.js noteJournal): a job ended -> the 'after' incidents, the fish catch */
  onJournal(e) {
    if (e?.kind !== 'job_end') return;
    const rolled = this.rolledJob === e.job; // (rolled during the run already: not twice)
    if (rolled) this.rolledJob = null;
    if (e.result === 'failed') return;
    const L = this.L; const now = L.now();
    for (const [k, d] of Object.entries(this.D.incidents || {})) {
      if (rolled || d.trigger !== 'after' || d.after !== e.job) continue;
      if (this.rand() < (d.chance ?? 0.3)) this.pending.push({ kind: k, until: now + (d.windowMin ?? 5) * 60e3 });
    }
    if (/^fish/.test(String(e.job || '')) && e.result === 'done') this.fishEnd(now); // (a fishing cut short for bedtime or a request: no catch)
    // (the snowman job of falling snow builds the same snowman: it stands until the snow melts, and no second one today)
    if (e.job === 'snowman' && !(this.snowman()?.step > 0)) {
      this.m.liveSnowman = { step: 3, spot: 'snowman', at: now, day: L.gameDay, job: true };
      if (this.live.on('records') && this.def('snowman')?.record) this.live.records.inc(this.def('snowman').record);
    }
  }

  /** the chance of a catch at this hour */
  fishChance(hour) {
    const F = this.D.fish || {};
    const k = (F.dawn && inH(hour, F.dawn)) || (F.dusk && inH(hour, F.dusk)) ? F.dawnDusk ?? 2 : 1;
    return Math.min(0.95, (F.base ?? 0.12) * k);
  }

  fishSize() {
    const sizes = Object.entries(this.D.fish?.sizes || { tiny: 1 });
    const total = sizes.reduce((a, [, w]) => a + w, 0);
    let r = this.rand() * total;
    for (const [s, w] of sizes) { r -= w; if (r <= 0) return s; }
    return sizes[0][0];
  }

  fishEnd(now) {
    const L = this.L;
    const F = this.D.fish || {};
    if (L.asleep() || (F.notHours && inH(L.hour(), F.notHours)) || this.rand() >= this.fishChance(L.hour())) return false;
    this.start('fish_catch', now, { size: this.fishSize(), counted: false });
    return true;
  }

  // ---------------- the snowman: stays until the snow melts ----------------

  snowman() { return this.m.liveSnowman || null; }
  snowmanFree() { const s = this.snowman(); const L = this.L; return !(s && s.step > 0) && !L.doneToday?.('snowman') && L.job?.id !== 'snowman'; }
  snowSpot() {
    const list = this.def('snowman')?.spots || ['snowman'];
    const have = this.L.b.state.spots;
    const known = have && typeof have === 'object' ? list.filter((s) => (Array.isArray(have) ? have.includes(s) : s in have)) : list;
    return (known.length ? known : list)[Math.floor(this.rand() * (known.length || list.length)) % (known.length || list.length)];
  }
  snowStep(now) {
    const s = this.snowman(); const L = this.L;
    if (!s || !(s.step > 0)) return;
    const snowy = L.ground() === 'snow' || L.weatherIs('snow');
    if (snowy) { s.thawFrom = null; return; }
    s.thawFrom ??= now;
    if (now - s.thawFrom < (this.def('snowman')?.meltMin ?? 30) * 60e3) return;
    this.live.send({ op: 'incident', kind: 'snowman', phase: 'end', step: 0, spot: s.spot });
    this.m.liveSnowman = { step: 0, spot: s.spot, meltedAt: now };
    L.b.memory.save();
    if (!L.asleep()) { const l = this.line('snow.melt'); L.say(l.vi, { kind: 'own', en: l.en }); }
    L.journal(now, { kind: 'snowman_melt' });
  }
  onHello() { const s = this.snowman(); if (s && s.step > 0) this.live.send({ op: 'incident', kind: 'snowman', phase: 'step', step: s.step, spot: s.spot }); }

  // ---------------- the chat helps ----------------

  /** a chat line while she asks for help: true = it was the answer (taken here) */
  onChat(who, text, now) {
    const a = this.ask;
    if (!a || a.who || now > a.until) return false;
    const p = ` ${plain(text)} `;
    if (!a.words.some((w) => w && p.includes(` ${plain(w)} `))) return false;
    a.who = this.cleanName(who) || 'bạn';
    this.stats.helped += 1;
    return true;
  }

  cleanName(n) {
    const s = String(n || '').trim();
    const safety = this.L.b.safety;
    if (!s || s.length > 24 || /\d{4,}|@|https?:|www\.|\.(com|vn|net)\b/i.test(s)) return null;
    if (safety.hasBlocked?.(s) || !safety.sayIsSafe(s) || safety.hasPersonalData(s)) return null;
    return s;
  }

  // ---------------- the shows ----------------

  /** a line of the data: {vi, en} filled */
  line(key, v = {}, vEn = v) {
    const list = this.D.lines?.[key] || [];
    const t = list[Math.floor(this.rand() * list.length) % Math.max(1, list.length)] || { vi: '', en: '' };
    return { vi: tidy(fill(t.vi, v)), en: tidy(fill(t.en, vEn)) };
  }

  start(kind, now, extra = {}) {
    const L = this.L; const M = this.mem(); const d = this.def(kind) || {};
    const show = this.showOf(kind, extra);
    const name = `incident-${show.id}`;
    L.addTree(name, show.tree);
    const entry = { tree: name, who: 'Nana', title: show.card, plan: true, show, at: now };
    L.side.request.push(entry);
    this.cur = entry;
    this.last = show;
    this.stats.shows += 1;
    if (kind === 'fish_catch') this.stats.fish += 1;
    if (extra.counted !== false) M.n += 1;
    M.lastAt = now; // (a fish catch too: no other surprise right after it)
    M.by[kind] = (M.by[kind] || 0) + 1; M.lastBy[kind] = now;
    this.log.push({ at: now, kind, hour: L.hour(), ...(extra.size ? { size: extra.size } : {}) });
    if (this.log.length > 400) this.log.shift();
    const rec = this.live.on('records') ? this.live.records : null;
    if (rec) {
      if (extra.counted !== false) rec.inc('incidents');
      const id = kind === 'fish_catch' ? this.D.fish?.record : d.record;
      if (id) rec.inc(id);
      if (kind === 'fish_catch') rec.catchFish();
    }
    L.journal(now, { kind: 'incident', what: kind, ...(extra.size ? { size: extra.size } : {}) });
    L.b.memory.save();
    L.log(`incident ${kind}: ${show.summary.join(' > ')}`);
    return show;
  }

  /** the show of an incident: steps -> a small Behavior3 tree (Activity / Goto / Act / Face / Sticker / IncidentStep) */
  showOf(kind, extra = {}) {
    const L = this.L; const d = this.def(kind) || {};
    const op = (fields, hold = 0) => ({ op: { op: 'incident', kind, ...fields }, hold });
    const say = (key, v) => ({ say: this.line(key, v) });
    const card = { card: this.D.cards?.[kind] || { vi: 'Chuyện bất ngờ', en: 'A surprise' }, cam: 'WIDE' };
    const ask = (key) => {
      if (!(this.rand() < (d.askChance ?? 0))) return [];
      const name = { hens_escape: 'hen', duck_parade: 'duck', cat_roof: 'cat', dog_butterfly: 'dog' }[kind];
      const named = name && this.live.on('names') ? this.live.names.get(name) : null;
      const w = named ? { vi: named, en: named } : d.askWord || { vi: '', en: '' };
      return [{ ask: key, words: [named, ...(d.askWords || []), w.vi, w.en].filter(Boolean), line: this.line(key, { word: w.vi }, { word: w.en }) }];
    };
    // (the page's incidents, 20/12) where she watches it from, when the page has that place (else where she is): the hen-yard's
    // gate (the hens run loose there), the porch steps (the roof's cat, the dog's butterfly in the front yard)
    const goIf = (name) => { const have = L.b.state.spots; const known = !have || typeof have !== 'object' ? false : Array.isArray(have) ? have.includes(name) : name in have; return known ? [{ go: name }] : []; };
    const steps = [];
    if (kind === 'hens_escape') {
      const [a, b] = d.n || [2, 3]; const n = a + Math.floor(this.rand() * (b - a + 1));
      steps.push(card, ...goIf('coopGate'), op({ phase: 'start', n }, 2), { sticker: 'startled' }, say('hens.start'), ...ask('hens.ask'));
      for (let i = 0; i < n; i += 1) {
        steps.push({ act: 'home_pick', sec: 3 }, op({ phase: 'step', i }, 1));
        if (i === 0) steps.push(say('hens.catch'));
      }
      steps.push(op({ phase: 'end', n }), { sticker: 'breathless' }, say('hens.end'));
    } else if (kind === 'duck_parade') {
      const sec = d.sec || 18;
      steps.push(card, op({ phase: 'start', sec }, 2), { face: 'happy', sec: 8 }, say('ducks.start'), { act: 'life_clap', sec: 3 }, ...ask('ducks.ask'),
        say('ducks.cheer'), { act: 'life_cheer', sec: 3 }, { untilSec: sec }, op({ phase: 'end' }), say('ducks.end'));
    } else if (kind === 'cow_kick') {
      steps.push({ ...card, cam: 'MED' }, op({ phase: 'start' }, 1), { act: 'life_shock', sec: 2 }, { sticker: 'startled' }, say('cow.kick'),
        { act: 'life_sulk', sec: 3 }, say('cow.sigh'), { act: 'life_wipe', sec: 8 }, op({ phase: 'end' }), say('cow.end'));
    } else if (kind === 'cat_roof') {
      steps.push(card, ...goIf('steps'), op({ phase: 'start' }, 2), { sticker: 'worried' }, say('cat.start'), ...ask('cat.ask'), say('cat.ladder'),
        op({ phase: 'step', what: 'ladder' }, 1), { act: 'home_pick', sec: 4 }, { act: 'home_look', sec: 3 }, op({ phase: 'end' }, 2),
        { act: 'life_shock', sec: 2 }, { sticker: 'puzzled' }, say('cat.end'));
    } else if (kind === 'dog_butterfly') {
      const sec = d.sec || 12;
      const knock = this.rand() < (d.knockChance ?? 0.5);
      steps.push(card, ...goIf('steps'), op({ phase: 'start', sec }, 2), { sticker: 'laugh' }, say('dog.start'), { act: 'life_clap', sec: 3 }, ...ask('dog.ask'));
      if (knock) steps.push(op({ phase: 'step', what: 'knock' }, 1), { act: 'life_shock', sec: 2 }, say('dog.knock'));
      steps.push({ untilSec: sec }, op({ phase: 'end' }), { act: 'life_hug_pet', sec: 4 }, say('dog.end'));
    } else if (kind === 'snowman') {
      const spot = this.snowSpot();
      const set = (step) => ({ what: `snowman ${step}`, run: () => { this.m.liveSnowman = { step, spot, at: L.now(), day: L.gameDay }; return true; } });
      steps.push({ ...card, cam: 'MED' }, { go: spot }, say('snow.start'), { act: 'life_roll_snow', sec: 8 }, op({ phase: 'step', step: 1, spot }), set(1), say('snow.body'),
        { act: 'life_roll_snow', sec: 6 }, op({ phase: 'step', step: 2, spot }), set(2), say('snow.head'), ...ask('snow.ask'),
        { act: 'home_pick', sec: 4 }, op({ phase: 'step', step: 3, spot }), set(3), { sticker: 'happy' }, say('snow.end'));
    } else if (kind === 'fish_catch') {
      const size = extra.size || 'tiny';
      steps.push({ card: this.D.cards?.fish_catch || { vi: 'Câu được cá!', en: 'A catch!' }, cam: 'MED' }, { act: 'life_fish_reel', sec: 4 }, op({ phase: 'start', size }, 1),
        { sticker: size === 'big' ? 'smug' : 'laugh' }, say(`fish.${size}`));
      if (size === 'big') steps.push({ act: 'life_cheer', sec: 3 }, op({ phase: 'end', size, what: 'keep' }));
      else steps.push({ act: 'home_pick', sec: 3 }, say('fish.release'), op({ phase: 'end', size, what: 'release' }));
    }
    return this.build(kind, steps, extra);
  }

  build(kind, steps, extra = {}) {
    let id = 0;
    const node = (n, args = {}) => ({ id: String(++id), name: n, desc: '', args, input: [], output: [], children: [] });
    const fns = []; const kids = []; const summary = [];
    for (const s of steps) {
      if (s.card) { kids.push(node('Activity', { text: s.card.vi, cam: s.cam || 'WIDE', mood: 'happy' })); pairEn(s.card.vi, s.card.en); }
      else if (s.go) { kids.push(node('Goto', { spot: s.go })); summary.push(`goto ${s.go}`); }
      else if (s.act) { kids.push(node('Act', { name: s.act, sec: s.sec || 3 })); summary.push(s.act); }
      else if (s.face) kids.push(node('Face', { name: s.face, sec: s.sec || 5 }));
      else if (s.sticker) { kids.push(node('Sticker', { kind: s.sticker })); summary.push(`sticker ${s.sticker}`); }
      else {
        fns.push(s);
        kids.push(node('IncidentStep', { i: fns.length - 1 }));
        summary.push(s.say ? `say "${s.say.en}"` : s.op ? `${s.op.op} ${JSON.stringify({ ...s.op, op: undefined })}` : s.ask ? `ask "${s.line.en}"` : s.wait ? `wait ${s.wait}s` : s.untilSec ? `until ${s.untilSec}s` : s.what || 'run');
      }
    }
    const sid = `${++seq}`;
    const card = steps.find((x) => x.card)?.card?.vi || 'Chuyện bất ngờ';
    return { id: sid, kind, steps: fns, summary, card, ...extra,
      tree: { version: '1.0.0', name: `incident-${sid}`, desc: `incident ${kind}`, root: { ...node('Sequence'), children: kids } } };
  }

  /** her words of a step (retried a little while there is no room yet) -> true when said or given up */
  sayStep(st, l, now, key = 'said') {
    if (st[key]) return true;
    st[`${key}First`] ||= now;
    if (!l?.en && !l?.vi) { st[key] = true; return true; }
    if (this.L.say(l.vi || l.en, { kind: 'event', en: l.en, again: true })) { st[key] = true; return true; }
    if (now - st[`${key}First`] >= 8000) { st[key] = true; return true; }
    return false;
  }

  /** the IncidentStep node: step i of the show of this side request -> 'success' | 'running' */
  runStep(owner, i) {
    const L = this.L; const show = owner?.side?.show; const s = show?.steps?.[i];
    if (!s) return 'success';
    const now = L.now();
    const st = (s.st ||= {});
    if (st.until) return now >= st.until ? 'success' : 'running';
    if (s.run && !st.ran) { st.ran = true; s.run(); }
    if (s.wait) { st.until = now + s.wait * 1000; return 'running'; }
    if (s.untilSec) { st.until = Math.max(now, (show.t0 ?? now) + s.untilSec * 1000); return st.until > now ? 'running' : 'success'; } // (the page's own moment lasts sec from its start)
    if (s.op && !st.sent) { st.sent = true; if (s.op.phase === 'start') show.t0 = now; this.live.send({ ...s.op }); if (s.hold) { st.until = now + s.hold * 1000; return 'running'; } }
    if (s.say) return this.sayStep(st, s.say, now) ? 'success' : 'running';
    if (s.ask) {
      if (!st.asked) {
        if (!this.sayStep(st, s.line, now, 'askSaid')) return 'running';
        st.asked = true; this.stats.asks += 1;
        this.ask = { kind: show.kind, words: s.words, until: now + (this.D.askSec ?? 45) * 1000, who: null };
        L.journal(now, { kind: 'incident_ask', what: show.kind });
        return 'running';
      }
      const a = this.ask;
      if (a?.who) {
        if (!this.sayStep(st, this.line('thanks', { who: a.who }), now, 'thanked')) return 'running';
        L.journal(now, { kind: 'incident_help', what: show.kind, who: a.who });
        L.b.memory.seePerson?.(a.who, now);
        this.ask = null; return 'success';
      }
      if (!a || now >= a.until) {
        if (!this.sayStep(st, this.line('nobody'), now, 'nobodySaid')) return 'running';
        this.ask = null; return 'success';
      }
      return 'running';
    }
    return 'success';
  }

  // ---------------- tonight's diary ----------------

  /** one diary line about today's incidents: { vi, en } or null. by = { kind: n }, helpers = [names] (already cleaned) */
  diaryLine(by, helpers = [], pick = null) {
    const D = this.D.diary || {}; const T = D.times || {};
    const order = ['fish_catch', 'snowman', 'hens_escape', 'cow_kick', 'cat_roof', 'dog_butterfly', 'duck_parade']; // (the rare ones first)
    const kinds = order.filter((k) => by?.[k] > 0).slice(0, 3);
    if (!kinds.length) return null;
    const choose = pick || ((list) => list[Math.floor(this.rand() * list.length) % list.length]);
    const parts = kinds.map((k) => {
      const n = by[k]; const t = choose(D.what?.[k] || [{ vi: k, en: k }]);
      const times = n === 1 ? T['1'] : n === 2 ? T['2'] : T.n;
      return { vi: tidy(fill(t.vi, { n: fill(times?.vi ?? '', { n }) })), en: tidy(fill(t.en, { nEn: fill(times?.en ?? '', { n }) })) };
    });
    const join = (a, and) => (a.length <= 1 ? a[0] || '' : `${a.slice(0, -1).join(', ')} ${and} ${a[a.length - 1]}`);
    const tpl = choose(kinds.length > 1 ? D.many : D.one);
    let vi = fill(tpl.vi, { what: join(parts.map((p) => p.vi), 'và') });
    let en = fill(tpl.en, { whatEn: join(parts.map((p) => p.en), 'and') });
    if (helpers.length && D.helper?.length) { const h = choose(D.helper); vi += ` ${fill(h.vi, { who: join(helpers, 'và') })}`; en += ` ${fill(h.en, { who: join(helpers, 'and') })}`; }
    return { vi: tidy(vi), en: tidy(en) };
  }
}
