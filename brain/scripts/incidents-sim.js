// (incidents) The small surprises over N live days on the REAL Vietnam clock (fast-forward, the fake body src/scene/sim.js):
// day 1 sunny, day 2 snowy (snow fell in the night and falls again 5-6:30, the yard stays white all day: the snowman job of
// falling snow does not come, the snowman incident does), day 3 sunny with the snow melting by 11:00
// (so the snowman melts). A viewer line now and then; when she asks the chat for help a viewer answers half the time.
//   node scripts/incidents-sim.js [--seed N] [--days 3] [--start 2027-01-06] [--json]
// Prints each day's incidents with their live time, the fish catches, the asks and the helpers, and checks:
// 4-8 incidents a day, never two within minGapMin, the snowman only with snow on the ground, cow_kick only after milking,
// never while she sleeps. Exit code 1 when a check fails.
import { makeSim } from '../src/scene/sim.js';
import { vnHourAt } from '../src/bt/clock.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const seed = Number(opt('seed', 1));
const days = Number(opt('days', 3));
const [Y, M, D] = opt('start', '2027-01-06').split('-').map(Number);
const VN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi);
const hhmm = (t) => { const h = vnHourAt(t); const H = Math.floor(h); const Mi = Math.floor((h - H) * 60 + 1e-6); return `${String(H).padStart(2, '0')}:${String(Mi).padStart(2, '0')}`; };

// the weather and the snow on the ground of a live day (hours from 5:00 of that day, 5..29)
const DAYS = [
  { name: 'sunny', weather: () => 'clear', cover: () => 0 },
  { name: 'snowy (snow on the ground all day)', weather: (h) => (h >= 5 && h < 6.5 ? 'snow' : 'clear'), cover: () => 0.8 },
  { name: 'sunny, the snow melts by 11:00', weather: () => 'clear', cover: (h) => (h < 11 ? 0.6 : 0) },
];

