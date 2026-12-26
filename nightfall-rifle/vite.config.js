import { defineConfig } from 'vite';

// `base: './'` lets the build run from any folder; the sounds are written into the script, so a build is only four files.
export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/shots/**', '**/dist/**', '**/media/**'] } },
  build: { target: 'esnext', assetsInlineLimit: 4e6, chunkSizeWarningLimit: 4000 },
});
