// (youtube-chat, owner-approved 20/12, docs/YOUTUBE-CHAT-NOP.md) The YouTube live chat read into the brain, READ ONLY, with
// the official YouTube Data API v3 and an API key (YT_API_KEY from the environment; .env through loadEnvFile). Off unless
// config youtube.enabled. Nothing is ever written to YouTube.
//   1. Find the live chat: config youtube.videoId -> videos.list (liveStreamingDetails.activeLiveChatId, 1 unit); else the
//      channel (youtube.channelId): its uploads playlist (playlistItems.list, 1 unit) + videos.list of the newest few (1
//      unit), every findEverySec while no live is found; and now and then (searchEveryMin, at most searchPerDay a day)
//      search.list eventType=live, in case the uploads list lags.
//   2. Read it with liveChatMessages.streamList (GET /youtube/v3/liveChat/messages/stream, server streaming: each call stays
//      open ~10 s, 5 units a call), again and again with the last nextPageToken as pageToken (no gaps, no repeats; ids are
//      remembered too). Mode 'list' uses liveChatMessages.list (5 units) and honours pollingIntervalMillis. Either way the
//      calls are paced (pace(): at once after a message, a short gap while somebody watches, long in an empty room) so the day's chat budget (quotaPerDay x chatShare) lasts until midnight Pacific (the quota's day):
//      the less is left, the slower the reading.
//   3. A text message (held holdSec, so a deletion right after it cancels it) -> a chat event exactly like the owner's :7790 box: {from: displayName, text, src: 'youtube', uid
//      (the author's channel id, hashed), lang (guessed), isOwner, isModerator}. Deleted ones and the backlog from before
//      the start are skipped. Super Chat / Super Sticker / memberships -> donate events, only when donate.enabled.
//   4. Errors: exponential backoff; quotaExceeded pauses until midnight Pacific; the live ending (offlineAt, chatEndedEvent,
//      liveChatEnded / liveChatNotFound) goes back to finding. The key is sent in the x-goog-api-key header, never in a
//      URL, and every log line is scrubbed of it.
import fs from 'node:fs';
import path from 'node:path';
import { platformUid, NameBook, chatEvent, donateEvent } from './platform-chat.js';
import { guessLang } from './util.js';
import { YouTubePage } from './youtube-page.js';

export const YT_DEFAULTS = {
  enabled: false, videoId: null, channelId: null, base: 'https://youtube.googleapis.com', mode: 'stream',
  quotaPerDay: 10000, chatShare: 0.85, costs: { videos: 1, playlistItems: 1, search: 1, stream: 5, list: 5 },
  findEverySec: 120, searchEveryMin: 10, searchPerDay: 24, backlogSec: 60, maxText: 140, deadlineSec: 35,
  backoffSec: [2, 300], maxResults: 200, staleSec: 300, holdSec: 1,
  // (owner 21/12: a "Hi" took 34 s) the pace: no gap for hotMin minutes after a message, watchedGapSec while somebody watches, quietGapSec in an empty
  // room (the viewers are counted every viewersSec, 1 unit: who comes in is seen before they have typed)
  // (every connection is closed by YouTube after ~10 s and costs 5 units: a whole day without a gap is 40,000 units, the quota is 10,000: so there
  // are gaps. fastHours [from, to] by the Vietnam clock would read those hours with fastGapSec; off: the viewers are from everywhere, owner 21/12)
  fastHours: null, fastGapSec: 3,
  // page: the chat window read as a viewer sees it (youtube-page.js), the API then only looks every backupSec and takes over when the window fails
  page: false, backupSec: 240,
  // (owner 21/12: YouTube is the main live: a new session must never leave her deaf) statusSec: while the window is read, is the live still on (1 unit); newerSec:
  // did the channel start another one (2 units); findFastSec for findFastMin minutes after a live ended, then findEverySec
  statusSec: 45, newerSec: 180, findFastSec: 20, findFastMin: 10,
  hotMin: 5, watchedGapSec: 4, quietGapSec: 120, viewersSec: 75,
};

