import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import type { PlaceRef } from '../src/lib/reading/menu';
import { readingOf } from '../src/lib/reading/testing';
import { cspTest, ROUGH_ID, SEED_ID, seedProfile, seedReading, seedRoughProfile } from './helpers';

const ENGINE = { timeout: 60_000 };
const LISBON: PlaceRef = { name: 'Lisbon', label: 'Lisbon, Portugal', lat: 38.725, lon: -9.15 };
const CHICAGO: PlaceRef = { name: 'Chicago', label: 'Chicago, Illinois, United States', lat: 41.85, lon: -87.65 };
const TEXT = [
  '# The Far Shore',
  '## The core',
  'You begin things ⟦hd:type:manifestor⟧.',
  '## Where you belong',
  'Mercury speaks for you ⟦sky:strong:mercury⟧. Lisbon would have given you Aries ⟦jy:rising-at:one:aries⟧, not Leo ⟦jy:rising-at:one:leo⟧.',
].join('\n\n');

const globe = (page: Page) => page.getByRole('slider', { name: 'Turn the Earth' });
const belong = (page: Page) => page.getByRole('button', { name: /^Where you belong/ });

async function problems(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((node) => node.html).join(' ')}`);
}

cspTest('a question about a place grows a globe, a sky and a prompt', async ({ page, cspViolations }) => {
  // #given still pages, so each step is drawn at once, and the seeded profile's menu
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedProfile(page);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  // #then neither the cities nor the coastlines have been asked for
  expect(asked.filter((path) => /\/(places\..*\.json|earth\..*\.js)$/.test(path))).toEqual([]);
  // #when a question about a place is typed, and the map it offers is taken
  await page.getByRole('textbox', { name: 'One question of your own' }).fill('Should I move to Lisbon?');
  await page.getByRole('button', { name: 'Add the map of your birth sky' }).click();
  // #then the globe is drawn from the real engine, Mercury's line first, through Los Angeles
  await expect(globe(page)).toBeVisible(ENGINE);
  const lines = page.getByRole('list', { name: 'Your seven strong lines' }).getByRole('button');
  await expect(lines).toHaveCount(7);
  await expect(lines.first()).toContainText('Mercury rising');
  await expect(lines.first()).toContainText('Los Angeles');
  // #when Lisbon is named
  await page.getByRole('combobox', { name: 'A place you wonder about' }).fill('lisbon');
  await page.getByRole('option', { name: 'Lisbon, Portugal' }).click();
  await expect(page.getByText(/^Lisbon, a place you wonder about\. Aries rising\./)).toBeVisible();
  expect(await problems(page)).toEqual([]);
  // #when the visitor stands there
  await page.getByRole('button', { name: 'Stand in Lisbon' }).click();
  await expect(page.getByText(/^Lisbon, 1:49.PM, the moment you were born$/)).toBeVisible();
  await expect(page.getByText(/stood over Lisbon\..*Aries was rising\./)).toBeVisible();
  expect(await problems(page)).toEqual([]);
  await page.getByRole('button', { name: 'Back to the Earth' }).click();
  await expect(page.getByText(/^the earth as you were born, 10:49.PM in Tokyo$/)).toBeVisible();
  expect(cspViolations).toEqual([]);
});

test('a kept reading from a file draws its own globe and checks its tags against it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedProfile(page);
  await seedReading(
    page,
    readingOf({
      profileId: SEED_ID,
      text: TEXT,
      ids: null,
      imported: true,
      prompt: null,
      request: {
        ticks: ['belong'],
        voice: 'gentle',
        question: '',
        child: false,
        places: { home: CHICAGO, wonder: [LISBON] },
      },
    }),
  );
  await page.goto(`/reading#${SEED_ID}`);
  await page.getByRole('button', { name: 'On to Where you belong' }).click();
  await expect(globe(page)).toBeVisible(ENGINE);
  // #then only the sign Lisbon would not have given is marked
  await expect(page.getByText('not in your chart', { exact: true })).toHaveCount(1, ENGINE);
  // #and a claim lights its line
  await page.getByRole('button', { name: /^The sky: Mercury rising/ }).click();
  await page.getByRole('button', { name: 'See it on the globe' }).click();
  await expect(page.getByText(/^Mercury was rising everywhere on this line/)).toBeInViewport();
  expect(await problems(page)).toEqual([]);
});

