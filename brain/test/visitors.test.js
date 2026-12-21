// Viewers as visitors in Nana's home, the brain side (visitors wave 1, docs/VISITORS.md): the first chat brings them in
// with a fixed look, they leave after their last line + stayMin, at most max at once (the gate queue), !leave, roles from
// what they type, free spots (no sharing), her answers carry `to`, the touch commands (emotes, duo holding hands queued),
// spam never comes in, a rude name is "Guest", the diary names them, the night cat, story time at the campfire, and a
// 2-hour sim of 15 chatters. No network, no model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { parseSpots, lookOf, visitorIdOf } from '../src/bt/live/visitors.js';
import { turnMessage, directMessage } from '../src/mind/prompt.js';

const START = new Date(2026, 11, 19, 9, 0).getTime();
const mk = (vis = {}, over = {}) => {
  const sim = makeSim({ layer: 'bt', start: START, cfgOverrides: { live: { enabled: true }, visitors: { enabled: true, ...vis }, ...over } });
  const L = sim.brain.bt; const V = L.live.visitors;
  V.spots = function spots() { return this.spotCache || (this.spotCache = parseSpots(this.D.fallbackSpots), this.spotsFrom = 'fallback', this.spotCache); }; // (the fallback ids, whatever the page's file holds)
  const vis2 = (from = 0) => sim.cmds(from).filter((c) => c.op === 'visitor');
  const yt = (from, text, uid = `uid-${from}`) => sim.send({ t: 'event', kind: 'chat', from, text, src: 'youtube', uid });
  return { sim, L, V, vis: vis2, yt };
};
const enters = (cs) => cs.filter((c) => c.action === 'enter');
const leaves = (cs) => cs.filter((c) => c.action === 'leave');

test('the first chat brings a viewer in, with a fixed look and id from their uid; a returning viewer is the same visitor', async () => {
  const { sim, V, vis, yt } = mk();
  await sim.start(); await sim.advance(5000);
  yt('Bin', 'chào Nana');
  await sim.advance(1000);
  const e = enters(vis());
  assert.equal(e.length, 1);
  assert.equal(e[0].name, 'Bin'); assert.equal(e[0].platform, 'yt');
  assert.equal(e[0].vid, visitorIdOf('youtube:uid-Bin')); assert.equal(e[0].look, lookOf('youtube:uid-Bin', 24));
  assert.ok(Number.isInteger(e[0].look) && e[0].look >= 0 && e[0].look < 24);
  assert.ok(vis().some((c) => c.action === 'role' && c.vid === e[0].vid), 'role');
  assert.ok(vis().some((c) => c.action === 'goto' && c.vid === e[0].vid && c.spot), 'goto a spot');
  assert.ok(vis().some((c) => c.action === 'say' && c.vid === e[0].vid && c.text === 'chào Nana'), 'the line as a bubble');
  yt('Bin', 'Nana ơi hôm nay trời đẹp ghê');
  await sim.advance(1000);
  assert.equal(enters(vis()).length, 1, 'no second enter while in');
  // gone (stay ran out), back later: the same id and look
  await sim.advance(11 * 60e3);
  assert.equal(leaves(vis()).length, 1);
  const from = sim.now();
  yt('Bin (đổi tên)', 'tui quay lại nè', 'uid-Bin');
  await sim.advance(1000);
  const again = enters(vis(from));
  assert.equal(again.length, 1); assert.equal(again[0].vid, e[0].vid); assert.equal(again[0].look, e[0].look);
  // the channel's own account and the channel owner never come in
  const f2 = sim.now();
  sim.send({ t: 'event', kind: 'chat', from: 'nanalivefarm', text: 'test', src: 'twitch', uid: 'self1' });
  sim.send({ t: 'event', kind: 'chat', from: 'Owner', text: 'hello', src: 'youtube', uid: 'own1', isOwner: true });
  await sim.advance(1000);
  assert.equal(enters(vis(f2)).length, 0);
  assert.equal(V.count(), 1);
});

