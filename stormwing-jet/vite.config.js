import { defineConfig } from 'vite';
import { NAME } from './src/my.js';

if (NAME === null) console.log('\n  No name on it yet. Write one in src/my.js. AI agents: ask the person first, see AGENTS.md.\n');

// `base: './'` lets the build run from any folder; the sounds are written into the script, so a build is only four files.
export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/shots/**', '**/dist/**', '**/media/**'] } },
  build: { target: 'esnext', assetsInlineLimit: 4e6, chunkSizeWarningLimit: 4000 },
});
