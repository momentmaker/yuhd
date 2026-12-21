import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { TAG_ARC_RUN, WORDS_ARC_RUN } from '../src/lib/chart/sky-view';
import { enterBirth, ROUGH_ID, SEED_ID, savedOnDevice, seedProfile, seedRoughProfile } from './helpers';

const KYOTO = { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/, sex: 'female' as const };
const ENGINE = { timeout: 60_000 };
const DESKTOP = 'desktop-chromium';
const MOST_TABS = 200;

/** Presses Tab, as a visitor with only a keyboard would, until the target has focus; fails if it never does. */
async function tabTo(page: Page, target: Locator, what: string): Promise<void> {
  for (let presses = 1; presses <= MOST_TABS; presses += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((node) => node === document.activeElement)) return;
  }
  throw new Error(`${MOST_TABS} presses of Tab never reached ${what}`);
}

test('birth details, confirmation, the chart and a reload', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  const { activeProfile } = await savedOnDevice(page);
  await page.locator('[data-kept-row]').getByRole('link', { name: 'Open my charts' }).click();
  await expect(page).toHaveURL(new RegExp(`/chart#${activeProfile}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Kyoto, 1990' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText(/^Born December 30, 1990 in Kyoto/)).toBeVisible();
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);

  const moon = page.getByRole('button', { name: 'Moon', exact: true });
  await moon.click();
  await expect(moon).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText(/Recomputed with engine/)).toHaveCount(0);
});

test('a chart once opened opens again offline', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'service workers are checked in Chromium, on a desktop and a phone');
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText(/Recomputed with engine/)).toHaveCount(0);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible();
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await context.setOffline(false);
});

test("a window that can't keep anything still shows the chart, and offers it as a file", async ({ page }, info) => {
  test.skip(info.project.name !== DESKTOP, 'the storage fallback is the same in every browser');
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Storage is off in this window.', 'InvalidStateError');
    };
  });
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.locator('[data-kept-row]').getByRole('link', { name: 'Open my charts' }).click();
  await expect(page).toHaveURL(/\/chart#yuhd=/);
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const file = JSON.parse(readFileSync(await (await downloading).path(), 'utf8'));
  expect(file).toMatchObject({ format: 'yuhd', version: 1, profiles: [{ details: { date: '1990-12-30' } }] });
});

test('a rough birth time dates its periods by the range their starts fall in, and guesses none', async ({ page }) => {
  // #given December 18, 2026, when the antar dasha turns from Mars to Rahu somewhere in the hour around 10:49 PM
  await page.clock.setFixedTime(new Date('2026-12-18T12:00:00Z'));
  await seedRoughProfile(page);
  // #when the chart opens
  await page.goto(`/chart?still#${ROUGH_ID}`);
  const strip = page.locator('.now-strip');
  const line = (label: string): Locator => strip.locator('li').filter({ has: page.getByText(label, { exact: true }) });
  await expect(line('Luck pillar')).toBeVisible(ENGINE);
  // #then each period is dated by the months its start could fall in, and the antar is left to the birth time
  await expect(line('Maha dasha')).toContainText('from between April and December 2013');
  await expect(line('Antar dasha')).toContainText('Mars or Rahu');
  await expect(line('Antar dasha')).toContainText('depends on your birth time');
  await expect(line('Luck pillar')).toContainText('from September 2018');
  await expect(strip.getByText('Pratyantar dasha')).toHaveCount(0);
});

test('the chart page draws under the real headers with no CSP violation', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await page.getByRole('button', { name: 'Moon', exact: true }).click();
  await page.getByRole('heading', { level: 2, name: 'BaZi', exact: true }).scrollIntoViewIfNeeded();
  await page.getByText('Conventions', { exact: true }).click();
  expect(violations).toEqual([]);
});

/** The desktop sizes the finish review captures. */
const DESKTOP_SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1100, height: 820 },
];

