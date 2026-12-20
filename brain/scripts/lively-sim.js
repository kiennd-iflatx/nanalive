// (lively-1) "is it boring?" offline: the brain on the REAL Vietnam clock, fast-forward, the fake body (src/scene/sim.js),
// N live days from 05:00, with the weather of each day set here: day 1 sunny, day 2 rainy (two long spells and a short one
// at night), day 3 fog in the morning and wind in the afternoon. A viewer line now and then in the daytime.
//   node scripts/lively-sim.js [--days 3] [--seed N] [--start 2027-01-06] [--rows] [--json]
// Per live day: the flavour; the max repeats of a job; the gaps between two runs of the same job (< 90 min: how many);
// the share of the look / pick acts; each animal's visits; the rainwatch share of the rain time; what she is doing at 9:00,
// 14:00, 20:00 and 01:00 (day 1 vs day 2 differ?).
import { makeSim, CostedMind } from '../src/scene/sim.js';
import { vnHourAt } from '../src/bt/clock.js';
import { liveDate } from '../src/bt/live/flavour.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const seed = Number(opt('seed', 1));
const days = Number(opt('days', 3));
const [Y, M, D] = opt('start', '2027-01-06').split('-').map(Number);
const VN = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi);
const hhmm = (t) => { const h = vnHourAt(t); const H = Math.floor(h); const Mi = Math.floor((h - H) * 60 + 1e-6); return `${String(H).padStart(2, '0')}:${String(Mi).padStart(2, '0')}`; };

// the weather of a live day (hours from 5:00 of that day, 5..29)
const WEATHER = [
  () => 'clear',
  (h) => ((h >= 7 && h < 13) || (h >= 15.5 && h < 19) || (h >= 22 && h < 23.5) ? 'rain' : 'clear'),
  (h) => (h >= 5 && h < 9.5 ? 'fog' : h >= 13 && h < 16.5 ? 'wind' : 'clear'),
];
export const ANIMALS = {
  hen: { jobs: /^(hens|eggs|farm-hens)$/, spots: ['coop', 'coopGate', 'coopNest'], acts: ['life_feed_hens'] },
  cow: { jobs: /^farm-cow$/, spots: ['meadow'], acts: ['life_milk_cow'] },
  sheep: { jobs: /^farm-sheep$/, spots: ['orchard'], acts: ['life_feed_sheep', 'life_pat_sheep'] },
  pig: { jobs: /^farm-pigs$/, spots: ['pigPen'], acts: [] },
  duck: { jobs: /^farm-ducks$/, spots: ['pond'], acts: [] },
  rabbit: { jobs: /^farm-rabbits$/, spots: ['hutch'], acts: [] },
  capybara: { jobs: /^farm-capy$/, spots: [], acts: [] },
  dog: { jobs: /^farm-dog$/, spots: [], acts: [] },
  cat: { jobs: /^farm-cat$/, spots: [], acts: [] },
};
const LOOKPICK = /^home_(look|pick)$/;

