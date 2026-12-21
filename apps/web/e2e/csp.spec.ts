import { expect } from '@playwright/test';
import { cspTest, reportingPolicy } from './helpers';

/** Never resolves, so a probe's fetch leaves the machine even if a policy let it. */
const BLOCKED = 'https://csp-probe.invalid/';
const PROBE_WORKER = '/__csp-probe-worker.js';

const sawProbe = (violations: string[]): boolean => violations.some((v) => v.includes('csp-probe.invalid'));

cspTest('the CSP watch catches a violation in the page', async ({ page, cspViolations }) => {
  // #given a watched page under the real headers
  await page.goto('/engine-check');
  // #when the page connects where its policy forbids
  await page.evaluate((url) => fetch(url).catch(() => undefined), BLOCKED);
  // #then the watch has seen it
  await expect.poll(() => sawProbe(cspViolations)).toBe(true);
});

cspTest('the CSP watch catches a violation inside a worker', async ({ page, context, baseURL, cspViolations }) => {
  // #given a watched page, and a worker of its own origin, under the site's policy, that connects where it forbids
  const origin = new URL(baseURL ?? '').origin;
  await context.route(`${origin}${PROBE_WORKER}`, async (route) => {
    const site = (await route.fetch({ url: `${origin}/robots.txt` })).headers();
    await route.fulfill({
      status: 200,
      headers: {
        ...site,
        'content-type': 'text/javascript',
        'content-security-policy': reportingPolicy(site['content-security-policy'] ?? ''),
      },
      body: `fetch(${JSON.stringify(BLOCKED)}).catch(() => undefined);`,
    });
  });
  await page.goto('/engine-check');
  // #when the worker runs
  await page.evaluate((url) => {
    new Worker(url);
  }, PROBE_WORKER);
  // #then the watch has seen the worker's violation, which the page itself never made
  await expect.poll(() => sawProbe(cspViolations)).toBe(true);
});
