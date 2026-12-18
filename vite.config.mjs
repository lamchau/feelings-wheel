import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const source = new URL('./src/', import.meta.url);

export default defineConfig({
  root: fileURLToPath(source),
  base: './',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: ['index.html', 'instructions.html'].map((page) => fileURLToPath(new URL(page, source))),
    },
  },
  server: {
    port: 4173,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/*.pdf'] },
  },
});
