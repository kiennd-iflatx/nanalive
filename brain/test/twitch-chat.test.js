// (twitch-chat, docs/TWITCH-CHAT-NOP.md) The Twitch chat reader against a FAKE Twitch IRC server (ws, no network): the
// anonymous login and JOIN, the tags (escapes, display names, badges), emotes and unicode, PING/PONG, a flood (the rate cap,
// the overflow on the feed), a cut connection and the reconnect, RECONNECT, a deleted line, a raid (the welcome line), bits
// and subs with donate off and on; into the real brain (the TW mark on the :7790 feed, /health).
import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocketServer } from 'ws';
import { TwitchChat, parseIrc, unescapeTag, stripEmotes } from '../src/twitch-chat.js';
import { platformUid } from '../src/platform-chat.js';
import { makeSim } from '../src/scene/sim.js';
import { testPageHandler } from '../src/server.js';

/** the fake Twitch IRC: keeps every line a client sends; send(line) to all, cut() to drop them */
function fakeTwitch() {
  return new Promise((resolve) => {
    const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' });
    const S = { got: [], clients: new Set(), joins: 0, conns: 0 };
    wss.on('connection', (ws) => {
      S.conns += 1; S.clients.add(ws);
      ws.on('message', (d) => {
        for (const line of String(d).split('\r\n').filter(Boolean)) {
          S.got.push(line);
          if (line.startsWith('NICK ')) { S.nick = line.slice(5); ws.send(`:tmi.twitch.tv 001 ${S.nick} :Welcome, GLHF!\r\n`); }
          if (line.startsWith('JOIN ')) { S.joins += 1; ws.send(`:${S.nick}!${S.nick}@${S.nick}.tmi.twitch.tv JOIN ${line.slice(5)}\r\n`); }
        }
      });
      ws.on('close', () => S.clients.delete(ws));
    });
    S.send = (line) => { for (const c of S.clients) c.send(`${line}\r\n`); };
    S.cut = () => { for (const c of S.clients) c.terminate(); };
    S.close = () => new Promise((r) => { for (const c of S.clients) c.terminate(); wss.close(r); });
    wss.on('listening', () => resolve({ S, url: `ws://127.0.0.1:${wss.address().port}` }));
  });
}
const msg = (user, text, { id = `id-${Math.random().toString(36).slice(2)}`, uid = `u_${user}`, tags = {} } = {}) => {
  const t = { 'badge-info': '', badges: '', color: '#FF0000', 'display-name': user, emotes: '', id, mod: '0', 'room-id': '42', 'tmi-sent-ts': '1', 'user-id': uid, ...tags };
  return `@${Object.entries(t).map(([k, v]) => `${k}=${v}`).join(';')} :${user.toLowerCase()}!${user.toLowerCase()}@x.tmi.twitch.tv PRIVMSG #nanachill :${text}`;
};
const until = async (cond, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end && !cond()) await new Promise((r) => setTimeout(r, 10)); return cond(); };
function reader(url, tw = {}, { donate = false, brain = null } = {}) {
  const logs = []; const events = [];
  const b = brain || { onEvent: (ev) => events.push(ev), now: () => Date.now(), feed: { items: [], push(kind, who, text, at, x) { this.items.push({ kind, who, text, ...x }); } } };
  const r = new TwitchChat({ cfg: { twitch: { enabled: true, channel: 'NanaChill', url, holdSec: 0.05, backoffSec: [0.05, 0.2], ...tw }, donate: { enabled: donate } }, brain: b, log: (s) => logs.push(s) });
  return { r, logs, events, b };
}

test('IRC parsing: tags and their escapes, prefix, command, text; emotes taken out by code points (unicode before them)', () => {
  const m = parseIrc('@badges=broadcaster/1,subscriber/0;display-name=Bơ\\sMập;msg-id=raid;system-msg=5\\sraiders\\:\\shi\\\\ :tmi.twitch.tv USERNOTICE #nanachill :hello world');
  assert.deepEqual([m.command, m.params[0], m.text, m.tags['display-name'], m.tags['system-msg']], ['USERNOTICE', '#nanachill', 'hello world', 'Bơ Mập', '5 raiders; hi\\']);
  assert.equal(parseIrc('PING :tmi.twitch.tv').text, 'tmi.twitch.tv');
  assert.equal(parseIrc(':bin!bin@bin.tmi.twitch.tv PRIVMSG #c :a :b').text, 'a :b');
  assert.equal(parseIrc(':bin!bin@bin.tmi.twitch.tv PRIVMSG #c :x').nick, 'bin');
  assert.equal(unescapeTag('a\\sb\\:c\\\\d'), 'a b;c\\d');
  assert.equal(unescapeTag('end\\'), 'end', 'a lone backslash at the end is dropped');
  // "🌸 chào Kappa Nana Kappa": 🌸 is one code point (two UTF-16 units), Kappa at 7-11 and 18-22
  assert.equal(stripEmotes('🌸 chào Kappa Nana Kappa', '25:7-11,18-22'), '🌸 chào Nana');
  assert.equal(stripEmotes('Kappa', '25:0-4'), '');
  assert.equal(stripEmotes('no emotes', ''), 'no emotes');
});

