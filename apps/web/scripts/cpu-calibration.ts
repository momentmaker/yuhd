import { PHONE_SLOWDOWN } from './lighthouse.ts';

/** Rounds of the workload: about 41 ms on the reference desktop, long enough to time and short enough to repeat. */
export const WORKLOAD_ROUNDS = 6_000_000;
/** The workload's median in headless Chromium on the reference desktop (Apple M5 Pro), measured 2026-12-19. */
export const REFERENCE_WORKLOAD_MS = 41;

/**
 * A fixed piece of JavaScript work, run five times; the median time in milliseconds. It is self-contained, so
 * Playwright can send it to the page with `page.evaluate`.
 */
export function timeWorkload(rounds: number): number {
  const times: number[] = [];
  let sink = 0;
  for (let run = 0; run < 5; run += 1) {
    const start = performance.now();
    let x = 0;
    for (let i = 0; i < rounds; i += 1) x = (x + Math.sqrt(i) * Math.sin(i)) % 1000003;
    times.push(performance.now() - start);
    sink += x;
  }
  times.sort((a, b) => a - b);
  // The sum is read, so no engine can drop the loop as dead code.
  return (times[2] ?? Number.NaN) + (sink === Number.POSITIVE_INFINITY ? 1 : 0);
}

/** The CPU throttling rate that makes this machine run like the reference phone (Part 1 ruling R18, for frames). */
export function throttleRate(measuredMs: number): number {
  if (!Number.isFinite(measuredMs) || measuredMs <= 0) {
    throw new Error(`The CPU workload gave no usable time (got ${measuredMs} ms)`);
  }
  const rate = (PHONE_SLOWDOWN * REFERENCE_WORKLOAD_MS) / measuredMs;
  return Math.round(Math.min(PHONE_SLOWDOWN * 2, Math.max(1, rate)) * 100) / 100;
}
