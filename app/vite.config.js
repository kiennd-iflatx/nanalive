// The live page's build. game-copy/ is the game's drawing code copied as it was (see game-copy/SOURCE.txt): its imports
// stay as they were, so @shared points at the copied shared/ and the game's one virtual module gets an empty table.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));

const assetVersions = () => ({
  name: 'asset-versions', enforce: 'pre',
  resolveId: (id) => (id === 'virtual:asset-versions' ? '\0virtual:asset-versions' : null),
  load: (id) => (id === '\0virtual:asset-versions' ? 'export default {};' : null),
});

export default defineConfig({
  root: here,
  base: '/',
  plugins: [assetVersions()],
  resolve: {
    alias: { '@shared': path.join(here, 'game-copy/shared') },
    extensions: ['.ts', '.mjs', '.js', '.json'], // (the game prefers .ts: shared/config.js is a CJS re-export of config.ts)
    dedupe: ['three'], // (../director is outside this folder: its three must be this one, never the parent's node_modules)
  },
  server: { host: '127.0.0.1', port: 5199, strictPort: true, fs: { allow: [path.join(here, '..')] } },
  build: {
    outDir: 'dist', emptyOutDir: true, target: 'es2022',
    rollupOptions: { input: { index: path.join(here, 'index.html'), lab: path.join(here, 'lab.html') } },
  },
});
