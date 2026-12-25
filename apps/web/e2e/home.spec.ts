import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { enterBirth, savedOnDevice } from './helpers';

const KYOTO = { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ };

type Seen = { path: string; byServiceWorker: boolean };

/** Every request the page and its service worker make, by path, as the browser context sees them. */
function watchRequests(context: BrowserContext): Seen[] {
  const seen: Seen[] = [];
  context.on('request', (request) => {
    seen.push({ path: new URL(request.url()).pathname, byServiceWorker: request.serviceWorker() !== null });
  });
  return seen;
}

test('the landing page never loads the engine', async ({ page, context }) => {
  const seen = watchRequests(context);
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.waitForLoadState('networkidle');
  expect(seen.filter((request) => request.path.startsWith('/engine/'))).toEqual([]);
});

test('the page works while the analytics server hangs, as it might under a spike', async ({ page }) => {
  // #given an analytics server that takes the request for its script and never answers
  await page.route('https://analytics.walktalkmeditate.org/**', () => {});
  // #when a visitor enters a birth
  await enterBirth(page, KYOTO);
  // #then the page goes on as it does with analytics up: the time zone confirmed, then the chart and its meanings
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.locator('[data-kept-row]').getByRole('link', { name: 'Open my charts' }).click();
  await expect(page.locator('[data-fact="hd.type"] .meaning')).toContainText('Human Design', { timeout: 30_000 });
});

test('search engines and icon services find a favicon in a format they read', async ({ page, request }) => {
  // #given the home page, whose SVG icon Google and DuckDuckGo leave out
  await page.goto('/');
  // #when they ask for the icon it names, at the path they also try unasked
  await expect(page.locator('link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
  const icon = await request.get('/favicon.ico');
  // #then it is a real ICO, with a picture larger than the 48px Google asks for
  expect(icon.status()).toBe(200);
  expect(icon.headers()['content-type']).toMatch(/^image\//);
  const bytes = await icon.body();
  expect([...bytes.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
  const widths = Array.from({ length: bytes.readUInt16LE(4) }, (_, i) => bytes[6 + 16 * i]);
  expect(widths).toEqual([16, 32, 48, 96]);
});

test('a page view is still counted, once the page has loaded', async ({ page }) => {
  // #given the analytics script, answered here so no real view is counted
  const asked: string[] = [];
  await page.route('https://analytics.walktalkmeditate.org/**', (route) => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: 'text/javascript', body: '' });
  });
  // #when a page is opened
  await page.goto('/');
  // #then its script is asked for, set for this site and to keep the search and the hash out of the count
  await expect.poll(() => asked).toEqual(['https://analytics.walktalkmeditate.org/script.js']);
  expect(
    await page.locator('script[data-website-id]').evaluate((tag) => ({ ...(tag as HTMLElement).dataset })),
  ).toEqual({
    websiteId: 'eb1b5920-d138-4b0a-b110-8b5ab11bc090',
    domains: 'yuhd.com',
    excludeSearch: 'true',
    excludeHash: 'true',
    doNotTrack: 'true',
  });
});

test('the landing page’s request watch sees the service worker’s own fetches', async ({ page, context }, info) => {
  test.skip(info.project.name === 'phone-webkit', 'service workers are checked in Chromium');
  // #given the request watch the engine check uses
  const seen = watchRequests(context);
  // #when the landing page installs its service worker, which stores the pages a visitor may open offline
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // #then the watch saw the service worker fetch one, so it would see the worker fetch the engine too
  expect(seen).toContainEqual({ path: '/profiles', byServiceWorker: true });
});

type MarkPart = 'drawn' | 'drawing' | 'waiting';
type MarkState = { loop: MarkPart; meridian: MarkPart; sun: 'lit' | 'lighting' | 'dark'; writing: boolean };

/** How far the header's mark has been written: at a moment of its writing, when given, or as it stands now. */
async function markState(page: Page, at?: number): Promise<MarkState> {
  return page.evaluate((at) => {
    const svg = document.querySelector('header .brand svg');
    const part = (name: string): Element => {
      const element = svg?.querySelector(`.mark-${name}`);
      if (!element) throw new Error(`the mark has no ${name}`);
      return element;
    };
    const animations = svg?.getAnimations({ subtree: true }) ?? [];
    if (at !== undefined) {
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = at;
      }
    }
    const stroke = (name: string): MarkPart => {
      const offset = Number.parseFloat(getComputedStyle(part(name)).strokeDashoffset);
      return offset <= 0.0001 ? 'drawn' : offset >= 1 ? 'waiting' : 'drawing';
    };
    const sun = Number.parseFloat(getComputedStyle(part('sun')).opacity);
    return {
      loop: stroke('loop'),
      meridian: stroke('meridian'),
      sun: sun >= 0.999 ? 'lit' : sun <= 0.001 ? 'dark' : 'lighting',
      writing: animations.length > 0,
    } as const;
  }, at);
}

test('the home page writes its mark as ゆ is written: the loop, then the meridian, then the Sun', async ({ page }) => {
  // #given the home page, caught as its mark begins to write
  await page.goto('/', { waitUntil: 'commit' });
  await page.waitForFunction(
    () => document.querySelector('header .brand svg')?.getAnimations({ subtree: true }).length === 3,
  );
  // #when its mark is read part way through each stroke, and at the end
  const states = [await markState(page, 400), await markState(page, 1100), await markState(page, 1500)];
  const end = await markState(page, 1700);
  // #then each stroke follows the one before it, and the mark ends whole
  expect([...states, end].map(({ loop, meridian, sun }) => [loop, meridian, sun])).toEqual([
    ['drawing', 'waiting', 'dark'],
    ['drawn', 'drawing', 'dark'],
    ['drawn', 'drawn', 'lighting'],
    ['drawn', 'drawn', 'lit'],
  ]);
});

for (const [when, open] of [
  [
    'with reduced motion',
    async (page: Page) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
    },
  ],
  ['under ?still', async (page: Page) => page.goto(NIGHT)],
  ['on the profiles page', async (page: Page) => page.goto('/profiles')],
] as const) {
  test(`the mark is drawn at once ${when}`, async ({ page }) => {
    await open(page);
    await expect.poll(() => markState(page)).toEqual({ loop: 'drawn', meridian: 'drawn', sun: 'lit', writing: false });
  });
}

