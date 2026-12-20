// Interaction first (docs/INTERACTION-FIRST.md "Done when"), measured offline: the brain on the REAL Vietnam clock
// (app/src/live-clock.js), fast-forward, a fake body (src/scene/sim.js), a mind billed like real calls (CostedMind).
//   node scripts/live-sim.js [day|wake|jobs|poll|quiet|all] [--seed N]
// day:   24 h from 05:00, a viewer line now and then (none 23:30-00:45): asleep minutes and when, motions held > 15 s, the
//        night jobs used, the job histogram, the AI cost per hour
// wake:  a viewer writes at 00:10 while she sleeps: the cat's line, Nana up and answering
// jobs:  a viewer line during study, cooking, fishing: seconds to her answer
// poll:  a poll started by her, two votes: seconds from its end to the winner's job on camera
// quiet: a quiet hour, 30 viewer lines, every line to the reply model with the thread: USD per line and per hour
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { vnHourAt } from '../src/bt/clock.js';
import { turnMessage } from '../src/mind/prompt.js';

const args = process.argv.slice(2);
const what = args.find((a) => /^[a-z]+$/.test(a)) || 'all';
const si = args.indexOf('--seed'); const seed = si >= 0 ? Number(args[si + 1]) : 7;
const VN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi); // a Vietnam wall time -> ms
const hhmm = (t) => { const h = vnHourAt(t); const H = Math.floor(h); const M = Math.floor((h - H) * 60 + 1e-6); return `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`; };
const sec = (ms) => (ms / 1000).toFixed(1);
const mk = (start, extra = {}) => makeSim({ layer: 'bt', mind: (cfg) => new CostedMind(cfg, { seed }), seed, stepMs: 250, start, cfgOverrides: { live: { enabled: true }, ...extra } });
// the page's home things (docs/HOME-THINGS.md), as its first state sends them (the swing, the telescope, the pens…)
async function things(sim) { const H = await import('../test/home-things-data.js'); sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: sim.weather, spot: 'porch', people: [], spots: H.MAP(), things: H.HOME_THINGS }); }
const firstAfter = (sim, t0, fn) => sim.cmds(t0).find(fn);
const out = [];
const log = (s) => { out.push(s); console.log(s); };

