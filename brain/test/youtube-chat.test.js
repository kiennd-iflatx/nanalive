// (youtube-chat, docs/YOUTUBE-CHAT-NOP.md) The YouTube live chat reader against a FAKE YouTube server (node http, no
// network): finding the live (videoId, the channel's uploads, search), streamList (a JSON array streamed bit by bit) and
// list, scripted messages, a cut connection and the pageToken resume (no duplicates, no gaps), the quota count, a quota
// error (paused until midnight Pacific), a Super Chat (donate only when enabled), deleted messages and the backlog skipped,
// the live ending, the key never in a URL nor in a log line; the events reach the real brain and the :7790 feed (YT mark).
import test from 'node:test';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import assert from 'node:assert/strict';
import http from 'node:http';
import { YouTubeChat, videoIdOf, JsonObjectStream, msToPtMidnight, ptDay, hashUid } from '../src/youtube-chat.js';
import { makeSim } from '../src/scene/sim.js';
import { testPageHandler } from '../src/server.js';

const KEY = 'AIzaFAKE-key_0123456789abcdefSECRET';
const CHANNEL = 'UCvXcblJntElEchHUYbKpbgw';

/** the fake YouTube: state the tests change; every request logged (path, query, the key header) */
function fakeYouTube() {
  const S = {
    video: 'vid1', chat: 'chat1', live: true, msgs: [], cut: 0, quotaError: false, offline: false, inUploads: true, inSearch: true,
    reqs: [], tokensSeen: [], listInterval: 50, echoKeyInError: true,
  };
  const msg = (i) => S.msgs[i];
  const page = (from) => {
    const items = S.msgs.slice(from).map((m) => m.raw);
    return { kind: 'youtube#liveChatMessageListResponse', nextPageToken: `p${S.msgs.length}`, items, ...(S.offline ? { offlineAt: '2027-01-06T10:00:00Z' } : {}) };
  };
  const start = (q) => { const t = q.get('pageToken'); if (t) { S.tokensSeen.push(t); return Number(t.slice(1)); } return Math.max(0, S.msgs.length - 75); };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); const q = u.searchParams;
    S.reqs.push({ path: u.pathname, url: req.url, key: req.headers['x-goog-api-key'] });
    const json = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.headers['x-goog-api-key'] !== KEY) return json(400, { error: { code: 400, message: 'API key not valid', errors: [{ reason: 'keyInvalid' }] } });
    if (u.pathname === '/youtube/v3/videos') {
      const ids = (q.get('id') || '').split(',');
      return json(200, { items: ids.filter((id) => id === S.video).map((id) => ({ id, liveStreamingDetails: S.live ? { activeLiveChatId: S.chat, actualStartTime: '2027-01-06T01:00:00Z' } : { actualEndTime: '2027-01-06T09:00:00Z' } })) });
    }
    if (u.pathname === '/youtube/v3/playlistItems') {
      assert.equal(q.get('playlistId'), `UU${CHANNEL.slice(2)}`);
      return json(200, { items: S.inUploads ? [{ contentDetails: { videoId: 'old1' } }, { contentDetails: { videoId: S.video } }] : [{ contentDetails: { videoId: 'old1' } }] });
    }
    if (u.pathname === '/youtube/v3/search') {
      assert.equal(q.get('eventType'), 'live');
      return json(200, { items: S.inSearch ? [{ id: { videoId: S.video } }] : [] });
    }
    if (u.pathname.startsWith('/youtube/v3/liveChat/messages')) {
      if (q.get('liveChatId') !== S.chat) return json(404, { error: { code: 404, message: 'not found', errors: [{ reason: 'liveChatNotFound' }] } });
      if (S.quotaError) return json(403, { error: { code: 403, message: `The request cannot be completed because you have exceeded your quota. key=${S.echoKeyInError ? KEY : ''}`, errors: [{ reason: 'quotaExceeded' }] } });
      const from = start(q);
      if (u.pathname === '/youtube/v3/liveChat/messages') return json(200, { ...page(from), pollingIntervalMillis: S.listInterval });
      // streamList: a JSON array, one response object at a time (two halves of the new messages), then the end
      res.writeHead(200, { 'content-type': 'application/json' });
      const all = S.msgs.slice(from); const half = Math.ceil(all.length / 2);
      const first = { kind: 'youtube#liveChatMessageListResponse', nextPageToken: `p${from + half}`, items: all.slice(0, half).map((m) => m.raw) };
      const second = page(from + half);
      res.write('[');
      res.write(`${JSON.stringify(first).slice(0, 20)}`);
      setTimeout(() => {
        res.write(`${JSON.stringify(first).slice(20)}\r\n,`);
        if (S.cut > 0) { S.cut -= 1; const s = JSON.stringify(second); res.write(s.slice(0, Math.floor(s.length / 2))); setTimeout(() => res.socket.destroy(), 5); return; }
        setTimeout(() => { res.write(`${JSON.stringify(second)}\r\n]`); res.end(); }, 5);
      }, 5);
      return undefined;
    }
    return json(404, { error: { code: 404, message: 'no such path' } });
  });
  S.add = (text, { at, author = 'Bin', channel = `UC_${author}`, type = 'textMessageEvent', extra = {}, owner = false } = {}) => {
    const id = `m${S.msgs.length + 1}`;
    const raw = { kind: 'youtube#liveChatMessage', id, snippet: { type, liveChatId: S.chat, authorChannelId: channel, publishedAt: new Date(at).toISOString(), hasDisplayContent: true, displayMessage: text, ...(type === 'textMessageEvent' ? { textMessageDetails: { messageText: text } } : {}), ...extra }, authorDetails: { channelId: channel, displayName: author, isChatOwner: owner, isChatModerator: false } };
    S.msgs.push({ id, raw, text }); return id;
  };
  void msg;
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve({ S, srv, base: `http://127.0.0.1:${srv.address().port}` })));
}

