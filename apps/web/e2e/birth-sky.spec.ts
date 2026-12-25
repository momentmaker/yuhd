import { expect, type Page, test } from '@playwright/test';
import { SEED_ID, seedProfile } from './helpers';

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
    await expect(asked(page)).toHaveText(/Dec 30, 1990, 9:00\sPM · Kyoto/);
    await expect(readings(page)).toBeHidden();
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await expect(asked(page)).toHaveText(/Dec 30, 1990, 10:49\sPM · Sydney/);
  });

  test('a time that is not known is said to be about the middle of the day', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-how').selectOption('unknown');
    await expect(asked(page)).toHaveText(/Dec 30, 1990, about 12:00\sPM · Kyoto/);
  });

  test('the line keeps up with how sure the time is, though the sky has nowhere to go', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await expect(asked(page)).toHaveText(/Dec 30, 1990, 10:49\sPM · Sydney/);
    await page.locator('#born-how').selectOption('rough');
    await expect(asked(page)).toHaveText(/Dec 30, 1990, about 10:49\sPM · Sydney/);
  });

  test('a date taken away takes the sky back to tonight', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await expect(readings(page)).toBeHidden();
    await page.locator('#born-date').fill('');
    await page.locator('#born-time').focus();
    await expect(readings(page)).toBeVisible();
    await expect(asked(page)).toBeHidden();
  });

  test('an answer changed on the way to a confirmed birth is followed once the sky is there', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await page.getByRole('button', { name: 'Read my sky' }).click();
    await page.getByRole('button', { name: 'Looks right' }).click();
    await page.locator('#born-date').fill('1991-12-30');
    await expect(asked(page)).toHaveText(/Dec 30, 1991, 10:49\sPM · Sydney/);
  });

  test('the sky follows the sentence onto a narrow window and back', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await expect(readings(page)).toBeHidden();
    await page.setViewportSize({ width: 600, height: 900 });
    await expect(readings(page)).toBeVisible();
    await expect(page.locator('[data-band-line]')).toHaveText(/Dec 30, 1990, 9:00\sPM · Kyoto/);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(asked(page)).toHaveText(/Dec 30, 1990, 9:00\sPM · Kyoto/);
    await expect(readings(page)).toBeHidden();
  });

  test('a birth before time zones is shown on the birthplace’s own clock', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1850-03-14');
    await page.locator('#born-time').fill('06:30');
    await pickSydney(page);
    await expect(asked(page)).toHaveText(/Mar 14, 1850, 6:30\sAM · Sydney/);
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
    await expect(asked(page)).toHaveText(/Dec 30, 1990, 10:49\sPM · Sydney/);
    await page.getByRole('button', { name: 'Read my sky' }).click();
    await page.getByRole('button', { name: 'Looks right' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The sky when you arrived.');
    await expect(readings(page)).toBeVisible();
    await expect(page.locator('[data-clock]')).toBeEmpty();
    await expect(page.locator('[data-sigil-caption]')).toHaveCSS('opacity', '1');
  });

  test('a profile opened for editing brings its sky once its details are looked at', async ({ page }) => {
    await seedProfile(page);
    await page.goto(`${TONIGHT}#edit-${SEED_ID}`);
    await expect(page.locator('#born-date')).toBeFocused();
    await page.locator('#born-place').focus();
    await expect(asked(page)).toHaveText(/Dec 30, 1990, 10:49\sPM · Tokyo/);
  });

  test('confirming from tonight’s sky runs the years back to the birth', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await expect(readings(page)).toBeHidden();
    await page.getByRole('button', { name: 'Back to tonight' }).click();
    await expect(readings(page)).toBeVisible();
    await page.getByRole('button', { name: 'Read my sky' }).click();
    await page.getByRole('button', { name: 'Looks right' }).click();
    await expect(page.locator('[data-clock]')).toHaveText(/Sydney/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The sky when you arrived.', { timeout: 20_000 });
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
    await expect(asked(page)).toHaveText(/Dec 30, 1991, 10:49\sPM · Sydney/);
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

/** Enough drawings to show a sky is running, and few enough for WebKit on a CI runner with no GPU, which drew 10 in 5 s. */
const RUNNING = 3;

/** Counts what each sky draws, by its canvas, from the page's first script on. */
async function countDrawing(page: Page): Promise<() => Promise<{ page: number; band: number }>> {
  await page.addInitScript(() => {
    const drawn = { page: 0, band: 0 };
    Object.assign(window, { drawn });
    const drawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...given: unknown[]) {
      const canvas = this.canvas as HTMLCanvasElement;
      if (canvas.dataset?.['sky'] !== undefined) drawn.page += 1;
      if (canvas.dataset?.['bandSky'] !== undefined) drawn.band += 1;
      drawImage.apply(this, given as Parameters<typeof drawImage>);
    };
  });
  return () => page.evaluate(() => ({ ...(window as unknown as { drawn: { page: number; band: number } }).drawn }));
}

test.describe('on a phone the form has a slim sky of its own', () => {
  test.beforeEach(({ page: _ }, info) => {
    test.skip(!info.project.name.startsWith('phone'), 'a wide page moves its own sky');
  });

  const band = (page: Page) => page.locator('[data-band]');
  const bandLine = (page: Page) => page.locator('[data-band-line]');

  test('it follows the answers, and the page above stays tonight’s', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await expect(bandLine(page)).toHaveText(/Dec 30, 1990, 10:49\sPM · Sydney/);
    await expect(readings(page)).toBeVisible();
  });

  test('it holds at the top of the screen and never covers the blank being filled', async ({ page }) => {
    await page.goto(TONIGHT);
    for (const id of ['#born-date', '#born-how', '#born-time', '#born-place']) {
      await page.locator(id).focus();
      await expect
        .poll(async () => {
          const [sky, blank] = await Promise.all([band(page).boundingBox(), page.locator(id).boundingBox()]);
          return sky && blank ? blank.y - (sky.y + sky.height) : null;
        })
        .toBeGreaterThanOrEqual(0);
    }
    await page.locator('#born-place').fill('sydney');
    const first = page.getByRole('listbox', { name: 'Places' }).getByRole('option').first();
    await expect(first).toBeInViewport();
  });

  test('scrolling away from a blank or a button is left alone', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await page.getByRole('button', { name: 'Read my sky' }).click();
    await expect(page.getByRole('button', { name: 'Looks right' })).toBeFocused();
    await page.waitForTimeout(400);
    await page.evaluate(() => scrollBy({ top: -500, behavior: 'instant' }));
    const left = await page.evaluate(() => scrollY);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => scrollY)).toBe(left);
  });

  test('“Read my sky” at the top glides to the form, its sky flush with the top of the screen', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#hero').getByRole('link', { name: 'Read my sky' }).click();
    await expect(page.locator('#born-date')).toBeFocused();
    await expect.poll(async () => Math.round((await band(page).boundingBox())?.y ?? -1)).toBe(0);
  });

  test('only one sky draws at a time: the page’s at the top, the form’s at the form', async ({ page }) => {
    const drawn = await countDrawing(page);
    await page.goto(TONIGHT);
    await expect.poll(async () => (await drawn()).page).toBeGreaterThan(RUNNING);
    expect((await drawn()).band).toBe(0);
    await page.locator('#born-date').scrollIntoViewIfNeeded();
    await expect.poll(async () => (await drawn()).band).toBeGreaterThan(RUNNING);
    const before = await drawn();
    await expect.poll(async () => (await drawn()).band).toBeGreaterThan(before.band + RUNNING);
    expect((await drawn()).page).toBe(before.page);
  });

  test('confirming rises to the birth’s own sky, with its readings', async ({ page }) => {
    await page.goto(TONIGHT);
    await page.locator('#born-date').fill('1990-12-30');
    await page.locator('#born-time').fill('22:49');
    await pickSydney(page);
    await page.getByRole('button', { name: 'Read my sky' }).click();
    await page.getByRole('button', { name: 'Looks right' }).click();
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('The sky when you arrived.');
    await expect(title).toBeInViewport();
    await expect(page.locator('[data-clock]')).toBeEmpty();
  });
});
