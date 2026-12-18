import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const include = ['test/**/*.test.ts'];

export default defineConfig({
  define: { __YUHD_ENGINE_COMMIT__: JSON.stringify('test') },
  test: {
    testTimeout: 120_000,
    projects: [
      { extends: true, test: { name: 'node', environment: 'node', include } },
      {
        extends: true,
        test: {
          name: 'browser',
          include,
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