cspTest(
  'places lived in are asked for only when wanted, and told after one question',
  async ({ page, cspViolations }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seedProfile(page);
    await page.goto(`/reading#${SEED_ID}`);
    await belong(page).click();
    await expect(globe(page)).toBeVisible(ENGINE);
    // #when a city and its years are named
    await page.getByRole('button', { name: 'Add places you’ve lived' }).click();
    await page.getByRole('combobox', { name: 'A city you’ve lived in' }).fill('dhaka');
    await page
      .getByRole('option', { name: /^Dhaka/ })
      .first()
      .click();
    await page.getByRole('textbox', { name: 'From which year' }).fill('2015');
    await page.getByRole('textbox', { name: 'To which year' }).fill('2019');
    // #then nothing is said of them until the question is answered
    const question = page.getByRole('group', { name: 'Which felt most like home?' });
    await expect(question).toBeVisible();
    const told = page.getByRole('list', { name: 'Places you’ve lived' });
    await expect(told).toHaveCount(0);
    expect(await problems(page)).toEqual([]);
    await question.getByText('Dhaka').click();
    await expect(told).toContainText('Dhaka, 2015 to 2019, in your Jupiter chapter, and Jupiter’s line runs');
    await expect(page.getByText('You said Dhaka felt most like home.')).toBeVisible();
    expect(await problems(page)).toEqual([]);
    // #and its line can be seen on the globe
    await page.getByRole('button', { name: 'Show Jupiter’s line' }).click();
    await expect(page.getByText(/^Jupiter was rising everywhere on this line/)).toBeInViewport();
    // #and nothing runs past the edge of the screen
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(cspViolations).toEqual([]);
  },
);

test('with a birth time known only within hours, it draws latitudes and claims no line', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedRoughProfile(page);
  await page.goto(`/reading#${ROUGH_ID}`);
  await belong(page).click();
  await expect(globe(page)).toBeVisible(ENGINE);
  await expect(page.getByText(/there are no lines/)).toBeVisible();
  await expect(page.getByText(/^Passed straight over/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Stand in/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add places you’ve lived' })).toHaveCount(0);
});

test('a finger on the globe turns the Earth, never the page of the book, and scrolls as ever', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'phone-chromium', 'real touches are sent through Chromium');
  // #given the globe's page of a kept reading
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedProfile(page);
  const request = { ticks: ['belong' as const], voice: 'gentle' as const, question: '', child: false };
  await seedReading(
    page,
    readingOf({ profileId: SEED_ID, text: TEXT, ids: null, imported: true, prompt: null, request }),
  );
  await page.goto(`/reading#${SEED_ID}`);
  await page.getByRole('button', { name: 'On to Where you belong' }).click();
  await expect(globe(page)).toBeVisible(ENGINE);
  await expect(globe(page)).not.toHaveAttribute('aria-valuenow', '0');
  const before = Number(await globe(page).getAttribute('aria-valuenow'));
  const box = await globe(page).boundingBox();
  if (!box) throw new Error('no globe');
  const client = await page.context().newCDPSession(page);
  const touch = async (points: [number, number][]): Promise<void> => {
    const at = ([x, y]: [number, number]) => [{ x: box.x + x, y: box.y + y }];
    const [first, ...rest] = points;
    if (!first) return;
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(first) });
    for (const point of rest)
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(point) });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  // #when a finger is drawn sideways across it
  await touch([
    [300, 60],
    [250, 62],
    [190, 64],
    [130, 66],
  ]);
  // #then the Earth has turned and the page hasn't
  await expect.poll(async () => Number(await globe(page).getAttribute('aria-valuenow'))).not.toBe(before);
  await expect(page.getByRole('heading', { level: 2, name: 'Where you belong' })).toBeAttached();
  // #when a finger is drawn up it, the page scrolls
  const top = await page.evaluate(() => scrollY);
  await touch([
    [200, 300],
    [202, 240],
    [204, 160],
    [206, 80],
  ]);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top);
});

test('once drawn, it is drawn again with no connection', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'service workers are checked in Chromium');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await belong(page).click();
  await expect(globe(page)).toBeVisible(ENGINE);
  // #when the connection goes
  await context.setOffline(true);
  await page.reload();
  await belong(page).click();
  // #then the globe is drawn from what this browser kept
  await expect(globe(page)).toBeVisible(ENGINE);
  await context.setOffline(false);
});
