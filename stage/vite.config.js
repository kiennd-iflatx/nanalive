// The stage's pages: the character lab (part A), the home lab (part B).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: here,
  base: './',
  resolve: { dedupe: ['three'] },
  server: { host: '127.0.0.1', port: 5201, strictPort: true },
  build: {
    outDir: 'dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 1500, // (three itself is ~600 kB)
    rollupOptions: { input: { 'character-lab': path.join(here, 'character-lab.html'), 'home-lab': path.join(here, 'home-lab.html'), 'pets-lab': path.join(here, 'pets-lab.html'), 'beast-lab': path.join(here, 'beast-lab.html') } },
  },
});
