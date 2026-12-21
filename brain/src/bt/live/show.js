// Nana's song show, the brain's side (owner 21/12; docs/SONG-SHOW.md). ONE small module with one door for everybody: request(rec, { theme, for, because, because_sub })
// for a viewer (the intent router's `sing`, or the code words when it is off), her own moments (the sunset, the moon, the rain), donate() (closed by config).
//   asked -> (no theme: she asks once what it should be about) -> writing (a table, a pen, notes; the countdown on the strip) -> the walk -> her words -> the song -> thanks
// The page does the show (app/src/song/show.js, op song); the songs come only from the library music/songs/ the owner fills (npm run song:add).
// She is held by ONE side request (a tree of one node), so her job waits and goes on after it; every state has a hard end; no model call here, none while she sings:
// the chat's hearts light the stage by code, the other lines are kept and answered after. The switch: config.json songShow.enabled (off: she hums as before).
// A song she has not got (a theme, a language, a title, somebody else's): she says so, names the nearest of hers and asks (propose); their yes within offerSec sings it.
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../../config.js';
import { plain } from '../replies.js';
import { topicIsFit } from '../../scene/planner.js';
import { DATA, chooseShow, nearestPlace, byId } from '../../../../stage/src/song/choose.js';
import HOME from '../../../../stage/data/home.json' with { type: 'json' };
import { feelOf, readScore } from '../../../../stage/src/song/score.js';
import { isRain } from '../../scene/intent.js';
import { repertoire, songName, songOf, hasTheme, names, langIn, otherIn, yesNo, songsBlock } from './repertoire.js';

const isSnow = (w) => /snow|tuyết|tuyet/i.test(w || '');
const S = 'success'; const R = 'running';
const inH = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);
const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m));
const pad = (s) => ` ${plain(s).replace(/[^a-z0-9]+/g, ' ').trim()} `;
export const THEMES = DATA.themes;

/* ── the chat's hearts: a line that is nothing but them ── */
const EMO = [['heart', /(?:❤|🧡|💛|💚|💙|💜|🖤|🤍|🤎|🩷|🩵|💖|💗|💓|💞|💕|💘|💝|💟|♥|❣|🥰|😍|😘|🫶|💋|😻|🌹|💐|<3)/gu], ['clap', /(?:👏|🙌|🎉|🎊|👍|🤩|💯)/gu], ['fire', /(?:🔥|✨|⚡|🌟|⭐|💥)/gu], ['tear', /(?:😭|🥺|😢|🥹|😿)/gu]];
const WORDS = [['heart', /^(?:love+|luv|i love (?:you|u|it|this)|love (?:you|u|it|this)(?: nana)?|love nana|yeu qua|yeu nana|thuong qua|thuong nana|hearts?|lovee+|bleedpurple|sarang ?hae+(?:yo)?|suki)$/], ['clap', /^(?:clap(?: clap)*|bravo+|pog(?:champ|gers)?|vo tay|yay+|wo+w+|wo+ho+|hay qua(?: nana)?|tuyet voi)$/], ['fire', /^(?:fire|lit|chay qua)$/], ['tear', /^(?:cry(?:ing)?|biblethump|khoc|hu(?: ?hu)+)$/]];
/** 'heart' | 'clap' | 'fire' | 'tear' when the line is only that, else null. */
export function reactionOf(text) {
  let t = String(text || '').normalize('NFC').replace(/[\u{1F3FB}-\u{1F3FF}\uFE0F\u200D]/gu, ''); if (!t.trim() || t.length > 80) return null; let kind = null; let n = 0;
  for (const [k, re] of EMO) t = t.replace(re, () => { n += 1; kind ||= k; return ' '; });
  const rest = plain(t).replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim(); if (!rest) return n ? kind : null;
  for (const [k, re] of WORDS) if (re.test(rest)) return kind || k; return null;
}
/** The warmth the crowd's hearts of the last 10 s ask for, 0..3 (people: who chats; three of them reach the top in a quiet room). hits: [{ who, at }] */
export function warmthOf(hits, people, now) {
  const L = hits.filter((h) => now - h.at < 10e3); if (!L.length) return 0; const who = new Set(L.map((h) => h.who)).size; const v = who + 0.3 * Math.min(6, L.length - who); const n = Math.max(3, Math.min(30, Math.ceil(people * 0.7)));
  return v >= n * 0.98 || (n > 12 && v >= 12) ? 3 : v >= n * 0.6 ? 2 : v >= Math.min(1, n * 0.3) ? 1 : 0;
}
/** The theme a line speaks of (code words), or null. */
export function themeOf(text) { const p = pad(text); const raw = String(text || '').toLowerCase(); let best = null; for (const t of THEMES) for (const w of t.words) { const hit = /[a-zà-ỹ]/i.test(w) && plain(w).trim() ? p.includes(` ${plain(w).replace(/[^a-z0-9]+/g, ' ').trim()}`) : raw.includes(w); if (hit && (!best || w.length > best.n)) best = { id: t.id, n: w.length }; } return best ? best.id : null; }

