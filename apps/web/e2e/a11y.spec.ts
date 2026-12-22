import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { readingOf } from '../src/lib/reading/testing';
import { ROUGH_ID, SEED_ID, seedProfile, seedReading, seedRoughProfile, UNCHARTED_SEED_ID } from './helpers';

async function seriousProblems(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.length} nodes`);
}

for (const path of ['/', '/gone', '/no-such-page', '/engine-check']) {
  test(`no serious accessibility problems on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await seriousProblems(page)).toEqual([]);
  });
}

test('the landing page headings run in order, with no level skipped', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const results = await new AxeBuilder({ page }).withRules(['heading-order']).analyze();
  expect(results.violations.flatMap((v) => v.nodes.map((node) => node.html))).toEqual([]);
});

test('no serious accessibility problems on /profiles with a profile in it', async ({ page }) => {
  await seedProfile(page);
  await page.goto('/profiles');
  await expect(page.getByLabel('Name of Tokyo test')).toBeVisible();
  expect(await seriousProblems(page)).toEqual([]);
});

test('no serious accessibility problems on /chart', async ({ page }) => {
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });
  expect(await seriousProblems(page)).toEqual([]);
});

test('no serious accessibility problems on /chart when the chart engine fails', async ({ page }) => {
  await page.context().route('**/engine/**', (route) => route.abort());
  await seedProfile(page, { chart: false });
  await page.goto(`/chart#${UNCHARTED_SEED_ID}`);
  await expect(page.getByRole('heading', { name: "Your charts couldn't be worked out." })).toBeVisible({
    timeout: 60_000,
  });
  expect(await seriousProblems(page)).toEqual([]);
});

test('no serious accessibility problems on /chart when the chart is not on this device', async ({ page }) => {
  await page.goto('/chart#00000000-0000-4000-8000-0000000000ff');
  await expect(page.getByRole('heading', { name: "We couldn't find that chart on this device." })).toBeVisible();
  expect(await seriousProblems(page)).toEqual([]);
});

test('no serious accessibility problems on /chart for a birth time known only as a window', async ({ page }) => {
  await seedRoughProfile(page);
  await page.goto(`/chart#${ROUGH_ID}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });
  expect(await seriousProblems(page)).toEqual([]);
});

test('no serious accessibility problems on /chart with the conventions open', async ({ page }) => {
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });
  await page.getByText('Conventions', { exact: true }).click();
  await expect(page.getByText('Julian year (365.25 days)')).toBeVisible();
  expect(await seriousProblems(page)).toEqual([]);
});

test('no serious accessibility problems on /reading, on its menu and on a reading with a note open', async ({
  page,
}) => {
  await seedProfile(page);
  await seedReading(
    page,
    readingOf({
      profileId: SEED_ID,
      text: '# For you\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧.',
      ids: ['hd:type:manifestor'],
      prompt: null,
      request: null,
    }),
  );
  await page.goto(`/reading#${SEED_ID}`);
  await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
  await expect(page.getByRole('note')).toBeVisible();
  expect(await seriousProblems(page)).toEqual([]);
  await page.getByRole('button', { name: 'A new reading' }).click();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
  expect(await seriousProblems(page)).toEqual([]);
});
