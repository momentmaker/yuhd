import { expect, test } from '@playwright/test';
import { REFERENCE_WORKLOAD_MS, throttleRate, timeWorkload, WORKLOAD_ROUNDS } from '../scripts/cpu-calibration';
import { SEED_ID, seedProfile } from './helpers';

/** Spec 8.2: the chart's animation holds a smooth frame rate with the CPU four times slower, measured with a trace. */
test('the chart moves smoothly with the CPU four times slower', async ({ page, browser }, info) => {
  test.skip(
    info.project.name !== 'phone-chromium',
    'CPU throttling and tracing are Chromium-only; a phone is the target',
  );
  test.setTimeout(120_000);
  await seedProfile(page);
  // Four times slower than the reference desktop, whatever this machine is (Part 1 ruling R18).
  const measured = await page.evaluate(timeWorkload, WORKLOAD_ROUNDS);
  const rate = throttleRate(measured);
  info.annotations.push({
    type: 'cpu',
    description: `workload ${measured.toFixed(1)} ms here, ${REFERENCE_WORKLOAD_MS} ms on the reference desktop: throttled ${rate}x`,
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });

  await browser.startTracing(page, { path: info.outputPath('chart-trace.json'), screenshots: false });
  const measuring = page.evaluate(
    (ms) =>
      new Promise<number[]>((resolve) => {
        const frames: number[] = [];
        let last = performance.now();
        const end = last + ms;
        const tick = (now: number): void => {
          frames.push(now - last);
          last = now;
          if (now < end) requestAnimationFrame(tick);
          else resolve(frames);
        };
        requestAnimationFrame(tick);
      }),
    5000,
  );
  await page.getByRole('button', { name: 'Moon', exact: true }).click();
  await page.getByRole('heading', { level: 2, name: 'Human Design', exact: true }).evaluate((heading) => {
    heading.scrollIntoView({ behavior: 'smooth' });
  });
  const frames = (await measuring).slice(1).sort((a, b) => a - b);
  await browser.stopTracing();

  const at = (q: number): number => frames[Math.min(frames.length - 1, Math.floor(frames.length * q))] ?? Infinity;
  info.annotations.push({
    type: 'frames',
    description: `${frames.length} frames: median ${at(0.5).toFixed(1)} ms, 95th percentile ${at(0.95).toFixed(1)} ms`,
  });
  expect(frames.length).toBeGreaterThan(120);
  expect(at(0.5), `median frame ${at(0.5).toFixed(1)} ms`).toBeLessThanOrEqual(17.5);
  expect(at(0.95), `95th-percentile frame ${at(0.95).toFixed(1)} ms`).toBeLessThanOrEqual(34);
});
