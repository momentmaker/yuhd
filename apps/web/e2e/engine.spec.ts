import { expect, test } from '@playwright/test';

test('the engine starts under the real headers', async ({ page }) => {
  await page.goto('/engine-check');
  await expect(page.locator('[data-engine-status]')).toHaveAttribute('data-state', 'ready', { timeout: 45_000 });
  await expect(page.locator('[data-engine-status]')).toContainText('Swiss Ephemeris 2.10.04');
});
