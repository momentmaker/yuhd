import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { enterBirth } from './helpers';

test('profiles: rename, export, delete, import, forget everything', async ({ page }) => {
  await enterBirth(page, { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.locator('[data-kept-row]').getByRole('link', { name: 'Your profiles' }).click();
  await expect(page.getByRole('heading', { name: 'Your profiles' })).toBeVisible();

  const name = page.getByLabel(/^Name of /);
  await name.fill('Kyoto test');
  await name.blur();
  await expect(page.getByRole('button', { name: 'Delete Kyoto test' })).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export all' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  const file = JSON.parse(readFileSync(path, 'utf8'));
  expect(file).toMatchObject({ format: 'yuhd', version: 1, profiles: [{ label: 'Kyoto test' }] });

  await page.getByRole('button', { name: 'Delete Kyoto test' }).click();
  await page.getByRole('button', { name: 'Yes, delete Kyoto test' }).click();
  await expect(page.getByText('No profiles on this device yet.')).toBeVisible();

  await page.getByLabel('Import a .yuhd file').setInputFiles(path);
  await expect(page.getByText('Imported 1 profile.')).toBeVisible();
  await expect(page.getByLabel('Name of Kyoto test')).toBeVisible();

  await page.getByRole('button', { name: 'Forget everything' }).click();
  await page.getByRole('button', { name: 'Yes, forget everything on this device' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Everything this site kept on this device is gone.')).toBeVisible();
});
