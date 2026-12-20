// (twitch-chat, owner-approved 20/12, docs/TWITCH-CHAT-NOP.md) The Twitch chat read into the brain, READ ONLY and anonymous:
// Twitch's chat IRC over WebSocket (wss://irc-ws.chat.twitch.tv:443), "PASS <anything>" + "NICK justinfan<random>" (no
// token, no secret: the read-only login that chat viewers and tmi.js use; Twitch's own docs describe only the token login),
// "CAP REQ :twitch.tv/tags twitch.tv/commands" (tags need commands), "JOIN #<channel>". Nana never posts there.
//   - PRIVMSG -> the brain's chat event, exactly like YouTube and the :7790 box: {from: display-name, text, src: 'twitch',
//     uid (the user-id, hashed), lang, isOwner (broadcaster), isModerator}. Emote words are taken out of the text (an
//     emote-only line only shows on the :7790 feed). A line waits holdSec: a CLEARMSG / CLEARCHAT right after it cancels it.
//   - Bits (PRIVMSG with bits) and subs (USERNOTICE sub / resub / subgift / submysterygift) -> donate events, only when
//     donate.enabled (in USD: a bit is a cent, a sub by its plan); else logged and dropped.
//   - A raid (USERNOTICE raid) -> a warm welcome line from Nana ("Welcome raiders from {name}!", English big line).
//   - PING -> PONG; RECONNECT -> a new connection at once; a closed or silent connection -> reconnect with a growing wait.
//   - A flood (a raid's chat): at most ratePerSec lines a second go into the brain (burst at most), the rest wait in a short
//     queue (newest kept: the crowded-room logic of the brain merges what comes); what does not fit is still shown on the
//     :7790 feed, so the owner sees every line.
import { platformUid, NameBook, chatEvent, donateEvent } from './platform-chat.js';
import { guessLang } from './util.js';

export const TW_DEFAULTS = {
  enabled: false, channel: null, url: 'wss://irc-ws.chat.twitch.tv:443', ratePerSec: 2, burst: 5, queueMax: 20, holdSec: 2,
  backoffSec: [1, 60], silentSec: 360, maxText: 140, subUsd: { prime: 4.99, 1000: 4.99, 2000: 9.99, 3000: 24.99 }, bitUsd: 0.01,
};
const RAID_LINES = [
  { vi: 'Chào mừng đoàn raid từ nhà {name}! Vào nhà Nana chơi nè!', en: 'Welcome raiders from {name}! Come on in!' },
  { vi: 'Ui, cả nhà {name} ghé chơi! Chào mừng mọi người nha!', en: 'Welcome, raiders from {name}! So happy you came!' },
  { vi: 'Đoàn của {name} tới rồi! Ngồi xuống uống trà với Nana nha!', en: 'Raiders from {name}, welcome! Grab a cup of tea with me!' },
];

/** IRCv3 tag values: \: ; \s space \\ \ \r \n */
export function unescapeTag(v) {
  return String(v ?? '').replace(/\\(.?)/gs, (_, c) => ({ ':': ';', s: ' ', '\\': '\\', r: '\r', n: '\n', '': '' }[c] ?? c)); // (a lone \ at the end: dropped)
}

/** one IRC line -> { tags, prefix, nick, command, params, text } (null for an empty line) */
export function parseIrc(line) {
  let s = String(line || '').replace(/\r?\n$/, '');
  if (!s) return null;
  const tags = {};
  if (s[0] === '@') {
    const sp = s.indexOf(' ');
    for (const kv of s.slice(1, sp).split(';')) { const i = kv.indexOf('='); tags[i < 0 ? kv : kv.slice(0, i)] = i < 0 ? '' : unescapeTag(kv.slice(i + 1)); }
    s = s.slice(sp + 1);
  }
  let prefix = null;
  if (s[0] === ':') { const sp = s.indexOf(' '); prefix = s.slice(1, sp); s = s.slice(sp + 1); }
  let text = null;
  const ti = s.indexOf(' :');
  if (ti >= 0) { text = s.slice(ti + 2); s = s.slice(0, ti); }
  const [command, ...params] = s.split(' ').filter(Boolean);
  const nick = prefix && prefix.includes('!') ? prefix.slice(0, prefix.indexOf('!')) : null;
  return { tags, prefix, nick, command, params, text };
}