/** a reader with a fake clock (sleep moves it) and a fake brain that keeps the events */
function reader(base, yt = {}, { donate = false, brain = null, t0 = Date.UTC(2027, 0, 6, 3, 0) } = {}) {
  let T = t0; const logs = []; const events = [];
  const b = brain || { onEvent: (ev) => events.push(ev), now: () => T };
  const r = new YouTubeChat({ cfg: { youtube: { enabled: true, base, channelId: CHANNEL, quotaPerDay: 1e9, findEverySec: 1, staleSec: 1e9, ...yt }, donate: { enabled: donate } }, brain: b, key: KEY, log: (s) => logs.push(s), now: () => T, sleep: async (ms) => { T += Math.max(1, ms); await new Promise((res) => setImmediate(res)); } });
  return { r, logs, events, now: () => T, tick: (ms) => { T += ms; } };
}
const until = async (cond, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end && !cond()) await new Promise((r) => setTimeout(r, 10)); return cond(); };

test('the stream parser: a JSON array streamed in pieces, NDJSON, SSE; strings with braces; the PT day and midnight', () => {
  const p = new JsonObjectStream();
  const a = { x: 'a {b} "c" \\', y: [1, { z: 2 }] }; const b = { n: 2 };
  const s = `[${JSON.stringify(a)},\n${JSON.stringify(b)}]`;
  const got = []; for (let i = 0; i < s.length; i += 7) got.push(...p.push(s.slice(i, i + 7)));
  assert.deepEqual(got, [a, b]);
  assert.deepEqual(new JsonObjectStream().push(`${JSON.stringify(a)}\n${JSON.stringify(b)}\n`), [a, b]);
  assert.deepEqual(new JsonObjectStream().push(`data: ${JSON.stringify(b)}\n\ndata: ${JSON.stringify(a)}\n\n`), [b, a]);
  // the quota's day is the Pacific day: 07:59 UTC on Jan 6 is still Jan 5 in Los Angeles (UTC-8)
  assert.equal(ptDay(Date.UTC(2027, 0, 6, 7, 59)), '2027-01-05');
  assert.equal(ptDay(Date.UTC(2027, 0, 6, 8, 1)), '2027-01-06');
  assert.equal(msToPtMidnight(Date.UTC(2027, 0, 6, 7, 0)), 3600e3);
  assert.match(hashUid('UC_x'), /^yt-[0-9a-f]{16}$/); assert.equal(hashUid('UC_x'), hashUid('UC_x')); assert.notEqual(hashUid('UC_x'), hashUid('UC_y'));
});