test('a confirmed birth is kept and comes back after a reload', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  await page.reload();
  const saved = await savedOnDevice(page);
  expect(saved.profileIds).toHaveLength(1);
});

test('the keyboard alone fills and confirms the form', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'keyboard run on desktop');
  await page.goto('/');
  await page.locator('#born-date').focus();
  await page.keyboard.type('12301990');
  await page.keyboard.press('Tab');
  await expect(page.locator('#born-how')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.type('1049P');
  await page.keyboard.press('Tab');
  await page.keyboard.type('kyoto');
  // The place list loads on first use; on a busy machine that outlasts a default wait (31 s seen at 10 workers), so
  // this waits 45 s, inside the test's own minute, and a list that never comes fails here, by name.
  const places = page.getByRole('listbox', { name: 'Places' });
  await expect(places.getByRole('option').first()).toBeVisible({ timeout: 45_000 });
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('read as UTC+9 (Japan Standard Time).')).toBeVisible();
});

test("the footer's license and source sentences are apart", async ({ page }) => {
  await page.goto('/gone');
  await expect(page.getByRole('contentinfo')).toContainText(
    /Licensed AGPL-3\.0; its meanings CC BY-SA 4\.0\. (This site runs (v\S+( and \d+ changes? since)?, )?commit|Read the source)/,
  );
});

test('the footer says beside its privacy promise that anyone can read the code', async ({ page }) => {
  await page.goto('/gone');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: 'open source', exact: true })).toHaveAttribute(
    'href',
    'https://github.com/momentmaker/yuhd',
  );
});

const NIGHT = '/?place=Chicago&at=2026-12-18T04:30:00Z&still';
const NOW = Date.parse('2026-12-18T04:30:00Z');
const MINUTE = 60_000;
const DAY = 86_400_000;

/** The instants of the moments drawn on the ruler, once the page has worked them out. */
async function momentsOnRuler(page: Page): Promise<number[]> {
  await expect(page.locator('.tape-moment').first()).toBeAttached();
  return page.locator('.tape-moment').evaluateAll((dots) => dots.map((d) => Number(d.getAttribute('data-at'))));
}

const NO_MOUSE_DRAG = 'WebKit touch emulation turns no mouse drag into pointer events';

const pxPerDay = (page: Page): number => ((page.viewportSize()?.width ?? 0) >= 860 ? 170 : 118);