async function day() {
  const start = VN(2026, 12, 20, 5, 0);
  const sim = mk(start);
  const L = sim.brain.bt;
  await sim.start();
  await things(sim);
  const viewers = ['Bin', 'Mai', 'Lan', 'Tú', 'Kha'];
  const lines = ['Nana đang làm gì vậy?', 'hôm nay trời đẹp ghê', 'Nana ơi ăn cơm chưa', 'chào Nana', 'Nana dễ thương quá'];
  let chats = 0;
  for (let m = 0; m < 24 * 60; m += 5) {
    const h = vnHourAt(sim.now());
    const night = h >= 23.5 || h < 0.75;
    if (m % 35 === 0 && !night) { sim.chat(viewers[(m / 35) % 5], lines[(m / 35) % 5]); chats += 1; }
    await sim.advance(5 * 60e3);
  }
  const rows = L.history.rows;
  const sleeps = rows.filter((r) => /^sleep/.test(r.tree));
  const asleepMin = sleeps.reduce((n, r) => n + (r.end - r.at) / 6e4, 0);
  const sleeping = (t) => sleeps.some((r) => t >= r.at && t < r.end);
  const body = sim.cmds(start).filter((c) => ['act', 'goto', 'face', 'say'].includes(c.op) && !(c.op === 'act' && /^sticker_/.test(c.name)));
  let held = 0; let worst = 0; let worstAt = 0;
  for (let i = 1; i < body.length; i += 1) {
    const g = (body[i].at - body[i - 1].at) / 1000;
    if (sleeping(body[i - 1].at)) continue;
    if (g > 15.5) held += 1;
    if (g > worst) { worst = g; worstAt = body[i - 1].at; }
  }
  const acts = sim.cmds(start).filter((c) => c.op === 'act' && !c.overlay);
  const longActs = acts.filter((c) => c.sec > 15 && !sleeping(c.at)).length;
  const nightIds = L.jobs.filter((j) => j.night && j.id !== 'sleep').map((j) => j.id);
  const count = (id) => rows.filter((r) => r.id === id).length;
  const hist = {}; for (const r of rows) hist[r.id] = (hist[r.id] || 0) + 1;
  const calls = Object.values(L.stats.calls).reduce((a, b) => a + b, 0);
  log(`DAY 24 h from ${hhmm(start)} (real Vietnam clock), ${chats} viewer lines, seed ${seed}, tree check: ${L.problems.length ? L.problems.join('; ') : 'ok'}`);
  log(`asleep: ${asleepMin.toFixed(1)} min in ${sleeps.length} sleep(s): ${sleeps.map((r) => `${hhmm(r.at)}-${hhmm(r.end)} (${r.result})`).join(', ')}`);
  log(`motion held > 15 s awake: ${held} gaps (longest ${worst.toFixed(1)} s at ${hhmm(worstAt)}); acts over 15 s awake: ${longActs}`);
  log(`night jobs used: ${nightIds.map((id) => `${id} ${count(id)}`).join(', ')}; unused: ${nightIds.filter((id) => !count(id)).join(', ') || 'none'}`);
  log(`jobs: ${rows.length} (${(rows.length / 24).toFixed(1)}/h), avg ${(rows.reduce((n, r) => n + (r.end - r.at), 0) / rows.length / 6e4).toFixed(1)} min; histogram: ${Object.entries(hist).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  log(`AI calls ${JSON.stringify(L.stats.calls)} = ${calls}; est. USD ${L.stats.usd.toFixed(3)} for 24 h = ${(L.stats.usd / 24).toFixed(4)}/h`);
  if (args.includes('--rows')) for (const r of rows) console.log(`  ${hhmm(r.at)}-${hhmm(r.end)} ${r.id} [${r.source}] ${r.result}`);
}

async function wake() {
  const start = VN(2026, 12, 20, 23, 0);
  const sim = mk(start);
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(VN(2026, 12, 21, 0, 10) - start);
  const asleep = L.asleep();
  const t0 = sim.now();
  sim.chat('Bin', 'Nana ơi còn thức không?');
  await sim.advance(90e3);
  const cat = firstAfter(sim, t0, (c) => c.op === 'pet_say');
  const up = firstAfter(sim, t0, (c) => c.op === 'act' && /home_wake|life_yawn/.test(c.name));
  const said = sim.cmds(t0).filter((c) => c.op === 'say');
  log(`WAKE chat at ${hhmm(t0)} (asleep: ${asleep}): cat ${cat ? `${sec(cat.at - t0)} s "${cat.text}"` : 'none'}; up (${up?.name}) ${up ? sec(up.at - t0) : '-'} s; Nana's lines: ${said.map((c) => `${sec(c.at - t0)} s "${c.text}"`).join(' | ')}`);
  await sim.advance(40 * 60e3);
  const sl = L.history.rows.filter((r) => /^sleep/.test(r.tree));
  log(`  after: asleep again tonight: ${sl.filter((r) => r.at > t0).length ? 'yes' : 'no'}; jobs since: ${L.history.rows.filter((r) => r.at > t0).map((r) => r.id).join(' ')}`);
  return { cat: cat ? cat.at - t0 : Infinity, answer: said.length ? said[0].at - t0 : Infinity };
}

async function jobs() {
  const res = [];
  for (const [name, when, until] of [
    ['study', VN(2026, 12, 20, 9, 0), (L) => L.live.study.isFocus()],
    ['cooking', VN(2026, 12, 20, 10, 0), (L) => L.job?.tree === 'cook' && !!L.curAct],
    ['fishing', VN(2026, 12, 20, 15, 30), (L) => L.job?.tree === 'fish' && !!L.curAct],
  ]) {
    const sim = mk(when);
    const L = sim.brain.bt;
    await sim.start();
    if (name === 'study') sim.chat('Lan', 'học cùng Nana');
    if (name === 'fishing') sim.chat('Kha', 'Nana đi câu cá đi');
    const ok = await sim.advance(3 * 3600e3, () => until(L) && sim.now() - when > 90e3);
    await sim.advance(20e3);
    const t0 = sim.now();
    const job = L.job?.title;
    sim.chat('Mai', 'Nana ơi hôm nay vui không?');
    const jobAt = L.job;
    await sim.advance(30e3);
    const s = firstAfter(sim, t0, (c) => c.op === 'say');
    const ended = L.history.rows.find((r) => r.at === jobAt?.startedAt);
    const f = firstAfter(sim, t0, (c) => c.op === 'face' || (c.op === 'act' && c.name === 'home_nod'));
    res.push(s ? s.at - t0 : Infinity);
    log(`CHAT during ${name} (${ok ? job : 'not reached'}${name === 'study' ? `, focus ${L.live.study.isFocus()}` : ''}): face/nod ${f ? sec(f.at - t0) : '-'} s, answer ${s ? `${sec(s.at - t0)} s "${s.text}"` : 'none'}; still at the job 30 s later: ${L.job === jobAt}${ended ? ` (it ended ${sec(ended.end - t0)} s after the line: ${ended.result})` : ''}`);
  }
  return res;
}

async function poll() {
  const start = VN(2026, 12, 20, 14, 0);
  const sim = mk(start);
  const L = sim.brain.bt; const P = L.live.polls;
  await sim.start();
  sim.chat('Bin', 'chào Nana'); sim.chat('Mai', 'Nana ơi');
  await sim.advance(2 * 3600e3, () => P.isOn());
  if (!P.isOn()) { log('POLL: none started in 2 h'); return Infinity; }
  const q = P.active.question;
  sim.chat('Bin', '1'); sim.chat('Mai', '1');
  await sim.advance(10 * 60e3, () => !P.isOn());
  const tEnd = sim.now();
  const win = P.active ? null : true; void win;
  await sim.advance(3 * 60e3, () => L.job?.source === 'live' && L.job.startedAt >= tEnd - 1000);
  const j = L.job;
  const card = firstAfter(sim, tEnd, (c) => c.op === 'activity');
  const result = firstAfter(sim, tEnd - 1000, (c) => c.op === 'say');
  log(`POLL "${q}" started ${hhmm(start)}+${sec(P.lastStartAt - start)} s; result line "${result?.text}"; winner job "${j?.title}" [${j?.source}] started ${j ? sec(j.startedAt - tEnd) : '-'} s after the end; its card "${card?.text}" cam ${card?.cam}`);
  return j && j.source === 'live' ? j.startedAt - tEnd : Infinity;
}

async function quiet() {
  const start = VN(2026, 12, 20, 15, 0);
  const sim = mk(start);
  const L = sim.brain.bt;
  await sim.start();
  await sim.advance(60e3);
  const u0 = L.stats.usd;
  const said0 = sim.cmds(start).filter((c) => c.op === 'say').length;
  const lines = ['chào Nana', 'Nana đang làm gì đó', 'hôm nay mình buồn quá', 'Nana dễ thương ghê', 'cảm ơn Nana nha', 'Nana thích ăn gì nhất', 'mai mình đi học rồi', 'haha', 'Nana có nuôi mèo không', 'bye Nana'];
  let chars = 0; let calls = 0;
  for (let i = 0; i < 30; i += 1) {
    sim.chat(['Bin', 'Mai'][i % 2], lines[i % lines.length]);
    await sim.advance(2 * 60e3);
    if (L.lastAnswerInput && L.lastAnswerInput !== quiet.last) { quiet.last = L.lastAnswerInput; calls += 1; chars += turnMessage(L.lastAnswerInput).length; }
  }
  const usd = L.stats.usd - u0;
  const said = sim.cmds(start).filter((c) => c.op === 'say').length - said0;
  log(`QUIET hour: 30 lines from 2 viewers, ${calls} reply-model calls (${L.cfg.models.reply}), avg turn ${calls ? Math.round(chars / calls) : 0} chars (+ thread), ${said} lines said; est. USD ${usd.toFixed(4)} = ${(usd / 30).toFixed(5)}/line, ${usd.toFixed(4)}/h (the job choices included)`);
}

if (what === 'day' || what === 'all') await day();
if (what === 'wake' || what === 'all') await wake();
if (what === 'jobs' || what === 'all') await jobs();
if (what === 'poll' || what === 'all') await poll();
if (what === 'quiet' || what === 'all') await quiet();