test('off by default, no key, no channel: nothing runs, nothing is fetched', async () => {
  let calls = 0; const f = async () => { calls += 1; return new Response('{}'); };
  assert.equal(new YouTubeChat({ cfg: {}, key: KEY, fetchImpl: f }).start(), false);
  const logs = [];
  const noKey = new YouTubeChat({ cfg: { youtube: { enabled: true, channelId: CHANNEL } }, key: '', fetchImpl: f, log: (s) => logs.push(s) });
  assert.equal(noKey.start(), false); assert.equal(noKey.health().lastError, 'no YT_API_KEY');
  assert.equal(new YouTubeChat({ cfg: { youtube: { enabled: true } }, key: KEY, fetchImpl: f }).start(), false);
  assert.equal(calls, 0);
});

test('streamList: found through the channel\'s uploads, messages reach the brain with the right shape, the backlog and deleted ones skipped, owner marked, same names told apart', async () => {
  const { S, srv, base } = await fakeYouTube();
  const R = reader(base);
  const t = R.now();
  S.add('tin cũ từ hôm qua', { at: t - 3600e3, author: 'Cũ' }); // (the backlog: before the start)
  S.add('Nana ơi chào nha', { at: t, author: 'Bin' });
  const del = S.add('lời thô', { at: t, author: 'Tom' });
  S.add('', { at: t, author: 'Mod', type: 'messageDeletedEvent', extra: { hasDisplayContent: false, messageDeletedDetails: { deletedMessageId: del } } });
  S.add('hello Nana!', { at: t, author: 'Kha', owner: true });
  S.add('mình cũng tên Bin nè', { at: t, author: 'Bin', channel: 'UC_other' });
  R.r.start();
  assert.ok(await until(() => R.events.length >= 3));
  await R.r.stop(); srv.close();
  assert.deepEqual(R.events.map((e) => e.text), ['Nana ơi chào nha', 'hello Nana!', 'mình cũng tên Bin nè']);
  const e0 = R.events[0];
  assert.deepEqual([e0.t, e0.kind, e0.from, e0.src, e0.lang], ['event', 'chat', 'Bin', 'youtube', 'vi']);
  assert.equal(e0.uid, hashUid('UC_Bin'));
  assert.equal(R.events[1].isOwner, true); assert.equal(R.events[1].lang, 'en');
  assert.notEqual(R.events[2].from, 'Bin', 'another person called Bin gets a mark'); assert.match(R.events[2].from, /^Bin ·/);
  assert.equal(R.events[2].uid, hashUid('UC_other'));
  assert.ok(S.reqs.some((x) => x.path === '/youtube/v3/playlistItems'));
  assert.ok(!S.reqs.some((x) => x.path === '/youtube/v3/search'), 'the uploads list found it: no search');
});

test('a cut connection: the next call resumes with the last nextPageToken: no duplicates, no gaps; the quota counter is right', async () => {
  const { S, srv, base } = await fakeYouTube();
  const R = reader(base, { videoId: 'vid1' });
  const t = R.now();
  for (let i = 1; i <= 8; i += 1) S.add(`tin ${i}`, { at: t, author: `V${i}` });
  S.cut = 1; // (the first stream dies half way through its second object)
  R.r.start();
  assert.ok(await until(() => R.events.length >= 8));
  for (let i = 9; i <= 14; i += 1) S.add(`tin ${i}`, { at: R.now(), author: `V${i}` });
  assert.ok(await until(() => R.events.length >= 14));
  await new Promise((r) => setTimeout(r, 100));
  await R.r.stop(); srv.close();
  const texts = R.events.map((e) => e.text);
  assert.deepEqual(texts, Array.from({ length: 14 }, (_, i) => `tin ${i + 1}`), 'every message once, in order');
  assert.ok(S.tokensSeen.includes('p4'), `resumed from the token before the cut (${S.tokensSeen.slice(0, 4)})`);
  // the quota: 1 unit for videos.list + 5 a stream call
  const streams = S.reqs.filter((x) => x.path === '/youtube/v3/liveChat/messages/stream').length;
  const videos = S.reqs.filter((x) => x.path === '/youtube/v3/videos').length;
  const h = R.r.health();
  // (reading without a gap: at stop() one call may be paid for that the server never saw)
  const cut = h.quotaChat - streams * 5; assert.ok(cut === 0 || cut === 5, JSON.stringify(h)); assert.equal(h.quotaFind, videos); assert.equal(h.quotaUsedToday, h.quotaChat + h.quotaFind);
  assert.equal(h.msgsToday, 14);
  assert.ok(!S.reqs.some((x) => x.url.includes(KEY)), 'the key is never in a URL');
});