const PT = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const ptParts = (t) => Object.fromEntries(PT.formatToParts(new Date(t)).filter((p) => p.type !== 'literal').map((p) => [p.type, Number(p.value)]));
/** the quota's day (Pacific time) of a moment: 'YYYY-MM-DD' */
export function ptDay(t) { const p = ptParts(t); return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`; }
/** ms from t to the next midnight Pacific (when the YouTube quota resets) */
export function msToPtMidnight(t) { const p = ptParts(t); return 864e5 - (((p.hour * 60 + p.minute) * 60 + p.second) * 1000 + (t % 1000)); }

/** the video id in a link or an id typed by the owner, or null */
export function videoIdOf(s) {
  const t = String(s || '').trim();
  const m = /(?:youtu\.be\/|\/live\/|\/video\/|\/shorts\/|[?&]v=)([\w-]{11})(?![\w-])/.exec(t) || /^([\w-]{11})$/.exec(t);
  return m ? m[1] : null;
}

/** A viewer's stable id from the author's channel id: short, not the channel id itself */
export const hashUid = (id) => platformUid('yt', id);

/** An incremental reader of streamed JSON objects: a JSON array streamed bit by bit ("[{...},\n{...}]"), newline-delimited
 *  JSON, or server-sent events ("data: {...}"). push(text) -> the whole top-level objects completed so far. */
export class JsonObjectStream {
  constructor() { this.buf = ''; this.depth = 0; this.inStr = false; this.esc = false; this.start = -1; this.pos = 0; }
  push(text) {
    this.buf += text; const out = [];
    for (; this.pos < this.buf.length; this.pos += 1) {
      const c = this.buf[this.pos];
      if (this.inStr) { if (this.esc) this.esc = false; else if (c === '\\') this.esc = true; else if (c === '"') this.inStr = false; continue; }
      if (this.depth === 0 && c !== '{') continue; // ('[', ',', 'data:', blank lines between objects)
      if (c === '"') this.inStr = true;
      else if (c === '{') { if (this.depth === 0) this.start = this.pos; this.depth += 1; }
      else if (c === '}') {
        this.depth -= 1;
        if (this.depth === 0) { try { out.push(JSON.parse(this.buf.slice(this.start, this.pos + 1))); } catch { /* a broken object: skipped */ } this.buf = this.buf.slice(this.pos + 1); this.pos = -1; this.start = -1; }
      }
    }
    return out;
  }
}

export class ApiError extends Error {
  constructor(status, reason, message) { super(`${status} ${reason || ''} ${message || ''}`.trim()); this.status = status; this.reason = reason || null; }
  get quota() { return /quota|rateLimitExceeded|dailyLimitExceeded/i.test(this.reason || '') || (this.status === 403 && /quota/i.test(this.message)); }
  get chatGone() { return ['liveChatEnded', 'liveChatNotFound', 'liveChatDisabled', 'forbidden'].includes(this.reason) || this.status === 404; }
}

const sleepReal = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export class YouTubeChat {
  /** cfg: the brain's config (youtube, donate); brain: onEvent / now / feed; key: the API key (never logged) */
  constructor({ cfg = {}, brain = null, key = process.env.YT_API_KEY, log = () => {}, fetchImpl = globalThis.fetch, now = () => Date.now(), sleep = sleepReal, quotaFile = null, liveFile = null, page = null } = {}) {
    this.cfg = cfg; this.brain = brain; this.key = key || null;
    this.Y = { ...YT_DEFAULTS, ...(cfg.youtube || {}), costs: { ...YT_DEFAULTS.costs, ...(cfg.youtube?.costs || {}) } };
    this.fetch = fetchImpl; this.now = now; this.sleep = sleep;
    this.rawLog = log;
    this.running = false; this.state = 'off'; this.liveChatId = null; this.videoId = null; this.pageToken = null;
    this.connected = false; this.lastError = null; this.pausedUntil = 0; this.fails = 0;
    this.seen = new Set(); this.seenOrder = [];
    this.names = new NameBook(); // (two people with one name: the second gets a mark)
    this.day = null; this.q = { day: null, used: 0, chat: 0, find: 0, searches: 0 };
    // (what was used today outlives a restart: YouTube goes on counting)
    this.quotaFile = quotaFile; if (quotaFile) try { const q = JSON.parse(fs.readFileSync(quotaFile, 'utf8')); if (q.day === ptDay(this.now()) && Number.isFinite(q.used)) this.q = { ...this.q, ...q }; } catch { /* (none yet) */ }
    // which live: the one read last (kept over a restart: the config's id may be an old session's), else the config's. A new id in the config wins.
    this.liveFile = liveFile; this.pinned = this.Y.videoId || null;
    if (liveFile) try { const v = JSON.parse(fs.readFileSync(liveFile, 'utf8')); if (v.cfg === (this.Y.videoId || null) && videoIdOf(v.videoId)) this.pinned = v.videoId; } catch { /* (none yet) */ }
    this.lastStatusAt = -Infinity; this.lastNewerAt = -Infinity; this.gone = 0; this.netFails = 0; this.endedAt = null; this.liveStart = null;
    this.msgsToday = 0; this.donations = 0; this.dropped = 0; this.lastFindAt = -Infinity; this.lastSearchAt = -Infinity;
    this.minWaitMs = 0; this.startedAt = null; this.abort = null; this.loop = null;
    this.page = page; this.said = new Set(); this.lagMs = null; // (page: made at start(), or given by a test)
    this.held = []; // (a text message waits holdSec: a deletion right after it cancels it)
  }

  /** every line logged goes through here: the key never shows */
  log(s) { let t = String(s); if (this.key) t = t.split(this.key).join('***'); this.rawLog(`youtube: ${t}`); }

  health() {
    this.quotaDay();
    return { on: !!(this.Y.enabled && this.key), state: this.state, liveChatId: this.liveChatId || undefined, videoId: this.videoId || undefined, connected: this.connected || !!this.page?.ok(),
      msgsToday: this.msgsToday, pace: this.tier || null, page: this.page ? { state: this.page.ok() ? 'on' : this.page.state, starts: this.page.starts } : null, lagMs: this.lagMs, from: this.from || null, viewers: this.viewers || 0, quotaUsedToday: this.q.used, quotaChat: this.q.chat, quotaFind: this.q.find, lastError: this.lastError };
  }

  start() {
    if (!this.Y.enabled) { this.state = 'off'; return false; }
    if (!this.key) { this.state = 'off'; this.lastError = 'no YT_API_KEY'; this.log('on in the config, but no YT_API_KEY: not reading'); return false; }
    if (!this.Y.videoId && !this.Y.channelId) { this.state = 'off'; this.lastError = 'no videoId or channelId'; this.log('no youtube.videoId or youtube.channelId: not reading'); return false; }
    this.running = true; this.startedAt = this.now();
    if (this.Y.page && !this.page) this.page = new YouTubePage({ log: (s) => this.log(s), onMessage: (m) => this.onPage(m), pidFile: this.quotaFile ? path.join(path.dirname(this.quotaFile), 'youtube-page.pid') : null });
    if (this.page) { this.pageFlush = setInterval(() => this.flush(false), 300); this.pageFlush.unref?.(); }
    this.log(`reading the live chat (${this.pinned ? `video ${this.pinned}` : `channel ${this.Y.channelId}`}, ${this.Y.mode})`);
    if (this.pinned) this.page?.open(this.pinned); // (the window needs the id only: she hears even when the API is away or its quota is used up)
    this.loop = this.run().catch((e) => { this.lastError = e.message; this.log(`stopped: ${e.message}`); });
    return true;
  }

  async stop() { this.running = false; clearInterval(this.pageFlush); this.page?.close(); try { this.abort?.abort(); } catch { /* */ } await this.loop; this.state = 'off'; this.connected = false; }

  // ---------------- the quota ----------------

  quotaDay() {
    const d = ptDay(this.now());
    if (this.q.day !== d) { this.q = { day: d, used: 0, chat: 0, find: 0, searches: 0 }; this.msgsToday = 0; }
    return this.q;
  }
  charge(units, bucket) {
    const q = this.quotaDay(); q.used += units; q[bucket] += units;
    if (this.quotaFile) try { fs.writeFileSync(this.quotaFile, JSON.stringify(q)); } catch { /* (counted in memory only) */ }
  }
  chatBudget() { return Math.floor(this.Y.quotaPerDay * this.Y.chatShare); }
  /** no live is read: the chat uses nothing then, so the looking for it may take from the chat's share (6 of 10 at most: a live found late is still read) */
  findBudget() { const own = this.Y.quotaPerDay - this.chatBudget(); return this.liveChatId ? own : Math.max(own, Math.floor(this.Y.quotaPerDay * 0.6) - this.q.chat); }
  findGapMs() { return 1000 * (this.endedAt != null && this.now() - this.endedAt < this.Y.findFastMin * 60e3 ? Math.min(this.Y.findFastSec, this.Y.findEverySec) : this.Y.findEverySec); }

  // ---------------- the loop ----------------

  async wait(ms) { // (in small steps: stop() is heard)
    const end = this.now() + ms;
    while (this.running && this.now() < end) await this.sleep(Math.min(end - this.now(), 1000));
  }

  async run() {
    while (this.running) {
      const now = this.now();
      if (this.pausedUntil > now) { this.state = 'paused'; this.connected = false; await this.wait(Math.min(this.pausedUntil - now, 60e3)); continue; }
      try {
        if (!this.liveChatId) {
          const gap = this.findGapMs();
          if (now - this.lastFindAt < gap) { this.state = 'searching'; await this.wait(Math.min(gap - (now - this.lastFindAt), 5000)); continue; }
          this.state = 'searching';
          const found = await this.find();
          if (!found) continue;
          this.take(found);
        }
        const t0 = this.now();
        if (this.Y.mode === 'list') await this.readList(); else await this.readStream();
        this.flush(true); // (the end of a call: what is held goes out)
        this.fails = 0; if (this.state !== 'searching') this.lastError = null;
        if (this.liveChatId) await this.pace(this.now() - t0);
      } catch (e) {
        if (!this.running) break;
        await this.onError(e);
      }
    }
    this.connected = false;
  }

  async onError(e) {
    this.connected = false;
    this.lastError = e.message;
    if (e instanceof ApiError && e.quota) {
      this.pausedUntil = this.now() + msToPtMidnight(this.now());
      this.state = 'paused';
      this.log(`quota used up (${e.reason || e.status}): paused until midnight Pacific`);
      return;
    }
    if (e instanceof ApiError && e.chatGone) { this.log(`the live chat is gone (${e.reason || e.status}): finding the live again`); this.endLive(); return; }
    this.fails += 1;
    const [a, b] = this.Y.backoffSec;
    const ms = Math.min(b, a * 2 ** (this.fails - 1)) * 1000;
    this.log(`error (${e.message}), again in ${Math.round(ms / 1000)} s`);
    await this.wait(ms);
  }

  endLive() { this.page?.close(); this.liveChatId = null; this.videoId = null; this.pageToken = null; this.connected = false; this.state = 'searching'; this.viewers = 0; this.liveStart = null; this.endedAt = this.now(); this.lastFindAt = this.now(); }

  /** this live from now on (kept on disk) */
  take(found) {
    this.liveChatId = found.liveChatId; this.videoId = found.videoId; this.pageToken = null; this.liveStart = found.start || null; this.endedAt = null; this.gone = 0; this.pin(found.videoId);
    this.lastStatusAt = this.now(); this.lastNewerAt = this.now();
    this.log(`live found: video ${found.videoId}`); this.page?.open(found.videoId);
  }
  pin(id) { this.pinned = id; if (this.liveFile) try { fs.writeFileSync(this.liveFile, JSON.stringify({ videoId: id, cfg: this.Y.videoId || null, at: this.now() })); } catch { /* (in memory only) */ } }

  /** the owner's own word (his page: "!!live <link>"): an unlisted live is on no public list, the key alone cannot find it */
  setLive(link) {
    const id = videoIdOf(link); if (!id) return 'no video id in it'; if (!this.running) return 'the YouTube chat is off';
    if (id === this.videoId) return null;
    this.log(`the owner gave the live: video ${id}`); this.endLive(); this.pin(id); this.lastFindAt = -Infinity; this.pausedUntil = Math.min(this.pausedUntil, this.now()) || 0; this.page?.open(id); try { this.abort?.abort(); } catch { /* */ }
    return null;
  }

  /** While the window is read (the API's own reading would tell by itself): is this live still on, did the channel start another one.
   *  The window of an ended live stays open and silent: without this she is deaf until the next look of the API. -> false: not this live any more */
  async checkLive() {
    const now = this.now(); const id = this.videoId;
    if (now - this.lastStatusAt >= this.Y.statusSec * 1000) {
      this.lastStatusAt = now; let j = null;
      try { j = await this.getJson('/youtube/v3/videos', { part: 'liveStreamingDetails', id }, this.Y.costs.videos, 'chat'); } catch (e) { if (e instanceof ApiError) { if (e.quota) throw e; } else this.netFails += 1; }
      if (this.videoId !== id) return false; // (the owner gave another one meanwhile)
      if (j) {
        if (this.netFails >= 2) this.page?.distrust('the network was away'); // (its connection may be dead without a sign)
        this.netFails = 0; const v = j.items?.[0]; const d = v?.liveStreamingDetails;
        this.gone = v ? 0 : this.gone + 1; this.viewers = Number(d?.concurrentViewers) || 0; if (d?.actualStartTime) this.liveStart = Date.parse(d.actualStartTime) || this.liveStart;
        if (d?.actualEndTime || this.gone >= 3) { this.log(d?.actualEndTime ? `the live ended at ${d.actualEndTime}: finding the next one` : 'the live cannot be seen any more (private or deleted): finding the next one'); this.endLive(); return false; }
      }
    }
    if (this.Y.channelId && now - this.lastNewerAt >= this.Y.newerSec * 1000) {
      this.lastNewerAt = now; let f = null; try { f = await this.fromUploads('chat'); } catch (e) { if (e instanceof ApiError && e.quota) throw e; }
      if (this.videoId !== id) return false;
      if (f && f.videoId !== id && f.start && this.liveStart && f.start > this.liveStart) { this.log(`the channel has a newer live: ${f.videoId}`); this.page?.close(); this.flush(true); this.take(f); return false; }
    }
    return true;
  }

  /** space the reading calls so the day's chat budget lasts until midnight Pacific */
  async pace(callMs) {
    const cost = this.Y.costs[this.Y.mode === 'list' ? 'list' : 'stream'];
    const left = this.chatBudget() - this.quotaDay().chat;
    const msLeft = msToPtMidnight(this.now());
    if (left < cost) { this.state = 'budget'; this.connected = false; this.log('the day\'s chat budget is used: waiting for midnight Pacific'); await this.wait(msLeft + 1000); return; }
    if (this.page?.ok()) { this.tier = 'page'; const end = this.now() + this.Y.backupSec * 1000; while (this.running && this.now() < end && this.page.ok()) { await this.wait(1000); if (!(await this.checkLive())) return; } return; }
    // fast while the budget stands above what a quiet rest of the day needs; else spread evenly over what is left
    const quiet = (msLeft / (this.Y.quietGapSec * 1000 + 10e3)) * cost;
    if (left - quiet <= cost) { this.tier = 'spread'; const ms = Math.max(this.minWaitMs, msLeft / Math.floor(left / cost) - callMs); if (ms > 0) await this.wait(ms); return; }
    if (this.now() - (this.lastMsgAt ?? -Infinity) < this.Y.hotMin * 60e3) { this.tier = 'hot'; if (this.minWaitMs > 0) await this.wait(this.minWaitMs); return; }
    const [f0, f1] = this.Y.fastHours || [0, 0]; const hourAt = (t) => ((t / 36e5 + 7) % 24); const isFast = (t) => { const h = hourAt(t); return h >= f0 && h < f1; };
    if (isFast(this.now())) { this.tier = 'evening'; await this.wait(Math.max(this.minWaitMs, this.Y.fastGapSec * 1000)); return; }
    // (an empty room, or viewers YouTube does not count: an even spread of what the evening to come leaves, never past quietGapSec)
    let fast = 0; for (let t = this.now(); t < this.now() + msLeft; t += 6e5) if (isFast(t)) fast += 6e5; const free = left - (fast / (this.Y.fastGapSec * 1000 + 10e3)) * cost;
    const end = this.now() + (free > cost ? Math.min(this.Y.quietGapSec * 1000, Math.max(0, ((msLeft - fast) * cost) / free - callMs)) : this.Y.quietGapSec * 1000);
    for (;;) {
      await this.countViewers();
      if (this.viewers > 0) { this.tier = 'watched'; await this.wait(Math.max(this.minWaitMs, this.Y.watchedGapSec * 1000)); return; }
      this.tier = 'quiet'; const rest = end - this.now(); if (rest <= 0 || !this.running) return;
      await this.wait(Math.min(rest, this.Y.viewersSec * 1000));
    }
  }

  /** how many watch now (0 when YouTube does not say); at most every viewersSec, inside the find budget */
  async countViewers() {
    if (!this.videoId || this.now() - (this.lastCountAt ?? -Infinity) < this.Y.viewersSec * 1000 || this.quotaDay().find + 100 > this.findBudget()) return;
    this.lastCountAt = this.now();
    try { const j = await this.getJson('/youtube/v3/videos', { part: 'liveStreamingDetails', id: this.videoId }, this.Y.costs.videos, 'find'); this.viewers = Number(j.items?.[0]?.liveStreamingDetails?.concurrentViewers) || 0; } catch { /* (the next count) */ }
  }

  // ---------------- the API ----------------

  url(path, params) {
    const u = new URL(path, this.Y.base);
    for (const [k, v] of Object.entries(params)) if (v != null && v !== '') u.searchParams.set(k, String(v));
    return u;
  }

  async get(path, params, cost, bucket, { signal = null } = {}) {
    this.charge(cost, bucket); // (a call costs its units even when it fails)
    const res = await this.fetch(this.url(path, params), { headers: { 'x-goog-api-key': this.key, accept: 'application/json' }, signal });
    if (!res.ok) throw await this.apiError(res);
    return res;
  }

  async apiError(res) {
    let reason = null; let message = '';
    try { const j = JSON.parse(await res.text()); reason = j?.error?.errors?.[0]?.reason || j?.error?.status || null; message = String(j?.error?.message || '').slice(0, 200); } catch { /* not JSON */ }
    if (this.key) message = message.split(this.key).join('***');
    return new ApiError(res.status, reason, message);
  }

  async getJson(path, params, cost, bucket) { const r = await this.get(path, params, cost, bucket); return r.json(); }

  /** the live among these videos: one on the air before one that is only planned, the newest first -> { liveChatId, videoId, start } or null */
  async chatOf(ids, bucket = 'find') {
    if (!ids.length) return null;
    const j = await this.getJson('/youtube/v3/videos', { part: 'liveStreamingDetails', id: ids.join(','), maxResults: ids.length }, this.Y.costs.videos, bucket);
    const live = (j.items || []).map((v) => ({ d: v.liveStreamingDetails || {}, id: v.id })).filter((v) => v.d.activeLiveChatId && !v.d.actualEndTime).map((v) => ({ liveChatId: v.d.activeLiveChatId, videoId: v.id, start: Date.parse(v.d.actualStartTime || '') || null }));
    return live.sort((a, b) => (b.start || 0) - (a.start || 0))[0] || null;
  }
  /** the channel's uploads playlist (UC… -> UU…): a public live shows there */
  async fromUploads(bucket) {
    const p = await this.getJson('/youtube/v3/playlistItems', { part: 'contentDetails', playlistId: `UU${String(this.Y.channelId).slice(2)}`, maxResults: 5 }, this.Y.costs.playlistItems, bucket);
    return this.chatOf((p.items || []).map((x) => x.contentDetails?.videoId).filter(Boolean), bucket);
  }

  /** -> { liveChatId, videoId, start } or null */
  async find() {
    const C = this.Y.costs; const now = this.now();
    this.lastFindAt = now;
    if (this.quotaDay().find + C.videos > this.findBudget()) { this.lastError = 'find budget used'; return null; }
    if (this.pinned) {
      const hit = await this.chatOf([this.pinned]);
      if (hit) return hit;
      if (!this.Y.channelId) return null;
    }
    // (that one is over, or was never seen: the channel's own list, so a new session is found by itself)
    const hit = await this.fromUploads('find');
    if (hit) return hit;
    // now and then: search.list eventType=live
    const q = this.quotaDay();
    if (now - this.lastSearchAt >= this.Y.searchEveryMin * 60e3 && q.searches < this.Y.searchPerDay && q.find + C.search <= this.findBudget()) {
      this.lastSearchAt = now; q.searches += 1;
      const s = await this.getJson('/youtube/v3/search', { part: 'id', channelId: this.Y.channelId, eventType: 'live', type: 'video', maxResults: 3 }, C.search, 'find');
      return this.chatOf((s.items || []).map((x) => x.id?.videoId).filter(Boolean));
    }
    return null;
  }

  params() { return { liveChatId: this.liveChatId, part: 'id,snippet,authorDetails', maxResults: this.Y.maxResults, pageToken: this.pageToken }; }

  async readStream() {
    const ctl = new AbortController(); this.abort = ctl;
    const timer = setTimeout(() => ctl.abort(), this.Y.deadlineSec * 1000); const out = setInterval(() => this.flush(false), 500); // (a message goes to her holdSec after it came, not at the end of the call)
    try {
      const res = await this.get('/youtube/v3/liveChat/messages/stream', this.params(), this.Y.costs.stream, 'chat', { signal: ctl.signal });
      this.connected = true; this.state = 'connected';
      const parser = new JsonObjectStream(); const dec = new TextDecoder();
      for await (const chunk of res.body) {
        for (const obj of parser.push(dec.decode(chunk, { stream: true }))) { this.onResponse(obj); if (!this.liveChatId) { ctl.abort(); return; } }
      }
    } catch (e) {
      if (e?.name === 'AbortError' || ctl.signal.aborted) return; // (our deadline or the live's end: the next call resumes)
      throw e;
    } finally { clearTimeout(timer); clearInterval(out); this.abort = null; }
  }

  async readList() {
    const j = await this.getJson('/youtube/v3/liveChat/messages', this.params(), this.Y.costs.list, 'chat');
    this.connected = true; this.state = 'connected';
    this.minWaitMs = Math.max(0, Number(j.pollingIntervalMillis) || 0);
    this.onResponse(j);
  }

  /** one LiveChatMessageListResponse */
  onResponse(r) {
    if (r?.error) { const e = r.error; throw new ApiError(e.code || 500, e.errors?.[0]?.reason || e.status, e.message); }
    const items = Array.isArray(r?.items) ? r.items : [];
    const deleted = new Set(items.filter((m) => m.snippet?.type === 'messageDeletedEvent').map((m) => m.snippet?.messageDeletedDetails?.deletedMessageId));
    let ended = false;
    for (const m of items) {
      const key = `${this.liveChatId}|${m?.id}`;
      if (!m?.id || this.seen.has(key)) continue;
      this.remember(key);
      if (m.snippet?.type === 'chatEndedEvent') { ended = true; continue; }
      if (deleted.has(m.id)) continue;
      this.onMessage(m);
    }
    if (deleted.size) this.held = this.held.filter((h) => !deleted.has(h.id));
    this.flush(false);
    if (r?.nextPageToken) this.pageToken = r.nextPageToken;
    if (r?.offlineAt || ended) { this.log(`the live ended${r.offlineAt ? ` at ${r.offlineAt}` : ''}: finding the next one`); this.endLive(); }
  }

  /** the held text messages out to the brain (all, or those held holdSec) */
  flush(all) {
    const now = this.now(); const out = [];
    this.held = this.held.filter((h) => { if (all || now - h.at >= this.Y.holdSec * 1000) { out.push(h); return false; } return true; });
    for (const h of out) { this.msgsToday += 1; this.brain?.onEvent(h.msg, this.brain.now()); }
  }

  remember(id) { this.seen.add(id); this.seenOrder.push(id); if (this.seenOrder.length > 5000) this.seen.delete(this.seenOrder.shift()); }

  /** a line of the chat window -> as the API gives it */
  onPage(p) {
    if (!p.text || !p.usec) return;
    this.onMessage({ id: `page:${p.id}`, snippet: { type: 'textMessageEvent', publishedAt: new Date(Math.floor(p.usec / 1000)).toISOString(), displayMessage: p.text }, authorDetails: { displayName: p.name, channelId: p.channelId, isChatOwner: p.owner, isChatModerator: p.mod } }, true);
  }

  onMessage(m, fromPage = false) {
    const s = m.snippet || {}; const a = m.authorDetails || {};
    const type = s.type || 'textMessageEvent';
    if (s.hasDisplayContent === false && type === 'textMessageEvent') return;
    const at = Date.parse(s.publishedAt || '');
    // (the backlog from before the brain started, and lines too old to answer now: skipped)
    if (Number.isFinite(at) && ((this.startedAt != null && at < this.startedAt - this.Y.backlogSec * 1000) || at < this.now() - this.Y.staleSec * 1000)) return;
    // (the same line comes from the window and from the API, with two ids: its author and its moment are the same)
    const one = `${a.channelId || s.authorChannelId}|${at}`; if (type === 'textMessageEvent' && Number.isFinite(at)) { if (this.said.has(one)) return; this.said.add(one); if (this.said.size > 3000) this.said.delete(this.said.values().next().value); }
    if (!fromPage && type === 'textMessageEvent' && this.page?.ok() && this.now() - at > 20e3 && at > (this.page.onSince ?? 0)) this.page.distrust('a line it did not show');
    this.lagMs = Number.isFinite(at) ? this.now() - at : null; this.from = fromPage ? 'page' : 'api';
    const uid = hashUid(a.channelId || s.authorChannelId);
    const from = this.names.nameFor(a.displayName, uid);
    const flags = { uid, isOwner: !!a.isChatOwner, isModerator: !!a.isChatModerator };
    if (type === 'textMessageEvent') {
      const text = String(s.textMessageDetails?.messageText ?? s.displayMessage ?? '').replace(/\s+/g, ' ').trim().slice(0, this.Y.maxText);
      if (!text) return;
      if (this.brain?.dropSpam?.(from, text, 'youtube', this.now())) return;
      const msg = chatEvent({ from, text, src: 'youtube', lang: guessLang(text), ...flags });
      if (!msg) return;
      this.lastMsgAt = this.now(); this.held.push({ id: m.id, msg, at: this.now() });
      return;
    }
    const money = { superChatEvent: s.superChatDetails, superStickerEvent: s.superStickerDetails }[type];
    const member = ['newSponsorEvent', 'memberMilestoneChatEvent', 'membershipGiftingEvent'].includes(type);
    if (!money && !member) return; // (polls, bans, gifts received, tombstones…: not for her)
    const text = String(money?.userComment ?? s.memberMilestoneChatDetails?.userComment ?? s.superStickerDetails?.superStickerMetadata?.altText ?? '').replace(/\s+/g, ' ').trim().slice(0, this.Y.maxText);
    const amount = money && Number.isFinite(Number(money.amountMicros)) ? Number(money.amountMicros) / 1e6 : null;
    if (this.cfg?.donate?.enabled !== true) { this.dropped += 1; this.log(`${type} from ${from} not passed on (donate is off)`); return; }
    const ev = donateEvent({ from, amount, currency: money?.currency || null, text, src: 'youtube', lang: text ? guessLang(text) : '' });
    if (!ev) return;
    this.donations += 1;
    this.brain?.onEvent({ ...ev, ...flags, ytType: type }, this.brain.now());
  }
}
