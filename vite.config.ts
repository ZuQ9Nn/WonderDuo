import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths so the build works on GitHub Pages sub-paths and itch.io
  base: './',
  server: {  host: '0.0.0.0', port: 5173 },
  build: { chunkSizeWarningLimit: 1500 }, // Phaser itself is ~1.3 MB
  test: {
    include: ['tests/**/*.test.ts'], // never pick up reference/
  },
});
