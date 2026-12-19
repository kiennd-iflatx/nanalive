// Brain v2 (BRAIN-V2-DEV): 24 h of the acting map, fast-forward, offline (no key, no network, no GPU). A fake body
// answers every command like the app's body (goto a few seconds, an act its seconds). The mind behaves like the mock
// but each call is billed like a real call of its kind (src/scene/sim.js EST_USAGE), so the cost is a fair estimate.
// Prints the numbers of BRAIN-V2-NOP.md "Xong khi". Usage: node scripts/bt-sim.js [hours=24] [--seed N] [--rain]
import { makeSim, CostedMind, EST_USAGE } from '../src/scene/sim.js';
import { callCost } from '../src/cost.js';

const args = process.argv.slice(2);
const hours = Number(args.find((a) => /^\d+$/.test(a))) || 24;
const si = args.indexOf('--seed');
const seed = si >= 0 ? Number(args[si + 1]) : 7;
const start = new Date(2026, 11, 19, 6, 0, 0).getTime();
const sim = makeSim({ layer: 'bt', mind: (cfg) => new CostedMind(cfg, { seed }), seed, stepMs: 250, start });
const L = sim.brain.bt;
await sim.start();
const viewers = ['Bin', 'Mia', 'Lan', 'Tú', 'Kha'];
const asks = ['Nana múa đi', 'làm bánh flan đi', 'Nana vẫy tay đi', 'Nana đọc sách đi', 'Nana múa đi', 'Nana tưới luống bí nha'];
const probes = { dance: [], answer: [] };
let chats = 0;
const firstAfter = (t0, fn) => sim.cmds(t0).find(fn);
for (let m = 0; m < hours * 60; m += 5) {
  const h = new Date(sim.now()).getHours();
  const t0 = sim.now();
  let probe = null;
  if (m % 25 === 0 && h >= 8 && h < 23) { const q = (m / 25) % 2; sim.chat(viewers[(m / 25) % 5], q ? 'Nana đang làm gì vậy?' : 'hôm nay trời đẹp ghê'); chats += 1; if (q) probe = 'answer'; }
  if (m % 120 === 60 && h >= 8 && h < 22) { const k = Math.floor(m / 120); const a = asks[k % asks.length]; sim.chat(viewers[k % 5], a); chats += 1; if (/múa/.test(a)) probe = 'dance'; }
  sim.weather = h >= 14 && h < 15 ? 'rain' : 'clear';
  await sim.advance(5 * 60e3);
  if (probe === 'dance') { const c = firstAfter(t0, (x) => x.op === 'act' && /dance/.test(x.name)); probes.dance.push(c ? (c.at - t0) / 1000 : Infinity); }
  if (probe === 'answer') { const c = firstAfter(t0, (x) => x.op === 'say'); probes.answer.push(c ? (c.at - t0) / 1000 : Infinity); }
}
const end = sim.now();
const rows = L.history.rows;
// longest gap between two body commands (act / goto / face / say), split: asleep (a sleep job) and awake
const body = sim.cmds(start).filter((c) => ['act', 'goto', 'face', 'say'].includes(c.op));
const asleepTree = (x) => /^sleep/.test(x || '');
const sleeping = (t) => rows.some((r) => asleepTree(r.tree) && t >= r.at && t < r.end) || (asleepTree(L.job?.tree) && t >= L.job.startedAt);
let worstDay = { s: 0, at: 0 }; let worstNight = { s: 0, at: 0 };
for (let i = 1; i < body.length; i += 1) {
  const g = (body[i].at - body[i - 1].at) / 1000;
  const w = sleeping(body[i - 1].at) ? worstNight : worstDay;
  if (g > w.s) { w.s = g; w.at = body[i - 1].at; }
}
const firstGap = (body[0]?.at - start) / 1000;
let repeats = 0;
for (let i = 1; i < rows.length; i += 1) if (rows[i].tree === rows[i - 1].tree) repeats += 1;
const mins = rows.map((r) => (r.end - r.at) / 6e4);
const own = rows.filter((r) => !r.requestedBy && r.result === 'done').map((r) => (r.end - r.at) / 6e4);
const model = sim.cfg.models.decide || sim.cfg.models.reply;
const per = Object.fromEntries(['decide', 'answer'].map((k) => [k, callCost(sim.cfg.prices, model, EST_USAGE[k])]));
const calls = Object.values(L.stats.calls).reduce((a, b) => a + b, 0);
const hhmm = (t) => new Date(t).toTimeString().slice(0, 5);
const max = (a) => (a.length ? Math.max(...a) : NaN);
console.log(`simulated ${hours} h from 06:00, ${chats} viewer lines, seed ${seed}, tree check: ${L.problems.length ? L.problems.join('; ') : 'ok'}`);
console.log(`jobs: ${rows.length}, different jobs: ${new Set(rows.map((r) => r.id)).size} (trees: ${new Set(rows.map((r) => r.tree)).size}), same tree twice in a row: ${repeats}`);
console.log(`job length: ${Math.min(...mins).toFixed(1)}-${Math.max(...mins).toFixed(1)} min (own jobs that ran to the end: ${Math.min(...own).toFixed(1)}-${Math.max(...own).toFixed(1)}), avg ${(mins.reduce((a, b) => a + b, 0) / mins.length).toFixed(1)} min`);
console.log(`longest gap between body commands: awake ${worstDay.s.toFixed(1)} s (at ${hhmm(worstDay.at)}), asleep ${worstNight.s.toFixed(1)} s (at ${hhmm(worstNight.at)}); first command after start ${firstGap.toFixed(1)} s`);
console.log(`"múa đi" -> act dance: ${probes.dance.map((x) => `${x.toFixed(1)} s`).join(', ')} (max ${max(probes.dance).toFixed(1)} s)`);
console.log(`question -> say: ${probes.answer.map((x) => x.toFixed(1)).join(', ')} s (max ${max(probes.answer).toFixed(1)} s)`);
console.log(`AI calls: ${JSON.stringify(L.stats.calls)} = ${calls} (${(calls / hours).toFixed(1)}/h); next job by AI ${L.stats.aiDecides}, by code ${L.stats.codeDecides} (night, requests); holding lines ${L.stats.holds}`);
console.log(`est. USD per call (${model}): ${Object.entries(per).map(([k, v]) => `${k} ${v.toFixed(4)}`).join(', ')}`);
console.log(`est. USD: ${L.stats.usd.toFixed(2)} for ${hours} h = ${(L.stats.usd / hours).toFixed(3)}/h, ${(L.stats.usd / hours * 24).toFixed(2)}/day (cap ${sim.cfg.budget.dailyUsd}/day)`);
const says = sim.cmds(start).filter((c) => c.op === 'say');
console.log(`body commands: ${body.length} (${(body.length / hours).toFixed(0)}/h), lines said: ${says.length} (${(says.length / hours).toFixed(0)}/h), activity cards: ${sim.cmds(start).filter((c) => c.op === 'activity').length}, goto fixes: ${L.fixes.length}`);
console.log('the day:');
for (const r of rows) console.log(`  ${hhmm(r.at)}-${hhmm(r.end)} ${r.title}${r.requestedBy ? ` (cho ${r.requestedBy})` : ''} [${r.tree}, ${r.source}] ${r.result}`);
void end;
