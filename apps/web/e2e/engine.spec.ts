import { expect } from '@playwright/test';
import { cspTest } from './helpers';

cspTest(
  'the engine starts under the real headers, with no CSP violation in the page or its worker',
  async ({ page, cspViolations }) => {
    await page.goto('/engine-check');
    await expect(page.locator('[data-engine-status]')).toHaveAttribute('data-state', 'ready', { timeout: 45_000 });
    await expect(page.locator('[data-engine-status]')).toContainText('Swiss Ephemeris 2.10.04');
    expect(cspViolations).toEqual([]);
  },
);
