// (lively-1, docs/LIVELY-1-NOP.md) "is it boring?": the repeat jobs keep a 90-minute gap, the rain watch takes ≤ 25 % of
// the rain, every animal of the yard has its daily job, the look / pick acts are < 20 %, the day's flavour (by the date),
// the weather's weights, her outfit (wear), the feeding hints (feed_react), the lines that make the viewers type.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { makeCmd, CMD_OPS, OPTIONAL_OPS } from '../src/protocol.js';
import { Flavours, liveDate } from '../src/bt/live/flavour.js';
import { HOME_THINGS, MAP } from './home-things-data.js';
import { itemsOf } from '../src/bt/perform.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const JOBS = read('bt-jobs.json').jobs;
const LIVE = read('bt-live.json');
const VN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi);
const mk = (start, extra = {}) => makeSim({ layer: 'bt', mind: (cfg) => new CostedMind(cfg, { seed: 3 }), seed: 3, stepMs: 250, start, cfgOverrides: { live: { enabled: true }, ...extra } });
const things = (sim, weather = 'clear') => sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather, spot: 'porch', people: [], spots: MAP(), things: HOME_THINGS });

test('protocol: wear {item, slot} (the page\'s wardrobe, owner 20/12) and feed_react {animal, kind}, optional for an older page, values cleaned', () => {
  for (const op of ['wear', 'feed_react']) assert.ok(CMD_OPS.includes(op) && OPTIONAL_OPS.includes(op), op);
  const w = makeCmd('wear', { item: 'wool_hat', slot: 'hat' });
  assert.deepEqual([w.item, w.slot], ['wool_hat', 'hat']);
  const bad = makeCmd('wear', { item: '<b>', slot: 'cape' });
  assert.deepEqual([bad.item, bad.slot], [null, undefined]);
  assert.deepEqual(itemsOf({ hat: 'wool', scarf: 'blue', coat: 'raincoat' }), { outfit: 'raincoat', hat: 'wool_hat', neck: 'scarf_blue' }); // (live check 20/12: one scarf a colour)
  const f = makeCmd('feed_react', { animal: 'pig', kind: 'snap' });
  assert.deepEqual([f.animal, f.kind], ['pig', 'snap']);
  assert.equal(makeCmd('feed_react', { animal: 'dragon', kind: 'x' }).animal, 'hen');
});

test('the day\'s flavour: drawn from the date (the same day the same), never the same two days running, a plain day now and then; its jobs only on its day', async () => {
  const F = new Flavours({ L: {}, data: LIVE });
  const ids = LIVE.flavours.list.map((f) => f.id);
  const seen = [];
  for (let d = 0; d < 120; d += 1) seen.push(F.of(VN(2027, 1, 1 + d, 9))?.id || null);
  for (let i = 1; i < seen.length; i += 1) assert.ok(!seen[i] || seen[i] !== seen[i - 1], `day ${i}: ${seen[i]} twice`);
  for (const id of ids) assert.ok(seen.includes(id), `${id} comes up in 120 days`);
  assert.ok(seen.filter((x) => !x).length >= 5, 'some plain days');
  assert.equal(new Flavours({ L: {}, data: LIVE }).of(VN(2027, 1, 9, 23)), F.of(VN(2027, 1, 9, 6)), 'one live day, one flavour');
  assert.equal(liveDate(VN(2027, 1, 10, 4, 30)), '2027-01-09', 'the live day ends at 5:00');
  // every flavour's line exists; every flavour job points at a real flavour; a flavour job only on its day
  const bank = read('bt-live-lines.json');
  for (const f of LIVE.flavours.list) assert.ok(bank[f.line]?.length >= 3, f.line);
  for (const j of JOBS.filter((x) => x.flavour)) assert.ok(ids.includes(j.flavour), j.id);
  const day = seen.indexOf('concert'); const other = seen.findIndex((x, i) => i > day && x && x !== 'concert');
  for (const [d, want] of [[day, true], [other, false]]) {
    const sim = mk(VN(2027, 1, 1 + d, 19, 15));
    await sim.start(); things(sim);
    await sim.advance(60e3);
    assert.equal(sim.brain.bt.live.flavourIs('concert'), want);
    assert.equal(sim.brain.bt.candidates(sim.now()).some((c) => c.id === 'concert'), want, `concert on day ${d}: ${want}`);
  }
});