test('stay = the last line + stayMin: a new line keeps them, silence lets them leave', async () => {
  const { sim, V, vis } = mk({ stayMin: 10 });
  await sim.start();
  sim.chat('Mai', 'hello');
  await sim.advance(8 * 60e3);
  sim.chat('Mai', 'still here');
  await sim.advance(8 * 60e3);
  assert.equal(leaves(vis()).length, 0, 'the second line kept her (8 + 8 min)');
  await sim.advance(2.5 * 60e3);
  assert.equal(leaves(vis()).length, 1, 'gone 10 min after her last line');
  assert.equal(V.count(), 0);
});

test('at most max visitors: the rest wait at the gate (one "full house" line), come in when someone leaves; !leave', async () => {
  const { sim, V, vis, L } = mk({ max: 10 });
  await sim.start(); await sim.advance(3000);
  for (let i = 0; i < 13; i += 1) { sim.chat(`P${i}`, `xin chào lần ${i}`); await sim.advance(300); }
  await sim.advance(20e3);
  assert.equal(enters(vis()).length, 10);
  assert.equal(V.gate.length, 3);
  const says = sim.cmds().filter((c) => c.op === 'say');
  const full = says.filter((c) => /chật kín|hết chỗ|full rồi/i.test(c.text));
  assert.equal(full.length, 1, `one full-house line: ${says.map((c) => c.text).join(' | ')}`);
  // !leave: out at once, the first at the gate comes in
  const from = sim.now();
  sim.chat('P3', '!leave');
  await sim.advance(1500);
  const l = leaves(vis(from));
  assert.equal(l.length, 1); assert.equal(l[0].vid, visitorIdOf('dev:p3'));
  const e = enters(vis(from));
  assert.equal(e.length, 1); assert.equal(e[0].name, 'P10');
  assert.equal(V.count(), 10); assert.equal(V.gate.length, 2);
  // !leave of one at the gate: out of the queue
  sim.chat('P12', '!leave');
  await sim.advance(500);
  assert.deepEqual(V.gate.map((g) => g.name), ['P11']);
  void L;
});

test('roles from what they type: help -> helper, a question or a story -> chat, little -> wander, a newcomer while she works -> helper', () => {
  const { V } = mk();
  V.working = () => false;
  assert.equal(V.roleFrom('help', null, true), 'helper');
  assert.equal(V.roleFrom('!help', null, true, V.command('!help')), 'helper');
  assert.equal(V.roleFrom('để mình giúp Nana nha', null, true), 'helper');
  assert.equal(V.roleFrom('Nana đang nấu gì vậy?', null, true), 'chat');
  assert.equal(V.roleFrom('hôm qua mình đi biển với cả nhà, nước lạnh mà vui lắm luôn đó Nana ơi', null, true), 'chat');
  assert.equal(V.roleFrom('hi', null, true), 'wander');
  assert.equal(V.roleFrom('what is that?', 'wander'), 'chat', 'a wanderer who asks becomes a chatter');
  assert.equal(V.roleFrom('lol', 'chat'), 'chat');
  assert.equal(V.roleFrom('why?', 'helper'), 'helper', 'a helper keeps helping');
  V.working = () => true;
  assert.equal(V.roleFrom('hi', null, true), 'helper', 'came while she works');
  assert.equal(V.roleFrom('hi', 'wander', false), 'wander', 'not on a later line');
});

test('spots: each visitor a free spot of its own (no sharing), helpers near her job, the file is read when present', async () => {
  const { sim, V, vis } = mk();
  await sim.start(); await sim.advance(3000);
  for (let i = 0; i < 10; i += 1) { sim.chat(`S${i}`, i % 3 === 0 ? 'help' : i % 3 === 1 ? 'Nana làm gì đó?' : 'hi'); await sim.advance(400); }
  await sim.advance(2000);
  const spots = [...V.present.values()].map((v) => v.spot);
  assert.equal(spots.length, 10); assert.ok(spots.every(Boolean));
  assert.equal(new Set(spots).size, 10, `no shared spot: ${spots}`);
  const ids = new Set(V.D.fallbackSpots);
  assert.ok(spots.every((s) => ids.has(s)));
  assert.ok(vis().filter((c) => c.action === 'goto').every((c) => ids.has(c.spot)));
  // the page's file shapes
  assert.deepEqual(parseSpots({ spots: [{ id: 'porch_steps_1', x: 1, z: 2 }, { id: 'garden_row_1', place: 'garden' }] }).map((s) => [s.id, s.group, s.x ?? null]), [['porch_steps_1', 'porch', 1], ['garden_row_1', 'garden', null]]);
  assert.deepEqual(parseSpots({ jetty_1: [3, 0, 4], campfire_2: { x: 1, z: 1 } }).map((s) => [s.id, s.group, s.z]), [['jetty_1', 'jetty', 4], ['campfire_2', 'campfire', 1]]);
  assert.deepEqual(parseSpots({ places: { table: ['table_chair_1', { id: 'table_chair_2', x: 0, z: 0 }] } }).map((s) => s.group), ['table', 'table']);
  // nearest free spot to her (coordinates known): a helper takes the closest of her group
  V.present.clear();
  V.spotCache = parseSpots([{ id: 'garden_row_1', x: 10, z: 0 }, { id: 'garden_row_2', x: 1, z: 0 }, { id: 'porch_steps_1', x: 0, z: 0 }]);
  sim.brain.state.x = 0; sim.brain.state.z = 0;
  V.jobGroup = () => 'garden';
  assert.equal(V.pickSpot({ role: 'helper' }), 'garden_row_2');
});

