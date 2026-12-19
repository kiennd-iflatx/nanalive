// The Behavior3 context of Nana: the library's core nodes + Nana's nodes (src/bt/nodes.js), and the tree files of
// brain/trees/ (Behavior3 Editor format: { version, name, desc, group, root: { id, name, args, children, conditions } }).
// Trees are built once and shared; each job, request or reaction gets its own Tree (state) in the layer.
import fs from 'node:fs';
import path from 'node:path';
import { Context, Tree } from '../../vendor/behavior3.mjs';
import { NANA_NODES } from './nodes.js';

export function readTreeDir(dir) {
  const out = new Map();
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (!data || !data.root) throw new Error(`${f}: not a Behavior3 tree (no root)`);
    out.set(f.replace(/\.json$/, ''), data);
  }
  return out;
}

export class NanaContext extends Context {
  // data: Map name -> tree JSON
  constructor(data, { now = () => Date.now() } = {}) {
    super();
    this.data = data;
    this.nowFn = now;
    for (const cls of NANA_NODES) this.registerNode(cls);
    for (const name of data.keys()) this.build(name); // every tree is built (and checked by the library) at start
  }

  build(name) {
    if (!this.trees[name]) {
      const d = this.data.get(name);
      if (!d) throw new Error(`no tree "${name}"`);
      this.trees[name] = this._createTree(structuredClone(d));
    }
    return this.trees[name];
  }

  loadTree(name) { return Promise.resolve(this.build(name)); }

  instance(name, owner) {
    const t = new Tree(this, owner, name);
    if (!t.ready) throw new Error(`tree "${name}" is not ready${t.loadError ? `: ${t.loadError.message}` : ''}`);
    return t;
  }
}
