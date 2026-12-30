import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // Ein einziges Bundle, damit scripts/offline.mjs daraus eine einzelne HTML-Datei machen kann.
    rolldownOptions: { output: { codeSplitting: false } },
    assetsInlineLimit: 100000,
    chunkSizeWarningLimit: 6000,
  },
});