test('list mode: pollingIntervalMillis honoured; the budget slows the reading as it is used', async () => {
  const { S, srv, base } = await fakeYouTube();
  S.listInterval = 7000;
  const R = reader(base, { videoId: 'vid1', mode: 'list' });
  S.add('một', { at: R.now() });
  const t0 = R.now();
  R.r.start();
  assert.ok(await until(() => S.reqs.filter((x) => x.path === '/youtube/v3/liveChat/messages').length >= 3));
  await R.r.stop(); srv.close();
  const n = S.reqs.filter((x) => x.path === '/youtube/v3/liveChat/messages').length;
  assert.ok(R.now() - t0 >= (n - 1) * 7000, 'at least pollingIntervalMillis between two calls');
  assert.deepEqual(R.events.map((e) => e.text), ['một']);
  // the budget: 1,000 chat units left and 10 h to midnight Pacific -> 200 calls -> one every 3 min
  const r = new YouTubeChat({ cfg: { youtube: { enabled: true, videoId: 'v', quotaPerDay: 1000, chatShare: 1 } }, key: KEY, now: () => Date.UTC(2027, 0, 6, 22, 0), sleep: async () => {} });
  let waited = 0; r.wait = async (ms) => { waited = ms; };
  await r.pace(1000);
  assert.ok(Math.abs(waited - (10 * 3600e3 / 200 - 1000)) < 5, `${waited}`);
  r.charge(900, 'chat'); await r.pace(1000);
  assert.ok(waited > 10 * 3600e3 / 200, 'less left: slower');
});

test('quotaExceeded: paused until midnight Pacific, the key scrubbed from every log line; other errors back off', async () => {
  const { S, srv, base } = await fakeYouTube();
  S.quotaError = true;
  const R = reader(base, { videoId: 'vid1' });
  R.r.start();
  assert.ok(await until(() => R.r.state === 'paused'));
  const h = R.r.health();
  assert.match(h.lastError, /quotaExceeded/);
  assert.ok(R.r.pausedUntil - R.now() <= msToPtMidnight(R.now()) + 1000 && R.r.pausedUntil > R.now());
  const calls = S.reqs.length;
  await new Promise((r) => setTimeout(r, 100));
  assert.ok(S.reqs.length <= calls + 1, 'no more calls while paused');
  await R.r.stop(); srv.close();
  for (const l of R.logs) assert.ok(!l.includes(KEY), `the key in a log line: ${l}`);
  assert.ok(!JSON.stringify(h).includes(KEY), 'nor in /health');
  assert.ok(R.logs.some((l) => /paused until midnight Pacific/.test(l)));
  // a server error: backoff 2 s, 4 s, 8 s…
  const r2 = new YouTubeChat({ cfg: { youtube: { enabled: true, videoId: 'v' } }, key: KEY, log: () => {}, now: () => 0, sleep: async () => {} });
  const w = []; r2.wait = async (ms) => { w.push(ms); };
  for (let i = 0; i < 4; i += 1) await r2.onError(new Error('boom'));
  assert.deepEqual(w, [2000, 4000, 8000, 16000]);
});

