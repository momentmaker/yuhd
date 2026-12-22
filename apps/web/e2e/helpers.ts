import { type BrowserContext, test as base, type Page } from '@playwright/test';
import { putSeed, type SeedRecord, seedRecord } from '../lighthouse/seed-device';

export { SEED_ID, UNCHARTED_SEED_ID } from '../lighthouse/seed-device';

export type BirthEntry = { date: string; time: string; place: string; pick: RegExp; sex?: 'female' | 'male' };
export type SavedOnDevice = { profileIds: string[]; activeProfile: string | null };

/** Fill and send the birth form, starting from `url` (the home page, or it with a fixed place and time). */
export async function enterBirth(page: Page, options: BirthEntry, url = '/'): Promise<void> {
  await page.goto(url);
  await page.locator('#born-date').fill(options.date);
  await page.locator('#born-time').fill(options.time);
  await page.locator('#born-place').fill(options.place);
  await page.getByRole('option', { name: options.pick }).first().click();
  if (options.sex) await page.getByRole('radio', { name: options.sex, exact: true }).check();
  await page.getByRole('button', { name: 'Read my sky' }).click();
}

/** What the page's IndexedDB holds: profile ids and the active profile setting. */
export async function savedOnDevice(page: Page): Promise<SavedOnDevice> {
  return page.evaluate(
    () =>
      new Promise<SavedOnDevice>((resolve, reject) => {
        const open = indexedDB.open('yuhd');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const transaction = open.result.transaction(['profiles', 'settings']);
          const ids = transaction.objectStore('profiles').getAllKeys();
          const active = transaction.objectStore('settings').get('activeProfile');
          transaction.oncomplete = () => {
            open.result.close();
            resolve({
              profileIds: ids.result.map(String),
              activeProfile: (active.result as string | undefined) ?? null,
            });
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
  );
}

/**
 * Keeps the seed profile in the site's IndexedDB, as the active profile, before a test opens a page; with
 * `chart: false`, under UNCHARTED_SEED_ID with no chart yet, so the page must ask the engine for one.
 */
export async function seedProfile(page: Page, { chart = true }: { chart?: boolean } = {}): Promise<void> {
  await page.goto('/gone');
  await page.evaluate(putSeed, seedRecord({ chart }));
}

/** The seed birth with its time given as "about 10:49 PM, give or take an hour": `/chart#<ROUGH_ID>` computes it. */
export const ROUGH_ID = '00000000-0000-4000-8000-000000000003';

function roughRecord(): SeedRecord {
  const { details, ...seed } = seedRecord({ chart: false });
  if (typeof details !== 'object' || details === null) throw new Error('the seed profile has birth details');
  return {
    ...seed,
    id: ROUGH_ID,
    label: 'Tokyo, about 10:49 PM',
    details: { ...details, time: { kind: 'rough', time: '22:49', widthMinutes: 60 } },
    input: {
      time: { known: false, windowStartUtc: '1990-12-30T12:49:00Z', windowEndUtc: '1990-12-30T14:49:00Z' },
      lat: 35.68,
      lon: 139.69,
      sex: 'female',
    },
  };
}

/** Keeps the rough-time profile, with no chart yet, as the active profile before a test opens a page. */
export async function seedRoughProfile(page: Page): Promise<void> {
  await page.goto('/gone');
  await page.evaluate(putSeed, roughRecord());
}

/** Keeps a reading on the device beside the seeded profiles, as /reading keeps one (IndexedDB version 2). */
export async function seedReading(page: Page, reading: Record<string, unknown>): Promise<void> {
  await page.evaluate(
    (record) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('yuhd', 2);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const transaction = open.result.transaction('readings', 'readwrite');
          transaction.objectStore('readings').put(record);
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
    reading,
  );
}

/** Where a test's policies send their violation reports; the watch catches them before they leave the browser. */
const CSP_REPORT = '/__csp-report';

/** The site's policy, also reporting its violations to the watch. */
export function reportingPolicy(policy: string): string {
  return `${policy}; report-uri ${CSP_REPORT}`;
}

/**
 * Content Security Policy violations wherever the site runs code: the page, its workers and its service worker. The
 * page's are logged to its console. A worker's are logged only to the worker's own console in WebKit and nowhere a
 * test can see in Chromium, so every same-origin response's policy also reports to a route the watch catches.
 */
async function watchCsp(page: Page, context: BrowserContext, origin: string): Promise<string[]> {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  await context.route(
    (url) => url.origin === origin,
    async (route) => {
      if (new URL(route.request().url()).pathname === CSP_REPORT) {
        violations.push(`reported: ${route.request().postData() ?? ''}`);
        await route.fulfill({ status: 204 });
        return;
      }
      const response = await route.fetch();
      const headers = response.headers();
      const policy = headers['content-security-policy'];
      if (policy) headers['content-security-policy'] = reportingPolicy(policy);
      await route.fulfill({ response, headers });
    },
  );
  return violations;
}

/** A test given `cspViolations`: every Content Security Policy violation the site makes while it runs, as above. */
export const cspTest = base.extend<{ cspViolations: string[] }>({
  cspViolations: async ({ page, context, baseURL }, use) => {
    await use(await watchCsp(page, context, new URL(baseURL ?? '').origin));
    // A request the watch is still passing on when the test ends is no failure of the test.
    await context.unrouteAll({ behavior: 'ignoreErrors' });
  },
});
