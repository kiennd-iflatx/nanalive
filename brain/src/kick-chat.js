// (kick-chat, owner-approved 21/12, docs/KICK-CHAT-NOP.md) The Kick chat read into the brain, READ ONLY, no login, never posting.
// UNOFFICIAL path (Kick's web chat): a Pusher websocket (wss://ws-<cluster>.pusher.com/app/<key>), public channel
// `chatrooms.<chatroomId>.v2`, event `App\Events\ChatMessageEvent`. Found by reading Kick's own web client (21/12): the site
// asks POST https://web.kick.com/api/v1/realtime/channels/<id>/chat/connection which provider it may use; accepting only
// "pusher" gives {app_key, cluster} (the site itself prefers Centrifugo now, Pusher still answers), so the key is asked at
// start (config kick.appKey / kick.cluster are the fallback). The chatroom id comes from https://kick.com/api/v2/channels/<slug>
// (config kick.chatroomId wins; if Cloudflare blocks the request, the owner fills the id in).
//   - ChatMessageEvent -> the brain's chat event {from, text, src:'kick', uid (sender id, hashed), lang, isOwner, isModerator}.
//     `[emote:123:name]` tags are taken out (an emote-only line only shows on the :7790 feed). A line waits holdSec: a
//     MessageDeletedEvent right after it cancels it.
//   - Subscriptions / gifts -> donate events only when donate.enabled (else logged and dropped).
//   - pusher:ping -> pusher:pong; a closed or silent connection -> reconnect with a growing wait.
//   - A flood: at most ratePerSec lines a second go into the brain (burst), the rest wait in a short queue (newest kept); what
//     does not fit is still shown on the :7790 feed.
import { platformUid, NameBook, chatEvent, donateEvent } from './platform-chat.js';
import { guessLang } from './util.js';

export const KICK_DEFAULTS = {
  enabled: false, channel: 'nanalifefarm', chatroomId: null, channelId: null, appKey: '34bf7a0ff419a2a775b9', cluster: 'us2', url: null,
  apiUrl: 'https://kick.com/api/v2/channels', realtimeUrl: 'https://web.kick.com/api/v1/realtime/channels',
  ratePerSec: 2, burst: 5, queueMax: 20, holdSec: 2, backoffSec: [1, 60], silentSec: 360, maxText: 140, subUsd: 5, kickUsd: 0.01,
};
const UA = 'Mozilla/5.0 Chrome/124'; // (a long browser string gets a 403 from Cloudflare in Node's fetch; this short one passes, 21/12)
const EVT = { chat: 'App\\Events\\ChatMessageEvent', del: 'App\\Events\\MessageDeletedEvent', sub: 'App\\Events\\SubscriptionEvent', gifts: 'App\\Events\\GiftedSubscriptionsEvent', kicks: 'App\\Events\\KicksGiftedEvent' };

