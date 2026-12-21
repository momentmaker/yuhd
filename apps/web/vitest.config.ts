import { svelte } from '@sveltejs/vite-plugin-svelte';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __ENGINE_WORKER_URL__: JSON.stringify('/engine/test-worker.js') },
  test: {
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: [
            'src/**/*.test.ts',
            'worker/**/*.test.ts',
            'scripts/**/*.test.ts',
            'integrations/**/*.test.ts',
            'lighthouse/**/*.test.ts',
          ],
          exclude: ['src/**/*.browser.test.ts', 'src/**/*.speed.test.ts'],
        },
      },
      {
        // Speed tests time real work, so the test script runs this project alone, after the others (see package.json).
        test: {
          name: 'speed',
          environment: 'node',
          include: ['src/**/*.speed.test.ts'],
        },
      },
      {
        plugins: [svelte()],
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'webkit' }],
          },
        },
      },
    ],
  },
});