/** Opens the seeded chart at `size`, settled: the charts shown, the fonts in, and two frames for the sky to follow. */
async function openSettled(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.goto(`/chart?still#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))),
  );
}

/** The hero's words over the sky. */
const HERO_WORDS = '[data-sky-text]';
/** The sky's tags but the selected body's horizon mark, which stands on the hills where the arc meets them. */
const SKY_TAGS = '[data-sky-tag]:not(.marker)';

/**
 * The longest stretch of the sky's arc, in CSS pixels, hidden under one line of the words `selector` names: the arc
 * walked a pixel at a time against the word boxes its mask blacks out. Boxes whose heights mostly overlap are one line.
 */
function longestHiddenRun(selector: string): number {
  const arc = document.querySelector<SVGPathElement>('.sky-hero .arc');
  const origin = document.querySelector('.sky-hero')?.getBoundingClientRect() ?? new DOMRect();
  const words = [...document.querySelectorAll(selector)].map((node) => node.getBoundingClientRect());
  const inWords = (x: number, y: number): boolean =>
    words.some(
      (w) =>
        x >= w.left - origin.left &&
        x <= w.right - origin.left &&
        y >= w.top - origin.top &&
        y <= w.bottom - origin.top,
    );
  const boxes = [...document.querySelectorAll('[data-mask="sky-parts"] > g:not([filter]) rect')]
    .map((rect) => {
      const read = (name: string): number => Number(rect.getAttribute(name));
      return { x: read('x'), y: read('y'), width: read('width'), height: read('height') };
    })
    .filter((box) => inWords(box.x + box.width / 2, box.y + box.height / 2));
  const sameLine = (a: (typeof boxes)[number], b: (typeof boxes)[number]): boolean =>
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > Math.min(a.height, b.height) / 2;
  const lineOf = boxes.map((box) => boxes.findIndex((other) => sameLine(other, box)));
  if (!arc || boxes.length === 0) return Number.POSITIVE_INFINITY;
  const runs = new Map<number, number>();
  let longest = 0;
  for (let at = 0; at <= arc.getTotalLength(); at += 1) {
    const { x, y } = arc.getPointAtLength(at);
    const lines = new Set(
      boxes.flatMap((b, i) => (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height ? [lineOf[i]] : [])),
    );
    for (const line of runs.keys()) if (!lines.has(line)) runs.delete(line);
    for (const line of lines) {
      if (line === undefined) continue;
      const run = (runs.get(line) ?? -1) + 1;
      runs.set(line, run);
      longest = Math.max(longest, run);
    }
  }
  return longest;
}

test('on a desktop the arc crosses the hero’s words but never runs along a line of them', async ({ page }, info) => {
  test.skip(info.project.name !== DESKTOP, 'the desktop sky, whose guard keeps the arc off the hero’s words');
  await seedProfile(page);
  for (const size of DESKTOP_SIZES) {
    await openSettled(page, size);
    await expect
      .poll(() => page.evaluate(longestHiddenRun, HERO_WORDS), {
        message: `the arc hidden under one line of text at ${size.width}x${size.height}`,
      })
      .toBeLessThanOrEqual(WORDS_ARC_RUN);
  }
});

test('on a desktop the arc crosses the sky’s tags but never runs along a line of one', async ({ page }, info) => {
  test.skip(info.project.name !== DESKTOP, 'the desktop sky, whose arc runs flat across its top');
  await seedProfile(page);
  for (const size of DESKTOP_SIZES) {
    await openSettled(page, size);
    await expect
      .poll(() => page.evaluate(longestHiddenRun, SKY_TAGS), {
        message: `the arc hidden under one line of a sky tag at ${size.width}x${size.height}`,
      })
      .toBeLessThanOrEqual(TAG_ARC_RUN);
  }
});

/** The hero's words whose boxes the Moon's disc meets: none, where the disc stays clear of them. */
function wordsUnderTheMoon(): string[] {
  const disc = document.querySelector('.sky-hero .moon circle:not(.glow)')?.getBoundingClientRect();
  if (!disc) return ['the Moon is not drawn'];
  return [...document.querySelectorAll('[data-sky-text]')].flatMap((node) => {
    const box = node.getBoundingClientRect();
    const meets = disc.left < box.right && box.left < disc.right && disc.top < box.bottom && box.top < disc.bottom;
    return meets ? [(node.textContent ?? '').trim()] : [];
  });
}

test('on a desktop the Moon’s disc never reaches the hero’s words', async ({ page }, info) => {
  test.skip(info.project.name !== DESKTOP, 'the desktop sky, whose guard keeps the bodies off the hero’s words');
  await seedProfile(page);
  for (const size of DESKTOP_SIZES) {
    await openSettled(page, size);
    await expect
      .poll(() => page.evaluate(wordsUnderTheMoon), {
        message: `the words the Moon's disc meets at ${size.width}x${size.height}`,
      })
      .toEqual([]);
  }
});

/** The stars drawn in the finish reviewer's crop of the upper sky right of the hero's words: x 700-1400, y 80-280. */
function starsRightOfTheWords(): number {
  return [...document.querySelectorAll('.sky-hero g[mask] circle')].filter((star) => {
    const x = Number(star.getAttribute('cx'));
    const y = Number(star.getAttribute('cy'));
    return x >= 700 && x <= 1400 && y >= 80 && y <= 280;
  }).length;
}

/** The star circles the approved comp (docs/design/3a-chart) draws in that crop at 1440x900, from the same sky. */
const COMP_STARS_RIGHT_OF_THE_WORDS = 9;

test('on a desktop the upper sky right of the hero’s words holds its stars, as the approved comp’s does', async ({
  page,
}, info) => {
  test.skip(info.project.name !== DESKTOP, 'the desktop sky at 1440x900');
  await seedProfile(page);
  await openSettled(page, { width: 1440, height: 900 });
  await expect
    .poll(() => page.evaluate(starsRightOfTheWords), { message: 'the stars in the crop right of the words' })
    .toBeGreaterThanOrEqual(COMP_STARS_RIGHT_OF_THE_WORDS);
});

test('the keyboard alone lights a body, switches the divisional chart and changes a convention', async ({
  page,
}, info) => {
  test.skip(info.project.name !== DESKTOP, 'keyboard run on desktop');
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the charts' })).toBeFocused();

  const moon = page.getByRole('button', { name: 'Moon', exact: true });
  await tabTo(page, moon, 'the Moon in the body row');
  await expect(moon).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Mercury', exact: true })).toHaveAttribute('aria-pressed', 'true');

  const d9 = page.getByRole('button', { name: 'D9' });
  await tabTo(page, d9, 'the D9 divisional chart button');
  await page.keyboard.press('Enter');
  await expect(d9).toHaveAttribute('aria-pressed', 'true');

  const conventions = page.getByRole('heading', { level: 2 }).getByRole('button', { name: /^Conventions/ });
  await tabTo(page, conventions, 'the Conventions button');
  await page.keyboard.press('Enter');
  await expect(conventions).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'True Chitra' })).toBeChecked();
  await expect(page.getByText(/changed from default$/)).toBeVisible(ENGINE);
});
