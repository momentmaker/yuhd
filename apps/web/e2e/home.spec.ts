import { expect, test } from '@playwright/test';
import { enterBirth, savedOnDevice } from './helpers';

const KYOTO = { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ };

test('the landing page never loads the engine', async ({ page }) => {
  const engine: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/engine/')) engine.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.waitForLoadState('networkidle');
  expect(engine).toEqual([]);
});

test('a confirmed birth is kept and comes back after a reload', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  await page.reload();
  const saved = await savedOnDevice(page);
  expect(saved.profileIds).toHaveLength(1);
});

test('the keyboard alone fills and confirms the form', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'keyboard run on desktop');
  await page.goto('/');
  await page.locator('#born-date').focus();
  await page.keyboard.type('12301990');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1049P');
  await page.keyboard.press('Tab');
  await page.keyboard.type('kyoto');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('read as UTC+9 (Japan Standard Time).')).toBeVisible();
});

test("the footer's license and source sentences are apart", async ({ page }) => {
  await page.goto('/gone');
  await expect(page.getByRole('contentinfo')).toContainText(/AGPL-3\.0\. (This site runs commit|Read the source)/);
});