test('Super Chat / Super Sticker / membership -> donate only when donate.enabled; otherwise logged and dropped', async () => {
  for (const enabled of [false, true]) {
    const { S, srv, base } = await fakeYouTube();
    const R = reader(base, { videoId: 'vid1' }, { donate: enabled });
    const t = R.now();
    S.add('$5.00', { at: t, author: 'Tom', type: 'superChatEvent', extra: { superChatDetails: { amountMicros: '5000000', currency: 'USD', amountDisplayString: '$5.00', userComment: 'love you Nana', tier: 2 } } });
    S.add('', { at: t, author: 'Mai', type: 'superStickerEvent', extra: { superStickerDetails: { amountMicros: '20000000000', currency: 'VND', superStickerMetadata: { altText: 'a cat sticker' } } } });
    S.add('', { at: t, author: 'Lan', type: 'newSponsorEvent' });
    S.add('chat thường', { at: t, author: 'Bin' });
    R.r.start();
    assert.ok(await until(() => R.events.some((e) => e.kind === 'chat')));
    await new Promise((r) => setTimeout(r, 50));
    await R.r.stop(); srv.close();
    const d = R.events.filter((e) => e.kind === 'donate');
    if (!enabled) { assert.equal(d.length, 0); assert.equal(R.r.dropped, 3); assert.ok(R.logs.some((l) => /superChatEvent from Tom not passed on/.test(l))); continue; }
    assert.equal(d.length, 3);
    assert.deepEqual([d[0].from, d[0].amount, d[0].currency, d[0].text, d[0].src], ['Tom', 5, 'USD', 'love you Nana', 'youtube']);
    assert.deepEqual([d[1].amount, d[1].currency], [20000, 'VND']);
    assert.equal(d[2].from, 'Lan');
  }
});

test('the live ends (offlineAt): back to finding; found again through search when the uploads list lags', async () => {
  const { S, srv, base } = await fakeYouTube();
  const R = reader(base, { searchEveryMin: 0 });
  S.add('xin chào', { at: R.now() });
  R.r.start();
  assert.ok(await until(() => R.events.length === 1));
  S.offline = true; S.live = false;
  assert.ok(await until(() => R.r.state === 'searching' && !R.r.liveChatId));
  assert.ok(R.logs.some((l) => /the live ended/.test(l)));
  // a new live: not yet in the uploads list, the search finds it
  S.offline = false; S.live = true; S.video = 'vid2'; S.chat = 'chat2'; S.inUploads = false; S.msgs = [];
  S.add('live mới nè', { at: R.now() + 5000 });
  assert.ok(await until(() => R.r.liveChatId === 'chat2'));
  assert.ok(await until(() => R.events.some((e) => e.text === 'live mới nè')));
  await R.r.stop(); srv.close();
  assert.ok(S.reqs.some((x) => x.path === '/youtube/v3/search'));
  assert.equal(R.r.health().state, 'off'); // (stopped)
});

test('into the real brain: the YouTube line is a viewer chat, shown on the :7790 feed with the YT mark; /health has youtube', async () => {
  const { S, srv, base } = await fakeYouTube();
  const sim = makeSim({ layer: 'bt', seed: 5, start: Date.UTC(2027, 0, 6, 3, 0), cfgOverrides: { live: { enabled: true } } });
  await sim.start(); await sim.advance(30e3);
  const logs = [];
  const r = new YouTubeChat({ cfg: { youtube: { enabled: true, base, videoId: 'vid1', quotaPerDay: 1e9 }, donate: { enabled: false } }, brain: sim.brain, key: KEY, log: (s) => logs.push(s), now: () => sim.now(), sleep: (ms) => new Promise((res) => setTimeout(res, Math.min(ms, 5))) });
  sim.brain.youtube = r;
  S.add('Nana ơi hôm nay nấu gì vậy?', { at: sim.now(), author: 'Hoa' });
  r.start();
  assert.ok(await until(() => sim.brain.feed.items.some((x) => x.who === 'Hoa')));
  await r.stop(); srv.close();
  const item = sim.brain.feed.items.find((x) => x.who === 'Hoa');
  assert.equal(item.src, 'youtube');
  await sim.advance(20e3);
  assert.ok(sim.cmds(0).some((c) => c.op === 'say'), 'she answers');
  // the page: the feed carries src, the page draws the YT mark
  const h = testPageHandler({ brain: sim.brain });
  const get = (path) => new Promise((resolve) => { const res = { code: 0, body: '', writeHead(c) { this.code = c; }, end(b) { this.body = String(b || ''); resolve(this); } }; h({ method: 'GET', url: path, on() {} }, res); });
  const feed = JSON.parse((await get('/feed?after=0')).body);
  assert.ok(feed.items.some((x) => x.who === 'Hoa' && x.src === 'youtube'));
  assert.match((await get('/')).body, /'YT'/);
  assert.equal(r.health().msgsToday, 1);
  for (const l of logs) assert.ok(!l.includes(KEY));
});

