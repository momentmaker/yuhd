import { expect, test } from '@playwright/test';
import { enterBirth } from './helpers';

test('saved profiles open offline', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'service workers are checked in Chromium');
  await enterBirth(page, { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  await page.goto('/profiles');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your profiles' })).toBeVisible();
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();

  await page.goto('/gone');
  await expect(page.getByRole('heading', { name: 'One sky, three readings.' })).toBeVisible();
  await context.setOffline(false);
});
