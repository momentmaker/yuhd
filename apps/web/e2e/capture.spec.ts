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
  const file = (shot: string): string => fileURLToPath(new URL(`${name}-${shot}`, folder));
  // Each state is shot from the document's top: the sky band is fixed, so a scrolled full-page shot paints it mid-page.
  const shoot = async (state: string): Promise<void> => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: file(`${state}.png`), fullPage: true });
    await page.screenshot({ path: file(`${state}-first-viewport.png`) });
  };
  await seedProfile(page);
  await seedReading(page, keptSeed());
  await page.goto(`/reading?still#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'The Deer Who Builds a House' })).toBeVisible();
  // The band, the constellation and the threads wait for the birth sky, which the engine places after the page opens.
  await expect(page.getByText(/^Its constellation: \d+ of \d+ stars? so far$/)).toBeVisible({ timeout: 60_000 });
  // A mark that cites a body, so its thread runs up to the band (a center or a type has no body to reach).
  await page
    .getByRole('button', { name: /^Jyotish: Moon/ })
    .first()
    .click();
  await expect(page.locator('[data-reading-thread]').first()).toBeAttached();
  await expect
    .poll(() =>
      page
        .getByRole('note')
        .evaluate((note) => [note, ...note.querySelectorAll('*')].every((n) => getComputedStyle(n).opacity === '1')),
    )
    .toBe(true);
  await shoot('reading-note');
  // The thread's whole run, from the open mark up to its body on the band.
  await page.locator('.pt[aria-expanded="true"]').first().scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.screenshot({ path: file('reading-note-mark-viewport.png') });
  // The last page, where the constellation is complete.
  await page.getByRole('button', { name: 'Then and now' }).first().click();
  await expect(page.getByText('Its constellation, complete')).toBeVisible();
  await shoot('then-and-now');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.keepsake svg').first()).toBeVisible();
  await shoot('keepsake');
  // How it prints: A4 with the keepsake's own page margins, which print emulation on a screen doesn't apply.
  if (name === 'desktop') await page.pdf({ path: file('keepsake.pdf'), format: 'A4' });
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
  await page.getByText(/^3 citations/).scrollIntoViewIfNeeded();
  await page.screenshot({ path: file('paste-back-result-viewport.png') });
  // The chart page's navigation with its Reading link, at the narrowest phone width the site designs for.
  if (name === 'mobile') {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/chart?still#${SEED_ID}`);
    await expect(page.getByRole('link', { name: 'Reading', exact: true })).toBeVisible();
    await page.screenshot({ path: file('chart-nav-390.png'), clip: { x: 0, y: 0, width: 390, height: 160 } });
  }
});
