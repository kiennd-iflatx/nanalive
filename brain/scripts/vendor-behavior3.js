// Rebuilds brain/vendor/behavior3.mjs from the npm package `behavior3` (devDependency; github.com/codetypess/behavior3-ts,
// MIT): the runtime of the Behavior3 Editor's tree files. The package ships TC39 decorators (`@registerNode`), which
// Node 22 cannot parse yet, so esbuild lowers them once here; the brain imports the built file (no build step at run).
// Usage (after `npm run brain:install`): node brain/scripts/vendor-behavior3.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const BRAIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkgDir = path.join(BRAIN, 'node_modules', 'behavior3');
const { version } = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
const out = path.join(BRAIN, 'vendor', 'behavior3.mjs');
await build({
  entryPoints: [path.join(pkgDir, 'dist', 'index.mjs')], outfile: out, format: 'esm', platform: 'node', target: 'node20',
  bundle: false, legalComments: 'inline',
  banner: { js: `// behavior3 ${version} (github.com/codetypess/behavior3-ts, MIT, see behavior3.LICENSE), decorators lowered by esbuild for Node.\n// Built by brain/scripts/vendor-behavior3.js; do not edit by hand.` },
});
fs.copyFileSync(path.join(pkgDir, 'LICENSE'), path.join(BRAIN, 'vendor', 'behavior3.LICENSE'));
console.log(`vendor/behavior3.mjs <- behavior3 ${version}`);