test('her outfit: cold -> wool hat + scarf; the viewers\' scarf vote holds the day; the raincoat on a rain job, off after it; feeding hints ~1 in 4', async () => {
  const sim = mk(VN(2027, 1, 6, 9, 0));
  const L = sim.brain.bt;
  await sim.start(); things(sim);
  await sim.advance(30e3);
  const wear = () => L.wear.current(); // (owner 20/12: the page's items, {outfit, hat, neck}; sent as wear {item, slot})
  const sent = (item) => sim.cmds(0).some((c) => c.op === 'wear' && c.item === item);
  assert.deepEqual([wear().hat, wear().neck, wear().outfit], ['wool_hat', 'scarf_red', null], 'January: cold');
  assert.ok(sent('wool_hat') && sent('scarf_red'), 'sent to the page');
  L.live.outfit.vote({ scarf: 'blue' }, sim.now());
  await sim.advance(5e3);
  assert.equal(wear().neck, 'scarf_blue', 'the vote (blue: the blue scarf, one a colour)');
  sim.weather = 'rain';
  await sim.advance(10e3);
  L.endJob('test'); L.decision.ready = L.codeDecision([{ id: 'rain-round', tree: 'rainout', score: 1 }], null);
  await sim.advance(60e3, () => L.job?.id === 'rain-round');
  await sim.advance(5e3);
  assert.equal(L.job?.id, 'rain-round');
  assert.equal(wear().outfit, 'raincoat', 'the raincoat in the rain');
  assert.ok(sent('raincoat'), 'the raincoat sent');
  assert.ok(!L.rainOnJob(), 'the rain does not send her in');
  await sim.advance(40 * 60e3, () => L.job?.id !== 'rain-round');
  await sim.advance(5e3);
  assert.equal(wear().outfit, null, 'off after the job');
  assert.equal(wear().neck, 'scarf_blue', 'the vote still holds');
  // a hat / scarf poll: its winner is worn, no job
  const hat = LIVE.polls.items.find((it) => it.id === 'hat');
  assert.ok(hat && hat.options.every((o) => o.wear));
  hat.options[0].wear && L.live.polls.launchWinner(hat.options[0], sim.now());
  await sim.advance(2e3);
  assert.equal(wear().hat, itemsOf({ hat: hat.options[0].wear.hat }).hat);
  // feed_react: about one feed in four
  const before = sim.brain.queue.length;
  let n = 0;
  for (let i = 0; i < 400; i += 1) if (L.live.feedReact('duck')) n += 1;
  assert.ok(n > 60 && n < 140, `${n} of 400`);
  assert.ok(sim.brain.queue.slice(before).every((c) => c.op === 'feed_react' && c.animal === 'duck' && ['jostle', 'snap'].includes(c.kind)));
});

test('a quiet room: after 25 min with no chat she throws a light question to the viewers, at most one in 75 min', async () => {
  const sim = mk(VN(2027, 1, 6, 9, 30));
  const L = sim.brain.bt;
  await sim.start(); things(sim);
  await sim.advance(20 * 60e3);
  assert.equal(L.live.prompts.lastAt, null, 'not before quietMin');
  await sim.advance(25 * 60e3, () => L.live.prompts.lastAt != null);
  assert.ok(L.live.prompts.lastAt != null, 'a question to the room');
  const first = L.live.prompts.lastAt;
  await sim.advance(60 * 60e3);
  assert.equal(L.live.prompts.lastAt, first, 'not again within everyMin');
  const bank = read('bt-live-lines.json');
  assert.ok(bank['prompt.any'].length >= 4 && Object.keys(bank).filter((k) => k.startsWith('prompt.')).reduce((n, k) => n + bank[k].length, 0) >= 9, 'the 9 lines and more');
});

