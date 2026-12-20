// polish-1: the activity card for every work act (the kitchen, the house, the night, the projects). A job tree says it
// its own way (its Activity nodes); a work act that comes with no card of its own (the second act under one card, a
// scene beat without one) gets its short line from the vocabulary (src/scene/vocab.js ACT_LABELS: "Nana thái rau").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeSim } from '../src/scene/sim.js';
import { ACT_LABELS, actLabel } from '../src/scene/vocab.js';

const cfg = JSON.parse(fs.readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const REACTIONS = ['life_yawn', 'life_sulk', 'life_dance', 'life_clap', 'life_cover_face', 'life_wave', 'life_cheer', 'life_balloon', 'life_shock', 'life_hum']; // (a song for a viewer: the perform tree's own card)

test('a short Vietnamese line for every work act: each config act but the reactions, each home_* the trees use, the night\'s', () => {
  const used = new Set();
  for (const f of fs.readdirSync(new URL('../trees/', import.meta.url)).filter((x) => x.endsWith('.json'))) {
    const walk = (n) => { if (!n || typeof n !== 'object') return; if (n.name === 'Act' && /^[a-z_]+$/.test(n.args?.name || '')) used.add(n.args.name); (n.children || []).forEach(walk); if (n.child) walk(n.child); };
    walk(JSON.parse(fs.readFileSync(new URL(`../trees/${f}`, import.meta.url), 'utf8')).root);
  }
  const work = [...new Set([...cfg.acts, ...used])].filter((a) => !REACTIONS.includes(a) && a !== 'sleep' && a !== 'home_sleep');
  const missing = work.filter((a) => !actLabel(a));
  assert.deepEqual(missing, [], 'every work act has its line');
  for (const [a, t] of Object.entries(ACT_LABELS)) {
    assert.ok(t.startsWith('Nana ') && t.length <= Math.min(30, cfg.limits.activityMaxChars), `${a}: "${t}"`);
  }
  for (const a of [...REACTIONS, 'sleep', 'home_sleep']) assert.equal(actLabel(a), null, `${a}: no card of its own`);
  for (const a of ['life_chop', 'home_curtains_close', 'home_wake', 'life_knit', 'life_pour_honey']) assert.ok(work.includes(a), a);
});

test('on the live brain: every work act she does has a card since her last act (the tree\'s own or her short line)', async (t) => {
  const sim = makeSim({ layer: 'bt', start: new Date(2026, 11, 19, 9, 0, 0).getTime() });
  await sim.start();
  await sim.advance(3 * 3600e3);
  const cmds = sim.cmds(0);
  // (a short glance, a stretch, a sip, a pick between two steps keeps the card of the work it is part of; an act sent
  // again after an interruption is the same act)
  const FIDGET = new Set(['home_look', 'home_stretch', 'home_pick', 'home_tea']);
  let fresh = false; let last = null; let acts = 0; let bare = 0; let byLabel = 0; let card = null; const labels = new Set(Object.values(ACT_LABELS));
  // (lively-1) a card queued in the same tick as its act goes out just after it (the act is sent at once, the card through the
  // outbox): it is that act's card; an act again right after itself (its beat again, the same card still up) is the same act
  for (const [i, c] of cmds.entries()) {
    if (c.op === 'activity') { card = c.text; fresh = true; continue; }
    if (c.op !== 'act') continue;
    const again = c.name === last; last = c.name;
    for (let k = i + 1; k < cmds.length && cmds[k].at === c.at && cmds[k].op !== 'act'; k += 1) if (cmds[k].op === 'activity') fresh = true;
    if (!actLabel(c.name) || FIDGET.has(c.name) || again) continue;
    acts += 1; if (!fresh) bare += 1; else if (labels.has(card)) byLabel += 1;
    fresh = false;
  }
  assert.ok(acts > 40, `work acts in 3 h: ${acts}`);
  assert.equal(bare, 0, 'none without a card');
  t.diagnostic(`work acts ${acts}, each with its card; ${byLabel} told by the short line`);
});
