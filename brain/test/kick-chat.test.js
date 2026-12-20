// (kick-chat, docs/KICK-CHAT-NOP.md) The Kick chat reader against a FAKE Pusher websocket server (ws, no network): the subscribe,
// ChatMessageEvent parsing (sender, badges), emote tags stripped, ping/pong, a flood (rate cap, overflow on the feed), a cut
// connection and the reconnect, a deleted line, spam dropped, gifts with donate off/on; the chatroom id and the Pusher key
// asked from (fake) Kick endpoints; into the real brain (the KICK mark on the :7790 feed, /health).
import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocketServer } from 'ws';
import { KickChat, stripKickEmotes } from '../src/kick-chat.js';
import { makeSim } from '../src/scene/sim.js';
import { testPageHandler } from '../src/server.js';

const CHAT = 'App\\Events\\ChatMessageEvent';
function fakePusher() {
  return new Promise((resolve) => {
    const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
    const S = { got: [], clients: new Set(), subs: 0, conns: 0 };
    wss.on('connection', (ws) => {
      S.conns += 1; S.clients.add(ws);
      ws.send(JSON.stringify({ event: 'pusher:connection_established', data: JSON.stringify({ socket_id: '1.2', activity_timeout: 120 }) }));
      ws.on('message', (d) => {
        const m = JSON.parse(String(d)); S.got.push(m);
        if (m.event === 'pusher:subscribe') { S.subs += 1; ws.send(JSON.stringify({ event: 'pusher_internal:subscription_succeeded', channel: m.data.channel, data: '{}' })); }
      });
      ws.on('close', () => S.clients.delete(ws));
    });
    S.send = (event, data) => { for (const c of S.clients) c.send(JSON.stringify({ event, channel: 'chatrooms.99.v2', data: typeof data === 'string' ? data : JSON.stringify(data) })); };
    S.cut = () => { for (const c of S.clients) c.terminate(); };
    S.close = () => new Promise((r) => { for (const c of S.clients) c.terminate(); wss.close(r); });
    wss.on('listening', () => resolve({ S, url: `ws://127.0.0.1:${wss.address().port}` }));
  });
}
let n = 0;
const chat = (user, content, { id = `m${(n += 1)}`, sid = 1000 + user.length, badges = [] } = {}) => ({ id, chatroom_id: 99, content, type: 'message', created_at: '2026-12-21T10:00:00Z', sender: { id: sid, username: user, slug: user.toLowerCase(), identity: { color: '#fff', badges } } });
const until = async (cond, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end && !cond()) await new Promise((r) => setTimeout(r, 10)); return cond(); };
function reader(url, kick = {}, { donate = false, brain = null, fetchImpl = async () => ({ ok: false, status: 500 }) } = {}) {
  const logs = []; const events = [];
  const b = brain || { onEvent: (ev) => events.push(ev), now: () => Date.now(), feed: { items: [], push(kind, who, text, at, x) { this.items.push({ kind, who, text, ...x }); } } };
  const r = new KickChat({ cfg: { kick: { enabled: true, channel: 'NanaLifeFarm', chatroomId: 99, url, holdSec: 0.05, backoffSec: [0.05, 0.2], ...kick }, donate: { enabled: donate } }, brain: b, log: (s) => logs.push(s), fetchImpl });
  return { r, logs, events, b };
}

test('emote tags are stripped', () => {
  assert.equal(stripKickEmotes('hi [emote:37226:KEKW] Nana [emote:1:a b]!'), 'hi Nana !');
  assert.equal(stripKickEmotes('[emote:37226:KEKW]'), '');
  assert.equal(stripKickEmotes('plain'), 'plain');
});

test('off by default / without a channel: nothing connects', () => {
  let made = 0; class W { constructor() { made += 1; } }
  assert.equal(new KickChat({ cfg: {}, WebSocketImpl: W }).start(), false);
  const r = new KickChat({ cfg: { kick: { enabled: true, channel: '' } }, WebSocketImpl: W, log: () => {} });
  assert.equal(r.start(), false); assert.equal(r.health().lastError, 'no kick.channel');
  assert.equal(made, 0);
});

