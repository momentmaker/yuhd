import { describe, expect, it } from 'vitest';
import { REFERENCE_WORKLOAD_MS, throttleRate, timeWorkload } from './cpu-calibration.ts';
import { PHONE_SLOWDOWN } from './lighthouse.ts';

describe('throttleRate', () => {
  it('slows the reference desktop by the phone slowdown', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS)).toBe(PHONE_SLOWDOWN);
  });

  it('slows a runner 2.65 times slower than the reference by 1.51, so both run like the same phone', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS * 2.65)).toBe(1.51);
  });

  it('never speeds up a machine slower than the reference phone', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS * 8)).toBe(1);
  });

  it('caps the slowdown for a machine much faster than the reference', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS / 4)).toBe(PHONE_SLOWDOWN * 2);
  });

  it('fails fast when the workload gave no usable time', () => {
    expect(() => throttleRate(Number.NaN)).toThrow(/no usable time/);
  });
});

describe('timeWorkload', () => {
  it('times the work in milliseconds', () => {
    expect(timeWorkload(10_000)).toBeGreaterThanOrEqual(0);
  });
});
