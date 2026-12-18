import { describe, expect, it } from 'vitest';
import { defaultFetcher } from '../../src/core/ephemeris-files.ts';
import { createOwnBackend } from '../../src/core/own-backend.ts';
import { createPositionCore, isFullPrecision } from '../../src/core/position-core.ts';
import { loadRuntime } from '../../src/core/runtime.ts';
import { FULL_PRECISION_END_JD, FULL_PRECISION_START_JD } from '../../src/core/swiss-constants.ts';
import { TROPICAL } from '../../src/core/types.ts';

describe('loadRuntime load checks', () => {
  it('rejects a module that reports another Swiss version', async () => {
    const real = await createOwnBackend(defaultFetcher);
    await expect(loadRuntime({ backend: async () => ({ ...real, version: () => '2.10.03' }) })).rejects.toMatchObject({
      code: 'wasm-load-failed',
    });
  });

  it('rejects a runtime whose canary position cannot use the DE441 files', async () => {
    const real = await createOwnBackend(defaultFetcher);
    await expect(loadRuntime({ backend: async () => ({ ...real, writeFile: () => {} }) })).rejects.toMatchObject({
      code: 'ephemeris-load-failed',
    });
  });
});

describe('full-precision window edges', () => {
  it.each([
    ['just before 1800-01-02', false, FULL_PRECISION_START_JD - 1e-6],
    ['1800-01-02 00:00', true, FULL_PRECISION_START_JD],
    ['just before 2399-12-31', true, FULL_PRECISION_END_JD - 1e-6],
    ['2399-12-31 00:00', false, FULL_PRECISION_END_JD],
  ])('isFullPrecision at %s is %s', (_label, expected, jd) => {
    expect(isFullPrecision(jd)).toBe(expected);
  });

  it('falls back to Moshier before 1800-01-02 and from 2399-12-31 but throws at the first instant of the window without files', async () => {
    const bare = createPositionCore(await createOwnBackend(defaultFetcher), []);
    const jd = (year: number, month: number, day: number, hour: number, minute: number): number =>
      bare.toJulian({ year, month, day, hour, minute, second: 0 }).jdUt;
    expect(bare.position(jd(1800, 1, 1, 23, 58), 'moon', TROPICAL).source).toBe('moshier');
    expect(() => bare.position(jd(1800, 1, 2, 0, 1), 'moon', TROPICAL)).toThrowError(
      expect.objectContaining({ code: 'ephemeris-load-failed' }),
    );
    expect(bare.position(jd(2399, 12, 31, 0, 1), 'moon', TROPICAL).source).toBe('moshier');
  });
});
