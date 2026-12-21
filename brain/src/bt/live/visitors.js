// Viewers as visitors in Nana's home (visitors wave 1, docs/VISITORS.md; the BRAIN side). Code only: no model call here,
// and a visitor event alone never wakes the model (the cost does not change).
//   - The first chat line of a viewer (any platform; never a spam bot: brain.js drops those before, never the channel's own
//     account: config visitors.selfNames / isOwner) brings them in: visitor enter {id, name, platform, look}. id and look
//     come from a hash of their platform id, so a returning viewer is the same visitor with the same look.
//   - They stay until their last line + visitors.stayMin; then visitor leave. "!leave" leaves at once.
//   - More than visitors.max: they wait at the gate (one "full house" line per crowd episode) and come in when one leaves.
//   - Role from what they type: helper ("help", !help, or they come while she works), chat (a question, a story), wander.
//     role + goto a free visitor spot (stage/data/visitor-spots.json, read at runtime; no two on one spot) near her place.
//   - Their lines show as bubbles (visitor say, filtered, short); her answers to them carry say.to = their id.
//   - Helpers are invited into her job by a line (several at once: one line with the names).
//   - Touch commands (data bt-visitors.json commands, vi/en natural phrases too): hug, highfive, wave (emotes), holdhands /
//     piggyback (duo, one at a time, the rest queued; the side tree trees/duo.json frees her body for it), dance (she may
//     join; when she dances, every visitor dances). Her lines for them are pre-written (bt-visitors.json lines).
//   - Night: they still come in, the cat greets them (pet_say), their bubbles are soft. Story time with storyMin+ visitors:
//     they go to the campfire spots and she tells the story there (the story tree's Goto {storySpot}).
//   - The brain knows them: list() for the director's scene, promptBlock() for the reply model (≤ 300 chars), the diary
//     (journal visitor_enter), the record "most visitors at once" (records.peak).
import fs from 'node:fs';
import path from 'node:path';
import { plain } from '../replies.js';
import { guessLang, clip } from '../../util.js';
import { pairEn } from '../../i18n.js';
import { classify, fillLine } from '../../scene/attention.js';
import { viewerKey } from './flags.js';

export const VISITOR_DEFAULTS = {
  enabled: false, max: 10, stayMin: 10, looks: 24, queueMax: 30, inviteWaitSec: 6, cmdGapSec: 8, bubbleGapSec: 3,
  bubbleMaxChars: 60, holdHandsSec: 20, piggybackSec: 10, duoWaitMin: 5, storyMin: 3, naturalMaxChars: 60,
  selfNames: ['nana', 'nanalifefarm', 'nanalivefarm', 'nana live', 'nana life farm'],
  dataFile: 'bt-visitors.json', spotsFile: '../stage/data/visitor-spots.json', spotsReloadSec: 60,
};
const PLATFORM = { youtube: 'yt', twitch: 'tw', kick: 'kick', dev: 'dev' };
const CMD_ORDER = ['leave', 'help', 'holdhands', 'piggyback', 'highfive', 'hug', 'wave', 'dance'];
const GROUPS = ['porch', 'garden', 'table', 'jetty', 'campfire'];

