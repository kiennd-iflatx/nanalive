// A small behaviour tree runner that reads the tree files of the Behavior3 Editor (VS Code extension
// "Behavior3 Editor", codetypess.vscode-behavior3; runtime format of the npm package `behavior3` 3.x):
//   { version, name, desc, group, root: { id, name, desc, args, input, output, children } }
// Only what Nana needs is implemented (no blackboard expressions, no conditions/aborts on nodes); node names follow the
// editor's core nodes where they exist (Sequence, Selector, Parallel, Repeat, Invert, AlwaysSuccess, Wait…), Nana's own
// nodes are described for the editor in brain/trees/nana-nodes.b3-setting.
//
// Statuses: 'success' | 'failure' | 'running'. A tree instance keeps the memory of its running path (memory sequence:
// a Sequence resumes at its running child). Selector (alias Priority) re-checks its children from the first one every
// tick: a higher child that succeeds or runs takes over and the lower running child is halted. halt() resets a branch;
// suspend() keeps the place of every composite and only resets the leaves, so the branch resumes where it was.
import fs from 'node:fs';
import path from 'node:path';

export const SUCCESS = 'success';
export const FAILURE = 'failure';
export const RUNNING = 'running';

// ---------- loading ----------

let autoId = 0;
// Fills the fields the editor writes, so a hand-written tree (missing ids, args…) loads too.
export function normalizeNode(n, where = 'root') {
  if (!n || typeof n !== 'object' || typeof n.name !== 'string') throw new Error(`bad node at ${where}`);
  return {
    id: n.id != null ? String(n.id) : `auto${(autoId += 1)}`,
    name: n.name,
    desc: n.desc || '',
    args: n.args && typeof n.args === 'object' ? n.args : {},
    input: Array.isArray(n.input) ? n.input : [],
    output: Array.isArray(n.output) ? n.output : [],
    disabled: !!n.disabled,
    children: (Array.isArray(n.children) ? n.children : []).map((c, i) => normalizeNode(c, `${where}.${i}`)).filter((c) => !c.disabled),
  };
}

export function parseTree(data, file = '?') {
  if (!data || typeof data !== 'object' || !data.root) throw new Error(`${file}: not a Behavior3 tree (no root)`);
  return { version: data.version || '1.0.0', name: data.name || path.basename(file, '.json'), desc: data.desc || '', group: data.group || [], meta: data.meta || null, root: normalizeNode(data.root) };
}

export function loadTreeFile(file) { return parseTree(JSON.parse(fs.readFileSync(file, 'utf8')), file); }

// All *.json trees of a folder -> Map name -> tree data.
export function loadTreeDir(dir) {
  const out = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const t = loadTreeFile(path.join(dir, f));
    out.set(t.name, t);
  }
  return out;
}

// ---------- nodes ----------
// A node kind: { type, tick(node, inst, mem), halt?(node, inst, mem, keep) }. mem = this node's memory in this instance.

const kids = (node) => node.children;

const Sequence = {
  type: 'Composite',
  tick(node, inst, mem) {
    mem.i ??= 0;
    while (mem.i < node.children.length) {
      const s = inst.run(node.children[mem.i]);
      if (s === RUNNING) return RUNNING;
      if (s === FAILURE) { mem.i = 0; return FAILURE; }
      mem.i += 1;
    }
    mem.i = 0;
    return SUCCESS;
  },
};

// Priority: the first child that does not fail wins; re-checked from the top every tick.
const Selector = {
  type: 'Composite',
  tick(node, inst, mem) {
    for (let i = 0; i < node.children.length; i += 1) {
      const s = inst.run(node.children[i]);
      if (s === FAILURE) continue;
      if (mem.running != null && mem.running !== i) inst.halt(node.children[mem.running]);
      mem.running = s === RUNNING ? i : null;
      return s;
    }
    if (mem.running != null) { inst.halt(node.children[mem.running]); mem.running = null; }
    return FAILURE;
  },
  halt(node, inst, mem, keep) { if (mem.running != null) inst.halt(node.children[mem.running], keep); if (!keep) mem.running = null; },
};

// Ticks every child; success when args.successCount children (default all) succeeded, failure when that is out of reach.
// args.forever: never finishes (the root of Nana: mouth and body side by side).
const Parallel = {
  type: 'Composite',
  tick(node, inst, mem) {
    mem.st ??= node.children.map(() => null);
    const need = node.args.successCount ?? node.children.length;
    node.children.forEach((c, i) => { if (mem.st[i] == null || mem.st[i] === RUNNING || node.args.forever) mem.st[i] = inst.run(c); });
    if (node.args.forever) { mem.st = null; return RUNNING; }
    const ok = mem.st.filter((s) => s === SUCCESS).length;
    const bad = mem.st.filter((s) => s === FAILURE).length;
    if (ok >= need) { this.halt(node, inst, mem); return SUCCESS; }
    if (node.children.length - bad < need) { this.halt(node, inst, mem); return FAILURE; }
    return RUNNING;
  },
  halt(node, inst, mem, keep) { node.children.forEach((c) => inst.halt(c, keep)); if (!keep) mem.st = null; },
};