test('subscribes chatrooms.<id>.v2 (never posts), ping -> pong, a line reaches the brain with the right shape; emote-only on the feed only; a deleted line never', async () => {
  const { S, url } = await fakePusher();
  const R = reader(url, { holdSec: 0.3 });
  R.r.start();
  assert.ok(await until(() => R.r.health().connected));
  assert.deepEqual(S.got.filter((m) => m.event === 'pusher:subscribe').map((m) => m.data.channel), ['chatrooms.99.v2']);
  assert.ok(S.got.every((m) => m.event.startsWith('pusher:')), 'read only: only pusher protocol frames');
  S.send('pusher:ping', {});
  assert.ok(await until(() => S.got.some((m) => m.event === 'pusher:pong')));
  S.send(CHAT, chat('Bin', 'Nana ơi chào nha [emote:123:KEKW] 🌸', { badges: [{ type: 'moderator', text: 'Moderator' }] }));
  S.send(CHAT, chat('Emo', '[emote:5:Pog]'));
  S.send(CHAT, chat('Oops', 'xoá đi', { id: 'del1' }));
  S.send('App\\Events\\MessageDeletedEvent', { id: 'x', message: { id: 'del1' } });
  S.send(CHAT, chat('Own', 'hello from the owner', { badges: [{ type: 'broadcaster', text: 'Broadcaster' }] }));
  assert.ok(await until(() => R.events.length >= 2));
  await new Promise((r) => setTimeout(r, 400));
  await R.r.stop(); await S.close();
  const e = R.events.find((x) => x.from === 'Bin');
  assert.equal(e.text, 'Nana ơi chào nha 🌸'); assert.equal(e.src, 'kick'); assert.match(e.uid, /^kk-[0-9a-f]{16}$/); assert.equal(e.isModerator, true);
  assert.equal(R.events.find((x) => x.from === 'Own').isOwner, true);
  assert.ok(!R.events.some((x) => x.from === 'Emo' || x.from === 'Oops'));
  assert.ok(R.b.feed.items.some((x) => x.who === 'Emo' && x.src === 'kick'), 'emote-only line on the feed');
  assert.equal(R.r.health().channel, 'nanalifefarm');
});

test('a flood: the rate cap holds, the overflow is on the feed, order kept', async () => {
  const { S, url } = await fakePusher();
  const R = reader(url, { ratePerSec: 4, burst: 4, queueMax: 10, holdSec: 0 });
  R.r.start();
  assert.ok(await until(() => R.r.health().connected));
  const t0 = Date.now();
  for (let i = 0; i < 60; i += 1) S.send(CHAT, chat(`V${i}`, `hype ${i} wow`));
  assert.ok(await until(() => R.r.dropped + R.events.length + R.r.queue.length >= 60, 3000));
  await new Promise((r) => setTimeout(r, 1000));
  const secs = (Date.now() - t0) / 1000;
  await R.r.stop(); await S.close();
  assert.ok(R.events.length <= 4 + secs * 4 + 1, `${R.events.length} in ${secs.toFixed(1)} s`);
  assert.ok(R.r.dropped >= 40, `dropped ${R.r.dropped}`);
  assert.equal(R.b.feed.items.filter((x) => x.src === 'kick').length, R.r.dropped);
  assert.ok(R.events.map((x) => Number(x.text.split(' ')[1])).every((v, i, a) => i === 0 || v > a[i - 1]), 'in order');
});

test('a cut connection: reconnect with backoff, subscribe again, lines arrive; a Pusher error also reconnects', async () => {
  const { S, url } = await fakePusher();
  const R = reader(url);
  R.r.start();
  assert.ok(await until(() => S.subs === 1 && R.r.health().connected));
  S.cut();
  assert.ok(await until(() => S.subs === 2 && R.r.health().connected), 'subscribed again after the cut');
  S.send('pusher:error', { code: 4201, message: 'Pong reply not received' });
  assert.ok(await until(() => S.subs === 3 && R.r.health().connected), 'again after a Pusher error');
  S.send(CHAT, chat('Lan', 'vẫn ở đây nè'));
  assert.ok(await until(() => R.events.some((e) => e.text === 'vẫn ở đây nè')));
  await R.r.stop(); await S.close();
  assert.ok(R.r.reconnects >= 2); assert.ok(R.logs.some((l) => /connection ended/.test(l)));
});

test('spam is dropped by the brain filter before it queues', async () => {
  const { S, url } = await fakePusher();
  const seen = [];
  const R = reader(url, {}, { brain: { onEvent: (ev) => R.events.push(ev), now: () => Date.now(), dropSpam: (from, text, src) => { seen.push(src); return /buy followers/.test(text); }, feed: { items: [], push() {} } } });
  R.r.start();
  assert.ok(await until(() => R.r.health().connected));
  S.send(CHAT, chat('Bot', 'buy followers at spam.example'));
  S.send(CHAT, chat('Ann', 'hello Nana'));
  assert.ok(await until(() => R.events.length >= 1));
  await new Promise((r) => setTimeout(r, 200));
  await R.r.stop(); await S.close();
  assert.deepEqual(R.events.map((e) => e.from), ['Ann']); assert.ok(seen.every((s) => s === 'kick'));
});

