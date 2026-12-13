import { defineConfig } from 'vite';

export default defineConfig({
  root: './src',
  base: './',
  build: {
    // Keep the small portfolio illustrations in the HTML across Pages deployments.
    assetsInlineLimit: (path, content) =>
      path.endsWith('.webp') && content.length < 96 * 1024 ? true : undefined,
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    open: true,
  },
});