// A Sequence in a random order (shuffled on every start): small motions "xen ngẫu nhiên".
const Shuffle = {
  type: 'Composite',
  tick(node, inst, mem) {
    if (!mem.order) mem.order = shuffle(node.children.map((_, i) => i), inst.rand);
    mem.i ??= 0;
    while (mem.i < mem.order.length) {
      const s = inst.run(node.children[mem.order[mem.i]]);
      if (s === RUNNING) return RUNNING;
      if (s === FAILURE) { mem.i = 0; mem.order = null; return FAILURE; }
      mem.i += 1;
    }
    mem.i = 0; mem.order = null;
    return SUCCESS;
  },
  halt(node, inst, mem, keep) { if (mem.order && mem.i < mem.order.length) inst.halt(node.children[mem.order[mem.i]], keep); if (!keep) { mem.i = 0; mem.order = null; } },
};

// Picks one child by weight (args.weights, default all 1) and runs it; the child just played gets its weight
// x args.repeatFactor (default 0.25) next time, so the same motion rarely comes twice in a row.
const Weighted = {
  type: 'Composite',
  tick(node, inst, mem) {
    if (mem.pick == null) {
      const w = node.children.map((_, i) => Number(node.args.weights?.[i] ?? 1) * (i === mem.last ? (node.args.repeatFactor ?? 0.25) : 1));
      mem.pick = weightedIndex(w, inst.rand);
    }
    const s = inst.run(node.children[mem.pick]);
    if (s !== RUNNING) { mem.last = mem.pick; mem.pick = null; }
    return s;
  },
  halt(node, inst, mem, keep) { if (mem.pick != null) inst.halt(node.children[mem.pick], keep); if (!keep) mem.pick = null; },
};

// args.count times (-1 = forever); a failing child ends it with failure unless args.ignoreFailure.
const Repeat = {
  type: 'Decorator',
  tick(node, inst, mem) {
    const n = node.args.count ?? -1;
    mem.k ??= 0;
    for (let guard = 0; guard < 50; guard += 1) {
      if (n >= 0 && mem.k >= n) { mem.k = 0; return SUCCESS; }
      const s = inst.run(node.children[0]);
      if (s === RUNNING) return RUNNING;
      if (s === FAILURE && !node.args.ignoreFailure) { mem.k = 0; return FAILURE; }
      mem.k += 1;
    }
    return RUNNING; // a child that finishes at once: go on next tick
  },
  halt(node, inst, mem, keep) { inst.halt(node.children[0], keep); if (!keep) mem.k = 0; },
};

// The middle of a job: repeats its child until a random time between args.minMin and args.maxMin minutes has passed,
// or the layer asks the job to wrap up (ctx.wrapUp(): a viewer's request waits, rain…). Then success, and the job's
// closing part runs. Calls ctx.onLoopEnd() so the next job can be chosen while the closing part plays.
const Loop = {
  type: 'Decorator',
  tick(node, inst, mem) {
    const ctx = inst.ctx;
    const now = ctx.now();
    if (mem.until == null) {
      const a = Number(node.args.minMin ?? 5); const b = Number(node.args.maxMin ?? a);
      mem.until = now + (a + (b - a) * inst.rand()) * 60e3;
    }
    for (let guard = 0; guard < 50; guard += 1) {
      if (mem.childRunning !== true && (now >= mem.until || ctx.wrapUp?.())) { mem.until = null; ctx.onLoopEnd?.(); return SUCCESS; }
      const s = inst.run(node.children[0]);
      if (s === RUNNING) { mem.childRunning = true; return RUNNING; }
      mem.childRunning = false;
    }
    return RUNNING;
  },
  halt(node, inst, mem, keep) { inst.halt(node.children[0], keep); if (!keep) { mem.until = null; mem.childRunning = false; } },
};

const Invert = { type: 'Decorator', tick(node, inst) { const s = inst.run(node.children[0]); return s === RUNNING ? s : s === SUCCESS ? FAILURE : SUCCESS; } };
const AlwaysSuccess = { type: 'Decorator', tick(node, inst) { const s = inst.run(node.children[0]); return s === RUNNING ? s : SUCCESS; } };
const AlwaysFailure = { type: 'Decorator', tick(node, inst) { const s = inst.run(node.children[0]); return s === RUNNING ? s : FAILURE; } };

