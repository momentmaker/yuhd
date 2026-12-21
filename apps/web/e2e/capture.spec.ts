import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { SEED_ID, seedProfile } from './helpers';

const REVIEW = new URL('../../../.impeccable/review/', import.meta.url);

/** Captures for the Impeccable finish review: run with CAPTURE=1 on desktop-chromium and phone-chromium. */
test('finish-review captures of the chart page, settled', async ({ page }, info) => {
  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
  mkdirSync(fileURLToPath(REVIEW), { recursive: true });
  await seedProfile(page);
  await page.goto(`/chart?still#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });
  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, REVIEW)), fullPage: true });
  await page.screenshot({ path: fileURLToPath(new URL(`${name}-first-viewport.png`, REVIEW)) });
});
