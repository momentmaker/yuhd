import { describe, expect, it } from 'vitest';
import packageJson from '../../package.json' with { type: 'json' };
import { buildChart } from '../../src/envelope/envelope.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { ENGINE_VERSION } from '../../src/version.ts';
import { errorFieldOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const fixed = (iso: string) => () => new Date(iso);
const gandhi: BirthInput = {
  time: { known: true, utc: '1869-10-02T02:33:26Z' },
  lat: 21.6422,
  lon: 69.6093,
  sex: 'male',
};
const codes = (input: BirthInput): string[] => buildChart(runtime, input).warnings.map((w) => w.code);

describe('chart envelope v1', () => {
  const envelope = buildChart(runtime, gandhi, undefined, { now: fixed('2026-12-17T00:00:00Z') });

  it('carries schema, engine, conventions and the three charts', () => {
    expect(envelope.schema).toBe(1);
    expect(envelope.engine.swiss.ephemeris.map((e) => e.header)).toEqual([
      expect.stringContaining('DE441'),
      expect.stringContaining('DE441'),
    ]);
    expect(envelope.conventions.jyotish.ayanamsa).toBe('lahiri');
    expect([envelope.sensitivity, envelope.windowVariation]).toEqual([null, null]);
    expect(envelope.jyotish.lagna?.sign).toBe('libra');
  });

  it('is byte-identical for the same input apart from computedAt', () => {
    const again = buildChart(runtime, gandhi, undefined, { now: fixed('2030-01-01T00:00:00Z') });
    const strip = (e: typeof envelope) => JSON.stringify({ ...e, computedAt: '' });
    expect(strip(again)).toBe(strip(envelope));
    expect(JSON.stringify(buildChart(runtime, gandhi, undefined, { now: fixed('2026-12-17T00:00:00Z') }))).toBe(
      JSON.stringify(envelope),
    );
  });

  it('reports the package version from a constant kept equal to package.json', () => {
    expect([envelope.engine.version, ENGINE_VERSION]).toEqual([packageJson.version, packageJson.version]);
  });

  it('records a switched convention', () => {
    expect(buildChart(runtime, gandhi, { jyotish: { ayanamsa: 'true-citra' } }).conventions.jyotish.ayanamsa).toBe(
      'true-citra',
    );
  });

  it('rejects bad input naming the field', () => {
    expect(errorFieldOf(() => buildChart(runtime, { ...gandhi, lon: 200 }))).toBe('lon');
  });
});

describe('stored input', () => {
  it('keeps only the validated fields of a known time, in a fixed key order', () => {
    const noisy = {
      sex: 'male',
      callback: () => 'not data',
      lon: 69.6093,
      lat: 21.6422,
      note: 'extra',
      time: { utc: '1869-10-02T02:33:26Z', zone: 'Asia/Kolkata', known: true },
    } as unknown as BirthInput;
    expect(JSON.stringify(buildChart(runtime, noisy).input)).toBe(JSON.stringify(gandhi));
  });

  it('keeps only the validated fields of a window, in a fixed key order', () => {
    const noisy = {
      lat: 21.6422,
      sex: null,
      time: {
        windowEndUtc: '1869-10-03T00:00:00Z',
        label: () => 'day',
        windowStartUtc: '1869-10-02T00:00:00Z',
        known: false,
      },
      lon: 69.6093,
    } as unknown as BirthInput;
    expect(JSON.stringify(buildChart(runtime, noisy).input)).toBe(
      JSON.stringify({
        time: { known: false, windowStartUtc: '1869-10-02T00:00:00Z', windowEndUtc: '1869-10-03T00:00:00Z' },
        lat: 21.6422,
        lon: 69.6093,
        sex: null,
      }),
    );
  });
});

describe('warnings', () => {
  it('has none for a normal chart with sex given', () => {
    expect(codes(gandhi)).toEqual([]);
  });

  it('omits luck pillars without sex, never assuming a direction', () => {
    expect(codes({ ...gandhi, sex: null })).toEqual(['luck-pillars-omitted']);
    expect(buildChart(runtime, { ...gandhi, sex: null }).bazi.luck).toBeNull();
  });

  it('warns, and does not fail, when the design moment falls before the DE441 files', () => {
    expect(codes({ ...gandhi, time: { known: true, utc: '1800-02-01T12:00:00Z' } })).toEqual(['moshier-ephemeris']);
  });

  it('warns for dates outside 1800-01-02 to 2399-12-30 UT', () => {
    expect(codes({ ...gandhi, time: { known: true, utc: '1750-06-01T12:00:00Z' } })).toEqual(['moshier-ephemeris']);
  });

  it('names the full-precision window in the Moshier warning', () => {
    const [warning] = buildChart(runtime, { ...gandhi, time: { known: true, utc: '1750-06-01T12:00:00Z' } }).warnings;
    expect(warning.message).toContain('outside 1800-01-02 to 2399-12-30 UT');
  });

  it.each([
    [78.22, 15.65],
    [89.99, 0],
    [-70, 0],
  ])('warns at latitude %d and still gives a finite ascendant', (lat, lon) => {
    const e = buildChart(runtime, { ...gandhi, time: { known: true, utc: '1990-12-30T13:49:32Z' }, lat, lon });
    expect(e.warnings.map((w) => w.code)).toEqual(['high-latitude']);
    expect(Number.isFinite(e.jyotish.lagna?.lon)).toBe(true);
  });

  it('flags an unknown time and fills windowVariation', () => {
    const e = buildChart(runtime, {
      ...gandhi,
      time: { known: false, windowStartUtc: '1990-12-30T00:00:00Z', windowEndUtc: '1990-12-31T00:00:00Z' },
    });
    expect(e.warnings.map((w) => w.code)).toEqual(['time-unknown']);
    expect(e.windowVariation).not.toBeNull();
    expect(e.sensitivity).toBeNull();
  });
});