test('the pace (owner 21/12: "Hi" took 34 s): at once after a message, 3 s between two calls in the evening, a short gap while somebody watches, else what the evening leaves; a spent budget is spread; the count outlives a restart', async () => {
  let t = Date.UTC(2027, 0, 6, 9, 0); let watching = 0; let counts = 0; // (16:00 in Vietnam, the quota began at 15:00)
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nana-yt-')), 'q.json');
  const make = () => new YouTubeChat({ cfg: { youtube: { enabled: true, videoId: 'v', chatShare: 0.92, fastHours: [18, 23] } }, key: KEY, quotaFile: file, now: () => t, sleep: async (ms) => { t += ms; }, fetchImpl: async () => { counts += 1; return new Response(JSON.stringify({ items: [{ liveStreamingDetails: watching ? { concurrentViewers: String(watching) } : {} }] })); } });
  let r = make(); r.running = true; r.videoId = 'v'; const gap = async () => { const a = t; await r.pace(10000); return (t - a) / 1000; };
  let q = await gap(); assert.ok(q > 60 && q <= 120, `${q}`); assert.equal(r.tier, 'quiet');
  t += 80e3; watching = 2; assert.equal(await gap(), 4); assert.equal(r.tier, 'watched');
  r.lastMsgAt = t; assert.equal(await gap(), 0); assert.equal(r.tier, 'hot');
  t = Date.UTC(2027, 0, 6, 13, 0); assert.equal(await gap(), 3); assert.equal(r.tier, 'evening');
  r.charge(8800, 'chat'); assert.ok(await gap() > 60); assert.equal(r.tier, 'spread');
  r = make(); assert.equal(r.q.chat, 8800); t += 20 * 36e5; r = make(); assert.equal(r.q.chat, 0);
  // a whole day of an empty room and a busy evening stays inside the budget
  t = Date.UTC(2027, 0, 8, 8, 1); r = make(); r.running = true; r.videoId = 'v'; watching = 0; const end = t + 23.9 * 36e5; let calls = 0;
  while (t < end) { r.charge(5, 'chat'); calls += 1; t += 10e3; await r.pace(10000); } assert.ok(r.q.chat <= r.chatBudget() && calls > 1600, `${calls} ${r.q.chat}`);
});

test('the chat window (youtube.page): a line goes to her at once, the same line from the API is not said twice; while the window works the API only looks now and then; a line the window missed makes it start again; it fails: the API reads alone', async () => {
  let t = Date.UTC(2027, 0, 6, 9, 0); const got = []; const W = { up: true, onSince: 0, starts: 1, state: 'on', bad: [], ok() { return this.up; }, open() {}, close() {}, distrust(w) { this.bad.push(w); this.up = false; } };
  const r = new YouTubeChat({ cfg: { youtube: { enabled: true, videoId: 'v', page: true } }, key: KEY, page: W, brain: { onEvent: (e) => got.push(e), now: () => t }, now: () => t, sleep: async (ms) => { t += ms; }, fetchImpl: async () => new Response('{"items":[{"id":"v","liveStreamingDetails":{"activeLiveChatId":"c"}}]}') });
  r.running = true; r.videoId = 'v'; r.startedAt = t - 1000; W.onSince = t - 5000;
  const at = t - 900; const api = (id, ms, text) => ({ id, snippet: { type: 'textMessageEvent', publishedAt: new Date(ms).toISOString(), displayMessage: text }, authorDetails: { displayName: '@bin', channelId: 'UCbin' } });
  r.onPage({ id: 'x1', name: '@bin', text: 'hi Nana', usec: at * 1000 + 312, channelId: 'UCbin', owner: false, mod: false }); t += 1100; r.flush(false);
  assert.equal(got.length, 1); assert.equal(got[0].text, 'hi Nana'); assert.equal(got[0].src, 'youtube'); assert.equal(r.health().from, 'page'); assert.ok(r.health().lagMs < 1000);
  r.onMessage(api('LCC.1', at, 'hi Nana')); r.flush(true); assert.equal(got.length, 1, 'not twice');
  const a = t; await r.pace(10000); assert.ok((t - a) / 1000 >= 240); assert.equal(r.tier, 'page');
  W.up = true; r.onMessage(api('LCC.2', t - 60e3, 'did you see me?')); r.flush(true); assert.equal(got.length, 2, 'the API brings what the window missed'); assert.equal(W.bad.length, 1);
  const b = t; await r.pace(10000); assert.ok((t - b) / 1000 < 60, 'the API alone again'); assert.notEqual(r.tier, 'page');
});