async function run() {
  const start = VN(Y, M, D, 5, 0);
  const sim = makeSim({ layer: 'bt', mind: (cfg) => new CostedMind(cfg, { seed }), seed, stepMs: 250, start, cfgOverrides: { live: { enabled: true } } });
  const L = sim.brain.bt;
  await sim.start();
  const H = await import('../test/home-things-data.js');
  sim.send({ t: 'state', place: 'home', hour: sim.hour(), weather: 'clear', spot: 'porch', people: [], spots: H.MAP(), things: H.HOME_THINGS });
  const viewers = ['Bin', 'Mai', 'Lan', 'Tú', 'Kha'];
  const lines = ['Nana đang làm gì vậy?', 'hôm nay trời đẹp ghê', 'Nana ơi ăn cơm chưa', 'chào Nana', 'Nana dễ thương quá'];
  const out = [];
  const at = {}; // 'd-h' -> job title
  for (let d = 0; d < days; d += 1) {
    const day0 = start + d * 864e5;
    let rainMin = 0;
    for (let m = 0; m < 24 * 60; m += 1) {
      const h = 5 + m / 60;
      sim.weather = WEATHER[d % WEATHER.length](h);
      if (sim.weather === 'rain') rainMin += 1;
      if (m % 40 === 0 && h >= 8 && h < 23) sim.chat(viewers[(m / 40) % 5], lines[(m / 40) % 5]);
      for (const want of [9, 14, 20, 25]) if (Math.abs(h - want) < 1e-9) at[`${d}-${want}`] = L.job ? `${L.job.title} [${L.job.id}]` : '-';
      await sim.advance(60e3);
    }
    const end = day0 + 864e5;
    const rows = L.history.rows.filter((r) => r.at >= day0 && r.at < end);
    const hist = {}; for (const r of rows) hist[r.id] = (hist[r.id] || 0) + 1;
    const maxRep = Object.entries(hist).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const byId = {};
    for (const r of rows) (byId[r.id] = byId[r.id] || []).push(r);
    const gaps = [];
    for (const list of Object.values(byId)) for (let i = 1; i < list.length; i += 1) gaps.push({ id: list[i].id, min: (list[i].at - list[i - 1].end) / 6e4 });
    const short = gaps.filter((g) => g.min < 90);
    const shortBy = {}; for (const g of short) shortBy[g.id] = (shortBy[g.id] || 0) + 1;
    const acts = sim.cmds(day0).filter((c) => c.at < end && c.op === 'act' && !c.overlay && !/^sticker_|^sleep$/.test(c.name));
    const lp = acts.filter((c) => LOOKPICK.test(c.name)).length;
    const gotos = sim.cmds(day0).filter((c) => c.at < end && c.op === 'goto');
    const animals = {};
    for (const [a, def] of Object.entries(ANIMALS)) {
      const jobs = rows.filter((r) => def.jobs.test(r.id)).length;
      const actN = acts.filter((c) => def.acts.includes(c.name)).length;
      const visits = gotos.filter((c) => def.spots.includes(c.spot)).length;
      animals[a] = { jobs, acts: actN, visits };
    }
    const rw = rows.filter((r) => r.id === 'rainwatch').reduce((n, r) => n + (r.end - r.at) / 6e4, 0);
    const wear = sim.cmds(day0).filter((c) => c.at < end && c.op === 'wear').map((c) => `${hhmm(c.at)} ${c.hat}/${c.scarf}/${c.coat}`);
    const fr = sim.cmds(day0).filter((c) => c.at < end && c.op === 'feed_react').length;
    const prompts = L.b.memory.journal ? null : null; void prompts;
    const flav = L.live.flavours.of(day0 + 3600e3);
    const r = {
      day: d + 1, date: liveDate(day0 + 3600e3), weather: ['sunny', 'rainy', 'fog+wind'][d % 3], flavour: flav?.id || 'plain', jobs: rows.length, distinct: Object.keys(hist).length,
      maxRepeat: maxRep.map(([k, v]) => `${k} ${v}`).join(', '),
      gaps: { n: gaps.length, under90: short.length, min: gaps.length ? Math.round(Math.min(...gaps.map((g) => g.min))) : null, median: gaps.length ? Math.round(gaps.map((g) => g.min).sort((a, b) => a - b)[Math.floor(gaps.length / 2)]) : null, shortOnes: Object.entries(shortBy).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') },
      lookPick: `${lp}/${acts.length} = ${(100 * lp / Math.max(1, acts.length)).toFixed(1)}%`,
      animals, feedReact: fr,
      rainwatch: rainMin ? `${rw.toFixed(0)}/${rainMin} min = ${(100 * rw / rainMin).toFixed(0)}%` : '-',
      wear,
      at: [9, 14, 20, 25].map((h) => `${h % 24}:00 ${at[`${d}-${h}`]}`),
    };
    out.push(r);
    if (args.includes('--rows')) for (const x of rows) console.log(`  ${hhmm(x.at)}-${hhmm(x.end)} ${x.id} [${x.source}] ${x.result}`);
  }
  if (args.includes('--json')) { console.log(JSON.stringify(out)); return; }
  for (const r of out) {
    console.log(`DAY ${r.day} ${r.date} ${r.weather}, flavour ${r.flavour}: ${r.jobs} jobs, ${r.distinct} kinds; most: ${r.maxRepeat}`);
    console.log(`  gaps between two runs of a job: ${r.gaps.n}, under 90 min: ${r.gaps.under90} (min ${r.gaps.min}, median ${r.gaps.median}) ${r.gaps.shortOnes}`);
    console.log(`  look/pick acts: ${r.lookPick}; rainwatch: ${r.rainwatch}; feed_react hints: ${r.feedReact}`);
    console.log(`  animals: ${Object.entries(r.animals).map(([a, v]) => `${a} ${v.jobs}j/${v.acts}a/${v.visits}v`).join(', ')}`);
    console.log(`  wear: ${r.wear.join(' | ') || '-'}`);
    console.log(`  at: ${r.at.join(' | ')}`);
  }
  console.log(`tree check: ${L.problems.length ? L.problems.join('; ') : 'ok'}; AI calls ${JSON.stringify(L.stats.calls)}`);
}
await run();