/** the text without the emote words (the tag "emotes": id:start-end,start-end/id:… in code points) */
export function stripEmotes(text, emotes) {
  if (!emotes) return text;
  const cp = Array.from(String(text));
  const drop = new Set();
  for (const part of String(emotes).split('/')) {
    const ranges = part.split(':')[1] || '';
    for (const r of ranges.split(',')) { const [a, b] = r.split('-').map(Number); if (Number.isInteger(a) && Number.isInteger(b)) for (let i = a; i <= b && i < cp.length; i += 1) drop.add(i); }
  }
  return cp.filter((_, i) => !drop.has(i)).join('').replace(/\s+/g, ' ').trim();
}

const sleepReal = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export class TwitchChat {
  constructor({ cfg = {}, brain = null, log = () => {}, WebSocketImpl = globalThis.WebSocket, now = () => Date.now(), sleep = sleepReal, rand = Math.random } = {}) {
    this.cfg = cfg; this.brain = brain;
    this.T = { ...TW_DEFAULTS, ...(cfg.twitch || {}), subUsd: { ...TW_DEFAULTS.subUsd, ...(cfg.twitch?.subUsd || {}) } };
    this.channel = this.T.channel ? String(this.T.channel).trim().replace(/^#/, '').toLowerCase() : null;
    this.WS = WebSocketImpl; this.now = now; this.sleep = sleep; this.rand = rand;
    this.rawLog = log;
    this.running = false; this.ws = null; this.connected = false; this.joined = false; this.lastError = null; this.fails = 0;
    this.names = new NameBook();
    this.queue = [];   // lines waiting for their turn into the brain: { id, uid, login, msg, at }
    this.tokens = this.T.burst; this.tokenAt = now();
    this.day = null; this.msgsToday = 0; this.dropped = 0; this.raids = 0; this.donations = 0; this.donateDropped = 0; this.reconnects = 0;
    this.lastLineAt = now(); this.timer = null; this.loop = null;
  }

  log(s) { this.rawLog(`twitch: ${s}`); }

  health() {
    this.today();
    return { on: !!(this.T.enabled && this.channel), connected: this.connected && this.joined, channel: this.channel || undefined, msgsToday: this.msgsToday,
      queued: this.queue.length, dropped: this.dropped, raids: this.raids, reconnects: this.reconnects, lastError: this.lastError };
  }

  today() { const d = new Date(this.now()).toISOString().slice(0, 10); if (this.day !== d) { this.day = d; this.msgsToday = 0; } }

  start() {
    if (!this.T.enabled) return false;
    if (!this.channel || !/^[a-z0-9_]{2,25}$/.test(this.channel)) { this.lastError = 'no twitch.channel'; this.log('on in the config, but no valid twitch.channel: not reading'); return false; }
    if (!this.WS) { this.lastError = 'no WebSocket in this Node'; this.log(this.lastError); return false; }
    this.running = true;
    this.log(`reading #${this.channel} (anonymous, read only)`);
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
    this.connected = false; this.joined = false;
  }

  // ---------------- the connection ----------------

  /** one connection until it closes -> the reason */
  connect() {
    return new Promise((resolve) => {
      let ws;
      try { ws = new this.WS(this.T.url); } catch (e) { resolve({ error: e.message }); return; }
      this.ws = ws; this.lastLineAt = this.now();
      let done = false; let buf = '';
      const end = (why) => { if (done) return; done = true; clearInterval(watch); this.connected = false; this.joined = false; try { ws.close(); } catch { /* */ } resolve(why); };
      this.wake = () => end({ stop: true });
      const watch = setInterval(() => { if (this.now() - this.lastLineAt > this.T.silentSec * 1000) end({ error: 'silent connection' }); }, 1000);
      ws.onopen = () => {
        this.connected = true;
        const nick = `justinfan${10000 + Math.floor(this.rand() * 80000)}`;
        for (const l of ['CAP REQ :twitch.tv/tags twitch.tv/commands', 'PASS SCHMOOPIIE', `NICK ${nick}`, `JOIN #${this.channel}`]) ws.send(l);
      };
      ws.onmessage = (e) => {
        buf += typeof e.data === 'string' ? e.data : Buffer.from(e.data).toString('utf8');
        const lines = buf.split('\r\n'); buf = lines.pop();
        for (const l of lines) { const r = this.onLine(l, ws); if (r) { end(r); return; } }
      };
      ws.onerror = (e) => { this.lastError = e?.message || 'socket error'; };
      ws.onclose = () => end({ error: this.lastError || 'closed' });
    });
  }

  async run() {
    while (this.running) {
      const r = await this.connect();
      if (!this.running || r.stop) break;
      if (r.reconnect) { this.reconnects += 1; this.log('RECONNECT from Twitch: connecting again'); this.fails = 0; continue; }
      this.fails += 1; this.reconnects += 1;
      this.lastError = r.error || 'closed';
      const [a, b] = this.T.backoffSec;
      const ms = Math.min(b, a * 2 ** (this.fails - 1)) * 1000;
      this.log(`connection ended (${this.lastError}), again in ${Math.round(ms / 1000)} s`);
      const until = this.now() + ms;
      while (this.running && this.now() < until) await this.sleep(Math.min(until - this.now(), 500));
    }
  }

  /** one line from the server -> a reason to end the connection, or null */
  onLine(line, ws) {
    this.lastLineAt = this.now();
    const m = parseIrc(line);
    if (!m) return null;
    switch (m.command) {
      case 'PING': ws.send(`PONG :${m.text ?? 'tmi.twitch.tv'}`); return null;
      case 'RECONNECT': return { reconnect: true };
      case 'JOIN': if (m.nick && m.nick.startsWith('justinfan')) { this.joined = true; this.fails = 0; this.lastError = null; this.log(`joined #${this.channel}`); } return null;
      case 'NOTICE': if (/login|authentication|failed/i.test(m.text || '')) { this.lastError = m.text; return { error: `NOTICE ${m.text}` }; } return null;
      case 'PRIVMSG': this.onPrivmsg(m); return null;
      case 'USERNOTICE': this.onUsernotice(m); return null;
      case 'CLEARMSG': { const id = m.tags['target-msg-id']; if (id) this.queue = this.queue.filter((q) => q.id !== id); return null; }
      case 'CLEARCHAT': { const u = m.tags['target-user-id']; this.queue = this.queue.filter((q) => (u ? q.userId !== u : false)); return null; }
      default: return null;
    }
  }

  who(m) {
    const t = m.tags;
    const uid = platformUid('tw', t['user-id'] || m.nick);
    const from = this.names.nameFor(t['display-name'] || m.nick || 'Khách', uid);
    const badges = String(t.badges || '');
    return { uid, from, userId: t['user-id'] || null, isOwner: /(^|,)broadcaster\//.test(badges), isModerator: t.mod === '1' || /(^|,)moderator\//.test(badges) };
  }

  onPrivmsg(m) {
    const w = this.who(m);
    const raw = String(m.text || '').replace(/^\u0001ACTION (.*)\u0001$/, '$1');
    if (this.brain?.dropSpam?.(w.from, raw, 'twitch', this.now())) return;
    const bits = Number(m.tags.bits) || 0;
    if (bits > 0) this.gift(w, bits * this.T.bitUsd, stripEmotes(raw, m.tags.emotes).replace(/\b[A-Za-z]+\d+\b/g, '').trim(), 'bits');
    let text = stripEmotes(raw, m.tags.emotes);
    if (bits > 0) text = text.replace(/\b[A-Za-z]+\d+\b/g, ''); // (the cheer words: Cheer100…)
    text = text.replace(/\s+/g, ' ').trim().slice(0, this.T.maxText);
    this.today();
    if (!text) { if (raw.trim()) this.feedOnly(w.from, raw); return; } // (an emote-only line: on the owner's feed, not for her)
    const msg = chatEvent({ from: w.from, text, src: 'twitch', uid: w.uid, lang: guessLang(text), isOwner: w.isOwner, isModerator: w.isModerator });
    if (!msg) return;
    this.queue.push({ id: m.tags.id || null, userId: w.userId, msg, at: this.now() });
    if (this.queue.length > this.T.queueMax) { // (a flood: the oldest waiting ones only go on the feed)
      for (const q of this.queue.splice(0, this.queue.length - this.T.queueMax)) { this.dropped += 1; this.feedOnly(q.msg.from, q.msg.text); }
    }
  }

  onUsernotice(m) {
    const t = m.tags; const kind = t['msg-id'];
    if (kind === 'raid') {
      const name = t['msg-param-displayName'] || t['msg-param-login'] || 'bạn';
      this.raids += 1;
      this.log(`raid from ${name} (${t['msg-param-viewerCount'] || '?'} viewers)`);
      this.welcomeRaid(name);
      return;
    }
    const w = this.who(m);
    const plan = t['msg-param-sub-plan'];
    const each = this.T.subUsd[String(plan || '1000').toLowerCase()] ?? this.T.subUsd[1000];
    if (kind === 'sub' || kind === 'resub') this.gift(w, plan === 'Prime' || plan === 'prime' ? 0 : each, String(m.text || '').trim(), kind);
    else if (kind === 'subgift') this.gift(w, each, '', kind);
    else if (kind === 'submysterygift') this.gift(w, each * Math.max(1, Number(t['msg-param-mass-gift-count']) || 1), '', kind);
  }

  gift(w, usd, text, kind) {
    if (this.cfg?.donate?.enabled !== true) { this.donateDropped += 1; this.log(`${kind} from ${w.from} not passed on (donate is off)`); return; }
    const ev = donateEvent({ from: w.from, amount: usd > 0 ? Math.round(usd * 100) / 100 : null, currency: usd > 0 ? 'USD' : null, text: String(text || '').slice(0, this.T.maxText), src: 'twitch', lang: text ? guessLang(text) : '' });
    if (!ev) return;
    this.donations += 1;
    this.brain?.onEvent({ ...ev, uid: w.uid, twType: kind }, this.brain.now());
  }

  welcomeRaid(name) {
    const L = this.brain?.bt;
    const safe = this.brain?.safety ? !this.brain.safety.hasBlocked(name) && this.brain.safety.sayIsSafe(name) : true;
    const who = safe ? String(name).slice(0, 25) : 'a friend';
    const l = RAID_LINES[Math.floor(this.rand() * RAID_LINES.length) % RAID_LINES.length];
    const vi = l.vi.replace('{name}', safe ? who : 'một bạn'); const en = l.en.replace('{name}', who);
    if (L && !L.asleep()) { L.say(vi, { kind: 'event', en, again: true }); L.light?.({ op: 'face', name: 'happy', sec: 6 }); L.journal?.(this.now(), { kind: 'raid', who }); }
    else this.feedOnly('Twitch', `raid: ${who}`);
  }

  feedOnly(from, text) { this.brain?.feed?.push('viewer', from, text, this.brain.now(), { src: 'twitch' }); }

  /** into the brain, at most ratePerSec a second (burst), each line held holdSec (a deletion right after cancels it) */
  drain() {
    const now = this.now();
    this.tokens = Math.min(this.T.burst, this.tokens + ((now - this.tokenAt) / 1000) * this.T.ratePerSec); this.tokenAt = now;
    while (this.queue.length && this.tokens >= 1 && now - this.queue[0].at >= this.T.holdSec * 1000) {
      const q = this.queue.shift(); this.tokens -= 1;
      this.msgsToday += 1;
      this.brain?.onEvent(q.msg, this.brain.now());
    }
  }
}
