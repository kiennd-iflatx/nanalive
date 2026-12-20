// brain-lines: a viewer watching for hours never hears the same line twice. The bank (bt-lines.json): every Say of
// the trees has a key there, ≥ 8 lines a key (a project's day ≥ 4: it comes once a round), short, tags only from the
// list, ≥ 8 lines whatever the season, the weather and the part of the day; the season lines (bt-seasons.json) ≥ 8 a
// season. The pick (src/bt/lines.js): never the same words within 2 real hours, never the same opening twice in a
// row, an answer always gets a line; the memory of what was said survives a restart. 24 h of bt-sim: 0 repeats.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { Brain } from '../src/brain.js';
import { chooseLine, LineMemory, parseLine, fits, TAGS, PARTS, openingOf, plainWords, bankKeys } from '../src/bt/lines.js';

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const BANK = read('bt-lines.json');
const SEASONS = read('bt-seasons.json');
const ALL = (() => { const out = []; for (const season of ['xuân', 'hạ', 'thu', 'đông']) for (const weather of ['nắng', 'mưa', 'tuyết']) for (const part of PARTS) out.push({ season, weather, part }); return out; })();
const minFit = (lines) => Math.min(...ALL.map((at) => lines.filter((l) => fits(parseLine(l).tags, at)).length));

test('the bank: every Say of the trees has its key; ≥ 8 lines a key (a project day ≥ 4) in any season, weather and hour; short; known tags', () => {
  const keys = new Set();
  for (const f of fs.readdirSync(new URL('../trees/', import.meta.url)).filter((x) => x.endsWith('.json'))) {
    const walk = (n) => { if (!n) return; if (n.name === 'Say') { assert.ok(n.args.key && !n.args.text, `${f}: a Say with its key (${JSON.stringify(n.args)})`); keys.add(n.args.key); } for (const c of n.children || []) walk(c); };
    walk(read(`trees/${f}`).root);
  }
  const bad = [];
  for (const k of keys) if (!BANK[k] && !['greet', 'rainOut', 'morningThanks'].includes(k) && !k.startsWith('pick.')) bad.push(`no lines for ${k}`); // (pick.*: bt-picks.json, by pick)
  for (const k of bankKeys(BANK)) {
    const lines = BANK[k]; const need = k.startsWith('project.') ? 4 : 8;
    if (minFit(lines) < need) bad.push(`${k}: ${minFit(lines)} lines at the worst season/weather/hour (≥ ${need})`);
    for (const l of lines) {
      const p = parseLine(l);
      if (p.text.length >= 120) bad.push(`${k}: too long "${p.text}"`);
      for (const g of p.tags) for (const t of g) if (!TAGS.has(t)) bad.push(`${k}: tag "${t}"`);
    }
    if (new Set(lines.map((l) => plainWords(parseLine(l).text))).size !== lines.length) bad.push(`${k}: a line twice`);
  }
  const VI = { spring: 'xuân', summer: 'hạ', autumn: 'thu', winter: 'đông' };
  for (const [s, d] of Object.entries(SEASONS.seasons)) {
    const worst = Math.min(...ALL.filter((x) => x.season === VI[s]).map((x) => d.morning.filter((l) => fits(parseLine(l).tags, x)).length));
    if (worst < 8) bad.push(`season ${s}: ${worst} morning lines`);
    if (d.change.length < 3) bad.push(`season ${s}: ${d.change.length} change lines`);
  }
  assert.deepEqual(bad, []);
  const total = bankKeys(BANK).reduce((n, k) => n + BANK[k].length, 0);
  assert.ok(total >= 700, `lines in the bank: ${total}`);
});