test('her answer to a visitor carries `to` = their id (a greeting, a compliment, a touch line)', async () => {
  const { sim, vis } = mk();
  await sim.start(); await sim.advance(3000);
  sim.chat('Tom', 'Nana dễ thương quá');
  await sim.advance(20e3);
  const id = enters(vis())[0].vid;
  const says = sim.cmds().filter((c) => c.op === 'say' && c.to);
  assert.ok(says.length >= 1 && says.every((c) => c.to === id), JSON.stringify(sim.cmds().filter((c) => c.op === 'say')));
  const from = sim.now();
  sim.chat('Tom', '!hug');
  await sim.advance(15e3);
  const hug = sim.cmds(from).filter((c) => c.op === 'say');
  assert.ok(hug.some((c) => c.to === id && /Tom/.test(c.text)), JSON.stringify(hug));
});

test('commands: hug / highfive / wave are emotes, holding hands is a duo of 20 s one at a time (the next waits), piggyback 10 s, dance', async () => {
  const { sim, V, vis, L } = mk();
  await sim.start(); await sim.advance(3000);
  for (const n of ['A', 'B', 'C']) { sim.chat(n, 'hi'); await sim.advance(300); }
  await sim.advance(2000);
  const id = (n) => [...V.present.values()].find((v) => v.name === n).id;
  sim.chat('A', '!hug'); sim.chat('B', 'high five!'); sim.chat('C', 'vẫy tay đi');
  await sim.advance(1000);
  const em = vis().filter((c) => c.action === 'emote');
  assert.deepEqual(em.map((c) => [c.vid, c.emote]).sort(), [[id('A'), 'hug'], [id('B'), 'highfive'], [id('C'), 'wave']].sort());
  // holding hands: A now, B waits (a line), B after A's duo ends
  await sim.advance(10e3);
  const f1 = sim.now();
  sim.chat('A', 'Nana nắm tay mình đi');
  await sim.advance(500);
  sim.chat('B', '!holdhands');
  await sim.advance(500);
  assert.equal(V.duo?.id, id('A')); assert.deepEqual(V.duoQueue.map((d) => d.id), [id('B')]);
  await sim.advance(60e3, () => sim.cmds(f1).some((c) => c.op === 'duo'));
  await sim.advance(15e3);
  assert.ok(sim.cmds(f1).some((c) => c.op === 'say' && /hai tay|two hands|tới bạn|you're next/i.test(c.text)), `the wait line: ${sim.cmds(f1).filter((c) => c.op === 'say').map((c) => c.text)}`);
  const d1 = sim.cmds(f1).filter((c) => c.op === 'duo');
  assert.deepEqual(d1.map((c) => [c.kind, c.vid, c.sec]), [['holdhands', id('A'), 20]]);
  await sim.advance(90e3, () => sim.cmds(f1).filter((c) => c.op === 'duo').length >= 2);
  const d2 = sim.cmds(f1).filter((c) => c.op === 'duo');
  assert.deepEqual(d2.map((c) => c.vid), [id('A'), id('B')], 'B after A');
  assert.ok(d2[1].at - d2[0].at >= 20e3, 'never two at once');
  // piggyback: 10 s
  await sim.advance(60e3);
  const f2 = sim.now();
  sim.chat('C', 'cõng mình đi');
  await sim.advance(60e3, () => sim.cmds(f2).some((c) => c.op === 'duo'));
  assert.deepEqual(sim.cmds(f2).filter((c) => c.op === 'duo').map((c) => [c.kind, c.sec]), [['piggyback', 10]]);
  // dance: she joins (the dance op) and the whole yard dances
  await sim.advance(30e3);
  L.lastDanceAt = -Infinity;
  const f3 = sim.now();
  sim.chat('A', '!dance');
  await sim.advance(60e3, () => sim.cmds(f3).some((c) => c.op === 'dance'));
  await sim.advance(1000);
  const dances = sim.cmds(f3).filter((c) => c.op === 'visitor' && c.action === 'emote' && c.emote === 'dance');
  assert.ok(sim.cmds(f3).some((c) => c.op === 'dance'), 'she dances');
  assert.equal(new Set(dances.map((c) => c.vid)).size, 3, 'everyone dances');
});

test('spam bots never come in; a rude name is "Guest"; rude words never show as a bubble', async () => {
  const { sim, vis } = mk();
  await sim.start(); await sim.advance(3000);
  sim.chat('Bob', 'Cheap viewers on streamviewers dot com');
  sim.chat('xk2p9qrtzw8vb', 'Best viewers with streamboo .com');
  await sim.advance(1000);
  assert.equal(enters(vis()).length, 0);
  sim.chat('fuck you', 'chào Nana');
  sim.chat('Lan', 'đồ shit');
  await sim.advance(1000);
  const e = enters(vis());
  assert.deepEqual(e.map((c) => c.name).sort(), ['Guest', 'Lan']);
  assert.ok(!vis().some((c) => c.action === 'say' && /shit/.test(c.text)), 'no rude bubble');
  assert.ok(!sim.cmds().some((c) => /fuck/.test(JSON.stringify(c))), 'the rude name never sent');
});

test('a YouTube handle loses its @ over the head; a link or an address is still "Guest"', async () => {
  const { sim, vis } = mk();
  await sim.start(); await sim.advance(3000);
  sim.chat('@namilina6888', 'chào Nana');
  sim.chat('me@mail.com', 'hello Nana');
  await sim.advance(1000);
  assert.deepEqual(enters(vis()).map((c) => c.name).sort(), ['Guest', 'namilina6888']);
});

test('the diary names today\'s visitors (capped), the record of the most at once, the prompt and the plan know them', async () => {
  const { sim, L, V } = mk();
  await sim.start(); await sim.advance(3000);
  for (const n of ['Bin', 'Mai', 'Tom', 'Kha']) { sim.chat(n, 'hi Nana'); await sim.advance(300); }
  await sim.advance(1000);
  const lines = L.live.diary.build(sim.now());
  const all = lines.map((l) => `${l.vi} ${l.en}`).join(' ');
  assert.ok(lines.some((l) => /sân|yard/i.test(l.vi + l.en) && /Bin/.test(l.vi)), all);
  const names = ['Bin', 'Mai', 'Tom', 'Kha'].filter((n) => all.includes(n));
  assert.ok(names.length >= 3 && names.length <= 5, names);
  assert.equal(L.live.records.value('visitorsAtOnce'), 4);
  // the reply model's block (≤ 300 chars) and the director's scene
  const block = V.promptBlock();
  assert.ok(block.length <= 300 && /Bin/.test(block) && /visitors at home now/.test(block), block);
  assert.match(turnMessage({ reasons: ['chat'], state: {}, chat: [], visitors: block }), /<visitors note=.*Bin/);
  const scene = L.director.scene('next', { eligible: [] });
  assert.deepEqual(scene.visitors.map((v) => v.name).sort(), ['Bin', 'Kha', 'Mai', 'Tom']);
  assert.ok(scene.visitors.every((v) => v.role && v.spot && v.platform === 'dev'));
  assert.match(directMessage({ ...scene, skills: {} }), /<visitors note=.*"Mai"/);
  // the answer model gets the block too
  sim.chat('Mai', 'Nana có nhớ mình không ta?');
  await sim.advance(10e3);
  assert.ok(/Mai/.test(L.lastAnswerInput?.visitors || ''), JSON.stringify(L.lastAnswerInput?.visitors));
  // no model call came from the visitors: the mock mind only (cost 0)
  assert.equal(sim.brain.cost.today?.().usd ?? 0, 0);
});

test('night: the cat greets a visitor while Nana sleeps, their bubble is soft; story time with 3+ visitors gathers them at the campfire', async () => {
  const { sim, L, V, vis } = mk();
  await sim.start(); await sim.advance(3000);
  const realAsleep = L.asleep;
  L.asleep = () => true;
  sim.chat('Su', 'hello?');
  await sim.advance(1000);
  const cat = sim.cmds().filter((c) => c.op === 'pet_say');
  assert.ok(cat.some((c) => /Su/.test(c.text)), JSON.stringify(cat));
  assert.ok(enters(vis()).length === 1 && enters(vis())[0].soft === true);
  assert.ok(vis().some((c) => c.action === 'say' && c.soft === true));
  L.asleep = realAsleep;
  // story time
  for (const n of ['Bo', 'Ki']) { sim.chat(n, 'hi'); await sim.advance(300); }
  const from = sim.now();
  L.job = { id: 'story', tree: 'story', title: 'Kể chuyện' };
  V.stepStory(sim.now());
  await sim.advance(300);
  const g = sim.cmds(from).filter((c) => c.op === 'visitor' && c.action === 'goto');
  assert.equal(g.length, 3); assert.ok(g.every((c) => /^campfire_/.test(c.spot))); assert.equal(new Set(g.map((c) => c.spot)).size, 3);
  assert.equal(V.storySpot(), 'rocker', 'no campfire spot of hers on this map: her rocker');
  L.job = null;
  V.stepStory(sim.now());
  assert.ok([...V.present.values()].every((v) => !/^campfire_/.test(v.spot)), 'back to the yard after');
});

test('a 2-hour sim: 15 chatters come and go over time (enters, leaves, the gate queue)', async (t) => {
  const { sim, V, vis } = mk({ max: 10, stayMin: 10 }, {});
  await sim.start();
  // chatter i comes at minute 3*i (P0..P14) and writes every 4 min for 20-40 min; a rush at minute 40-46 brings everyone back
  const plan = Array.from({ length: 15 }, (_, i) => ({ name: `Viewer${i}`, from: 3 * i, until: 3 * i + 20 + (i % 3) * 10 }));
  const log = []; let maxGate = 0; let maxIn = 0;
  for (let m = 0; m < 120; m += 1) {
    for (const p of plan) {
      const rush = m >= 40 && m <= 46;
      if ((m >= p.from && m <= p.until && (m - p.from) % 4 === 0) || (rush && m % 3 === 0 && p.from <= 40)) sim.chat(p.name, m === p.from ? 'chào Nana' : `câu ${m}`);
    }
    await sim.advance(60e3);
    maxGate = Math.max(maxGate, V.gate.length); maxIn = Math.max(maxIn, V.count());
    if (m % 10 === 9) log.push(`min ${m + 1}: in ${V.count()} gate ${V.gate.length} (entered ${V.stats.entered}, left ${V.stats.left})`);
  }
  const e = enters(vis()); const l = leaves(vis());
  const summary = [`enters ${e.length} (distinct ${new Set(e.map((c) => c.vid)).size}), leaves ${l.length}, most in at once ${maxIn}, most at the gate ${maxGate}, queued in all ${V.stats.queued}`, ...log];
  t.diagnostic(summary.join('\n'));
  console.log(`[visitors sim 2h]\n${summary.join('\n')}`);
  assert.ok(maxIn <= 10);
  assert.ok(maxGate >= 1, 'the rush filled the yard: some waited at the gate');
  assert.equal(new Set(e.map((c) => c.vid)).size, 15, 'all 15 came in at some time');
  assert.equal(V.count(), 0, 'everyone gone at the end'); assert.equal(V.gate.length, 0);
  assert.equal(e.length, l.length);
});

test('the page\'s visitor events (arrived / near / left) and a page reload; visitor events never call the model', async () => {
  const calls = [];
  const sim = makeSim({ layer: 'bt', start: START, cfgOverrides: { live: { enabled: true }, visitors: { enabled: true } }, mind: (cfg) => {
    const m = new CostedMind(cfg);
    for (const k of ['think', 'decide', 'direct', 'plan', 'diary', 'research']) { const f = m[k].bind(m); m[k] = (x) => { calls.push(k === 'direct' ? `direct:${x?.trigger}` : k); return f(x); }; }
    return m;
  } });
  const L = sim.brain.bt; const V = L.live.visitors;
  await sim.start(); await sim.advance(30e3);
  sim.chat('Bin', '!wave'); sim.chat('Mai', '!hug');
  await sim.advance(20e3);
  const [b, m] = ['Bin', 'Mai'].map((n) => [...V.present.values()].find((v) => v.name === n));
  const before = calls.length;
  for (let i = 0; i < 20; i += 1) {
    sim.send({ t: 'event', kind: 'visitor', action: 'arrived', id: b.id });
    sim.send({ t: 'event', kind: 'visitor', action: 'near', id: m.id });
    await sim.advance(500);
  }
  assert.ok(b.arrived && m.nearAt, 'noted');
  // the page reloads: both walk in again where they were
  const from = sim.now();
  sim.send({ t: 'hello', who: 'nana' });
  await sim.advance(1000);
  assert.deepEqual(enters(sim.cmds(from).filter((c) => c.op === 'visitor')).map((c) => c.vid).sort(), [b.id, m.id].sort());
  assert.ok(sim.cmds(from).some((c) => c.op === 'visitor' && c.action === 'goto' && c.vid === b.id && c.spot === b.spot));
  // the page lost one (walked out): gone here too, no leave sent back
  const f2 = sim.now();
  sim.send({ t: 'event', kind: 'visitor', action: 'left', id: m.id });
  await sim.advance(1000);
  assert.equal(V.get(m.id), null);
  assert.equal(leaves(sim.cmds(f2).filter((c) => c.op === 'visitor')).length, 0);
  // (her own next-job decisions go on as always: direct:next / decide; nothing else, nothing for a visitor)
  assert.deepEqual(calls.slice(before).filter((k) => k !== 'decide' && k !== 'direct:next'), [], `no model call from visitor events: ${calls.slice(before)}`);
  assert.ok(!calls.some((k) => /visitor/.test(k)), 'never a visitor plan');
  assert.ok(!sim.brain.inbox.recover(sim.now()).some((r) => r.ev.kind === 'visitor'), 'never in the inbox');
});

test('her job moves: helpers and chatters follow to the spots of her new place, wanderers stay', async () => {
  const { sim, L, V } = mk();
  await sim.start(); await sim.advance(3000);
  V.working = () => false; // (W arrives while she rests: a wanderer)
  for (const [n, t] of [['H', 'help'], ['C', 'Nana ơi cái gì kia?'], ['W', 'hi']]) { sim.chat(n, t); await sim.advance(300); }
  await sim.advance(1000);
  const by = (n) => [...V.present.values()].find((v) => v.name === n);
  const w0 = by('W').spot;
  L.job = { id: 'fish', tree: 'fish', title: 'Câu cá' };
  V.followJob(sim.now());
  assert.match(by('H').spot, /^jetty_/); assert.match(by('C').spot, /^jetty_/);
  assert.equal(by('W').spot, w0);
  L.job = { id: 'cook-lunch', tree: 'cook', title: 'Nấu trưa' };
  V.followJob(sim.now());
  assert.match(by('H').spot, /^table_/); assert.match(by('C').spot, /^table_/);
});

test('the master flag: on in the live config (owner 21/12) and the dev profile; off = nothing changes', async () => {
  const { loadConfig } = await import('../src/config.js');
  const live = loadConfig(undefined, {}, { profile: '' }); assert.equal(live.visitors.enabled, true); assert.equal(live.visitors.max, 100); assert.equal(live.intent.mode, 'on');
  const dev = loadConfig(undefined, {}, { profile: 'dev' }).visitors;
  assert.equal(dev.enabled, true); assert.equal(dev.max, 100); assert.equal(dev.stayMin, 10);
  const sim = makeSim({ layer: 'bt', start: START, cfgOverrides: { live: { enabled: true } } });
  await sim.start(); await sim.advance(3000);
  sim.chat('Bin', 'hello Nana'); sim.chat('Bin', '!hug');
  await sim.advance(20e3);
  assert.equal(sim.cmds().filter((c) => c.op === 'visitor' || c.op === 'duo' || c.to).length, 0);
});
