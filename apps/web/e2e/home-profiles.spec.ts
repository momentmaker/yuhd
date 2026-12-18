import { expect, test } from '@playwright/test';
import { enterBirth, savedOnDevice } from './helpers';

const KYOTO = { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ };
const KYOTO_TIME = '10:49 PM, read as UTC+9 (Japan Standard Time).';

test('editing birth details rewrites the same profile', async ({ page }) => {
  await enterBirth(page, { ...KYOTO, sex: 'female' });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.locator('[data-kept-row]').getByRole('link', { name: 'Your profiles' }).click();
  await page.getByRole('link', { name: 'Edit birth details' }).click();

  await expect(page.locator('#born-date')).toHaveValue('1990-12-30');
  await expect(page.locator('#born-time')).toHaveValue('22:49');
  await expect(page.locator('#born-place')).toHaveValue(/^Kyoto/);
  await expect(page.getByRole('radio', { name: 'female', exact: true })).toBeChecked();

  await page.locator('#born-time').fill('06:15');
  await page.getByRole('button', { name: 'Read my sky' }).click();
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();

  await page.goto('/profiles');
  await expect(page.getByLabel(/^Name of /)).toHaveCount(1);
  await expect(page.getByText('6:15 AM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
});

test('"Forget it" on the home page removes the kept birth', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();

  await page.getByRole('button', { name: 'Forget it' }).click();
  await expect(page.getByText('Kept on this device.')).toBeHidden();
  expect(await savedOnDevice(page)).toEqual({ profileIds: [], activeProfile: null });
});

test('a window that cannot keep anything says so and hides the profiles link', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Storage is off in this window.', 'InvalidStateError');
    };
  });
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText("This window can't keep your sky. It's gone when you close it.")).toBeVisible();
  await expect(page.locator('[data-kept-row]').getByRole('link', { name: 'Your profiles' })).toBeHidden();
  await expect(page.locator('[data-for-you]')).toContainText('kept sky');
  await expect(page.locator('[data-for-you]').getByRole('link')).toHaveCount(0);
});

test('a reload brings back the kept profile as the active one', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();

  await page.reload();
  await expect(page.locator('[data-for-you]')).toContainText('kept sky');
  const saved = await savedOnDevice(page);
  expect(saved.profileIds).toHaveLength(1);
  expect(saved.activeProfile).toBe(saved.profileIds[0]);
});

test('after a reload, the kept-sky line links to the profiles', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();

  await page.reload();
  await expect(page.locator('[data-for-you]')).toHaveText(/\. Your profiles$/);
  await page.locator('[data-for-you]').getByRole('link', { name: 'Your profiles' }).click();

  await expect(page).toHaveURL(/\/profiles$/);
  await expect(page.getByRole('heading', { name: 'Your profiles' })).toBeVisible();
  await expect(page.getByText(KYOTO_TIME)).toBeVisible();
});

for (const path of ['/', '/profiles', '/gone', '/no-such-page', '/engine-check']) {
  test(`the footer of ${path} links to the profiles`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Your profiles' })).toHaveAttribute(
      'href',
      '/profiles',
    );
  });
}
