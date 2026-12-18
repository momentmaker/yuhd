import { describe, expect, it } from 'vitest';
import { defaultFetcher } from '../../src/core/ephemeris-files.ts';
import { createOwnBackend } from '../../src/core/own-backend.ts';
import { createPositionCore } from '../../src/core/position-core.ts';
import { AYANAMSAS, BODIES, FULL_PRECISION_END_JD, FULL_PRECISION_START_JD } from '../../src/core/swiss-constants.ts';
import { TROPICAL } from '../../src/core/types.ts';
import { errorCodeOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core, swiss } = await sharedRuntime();
const J2000 = 2451545.0;

describe('position core on own SE 2.10.04 build with DE441 files', () => {
  it('reports the bundled Swiss Ephemeris version', () => {
    expect(core.swissVersion()).toBe('2.10.04');
  });

  it('records both DE441 files in its metadata', () => {
    expect(swiss.ephemeris.map((e) => e.file)).toEqual(['sepl_18.se1', 'semo_18.se1']);
  });

  it('converts UTC to UT and TT Julian days', () => {
    const { jdUt, jdTt } = core.toJulian({ year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0 });
    expect(Math.abs(jdUt - J2000) * 86_400).toBeLessThan(1);
    expect((jdTt - jdUt) * 86_400).toBeCloseTo(63.8, 0);
  });

  it('returns delta T in seconds', () => {
    expect(core.deltaTSeconds(J2000)).toBeCloseTo(63.8, 0);
  });

  it('places the apparent Sun near 280.37° at J2000 from the Swiss files', () => {
    const sun = core.position(J2000, 'sun', TROPICAL);
    expect(sun.lon).toBeCloseTo(280.37, 2);
    expect(sun.source).toBe('swiss');
    expect(sun.speed).toBeGreaterThan(0.9);
  });

  it('falls back to Moshier with a flag for 1750, outside the files', () => {
    const jd1750 = core.toJulian({ year: 1750, month: 6, day: 1, hour: 0, minute: 0, second: 0 }).jdUt;
    expect(core.position(jd1750, 'moon', TROPICAL).source).toBe('moshier');
  });

  it('uses the files at both ends of the full-precision range', () => {
    const first = core.toJulian({ year: 1800, month: 1, day: 2, hour: 0, minute: 1, second: 0 }).jdUt;
    const last = core.toJulian({ year: 2399, month: 12, day: 30, hour: 23, minute: 58, second: 0 }).jdUt;
    expect(core.position(first, 'moon', TROPICAL).source).toBe('swiss');
    expect(core.position(last, 'moon', TROPICAL).source).toBe('swiss');
  });

  it.each(BODIES)('serves %s from the files at both edges of the full-precision window', (body) => {
    expect(core.position(FULL_PRECISION_START_JD, body, TROPICAL).source).toBe('swiss');
    expect(core.position(FULL_PRECISION_END_JD - 1e-6, body, TROPICAL).source).toBe('swiss');
  });

  // the mean node is analytic in Swiss, so it never reports a Moshier source
  it.each(BODIES.filter((body) => body !== 'mean-node'))(
    'falls back to Moshier for %s a day beyond the file coverage',
    (body) => {
      expect(core.position(2378495.5, body, TROPICAL).source).toBe('moshier');
      expect(core.position(2597642.5, body, TROPICAL).source).toBe('moshier');
    },
  );

  it('refuses a silent Moshier fallback inside the full-precision window when a file is missing', async () => {
    const bare = createPositionCore(await createOwnBackend(defaultFetcher), []);
    expect(errorCodeOf(() => bare.position(J2000, 'moon', TROPICAL))).toBe('ephemeris-load-failed');
  });

  it('names the full-precision window when it refuses a Moshier fallback', async () => {
    const bare = createPositionCore(await createOwnBackend(defaultFetcher), []);
    expect(() => bare.position(J2000, 'moon', TROPICAL)).toThrow('full-precision window 1800-01-02 to 2399-12-30 UT');
  });

  it('rejects a date Swiss cannot convert', () => {
    const feb30 = { year: 2023, month: 2, day: 30, hour: 0, minute: 0, second: 0 };
    expect(errorCodeOf(() => core.toJulian(feb30))).toBe('invalid-input');
  });
});

describe('vocabulary derived from the Swiss id tables', () => {
  it('lists every body once', () => {
    expect(BODIES).toHaveLength(12);
    expect(new Set(BODIES).size).toBe(12);
  });

  it('lists every ayanamsa once', () => {
    expect([...AYANAMSAS].sort()).toEqual(['krishnamurti', 'lahiri', 'raman', 'true-citra', 'true-pushya']);
  });
});
