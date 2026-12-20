// brain-decide (docs/BRAIN-DECIDE-DEV.md, "Done when"): the 5 situations with the REAL model (the rest of the exam is
// test/decide-exam.test.js with the scripted mock). Needs CLAUDE_API_KEY: loaded the way the brain loads it
// (config.js loadEnvFile; never printed). Costs a few cents. Run by the main session:
//   node brain/scripts/decide-exam-live.mjs
// For each: the trigger, the model, how long the real call took, the plan the code checked (or why the old way),
// the lines, the acts and spots she played, and the cost at the end.
import { loadEnvFile } from '../src/config.js';
import { makeSim } from '../src/scene/sim.js';
import { loadCatalog } from '../src/music.js';

// --dry: the script's own check, no key, no cost: the scripted mock with a real 1.5 s wait per call
const DRY = process.argv.includes('--dry');
if (!DRY && !loadEnvFile() && !process.env.CLAUDE_API_KEY) { console.log('no CLAUDE_API_KEY: nothing run (the mock exam is test/decide-exam.test.js; node brain/scripts/decide-exam-live.mjs --dry checks this script)'); process.exit(0); }
const { ClaudeMind } = DRY ? {} : await import('../src/mind/claude.js');
const { CostedMind } = await import('../src/scene/sim.js');
class SlowMock extends CostedMind { async direct(input) { await new Promise((r) => setTimeout(r, 1500)); return super.direct(input); } }

const AFTERNOON = new Date(2026, 11, 19, 14, 0, 0).getTime();
const rows = [];
let lastMs = null;
const sims = [];

async function setup(id = 'read') {
  const sim = makeSim({
    layer: 'bt', start: AFTERNOON,
    // the virtual clock runs on while the real call takes real seconds: give the call a long wait here (the real
    // time it took is measured below and is what counts against planMaxSec 6 s)
    cfgOverrides: { bt: { enabled: true, director: { planMaxSec: 600, planMaxSecImportant: 600 } } },
    mind: (cfg) => {
      const m = DRY ? new SlowMock(cfg) : new ClaudeMind(cfg, loadCatalog(cfg.paths.music));
      const direct = m.direct.bind(m);
      m.direct = async (input) => { const t = Date.now(); const r = await direct(input); lastMs = Date.now() - t; rows.push({ trigger: input.trigger, model: r.model || input.model, ms: lastMs, error: r.error || null }); return r; };
      return m;
    },
  });
  const L = sim.brain.bt; sims.push(sim);
  await sim.start();
  await sim.advance(60_000, () => L.job);
  L.endJob('test');
  L.decision.ready = L.codeDecision([{ id, score: 1 }], null);
  // the job may ask for the next one through the model already: let those finish
  await settle(sim, L, 90_000, () => L.job?.id === id);
  await settle(sim, L, 12_000);
  return { sim, L, D: L.director };
}

/** virtual time on while a real call is out (the real call needs real time) */
async function settle(sim, L, ms, until = null) {
  const end = sim.now() + ms; const realEnd = Date.now() + 120_000;
  while (sim.now() < end && Date.now() < realEnd) {
    if (L.director.waits.length || L.decision.pending) { await new Promise((r) => setTimeout(r, 100)); await sim.advance(100); continue; }
    await sim.advance(250);
    if (until && until()) return;
  }
}

function show(name, sim, t0, D) {
  const c = sim.cmds(t0);
  const says = c.filter((x) => x.op === 'say').map((x) => x.text);
  const acts = c.filter((x) => x.op === 'act').map((x) => x.name);
  const gotos = c.filter((x) => x.op === 'goto').map((x) => x.spot);
  const stickers = c.filter((x) => x.op === 'sticker').map((x) => x.kind);
  const p = D.last?.plan;
  console.log(`\n## ${name}`);
  console.log(`call: ${lastMs != null ? `${(lastMs / 1000).toFixed(1)} s real${lastMs > 6000 ? ' (> 6 s: live an ask would go the old way; a moment waits 12 s)' : ''}` : 'none'} · plan: ${p ? `${D.last.source}, can ${p.can}${p.why ? ` (${p.why})` : ''}, ${p.steps.length} steps${p.job ? `, job ${p.job.id}` : ''}${p.type ? `, type ${p.type}` : ''}` : 'none (the old way)'} · old way ${D.stats.fallbacks}, refused ${D.stats.invalid}`);
  console.log(`lines: ${says.join(' | ') || '-'}`);
  console.log(`acts: ${acts.join(', ') || '-'} · spots: ${gotos.join(', ') || '-'} · stickers: ${stickers.join(', ') || '-'}`);
  lastMs = null;
}

async function ask(name, text, who = 'Bin') {
  const { sim, L, D } = await setup('read');
  const t0 = sim.now(); lastMs = null;
  sim.chat(who, text);
  await settle(sim, L, 45_000);
  show(name, sim, t0, D);
  return { sim, L, D };
}

console.log(`# brain-decide: 5 situations with ${DRY ? 'the scripted mock (--dry, 1.5 s a call)' : 'the real model'}`);
await ask('1 "ôm gà đi" (can: she does it)', 'ôm gà đi');
await ask('2 "đi bơi đi" (cannot: to the pond, a line in her role)', 'đi bơi đi');
{
  const { sim } = await ask('3 "nay sinh nhật tui" (a moment, Sonnet, memory)', 'nay sinh nhật tui nè');
  console.log(`memory of Bin: ${(sim.brain.memory.people.Bin?.facts || []).join(' | ') || '-'}`);
}
{
  const { sim, L, D } = await setup('read');
  const t0 = sim.now(); lastMs = null; sim.weather = 'rain';
  await settle(sim, L, 30_000);
  show('4 rain starting while she reads', sim, t0, D);
}
{
  const { sim, L, D } = await setup('read');
  L.decision.ready = null; L.endJob('test');
  const t0 = sim.now(); lastMs = null;
  await settle(sim, L, 20_000, () => L.job);
  show(`5 the next job (the model chooses among ${L.candidates(sim.now()).slice(0, 10).length} that fit): ${L.job?.title || '-'} [${L.job?.source || '-'}]`, sim, t0, D);
}
console.log('\n## calls');
for (const r of rows) console.log(`- ${r.trigger}: ${r.model}, ${(r.ms / 1000).toFixed(1)} s${r.error ? `, error ${r.error}` : ''}`);
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
console.log(`cost: ${sims.reduce((a, x) => a + x.brain.cost.sum.usd, 0).toFixed(4)} USD for ${rows.length} calls`);
console.log(`real time: median ${(ms[Math.floor(ms.length / 2)] / 1000).toFixed(1)} s, max ${(ms[ms.length - 1] / 1000).toFixed(1)} s (the director waits 6 s for an ask, the next job, rain; 12 s for a moment or a donation; then the old way)`);
process.exit(0);