// ---------- (owner 21/12) YouTube is the main live: a cut, a new session, the API away: never deaf ----------
const A = 'aaaaaaaaaaA'; const B = 'bbbbbbbbbbB';
/** a reader with a scripted world: V[id] = { chat, start, end } (none: private / deleted), up = the uploads list, net = false: the network is away */
function world({ file = null, cfg = {} } = {}) {
  const w = { t: Date.UTC(2027, 0, 6, 9, 0), V: { [A]: { chat: 'cA', start: '2027-01-06T01:00:00Z' } }, up: [], net: true, quota: false, got: [], logs: [], calls: 0 };
  w.win = { up: true, opened: [], bad: [], starts: 0, state: 'on', id: null, ok() { return this.up && !!this.id; }, open(id) { this.id = id; this.opened.push(id); }, close() { this.id = null; }, distrust(x) { this.bad.push(x); } };
  const fetchImpl = async (u) => {
    w.calls += 1; if (!w.net) throw new TypeError('fetch failed'); u = new URL(u);
    if (w.quota) return new Response(JSON.stringify({ error: { code: 403, message: 'quota', errors: [{ reason: 'quotaExceeded' }] } }), { status: 403 });
    if (u.pathname.endsWith('/videos')) return Response.json({ items: u.searchParams.get('id').split(',').filter((id) => w.V[id]).map((id) => ({ id, liveStreamingDetails: { actualStartTime: w.V[id].start, ...(w.V[id].end ? { actualEndTime: w.V[id].end } : { activeLiveChatId: w.V[id].chat }) } })) });
    if (u.pathname.endsWith('/playlistItems')) return Response.json({ items: w.up.map((id) => ({ contentDetails: { videoId: id } })) });
    if (u.pathname.endsWith('/search')) return Response.json({ items: [] });
    return new Response('[{"items":[]}]');
  };
  w.make = () => new YouTubeChat({ cfg: { youtube: { enabled: true, videoId: A, channelId: CHANNEL, page: true, ...cfg } }, key: KEY, page: w.win, liveFile: file, brain: { onEvent: (e) => w.got.push(e), now: () => w.t }, now: () => w.t, sleep: async (ms) => { w.t += ms; await new Promise((r) => { setImmediate(r); }); }, fetchImpl, log: (x) => w.logs.push(x) });
  /** run until cond or `sec` of the clock */
  w.until = async (cond, sec) => { const end = w.t + sec * 1000; while (!cond() && w.t < end) await new Promise((r) => { setImmediate(r); }); return cond(); };
  return w;
}

test('a new session: the live ends while its window is still open; the next one (public) is read within a minute and a half, and after a restart too', async () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'yl-')), 'live.json'); const w = world({ file }); const r = w.make(); r.start();
  assert.ok(await w.until(() => r.videoId === A, 60)); const t0 = w.t;
  w.V[A].end = '2027-01-06T09:01:00Z'; w.V[B] = { chat: 'cB', start: '2027-01-06T09:02:00Z' }; w.up = [B, A];
  assert.ok(await w.until(() => r.videoId === B, 300), w.logs.join('|')); assert.ok((w.t - t0) / 1000 <= 90, `${(w.t - t0) / 1000} s`);
  assert.equal(r.liveChatId, 'cB'); assert.equal(w.win.id, B); await r.stop();
  const again = w.make(); w.win.opened = []; again.start(); assert.equal(w.win.opened[0], B, 'the config still says A: the last one read wins'); await again.stop();
  const other = new YouTubeChat({ cfg: { youtube: { enabled: true, videoId: 'cccccccccc1' } }, key: KEY, liveFile: file }); assert.equal(other.pinned, 'cccccccccc1', 'a new id in the config wins');
});

