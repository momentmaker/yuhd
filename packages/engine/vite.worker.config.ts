import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

function engineCommit(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'local';
  }
}

export default defineConfig({
  base: './',
  define: { __YUHD_ENGINE_COMMIT__: JSON.stringify(engineCommit()) },
  build: {
    outDir: 'dist/worker',
    emptyOutDir: true,
    manifest: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: { worker: 'src/worker/worker.ts' },
      output: { format: 'es', entryFileNames: '[name]-[hash].js', assetFileNames: '[name]-[hash][extname]' },
    },
  },
});