/** A viewer asking for a song, in plain words (the intent router off or down: the only door then). */
export function asksSong(text) { const p = plain(text).replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim(); return /\b(?:sing|perform|write)\b.{0,24}\b(?:song|for me|for us|for my|about|something)\b|^(?:please |nana |can you |could you )*sing\b/.test(p) || /(?:^| )hat (?:di|cho|tang|mot bai|1 bai|bai|ve|nghe|len|tieng|nhac)(?: |$)/.test(p) || /歌って|歌を|노래.{0,6}(?:불러|해)|불러\s*줘|唱.{0,4}(?:歌|首|吧)|\bchante(?:s|z|r)?\b.{0,20}\b(?:chanson|moi|nous|pour)\b|\bc[aá]nta(?:me|nos|r)?\b/iu.test(String(text || '').normalize('NFC')); }
/** "What songs do you know?" -> 'songs', "Nana hát được mấy thứ tiếng?" -> 'lang', else null (the code words' door). */
export function asksKnown(text) { const p = pad(text); const yes = /\b(?:what|which|how many) (?:\w+ )?(?:songs?|languages?)\b.{0,24}\b(?:know|sing|learn(?:ed|t)?|have|got)\b/.test(p) || / (?:biet|thuoc|hat duoc|tap duoc|co) (?:hat )?(?:nhung |may |bao nhieu )(?:bai|thu tieng|tieng|ngon ngu)/.test(p); return !yes ? null : / (?:languages?|tieng|ngon ngu) /.test(p) ? 'lang' : 'songs'; }
/** The songs the owner put in: [{ slug, title, themes, mood, lang, volume, feel{}, dur{} }]. */
export function readLibrary(dir, { whole = false } = {}) { // (whole: she sings a song from its beginning to its end, owner 21/12; else one of its three parts)
  let names = []; try { names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && /^[a-z0-9][a-z0-9-]{0,63}$/.test(d.name)).map((d) => d.name); } catch { return []; }
  const out = [];
  for (const slug of names) {
    try {
      const d = path.join(dir, slug); if (!fs.existsSync(path.join(d, 'song.m4a'))) continue; const info = JSON.parse(fs.readFileSync(path.join(d, 'info.json'), 'utf8')); if (info.off) continue; const s = JSON.parse(fs.readFileSync(path.join(d, 'score.json'), 'utf8'));
      const parts = Object.entries((whole && s.dur > 0 ? { full: readScore(s).parts.full } : s.parts) || {}).filter(([, p]) => p && p.t1 > p.t0); if (!parts.length) continue;
      out.push({ slug, title: String(info.title || slug).slice(0, 60), themes: Array.isArray(info.themes) ? info.themes.map(String) : [], mood: info.mood || '', lang: info.lang || 'en', volume: Number.isFinite(info.volume) ? info.volume : 1, parts: Object.fromEntries(parts.map(([k, p]) => [k, { sec: p.t1 - p.t0, feel: feelOf(info, { bpm: s.bpm }, p) }])) });
    } catch { /* (a broken folder: not a song) */ }
  }
  return out;
}
/** Which song and part: one of the right theme (and language, `want`: when they asked for one) if there is any, else the nearest: a theme near it, the mood; her listener's
 *  language, else English; the longest not heard. only: these slugs (an accepted offer, a title). -> { song, part, exact } */
export function chooseSong(lib, { theme, want = null, only = null, lang = 'en', history = [], rand = Math.random }) {
  if (!lib.length) return null; const T = THEMES.find((t) => t.id === theme) || null; const last = (slug, part) => { const i = history.findIndex((h) => h.song === slug && (!part || h.part === part)); return i < 0 ? 99 : i; };
  const mine = only ? lib.filter((s) => only.includes(s.slug)) : []; const ok = (s) => (!T || hasTheme(s, theme)) && (!want || s.lang === want); const right = only ? mine : lib.filter(ok); const pool = right.length ? right : lib;
  // (a song just sung waits its turn, both takes of it, even for a listener of its language: the whole song each time, it would be the same one all evening)
  const name = new Map(lib.map((s) => [s.slug, songName(s.title)])); const titles = new Set(name.values()).size; const sung = [...new Set(history.map((h) => name.get(h.song) || h.song))]; const rest = (s) => { const i = sung.indexOf(name.get(s.slug)); return i < 0 ? 0 : Math.max(0, 1 - i / Math.min(6, titles)); };
  const fit = (s) => { const own = s.themes.indexOf(theme); const near = T ? s.themes.filter((x) => T.near.includes(x)).length : 0; return (own >= 0 ? 6 - own * 0.5 : near ? 3 + Math.min(near, 2) * 0.3 : T && s.mood === T.mood ? 1.5 : 0) + (want && s.lang === want ? 4 : 0) + (s.lang === lang ? 3 : s.lang === 'en' ? 0.5 : 0) - 4.5 * rest(s) - (last(s.slug) < 99 ? 0.4 / (1 + last(s.slug)) : 0); };
  const L = pool.map((s) => ({ s, v: fit(s) + rand() * 0.2 })).sort((a, b) => b.v - a.v)[0].s;
  const part = Object.keys(L.parts).map((p) => ({ p, a: last(L.slug, p), r: rand() })).sort((a, b) => b.a - a.a || a.r - b.r)[0].p;
  return { song: L, part, exact: right.length > 0 };
}

