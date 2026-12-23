import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { seedReading as keptSeed } from '../lighthouse/seed-device';
import { SEED_ID, seedProfile, seedReading } from './helpers';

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

/** The reading page's states for its finish review (spec 3b §3), each at a desktop's and a phone's width. */
test('finish-review captures of the reading page: menu, a kept reading with a note open, paste-back, keepsake', async ({
  page,
}, info) => {
  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
  const folder = new URL('reading/', REVIEW);
  mkdirSync(fileURLToPath(folder), { recursive: true });
  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
  const shoot = async (state: string): Promise<void> => {
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}.png`, folder)), fullPage: true });
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${state}-first-viewport.png`, folder)) });
  };
  await seedProfile(page);
  await seedReading(page, keptSeed());
  await page.goto(`/reading?still#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
  await page
    .getByRole('button', { name: /^Human Design: / })
    .first()
    .click();
  await expect(page.getByRole('note')).toBeVisible();
  await shoot('reading-note');
  await page.emulateMedia({ media: 'print' });
  await shoot('keepsake');
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'A new reading' }).click();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
  await page.getByRole('button', { name: /^Your gifts/ }).click();
  await shoot('menu');
  await page
    .getByRole('textbox', { name: 'The reading, pasted' })
    .fill(
      '# For you\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧, nor this ⟦??⟧.',
    );
  await page.getByRole('button', { name: 'Check it' }).click();
  await expect(page.getByText(/^3 citations/)).toBeVisible();
  await shoot('paste-back');
});
