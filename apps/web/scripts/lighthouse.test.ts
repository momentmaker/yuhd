import { describe, expect, it } from 'vitest';
import { cpuSlowdownFor, PHONE_SLOWDOWN, REFERENCE_BENCHMARK } from './lighthouse.ts';

describe('cpuSlowdownFor', () => {
  it('throttles the reference desktop by the phone slowdown', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK)).toBe(PHONE_SLOWDOWN);
  });

  it('throttles a machine half as fast half as much, so both run like the same phone', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK / 2)).toBe(PHONE_SLOWDOWN / 2);
  });

  it('never speeds up a machine slower than the reference phone', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK / 8)).toBe(1);
  });

  it('caps the slowdown for machines much faster than the reference', () => {
    expect(cpuSlowdownFor(REFERENCE_BENCHMARK * 4)).toBe(PHONE_SLOWDOWN * 2);
  });

  it('fails fast when Lighthouse reports no benchmark', () => {
    expect(() => cpuSlowdownFor(Number.NaN)).toThrow(/no usable CPU benchmark/);
  });
});