test('the old session hangs on YouTube without an end, the channel starts another: the newer one is read', async () => {
  const w = world(); const r = w.make(); r.start(); await w.until(() => r.videoId === A, 60); await w.until(() => r.liveStart, 60);
  w.V[B] = { chat: 'cB', start: '2027-01-06T09:02:00Z' }; w.up = [B, A];
  assert.ok(await w.until(() => r.videoId === B, 400), w.logs.join('|')); await w.until(() => false, 600); assert.equal(r.videoId, B, 'and stays there'); await r.stop();
});

test('a planned live is not taken over the one on the air', async () => {
  const w = world(); w.V[B] = { chat: 'cB' }; w.up = [B, A]; const r = w.make(); r.start(); await w.until(() => r.videoId, 60); await w.until(() => false, 900); assert.equal(r.videoId, A); await r.stop();
});

test('an unlisted new session: the owner gives the link (!!live), at once', async () => {
  const w = world(); const r = w.make(); r.start(); await w.until(() => r.videoId === A, 60); w.V[A].end = 'x'; w.V[B] = { chat: 'cB', start: '2027-01-06T09:02:00Z' };
  await w.until(() => !r.videoId, 120); await w.until(() => false, 120); assert.equal(r.videoId, null, 'on no list');
  assert.equal(r.setLive('nonsense'), 'no video id in it'); assert.equal(r.setLive(`https://www.youtube.com/live/${B}?feature=share`), null); assert.equal(w.win.id, B);
  assert.ok(await w.until(() => r.videoId === B, 30)); await r.stop();
  for (const s of [`https://youtu.be/${B}`, `https://www.youtube.com/watch?v=${B}&t=3`, `https://studio.youtube.com/video/${B}/livestreaming`, B]) assert.equal(videoIdOf(s), B, s);
});

test('the API away or its quota used up at the start: the window is open all the same and she hears', async () => {
  for (const bad of ['net', 'quota']) {
    const w = world(); if (bad === 'net') w.net = false; else w.quota = true; const r = w.make(); r.start(); await w.until(() => false, 30);
    assert.equal(w.win.id, A); assert.equal(r.health().connected, true);
    r.onPage({ id: 'x', name: '@bin', text: 'hi Nana', usec: w.t * 1000, channelId: 'UCbin' }); w.t += 1100; r.flush(false); assert.equal(w.got.length, 1, bad); await r.stop();
  }
});

test('the network was away: the window is opened afresh when it is back; one bad answer changes nothing', async () => {
  const w = world(); const r = w.make(); r.start(); await w.until(() => r.videoId === A, 60);
  w.net = false; await w.until(() => r.netFails >= 2, 400); assert.equal(r.videoId, A, 'still this live'); w.net = true; await w.until(() => w.win.bad.length, 200); assert.equal(w.win.bad.length, 1);
  const v = w.V[A]; delete w.V[A]; await w.until(() => r.gone === 1, 120); w.V[A] = v; await w.until(() => r.gone === 0, 120); assert.equal(r.videoId, A); await r.stop();
});

test('no live for a whole day: the looking goes on (the units do not run out), and a day of reading stays far under the quota', async () => {
  const w = world(); w.V[A].end = 'x'; const r = w.make(); r.start(); await w.until(() => false, 20 * 3600);
  w.V[B] = { chat: 'cB', start: '2027-01-07T04:00:00Z' }; w.up = [B]; assert.ok(await w.until(() => r.videoId === B, 200), JSON.stringify(r.health())); await r.stop();
  const w2 = world(); w2.t = Date.UTC(2027, 0, 6, 8, 1); const r2 = w2.make(); r2.start(); await w2.until(() => false, 23.8 * 3600); assert.ok(r2.q.used > 2000 && r2.q.used < 7000, `${r2.q.used} units`); await r2.stop();
});
