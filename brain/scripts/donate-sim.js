// (donate) a replay of 6 donations on the brain, fast-forward, the fake body: every tier, a tagged one, the "forgot to thank"
// gag, two small ones merged; prints what the page gets (her lines with the English big line and the small line, the acts,
// the fx / dance / wear / pet_slap ops) per donation.   node scripts/donate-sim.js [--seed N]
import { makeSim } from '../src/scene/sim.js';

const args = process.argv.slice(2);
const si = args.indexOf('--seed'); const seed = si >= 0 ? Number(args[si + 1]) : 7;
const VN = (d, h, mi = 0) => Date.UTC(2027, 0, d, h - 7, mi);
const sim = makeSim({ layer: 'bt', seed, start: VN(6, 15, 0), cfgOverrides: { live: { enabled: true }, donate: { enabled: true } } });
const L = sim.brain.bt; const D = L.live.donate;
await sim.start(); await sim.advance(60e3);
const t0 = sim.now();
const list = [
  { from: 'Bin', amount: 20000, currency: 'VND', text: 'Nana dễ thương quá', gag: false, note: 'small' },
  { from: 'Lan', amount: '15.000đ', text: 'cố lên nha', gag: false, note: 'small, 3 s later: merged with Bin' },
  { from: 'Tom', amount: 3, currency: 'USD', text: 'love you Nana', gag: true, note: 'medium (75.000 VND), the gag' },
  { from: 'Mai', amount: '250k', text: 'tặng Nana #scarf xanh #dance robot', gag: false, note: 'large, tagged: blue scarf + robot dance' },
  { from: 'Yuki', amount: 2000, currency: 'JPY', text: 'がんばって #cook bánh flan', gag: false, note: 'large (330.000 VND), #cook, Japanese small line' },
  { from: 'Kha', amount: 600000, currency: 'VND', text: 'quẩy lên #hat noel', gag: false, note: 'huge: the big show, top fan' },
];
const at = [];
for (const [i, d] of list.entries()) {
  D.D.gagChance = d.gag ? 1 : 0;
  at.push(sim.now());
  sim.send({ t: 'event', kind: 'donate', from: d.from, amount: d.amount, currency: d.currency || null, text: d.text, src: 'dev' });
  await sim.advance(i === 0 ? 3000 : 1000);
}
await sim.advance(6 * 60e3, () => !D.queue.length && !D.cur);
await sim.advance(20e3);
const OPS = ['say', 'act', 'activity', 'fx', 'dance', 'wear', 'pet_slap', 'face'];
console.log(`6 donations at ${new Date(t0 + 7 * 3600e3).toISOString().slice(11, 16)} (Vietnam), seed ${seed}`);
for (const [i, d] of list.entries()) console.log(`  ${i + 1}. ${d.from} ${d.amount}${d.currency ? ` ${d.currency}` : ''} "${d.text}" -> ${d.note}`);
console.log('what the page gets (s after the first donation):');
for (const c of sim.cmds(t0)) {
  if (!OPS.includes(c.op)) continue;
  const s = ((c.at - t0) / 1000).toFixed(1).padStart(6);
  if (c.op === 'say') console.log(`${s}  say  EN "${c.en || ''}"${c.subLang ? `  small[${c.subLang}] "${c.sub || ''}"` : ''}`);
  else if (c.op === 'act') console.log(`${s}  act  ${c.name}${c.sec ? ` ${c.sec}s` : ''}`);
  else if (c.op === 'activity') console.log(`${s}  card "${c.text}" cam ${c.cam}`);
  else if (c.op === 'face') console.log(`${s}  face ${c.name}`);
  else { const { t, id, at: _a, op, ...f } = c; void t; void id; void _a; console.log(`${s}  ${op.padEnd(8)} ${JSON.stringify(op === 'dance' ? { dance: c.dance, ...f } : f)}`); }
}
console.log(`stats ${JSON.stringify(D.stats)}; records: donations ${L.live.records.value('donations')}, top fan ${JSON.stringify(L.live.records.top('topFan'))}; next job: ${L.decision.ready?.entry?.id || L.job?.id} ${L.job?.title || ''}`);
