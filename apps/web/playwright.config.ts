import { defineConfig, devices } from '@playwright/test';

// A port of our own: a shared :3000 has been taken by a sibling app before and silently served the wrong site.
const PORT = 4417;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env['CI'] ? 1 : 0,
  // The keyboard test types a date in the order en-US date inputs expect.
  use: { baseURL: `http://localhost:${PORT}`, locale: 'en-US' },
  webServer: {
    command: `pnpm exec wrangler dev --port ${PORT} --ip 127.0.0.1`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'phone-chromium', use: { ...devices['Pixel 7'] } },
  ],
});
