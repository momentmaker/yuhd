import { describe, expect, it } from 'vitest';
import { bisectInstant } from '../../src/core/bisect.ts';

const TOLERANCE_DAYS = 0.01 / 86_400;
const stepAt = (step: number) => (jd: number) => jd < step;
const thrownBy = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error('expected a throw');
};

describe('bisectInstant', () => {
  it('returns the hi side of the step, within 0.01 s above it', () => {
    const step = 100.123456;
    const found = bisectInstant(stepAt(step), 100, 101);
    expect([found >= step, found - step <= TOLERANCE_DAYS]).toEqual([true, true]);
  });

  it('takes the predicate first, then lo, then hi', () => {
    const found = bisectInstant((jd) => jd < 5, 0, 10);
    expect(Math.abs(found - 5)).toBeLessThanOrEqual(TOLERANCE_DAYS);
  });

  it('finds a step just above lo', () => {
    const step = 100 + 1e-9;
    const found = bisectInstant(stepAt(step), 100, 101);
    expect(found - step).toBeLessThanOrEqual(TOLERANCE_DAYS);
  });

  it('finds a step just below hi', () => {
    const step = 101 - 1e-9;
    const found = bisectInstant(stepAt(step), 100, 101);
    expect(found).toBeGreaterThanOrEqual(step);
  });

  it('throws an internal error naming lo and hi when the predicate is already false at lo', () => {
    expect(thrownBy(() => bisectInstant(stepAt(100), 100, 101))).toMatchObject({
      code: 'internal',
      message: expect.stringMatching(/lo=100.*hi=101/),
    });
  });

  it('throws an internal error naming lo and hi when the predicate is still true at hi', () => {
    expect(thrownBy(() => bisectInstant(stepAt(200), 100, 101))).toMatchObject({
      code: 'internal',
      message: expect.stringMatching(/lo=100.*hi=101/),
    });
  });

  it('stops at the given resolution, within it above the step and with fewer probes', () => {
    const step = 100.123456;
    const countProbes = (resolutionSeconds?: number): { found: number; probes: number } => {
      let probes = 0;
      const isBefore = (jd: number): boolean => {
        probes += 1;
        return jd < step;
      };
      return { found: bisectInstant(isBefore, 100, 101, resolutionSeconds), probes };
    };
    const fine = countProbes();
    const coarse = countProbes(1);
    expect([coarse.found >= step, (coarse.found - step) * 86_400 <= 1, coarse.probes < fine.probes]).toEqual([
      true,
      true,
      true,
    ]);
  });
});
