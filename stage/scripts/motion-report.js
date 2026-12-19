// The numbers of stage-motion (src/lab/motion.js) for a fixed set of runs: node scripts/motion-report.js [--ual]
// (--ual loads the UAL library, as the live does: its walk)
import fs from 'node:fs';
import { createNana } from '../src/nana/nana.js';
import { record, footSlide, jerk, stillness, props } from '../src/lab/motion.js';

if (process.argv.includes('--ual')) {
  const { loadUAL } = await import('../src/nana/ual.js');
  const buf = fs.readFileSync(new URL('../assets/ual/UAL1_Standard.glb', import.meta.url));
  await loadUAL(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
export const RUNS = {
  walk: (n) => record(n, 7, (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 4 }); }),
  walk_slow: (n) => record(n, 9, (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 2.5 }, { speed: 0.4 }); }),
  walk_fast: (n) => record(n, 5, (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 4 }, { speed: 1.4 }); }),
  corner: (n) => record(n, 9, (t, i) => { if (i === 15) n.walkTo({ x: 3, z: 3 }); }),
  turn_back: (n) => record(n, 8, (t, i) => { if (i === 15) n.walkTo({ x: 0, z: -3, facing: 0 }); }),
  carry: (n) => record(n, 9, (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 3 }, { carry: 'basket' }); }),
  idle: (n) => record(n, 20),
  sit: (n) => record(n, 6, (t, i) => { if (i === 15) n.actor.act('home_tea'); }),
  stand: (n) => record(n, 9, (t, i) => { if (i === 0) n.actor.act('home_tea'); if (i === 120) n.actor.act('life_sweep'); }),
  sleep: (n) => record(n, 9, (t, i) => { if (i === 15) n.actor.act('home_sleep'); }),
  props: (n) => record(n, 8, (t, i) => { if (i === 0) n.actor.act('home_stir'); if (i === 90) n.actor.act('life_sweep'); if (i === 180) n.actor.act('home_look'); }),
  acts: (n) => record(n, 12, (t, i) => { const L = ['home_stir', 'life_chop', 'life_sweep', 'home_water', 'life_wave', 'home_pick']; if (i % 60 === 0) n.actor.act(L[(i / 60) % L.length]); }),
};
const r = (x, k = 1) => Math.round(x * 10 ** k) / 10 ** k;
const out = {};
for (const [name, run] of Object.entries(RUNS)) {
  const n = createNana({ rand: () => 0.5 });
  const f = await run(n);
  const s = footSlide(f, { from: 0.5 }); const j = jerk(f, { from: 0.5 }); const p = props(f);
  out[name] = { slideMean: r(s.mean), slideMax: r(s.max), steps: s.steps.length, jerk: Math.round(j.acc), at: `${j.bone}@${r(j.t, 2)}`, vel: Math.round(j.vel), still: r(stillness(f), 2), props: p.map((x) => `${x.went ? '-' + x.went : '+' + x.came} ${r(x.secs, 2)}s`).join(' ') };
}
console.table(out);