async function run() {
  const start = VN(Y, M, D, 5, 0);
  const sim = makeSim({ layer: 'bt', seed, stepMs: 500, start, cfgOverrides: { live: { enabled: true } } });
  const L = sim.brain.bt; const I = L.live.incidents;
  await sim.start();
  const H = await import('../test/home-things-data.js');
  sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: 'clear', spot: 'porch', people: [], spots: H.MAP(), things: H.HOME_THINGS });
  const viewers = ['Bin', 'Mai', 'Lan', 'Tú', 'Kha'];
  const lines = ['Nana đang làm gì vậy?', 'hôm nay trời đẹp ghê', 'chào Nana', 'Nana dễ thương quá'];
  const out = []; let bad = 0;
  const minGap = I.D.minGapMin ?? 30;
  const asleepAt = [];
  for (let d = 0; d < days; d += 1) {
    const day0 = start + d * 864e5; const end = day0 + 864e5;
    const W = DAYS[d % DAYS.length];
    const snowAt = []; // the times the yard was white
    let answered = 0;
    for (let m = 0; m < 24 * 60; m += 1) {
      const h = 5 + m / 60;
      sim.weather = W.weather(h); sim.cover = W.cover(h);
      if (sim.cover > 0.25) snowAt.push(sim.now());
      if (m % 50 === 0 && h >= 8 && h < 22) sim.chat(viewers[(m / 50) % 5], lines[(m / 50) % 4]);
      if (L.asleep()) asleepAt.push(sim.now());
      for (let q = 0; q < 4; q += 1) { // (15 s steps: an ask to the chat is open 45 s)
        if (I.ask && !I.ask.who && !I.ask.tried) { I.ask.tried = true; if ((m + q + seed) % 2 === 0) { sim.chat(viewers[m % 5], `${I.ask.words[0]} ${I.ask.words[0]}!`); answered += 1; } }
        await sim.advance(15e3);
      }
    }
    const log = I.log.filter((x) => x.at >= day0 && x.at < end);
    const counted = log.filter((x) => x.kind !== 'fish_catch');
    const rows = L.history.rows.filter((r) => r.at >= day0 - 3600e3 && r.at < end);
    const milk = rows.filter((r) => r.id === 'farm-cow');
    const fished = rows.filter((r) => /^fish/.test(r.id));
    const checks = [];
    const ok = (c, what) => { checks.push(`${c ? 'ok ' : 'BAD'} ${what}`); if (!c) bad += 1; };
    ok(counted.length >= 4 && counted.length <= 8, `4-8 incidents (${counted.length})`);
    const gaps = counted.slice(1).map((x, i) => (x.at - counted[i].at) / 60e3);
    ok(gaps.every((g) => g >= minGap), `never two within ${minGap} min (smallest ${gaps.length ? Math.round(Math.min(...gaps)) : '-'} min)`);
    const snowmen = log.filter((x) => x.kind === 'snowman');
    ok(snowmen.every((x) => snowAt.some((t) => Math.abs(t - x.at) <= 60e3)), `snowman only with snow on the ground (${snowmen.length})`);
    const kicks = log.filter((x) => x.kind === 'cow_kick');
    const win = (I.def('cow_kick')?.windowMin ?? 6) * 60e3;
    ok(kicks.every((k) => milk.some((r) => r.at <= k.at && k.at - r.end <= win + 60e3)), `cow_kick only with milking (during it or right after) (${kicks.length} kicks, ${milk.length} milkings)`);
    ok(log.every((x) => !asleepAt.some((t) => Math.abs(t - x.at) < 30e3)), 'never while asleep');
    const dj = rows.find((r) => r.id === 'diary' && r.at >= day0);
    const diary = dj ? sim.cmds(dj.at).filter((c) => c.at <= (dj.end || end) && c.op === 'say').map((c) => c.en || c.text) : [];
    const melted = sim.cmds(day0).filter((c) => c.at < end && c.op === 'incident' && c.kind === 'snowman' && c.phase === 'end');
    out.push({ day: d + 1, weather: W.name, snowJobs: rows.filter((r) => r.tree === 'snow').map((r) => `${hhmm(r.at)} ${r.id}`), incidents: log.map((x) => `${hhmm(x.at)} ${x.kind}${x.size ? ` (${x.size})` : ''}`), fishing: fished.length, asks: answered,
      melted: melted.map((c) => hhmm(c.at)), diary, checks });
  }
  const rec = L.live.records;
  if (args.includes('--json')) { console.log(JSON.stringify({ seed, out }, null, 2)); return bad; }
  console.log(`incidents, seed ${seed}, ${days} live days from ${Y}-${M}-${D} 05:00 (Vietnam)`);
  for (const o of out) {
    console.log(`\nday ${o.day}, ${o.weather}: ${o.incidents.length} (fishing jobs ${o.fishing}, chat answers to her asks ${o.asks}${o.snowJobs.length ? `, snow jobs ${o.snowJobs.join(', ')}` : ''}${o.melted.length ? `, snowman melted ${o.melted.join(' ')}` : ''})`);
    for (const x of o.incidents) console.log(`  ${x}`);
    if (o.diary.length) console.log(`  diary read: ${o.diary.join(' / ')}`);
    for (const c of o.checks) console.log(`  ${c}`);
  }
  console.log(`\nstats ${JSON.stringify(I.stats)}`);
  console.log(`records: incidents ${rec.value('incidents')}, hens ${rec.value('hensEscaped')}, ducks ${rec.value('duckParades')}, cow ${rec.value('cowKicks')}, cat ${rec.value('catRoof')}, dog ${rec.value('dogButterflies')}, snowmen ${rec.value('snowmen')}, fish ${rec.value('fishCaught')}, days without a fish ${rec.value('fishNoCatch')}`);
  return bad;
}

run().then((bad) => { if (bad) { console.log(`${bad} check(s) failed`); process.exitCode = 1; } }).catch((e) => { console.error(e); process.exitCode = 1; });
