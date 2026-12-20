// Writes stage/data/perform.json (the donation ops' lists the brain reads) from the code: node app/scripts/perform-list.mjs
import fs from 'node:fs';
import { performList } from '../src/perform-ops.js';
const out = new URL('../../stage/data/perform.json', import.meta.url);
fs.writeFileSync(out, `${JSON.stringify(performList(), null, 1)}\n`);
console.log(out.pathname);