// Runs the child only if args.sec have passed since it last finished (per tree instance), else failure.
const Cooldown = {
  type: 'Decorator',
  tick(node, inst, mem) {
    const now = inst.ctx.now();
    if (!mem.running && mem.last != null && now - mem.last < Number(node.args.sec || 0) * 1000) return FAILURE;
    const s = inst.run(node.children[0]);
    mem.running = s === RUNNING;
    if (s !== RUNNING) mem.last = now;
    return s;
  },
  halt(node, inst, mem, keep) { inst.halt(node.children[0], keep); mem.running = false; },
};

// Condition: success with probability args.p (0..1).
const Chance = { type: 'Condition', tick(node, inst) { return inst.rand() < Number(node.args.p ?? 0.5) ? SUCCESS : FAILURE; } };

// Waits args.sec seconds (keep it short: Nana should never stand still).
const Wait = {
  type: 'Action',
  tick(node, inst, mem) {
    const now = inst.ctx.now();
    mem.until ??= now + Number(node.args.sec || 1) * 1000;
    if (now < mem.until) return RUNNING;
    mem.until = null;
    return SUCCESS;
  },
};

const JustSuccess = { type: 'Action', tick: () => SUCCESS };
const JustFailure = { type: 'Action', tick: () => FAILURE };

// Runs another tree of the same set (args.tree) inside this instance (its nodes share this instance's memory).
const SubTree = {
  type: 'Action',
  tick(node, inst) {
    const t = inst.lib.get(node.args.tree);
    if (!t) throw new Error(`SubTree: no tree "${node.args.tree}"`);
    return inst.run(t.root);
  },
  halt(node, inst, mem, keep) { const t = inst.lib.get(node.args.tree); if (t) inst.halt(t.root, keep); },
};

export const CORE_NODES = { Sequence, Selector, Priority: Selector, Parallel, Shuffle, Weighted, Repeat, Loop, Invert, AlwaysSuccess, AlwaysFailure, Cooldown, Chance, Wait, JustSuccess, JustFailure, SubTree };

// ---------- an instance ----------

export class BTree {
  // tree: parsed tree data; nodes: name -> kind; ctx: what the leaves use (now(), the layer…); lib: Map name -> tree
  constructor(tree, { nodes, ctx, lib = new Map(), rand = Math.random }) {
    this.tree = tree;
    this.nodes = nodes;
    this.ctx = ctx;
    this.lib = lib;
    this.rand = rand;
    this.mem = new Map(); // node id -> memory
    this.path = [];       // ids ticked this tick (for logs / tests)
    this.ticks = 0;
  }

  memOf(node) { let m = this.mem.get(node.id); if (!m) { m = {}; this.mem.set(node.id, m); } return m; }

  kind(node) {
    const k = this.nodes[node.name];
    if (!k) throw new Error(`${this.tree.name}: unknown node "${node.name}" (${node.id})`);
    return k;
  }

  run(node) {
    this.path.push(node.id);
    const mem = this.memOf(node);
    const s = this.kind(node).tick(node, this, mem);
    mem.status = s;
    return s;
  }

  // Stops a running branch. keep = suspend (composites keep their place, leaves reset).
  halt(node, keep = false) {
    const mem = this.mem.get(node.id);
    if (!mem || mem.status !== RUNNING) return;
    const k = this.kind(node);
    if (k.halt) k.halt(node, this, mem, keep);
    else if (k.type === 'Composite' || k.type === 'Decorator') {
      const i = mem.order ? mem.order[mem.i] : mem.i ?? 0;
      const c = kids(node)[k.type === 'Decorator' ? 0 : i];
      if (c) this.halt(c, keep);
      if (!keep) { mem.i = 0; mem.order = null; }
    } else {
      for (const key of Object.keys(mem)) if (key !== 'last') delete mem[key];
    }
    mem.status = keep && (k.type === 'Composite' || k.type === 'Decorator') ? RUNNING : null;
  }

  tick() {
    this.path = [];
    this.ticks += 1;
    return this.run(this.tree.root);
  }

  suspend() { this.halt(this.tree.root, true); }

  reset() { this.halt(this.tree.root, false); this.mem.clear(); }
}

// ---------- helpers ----------

export function shuffle(arr, rand = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function weightedIndex(w, rand = Math.random) {
  const sum = w.reduce((s, x) => s + Math.max(0, x), 0);
  if (sum <= 0) return 0;
  let r = rand() * sum;
  for (let i = 0; i < w.length; i += 1) { r -= Math.max(0, w[i]); if (r < 0) return i; }
  return w.length - 1;
}

// Every node of a tree (for checks: unknown nodes, acts, spots).
export function walk(node, fn) { fn(node); for (const c of node.children) walk(c, fn); }
