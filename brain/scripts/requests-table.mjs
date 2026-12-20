// brain-requests: the table of viewer lines run on the brain (mock mind, virtual clock), as a Markdown table for the
// NOP: for each line, what she does with her hands free (face, first act, words and when), with busy hands, just after
// a dance, asleep; and the faults (none expected).   node scripts/requests-table.mjs > table.md
import { makeSim } from '../src/scene/sim.js';
import { ROWS, STATES, GAME6, runLine, faults } from '../test/requests-table.js';

const cell = (r, row, st) => {
  const f = faults(row, r, st);
  const face = r.cmds.find((x) => x.op === 'face' && x.at - r.t0 <= 500);
  const act = r.acts.find((a) => /^(life_|home_wave)/.test(a.name) && !/^(life_read|life_yawn|life_peel|life_chop|life_stoke|life_rinse)$/.test(a.name));
  const bits = [face ? `mặt ${face.name}` : 'không đổi mặt'];
  if (act) bits.push(`${act.name} @${act.s.toFixed(0)} s`);
  bits.push(r.say ? `@${r.say.s.toFixed(1)} s "${r.say.text}"` : 'không nói');
  return `${f.length ? '✗ ' : ''}${bits.join(' · ')}${f.length ? ` (${f.join('; ')})` : ''}`.replace(/\|/g, '/');
};
const out = {};
for (const st of ['free', 'busy', 'danced']) {
  out[st] = [];
  for (const row of ROWS) { const sim = await STATES[st](); out[st].push(cell(await runLine(sim, row.text), row, st)); }
}
const sim = makeSim({ layer: 'bt', gameClock: true, start: GAME6 }); const L = sim.brain.bt;
await sim.start(); await sim.advance(90 * 60e3, () => L.asleep() && sim.now() - L.job.startedAt > 3 * 60e3);
out.asleep = [];
for (const [i, row] of ROWS.entries()) { const r = await runLine(sim, row.text, { who: `Bạn${i}`, secs: 8 }); const f = faults(row, r, 'asleep'); out.asleep.push(f.length ? `✗ ${f.join('; ')}` : (r.cards.length ? 'ngủ tiếp · thẻ "đang ngủ"' : 'ngủ tiếp')); }
console.log('| # | Lời người xem | Loại | Rảnh tay | Bận tay (dao, nồi) | Vừa múa xong | Đang ngủ |');
console.log('|---|---|---|---|---|---|---|');
ROWS.forEach((row, i) => console.log(`| ${i + 1} | ${row.text.length > 40 ? `${row.text.slice(0, 40)}…` : row.text} | ${row.what} | ${out.free[i]} | ${out.busy[i]} | ${out.danced[i]} | ${out.asleep[i]} |`));
process.exit(0);
