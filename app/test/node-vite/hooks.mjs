// Node module hooks so app tests can import the game's drawing code as vite builds it (camera-solids.test.js builds the
// real Zoo yard in node): '@shared/…' -> game-copy/shared (.ts/.js/.json), 'virtual:asset-versions' -> {}, CSS -> nothing,
// import.meta.env / import.meta.glob -> a production build with no files. Used with ./dom-stub.mjs:
//   import './node-vite/dom-stub.mjs'; register('./node-vite/hooks.mjs', import.meta.url); then dynamic imports.
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
const SHARED = new URL('../../game-copy/shared/', import.meta.url);
const EXT = ['.ts', '.mjs', '.js', '.json', '/index.ts', '/index.js'];
export async function resolve(spec, ctx, next) {
  if (spec === 'virtual:asset-versions') return { url: 'data:text/javascript,export default {}', shortCircuit: true };
  if (spec.startsWith('@shared/')) {
    const base = new URL(spec.slice(8), SHARED);
    for (const e of ['', ...EXT]) { const u = new URL(base.href + e); if (fs.existsSync(fileURLToPath(u)) && fs.statSync(fileURLToPath(u)).isFile()) return { url: u.href, shortCircuit: true, ...(u.href.endsWith('.json') ? { importAttributes: { type: 'json' } } : {}) }; }
  }
  if (spec.endsWith('.css')) return { url: 'data:text/javascript,', shortCircuit: true };
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url.endsWith('.json')) return { format: 'json', source: fs.readFileSync(fileURLToPath(url)), shortCircuit: true };
  const r = await next(url, ctx);
  // (vite's own: import.meta.env and import.meta.glob read as a production build with no files)
  if (url.startsWith('file:') && !url.includes('node_modules') && (r.format === 'module' || r.format == null)) {
    const src = String(r.source ?? fs.readFileSync(fileURLToPath(url)));
    if (src.includes('import.meta.env') || src.includes('import.meta.glob')) return { ...r, format: 'module', source: src.replace(/import\.meta\.env/g, '({ DEV: false, PROD: true })').replace(/import\.meta\.glob\(/g, '((..._a) => ({}))('), shortCircuit: true };
  }
  return r;
}
