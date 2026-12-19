// The numbers of stage-motion (src/lab/motion.js) for a fixed set of runs: node scripts/motion-report.js [--ual] [--json]
// (--ual loads the UAL library, as the live does: its walk)
//   slide: cm a foot slides while it stands (mean / largest step); jerk: the largest joint acceleration (deg/s²) in
//   the 0.6 s after each change of act (the cross-fades); still: the longest stretch with no joint moving (s);
//   props: each thing in hand, how long it took to go (-) or come (+) (0.03 s = it popped in one frame)
//   armSwing: how far her arms swing between 1.5 and 3.5 s (deg; carrying a tray or a bucket: still)
//   sweep: 45 walks (0.3–6 m, 0/60/150°, three speeds, a turn to face at the end): the worst step, steps over 5 cm
import fs from 'node:fs';
import { createNana } from '../src/nana/nana.js';
import { record, footSlide, jerk, stillness, props, armSwing } from '../src/lab/motion.js';

if (process.argv.includes('--ual')) {
  const { loadUAL } = await import('../src/nana/ual.js');
  const buf = fs.readFileSync(new URL('../assets/ual/UAL1_Standard.glb', import.meta.url));
  await loadUAL(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
const ACTS = ['home_stir', 'life_chop', 'life_sweep', 'home_water', 'life_wave', 'home_pick'];
const RUNS = {
  walk: [7, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 4 }); }],
  walk_slow: [9, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 2.5 }, { speed: 0.4 }); }],
  corner: [9, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 3, z: 3 }); }],
  turn_back: [9, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 0, z: -3, facing: 0 }); }],
  carry: [9, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 3 }, { carry: 'basket' }); }],
  jog: [8, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 7 }, { speed: 2.0 }); }],
  tray: [8, (n) => (t, i) => { if (i === 0) { n.hold('tray'); n.model.props.settle(); } if (i === 15) n.walkTo({ x: 0, z: 3 }, { speed: 0.6 }); }],
  bucket: [8, (n) => (t, i) => { if (i === 0) { n.hold('bucket'); n.model.props.settle(); } if (i === 15) n.walkTo({ x: 0, z: 3 }, { speed: 0.6 }); }],
  arrive: [8, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 1.2, z: 1.6, facing: -2.6 }, { speed: 0.6 }); }],
  sit_table: [9, (n) => (t, i) => { if (i === 15) n.walkTo({ x: 0, z: 1.5 }).then(() => n.actor.act('home_tea')); }],
  idle: [20, () => null],
  sit: [6, (n) => (t, i) => { if (i === 15) n.actor.act('home_tea'); }, [0.5]],
  stand: [9, (n) => (t, i) => { if (i === 0) n.actor.act('home_tea'); if (i === 120) n.actor.act('life_sweep'); }, [4]],
  sleep: [9, (n) => (t, i) => { if (i === 15) n.actor.act('home_sleep'); }, [0.5]],
  acts: [12, (n) => (t, i) => { if (i % 60 === 0) n.actor.act(ACTS[(i / 60) % ACTS.length]); }, [2, 4, 6, 8, 10]],
};
const r1 = (x, k = 1) => Math.round(x * 10 ** k) / 10 ** k;
const out = {};
for (const [name, [secs, mk, changes]] of Object.entries(RUNS)) {
  const n = createNana({ rand: () => 0.5 });
  const f = await record(n, secs, mk(n));
  const s = footSlide(f, { from: 0.5 });
  const j = changes ? Math.max(...changes.map((c) => jerk(f, { from: c, to: c + 0.6 }).acc)) : null;
  const p = props(f).concat(props(f, 'Left'));
  out[name] = { slideMean: r1(s.mean), slideMax: r1(s.max), armSwing: Math.round(armSwing(f, { from: 1.5, to: 3.5 })), changeJerk: j == null ? '' : Math.round(j), still: r1(stillness(f), 2), props: p.map((x) => `${x.went ? '-' + x.went : '+' + x.came} ${r1(x.secs, 2)}`).join(' ') };
}
// the sweep of walks
const sweep = { worst: 0, over5: 0, steps: 0, unfinished: 0 };
for (const sp of [0.4, 0.6, 1.0]) for (const d of [0.3, 0.8, 1.5, 3, 6]) for (const ang of [0, 60, 150]) {
  const n = createNana({ rand: () => 0.5 }); const a = (ang * Math.PI) / 180; let done = false;
  const f = await record(n, 6 + (d / sp) * 1.8, (t, i) => { if (i === 10) n.walkTo({ x: Math.sin(a) * d, z: Math.cos(a) * d, facing: 0 }, { speed: sp }).then(() => { done = true; }); });
  const s = footSlide(f, { from: 0.3 });
  sweep.worst = Math.max(sweep.worst, s.max); sweep.over5 += s.steps.filter((x) => x.cm > 5).length; sweep.steps += s.steps.length; if (!done) sweep.unfinished += 1;
}
out.sweep45 = { slideMax: r1(sweep.worst), slideMean: `${sweep.over5}/${sweep.steps} steps > 5 cm`, armSwing: '', changeJerk: '', still: '', props: `${sweep.unfinished} not arrived` };
if (process.argv.includes('--json')) console.log(JSON.stringify(out)); else console.table(out);
