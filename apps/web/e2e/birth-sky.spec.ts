import { expect, type Page, test } from '@playwright/test';

/** A fixed night over Kyoto, so "tonight" is the same sky in every run. */
const TONIGHT = '/?at=2026-12-24T12:00:00Z&place=Kyoto';

const asked = (page: Page) => page.locator('[data-asked]');
const readings = (page: Page) => page.getByRole('list', { name: 'Three readings of this moment' });

async function pickSydney(page: Page): Promise<void> {
  await page.locator('#born-place').fill('sydney');
  await page
    .getByRole('option', { name: /^Sydney, .*Australia/ })
    .first()
    .click();
}

test.describe('on a wide screen the page’s own sky answers', () => {
  test.beforeEach(({ page: _ }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'phones have a sky of their own at the form');
  });

  test('each answer takes the sky there, and tonight’s readings step aside', async ({ page }) => {
    await page.goto(TONIGHT);
    await expect(readings(page)).toBeVisible();
    await page.locator('#born-date').fill('1990-12-30');
    await expect(asked(page)).toHaveText(/30 Dec 1990, 21:00 · Kyoto/);
    await expect(readings(page)).toBeHidden();
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await expect(asked(page)).toHaveText(/30 Dec 1990, 22:49 · Sydney/);
  });

  test('a time that is not known is said to be about the middle of the day', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-how').selectOption('unknown');
    await expect(asked(page)).toHaveText(/30 Dec 1990, about 12:00 · Kyoto/);
  });

  test('a birth before time zones is shown on the birthplace’s own clock', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1850-03-14');
    await page.locator('#born-time').fill('06:30');
    await pickSydney(page);
    await expect(asked(page)).toHaveText(/14 Mar 1850, 06:30 · Sydney/);
  });

  test('Back to tonight is there from the first answer, and brings the readings and the ruler back', async ({
    page,
  }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.getByRole('button', { name: 'Back to tonight' }).click();
    await expect(readings(page)).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Move through time' })).toBeVisible();
    await expect(asked(page)).toBeHidden();
    await expect(page.locator('#born-date')).toHaveValue('1990-12-30');
  });

  test('confirming a birth the sky already shows arrives there without running the years back', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await expect(asked(page)).toHaveText(/30 Dec 1990, 22:49 · Sydney/);
    await page.getByRole('button', { name: 'Read my sky' }).click();
    await page.getByRole('button', { name: 'Looks right' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The sky when you arrived.');
    await expect(readings(page)).toBeVisible();
    await expect(page.locator('[data-clock]')).toBeEmpty();
  });

  test('a new answer around a confirmed birth leaves it for the sky that is asked for', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await page.getByRole('button', { name: 'Read my sky' }).click();
    await page.getByRole('button', { name: 'Looks right' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The sky when you arrived.');
    await page.locator('#born-date').fill('1991-12-30');
    await expect(asked(page)).toHaveText(/30 Dec 1991, 22:49 · Sydney/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/One sky/);
  });
});

test('the button stays under the pointer when leaving a blank shortens the sentence', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'a mouse types the time in the sentence itself');
  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto(TONIGHT);
  await page.locator('#born-date').fill('1990-12-30');
  await pickSydney(page);
  await page.locator('#born-time').fill('22:49');
  const sentence = page.locator('[data-sentence]');
  const typing = await sentence.evaluate((el) => el.getBoundingClientRect().height);
  await page.getByRole('button', { name: 'Read my sky' }).click();
  await expect(page.getByRole('button', { name: 'Looks right' })).toBeVisible();
  await expect.poll(() => sentence.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThan(typing);
});