/** Drag the ruler sideways by dx pixels from the middle of its tape. */
async function dragRuler(page: Page, dx: number): Promise<void> {
  const box = await page.getByRole('slider', { name: 'Move through time' }).boundingBox();
  if (!box) throw new Error('the ruler has no box');
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + dx, y, { steps: 8 });
  await page.mouse.up();
}

/** A point of open sky on the stage, clear of the hero's words and the form, with room to drag 40px right. */
async function openSky(page: Page): Promise<{ x: number; y: number }> {
  const point = await page.evaluate(() => {
    const stage = document.querySelector('[data-stage]')?.getBoundingClientRect();
    if (!stage) return null;
    const isSky = (x: number, y: number): boolean => document.elementFromPoint(x, y)?.matches('canvas.sky') ?? false;
    for (const fy of [0.3, 0.2, 0.4, 0.5]) {
      for (const fx of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const x = stage.x + stage.width * fx;
        const y = stage.y + stage.height * fy;
        if (isSky(x, y) && isSky(x + 40, y)) return { x, y };
      }
    }
    return null;
  });
  if (!point) throw new Error('no open sky on the stage');
  return point;
}

test('a drag on the sky ends when its button is let go off the sky', async ({ page }, info) => {
  test.skip(info.project.name === 'phone-webkit', NO_MOUSE_DRAG);
  await page.goto(NIGHT);
  const header = await page.locator('header.top').boundingBox();
  if (!header) throw new Error('the home page has no header');
  const sky = await openSky(page);
  // #given a drag started on the sky
  await page.mouse.move(sky.x, sky.y);
  await page.mouse.down();
  await page.mouse.move(sky.x + 40, sky.y, { steps: 4 });
  // #when the button is let go over the header, off the sky, and the mouse comes back over the sky
  await page.mouse.move(header.x + header.width / 2, header.y + header.height / 2, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(sky.x, sky.y, { steps: 4 });
  // #then the drag has ended
  await expect(page.locator('[data-drag-hint]')).toHaveClass(/is-done/);
});

test('time moved along the ruler stays where it was left until Back to now', async ({ page }, info) => {
  test.skip(info.project.name === 'phone-webkit', NO_MOUSE_DRAG);
  await page.goto(NIGHT);
  const moments = await momentsOnRuler(page);
  const ppd = pxPerDay(page);
  const clearOfMoments = (dx: number): boolean =>
    moments.every((at) => Math.abs(((at - (NOW - (dx / ppd) * DAY)) / DAY) * ppd) > 40);
  const dx = [-60, -90, -120, -150, 60, 90, 120, 150].find(clearOfMoments);
  if (dx === undefined) throw new Error('no drag lands clear of every moment');
  await dragRuler(page, dx);
  const slider = page.getByRole('slider', { name: 'Move through time' });
  const readout = page.locator('[data-ruler-out]');
  await expect(readout).not.toHaveText('now');
  const left = await slider.getAttribute('aria-valuenow');
  await page.waitForTimeout(900);
  await expect(slider).toHaveAttribute('aria-valuenow', left ?? '');
  await page.getByRole('button', { name: 'Back to now' }).click();
  await expect(readout).toHaveText('now');
});

test('the needle stays put when the daylight words come and go', async ({ page }) => {
  await page.goto('/?place=Chicago&at=2026-12-18T22:10:00Z&still');
  const lift = page.locator('[data-lift-control]');
  await expect(lift).toBeVisible();
  const needle = page.locator('[data-ruler-needle]');
  const onPage = (): Promise<{ x: number; y: number }> =>
    needle.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY };
    });
  const before = await onPage();
  await page.getByRole('slider', { name: 'Move through time' }).focus();
  for (const _ of [1, 2, 3]) await page.keyboard.press('ArrowRight');
  await expect(lift).toBeHidden();
  expect(await onPage()).toEqual(before);
});

test('letting go of the ruler near a moment settles on it and shows its sentence', async ({ page }, info) => {
  test.skip(info.project.name === 'phone-webkit', NO_MOUSE_DRAG);
  await page.goto(NIGHT);
  const moments = await momentsOnRuler(page);
  const ppd = pxPerDay(page);
  const next = moments.find((at) => at > NOW + 2 * 3_600_000);
  if (next === undefined) throw new Error('no moment ahead on the ruler');
  const away = ((next - NOW) / DAY) * ppd;
  await dragRuler(page, -(away - 16));
  const slider = page.getByRole('slider', { name: 'Move through time' });
  await expect(slider).toHaveAttribute('aria-valuenow', String(Math.round((next - NOW) / MINUTE)));
  const sentence = page.locator('[data-ruler-moment-text]');
  await expect(sentence).not.toBeEmpty();
  expect(await slider.getAttribute('aria-valuetext')).toContain(await sentence.textContent());
});

