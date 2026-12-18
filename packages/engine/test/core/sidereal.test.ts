import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds } from '../../src/core/angles.ts';
import { TROPICAL } from '../../src/core/types.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const jd1990 = core.toJulian({ year: 1990, month: 12, day: 30, hour: 13, minute: 49, second: 32 }).jdUt;

describe('sidereal values', () => {
  it('matches tropical minus the ayanamsa from get_ayanamsa_ex_ut exactly', () => {
    const tropical = core.position(jd1990, 'sun', TROPICAL).lon;
    const sidereal = core.position(jd1990, 'sun', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon;
    const ayanamsa = core.ayanamsa(jd1990, 'lahiri');
    expect(Math.abs(arcseconds(angularDifference(tropical - ayanamsa, sidereal)))).toBeLessThan(0.001);
  });

  it('separates Lahiri from True Chitra by tens of arcseconds (the old mislabel)', () => {
    const lahiri = core.position(jd1990, 'sun', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon;
    const chitra = core.position(jd1990, 'sun', { kind: 'sidereal', ayanamsa: 'true-citra' }).lon;
    const gap = Math.abs(arcseconds(angularDifference(lahiri, chitra)));
    expect(gap).toBeGreaterThan(30);
    expect(gap).toBeLessThan(80);
  });

  it('sets the sidereal mode before every call', () => {
    const first = core.position(jd1990, 'moon', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon;
    core.position(jd1990, 'moon', { kind: 'sidereal', ayanamsa: 'raman' });
    expect(core.position(jd1990, 'moon', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon).toBe(first);
  });
});

describe('ascendant', () => {
  it('is the tropical ascendant minus the ayanamsa when sidereal', () => {
    const tropical = core.ascendant(jd1990, 51.5, -0.13, TROPICAL).asc;
    const sidereal = core.ascendant(jd1990, 51.5, -0.13, { kind: 'sidereal', ayanamsa: 'lahiri' }).asc;
    const ayanamsa = core.ayanamsa(jd1990, 'lahiri');
    expect(Math.abs(arcseconds(angularDifference(tropical - ayanamsa, sidereal)))).toBeLessThan(1);
  });
});

describe('time helpers', () => {
  it('finds the next Sun crossing after a start date', () => {
    const equinox = core.sunCrossing(
      0,
      core.toJulian({ year: 2026, month: 1, day: 1, hour: 0, minute: 0, second: 0 }).jdUt,
    );
    const expected = core.toJulian({ year: 2026, month: 3, day: 20, hour: 14, minute: 46, second: 0 }).jdUt;
    expect(Math.abs(equinox - expected) * 1440).toBeLessThan(2);
  });

  it('treats a negative target longitude as its 0-360 equivalent', () => {
    const from = core.toJulian({ year: 2026, month: 1, day: 1, hour: 0, minute: 0, second: 0 }).jdUt;
    expect(core.sunCrossing(-90, from)).toBe(core.sunCrossing(270, from));
  });

  it('returns Greenwich sidereal time in hours', () => {
    expect(core.siderealTimeHours(2451545.0)).toBeCloseTo(18.697, 2);
  });

  it('returns the equation of time in minutes', () => {
    const nov3 = core.toJulian({ year: 2026, month: 11, day: 3, hour: 12, minute: 0, second: 0 }).jdUt;
    expect(core.equationOfTimeMinutes(nov3)).toBeCloseTo(16.4, 0);
  });
});
