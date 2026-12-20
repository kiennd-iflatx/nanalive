// interact §3-§4: the owner's page (:7790) shows Nana's lines in its chat box at once (GET /feed, polled every 800 ms),
// with her name, her own lines too; the player keeps close to live (catch-up), falls back on phones (hls.js ->
// the phone's own HLS -> MediaMTX's page in a frame), and does not reload again and again on a slow network.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import vm from 'node:vm';
import { Feed } from '../src/feed.js';
import { testPageHandler } from '../src/server.js';
import { makeSim } from '../src/scene/sim.js';

test('the feed: numbered, the newest kept, after a seq', () => {
  const f = new Feed(3);
  for (const x of ['a', 'b', 'c', 'd']) f.push('viewer', 'Bin', x, 1);
  assert.deepEqual(f.since(0).items.map((x) => x.text), ['b', 'c', 'd']);
  assert.deepEqual(f.since(3).items.map((x) => x.text), ['d']);
  assert.equal(f.since(4).items.length, 0);
  assert.equal(f.since(99).items.length, 3, 'an unknown seq (a restart): everything kept');
  assert.equal(f.push('nana', 'Nana', '   '), null);
});

test('the brain fills the feed: the viewer\'s line, then Nana\'s answer the moment it goes out (and her own lines)', async () => {
  const sim = makeSim({ layer: 'bt', start: new Date(2026, 11, 19, 14, 0, 0).getTime() });
  await sim.start();
  await sim.advance(90_000);
  const before = sim.brain.feed.seq;
  sim.chat('Bin', 'Nana ơi hôm nay trời đẹp ghê');
  await sim.advance(6000);
  const items = sim.brain.feed.since(before).items;
  const v = items.find((x) => x.kind === 'viewer');
  const n = items.find((x) => x.kind === 'nana');
  assert.ok(v && v.who === 'Bin' && /trời đẹp/.test(v.text));
  assert.ok(n && n.who === 'Nana' && n.seq > v.seq, `Nana's line in the feed (${JSON.stringify(items)})`);
  const said = sim.cmds(0).filter((c) => c.op === 'say').map((c) => c.text);
  assert.deepEqual(sim.brain.feed.items.filter((x) => x.kind === 'nana').map((x) => x.text), said, 'every line she said, her own too');
});

test('the page: GET /feed after a seq, POST /chat gives back its seq (the page does not show it twice), /player.js served', async () => {
  const sim = makeSim({ layer: 'bt', start: new Date(2026, 11, 19, 14, 0, 0).getTime() });
  await sim.start();
  const srv = http.createServer(testPageHandler({ brain: sim.brain }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const page = await (await fetch(`${base}/`)).text();
    assert.ok(/\/player\.js/.test(page) && /\/feed\?after=/.test(page) && /li\.nana/.test(page), 'the page polls the feed, Nana styled');
    assert.ok(!/innerHTML/.test(page.split('poll()')[0].split('function line')[1] || ''), 'lines as text');
    const r = await (await fetch(`${base}/chat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: 'Mây', text: 'chào Nana' }) })).json();
    assert.ok(r.ok && r.seq > 0);
    await sim.advance(8000);
    const f = await (await fetch(`${base}/feed?after=${r.seq - 1}`)).json();
    assert.equal(f.items[0].seq, r.seq);
    assert.ok(f.items.some((x) => x.kind === 'nana' && /Mây/.test(x.text)), `her answer in the feed: ${JSON.stringify(f.items)}`);
    const js = await fetch(`${base}/player.js`);
    assert.equal(js.status, 200);
  } finally { srv.close(); }
});

test('the player: catch-up (> 3 s faster, > 8 s a jump, back to 1x at 2.5 s), reload waits grow, the phone fallbacks', () => {
  const ctx = { NANA_PLAYER_AUTO: false };
  vm.runInNewContext(fs.readFileSync(new URL('../static/player.js', import.meta.url), 'utf8'), ctx);
  const P = ctx.NanaPlayer;
  assert.deepEqual({ ...P.decide(2, 1) }, { rate: 1 });
  assert.deepEqual({ ...P.decide(4, 1) }, { rate: 1.08 });
  assert.deepEqual({ ...P.decide(2.8, 1.08) }, { rate: 1.08 }, 'keeps hurrying down to the target');
  assert.deepEqual({ ...P.decide(2.4, 1.08) }, { rate: 1 });
  assert.deepEqual({ ...P.decide(48, 1) }, { seek: true, rate: 1 }, '48 s late: a jump to the live edge');
  assert.deepEqual([0, 1, 2, 3, 9].map((n) => P.reloadWait(n)), [10, 20, 40, 60, 60]);
  assert.equal(P.pickMode({ hlsjs: true, mse: true, native: false }), 'hls');
  assert.equal(P.pickMode({ hlsjs: false, mse: false, native: true }), 'native', 'an iPhone without MediaSource: its own HLS');
  assert.equal(P.pickMode({ hlsjs: true, mse: true, native: true }, { hls: true }), 'native');
  assert.equal(P.pickMode({ hlsjs: false, mse: false, native: false }), 'iframe', 'nothing works: MediaMTX\'s page');
  // a simulated slow network: a frozen picture every 12 s for 10 minutes -> reloads with the growing wait, not every 10 s
  let t = 0; let n = 0; let next = 0; const at = [];
  while (t < 600) { if (t >= next) { at.push(t); next = t + Math.max(10, P.reloadWait(n)); n += 1; } t += 1; }
  assert.ok(at.length <= 12, `${at.length} reloads in 10 min (every 10 s would be 60)`);
});

test('/hls/* relays MediaMTX HLS (only /nana/), with its content-type, no cache on playlists', async () => {
  const up = http.createServer((req, res) => {
    if (req.url === '/nana/index.m3u8') { res.writeHead(302, { location: '/nana/x.m3u8?cookieCheck=1' }); res.end(); return; }
    if (req.url === '/nana/x.m3u8?cookieCheck=1') { res.writeHead(200, { 'content-type': 'application/vnd.apple.mpegurl' }); res.end('#EXTM3U\n'); return; }
    if (req.url === '/other/index.m3u8') { res.writeHead(200); res.end('leak'); return; }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => up.listen(0, '127.0.0.1', r));
  process.env.NANA_HLS_PORT = String(up.address().port);
  const srv = http.createServer(testPageHandler({ brain: { feed: new Feed(3) } }));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const get = (p) => new Promise((ok) => http.get({ port: srv.address().port, path: p }, (r) => { let b = ''; r.on('data', (d) => (b += d)); r.on('end', () => ok({ r, b })); }));
  try {
    const a = await get('/hls/nana/index.m3u8');
    assert.equal(a.r.statusCode, 302);
    assert.equal(a.r.headers.location, '/hls/nana/x.m3u8?cookieCheck=1');
    const b = await get('/hls/nana/x.m3u8?cookieCheck=1');
    assert.equal(b.r.statusCode, 200);
    assert.equal(b.r.headers['content-type'], 'application/vnd.apple.mpegurl');
    assert.equal(b.r.headers['cache-control'], 'no-store');
    assert.equal(b.b, '#EXTM3U\n');
    assert.equal((await get('/hls/other/index.m3u8')).r.statusCode, 404);
    assert.equal((await get('/hls/nana/../other/index.m3u8')).r.statusCode, 404);
  } finally { srv.close(); up.close(); delete process.env.NANA_HLS_PORT; }
});
