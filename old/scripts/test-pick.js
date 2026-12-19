// Test picker used by the pre-commit hook: runs the tests of the parts a commit touches.
// brain/** -> the brain tests (node:test). Other files have no tests yet.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const files = process.argv.slice(2);
if (!files.some((f) => f.startsWith('brain/') || f === 'package.json')) process.exit(0);
const dir = path.resolve('brain', 'test');
const tests = fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).map((f) => path.join(dir, f));
const r = spawnSync(process.execPath, ['--test', ...tests], { stdio: 'inherit', cwd: path.resolve('brain') });
process.exit(r.status ?? 1);