test('off by default, no channel: nothing connects', async () => {
  let made = 0; class W { constructor() { made += 1; } }
  assert.equal(new TwitchChat({ cfg: {}, WebSocketImpl: W }).start(), false);
  const r = new TwitchChat({ cfg: { twitch: { enabled: true } }, WebSocketImpl: W, log: () => {} });
  assert.equal(r.start(), false); assert.equal(r.health().lastError, 'no twitch.channel');
  assert.equal(made, 0);
});

test('join anonymously (justinfan, tags), PING -> PONG, lines reach the brain with the right shape; emote-only on the feed only; a deleted line never', async () => {
  const { S, url } = await fakeTwitch();
  const R = reader(url, { holdSec: 0.3 });
  R.r.start();
  assert.ok(await until(() => R.r.health().connected));
  assert.ok(S.got.includes('CAP REQ :twitch.tv/tags twitch.tv/commands'));
  assert.ok(S.got.some((l) => /^NICK justinfan\d+$/.test(l)));
  assert.ok(S.got.includes('JOIN #nanachill'), 'the channel in lower case');
  assert.ok(!S.got.some((l) => l.startsWith('PRIVMSG')), 'read only: she never posts');
  S.send('PING :tmi.twitch.tv');
  assert.ok(await until(() => S.got.includes('PONG :tmi.twitch.tv')));
  S.send(msg('Bin', 'Nana ơi chào nha 🌸'));
  S.send(msg('Kha', 'hello Nana Kappa', { tags: { emotes: '25:11-15', badges: 'broadcaster/1' } }));
  S.send(msg('Mai', 'Kappa', { tags: { emotes: '25:0-4' } }));
  S.send(msg('Tom', 'lời bị xoá', { id: 'gone-1' }));
  S.send('@login=tom;room-id=42;target-msg-id=gone-1;tmi-sent-ts=2 :tmi.twitch.tv CLEARMSG #nanachill :lời bị xoá');
  S.send(msg('ModLan', 'mình là mod nè', { tags: { mod: '1' } }));
  assert.ok(await until(() => R.events.length >= 3));
  await new Promise((r) => setTimeout(r, 400));
  await R.r.stop(); await S.close();
  assert.deepEqual(R.events.map((e) => e.text), ['Nana ơi chào nha 🌸', 'hello Nana', 'mình là mod nè']);
  const e = R.events[0];
  assert.deepEqual([e.t, e.kind, e.from, e.src, e.lang, e.uid], ['event', 'chat', 'Bin', 'twitch', 'vi', platformUid('tw', 'u_Bin')]);
  assert.equal(R.events[1].isOwner, true); assert.equal(R.events[1].lang, 'en');
  assert.equal(R.events[2].isModerator, true);
  assert.ok(R.b.feed.items.some((x) => x.who === 'Mai' && x.text === 'Kappa' && x.src === 'twitch'), 'the emote-only line on the feed');
  assert.ok(!R.events.some((x) => x.from === 'Tom'), 'the deleted line never reaches her');
});

test('a flood (a raid\'s chat): at most ratePerSec a second into the brain, a short queue, the overflow shown on the feed', async () => {
  const { S, url } = await fakeTwitch();
  const R = reader(url, { ratePerSec: 4, burst: 4, queueMax: 10, holdSec: 0 });
  R.r.start();
  assert.ok(await until(() => R.r.health().connected));
  const t0 = Date.now();
  for (let i = 0; i < 60; i += 1) S.send(msg(`V${i}`, `raid hype ${i} PogChamp`));
  assert.ok(await until(() => R.r.dropped + R.events.length + R.r.queue.length >= 60, 3000));
  await new Promise((r) => setTimeout(r, 1000));
  const secs = (Date.now() - t0) / 1000;
  await R.r.stop(); await S.close();
  assert.ok(R.events.length <= 4 + secs * 4 + 1, `${R.events.length} lines in ${secs.toFixed(1)} s`);
  assert.ok(R.r.dropped >= 40, `dropped ${R.r.dropped}`);
  assert.equal(R.b.feed.items.filter((x) => x.src === 'twitch').length, R.r.dropped, 'every dropped line is on the feed');
  assert.equal(R.events.at(-1).text.startsWith('raid hype'), true);
  assert.ok(R.events.map((x) => Number(x.text.split(' ')[2])).every((n, i, a) => i === 0 || n > a[i - 1]), 'in order');
});

