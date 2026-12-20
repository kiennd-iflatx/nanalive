// Brain v2 (BRAIN-V2-DEV): 24 real hours of the acting map, fast-forward, offline (no key, no network, no GPU), on the
// app's game clock (a game day = 90 real minutes: 16 game days). A fake body answers every command like the app's body
// (goto a few seconds, an act its seconds). The mind behaves like the mock but each call is billed like a real call of
// its kind and model (src/scene/sim.js EST_USAGE; Haiku for the next job and chatter, Sonnet for questions), so the
// cost is a fair estimate. Prints the numbers of BRAIN-V2-NOP.md / BRAIN-SCRIPT-NOP.md / BRAIN-CONTENT-NOP.md.
// Usage: node scripts/bt-sim.js [hours=24] [--seed N] [--season spring|summer|autumn|winter (the body sends it)]
//        [--snow (snow 10:00-12:00 real time)] [--rain-after-wash (rain starts while the washing is out, game 11-14)]
import { makeSim, CostedMind, EST_USAGE, gameHourAt } from '../src/scene/sim.js';
import { callCost } from '../src/cost.js';

const args = process.argv.slice(2);
const hours = Number(args.find((a) => /^\d+$/.test(a))) || 24;
const si = args.indexOf('--seed');
const seed = si >= 0 ? Number(args[si + 1]) : 7;
const sea = args.indexOf('--season');
const season = sea >= 0 ? args[sea + 1] : null;
const start = new Date(2026, 11, 19, 6, 0, 0).getTime();
// --live: the live content on (study, polls, schedule, the diary read aloud, the records): off in the sims by default
const sim = makeSim({ layer: 'bt', gameClock: true, mind: (cfg) => new CostedMind(cfg, { seed }), seed, stepMs: 250, start, season, ...(args.includes('--live') ? { cfgOverrides: { live: { enabled: true } } } : {}) });
let rainUntil = 0;
const L = sim.brain.bt;
if (args.includes('--log')) sim.brain.log = (s) => console.error(`${new Date(sim.now()).toTimeString().slice(0, 8)} game ${sim.hour().toFixed(2)} ${s}`);
await sim.start();
// --things: the page's home things (docs/HOME-THINGS.md) and its map, as the page's first state sends them
if (args.includes('--things')) { const H = await import('../test/home-things-data.js'); sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: sim.weather, spot: 'porch', people: [], spots: H.MAP(), things: H.HOME_THINGS }); }
const viewers = ['Bin', 'Mia', 'Lan', 'Tú', 'Kha'];
const asks = ['Nana múa đi', 'làm bánh flan đi', 'Nana vẫy tay đi', 'Nana đọc sách đi', 'Nana múa đi', 'Nana tưới luống bí nha'];
const probes = { dance: [], answer: [], asleep: [] };
let chats = 0;
const firstAfter = (t0, fn) => sim.cmds(t0).find(fn);
for (let m = 0; m < hours * 60; m += 5) {
  const h = new Date(sim.now()).getHours();
  const t0 = sim.now();
  let probe = null;
  if (m % 25 === 0 && h >= 8 && h < 23 && !L.asleep()) { const q = (m / 25) % 2; sim.chat(viewers[(m / 25) % 5], q ? 'Nana đang làm gì vậy?' : 'hôm nay trời đẹp ghê'); chats += 1; if (q) probe = 'answer'; }
  if (m % 120 === 60 && h >= 8 && h < 22) { const k = Math.floor(m / 120); const a = asks[k % asks.length]; sim.chat(viewers[k % 5], a); chats += 1; if (/múa/.test(a)) probe = L.asleep() ? 'asleep' : 'dance'; }
  if (args.includes('--rain-after-wash') && L.laundryOut() && !L.raining() && sim.hour() >= 11 && sim.hour() < 14) rainUntil = sim.now() + 15 * 60e3;
  sim.weather = args.includes('--snow') && h >= 10 && h < 12 ? 'snow' : (h >= 14 && h < 15) || sim.now() < rainUntil ? 'rain' : 'clear';
  if (m % 90 === 80 && m % 180 !== 80 && L.asleep()) { sim.chat(viewers[(m / 20) % 5], m % 270 === 170 ? 'Nana ơi ngủ chưa?' : 'Nana múa đi'); probe = 'asleep'; }
  await sim.advance(5 * 60e3);
  // asleep (§5.3): chat never wakes her: no line, no motion but the sleeping ones, the card says it
  if (probe === 'asleep') { const c = sim.cmds(t0).filter((x) => x.at - t0 < 60e3); probes.asleep.push({ woke: c.some((x) => x.op === 'act' && !/sleep/.test(x.name) && !/yawn|water/.test(x.name)), said: c.some((x) => x.op === 'say' && !/hihi|bánh flan/.test(x.text)), card: c.some((x) => x.op === 'activity' && /ngủ/.test(x.text)) }); }
  // §5.4: ≤ 5 s a reaction (put down, clap), the dance ≤ 40 s
  if (probe === 'dance') { const c = firstAfter(t0, (x) => x.op === 'act' && /clap|dance/.test(x.name)); const d = sim.cmds(t0).filter((x) => x.op === 'act' && /dance|cheer|cover_face|clap/.test(x.name) && x.at - t0 < 60e3); probes.dance.push({ react: c ? (c.at - t0) / 1000 : Infinity, end: d.length ? Math.max(...d.map((x) => x.at + x.sec * 1000)) / 1000 - t0 / 1000 : Infinity }); }
  if (probe === 'answer') { const c = firstAfter(t0, (x) => x.op === 'say'); probes.answer.push(c ? (c.at - t0) / 1000 : Infinity); }
}
const end = sim.now();
const rows = L.history.rows;
// longest gap between two body commands (act / goto / face / say), split: asleep (a sleep job) and awake
const body = sim.cmds(start).filter((c) => ['act', 'goto', 'face', 'say'].includes(c.op) && !(c.op === 'act' && /^sticker_/.test(c.name))); // (a sticker bubble is no motion)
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
const M = sim.cfg.models;
const per = { 'decide (Haiku)': callCost(sim.cfg.prices, M.decide, EST_USAGE.decide), 'answer question (Sonnet)': callCost(sim.cfg.prices, M.reply, EST_USAGE.answer), 'answer chatter (Haiku)': callCost(sim.cfg.prices, M.answerQuick, EST_USAGE.answer) };
const calls = Object.values(L.stats.calls).reduce((a, b) => a + b, 0);
const hhmm = (t) => new Date(t).toTimeString().slice(0, 5);
const max = (a) => (a.length ? Math.max(...a) : NaN);
console.log(`simulated ${hours} h from 06:00, ${chats} viewer lines, seed ${seed}, tree check: ${L.problems.length ? L.problems.join('; ') : 'ok'}`);
console.log(`jobs: ${rows.length}, different jobs: ${new Set(rows.map((r) => r.id)).size} (trees: ${new Set(rows.map((r) => r.tree)).size}), same tree twice in a row: ${repeats}`);
console.log(`job length: ${Math.min(...mins).toFixed(1)}-${Math.max(...mins).toFixed(1)} min (own jobs that ran to the end: ${Math.min(...own).toFixed(1)}-${Math.max(...own).toFixed(1)}), avg ${(mins.reduce((a, b) => a + b, 0) / mins.length).toFixed(1)} min`);
console.log(`longest gap between body commands: awake ${worstDay.s.toFixed(1)} s (at ${hhmm(worstDay.at)}), asleep ${worstNight.s.toFixed(1)} s (at ${hhmm(worstNight.at)}); first command after start ${firstGap.toFixed(1)} s`);
console.log(`"múa đi" -> reaction (clap) ${probes.dance.map((x) => `${x.react.toFixed(1)} s`).join(', ')}; dance over after ${probes.dance.map((x) => `${x.end.toFixed(1)} s`).join(', ')}`);
console.log(`question -> say: ${probes.answer.length} questions, max ${max(probes.answer).toFixed(1)} s`);
console.log(`chat while asleep (${probes.asleep.length}x): woke ${probes.asleep.filter((x) => x.woke).length}, said ${probes.asleep.filter((x) => x.said).length}, card "đang ngủ" ${probes.asleep.filter((x) => x.card).length}`);
const byPhase = { morning: 0, afternoon: 0, evening: 0, night: 0 };
console.log(`game days: ${L.gameDay}; jobs wrapped because the part of the day ended or a request waited: ${rows.filter((r) => r.result === 'wrapped').length}`);
void byPhase;
console.log(`AI calls: ${JSON.stringify(L.stats.calls)} = ${calls} (${(calls / hours).toFixed(1)}/h); next job by AI ${L.stats.aiDecides}, by code ${L.stats.codeDecides} (night, requests); holding lines ${L.stats.holds}`);
{ const D = L.director.stats; console.log(`director (brain-decide): plans ${D.plans} (${(D.plans / hours).toFixed(1)}/h: asks ${D.asks}, next job ${D.nextAI}, events ${D.events}, moments ${D.moments}, learned ${D.learnedUsed}), the old way ${D.fallbacks}, refused ${D.invalid}, late ${D.late}; calls by model ${JSON.stringify(D.byModel)}`); }
console.log(`est. USD per call: ${Object.entries(per).map(([k, v]) => `${k} ${v.toFixed(4)}`).join(', ')}`);
console.log(`est. USD: ${L.stats.usd.toFixed(2)} for ${hours} h = ${(L.stats.usd / hours).toFixed(3)}/h, ${(L.stats.usd / hours * 24).toFixed(2)}/day (cap ${sim.cfg.budget.dailyUsd}/day)`);
const says = sim.cmds(start).filter((c) => c.op === 'say');
// §5.2 speech budget: lines in any 60 s window, the shortest gap between two lines
let perMin = 0; let minGap = Infinity;
for (let i = 0; i < says.length; i += 1) {
  perMin = Math.max(perMin, says.filter((x) => x.at >= says[i].at && x.at < says[i].at + 60e3).length);
  if (i) minGap = Math.min(minGap, (says[i].at - says[i - 1].at) / 1000);
}
const acts = sim.cmds(start).filter((c) => c.op === 'act');
const dayActMax = Math.max(...acts.filter((c) => !/sleep/.test(c.name)).map((c) => c.sec));
console.log(`speech: at most ${perMin} lines in a minute, shortest gap ${minGap.toFixed(1)} s; longest act awake ${dayActMax} s, asleep ${Math.max(...acts.filter((c) => /sleep/.test(c.name)).map((c) => c.sec))} s`);
const proj = sim.brain.memory.meta.btProjects || {};
console.log(`projects: ${Object.entries(proj).map(([k, v]) => `${k} round ${v.round}, ${v.done} steps${v.finished != null ? ' (finished)' : ''}`).join('; ')}; home: ${sim.brain.memory.home.filter((h) => /vụ/.test(h)).join(' | ')}`);
console.log(`diary lines: ${(sim.brain.memory.meta.diary || []).length} (e.g. "${(sim.brain.memory.meta.diary || [])[0]?.line || ''}"), diary commands: ${sim.cmds(start).filter((c) => c.op === 'diary').length}`);
// §2.4 seasons and weather content
const S = L.seasons;
const seasonLines = says.filter((c) => Object.values(S?.seasons || {}).some((d) => [...(d.change || []), ...(d.morning || [])].includes(c.text)));
const weatherLines = says.filter((c) => /mưa|tuyết|tạnh|nắng/i.test(c.text));
console.log(`season now: ${L.season()} (game day ${L.gameDay}${season ? `, body says ${season}` : `, ${S?.daysPerSeason} game days a season`}); season lines: ${seasonLines.length} (${seasonLines.slice(0, 3).map((c) => `"${c.text}"`).join(', ')})`);
console.log(`weather: lines ${weatherLines.length}; snow jobs ${rows.filter((r) => r.tree === 'snow').length}; laundry: wash ${rows.filter((r) => r.id === 'laundry').length}, collect ${rows.filter((r) => r.id === 'laundry-collect').length}, run in the rain ${rows.filter((r) => r.id === 'laundry-rain').length}`);
console.log(`body commands: ${body.length} (${(body.length / hours).toFixed(0)}/h), lines said: ${says.length} (${(says.length / hours).toFixed(0)}/h), activity cards: ${sim.cmds(start).filter((c) => c.op === 'activity').length}, goto fixes: ${L.fixes.length}`);
// (brain-lines) repeats: the same line again within 2 real hours, two lines in a row with the same opening, the 10 most said
{
  const norm = (t) => String(t).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const opening = (t) => norm(t).split(' ').slice(0, 2).join(' ');
  const lastAt = new Map(); const rep = []; let sameOpen = 0; const sameOpenEx = []; const count = new Map();
  for (let i = 0; i < says.length; i += 1) {
    const k = norm(says[i].text); const at = says[i].at;
    if (lastAt.has(k) && at - lastAt.get(k) < 2 * 3600e3) rep.push(`${hhmm(at)} "${says[i].text}" (again after ${((at - lastAt.get(k)) / 60e3).toFixed(0)} min)`);
    lastAt.set(k, at); count.set(says[i].text, (count.get(says[i].text) || 0) + 1);
    if (i && opening(says[i].text) === opening(says[i - 1].text)) { sameOpen += 1; sameOpenEx.push(`"${says[i - 1].text}" / "${says[i].text}"`); }
  }
  console.log(`lines: ${says.length} said, ${count.size} different; the same line within 2 h: ${rep.length}${rep.length ? ` (${rep.slice(0, 6).join('; ')})` : ''}; same opening twice in a row: ${sameOpen}${sameOpen ? ` (${sameOpenEx.slice(0, 3).join('; ')})` : ''}`);
  console.log(`most said: ${[...count].sort((x, y) => y[1] - x[1]).slice(0, 10).map(([t, c]) => `${c}× "${t}"`).join(', ')}`);
}
if (args.includes('--live')) { // (diary-records) the diary read aloud each game day, before the bedtime story, with its lines; the records
  const cmds = sim.cmds(start);
  for (const r of rows.filter((x) => x.id === 'diary')) {
    const story = rows.find((x) => x.id === 'story' && x.gameDay === r.gameDay);
    const said = cmds.filter((c) => c.op === 'say' && c.at >= r.at && c.at <= r.end).map((c) => `${c.text} [${c.en || '-'}]`);
    console.log(`diary game day ${r.gameDay}: ${gameHourAt(r.at - start).toFixed(2)}-${gameHourAt(r.end - start).toFixed(2)}, story ${story ? gameHourAt(story.at - start).toFixed(2) : '-'}; ${said.length} lines: ${said.join(' / ')}`);
  }
  const days = new Set(rows.map((x) => x.gameDay)).size;
  console.log(`diary: ${rows.filter((x) => x.id === 'diary').length} reads in ${days} game days (twice a day: ${[...rows.filter((x) => x.id === 'diary').reduce((m, x) => m.set(x.gameDay, (m.get(x.gameDay) || 0) + 1), new Map()).values()].filter((n) => n > 1).length}); records: ${JSON.stringify(Object.fromEntries([...L.live.records.defs.keys()].map((id) => [id, L.live.records.value(id)])))}; record lines said ${sim.brain.memory ? cmds.filter((c) => c.op === 'say' && /kỷ lục|Kỷ lục|cột mốc|Cột mốc|đếm rồi/i.test(c.text)).length : 0}`);
}
console.log('the day:');
for (const r of rows) console.log(`  ${hhmm(r.at)}-${hhmm(r.end)} game ${gameHourAt(r.at - start).toFixed(1)} ${r.title}${r.requestedBy ? ` (cho ${r.requestedBy})` : ''}${r.project ? ` +dự án ${r.project}` : ''} [${r.tree}, ${r.source}] ${r.result}`);
void end;