test('subscriptions and gifts: donate only when donate.enabled, else logged and dropped', async () => {
  for (const enabled of [false, true]) {
    const { S, url } = await fakePusher();
    const R = reader(url, {}, { donate: enabled });
    R.r.start();
    assert.ok(await until(() => R.r.health().connected));
    S.send('App\\Events\\SubscriptionEvent', { chatroom_id: 99, username: 'Sub1', months: 2 });
    S.send('App\\Events\\GiftedSubscriptionsEvent', { chatroom_id: 99, gifter_username: 'Gen', gifted_usernames: ['a', 'b'] });
    await new Promise((r) => setTimeout(r, 300));
    await R.r.stop(); await S.close();
    if (!enabled) { assert.equal(R.events.length, 0); assert.equal(R.r.donateDropped, 2); } else { assert.equal(R.events.length, 2); assert.equal(R.events[0].kind, 'donate'); assert.equal(R.events[0].src, 'kick'); }
  }
});

test('the chatroom id and the Pusher key are asked from Kick; a blocked lookup retries and reports; config id wins', async () => {
  const { S, url } = await fakePusher();
  const calls = [];
  const okFetch = async (u, o) => { calls.push([u, o?.method || 'GET', o?.body]); return { ok: true, json: async () => (u.includes('/realtime/') ? { data: { connections: [{ provider: 'pusher', credentials: { app_key: 'KEY2', cluster: 'eu' } }] } } : { id: 7, chatroom: { id: 99 } }) }; };
  const R = reader(url, { chatroomId: null }, { fetchImpl: okFetch });
  R.r.start();
  assert.ok(await until(() => R.r.health().connected));
  assert.equal(R.r.health().chatroomId, '99'); assert.equal(R.r.appKey, 'KEY2'); assert.equal(R.r.cluster, 'eu');
  assert.ok(calls[0][0].endsWith('/channels/nanalifefarm')); assert.ok(calls[1][0].endsWith('/7/chat/connection') && calls[1][1] === 'POST' && /"pusher"/.test(calls[1][2]) && !/centrifugo/.test(calls[1][2]));
  await R.r.stop();
  const blocked = reader(url, { chatroomId: null }, { fetchImpl: async () => ({ ok: false, status: 403 }) });
  blocked.r.start();
  assert.ok(await until(() => /fill kick\.chatroomId/.test(blocked.r.health().lastError || ''), 2000));
  assert.equal(blocked.r.health().connected, false);
  await blocked.r.stop(); await S.close();
});

test('into the real brain: a Kick line is a viewer chat with the KICK mark on the :7790 feed; /health', async () => {
  const { S, url } = await fakePusher();
  const sim = makeSim({ layer: 'bt', seed: 5, start: Date.UTC(2027, 0, 6, 3, 0), cfgOverrides: { live: { enabled: true } } });
  await sim.start(); await sim.advance(30e3);
  const r = new KickChat({ cfg: { kick: { enabled: true, channel: 'nanalifefarm', chatroomId: 99, url, holdSec: 0.05 }, donate: { enabled: false } }, brain: sim.brain, log: () => {} });
  sim.brain.kick = r;
  r.start();
  assert.ok(await until(() => r.health().connected));
  S.send(CHAT, chat('Hoa', 'Nana ơi nấu gì đó?'));
  assert.ok(await until(() => sim.brain.feed.items.some((x) => x.who === 'Hoa')));
  await sim.advance(3000);
  await r.stop(); await S.close();
  assert.equal(sim.brain.feed.items.find((x) => x.who === 'Hoa').src, 'kick');
  const h = testPageHandler({ brain: sim.brain });
  const get = (path) => new Promise((resolve) => { const res = { body: '', writeHead() {}, end(b) { this.body = String(b || ''); resolve(this); } }; h({ method: 'GET', url: path, on() {} }, res); });
  assert.ok(JSON.parse((await get('/feed?after=0')).body).items.some((x) => x.who === 'Hoa' && x.src === 'kick'));
  assert.match((await get('/')).body, /'KICK'/);
  const hh = r.health();
  assert.deepEqual([hh.on, hh.channel, hh.chatroomId, hh.msgsToday], [true, 'nanalifefarm', '99', 1]);
});