test('the keyboard moves the ruler an hour at a time and jumps to the next moment', async ({ page }) => {
  await page.goto(NIGHT);
  const moments = await momentsOnRuler(page);
  const slider = page.getByRole('slider', { name: 'Move through time' });
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-ruler-out]')).toHaveText('+1 h');
  await page.keyboard.press('PageUp');
  const next = moments.find((at) => at > NOW + 3_600_000 + MINUTE);
  if (next === undefined) throw new Error('no moment ahead on the ruler');
  await expect(slider).toHaveAttribute('aria-valuenow', String(Math.round((next - NOW) / MINUTE)));
  await expect(page.locator('[data-ruler-moment-text]')).not.toBeEmpty();
});

test('pressing an event in Coming up in the sky moves the ruler to it', async ({ page }) => {
  await page.goto(NIGHT);
  await momentsOnRuler(page);
  const event = page.locator('.events button').first();
  const sentence = (await event.locator('.event-text').textContent()) ?? '';
  await event.click();
  await expect(page.locator('[data-ruler-moment-text]')).toHaveText(sentence);
  await expect(page.locator('[data-ruler]')).toBeInViewport();
});

/** A confirmed Kyoto birth, shown over the fixed Chicago night with no rewind to wait for. */
async function showBirth(page: Page): Promise<void> {
  await enterBirth(page, KYOTO, NIGHT);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.locator('[data-title]')).toHaveText('The sky when you arrived.');
}

test('around a birth the ruler moves time from the birth, and Back to your arrival returns to it', async ({ page }) => {
  await showBirth(page);
  await page.getByRole('slider', { name: 'Move through time' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-title]')).toHaveText('The sky 1 hour after you arrived.');
  await expect(page.locator('[data-prose]')).toContainText('30 December 1990, at 23:49.');
  await page.getByRole('button', { name: 'Back to your arrival' }).click();
  await expect(page.locator('[data-title]')).toHaveText('The sky when you arrived.');
});

test('around a birth the slider speaks from the arrival', async ({ page }) => {
  await showBirth(page);
  const slider = page.getByRole('slider', { name: 'Move through time' });
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', /^1 hour before your arrival/);
});

test("the ruler around a birth labels the birth's own day born", async ({ page }) => {
  await showBirth(page);
  await expect(page.locator('.tape-label.is-zero')).toHaveText('born');
});

test('Back to tonight leaves the birth for the live sky and its ruler', async ({ page }) => {
  await showBirth(page);
  await page.getByRole('slider', { name: 'Move through time' }).focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Back to tonight' }).click();
  await expect(page.locator('[data-title]')).toHaveText('One sky, three readings.', { useInnerText: true });
  await expect(page.locator('[data-ruler] [data-now]')).toHaveText('Back to now');
  await expect(page.locator('[data-ruler-out]')).toHaveText('now');
});

test('pressing an event around a birth leaves the birth and moves the ruler to it', async ({ page }) => {
  await showBirth(page);
  const event = page.locator('.events button').first();
  const sentence = (await event.locator('.event-text').textContent()) ?? '';
  await event.click();
  await expect(page.locator('[data-ruler-moment-text]')).toHaveText(sentence);
  await expect(page.locator('[data-title]')).toHaveText('One sky, three readings.', { useInnerText: true });
});

test('on a desktop the three readings sit above the fold with room to spare', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'the fold is measured on a 1440x900 desktop');
  await page.goto(NIGHT);
  await page.evaluate(() => document.fonts.ready);
  const heading = await page.locator('.reading h2').first().boundingBox();
  if (!heading) throw new Error('the first reading has no heading box');
  expect(heading.y + heading.height).toBeLessThanOrEqual(900 - 40);
});

test('two words lift the daylight away and let it back', async ({ page }) => {
  await page.goto('/?place=Chicago&at=2026-12-18T18:00:00Z&still');
  const hero = page.locator('#hero');
  await expect(hero).toHaveClass(/is-day/);
  await page.getByRole('button', { name: 'Lift it' }).click();
  await expect(hero).not.toHaveClass(/is-day/);
  await page.getByRole('button', { name: 'Let the day back' }).click();
  await expect(hero).toHaveClass(/is-day/);
});
