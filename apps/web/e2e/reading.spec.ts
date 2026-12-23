import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { readingOf, unzipped } from '../src/lib/reading/testing';
import {
  cspTest,
  enterBirth,
  ROUGH_ID,
  SEED_ID,
  savedOnDevice,
  seedProfile,
  seedReading,
  seedRoughProfile,
} from './helpers';

const ENGINE = { timeout: 60_000 };
const READING = [
  '# For you',
  '## The core',
  'You begin things ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧, nor this ⟦??⟧.',
].join('\n\n');

/** A kept reading of the seeded Tokyo test chart, checked against the one ID it cites. */
async function seedKept(page: Page): Promise<void> {
  await seedProfile(page);
  await seedReading(
    page,
    readingOf({ profileId: SEED_ID, text: READING, ids: ['hd:type:manifestor'], prompt: null, request: null }),
  );
}

test('copy a prompt, paste the reading back with its tags checked, and keep it', async ({ page, context }, info) => {
  if (info.project.name !== 'phone-webkit') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // #given the seeded profile with no reading
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
  // #when a prompt is copied, once the charts are worked out
  await page.getByRole('button', { name: /^Your gifts/ }).click();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  await page.getByRole('button', { name: 'Copy prompt' }).click();
  // #then it is on the clipboard, or offered to copy by hand where the browser keeps the clipboard closed
  await expect(page.getByText(/^Copied\.|^This browser didn't let the page copy\./)).toBeVisible();
  // #when the reading comes back with a found tag, one not in the chart and one that is no ID
  await page.getByRole('textbox', { name: 'The reading, pasted' }).fill(READING);
  await page.getByRole('button', { name: 'Check it' }).click();
  // #then the summary counts each, and keeping it opens it as a book that stays after a reload
  await expect(page.getByText('3 citations · 1 in your chart · 1 not found · 1 not readable')).toBeVisible();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
  await expect(page.getByText('not in your chart', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
});

cspTest('download the prompt with the three charts, under the real headers', async ({ page, cspViolations }) => {
  // #given the seeded profile with no reading
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  const download = page.getByRole('button', { name: 'Download' });
  await expect(download).toBeEnabled(ENGINE);
  // #when the prompt is downloaded
  const [file] = await Promise.all([page.waitForEvent('download', ENGINE), download.click()]);
  await expect(page.getByText(/^Saved\. Paste prompt\.md/)).toBeVisible();
  // #then the zip, named for the profile and the day, holds the prompt and three PNGs, drawn with no CSP violation
  const files = unzipped(new Uint8Array(await readFile(await file.path())));
  const isPng = (bytes: Uint8Array | undefined) => [0x89, 0x50, 0x4e, 0x47].every((b, i) => bytes?.[i] === b);
  expect([
    /^yuhd-reading-tokyo-test-\d{4}-\d{2}-\d{2}\.zip$/.test(file.suggestedFilename()),
    [...files.keys()],
    new TextDecoder().decode(files.get('prompt.md')).startsWith('# A reading of one birth moment'),
    ['human-design.png', 'jyotish.png', 'bazi.png'].every((name) => isPng(files.get(name))),
    cspViolations,
  ]).toEqual([true, ['prompt.md', 'human-design.png', 'jyotish.png', 'bazi.png'], true, true, []]);
});

test('the skip link keeps the profile in the address, and a # naming another profile opens it', async ({ page }) => {
  // #given two profiles, the seeded one's readings open
  await seedProfile(page);
  await seedRoughProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
  // #when the skip link is followed
  await page.getByRole('link', { name: 'Skip to the page' }).focus();
  await page.keyboard.press('Enter');
  // #then the address still names the profile
  await expect(page).toHaveURL(new RegExp(`/reading#${SEED_ID}$`));
  // #when the # is changed to the other profile's
  await page.evaluate((id) => {
    location.hash = id;
  }, ROUGH_ID);
  // #then that profile opens, its rough birth time noted
  await expect(page.getByText('Your birth time is known only roughly')).toBeVisible();
});

test("the chart page's Reading link opens the profile's readings", async ({ page }) => {
  // #given the seeded profile's chart
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  // #when its Reading link is followed
  await page.getByRole('link', { name: 'Reading', exact: true }).click();
  // #then the reading page opens on that profile's menu
  await expect(page).toHaveURL(new RegExp(`/reading#${SEED_ID}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
});

test("a note's link opens the chart with its placement lit", async ({ page }) => {
  await seedKept(page);
  await page.goto(`/reading#${SEED_ID}`);
  await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
  await page.getByRole('link', { name: 'See it on the chart' }).click();
  await expect(page).toHaveURL(new RegExp(`/chart#${SEED_ID}/hd:type:manifestor$`));
  await expect(page.locator('[data-cited]')).toHaveAttribute('data-fact', 'hd.type', ENGINE);
  await expect(page.locator('[data-cited]')).toBeInViewport();
});

test("a child's reading is written for a parent", async ({ page }) => {
  // #given a birth eight years ago, entered on the home page
  const born = new Date(Date.now() - 8 * 365.25 * 86_400_000).toISOString().slice(0, 10);
  await enterBirth(page, { date: born, time: '09:00', place: 'kyoto', pick: /^Kyoto/, sex: 'female' });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  const { activeProfile } = await savedOnDevice(page);
  // #when its reading page opens
  await page.goto(`/reading#${activeProfile}`);
  // #then the menu speaks to a parent, with the child's questions
  await expect(page.getByText(/understanding your child, who is \d+\./)).toBeVisible();
  await expect(page.getByRole('button', { name: /^How they learn/ })).toBeVisible();
});

test('a rough birth time is named on the menu', async ({ page }) => {
  await seedRoughProfile(page);
  await page.goto(`/reading#${ROUGH_ID}`);
  await expect(page.getByText(/^Your birth time is known only roughly/)).toBeVisible();
});

test('the keepsake is all that prints', async ({ page }) => {
  await seedKept(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.keepsake')).toBeVisible();
  await expect(page.locator('.keepsake h2').last()).toHaveText('What it rests on');
  await expect(page.locator('.reading-screen')).toBeHidden();
});

test('printing the menu says how to print a reading, not a blank page', async ({ page }) => {
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByText('To print a reading as a keepsake, open it here, then print it.')).toBeVisible();
});

cspTest('the reading page draws under the real headers with no CSP violation', async ({ page, cspViolations }) => {
  await seedKept(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
  await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
  await page.getByRole('button', { name: 'A new reading' }).click();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  expect(cspViolations).toEqual([]);
});

test("turning from the foot of a long page brings the next page's top into view", async ({ page }) => {
  // #given a kept reading whose first page runs far below the window, and whose second is short
  const long = Array.from({ length: 14 }, () => 'You begin things, and you say so first ⟦hd:type:manifestor⟧.').join(
    '\n\n',
  );
  await seedProfile(page);
  await seedReading(
    page,
    readingOf({
      profileId: SEED_ID,
      text: `# For you\n\n## The core\n\n${long}\n\n## Your gifts\n\nYou go first ⟦hd:type:manifestor⟧.`,
      ids: ['hd:type:manifestor'],
    }),
  );
  await page.goto(`/reading#${SEED_ID}`);
  const next = page.getByRole('button', { name: 'On to Your gifts' });
  await expect(next).toBeVisible(ENGINE);
  // #when the page is turned from its foot
  await next.scrollIntoViewIfNeeded();
  await next.click();
  // #then the next page's top comes into view under the sky band, and stays
  const top = () => page.evaluate(() => document.querySelector('.leaf')?.getBoundingClientRect().top ?? -1);
  await expect.poll(top).toBeGreaterThanOrEqual(64);
  expect(await top()).toBeLessThan(200);
});

/** A kept reading of the seeded Tokyo chart whose pages cite bodies, as the core and the gifts its prompt asked for. */
async function seedSky(page: Page): Promise<void> {
  await seedProfile(page);
  await seedReading(
    page,
    readingOf({
      profileId: SEED_ID,
      text: [
        '# For you',
        '## The core',
        'You begin things ⟦hd:type:manifestor⟧, and you feel them deeply ⟦jy:moon:sign:taurus⟧.',
        '## Your gifts',
        'You build slowly and well ⟦jy:saturn:sign:capricorn⟧, and you show the way ⟦hd:channel:1-8⟧.',
      ].join('\n\n'),
      ids: ['hd:type:manifestor', 'jy:moon:sign:taurus', 'jy:saturn:sign:capricorn', 'hd:channel:1-8'],
      request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
    }),
  );
}

test("a kept reading lights its page's bodies, opens with its key, and threads an open mark up to the sky", async ({
  page,
}) => {
  // #given a kept reading whose first page cites the Moon
  await seedSky(page);
  await page.goto(`/reading#${SEED_ID}`);
  // #then the sky band lights the Moon, and the three charts open the page, each named with its mark
  await expect(page.locator('.band [data-body="moon"].lit')).toHaveCount(1, ENGINE);
  await expect(page.locator('.leaf figcaption [data-tradition]')).toHaveCount(3);
  // #when the Moon's mark is opened
  await page.getByRole('button', { name: /^Jyotish/ }).click();
  // #then a thread runs from it up to the Moon
  await expect(page.locator('[data-reading-thread]')).toHaveCount(1);
});

test('with reduced motion, pages turn with no stardust', async ({ page }) => {
  // #given a reader who asks for less motion
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await seedSky(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.locator('.band [data-body].lit')).toHaveCount(1, ENGINE);
  // #when the page is turned
  await page.getByRole('button', { name: 'On to Your gifts' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Your gifts' })).toBeFocused();
  // #then no dust is drawn, and the figure stands whole at once
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.getByText('channel 1–8')).toBeVisible();
});

test('the menu lists what the chosen questions will read, and the sky lights it', async ({ page }) => {
  // #given the seeded profile with no reading
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  // #when the gifts are chosen
  await page.getByRole('button', { name: /^Your gifts/ }).click();
  // #then their lines are listed and their bodies lit: the exalted Moon and Jupiter, and Saturn in its own sign
  await expect(page.getByRole('list', { name: 'What it will read' })).toBeVisible();
  await expect(page.locator('.band [data-body].lit')).toHaveCount(3);
});

test("the keepsake prints the reading's constellation on its cover", async ({ page }) => {
  await seedSky(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.locator('.band [data-body].lit')).toHaveCount(1, ENGINE);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.keepsake .cover svg[role="img"]')).toHaveAttribute(
    'aria-label',
    "This reading's constellation: Moon and Saturn",
  );
  await expect(page.locator('.keepsake .cover svg[role="img"]')).toBeVisible();
});