export class SongShow {
  constructor(live) {
    this.live = live; this.L = live.L; const c = this.L.cfg.songShow || {};
    this.D = JSON.parse(fs.readFileSync(path.resolve(live.base, 'bt-show.json'), 'utf8')); this.D = { ...this.D, ...c, sources: { ...this.D.sources, ...(c.sources || {}) }, self: { ...this.D.self, ...(c.self || {}) } };
    this.dir = path.resolve(this.L.cfg.paths.music || path.join(live.base, '..', 'music'), 'songs'); this.logFile = path.join(path.dirname(this.L.b.memory.dir), 'song-shows.jsonl');
    this.queue = []; this.cur = null; this.st = 'off'; this.until = 0; this.lastEnd = -Infinity; this.today = { day: null, n: 0, self: 0 }; this.lastSelf = -Infinity; this.selfAt = 0; this.sang = new Map(); this.offers = new Map(); this.lastSaid = {}; this.ownWords = false; this.held = []; this.free = []; this.freeAt = 0; this.people = new Map(); this.lib = null; this.libAt = -Infinity; this.booted = false;
    this.hits = []; this.sparks = []; this.level = 0; this.levelAt = 0; this.sparkAt = 0; this.sparkBy = new Map(); this.givers = new Map(); this.stats = { shows: 0, dropped: 0, hearts: 0, offered: 0, accepted: 0 };
    this.history = []; try { this.history = fs.readFileSync(this.logFile, 'utf8').trim().split('\n').slice(-60).map((l) => JSON.parse(l)).reverse(); } catch { /* (none yet) */ }
  }
  on(source = null) { return this.L.cfg.songShow?.enabled === true && this.live.S.enabled !== false && (!source || this.D.sources[source] === true); }
  /** She is held by the show (from the writing to the thanks). */
  busy() { return this.st !== 'off' && this.st !== 'asking'; }
  singing() { return this.st === 'ready' || this.st === 'singing'; }
  library(now = this.L.now()) { if (!this.lib || now - this.libAt > 60e3) { this.lib = readLibrary(this.dir, { whole: this.D.whole === true }); this.libAt = now; } return this.lib; }
  sendSong(action, f = {}) { this.live.send({ op: 'song', action, ...f }); }
  name(n, max = 20) { const s = String(n || '').replace(/[\u0000-\u001f<>{}]/g, '').replace(/^@/, '').trim().slice(0, max); const F = this.L.b.safety; return s && !F.hasBlocked(s) && !F.hasPersonalData(s) && F.sayIsSafe(s) ? s : ''; }
  words(t) { const s = String(t || '').replace(/\s+/g, ' ').replace(/[.!?…]+$/, '').trim().slice(0, 60); return s && this.L.b.safety.sayIsSafe(s) && !this.L.b.safety.hasBlocked(s) && !this.L.b.safety.hasPersonalData(s) && topicIsFit(s) ? s : ''; }
  /** One of a key's lines, not the one said last. */
  pick(key) { const list = this.D.lines[key]; if (!list?.length) return null; const was = this.lastSaid[key]; let i = Math.floor(this.L.rand() * list.length) % list.length; if (i === was && list.length > 1) i = (i + 1) % list.length; this.lastSaid[key] = i; return list[i]; }
  /** keys: one line, or 'a+b': the two together (one after the other when too long for one subtitle). */
  line(keys, v = {}, reply = null) {
    const X = keys.split('+').map((k) => this.pick(k)).filter(Boolean); if (!X.length) return; const L = this.L; const to = reply ? L.viewerLang(reply) : null; const K = keys.split('+'); const own = to && this.D.in?.[to]; const theirs = own && (own[K[0]] || own[K.at(-1)]);
    if (theirs) { L.say(fill(theirs, v), { kind: 'reply', pri: 2, who: reply, again: true, lang: to, asIs: true }); return; } // (the short words of the offer are kept in her songs' languages)
    const max = L.cfg.limits.sayMaxChars; const n = (x) => Math.max(fill(x.vi, v).length, fill(x.en, v).length); K.forEach((k, i) => { if (X[i] && n(X[i]) > max) X[i] = [...this.D.lines[k]].sort((a, b) => n(a) - n(b))[0]; }); // (too long with these names: the key's shortest)
    const vi = X.map((x) => fill(x.vi, v)); const en = X.map((x) => fill(x.en, v)); const join = (a) => (a.join(' ').length <= max ? [a.join(' ')] : a); const [VI, EN] = join(vi).length === join(en).length ? [join(vi), join(en)] : [vi, en];
    VI.forEach((t, i) => { const e = EN[i];
      if (reply) L.say(to === 'vi' ? t : e, { kind: 'reply', pri: 2, who: reply, again: true, ...(to === 'vi' ? { lang: 'vi' } : to === 'en' ? { lang: 'en' } : { en: e }) }); else this.live.send({ op: 'say', text: t, en: e, ...(L.audience.current(L.now()) !== 'vi' ? { subLang: L.audience.current(L.now()) } : {}) }); });
  }

