import { defineConfig } from 'vite';

export default defineConfig({
  root: 'bench',
  define: { __YUHD_ENGINE_COMMIT__: JSON.stringify('bench') },
  worker: { format: 'es' },
  build: { outDir: '../dist/bench', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 },
  preview: { port: 4317, strictPort: true },
});