/** FNV-1a 32 bit: a stable number of a string */
export function hash32(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
export const visitorIdOf = (key) => `v${hash32(key).toString(36)}${hash32(`#${key}`).toString(36).slice(0, 3)}`;
export const lookOf = (key, looks = 24) => hash32(`look:${key}`) % Math.max(1, looks);

/** the group of a spot id: porch_steps_1 -> porch, garden_row_2 -> garden, table_chair_1 -> table, jetty_1, campfire_3 */
export const groupOfId = (id) => { const p = String(id).split('_')[0].toLowerCase(); return GROUPS.includes(p) ? p : p || 'porch'; };

/** the page's file, in whatever of its likely shapes: [{id, place?|group?, x?, z?}] | {spots: [...] | {id: [x, z] | {x, z}}} |
 *  {places: {group: [ids or {id, x, z}]}} -> [{id, group, x?, z?}] */
export function parseSpots(j) {
  const out = [];
  const one = (id, v, group = null) => {
    if (!id || !/^[A-Za-z0-9_-]{1,40}$/.test(String(id))) return;
    let x = null; let z = null;
    if (Array.isArray(v) && v.length >= 2) { x = v[0]; z = v[v.length >= 3 ? 2 : 1]; } else if (v && typeof v === 'object') { const p = Array.isArray(v.pos) ? v.pos : Array.isArray(v.at) ? v.at : null; x = v.x ?? (p ? p[0] : null); z = v.z ?? (p ? p[p.length >= 3 ? 2 : 1] : null); }
    const g = (v && typeof v === 'object' && !Array.isArray(v) && (v.group || v.place)) || group || groupOfId(id);
    out.push({ id: String(id), group: GROUPS.includes(String(g)) ? String(g) : groupOfId(id), ...(Number.isFinite(x) && Number.isFinite(z) ? { x, z } : {}) });
  };
  const list = (arr, group) => { for (const s of arr) { if (typeof s === 'string') one(s, null, group); else if (s && typeof s === 'object') one(s.id, s, group); } };
  const src = j && typeof j === 'object' && !Array.isArray(j) && j.spots ? j.spots : j;
  if (Array.isArray(src)) list(src);
  else if (src && typeof src === 'object') {
    if (j.places && typeof j.places === 'object') for (const [g, arr] of Object.entries(j.places)) if (Array.isArray(arr)) list(arr, g);
    for (const [k, v] of Object.entries(src)) { if (k.startsWith('_') || k === 'places') continue; if (Array.isArray(v) && v.length && typeof v[0] === 'object' && !Number.isFinite(v[0])) list(v, k); else one(k, v); }
  }
  const seen = new Set();
  return out.filter((s) => (seen.has(s.id) ? false : seen.add(s.id)));
}

export class Visitors {
  constructor(live) {
    this.live = live; this.L = live.L;
    this.S = { ...VISITOR_DEFAULTS, ...(this.L.cfg.visitors || {}) };
    let d = {};
    try { d = JSON.parse(fs.readFileSync(path.resolve(live.base, this.S.dataFile), 'utf8')); } catch (e) { this.L.log(`visitors data: ${e.message}`); }
    this.D = { commands: {}, roles: { help: [], storyChars: 60 }, groups: {}, work: [], invite: {}, fallbackSpots: [], lines: {}, ...d };
    this.treeGroup = new Map(); for (const [g, trees] of Object.entries(this.D.groups || {})) for (const t of trees) this.treeGroup.set(t, g);
    this.present = new Map(); // id -> visitor { id, key, from, name, platform, look, role, spot, lang, enteredAt, lastAt, arrived, … }
    this.gate = [];           // waiting at the gate, in order: { id, key, from, name, platform, look, lang, lastAt, text }
    this.fullSaid = false;    // the "full house" line of this crowd episode was said
    this.invites = [];        // helpers waiting for her invitation line: { id, at }
    this.duo = null; this.duoQueue = [];
    this.jobSeen = undefined; this.storyFor = null;
    this.spotCache = null; this.spotCheckAt = -Infinity; this.spotMtime = null;
    this.stats = { entered: 0, left: 0, queued: 0, peak: 0 };
  }

  on() { return this.S.enabled === true; }
  send(c) { this.L.b.queue.push(c); }
  rand() { return this.L.rand(); }
  count() { return this.present.size; }
  get(id) { return this.present.get(id) || null; }
  byKey(key) { for (const v of this.present.values()) if (v.key === key) return v; return null; }
  /** her line's addressee: the visitor id of a chat name (null: not a visitor, or a masked name) */
  idOf(who) {
    if (!who || /^(bạn|ai đó|mọi người)$/i.test(String(who))) return null;
    for (const v of this.present.values()) if (v.from === who) return v.id;
    return null;
  }
  soft() { const L = this.L; return L.asleep() || L.bedTime(); }

  // ---------- who they are ----------

  keyOf(ev) { return viewerKey(ev, this.S.selfNames); } // (the same key as the viewers' flags: flags.js)

  /** a name fit to show over a head: else "Guest" (a rude name, private data, a link, nothing) */
  nameOf(ev) {
    if (ev.badName) return 'Guest';
    const s = String(ev.from || '').replace(/\s+/g, ' ').trim().replace(/^@/, ''); // (YouTube gives the handle: "@name")
    const sf = this.L.b.safety;
    if (!s || /^(bạn|ai đó)$/i.test(s) || /\d{6,}|@|https?:|www\./i.test(s) || sf.hasBlocked(s) || !sf.sayIsSafe(s) || sf.hasPersonalData(s)) return 'Guest';
    return clip(s, 20);
  }

  /** the command of a line: leave | help | holdhands | piggyback | highfive | hug | wave | dance | null */
  command(text) {
    const t = String(text || '').trim();
    const words = plain(t).replace(/[^a-z0-9! ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const first = words.split(' ')[0] || '';
    const p = ` ${words.replace(/!/g, ' ').replace(/\s+/g, ' ').trim()} `;
    for (const k of CMD_ORDER) {
      for (const ph of this.D.commands[k] || []) {
        if (ph.startsWith('!')) { if (first === ph) return k; continue; }
        if (!this.bangOnly && t.length <= this.S.naturalMaxChars && p.includes(` ${ph} `)) return k; // (brain intent on: the words go to the model)
      }
    }
    return null;
  }

  working() { const j = this.L.job; return !!j && !this.L.asleep() && (this.D.work || []).includes(j.tree); }

  /** the role of a line: helper (asks to help / !help) > chat (a question, a story) > helper (came while she works) > wander */
  roleFrom(text, current = null, arriving = false, cmd = null) {
    const p = ` ${plain(text).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
    if (cmd === 'help' || (this.D.roles.help || []).some((w) => p.includes(` ${w} `))) return 'helper';
    if (current === 'helper') return 'helper';
    if (cmd) return current || (arriving && this.working() ? 'helper' : 'wander');
    if (/[?？]/.test(text) || classify(text) === 'question' || plain(text).length >= (this.D.roles.storyChars || 60)) return 'chat';
    if (current) return current;
    return arriving && this.working() ? 'helper' : 'wander';
  }

  // ---------- spots ----------

  /** the visitor spots: the page's file (re-read when it changes), else the fallback ids */
  spots(now = this.L.now()) {
    if (this.spotCache && now - this.spotCheckAt < this.S.spotsReloadSec * 1000) return this.spotCache;
    this.spotCheckAt = now;
    const f = path.resolve(this.live.base, this.S.spotsFile);
    try {
      const st = fs.statSync(f);
      if (this.spotCache && this.spotMtime === st.mtimeMs) return this.spotCache;
      const list = parseSpots(JSON.parse(fs.readFileSync(f, 'utf8')));
      if (list.length) { this.spotCache = list; this.spotMtime = st.mtimeMs; this.spotsFrom = 'file'; return list; }
    } catch { /* no file yet: the fallback ids */ }
    if (this.spotsFrom !== 'fallback') { this.spotCache = parseSpots(this.D.fallbackSpots || []); this.spotsFrom = 'fallback'; this.spotMtime = null; }
    return this.spotCache;
  }

  /** the group of visitor spots for her job now (bt-visitors.json groups), porch by default */
  jobGroup() { const j = this.L.job; return (j && this.treeGroup.get(j.tree)) || 'porch'; }

  nanaXZ() {
    const st = this.L.b.state;
    if (Number.isFinite(st.x) && Number.isFinite(st.z)) return [st.x, st.z];
    return st.spot ? this.L.vocab.xz(st.spot) : null;
  }

  /** a free spot for v (never one another visitor holds): the groups wanted in order, the nearest to her (helper / chat) or a
   *  random one (wander), then any free spot but the campfire, then any */
  pickSpot(v, role = v.role, groups = null) {
    const all = this.spots();
    const taken = new Set([...this.present.values()].filter((o) => o !== v && o.spot).map((o) => o.spot));
    const free = all.filter((s) => !taken.has(s.id));
    if (!free.length) return null;
    let want = groups;
    if (!want) {
      if (role === 'wander') { const g = ['porch', 'garden', 'jetty', 'table'].sort(() => this.rand() - 0.5); want = g; } else want = [this.jobGroup(), 'porch'];
    }
    const me = this.nanaXZ();
    const choose = (c) => {
      if (role !== 'wander' && me && c.every((s) => s.x != null)) return [...c].sort((a, b) => ((a.x - me[0]) ** 2 + (a.z - me[1]) ** 2) - ((b.x - me[0]) ** 2 + (b.z - me[1]) ** 2))[0];
      if (role === 'wander') return c[Math.floor(this.rand() * c.length) % c.length];
      return c[0];
    };
    for (const g of want) { const c = free.filter((s) => s.group === g); if (c.length) return choose(c).id; }
    const rest = free.filter((s) => s.group !== 'campfire');
    return (rest.length ? choose(rest) : choose(free)).id;
  }

  hasFree(group, v = null) {
    const taken = new Set([...this.present.values()].filter((o) => o !== v && o.spot).map((o) => o.spot));
    return this.spots().some((s) => s.group === group && !taken.has(s.id));
  }

  place(v, groups = null) {
    const spot = this.pickSpot(v, v.role, groups);
    if (!spot || spot === v.spot) return;
    v.spot = spot;
    this.send({ op: 'visitor', action: 'goto', vid: v.id, spot });
  }

  // ---------- the chat ----------

  /** a chat line (layer.onChat, before the asleep / rude / live routes): true = taken here (a command answered) */
  onChat(rec, now) {
    if (!this.on()) return false;
    const ev = rec.ev; const text = String(ev.text || '');
    const key = this.keyOf(ev);
    if (!key) return false;
    const at = Math.min(now, rec.at ?? now); // (a line recovered after a restart keeps its own time)
    if (now - at >= this.S.stayMin * 60e3) return false;
    const old = now - at > 30e3; // (an old line: no bubble, no command)
    const cmd = old ? null : this.command(text);
    const asleep = this.L.asleep();
    let v = this.byKey(key);
    const bare = /^\s*!/.test(text); // (a bare "!hug" says nothing of their language: the audience's, vi or en)
    const lang0 = bare ? (this.L.viewerLang?.(ev.from) || (this.L.audience?.current?.(now) === 'en' ? 'en' : 'vi')) : (this.L.viewerLang?.(ev.from) || guessLang(text)) === 'en' ? 'en' : 'vi';
    if (cmd === 'leave') {
      if (v) { this.sayLine('bye', v); this.leave(v, now, 'asked'); return true; }
      const gi = this.gate.findIndex((g) => g.key === key);
      if (gi >= 0) { this.gate.splice(gi, 1); return true; }
      return false;
    }
    if (!v) {
      const g = this.gate.find((x) => x.key === key);
      if (g) { g.lastAt = Math.max(g.lastAt, at); if (!bare) g.lang = lang0; if (cmd) { this.L.nodAck(now); return true; } return false; }
      const base = { id: visitorIdOf(key), key, from: ev.from, name: this.nameOf(ev), platform: PLATFORM[ev.src] || 'dev', look: lookOf(key, this.S.looks), lang: lang0, lastAt: at, text };
      if (this.present.size >= this.S.max) { this.queueAtGate(base, now); return !!cmd && cmd !== 'help'; }
      v = this.enter(base, now, { cmd });
    } else {
      v.lastAt = Math.max(v.lastAt, at); if (!bare) v.lang = lang0;
      const role = this.roleFrom(text, v.role, false, cmd);
      if (role !== v.role) this.setRole(v, role, now);
    }
    if (!old) this.bubble(v, text, now); // (a bare "!hug" shows no bubble; "Nana nắm tay mình đi" does)
    if (!cmd) return false;
    if (asleep && cmd !== 'help') return false; // (asleep: the cat answers, the night path)
    return this.runCommand(v, cmd, now);
  }

  queueAtGate(base, now) {
    if (this.gate.length >= this.S.queueMax) return;
    this.gate.push(base); this.stats.queued += 1;
    this.L.journal(now, { kind: 'visitor_gate', who: base.name, waiting: this.gate.length });
    if (!this.fullSaid) { this.fullSaid = true; this.sayLine('full', null, { lang: base.lang, pri: 2 }); }
  }

  enter(base, now, { cmd = null, fromGate = false } = {}) {
    const role = this.roleFrom(base.text || '', null, true, cmd);
    const v = { ...base, role, spot: null, enteredAt: now, arrived: false, cmdAt: -Infinity, bubbleAt: -Infinity };
    delete v.text;
    this.present.set(v.id, v);
    this.stats.entered += 1;
    const soft = this.soft();
    v.flag = this.live.flags?.on() ? this.live.flags.get(v.key) : null; // (the country they said they are from: the flag on their tag)
    this.send({ op: 'visitor', action: 'enter', vid: v.id, name: v.name, platform: v.platform, look: v.look, role, ...(v.flag ? { flag: v.flag } : {}), ...(soft ? { soft: true } : {}) });
    this.send({ op: 'visitor', action: 'role', vid: v.id, role });
    this.place(v, this.storyFor ? ['campfire'] : null);
    this.L.journal(now, { kind: 'visitor_enter', who: v.name, role, n: this.present.size, platform: v.platform });
    if (this.live.on('records')) this.live.records.peak?.('visitorsAtOnce', this.present.size);
    this.stats.peak = Math.max(this.stats.peak, this.present.size);
    if (this.L.asleep()) this.catGreet(v, now);
    else if (fromGate) this.sayLine('in', v, { pri: 2 });
    if (role === 'helper') this.invites.push({ id: v.id, at: now });
    this.L.log(`visitor in: ${v.name} (${v.platform}, ${role}${v.spot ? ` at ${v.spot}` : ''}) ${this.present.size}/${this.S.max}`);
    return v;
  }

  leave(v, now, why = 'stay') {
    if (!this.present.has(v.id)) return;
    this.present.delete(v.id);
    this.stats.left += 1;
    this.send({ op: 'visitor', action: 'leave', vid: v.id });
    this.duoQueue = this.duoQueue.filter((d) => d.id !== v.id);
    this.invites = this.invites.filter((x) => x.id !== v.id);
    this.L.journal(now, { kind: 'visitor_leave', who: v.name, why, n: this.present.size });
    this.L.log(`visitor out: ${v.name} (${why}) ${this.present.size}/${this.S.max}`);
  }

  /** a viewer set / removed their flag (flags.js; code null = removed): the visitor inside shows it now (a second `enter` updates the
   *  tag on the page; an old page ignores the field); they come in with it next time */
  setFlag(key, code) {
    if (!this.on()) return;
    const v = this.byKey(key);
    if (!v) return;
    v.flag = code || null;
    this.send({ op: 'visitor', action: 'enter', vid: v.id, name: v.name, platform: v.platform, look: v.look, role: v.role, ...(v.flag ? { flag: v.flag } : {}), ...(this.soft() ? { soft: true } : {}) });
  }

  setRole(v, role, now) {
    v.role = role;
    this.send({ op: 'visitor', action: 'role', vid: v.id, role });
    if (!this.storyFor) this.place(v);
    if (role === 'helper' && !v.invited) this.invites.push({ id: v.id, at: now });
  }

  /** the line as a bubble over their head: filtered (rude / private / crisis words: none), links cut, short */
  bubble(v, text, now) {
    const t0 = String(text || '').trim();
    if (!t0 || t0.startsWith('!')) return;
    const sf = this.L.b.safety;
    if (sf.hasBlocked(t0) || sf.hasPersonalData(t0) || sf.isCrisis(t0)) return;
    const t = t0.replace(/https?:\/\/\S+|www\.\S+|\S+\.(com|net|vn|org|io|gg)\b\S*/gi, '').replace(/\S+@\S+/g, '').replace(/\b\d{6,}\b/g, '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
    if (!t || now - v.bubbleAt < this.S.bubbleGapSec * 1000) return;
    v.bubbleAt = now;
    const max = this.S.bubbleMaxChars;
    this.send({ op: 'visitor', action: 'say', vid: v.id, text: t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t, ...(this.soft() ? { soft: true } : {}) });
  }

  // ---------- her lines ----------

  /** a pre-written line of bt-visitors.json in the visitor's language; who = the visitor (its to), vars for {names} */
  sayLine(key, v, { lang = null, pri = 2, vars = {} } = {}) {
    const list = this.D.lines?.[key];
    if (!list?.length) return false;
    const known = v?.from ? this.L.viewerLang?.(v.from) : null; // (what they write in, once the model has read a line)
    const l = known ? (known === 'vi' ? 'vi' : 'en') : lang || v?.lang || 'vi';
    const strings = list.map((x) => (l === 'en' ? x.en : x.vi)).filter(Boolean);
    const text = this.L.pickLine(strings, { fill: (s) => fillLine(s, { who: v?.name || '', ...vars }), kind: 'reply' });
    if (!text) return false;
    return this.L.say(text, { kind: 'reply', pri, lang: l === 'en' ? 'en' : null, langWho: v?.from || null, who: v ? v.from : null, again: false });
  }

  catGreet(v, now) {
    const L = this.L;
    L.catAt = (L.catAt || []).filter((t) => now - t < 60e3);
    if (L.catAt.length >= 3 || (L.catAt.length && now - L.catAt[L.catAt.length - 1] < 10e3)) return false;
    const list = this.D.lines?.cat || [];
    if (!list.length) return false;
    const x = list[Math.floor(this.rand() * list.length) % list.length];
    const en = v.lang === 'en';
    const text = fillLine(en ? x.en : x.vi, { who: v.name });
    if (!L.b.safety.sayIsSafe(text)) return false;
    L.catAt.push(now);
    this.send({ op: 'pet_say', who: 'cat', text: clip(text, L.cfg.limits.sayMaxChars), feeling: 'happy', ...(en ? { lang: 'en' } : { en: fillLine(x.en, { who: v.name }) }) });
    L.journal(now, { kind: 'cat_say', who: v.from, what: 'visitor' });
    return true;
  }

  flushInvites(now) {
    if (!this.invites.length) return;
    const L = this.L;
    const first = this.invites[0];
    const allIn = this.invites.every((x) => this.present.get(x.id)?.arrived);
    if (now - first.at < this.S.inviteWaitSec * 1000 && !allIn) return;
    const vs = this.invites.map((x) => this.present.get(x.id)).filter((v) => v && v.role === 'helper' && !v.invited);
    this.invites = [];
    if (!vs.length || L.asleep() || L.crisis()) return;
    for (const v of vs) v.invited = true;
    const lang = vs.every((v) => v.lang === 'en') ? 'en' : 'vi';
    if (vs.length === 1) {
      const g = this.working() ? (this.D.invite?.[L.job.tree] || 'any') : 'any';
      this.sayLine(this.D.lines?.[`invite.${g}`] ? `invite.${g}` : 'invite.any', vs[0], { lang: vs[0].lang });
    } else {
      const names = vs.slice(0, 3).map((v) => v.name);
      if (vs.length > 3) names.push(lang === 'en' ? 'everyone' : 'mọi người');
      const joined = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} ${lang === 'en' ? 'and' : 'với'} ${names[names.length - 1]}`;
      this.sayLine('group', null, { lang, vars: { names: joined } });
    }
    L.journal(now, { kind: 'visitor_invite', who: vs.map((v) => v.name), job: L.job?.id || null });
  }

  // ---------- commands ----------

  runCommand(v, cmd, now) {
    const L = this.L;
    if (cmd === 'help') { if (v.role !== 'helper') this.setRole(v, 'helper', now); return true; }
    if (now - v.cmdAt < this.S.cmdGapSec * 1000) { L.nodAck(now); return true; }
    v.cmdAt = now;
    if (cmd === 'hug' || cmd === 'highfive' || cmd === 'wave') {
      this.send({ op: 'visitor', action: 'emote', vid: v.id, emote: cmd, ...(this.soft() ? { soft: true } : {}) });
      this.sayLine(cmd, v);
      L.director.sticker(cmd === 'hug' ? 'loving' : 'happy', now);
      L.journal(now, { kind: 'visitor_touch', who: v.name, what: cmd });
      return true;
    }
    if (cmd === 'holdhands' || cmd === 'piggyback') { this.askDuo(v, cmd, now); return true; }
    if (cmd === 'dance') { this.askDance(v, now); return true; }
    return false;
  }

  askDuo(v, kind, now) {
    if (this.duo?.id === v.id || this.duoQueue.some((d) => d.id === v.id)) { this.L.nodAck(now); return; }
    const d = { id: v.id, kind, sec: kind === 'holdhands' ? this.S.holdHandsSec : this.S.piggybackSec, at: now };
    if (!this.duo && this.startDuo(d, now)) return;
    this.duoQueue.push(d);
    this.sayLine('duoWait', v);
    this.L.journal(now, { kind: 'visitor_duo_wait', who: v.name, what: kind, waiting: this.duoQueue.length });
  }

  /** the duo starts: a side request (trees/duo.json): her hands put down, the duo op, the body the page's for sec */
  startDuo(d, now) {
    const L = this.L; const v = this.present.get(d.id);
    if (!v || L.asleep() || L.crisis() || L.side.request.length >= 2) return false;
    const vi = d.kind === 'holdhands' ? `Nắm tay dắt ${v.name} dạo sân` : `Cõng ${v.name} một vòng`;
    pairEn(vi, d.kind === 'holdhands' ? `Walking ${v.name} round the yard, hand in hand` : `A piggyback ride for ${v.name}`);
    const item = { tree: 'duo', who: v.from, title: vi, topic: null, at: now, sec: d.sec, duo: { kind: d.kind, id: d.id, sec: d.sec }, vars: { duoText: vi } };
    L.side.request.push(item);
    this.duo = { ...d, item, startedAt: now };
    this.sayLine(d.kind, v);
    L.journal(now, { kind: 'visitor_duo', who: v.name, what: d.kind });
    return true;
  }

  stepDuo(now) {
    const L = this.L;
    if (this.duo && (!L.side.request.includes(this.duo.item) || now - this.duo.startedAt > (this.duo.sec + 90) * 1000)) {
      const i = L.side.request.indexOf(this.duo.item); if (i > 0) L.side.request.splice(i, 1); // (a stuck one, not running: dropped)
      this.duo = null;
    }
    if (this.duo) return;
    this.duoQueue = this.duoQueue.filter((d) => this.present.has(d.id) && now - d.at < this.S.duoWaitMin * 60e3);
    if (this.duoQueue.length && this.startDuo(this.duoQueue[0], now)) this.duoQueue.shift();
  }

  askDance(v, now) {
    const L = this.L;
    const can = !L.asleep() && !L.calm() && L.canCut() && now - L.lastDanceAt >= L.S.danceGapMin * 60e3 && L.side.request.length < 2;
    if (can) {
      L.lastDanceAt = now;
      L.side.request.push({ tree: 'perform', act: 'life_dance', who: v.from, title: `Nhảy cùng ${v.name}`, topic: null, at: now, dance: null });
      this.sayLine('dance', v);
    } else {
      this.send({ op: 'visitor', action: 'emote', vid: v.id, emote: 'dance', ...(this.soft() ? { soft: true } : {}) });
      this.sayLine('danceWatch', v);
    }
    L.journal(now, { kind: 'visitor_dance', who: v.name, nana: can });
  }

  /** she dances (the dance op): the whole yard dances */
  onNanaDance() {
    if (!this.on()) return;
    for (const v of this.present.values()) if (this.duo?.id !== v.id) this.send({ op: 'visitor', action: 'emote', vid: v.id, emote: 'dance' });
  }

  // ---------- the page, the loop ----------

  /** page -> brain: visitor arrived (in the yard) / near (by Nana) / left (gone from the page: a reload, the gate) */
  onPage(ev, now) {
    if (!this.on()) return;
    const v = this.present.get(ev.id);
    if (!v) return;
    if (ev.action === 'arrived') { v.arrived = true; v.arrivedAt = now; }
    else if (ev.action === 'near') v.nearAt = now;
    else if (ev.action === 'left') { this.present.delete(v.id); this.duoQueue = this.duoQueue.filter((d) => d.id !== v.id); this.L.journal(now, { kind: 'visitor_leave', who: v.name, why: 'page', n: this.present.size }); }
  }

  /** a page (re)start: it knows no visitor; everyone present walks in again */
  onHello() {
    if (!this.on()) return;
    for (const v of this.present.values()) {
      v.arrived = false;
      this.send({ op: 'visitor', action: 'enter', vid: v.id, name: v.name, platform: v.platform, look: v.look, role: v.role, ...(v.flag ? { flag: v.flag } : {}) });
      this.send({ op: 'visitor', action: 'role', vid: v.id, role: v.role });
      if (v.spot) this.send({ op: 'visitor', action: 'goto', vid: v.id, spot: v.spot });
    }
  }

  step(now) {
    if (!this.on()) return;
    const stay = this.S.stayMin * 60e3;
    for (const v of [...this.present.values()]) if (now - v.lastAt >= stay && this.duo?.id !== v.id) this.leave(v, now, 'stay');
    this.gate = this.gate.filter((g) => now - g.lastAt < stay);
    while (this.present.size < this.S.max && this.gate.length) this.enter(this.gate.shift(), now, { fromGate: true });
    if (!this.gate.length) this.fullSaid = false;
    this.flushInvites(now);
    this.stepDuo(now);
    this.stepStory(now);
    this.followJob(now);
  }

  /** her job changed: helpers and chatters move to the spots of her new place (wanderers stay where they are) */
  followJob(now) {
    const id = this.L.job?.id || null;
    if (id === this.jobSeen) return;
    this.jobSeen = id;
    if (this.storyFor) return;
    const g = this.jobGroup();
    for (const v of this.present.values()) {
      if (v.role === 'wander' || this.duo?.id === v.id) continue;
      if (v.spot && groupOfId(v.spot) === g) continue;
      if (!this.hasFree(g, v)) continue; // (her new place is full of visitors: they stay where they are)
      const before = v.spot; this.place(v, [g]);
      if (v.spot !== before && v.role === 'helper' && this.working() && !this.L.asleep()) { v.invited = false; this.invites.push({ id: v.id, at: now }); }
    }
  }

  /** night story time: storyMin+ visitors at the story's start -> everyone to the campfire spots (no sharing); after, back */
  stepStory(now) {
    const L = this.L; const j = L.job;
    const story = j?.id === 'story' ? j : null;
    if (story && this.storyFor !== story && this.present.size >= this.S.storyMin) {
      this.storyFor = story;
      for (const v of this.present.values()) v.spot = null; // (the campfire spots are given out fresh)
      for (const v of this.present.values()) this.place(v, ['campfire']);
      this.sayLine('story', null, { lang: [...this.present.values()].every((v) => v.lang === 'en') ? 'en' : 'vi' });
      L.journal(now, { kind: 'visitor_story', n: this.present.size });
      return;
    }
    if (!story && this.storyFor) {
      this.storyFor = null;
      for (const v of this.present.values()) v.spot = null;
      for (const v of this.present.values()) this.place(v);
    }
  }

  /** the story tree's place ({storySpot}): the campfire with storyMin+ visitors (her own spot of that name, else the known spot
   *  nearest the campfire visitor spots), else her rocker */
  storySpot() {
    if (!this.on() || this.present.size < this.S.storyMin) return 'rocker';
    const L = this.L;
    if (L.vocab.knownSpots().has('campfire')) return 'campfire';
    const cf = this.spots().filter((s) => s.group === 'campfire' && s.x != null);
    if (cf.length) {
      const x = cf.reduce((a, s) => a + s.x, 0) / cf.length; const z = cf.reduce((a, s) => a + s.z, 0) / cf.length;
      const near = L.vocab.nearestSpot([x, z], () => true);
      if (near) return near;
    }
    return 'rocker';
  }

  // ---------- what the brain knows of them ----------

  /** for the director's scene (planning): [{name, role, spot, platform}] */
  list() { return [...this.present.values()].map((v) => ({ name: v.name, role: v.role, spot: v.spot, platform: v.platform })); }

  /** for the reply model: one short line (≤ 300 chars), null with nobody */
  promptBlock(max = 300) {
    if (!this.on() || !this.present.size) return null;
    const parts = [...this.present.values()].map((v) => `${v.name} (${v.role}${v.spot ? `, ${groupOfId(v.spot)}` : ''})`);
    let s = `visitors at home now (little characters in her yard; she may name them): ${parts.join(', ')}`;
    if (this.gate.length) s += `; ${this.gate.length} waiting at the gate`;
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
  }

  health() { return { on: this.on(), in: this.present.size, gate: this.gate.length, duo: this.duo ? this.duo.kind : null, duoQueue: this.duoQueue.length, ...this.stats, spots: this.spotsFrom || null }; }
}
