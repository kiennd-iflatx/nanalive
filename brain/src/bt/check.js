// Checks the tree set before it runs (and in the tests): every node known, every act real, every spot known, no
// daytime act longer than the "never stand still" limit, the job catalog pointing at real trees.
import { CORE_NODES, walk } from './core.js';
import { NANA_NODES } from './nana-nodes.js';

export const DAY_ACT_MAX_SEC = 15;   // owner's rule: no motion held longer than 10-15 s
export const NIGHT_ACT_MAX_SEC = 60; // asleep: a turn every ≤ 60 s

export function checkTrees(lib, { cfg, vocab, jobs = [], root = 'nana' }) {
  const out = [];
  const known = { ...CORE_NODES, ...NANA_NODES };
  const postures = cfg.postures || [];
  if (!lib.has(root)) out.push(`no root tree "${root}"`);
  for (const [name, t] of lib) {
    const night = /^(sleep|night)/.test(name);
    walk(t.root, (n) => {
      const at = `${name}/${n.id} ${n.name}`;
      if (!known[n.name]) { out.push(`${at}: unknown node`); return; }
      const a = n.args;
      if (n.name === 'Act') {
        if (!a.name) out.push(`${at}: no act name`);
        else if (!String(a.name).includes('{') && !vocab.actOk(a.name) && !postures.includes(a.name)) out.push(`${at}: act "${a.name}" is not a real act`);
        const max = Math.max(Number(a.sec || 0), Number(a.secMax || 0));
        const lim = night ? NIGHT_ACT_MAX_SEC : DAY_ACT_MAX_SEC;
        if (max > lim) out.push(`${at}: ${max} s > ${lim} s`);
      }
      if (n.name === 'Goto' || n.name === 'Near') {
        if (!a.spot) out.push(`${at}: no spot`);
        else if (!vocab.knownSpots().has(a.spot)) out.push(`${at}: spot "${a.spot}" not known`);
      }
      if (n.name === 'SubTree' && !lib.has(a.tree)) out.push(`${at}: no tree "${a.tree}"`);
      if (n.name === 'Face' && !cfg.faces.includes(a.name)) out.push(`${at}: face "${a.name}"`);
      if (n.name === 'Act' && a.face && !cfg.faces.includes(a.face)) out.push(`${at}: face "${a.face}"`);
      if (n.name === 'Say' && !a.key && ![].concat(a.text || []).length) out.push(`${at}: nothing to say`);
      if ((CORE_NODES[n.name]?.type === 'Decorator') && n.children.length !== 1) out.push(`${at}: a decorator needs one child`);
    });
  }
  for (const j of jobs) if (!lib.has(j.tree)) out.push(`job ${j.id}: no tree "${j.tree}"`);
  return out;
}
