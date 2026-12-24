import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// The Saints & Sages pages (spec §8): the index, a master's page with and without script, and what neither may do.

test('the index lists the masters oldest first, each opening his reading, and closes on the undated', async ({
  page,
}) => {
  await page.goto('/saints-and-sages?still');
  const links = page.locator('.entry a');
  await expect(links).toHaveCount(3);
  expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual([
    '/saints-and-sages/lahiri-mahasaya',
    '/saints-and-sages/sri-yukteswar',
    '/saints-and-sages/yogananda',
  ]);
  await expect(page.locator('.entry .birth-sky')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Also in the series' })).toBeVisible();
});

test('a master’s reading is in the page itself, for a browser that runs no script', async ({ browser, baseURL }) => {
  // #given a browser with script turned off
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  // #when Yogananda's page opens
  await page.goto(`${baseURL}/saints-and-sages/yogananda`);
  // #then the book, which can't turn, gives way to his reading as plain text
  const plain = page.locator('article.plain');
  await expect(page.locator('.island')).toBeHidden();
  await expect(plain.getByRole('heading', { level: 1, name: 'The Water That Learned Its Shape' })).toBeVisible();
  await expect(plain.getByText(/He was a man of depth before he was a man of display\./)).toBeVisible();
  await expect(plain.getByRole('heading', { level: 2, name: 'Purpose' })).toBeVisible();
  const gaps = await plain
    .locator('section p')
    .evaluateAll((ps) => ps.slice(0, 4).map((p) => Number.parseFloat(getComputedStyle(p).marginBottom)));
  expect(gaps.every((gap) => gap >= 12)).toBe(true);
  await expect(plain.getByText(/Claude Opus 5\.5 wrote this reading blind from his charts/)).toBeVisible();
  await page.goto(`${baseURL}/saints-and-sages/lahiri-mahasaya`);
  await expect(plain.getByText(/Ghurni isn't in the place list/)).toBeVisible();
  await context.close();
});

test('a master’s page turns as a book and keeps nothing in the visitor’s browser', async ({ page }) => {
  await page.goto('/saints-and-sages/sri-yukteswar?still');
  await expect(page.getByRole('heading', { level: 1, name: "A Steady Flame in a Ram's Season" })).toBeVisible();
  // The server-rendered book shows before it can turn: Astro drops an island's ssr attribute once it has hydrated.
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
  await page.getByRole('button', { name: /^On to / }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'His gifts' })).toBeVisible();
  const kept = await page.evaluate(async () => ({
    local: localStorage.length,
    databases: (await indexedDB.databases()).map((d) => d.name),
  }));
  expect(kept).toEqual({ local: 0, databases: [] });
});

test('the index and a master’s page pass axe', async ({ page }) => {
  await page.goto('/saints-and-sages?still');
  await expect(page.locator('.entry .birth-sky')).toHaveCount(3);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/saints-and-sages/lahiri-mahasaya?still');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('every page’s footer leads to the index, and the sitemap lists it and each master', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('footer').getByRole('link', { name: 'Saints & Sages' })).toHaveAttribute(
    'href',
    '/saints-and-sages',
  );
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of [
    'saints-and-sages',
    'saints-and-sages/lahiri-mahasaya',
    'saints-and-sages/sri-yukteswar',
    'saints-and-sages/yogananda',
  ]) {
    expect(sitemap).toContain(`<loc>https://yuhd.com/${path}</loc>`);
  }
});