test('a cut connection: reconnect with a growing wait and join again; RECONNECT: a new connection at once; lines after it arrive', async () => {
  const { S, url } = await fakeTwitch();
  const R = reader(url);
  R.r.start();
  assert.ok(await until(() => S.joins === 1 && R.r.health().connected));
  S.cut();
  assert.ok(await until(() => S.joins === 2 && R.r.health().connected), 'joined again after the cut');
  S.send(':tmi.twitch.tv RECONNECT');
  assert.ok(await until(() => S.joins === 3 && R.r.health().connected), 'joined again after RECONNECT');
  S.send(msg('Lan', 'vẫn ở đây nè'));
  assert.ok(await until(() => R.events.some((e) => e.text === 'vẫn ở đây nè')));
  await R.r.stop(); await S.close();
  assert.ok(R.r.reconnects >= 2);
  assert.ok(R.logs.some((l) => /RECONNECT from Twitch/.test(l)));
  assert.ok(R.logs.some((l) => /connection ended/.test(l)));
});

test('bits and subs -> donate only when donate.enabled (in USD); otherwise logged and dropped; the cheer words never read', async () => {
  for (const enabled of [false, true]) {
    const { S, url } = await fakeTwitch();
    const R = reader(url, {}, { donate: enabled });
    R.r.start();
    assert.ok(await until(() => R.r.health().connected));
    S.send(msg('Tom', 'Cheer500 love you Nana', { tags: { bits: '500' } }));
    S.send('@badges=;display-name=Mai;login=mai;msg-id=resub;msg-param-cumulative-months=3;msg-param-sub-plan=1000;user-id=u_Mai;id=s1 :tmi.twitch.tv USERNOTICE #nanachill :3 tháng rồi nè');
    S.send('@badges=;display-name=Kha;login=kha;msg-id=submysterygift;msg-param-mass-gift-count=5;msg-param-sub-plan=1000;user-id=u_Kha;id=s2 :tmi.twitch.tv USERNOTICE #nanachill');
    assert.ok(await until(() => R.events.some((e) => e.kind === 'chat')));
    await new Promise((r) => setTimeout(r, 100));
    await R.r.stop(); await S.close();
    const d = R.events.filter((e) => e.kind === 'donate');
    const chat = R.events.find((e) => e.kind === 'chat');
    assert.equal(chat.text, 'love you Nana', 'the cheer word taken out');
    if (!enabled) { assert.equal(d.length, 0); assert.equal(R.r.donateDropped, 3); assert.ok(R.logs.some((l) => /bits from Tom not passed on \(donate is off\)/.test(l))); continue; }
    assert.deepEqual(d.map((x) => [x.from, x.amount, x.currency, x.src]), [['Tom', 5, 'USD', 'twitch'], ['Mai', 4.99, 'USD', 'twitch'], ['Kha', 24.95, 'USD', 'twitch']]);
    assert.equal(d[1].text, '3 tháng rồi nè');
  }
});

test('into the real brain: a raid gets the welcome line (English big line); a Twitch line is a viewer chat with the TW mark on the :7790 feed; /health', async () => {
  const { S, url } = await fakeTwitch();
  const sim = makeSim({ layer: 'bt', seed: 5, start: Date.UTC(2027, 0, 6, 3, 0), cfgOverrides: { live: { enabled: true } } });
  await sim.start(); await sim.advance(30e3);
  const r = new TwitchChat({ cfg: { twitch: { enabled: true, channel: 'nanachill', url, holdSec: 0.05 }, donate: { enabled: false } }, brain: sim.brain, log: () => {} });
  sim.brain.twitch = r;
  r.start();
  assert.ok(await until(() => r.health().connected));
  const t0 = sim.now();
  S.send('@badges=;display-name=CozyStreamer;login=cozystreamer;msg-id=raid;msg-param-displayName=CozyStreamer;msg-param-login=cozystreamer;msg-param-viewerCount=42;system-msg=42\\sraiders\\sfrom\\sCozyStreamer;user-id=u_cozy :tmi.twitch.tv USERNOTICE #nanachill');
  S.send(msg('Hoa', 'Nana ơi nấu gì đó?'));
  assert.ok(await until(() => sim.brain.feed.items.some((x) => x.who === 'Hoa')));
  await sim.advance(5000);
  await r.stop(); await S.close();
  const says = sim.cmds(t0).filter((c) => c.op === 'say');
  assert.ok(says.some((c) => /raiders from CozyStreamer/i.test(c.en || '')), says.map((c) => c.en).join(' | '));
  assert.equal(sim.brain.feed.items.find((x) => x.who === 'Hoa').src, 'twitch');
  const h = testPageHandler({ brain: sim.brain });
  const get = (path) => new Promise((resolve) => { const res = { body: '', writeHead() {}, end(b) { this.body = String(b || ''); resolve(this); } }; h({ method: 'GET', url: path, on() {} }, res); });
  assert.ok(JSON.parse((await get('/feed?after=0')).body).items.some((x) => x.who === 'Hoa' && x.src === 'twitch'));
  assert.match((await get('/')).body, /'TW'/);
  const hh = r.health();
  assert.deepEqual([hh.on, hh.channel, hh.msgsToday, hh.raids], [true, 'nanachill', 1, 1]);
});