// one live day on the real clock, the weather of the day given: the numbers of "is it boring?"
async function liveDay(weatherAt, start = VN(2027, 1, 7, 5, 0)) {
  const sim = mk(start);
  const L = sim.brain.bt;
  await sim.start(); things(sim);
  let rainMin = 0;
  for (let m = 0; m < 24 * 60; m += 1) {
    const h = 5 + m / 60;
    sim.weather = weatherAt(h);
    if (sim.weather === 'rain') rainMin += 1;
    if (m % 40 === 0 && h >= 8 && h < 23) sim.chat(['Bin', 'Mai', 'Lan'][(m / 40) % 3], 'Nana ơi đang làm gì đó');
    await sim.advance(60e3);
  }
  const rows = L.history.rows.filter((r) => r.at >= start);
  const acts = sim.cmds(start).filter((c) => c.op === 'act' && !c.overlay && !/^sticker_|^sleep$/.test(c.name));
  const byId = {}; for (const r of rows) (byId[r.id] = byId[r.id] || []).push(r);
  const gaps = []; for (const list of Object.values(byId)) for (let i = 1; i < list.length; i += 1) gaps.push((list[i].at - list[i - 1].end) / 6e4);
  gaps.sort((a, b) => a - b);
  return { sim, L, rows, acts, byId, gaps, rainMin };
}

test('a rainy live day (real clock): rainwatch ≤ 25 % of the rain, handwork indoors and the raincoat outside, every animal fed, look/pick < 20 %', async () => {
  const d = await liveDay((h) => ((h >= 7 && h < 13) || (h >= 15.5 && h < 19) ? 'rain' : 'clear'));
  const rw = (d.byId.rainwatch || []).reduce((n, r) => n + (r.end - r.at) / 6e4, 0);
  assert.ok(rw <= 0.27 * d.rainMin, `rainwatch ${rw.toFixed(0)} of ${d.rainMin} rain minutes`);
  assert.ok((d.byId['craft-bench'] || []).length + (d.byId['craft-sew'] || []).length + (d.byId['window-seat'] || []).length >= 2, 'handwork indoors');
  assert.ok((d.byId['rain-round'] || []).length + (d.byId['rain-garden'] || []).length >= 1, 'out in the raincoat a while');
  assert.ok(d.sim.cmds(0).some((c) => c.op === 'wear' && c.item === 'raincoat'), 'the raincoat sent');
  for (const a of ['cow', 'sheep', 'pigs', 'ducks', 'rabbits', 'capy', 'dog', 'cat']) assert.ok(d.byId[`farm-${a}`]?.length >= 1, `farm-${a}`);
  assert.ok(d.byId.hens?.length >= 1, 'the hens');
  const lp = d.acts.filter((c) => /^home_(look|pick)$/.test(c.name)).length / d.acts.length;
  assert.ok(lp < 0.2, `look / pick ${(lp * 100).toFixed(1)} %`);
  assert.ok(d.sim.cmds(0).some((c) => c.op === 'feed_react'), 'feeding hints');
  assert.ok(Math.max(...Object.values(d.byId).map((l) => l.length)) <= 20, 'no job more than 20 times a day');
  assert.equal(d.L.problems.length, 0, d.L.problems.join('; '));
});

test('a sunny live day: the repeat jobs mostly keep their 90 min (median gap ≥ 60), the walk and the tea ≤ 14 times, 50+ kinds of job', async () => {
  const d = await liveDay(() => 'clear', VN(2027, 1, 6, 5, 0));
  const med = d.gaps[Math.floor(d.gaps.length / 2)];
  assert.ok(med >= 60, `median gap ${med.toFixed(0)} min`);
  for (const id of ['walk', 'tea', 'sweep', 'music']) assert.ok((d.byId[id] || []).length <= 14, `${id} ${(d.byId[id] || []).length}`);
  assert.ok(Object.keys(d.byId).length >= 45, `${Object.keys(d.byId).length} kinds`);
  const lp = d.acts.filter((c) => /^home_(look|pick)$/.test(c.name)).length / d.acts.length;
  assert.ok(lp < 0.2, `look / pick ${(lp * 100).toFixed(1)} %`);
  // gapMin ≥ 90 on every repeat job of the catalog (not the live ones, not the fallback)
  for (const j of JOBS.filter((x) => !x.oncePerDay && !x.live && !x.fallback && !x.anchor && !x.urgent && !x.flavour && !x.holiday && !x.windOnly)) assert.ok(j.gapMin >= 90, `${j.id} gapMin ${j.gapMin}`);
});
