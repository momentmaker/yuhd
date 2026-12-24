import AxeBuilder from '@axe-core/playwright';
import { type APIRequestContext, expect, type Page, type TestInfo, test } from '@playwright/test';
import { FREE_PORT } from '../playwright.config';
import { STAND_IN_PORT } from './free-stand-ins';
import { cspTest, SEED_ID, seedProfile } from './helpers';

const ENGINE = { timeout: 60_000 };

/** Turnstile's script as a stand-in that passes the check at once, and again after each reset, as the real one may. */
const TURNSTILE = `window.turnstile = {
  render(el, options) { this.options = options; setTimeout(() => options.callback('e2e-pass'), 0); return 'e2e'; },
  reset() { setTimeout(() => this.options.callback('e2e-pass'), 0); },
  remove() {},
};`;

async function standInTurnstile(page: Page): Promise<void> {
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: TURNSTILE }),
  );
}

/** An address and an IP of this test's own, so its holds are its own (one an address, two an IP, a day). */
function visitor(testInfo: TestInfo): { email: string; ip: string } {
  const n = () => Math.floor(Math.random() * 250) + 1;
  const run = `${testInfo.project.name}-${testInfo.workerIndex}-${Date.now()}`;
  return { email: `ana-${run}@example.com`, ip: `10.${n()}.${n()}.${n()}` };
}

/** The six digits Resend's stand-in was asked to send to an address. */
async function codeSentTo(request: APIRequestContext, email: string): Promise<string> {
  let code = '';
  await expect
    .poll(async () => {
      const text = await (
        await request.get(`http://127.0.0.1:${STAND_IN_PORT}/sent?to=${encodeURIComponent(email)}`)
      ).text();
      code = text.match(/\d{6}/)?.[0] ?? '';
      return code;
    })
    .not.toBe('');
  return code;
}

async function openTheMenu(page: Page, testInfo: TestInfo): Promise<{ email: string }> {
  const { email, ip } = visitor(testInfo);
  await page.setExtraHTTPHeaders({ 'CF-Connecting-IP': ip });
  await standInTurnstile(page);
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  return { email };
}

test.describe('free readings, switched on against local stand-ins (free-reading spec §9)', () => {
  // The site's service worker fetches for the page, past Playwright's routes, so the real Turnstile would load.
  test.use({ baseURL: `http://localhost:${FREE_PORT}`, serviceWorkers: 'block' });

  cspTest(
    'writes a free reading through the Worker, and answers a question about it, under the site’s policy',
    async ({ page, request, cspViolations }, testInfo) => {
      // #given the menu with free readings open
      const { email } = await openTheMenu(page, testInfo);
      await expect(page.getByText('A free reading is open now.')).toBeVisible();
      // #when the visitor asks for a code, enters it, and asks a question of the reading
      await page.getByRole('button', { name: 'Ask for a free reading' }).click();
      await page.getByLabel('Your email').fill(email);
      await page.getByRole('button', { name: 'Send me a code' }).click();
      await expect(page.getByLabel('The code')).toBeVisible();
      await page.getByLabel('The code').fill(await codeSentTo(request, email));
      await page.getByRole('button', { name: 'Write my reading' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'The Deer' })).toBeVisible();
      await expect(page.getByText(/written free by Claude Opus\s5\.5/)).toBeVisible();
      await page.getByRole('button', { name: 'Your questions', exact: true }).click();
      await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('And Saturn?');
      await page.getByRole('button', { name: 'Ask', exact: true }).click();
      // #then the reading and its answer are kept, with nothing the policy blocked
      await expect(page.getByRole('main').getByText('Saturn waits.')).toBeVisible();
      expect(cspViolations).toEqual([]);
    },
  );

  test('the free path, opened, has no accessibility violations', async ({ page }, testInfo) => {
    await openTheMenu(page, testInfo);
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect(page.getByLabel('Your email')).toBeVisible();
    const results = await new AxeBuilder({ page }).include('.free').analyze();
    expect(results.violations).toEqual([]);
  });
});

test('shows no free path while free readings are switched off', async ({ page }) => {
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  await expect(page.getByText('Or have it written here, free')).toHaveCount(0);
});

test('says in the footer that a chart leaves the device only for a free reading (free-reading spec §1.2)', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByText(
      'We count page visits with Umami, without cookies. Your birth details stay on your device unless you ask for a free reading; then your chart passes through our server to write it, and isn’t kept.',
    ),
  ).toBeVisible();
});
