import { expect, test } from '@playwright/test';

const SAME_EVERYWHERE = 'the head is the same markup in every browser';

test('the home page names its canonical URL', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', SAME_EVERYWHERE);
  await page.goto('/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://yuhd.com/');
});

for (const path of ['/profiles', '/chart', '/reading', '/gone', '/no-such-page', '/engine-check']) {
  test(`${path} is kept out of search and names no canonical URL`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', SAME_EVERYWHERE);
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  });
}
