import { describe, expect, it } from 'vitest';
import { angularDifference } from '../../src/core/angles.ts';
import { earth } from '../../src/earth/earth.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { EARTH_BODIES } from '../../src/ids/vocab.ts';
import overhead from '../fixtures/de440-overhead.json';
import inputs from '../fixtures/inputs.json';
import { errorCodeOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const TOKYO: BirthInput = { time: { known: true, utc: '1990-12-30T13:49:32Z' }, lat: 35.68, lon: 139.69, sex: null };
const LISBON = { lat: 38.72, lon: -9.13 };
const window = (startUtc: string, endUtc: string): BirthInput => ({
  ...TOKYO,
  time: { known: false, windowStartUtc: startUtc, windowEndUtc: endUtc },
});

describe('the Earth under a birth sky', () => {
  it('puts each body straight above the place JPL DE440 does, within 0.01°', () => {
    // #given the 243 reference moments and the points DE440 gives
    const places = overhead.cases as Record<string, Record<string, number[]>>;
    const misses: string[] = [];
    for (const c of inputs.cases) {
      // #when the engine reports the Earth at each
      const report = earth(runtime, { ...TOKYO, time: { known: true, utc: c.utc } }, []);
      for (const point of report.overhead) {
        const [lat = Number.NaN, lon = Number.NaN] = places[c.id]?.[point.body] ?? [];
        const across = Math.abs(angularDifference(point.lon, lon)) * Math.cos((lat * Math.PI) / 180);
        // #then every point is within about a kilometer
        if (!(Math.hypot(point.lat - lat, across) < 0.01)) misses.push(`${c.id} ${point.body}`);
      }
    }
    expect(misses).toEqual([]);
  });

  it('gives the seven bodies in one order, and an exact birth no sweep', () => {
    const report = earth(runtime, TOKYO, []);
    expect(report.overhead.map((p) => p.body)).toEqual([...EARTH_BODIES]);
    expect(report.sweepDeg).toBe(0);
    for (const p of report.overhead) expect([p.south, p.north]).toEqual([p.lat, p.lat]);
  });

  it('gives the sidereal sign rising at each place, in the order asked', () => {
    const report = earth(runtime, TOKYO, [{ lat: TOKYO.lat, lon: TOKYO.lon }, LISBON]);
    expect(report.rising).toEqual(['virgo', 'aries']);
  });

  it('turns the Earth by the birth range, half each way, and stands at its middle', () => {
    // #given a birth known within 15 minutes
    const range = earth(runtime, window('1990-12-30T13:34:32Z', '1990-12-30T14:04:32Z'), []);
    const exact = earth(runtime, TOKYO, []);
    // #then a quarter of an hour is 3.76° of turning
    expect(range.sweepDeg).toBeCloseTo(3.76, 2);
    range.overhead.forEach((p, i) => {
      expect(Math.abs(angularDifference(p.lon, exact.overhead[i]?.lon ?? Number.NaN))).toBeLessThan(0.01);
    });
  });

  it('bounds each latitude over the whole range', () => {
    const day = earth(runtime, window('1990-12-22T15:00:00Z', '1990-12-23T15:00:00Z'), []);
    const moon = day.overhead.find((p) => p.body === 'moon');
    const saturn = day.overhead.find((p) => p.body === 'saturn');
    expect((moon?.north ?? 0) - (moon?.south ?? 0)).toBeGreaterThan(1);
    expect((saturn?.north ?? 0) - (saturn?.south ?? 0)).toBeLessThan(0.1);
    for (const p of day.overhead) {
      expect(p.south).toBeLessThanOrEqual(p.lat);
      expect(p.north).toBeGreaterThanOrEqual(p.lat);
    }
  });

  it('keeps a rising sign only where it holds for the whole range', () => {
    // #given Tokyo, where Virgo has just begun to rise, and Lisbon, well inside Aries
    const range = window('1990-12-30T13:34:32Z', '1990-12-30T14:04:32Z');
    // #then the one that changes in the range is not known
    expect(earth(runtime, range, [{ lat: 35.68, lon: 139.69 }, LISBON]).rising).toEqual([null, 'aries']);
  });

  it('knows no rising sign when the time is not known', () => {
    const day = window('1990-12-29T15:00:00Z', '1990-12-30T15:00:00Z');
    expect(earth(runtime, day, [LISBON]).rising).toEqual([null]);
  });

  it('uses the ayanamsa the chart does', () => {
    // #given a place where the two ayanamsas fall on either side of a sign's edge
    const place = { lat: 0, lon: 14 };
    expect(earth(runtime, TOKYO, [place]).rising).toEqual(['aries']);
    expect(earth(runtime, TOKYO, [place], { jyotish: { ayanamsa: 'raman' } }).rising).toEqual(['taurus']);
  });

  it.each([
    ['not a list', 'Lisbon'],
    ['a pole', [{ lat: 90, lon: 0 }]],
    ['a longitude past 180', [{ lat: 0, lon: 181 }]],
    ['a missing number', [{ lat: 10 }]],
    ['more places than a reading asks about', Array.from({ length: 9 }, () => LISBON)],
  ])('refuses places that are %s', (_why, places) => {
    expect(errorCodeOf(() => earth(runtime, TOKYO, places as never))).toBe('invalid-input');
  });
});
