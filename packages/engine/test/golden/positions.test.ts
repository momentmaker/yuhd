import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds, norm360 } from '../../src/core/angles.ts';
import { parseUtc } from '../../src/core/time.ts';
import { type Body, TROPICAL } from '../../src/core/types.ts';
import inputs from '../fixtures/inputs.json';
import { inputOf, de440Of as refOf, utFromTt } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const PLANETS = ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const;

function offBy(jdUt: number, body: Body, expected: number): number {
  return Math.abs(arcseconds(angularDifference(core.position(jdUt, body, TROPICAL).lon, expected)));
}

function meeusMeanNode(jdTt: number): number {
  const t = (jdTt - 2451545.0) / 36525;
  return norm360(125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + t ** 3 / 467441 - t ** 4 / 60616000);
}

describe('positions against JPL DE440 at matched TT', () => {
  it('keeps the Sun and planets within 0.05″', () => {
    const misses = inputs.cases.flatMap((c) => {
      const ref = refOf(c.id);
      const jdUt = utFromTt(core, ref.jdTt);
      return PLANETS.filter((body) => offBy(jdUt, body, ref.lon[body]) > 0.05).map((body) => `${c.id} ${body}`);
    });
    expect(misses).toEqual([]);
  });

  it('keeps the Moon within 0.1″', () => {
    const misses = inputs.cases.filter(
      (c) => offBy(utFromTt(core, refOf(c.id).jdTt), 'moon', refOf(c.id).lon.moon) > 0.1,
    );
    expect(misses.map((c) => c.id)).toEqual([]);
  });

  it('keeps the true node within 15″ of the osculating node', () => {
    const misses = inputs.cases.filter(
      (c) => offBy(utFromTt(core, refOf(c.id).jdTt), 'true-node', refOf(c.id).trueNode) > 15,
    );
    expect(misses.map((c) => c.id)).toEqual([]);
  });

  it('keeps the mean node within 20″ of the Meeus polynomial', () => {
    const misses = inputs.cases.filter((c) => {
      const ref = refOf(c.id);
      return offBy(utFromTt(core, ref.jdTt), 'mean-node', meeusMeanNode(ref.jdTt)) > 20;
    });
    expect(misses.map((c) => c.id)).toEqual([]);
  });
});

describe('delta T against Skyfield, 1800-2026', () => {
  it('stays within 1 s', () => {
    const misses = inputs.cases
      .filter((c) => Number(c.utc.slice(0, 4)) <= 2026)
      .filter((c) => {
        const ref = refOf(c.id);
        return Math.abs(core.deltaTSeconds(utFromTt(core, ref.jdTt)) - ref.deltaTSeconds) > 1;
      });
    expect(misses.map((c) => c.id)).toEqual([]);
  });
});

describe('pre-1972 input is UT1', () => {
  it("puts Gandhi's 1869 Moon where DE440 has it when the input is read as UT1", () => {
    const jdUt = core.toJulian(parseUtc(inputOf('gandhi').utc, 'utc')).jdUt;
    expect(offBy(jdUt, 'moon', refOf('gandhi').lon.moon)).toBeLessThan(1);
  });
});
