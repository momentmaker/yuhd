import { describe, expect, it } from 'vitest';
import { DEFAULT_CONVENTIONS, resolveConventions } from '../../src/envelope/conventions.ts';
import { MAX_WINDOW_SECONDS, validateInput } from '../../src/envelope/input.ts';
import { errorFieldOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const known = { time: { known: true, utc: '1990-12-30T13:49:32Z' }, lat: 35.68, lon: 139.69, sex: null };
const windowOf = (start: string, end: string) => ({
  time: { known: false, windowStartUtc: start, windowEndUtc: end },
  lat: 35.68,
  lon: 139.69,
  sex: 'female',
});

describe('validateInput', () => {
  it('accepts a known instant', () => {
    expect(validateInput(core, known).kind).toBe('known');
  });

  it.each([
    [{ ...known, lat: 90.0001 }, 'lat'],
    [{ ...known, lat: 90 }, 'lat'],
    [{ ...known, lat: -90 }, 'lat'],
    [{ ...known, lat: Number.NaN }, 'lat'],
    [{ ...known, lon: -180.5 }, 'lon'],
    [{ ...known, lon: Number.POSITIVE_INFINITY }, 'lon'],
    [null, 'input'],
    [{ ...known, sex: undefined }, 'sex'],
    [{ ...known, sex: 'other' }, 'sex'],
    [{ ...known, time: { known: true, utc: '1582-12-31T00:00:00Z' } }, 'time.utc'],
    [{ ...known, time: { known: 'yes' } }, 'time'],
    [windowOf('2000-06-15T12:00:00Z', '2000-06-15T00:00:00Z'), 'time.windowEndUtc'],
    [windowOf('2000-06-15T00:00:00Z', '2000-06-15T00:00:00Z'), 'time.windowEndUtc'],
    [windowOf('2000-06-15T00:00:00Z', '2000-06-16T12:00:01Z'), 'time.windowEndUtc'],
  ])('rejects %j naming %s', (input, field) => {
    expect(errorFieldOf(() => validateInput(core, input))).toBe(field);
  });

  it('accepts a window of exactly 36 hours and finds its midpoint', () => {
    const v = validateInput(core, windowOf('2000-06-15T00:00:00Z', '2000-06-16T12:00:00Z'));
    if (v.kind !== 'window') throw new Error('expected a window');
    expect(v.durationSeconds).toBe(MAX_WINDOW_SECONDS);
    expect(new Date(v.mid.unixMs).toISOString()).toBe('2000-06-15T18:00:00.000Z');
  });
});

describe('resolveConventions', () => {
  it('returns the defaults', () => {
    expect(resolveConventions()).toEqual(DEFAULT_CONVENTIONS);
  });

  it('switches one field and keeps the rest', () => {
    const c = resolveConventions({ jyotish: { ayanamsa: 'true-citra' } });
    expect([c.jyotish.ayanamsa, c.jyotish.node]).toEqual(['true-citra', 'mean']);
  });

  it.each([
    [{ jyotish: { ayanamsa: 'fagan' } }, 'conventions.jyotish.ayanamsa'],
    [{ fixed: { houses: 'placidus' } }, 'conventions.fixed'],
    [{ bazi: { dayRollover: '23:30' } }, 'conventions.bazi.dayRollover'],
    [{ humanDesign: { arc: 90 } }, 'conventions.humanDesign.arc'],
    [{ planets: {} }, 'conventions.planets'],
    [{ toString: {} }, 'conventions.toString'],
    [{ jyotish: { constructor: 1 } }, 'conventions.jyotish.constructor'],
    [JSON.parse('{"__proto__": {"x": 1}}'), 'conventions.__proto__'],
  ])('rejects %j naming %s', (override, field) => {
    expect(errorFieldOf(() => resolveConventions(override))).toBe(field);
  });
});