test('the pick: tags by season / weather / hour; never the same words within 2 h; never the same opening twice in a row; an answer always gets one', () => {
  assert.deepEqual(parseLine('[đông sáng|trưa] Lạnh ghê.'), { tags: [['đông'], ['sáng', 'trưa']], text: 'Lạnh ghê.' });
  assert.ok(fits([['đông'], ['sáng', 'trưa']], { season: 'đông', weather: 'nắng', part: 'trưa' }));
  assert.ok(!fits([['đông']], { season: 'hạ', weather: 'nắng', part: 'trưa' }));
  assert.equal(openingOf('Mưa rồi! Vào hiên'), 'mưa rồi');
  const meta = {}; const mem = new LineMemory(meta);
  const list = ['A một.', 'A hai.', 'B ba.', 'C bốn.', '[mưa] D năm.'];
  const at = { season: 'xuân', weather: 'nắng', part: 'sáng' };
  let rnd = 0; const rand = () => ((rnd = (rnd * 9301 + 49297) % 233280) / 233280);
  const said = [];
  for (let i = 0; i < 6; i += 1) { const t = chooseLine(list, { mem, now: i * 60e3, at, rand }); if (t) { said.push(t); mem.note(t, i * 60e3); } }
  assert.equal(said.length, 4, `4 fit (no rain), then silence: ${said}`);
  assert.equal(new Set(said).size, 4);
  for (let i = 1; i < said.length; i += 1) assert.notEqual(openingOf(said[i]), openingOf(said[i - 1]), said.join(' / '));
  assert.ok(!said.includes('D năm.'), 'the rain line only in the rain');
  assert.equal(chooseLine(list, { mem, now: 10 * 60e3, at, rand }), null, 'her own line: none left: silence');
  const forced = chooseLine(list, { mem, now: 10 * 60e3, at, rand, force: true });
  assert.equal(forced, said[0], 'an answer: the one said longest ago');
  assert.ok(chooseLine(list, { mem, now: 3 * 3600e3, at, rand }), 'after 2 hours: again');
  assert.ok(Array.isArray(meta.saidLines) && meta.saidLines.length === 4 && meta.lastOpening, 'kept in the memory meta');
});

test('a restart: what she said is remembered (memory meta.saidLines), the new brain does not say it again', async () => {
  const sim = makeSim({ layer: 'bt', gameClock: true, start: new Date(2026, 11, 19, 6, 0, 0).getTime() });
  await sim.start();
  await sim.advance(40 * 60e3);
  const said = sim.cmds(sim.now() - 40 * 60e3).filter((c) => c.op === 'say').map((c) => c.text);
  assert.ok(said.length >= 4, `she said ${said.length} lines`);
  const b2 = new Brain({ cfg: sim.cfg, now: sim.now, durable: false, seed: 3 });
  for (const t of said) assert.ok(b2.bt.lineMem.recent(t, sim.now()), `remembered: "${t}"`);
  const key = 'hens.mid'; const before = b2.bt.lines(key).length;
  for (let i = 0; i < before + 2; i += 1) { const t = b2.bt.pickLine(key); if (t) b2.bt.lineMem.note(t, sim.now() + i); }
  assert.equal(b2.bt.pickLine(key), null, 'every hens line said: none again within 2 h');
});

test('24 h of the day (bt-sim, a fair cost): not one line twice within 2 hours, no two lines in a row with the same opening, the cost ≤ 0.2 USD / day', async (t) => {
  const start = new Date(2026, 11, 19, 6, 0, 0).getTime();
  // (interaction-first D: a quiet room's lines go to the reply model, a cost the owner chose; measured by scripts/live-sim.js
  // quiet. Here the job layer's own cost, as before)
  const sim = makeSim({ layer: 'bt', gameClock: true, mind: (cfg) => new CostedMind(cfg, { seed: 7 }), seed: 7, stepMs: 250, start, cfgOverrides: { bt: { quietModel: false } } });
  await sim.start();
  for (let m = 0; m < 24 * 60; m += 5) {
    const h = new Date(sim.now()).getHours();
    if (m % 25 === 0 && h >= 8 && h < 23 && !sim.brain.bt.asleep()) sim.chat(['Bin', 'Mia', 'Lan', 'Tú', 'Kha'][(m / 25) % 5], (m / 25) % 2 ? 'Nana đang làm gì vậy?' : 'hôm nay trời đẹp ghê');
    sim.weather = h >= 14 && h < 15 ? 'rain' : 'clear';
    await sim.advance(5 * 60e3);
  }
  const says = sim.cmds(start).filter((c) => c.op === 'say');
  const last = new Map(); const rep = []; let same = 0;
  says.forEach((c, i) => {
    const w = plainWords(c.text);
    if (last.has(w) && c.at - last.get(w) < 2 * 3600e3) rep.push(c.text);
    last.set(w, c.at);
    if (i && openingOf(c.text) === openingOf(says[i - 1].text)) same += 1;
  });
  const usd = sim.brain.bt.stats.usd;
  t.diagnostic(`${says.length} lines, ${last.size} different, repeats within 2 h ${rep.length}, same opening in a row ${same}, held back ${sim.brain.bt.stats.repeatsHeld || 0}, USD ${usd.toFixed(3)}`);
  assert.deepEqual(rep, []);
  assert.equal(same, 0);
  assert.ok(says.length >= 200, `she still talks: ${says.length} lines`);
  assert.ok(usd <= 0.2, `USD ${usd}`);
});
