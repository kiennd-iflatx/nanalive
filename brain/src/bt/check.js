// Checks the tree files before they run (and in the tests), beyond what the library checks when it builds them:
// every node known, every act real, every spot known, no daytime act longer than the "never stand still" limit,
// the job catalog pointing at real trees.
export const DAY_ACT_MAX_SEC = 15;   // owner's rule: no motion held longer than 10-15 s
export const NIGHT_ACT_MAX_SEC = 60; // asleep: a turn every ≤ 60 s

// Every node of a raw tree (conditions included): fn(node, path).
export function walk(node, fn, at = '') {
  fn(node, at);
  (node.conditions || []).forEach((c, i) => c.root && walk(c.root, fn, `${at}/${node.id}?${i}`));
  (node.children || []).forEach((c) => walk(c, fn, `${at}/${node.id}`));
}

// data: Map name -> tree JSON; defs: the context's node definitions (library core + Nana's nodes).
export function checkTrees(data, { cfg, vocab, jobs = [], root = 'nana', defs = {} }) {
  const out = [];
  const postures = cfg.postures || [];
  if (!data.has(root)) out.push(`no root tree "${root}"`);
  for (const [name, t] of data) {
    const night = /^(sleep|night)/.test(name);
    walk(t.root, (n) => {
      const at = `${name}/${n.id} ${n.name}`;
      if (!defs[n.name]) { out.push(`${at}: unknown node`); return; }
      const a = n.args || {};
      if (n.name === 'Act') {
        if (!a.name) out.push(`${at}: no act name`);
        else if (!String(a.name).includes('{') && !vocab.actOk(a.name) && !postures.includes(a.name)) out.push(`${at}: act "${a.name}" is not a real act`);
        const max = Math.max(Number(a.sec || 0), Number(a.secMax || 0));
        const lim = night ? NIGHT_ACT_MAX_SEC : DAY_ACT_MAX_SEC;
        if (max > lim) out.push(`${at}: ${max} s > ${lim} s`);
      }
      if (n.name === 'Goto' || n.name === 'Near') {
        if (!a.spot) out.push(`${at}: no spot`);
        else if (!String(a.spot).includes('{') && !vocab.knownSpots().has(a.spot)) out.push(`${at}: spot "${a.spot}" not known`);
      }
      if (n.name === 'Face' && !cfg.faces.includes(a.name)) out.push(`${at}: face "${a.name}"`);
      if (n.name === 'Act' && a.face && !cfg.faces.includes(a.face)) out.push(`${at}: face "${a.face}"`);
      if (n.name === 'Say' && !a.key && ![].concat(a.text || []).length) out.push(`${at}: nothing to say`);
    });
  }
  for (const j of jobs) if (!data.has(j.tree)) out.push(`job ${j.id}: no tree "${j.tree}"`);
  return out;
}
