// Writes brain/trees/nana-nodes.b3-setting: the node list the Behavior3 Editor reads (the library's core nodes and
// Nana's nodes, with their arguments and docs), straight from the running context. Run after changing src/bt/nodes.js.
import fs from 'node:fs';
import path from 'node:path';
import { BRAIN_DIR } from '../src/config.js';
import { NanaContext } from '../src/bt/context.js';

const ctx = new NanaContext(new Map());
const defs = Object.values(ctx.nodeDefs).sort((a, b) => `${a.group}${a.name}`.localeCompare(`${b.group}${b.name}`));
fs.writeFileSync(path.join(BRAIN_DIR, 'trees', 'nana-nodes.b3-setting'), JSON.stringify(defs, null, 2) + '\n');
console.log(`${defs.length} node definitions (${defs.filter((d) => d.group.includes('Nana')).length} of Nana)`);