/** the text without Kick's emote tags [emote:37226:KEKW] */
export function stripKickEmotes(text) {
  return String(text ?? '').replace(/\[emote:\d+:[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
}

const sleepReal = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const parseData = (d) => { if (d && typeof d === 'object') return d; try { return JSON.parse(d); } catch { return null; } };

export class KickChat {
  constructor({ cfg = {}, brain = null, log = () => {}, WebSocketImpl = globalThis.WebSocket, fetchImpl = globalThis.fetch, now = () => Date.now(), sleep = sleepReal } = {}) {
    this.cfg = cfg; this.brain = brain;
    this.K = { ...KICK_DEFAULTS, ...(cfg.kick || {}) };
    this.channel = this.K.channel ? String(this.K.channel).trim().replace(/^@/, '').toLowerCase() : null;
    this.chatroomId = this.K.chatroomId ? String(this.K.chatroomId) : null;
    this.appKey = this.K.appKey; this.cluster = this.K.cluster;
    this.WS = WebSocketImpl; this.fetch = fetchImpl; this.now = now; this.sleep = sleep; this.rawLog = log;
    this.running = false; this.ws = null; this.connected = false; this.subscribed = false; this.lastError = null; this.fails = 0;
    this.names = new NameBook(); this.queue = [];
    this.tokens = this.K.burst; this.tokenAt = now();
    this.day = null; this.msgsToday = 0; this.dropped = 0; this.donations = 0; this.donateDropped = 0; this.reconnects = 0;
    this.lastLineAt = now(); this.timer = null; this.loop = null; this.wake = null;
  }

  log(s) { this.rawLog(`kick: ${s}`); }

  health() {
    this.today();
    return { on: !!(this.K.enabled && this.channel), connected: this.connected && this.subscribed, channel: this.channel || undefined, chatroomId: this.chatroomId || undefined,
      msgsToday: this.msgsToday, queued: this.queue.length, dropped: this.dropped, reconnects: this.reconnects, lastError: this.lastError };
  }

  today() { const d = new Date(this.now()).toISOString().slice(0, 10); if (this.day !== d) { this.day = d; this.msgsToday = 0; } }

  start() {
    if (!this.K.enabled) return false;
    if (!this.channel || !/^[a-z0-9_-]{2,40}$/.test(this.channel)) { this.lastError = 'no kick.channel'; this.log('on in the config, but no valid kick.channel: not reading'); return false; }
    if (!this.WS) { this.lastError = 'no WebSocket in this Node'; this.log(this.lastError); return false; }
    this.running = true;
    this.log(`reading ${this.channel} (read only, no login)`);
    this.loop = this.run().catch((e) => { this.lastError = e.message; this.log(`stopped: ${e.message}`); });
    this.timer = setInterval(() => this.drain(), 100);
    return true;
  }

  async stop() {
    this.running = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    try { this.ws?.close(); } catch { /* */ }
    this.wake?.();
    await this.loop;
    this.connected = false; this.subscribed = false;
  }

  // ---------------- finding the ids ----------------

  async getJson(url, opt = {}) {
    if (!this.fetch) throw new Error('no fetch in this Node');
    const res = await this.fetch(url, { ...opt, headers: { 'user-agent': UA, accept: 'application/json', ...(opt.headers || {}) }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    return res.json();
  }

  /** the chatroom id (config wins, else Kick's public channel endpoint) and the Pusher key (asked from Kick, else the config's) */
  async prepare() {
    if (!this.chatroomId) {
      try {
        const j = await this.getJson(`${this.K.apiUrl}/${this.channel}`);
        if (j?.chatroom?.id) { this.chatroomId = String(j.chatroom.id); this.channelId = j.id ?? null; this.log(`chatroom id ${this.chatroomId} (from Kick's channel endpoint)`); }
        else throw new Error('no chatroom in the answer');
      } catch (e) { throw new Error(`cannot find the chatroom id (${e.message}); fill kick.chatroomId in the config`); }
    }
    try {
      const id = this.K.channelId || this.channelId || this.chatroomId;
      const j = await this.getJson(`${this.K.realtimeUrl}/${id}/chat/connection`, { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ client: { id: 'nana-brain', type: 'web' }, capabilities: { accepted_providers: [{ provider: 'pusher' }] } }) });
      const c = (j?.data?.connections || []).find((x) => x.provider === 'pusher')?.credentials;
      if (c?.app_key && c?.cluster) { if (c.app_key !== this.appKey) this.log(`Pusher key from Kick: ${c.app_key} (${c.cluster})`); this.appKey = c.app_key; this.cluster = c.cluster; }
    } catch (e) { this.log(`could not ask Kick for the Pusher key (${e.message}); using the config's`); }
  }

  wsUrl() { return this.K.url || `wss://ws-${this.cluster}.pusher.com/app/${this.appKey}?protocol=7&client=js&version=8.4.0&flash=false`; }

  // ---------------- the connection ----------------

  connect() {
    return new Promise((resolve) => {
      let ws;
      try { ws = new this.WS(this.wsUrl()); } catch (e) { resolve({ error: e.message }); return; }
      this.ws = ws; this.lastLineAt = this.now();
      let done = false;
      const end = (why) => { if (done) return; done = true; clearInterval(watch); this.connected = false; this.subscribed = false; try { ws.close(); } catch { /* */ } resolve(why); };
      this.wake = () => end({ stop: true });
      const watch = setInterval(() => { if (this.now() - this.lastLineAt > this.K.silentSec * 1000) end({ error: 'silent connection' }); }, 1000);
      ws.onopen = () => { this.connected = true; };
      ws.onmessage = (e) => {
        const raw = typeof e.data === 'string' ? e.data : Buffer.from(e.data).toString('utf8');
        let m; try { m = JSON.parse(raw); } catch { return; }
        const r = this.onFrame(m, ws); if (r) end(r);
      };
      ws.onerror = (e) => { this.lastError = e?.message || 'socket error'; };
      ws.onclose = () => end({ error: this.lastError || 'closed' });
    });
  }

  async run() {
    while (this.running) {
      let r;
      try { await this.prepare(); r = await this.connect(); } catch (e) { r = { error: e.message }; }
      if (!this.running || r.stop) break;
      this.fails += 1; this.reconnects += 1;
      this.lastError = r.error || 'closed';
      const [a, b] = this.K.backoffSec;
      const ms = Math.min(b, a * 2 ** (this.fails - 1)) * 1000;
      this.log(`connection ended (${this.lastError}), again in ${Math.round(ms / 1000)} s`);
      const until = this.now() + ms;
      while (this.running && this.now() < until) await this.sleep(Math.min(until - this.now(), 500));
    }
  }

  /** one Pusher frame -> a reason to end the connection, or null */
  onFrame(m, ws) {
    this.lastLineAt = this.now();
    switch (m?.event) {
      case 'pusher:connection_established': ws.send(JSON.stringify({ event: 'pusher:subscribe', data: { auth: '', channel: `chatrooms.${this.chatroomId}.v2` } })); return null;
      case 'pusher_internal:subscription_succeeded': this.subscribed = true; this.fails = 0; this.lastError = null; this.log(`subscribed chatrooms.${this.chatroomId}.v2`); return null;
      case 'pusher:ping': ws.send(JSON.stringify({ event: 'pusher:pong', data: {} })); return null;
      case 'pusher:error': { const d = parseData(m.data); this.lastError = `pusher error ${d?.code ?? ''} ${d?.message ?? ''}`.trim(); return { error: this.lastError }; }
      case EVT.chat: this.onChat(parseData(m.data)); return null;
      case EVT.del: { const d = parseData(m.data); const id = d?.message?.id ?? d?.id; if (id) this.queue = this.queue.filter((q) => q.id !== String(id)); return null; }
      case EVT.sub: { const d = parseData(m.data); this.gift(d?.username, this.K.subUsd * Math.max(1, Number(d?.months) || 1), 'sub'); return null; }
      case EVT.gifts: { const d = parseData(m.data); this.gift(d?.gifter_username, this.K.subUsd * Math.max(1, Number(d?.gifted_usernames?.length) || 1), 'gift'); return null; }
      case EVT.kicks: { const d = parseData(m.data); this.gift(d?.sender?.username, (Number(d?.gift?.amount) || 0) * this.K.kickUsd, 'kicks'); return null; }
      default: return null;
    }
  }

  onChat(d) {
    const s = d?.sender; const raw = String(d?.content ?? '');
    if (!s || !raw.trim()) return;
    const uid = platformUid('kk', s.id ?? s.username);
    const from = this.names.nameFor(s.username || s.slug || 'Khách', uid);
    const badges = (s.identity?.badges || []).map((b) => String(b?.type || ''));
    const isOwner = badges.includes('broadcaster'); const isModerator = badges.includes('moderator');
    if (this.brain?.dropSpam?.(from, raw, 'kick', this.now())) return;
    this.today();
    const text = stripKickEmotes(raw).slice(0, this.K.maxText);
    if (!text) { this.feedOnly(from, stripKickEmotes(raw) || raw); return; } // (an emote-only line: on the owner's feed, not for her)
    const msg = chatEvent({ from, text, src: 'kick', uid, lang: guessLang(text), isOwner, isModerator });
    if (!msg) return;
    this.queue.push({ id: d.id != null ? String(d.id) : null, msg, at: this.now() });
    if (this.queue.length > this.K.queueMax) {
      for (const q of this.queue.splice(0, this.queue.length - this.K.queueMax)) { this.dropped += 1; this.feedOnly(q.msg.from, q.msg.text); }
    }
  }

  gift(name, usd, kind) {
    const from = String(name || 'Khách').slice(0, 30);
    if (this.cfg?.donate?.enabled !== true) { this.donateDropped += 1; this.log(`${kind} from ${from} not passed on (donate is off)`); return; }
    const ev = donateEvent({ from, amount: usd > 0 ? Math.round(usd * 100) / 100 : null, currency: usd > 0 ? 'USD' : null, text: '', src: 'kick', lang: '' });
    if (!ev) return;
    this.donations += 1;
    this.brain?.onEvent({ ...ev, kickType: kind }, this.brain.now());
  }

  feedOnly(from, text) { this.brain?.feed?.push('viewer', from, text, this.brain.now(), { src: 'kick' }); }

  drain() {
    const now = this.now();
    this.tokens = Math.min(this.K.burst, this.tokens + ((now - this.tokenAt) / 1000) * this.K.ratePerSec); this.tokenAt = now;
    while (this.queue.length && this.tokens >= 1 && now - this.queue[0].at >= this.K.holdSec * 1000) {
      const q = this.queue.shift(); this.tokens -= 1;
      this.msgsToday += 1;
      this.brain?.onEvent(q.msg, this.brain.now());
    }
  }
}
