import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { STAND_IN_PORT } from './e2e/free-stand-ins';

// A port of our own: a shared :3000 has been taken by a sibling app before and silently served the wrong site.
const PORT = 4417;
/** The site again with free readings on, against local stand-ins (free-reading spec §9); e2e/free.spec.ts runs here. */
export const FREE_PORT = 4418;
const STAND_INS = `http://127.0.0.1:${STAND_IN_PORT}`;
// Each run starts with an empty ledger; the workers that load this file again keep the runner's.
process.env['YUHD_FREE_STATE'] ??= mkdtempSync(join(tmpdir(), 'yuhd-free-e2e-'));
const FREE_VARS: Record<string, string> = {
  FREE_ENABLED: 'true',
  // One slot a minute, so one is open at almost any time a run starts.
  FREE_PER_DAY: '1440',
  // Cloudflare's always-passing test site key; the page's Turnstile is a stand-in too.
  TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  // Claude writes every free reading here, whatever models wrangler.jsonc names, and no request leaves the machine.
  FREE_ANTHROPIC_MODEL: 'claude-opus-5-5',
  FREE_OPENAI_MODEL: '',
  ANTHROPIC_BASE: `${STAND_INS}/anthropic`,
  OPENAI_BASE: `${STAND_INS}/openai`,
  RESEND_BASE: STAND_INS,
  TURNSTILE_BASE: STAND_INS,
  ANTHROPIC_API_KEY: 'sk-ant-e2e',
  OPENAI_API_KEY: 'sk-openai-e2e',
  TURNSTILE_SECRET: 'turnstile-e2e',
  RESEND_API_KEY: 're_e2e',
  FREE_TOKEN_SECRET: 'token-e2e',
  FREE_EMAIL_PEPPER: 'pepper-e2e',
};
const freeVars = Object.entries(FREE_VARS)
  .map(([name, value]) => `--var ${name}:${value}`)
  .join(' ');

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env['CI'] ? 1 : 0,
  globalTeardown: './e2e/free-teardown.ts',
  // The keyboard test types a date in the order en-US date inputs expect.
  use: { baseURL: `http://localhost:${PORT}`, locale: 'en-US' },
  webServer: [
    {
      // Free readings off here, as wrangler.jsonc turns them on for the live site and this server has no secrets.
      command: `pnpm exec wrangler dev --port ${PORT} --ip 127.0.0.1 --var FREE_ENABLED:false`,
      url: `http://localhost:${PORT}/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    { command: 'node e2e/free-stand-ins.ts', url: `${STAND_INS}/`, reuseExistingServer: false, timeout: 30_000 },
    {
      command: `pnpm exec wrangler dev --port ${FREE_PORT} --ip 127.0.0.1 --inspector-port 9341 --persist-to ${process.env['YUHD_FREE_STATE']} ${freeVars}`,
      url: `http://localhost:${FREE_PORT}/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'phone-chromium', use: { ...devices['Pixel 7'] } },
  ],
});