  /* ── what she can sing: the library, nothing else ── */
  songs(now) { return repertoire(this.library(now)); }
  /** The titles (layer.js namesNow: a Vietnamese title in an English line is a name). */
  titles() { return this.on() ? this.songs().map((s) => s.title) : []; }
  /** Said in words: { count, countEn, langs, langsEn, titles… } */
  facts(R) { const n = R.length; const L = [...new Set(R.map((s) => s.lang))].map((l) => this.D.langNames[l] || { vi: l, en: l }); const T = R.slice(0, 3).map((s) => `"${s.title}"`); const and = (a, w) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} ${w} ${a.at(-1)}` : a[0]); return { n, count: `${n} bài`, countEn: `${n} song${n > 1 ? 's' : ''}`, langs: and(L.map((x, i) => (i ? x.vi.replace(/^tiếng /, '') : x.vi)), 'và'), langsEn: and(L.map((x) => x.en), 'and'), titles: n > 3 ? `${T.join(', ')}…` : and(T, 'và'), titlesEn: n > 3 ? `${T.join(', ')}…` : and(T, 'and') }; }
  /** The names of languages in the viewer's own (bt-show.json in): { langT, langsT } */
  langsIn(to, lang, R) { if (!this.D.in?.[to]) return {}; const N = new Intl.DisplayNames([to], { type: 'language' }); return { langT: N.of(lang), langsT: [...new Set(R.map((s) => s.lang))].map((l) => N.of(l)).join(/^(ja|zh)$/.test(to) ? '、' : ', ') }; }
  /** The short block for the models (the intent call, the chat answer): what she can sing now, what she offered this viewer. null: no show, no block. recs: the lines to answer */
  block(recs = [], now = this.L.now()) {
    if (!this.on('request')) return null; const ev = recs.at(-1)?.ev || {}; const key = ev.vkey || ev.from; const text = recs.map((r) => r.ev.text).join(' '); const theme = themeOf(text); const T = THEMES.find((t) => t.id === theme); const want = langIn(text, this.D.langWords); const lang = this.L.viewerLang(ev.from);
    return songsBlock(this.songs(now), { score: (s) => (names(text, s) ? 9 : 0) + (theme && hasTheme(s, theme) ? 4 : T && s.themes.some((x) => T.near.includes(x)) ? 2 : 0) + (want && s.lang === want ? 3 : 0) + (s.lang === lang ? 1 : 0), offered: this.offerTo(key, now)?.title, notNow: key ? { again: 'they had one a moment ago', full: 'too many songs waiting', tomorrow: 'bedtime' }[this.limit(key, now)] : null });
  }

  /* ── the doors ── */
  /** A viewer asks for a song (or answers her offer: a.do yes | no). true: taken here (whatever she answered); false: no show (off, nothing in the library): she hums as she
   *  always did. a: { do, theme, lang, song, for, because, because_sub, say }: the intent call's; ownWords after it: the code's line goes out, not the model's (a.say). */
  request(rec, a = {}, now = this.L.now()) {
    this.ownWords = false; const L = this.L; const who = rec.ev.from; const text = rec.ev.text || ''; const key = rec.ev.vkey || who; if (a.do === 'no') { this.refuse(rec, key); return true; }
    if (!this.on('request') || !this.library(now).length) return false; const say = (k, v = {}) => { this.line(k, { who: this.name(who) || 'bạn', ...v }, who); return true; }; const no = (k) => { this.ownWords = true; return say(k); };
    const p = pad(text); const raw = text.toLowerCase(); if (L.b.safety.hasBlocked(text) || !topicIsFit(text) || this.D.unfit.some((w) => raw.includes(w.trim()) && (p.includes(` ${plain(w).trim()}`) || /[^\x20-\x7e]/.test(w)))) return no('unfit');
    const o = this.offerTo(key, now); if (a.do === 'yes' && o) return this.accept(rec, o, now, a);
    const asking = this.st === 'asking' && this.cur?.key === key; if (!asking) { if (a.known && (this.mine(key) || this.limit(key, now))) return say('known', this.facts(this.songs(now))); if (this.mine(key)) return say('wait', { min: this.waitMin(now, this.queue.findIndex((q) => q.key === key)) }); const why = this.limit(key, now); if (why) return no(why); }
    const w = this.wish(a, text, who, now); if (w.offer) { this.propose(rec, w, a, now); if (asking && !this.cur.theme) this.end('offered another'); return true; }
    if (a.song && !w.named) this.ownWords = true; const f = { theme: w.theme, ...(w.pick ? { pick: w.pick } : {}) };
    if (asking) { if (f.theme) { if (this.cur.theme !== f.theme) this.cur.pick = null; Object.assign(this.cur, f); } Object.assign(this.cur, this.reason(a, this.cur)); return true; }
    return this.enqueue(rec, key, { ...f, famous: false, for: this.name(a.for) || this.name(who) || '' }, a, now);
  }
  mine(key) { return this.cur?.key === key || this.queue.some((q) => q.key === key); }
  /** Why this viewer gets no song now (a line's key), or null. */
  limit(key, now) { return now - (this.sang.get(key) ?? -Infinity) < this.D.perViewerMin * 60e3 ? 'again' : this.queue.length + (this.cur ? 1 : 0) >= this.D.queueMax && !this.mine(key) ? 'full' : this.L.bedTime() ? 'tomorrow' : null; }
  enqueue(rec, key, f, a, now, okLine = 'ok', words = {}) {
    const L = this.L; const who = rec.ev.from; const say = (k, v = {}) => { this.line(k, { who: this.name(who) || 'bạn', ...v }, who); return true; };
    const q = { src: 'request', who, key, vid: this.live.visitorsOn() ? this.live.visitors.byKey?.(this.live.visitors.keyOf(rec.ev))?.id || null : null, lang: L.viewerLang(who) || 'en', at: now, asked: false, ...f }; Object.assign(q, this.reason(a, q));
    this.queue.push(q); L.b.memory.journal(now, { kind: 'request', who, what: 'song', how: q.theme || 'any' }); const min = this.waitMin(now, this.queue.length - 1);
    if (min >= 1) return say('wait', { min }); if (!q.theme) { q.asked = true; q.askUntil = now + this.D.askWaitSec * 1000; if (!this.cur) { this.cur = this.queue.shift(); this.go('asking', this.D.askWaitSec, now); } return say('ask', this.askThemes(now)); }
    return say(okLine, words);
  }
  /** What she asks about when no theme was given: only what her songs are about. */
  askThemes(now) { const T = THEMES.filter((t) => this.library(now).some((s) => hasTheme(s, t.id))).slice(0, 4); return { themes: T.map((t) => t.vi).join(', ') || 'gì cũng được', themesEn: T.map((t) => t.en).join(', ') || 'anything' }; }

  /** What they want against what she has: { theme, pick?: slugs, named?, offer?: { song, why } }. why (a line's key): own (somebody else's song), missLang, missTheme, missOther, know (nothing is missing: she proposes one herself). */
  wish(a, text, who, now) {
    const R = this.songs(now); const lang = this.L.viewerLang(who) || 'en'; const theme = this.theme(a.theme) || themeOf(text); const want = langIn(text, this.D.langWords) || (a.lang && (this.D.langNames[String(a.lang).toLowerCase()] ? String(a.lang).toLowerCase() : langIn(`${a.lang} in ${a.lang}`, this.D.langWords))) || null;
    const said = asksSong(text) || /["“「『《]/.test(text) ? R.find((s) => names(text, s)) : null; const model = a.song ? songOf(R, a.song) : null; const p = pad(text); const famous = !said && this.D.famous.some((x) => p.includes(` ${plain(x).trim()} `));
    const fits = (s) => (!theme || hasTheme(s, theme)) && (!want || s.lang === want); const ofLang = (s) => this.theme(s.themes.find((t) => this.theme(t))) || 'happy'; const sing = (L, named = null) => ({ theme: theme && L.every((s) => hasTheme(s, theme)) ? theme : ofLang(L[0]), pick: L.flatMap((s) => s.slugs), named });
    if (!famous && a.do !== 'offer') {
      if (said && (!want || said.lang === want)) return sing([said], said); if (model && fits(model)) return sing([model], model);
      const L = R.filter(fits); if (want && L.length) return sing(L); if (theme && !want && L.length) return { theme };
      if (!theme && !want && !model && !(a.song && a.do) && !otherIn(text, this.D.genres) && R.some((s) => s.lang === lang)) return { theme: null };
    }
    const near = chooseSong(this.library(now), { theme, want, lang, history: this.history, rand: () => this.L.rand() }).song; const song = model || R.find((s) => s.slugs.includes(near.slug)); const has = (l) => R.some((s) => s.lang === l); const other = a.other || otherIn(text, this.D.genres);
    const missing = want && !has(want) ? want : null; const why = famous ? 'own' : missing ? 'missLang' : theme && !R.some(fits) ? 'missTheme' : other || (a.song && !model) ? 'missOther' : !has(lang) ? 'missLang' : 'know'; return { theme, offer: { song, why, model: !!model, lang: missing || lang } };
  }

  /* ── her offer: "I haven't got that one, but …, want to hear it?" One a viewer, offerSec long; nothing is sung, no turn is used, until they say yes ── */
  offerTo(key, now) { const o = this.offers.get(key); if (o && now >= o.until) { this.offers.delete(key); return null; } return o || null; }
  propose(rec, { theme, offer }, a, now) {
    const who = rec.ev.from; const key = rec.ev.vkey || who; const s = offer.song; const R = this.songs(now); const about = s.themes.map((x) => THEMES.find((t) => t.id === x)).find(Boolean); const T = THEMES.find((t) => t.id === theme); const l = this.D.langNames[offer.lang] || { vi: 'tiếng đó', en: 'that language' };
    for (const [k, x] of this.offers) if (now >= x.until) this.offers.delete(k); this.offers.set(key, { title: s.title, slugs: s.slugs, theme: about?.id || 'happy', for: this.name(a.for) || this.name(who) || '', a: { because: a.because, because_sub: a.because_sub }, until: now + this.D.offerSec * 1000 }); this.stats.offered += 1; this.L.log(`song show: offered ${s.slugs[0]} (${offer.why})`);
    this.ownWords = !(a.do === 'offer' && offer.model && a.say && names(a.say, s)); // (the model's words stand only when they name the very song the code offers)
    this.line(offer.why === 'know' ? (a.known === 'lang' ? 'knowLang' : 'know') : `${offer.why}+offer`, { who: this.name(who) || 'bạn', title: s.title, about: about?.vi || 'niềm vui', aboutEn: about?.en || 'a happy day', theme: T?.vi, themeEn: T?.en, lang: l.vi, langEn: l.en, ...this.facts(R), ...this.langsIn(this.L.viewerLang(who), offer.lang, R) }, who);
  }
  accept(rec, o, now, a = {}) {
    const who = rec.ev.from; const key = rec.ev.vkey || who; this.offers.delete(key); this.stats.accepted += 1; const say = (k, v = {}) => { this.line(k, { who: this.name(who) || 'bạn', title: o.title, ...v }, who); return true; }; const f = { theme: o.theme, pick: o.slugs, for: o.for }; const why = { ...o.a, ...(a.because ? a : {}) };
    const q = this.st === 'asking' && this.cur?.key === key ? this.cur : this.queue.find((x) => x.key === key); if (q) { q.why = null; Object.assign(q, f, this.reason(why, f)); return say('yes'); } if (this.mine(key)) return say('wait', { min: this.waitMin(now, 0) });
    const no = this.limit(key, now); if (no) { this.ownWords = true; return say(no); } return this.enqueue(rec, key, f, { because: why.because, because_sub: why.because_sub }, now, 'yes', { title: o.title });
  }
  refuse(rec, key) { this.offers.delete(key); this.line('no', { who: this.name(rec.ev.from) || 'bạn' }, rec.ev.from); }
  /** The code words' door (layer.js legacyRoute: the intent router off, down or out of budget). */
  asks(rec, now) { const t = rec.ev.text; if (!this.on('request')) return false; const known = asksKnown(t); return known || asksSong(t) ? this.request(rec, known && !langIn(t, this.D.langWords) ? { do: 'offer', known } : {}, now) : false; }
  /** (closed by config sources.donate; the donation's tier decides whether to call it) */
  donate({ who, theme = 'thanks', lang = 'en' }, now = this.L.now()) { if (!this.on('donate') || !this.library(now).length || this.queue.length >= this.D.queueMax) return false; this.queue.unshift({ src: 'donate', who, key: `donate:${who}`, lang, at: now, theme: this.theme(theme) || 'thanks', for: this.name(who), ...this.reason({}, { theme }) }); return true; }
  theme(id) { return THEMES.some((t) => t.id === id) ? id : null; }
  reason(a, q) { const en = this.words(a.because); const sub = this.words(a.because_sub); const b = this.D.becauseOf[this.theme(a.theme) || q.theme] || null; return en ? { why: { en, sub: sub || '', own: true } } : b ? { why: { en: b.en, sub: b.vi } } : {}; }
  // (a whole song with its writing, walk and thanks: about 3.5 min)
  waitMin(now, ahead) { const gap = Math.max(0, this.lastEnd + this.D.gapMin * 60e3 - now) / 60e3; const running = this.cur ? 3.5 + this.D.gapMin : 0; return Math.ceil((this.cur ? running : gap) + Math.max(0, ahead) * (this.D.gapMin + 3.5) - 0.25); }

  /** The owner's button on the TEST page (server.js): this song now, no writing, no walk, no countdown; again: its next part. -> an error text or null */
  play(slug, now = this.L.now()) {
    const L = this.L; if (!this.on()) return 'màn hát đang tắt'; this.libAt = -Infinity; const song = this.library(now).find((s) => s.slug === slug); if (!song) return 'không có bài này trong kho'; if (L.asleep()) return 'Nana đang ngủ, chưa hát được';
    if (this.st !== 'off') this.end('owner'); this.queue = []; if (L.side.request.length) { L.side.request = []; L.haltSide('request'); }
    const parts = ['full', 'chorus', 'v1', 'v2'].filter((p) => song.parts[p]); const part = this.played?.slug === slug ? parts[(parts.indexOf(this.played.part) + 1) % parts.length] : parts[0]; this.played = { slug, part };
    const q = { src: 'owner', who: '', key: 'owner', vid: null, lang: song.lang === 'vi' ? 'vi' : 'en', at: now, theme: this.theme(song.themes[0]) || 'happy', asked: true, force: { song, part, exact: true } }; this.cur = Object.assign(q, this.reason({}, q));
    this.begin(now); return null;
  }

  /* ── the chat meanwhile ── */
  /** A chat line (after the visitors' own commands): true = taken here. */
  onChat(rec, now) {
    if (!this.on()) return false; const who = rec.ev.from; const text = rec.ev.text || ''; this.people.set(rec.ev.vkey || who, now);
    const offer = this.offerTo(rec.ev.vkey || who, now); const yn = offer && yesNo(text); if (yn === 'yes') return this.accept(rec, offer, now); if (yn === 'no') { this.refuse(rec, rec.ev.vkey || who); return true; } // (a plain answer to her offer: no model)
    if (this.st === 'asking' && this.cur && (rec.ev.vkey || who) === this.cur.key && !this.cur.theme) {
      if (/^(bat ky|gi cung duoc|tuy(?: nana)?|anything|whatever|any|surprise me|you choose)/.test(plain(text).trim())) { this.cur.any = true; this.cur.theme = this.moodTheme(now); } else if (L_unfit(this, text)) { if (themeOf(text)) this.cur.theme = 'calm'; }
      else { const w = this.wish(otherIn(`hat ${text}`, this.D.genres) && !themeOf(text) ? { do: 'offer', other: true } : {}, text, who, now); if (w.offer && (themeOf(text) || langIn(text, this.D.langWords) || otherIn(`hat ${text}`, this.D.genres))) { this.propose(rec, w, {}, now); this.end('offered another'); return true; } if (!w.offer && w.theme) Object.assign(this.cur, { theme: w.theme, pick: w.pick || null }); }
      if (this.cur.theme) { Object.assign(this.cur, this.reason({}, this.cur)); this.line('ok', { who: this.name(who) || 'bạn' }, who); return true; } return false; }
    if (this.busy() && this.cur && (rec.ev.vkey || who) === this.cur.key && /^(?:nana )?(?:stop(?: singing| it| please)?|dung(?: hat)?(?: lai)?(?: di)?|thoi(?: dung hat)?|cancel|ngung(?: hat)?)(?: nana)?$/.test(plain(text).replace(/[^a-z ]/g, '').trim())) { this.end('asked'); return true; }
    if (!this.singing()) return false;
    const kind = this.D.chatLights ? reactionOf(text) : null; if (kind && this.st === 'singing') { this.spark(rec, kind, now); return true; } if (kind) return true;
    if (this.st === 'singing') { this.held.push(rec); if (this.held.length > this.D.heldMax) this.held.shift(); return true; } // (no model while she sings: read and answered after)
    return false;
  }
  spark(rec, kind, now) {
    const key = rec.ev.vkey || rec.ev.from; this.stats.hearts += 1; if (now - (this.sparkBy.get(key) ?? -Infinity) < 3000) return; this.sparkBy.set(key, now); this.hits.push({ who: key, at: now }); const n = rec.ev.badName ? '' : this.name(String(rec.ev.from || '').split(/\s+/)[0], 12); if (n) this.givers.set(key, n);
    const V = this.live.visitorsOn() ? this.live.visitors : null; const v = V?.byKey?.(V.keyOf(rec.ev)); if (this.sparks.length < 24) this.sparks.push({ kind, ...(v ? { vid: v.id } : {}), ...(n ? { name: n } : {}) });
  }
  lights(now) { // (grouped: ≤ 4 commands a second; the level climbs at once and comes down a step at a time)
    if (now - this.sparkAt < this.D.reactEveryMs) return; this.hits = this.hits.filter((h) => now - h.at < 10e3); const people = [...this.people.values()].filter((t) => now - t < 5 * 60e3).length; const want = warmthOf(this.hits, people, now); const was = this.level;
    if (want > this.level) { this.level = want; this.levelAt = now; } else if (want === this.level) this.levelAt = now; else if (now - this.levelAt > this.D.levelEverySec * 1000) { this.level -= 1; this.levelAt = now; }
    if (!this.sparks.length && this.level === was) return; this.sparkAt = now; this.sendSong('react', { level: this.level, items: this.sparks.splice(0, 10) });
  }

  /* ── her own moments ── */
  moment(now) { const L = this.L; const h = L.hour(); const w = L.b.state.weather || 'clear'; const wet = isRain(w); return this.D.self.moments.find((m) => inH(h, m.hours) && (m.weather === 'rain' ? wet : !wet && !isSnow(w))) || null; void now; }
  moodTheme(now) { const m = this.moment(now); return m ? m.themes[Math.floor(this.L.rand() * m.themes.length)] : 'calm'; }
  self(now) {
    if (!this.on('self') || now - this.selfAt < this.D.self.everySec * 1000) return; this.selfAt = now; if (this.queue.length || this.today.self >= this.D.self.perDay || now - Math.max(this.lastSelf, this.lastEnd) < this.D.self.gapMin * 60e3) return; const m = this.moment(now); if (!m || !this.library(now).length || !this.canStart(now) || this.L.rand() > this.D.self.chance) return;
    const j = this.L.job; if (j && (j.requestedBy || this.L.isAnchor(j) || !this.L.canCut())) return; this.lastSelf = now; this.today.self += 1; const theme = m.themes[Math.floor(this.L.rand() * m.themes.length)]; this.queue.push({ src: 'self', who: '', key: 'self', for: '', lang: 'en', at: now, theme, why: { en: m.en, sub: m.vi } });
  }

  /* ── the run ── */
  canStart(now) {
    const L = this.L; const live = this.live; if (L.asleep() || L.crisis() || L.calm() || L.bedTime() || L.urgent) return false; if (this.D.notDuring.includes(L.job?.tree)) return false;
    if (live.study.active?.() || live.polls.isOn?.() || (live.incidents?.cur && L.side.request.includes(live.incidents.cur)) || live.donate?.cur || L.side.request.length || L.side.reaction.length) return false; void now; return true;
  }
  go(st, sec, now = this.L.now()) { this.st = st; this.since = now; this.until = now + sec * 1000; this.L.log(`song show: ${st}${this.cur ? ` (${this.cur.src}${this.cur.theme ? `, ${this.cur.theme}` : ''})` : ''}`); }
  step(now) {
    if (!this.on()) { if (this.st !== 'off') this.end('off'); return; } if (!this.booted) { this.booted = true; this.sendSong('stop', { why: 'brain start' }); this.sendSong('soon', { sec: 0 }); }
    const L = this.L; if (this.today.day !== L.gameDay) this.today = { day: L.gameDay, n: 0, self: 0 };
    if (this.free.length && !this.busy() && now >= this.freeAt) { this.freeAt = now + this.D.releaseEverySec * 1000; const rec = this.free.shift(); rec.visited = true; L.onChat(rec, now); }
    if (this.st === 'off') { if (!this.queue.length) this.self(now); if (this.queue.length && now - this.lastEnd >= (this.today.n || this.lastEnd > 0 ? this.D.gapMin * 60e3 : 0)) { this.cur = this.queue.shift(); if (!this.cur.theme && !this.cur.asked && this.cur.src === 'request') { this.cur.asked = true; this.line('ask', { who: this.name(this.cur.who) || 'bạn', ...this.askThemes(now) }, this.cur.who); this.go('asking', this.D.askWaitSec, now); } else this.go('asking', this.cur.theme ? 900 : this.D.askWaitSec, now); } return; }
    if (this.st === 'asking') { if (!this.cur.theme && now >= this.until) { this.cur.any = true; this.cur.theme = this.moodTheme(now); Object.assign(this.cur, this.reason({}, this.cur)); this.until = now + 900e3; } if (this.cur.theme) { const talking = L.answering && now - this.since < this.D.chatFirstMaxSec * 1000; if (!talking && this.canStart(now)) this.begin(now); else if (now - this.cur.at > 20 * 60e3) this.end('too long'); } return; }
    if (this.fail) { this.end(this.fail); return; } // (found out inside the tree's tick: ended here, outside it)
    if (this.st === 'singing') this.lights(now); if (now >= this.until) this.end(`${this.st} time-out`); else if (!L.side.request.includes(this.entry) && this.busy()) this.end('cut');
  }
  begin(now) {
    const L = this.L; const D = this.D; const q = this.cur; const lib = this.library(now); const c = q.force || chooseSong(lib, { theme: q.theme, only: q.pick, lang: q.lang, history: this.history, rand: () => L.rand() }); if (!c) { this.end('no song'); return; }
    const w = L.b.state.weather || 'clear'; const wet = isRain(w) ? 'rain' : isSnow(w) ? 'snow' : 'clear'; const seed = 1 + Math.floor(L.rand() * 1e6); const hour = L.hour(); q.song = c.song; q.part = c.part; q.exact = c.exact || !!q.any; if (q.any && !c.exact) { q.theme = this.theme(c.song.themes[0]) || 'happy'; if (!q.why?.own) Object.assign(q, this.reason({}, q)); } // (they left it to her: any song is the right one)
    // (somebody waits for it: she sings at the place nearest to where she stands, owner 21/12; her own moments go anywhere)
    const at = L.b.state; const known = Number.isFinite(at.x) && Number.isFinite(at.z); const near = D.nearest && q.src === 'request' && known ? nearestPlace(at, { hour, weather: wet }) : null;
    q.show = { ...chooseShow({ want: near ? { place: near.id } : {}, seed, feel: c.song.parts[c.part].feel, hour, weather: wet, last: this.history, themes: c.song.themes }), part: c.part }; q.sec = c.song.parts[c.part].sec; q.weather = wet; q.hour = Math.round(hour * 100) / 100;
    // the first note: not sooner than leadSec[0] from now (people hear of it), not later than leadSec[1] after the ask when that can be
    const [lo, hi] = D.leadSec; const P = byId('places', q.show.place); const way = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) * 1.45; const desk = D.writeSpots[wet === 'clear' && !L.night() ? 'day' : 'wet'].map((s) => HOME.spots[L.spotOf(s)]).find(Boolean); q.near = !!near && !!desk && Math.hypot(desk.x - at.x, desk.z - at.z) > D.writeNearM; q.walk = Math.min(110, 6 + (!known ? 30 : q.src !== 'request' || q.near || !desk ? way(P, at) : way(at, desk) + way(desk, P)) / D.walkMps); // (the way there, about: the yard's paths are no straight lines; near: no desk close by, she writes on her feet where she is)
    const lead = Math.max(lo, Math.min(hi, Math.max(q.src === 'self' ? D.selfLeadSec : D.usualLeadSec, D.writeSec[0] + q.walk + 12))); this.first = now + lead * 1000; const ws = D.writeSec; this.writeTo = now + Math.max(ws[0], Math.min(ws[1], lead - q.walk - 12)) * 1000; this.w = null; this.prep = null; if (q.force) { q.walk = 0; this.first = this.writeTo = now; this.w = { stage: 'now' }; }
    const tree = 'song-show'; L.addTree(tree, { version: '1.0.0', name: tree, desc: 'song show', root: { id: '1', name: 'SongShow', desc: '', args: {}, input: [], output: [], children: [] } }); this.entry = { tree, who: q.who || 'Nana', title: 'Viết và hát một bài', at: now, plan: true, song: true, strip: q.force ? { vi: `Hát thử: ${c.song.title}`, en: `Sings: ${c.song.title}` } : { vi: q.for ? `Viết bài hát tặng ${q.for}` : 'Viết một bài hát', en: q.for ? `Writing a song for ${q.for}` : 'Writing a song' } }; L.side.request.push(this.entry);
    this.hits = []; this.sparks = []; this.level = 0; this.givers.clear(); this.held = []; if (D.countdown && !q.force) this.soon(now); this.go('writing', ws[1] + 45, now);
  }
  soon(now) { const l = this.L.audience.current(now); const q = this.cur; const t = this.D.soonSub[q.lang !== 'en' ? q.lang : l] || this.D.soonSub[l] || this.D.soonSub.vi; this.sendSong('soon', { sec: Math.max(1, (this.first - now) / 1000), ...(q.for ? { for: q.for } : {}), writing: this.st !== 'going', sub: { soon: `🎤 ${t}` } }); }
  /** The side tree's one node (nodes.js SongShow), each tick while she is held. */
  tick() {
    const L = this.L; const D = this.D; const now = L.now(); const q = this.cur; if (!q || !this.busy()) return S;
    if (this.st === 'writing') {
      const W = (this.w ||= { stage: 'goto', id: null, gen: -1 }); const spots = D.writeSpots[q.weather === 'clear' && !L.night() ? 'day' : 'wet']; const spot = q.near ? null : spots.map((s) => L.spotOf(s)).find(Boolean);
      if (W.stage === 'goto') { if (!spot || L.isAt(spot)) { W.stage = 'write'; W.id = null; } else if (!W.id || (W.gen !== L.bodyGen && !L.doneOf(W.id))) { W.id = L.heavy('goto', { spot }); W.gen = L.bodyGen; W.at = now; } else if (L.doneOf(W.id) || now - W.at > 40e3) { W.stage = 'write'; W.id = null; } }
      if (W.stage === 'write' && !W.id) { W.id = L.heavy('act', { name: D.writeAct, sec: Math.max(6, Math.min(40, (this.writeTo - now) / 1000 + 4)) }) || null; if (W.id) { L.curAct = { busy: false, until: this.writeTo, name: D.writeAct }; if (!W.said) { W.said = true; this.line('writing'); } } }
      if (now - (W.note || 0) > 6500) { W.note = now; this.live.send({ op: 'sticker', kind: L.rand() < 0.75 ? 'happy' : 'puzzled' }); }
      if (now >= this.writeTo && (W.stage !== 'goto' || now - this.since > 45e3)) { const n = q.why || {}; const lang = q.lang !== 'en' ? q.lang : L.audience.current(now); const card = (D.singsFor[lang] || D.singsFor.vi); const night = inH(L.hour(), D.nightHours);
        this.prep = L.heavy('song', { action: 'prepare', url: `http://${L.cfg.host}:${L.cfg.port}/music/songs/${q.song.slug}`, title: q.force ? q.song.title : songName(q.song.title), show: q.show, ...(q.force ? { now: true } : {}), leadMs: D.mouthLeadMs, volume: Math.round(D.volume * (night ? D.nightVolume : 1) * q.song.volume * 100) / 100, ...(q.for ? { for: q.for } : {}), ...(q.vid ? { forId: q.vid } : {}), ...(n.en ? { why: { en: n.en, sub: n.sub || '' } } : {}), sub: { ...(q.for ? { card: `${fill(card, { name: q.for })}${n.sub ? ` · ${n.sub}` : ''}` } : {}), hint: D.hintSub[lang] || D.hintSub.vi } });
        this.go('going', D.walkMaxSec, now); this.first = Math.max(this.first, now + (q.force ? 4 : q.walk + 10) * 1000); if (D.countdown && !q.force) this.soon(now); }
      return R;
    }
    if (this.st === 'going') { const d = L.doneOf(this.prep); if (!this.prep || (d && !d.ok)) { this.fail = d ? `page: ${d.why || 'no'}` : 'no page'; return R; } if (!d) return R; const need = (q.force ? 4.2 : D.openingSec + 3.6) * 1000; if (this.first < now + need) { this.first = now + need; if (D.countdown && !q.force) this.soon(now); } this.go('ready', (this.first - now) / 1000 + D.startMaxSec, now); this.spoke = !!q.force; return R; }
    if (this.st === 'ready') {
      if (!this.spoke && now >= this.first - (D.openingSec + 3.6) * 1000) { this.spoke = true; const n = q.why || {}; const v = { for: q.for, because: n.sub && (!n.own || q.lang === 'vi') ? n.sub : (D.becauseOf[q.theme] || D.becauseOf.calm).vi, becauseEn: n.en || (D.becauseOf[q.theme] || D.becauseOf.calm).en }; if (!q.exact && q.src === 'request') this.line('near'); else this.line(q.for ? 'open' : 'openSelf', v); }
      if (this.spoke && now >= this.first - 3600 && !this.asked) { this.asked = now; this.sendSong('start'); } return R;
    }
    return R;
  }
  /** The page: {kind:'song', action: started | ended, why}. */
  onPage(ev, now) {
    if (ev.action === 'started' && this.st === 'ready') { this.go('singing', this.cur.sec + 3.6 + this.D.slackSec, now); this.note(now); return; }
    if (ev.action !== 'ended' || !this.busy() || (this.st !== 'singing' && this.st !== 'ready')) return; if (this.st === 'ready' && !this.asked) return;
    if (ev.why === 'done') { const N = [...this.givers.values()]; if (N.length) { const a = N.slice(-3); const more = N.length - a.length; this.line('thanksHearts', { names: more ? `${a.join(', ')} và ${more} bạn nữa` : a.length > 1 ? `${a.slice(0, -1).join(', ')} và ${a.at(-1)}` : a[0], namesEn: more ? `${a.join(', ')} and ${more} more` : a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0] }); } else this.line('thanks'); this.go('thanks', this.D.thanksSec, now); this.stats.shows += 1; this.today.n += 1; this.lastEnd = now; if (this.cur.src === 'request') this.sang.set(this.cur.key, now); }
    else this.end(['sound', 'stall'].includes(ev.why) ? 'sound' : `page: ${ev.why}`);
  }
  /** The log of the shows (brain/data/song-shows.jsonl): enough to render any of them again, nothing private. */
  note(now) { const q = this.cur; const row = { at: new Date(now).toISOString(), src: q.src, song: q.song.slug, theme: q.theme, weather: q.weather, hour: q.hour, ...q.show }; this.history.unshift(row); if (this.history.length > 60) this.history.pop(); try { fs.mkdirSync(path.dirname(this.logFile), { recursive: true }); fs.appendFileSync(this.logFile, `${JSON.stringify(row)}\n`); } catch (e) { this.L.log(`song show log: ${e.message}`); } }
  /** The one way out, from any state; everything is as before. why 'crisis': no word. */
  end(why = 'stopped') {
    const st = this.st; if (st === 'off') return; const q = this.cur; const L = this.L; const now = L.now(); const ok = st === 'thanks'; const held = st !== 'asking'; this.st = 'off'; this.cur = null; this.asked = null; this.fail = null;
    if (held && !ok) { this.sendSong('stop', { why: String(why).slice(0, 30) }); this.stats.dropped += 1; } if (held) this.sendSong('soon', { sec: 0 });
    if (held) { L.side.request = L.side.request.filter((x) => x !== this.entry); if (L.sideInst.request && L.side.request[0] !== this.entry) L.haltSide('request'); this.entry = null; L.bodyGen += 1; }
    this.lastEnd = ok || st === 'singing' ? now : this.lastEnd; this.free.push(...this.held); this.held = []; this.freeAt = now + 2000;
    if (!ok && held && why !== 'crisis' && why !== 'owner' && !L.asleep()) this.line(why === 'sound' ? 'noSound' : why === 'asked' ? 'stopped' : 'dropped'); L.log(`song show over: ${why} (${st}${q ? `, ${q.src}` : ''})`);
  }
  onCrisis() { for (const r of this.held) this.L.b.inbox.ack([r.seq]); this.held = []; if (this.busy()) this.end('crisis'); else if (this.st === 'asking') { this.st = 'off'; this.cur = null; } this.queue = []; this.offers.clear(); }
  /** The page came (again): a show on its way there is gone with it. */
  onHello() { if (this.on()) { if (this.busy()) this.end('the page started again'); else { this.sendSong('stop', { why: 'hello' }); this.sendSong('soon', { sec: 0 }); } this.booted = true; } }
  health() { return { state: this.on() ? this.st : 'disabled', today: this.today.n, queue: this.queue.length, library: this.on() ? this.library().length : 0, level: this.level, ...this.stats, last: this.history[0] ? { song: this.history[0].song, part: this.history[0].part, style: this.history[0].style, at: this.history[0].at } : null }; }
}
const L_unfit = (me, text) => me.L.b.safety.hasBlocked(text) || !topicIsFit(text);
