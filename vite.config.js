import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: here,
  resolve: {
    alias: {
      '@zoo': '/home/kiennd/Xhouse_proj/ZooOnline/client/src',
      '@shared': '/home/kiennd/Xhouse_proj/ZooOnline/shared',
    },
    // The game's vite prefers .ts, and shared/config.js is a CJS re-export of config.ts.
    extensions: ['.ts', '.mjs', '.js', '.json'],
  },
  server: { host: '127.0.0.1', port: 5199, strictPort: true },
});
