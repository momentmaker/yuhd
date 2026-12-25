import { readdirSync, readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const DATA = new URL('../src/data/saints-and-sages/', import.meta.url);
/** Every master with a kept reading, oldest birth first, as the data folder holds them: no slugs named (spec §9). */
const MASTERS = readdirSync(DATA)
  .filter((file) => file.endsWith('.reading.md'))
  .map((file) => file.replace('.reading.md', ''))
  .map((slug) => ({ slug, born: JSON.parse(readFileSync(new URL(`${slug}.json`, DATA), 'utf8')).born.date as string }))
  .sort((a, b) => a.born.localeCompare(b.born))
  .map((master) => master.slug);

// The Saints & Sages pages (spec §8): the index, a master's page with and without script, and what neither may do.

test('the index lists the masters oldest first, each opening his reading, and closes on the undated', async ({
  page,
}) => {
  await page.goto('/saints-and-sages?still');
  const links = page.locator('.entry a');
  await expect(links).toHaveCount(MASTERS.length);
  expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual(
    MASTERS.map((slug) => `/saints-and-sages/${slug}`),
  );
  await expect(page.locator('.entry .birth-sky')).toHaveCount(MASTERS.length);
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

test.describe('as the page loads its script', () => {
  // A service worker could hand over the script the test holds back, so this test keeps them out.
  test.use({ serviceWorkers: 'block' });

  test('a master’s first figure waits unseen for the page’s script, then gathers, rather than showing and vanishing', async ({
    page,
  }) => {
    // #given the page's script held back until one moment, as on a slow phone (each file waiting for it, not in turn)
    const release = Date.now() + 1500;
    await page.route('**/_astro/*.js', async (route) => {
      await new Promise((done) => setTimeout(done, Math.max(0, release - Date.now())));
      await route.continue();
    });
    await page.goto('/saints-and-sages/yogananda', { waitUntil: 'commit' });
    await expect(page.getByRole('heading', { level: 1, name: 'The Water That Learned Its Shape' })).toBeVisible();
    // #then, before it hydrates, the figure is not shown
    const before = await page.evaluate(() => ({
      hydrated: document.querySelectorAll('astro-island[ssr]').length === 0,
      shown: getComputedStyle(document.querySelector('.island .gather .figure') as Element).opacity,
    }));
    expect(before).toEqual({ hydrated: false, shown: '0' });
    // #when it has hydrated, the figure gathers in
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
    await expect
      .poll(
        async () =>
          page
            .locator('.island .gather .figure')
            .first()
            .evaluate((f) => getComputedStyle(f).opacity),
        { timeout: 5000 },
      )
      .toBe('1');
  });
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
  for (const path of ['saints-and-sages', ...MASTERS.map((slug) => `saints-and-sages/${slug}`)]) {
    expect(sitemap).toContain(`<loc>https://yuhd.com/${path}</loc>`);
  }
});

test('a shared link shows the page’s own card: his for a master, all of them for the index, the site’s elsewhere', async ({
  request,
}) => {
  const cardOf = async (path: string): Promise<string | undefined> =>
    /<meta property="og:image" content="([^"]+)"/.exec(await (await request.get(path)).text())?.[1];
  const cards = [await cardOf('/saints-and-sages/yogananda'), await cardOf('/saints-and-sages'), await cardOf('/')];
  expect(cards).toEqual([
    'https://yuhd.com/og/yogananda.png',
    'https://yuhd.com/og/saints-and-sages.png',
    'https://yuhd.com/og.png',
  ]);
  const served = await Promise.all(cards.map((card) => request.get(new URL(card as string).pathname)));
  expect(served.map((response) => response.headers()['content-type'])).toEqual(['image/png', 'image/png', 'image/png']);
});
