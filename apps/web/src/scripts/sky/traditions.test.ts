import { describe, expect, it } from 'vitest';
import { factsFor, fourPillars, gateOf, nakshatraOf, pillarChars, readingsNow, solarTermOf } from './traditions';

const TOKYO_LON = 139.69;
const tonight = new Date(Date.UTC(2026, 11, 17, 12, 40));

describe('Human Design gates', () => {
  it('puts the March equinox point in gate 25', () => {
    expect(gateOf(0).gate).toBe(25);
  });

  it('starts gate 17 at 3°52′30″ Aries', () => {
    expect(gateOf(3.876)).toMatchObject({ gate: 17, line: 1 });
  });

  it('puts the Sun of 17 December 2026 in gate 11, line 4, with the Earth in gate 12', () => {
    const facts = factsFor(tonight, TOKYO_LON);
    expect(facts.sun).toMatchObject({ gate: 11, line: 4, name: 'Peace' });
    expect(facts.earth.gate).toBe(12);
  });
});

describe('nakshatras', () => {
  it('starts Ashwini at the Lahiri zero point', () => {
    const jan2000 = new Date(Date.UTC(2000, 0, 1, 12));
    expect(nakshatraOf(23.86, jan2000).nakshatra.name).toBe('Ashwini');
    expect(nakshatraOf(23.84, jan2000).nakshatra.name).toBe('Revati');
  });

  it('finds the Moon with Saturn in Uttara Bhadrapada on 17 December 2026', () => {
    const facts = factsFor(tonight, TOKYO_LON);
    expect(facts.moon.nakshatra.name).toBe('Uttara Bhadrapada');
    expect(facts.moon.companions).toContain('Saturn');
  });
});

describe('solar terms', () => {
  it('names the term from the Sun longitude', () => {
    expect(solarTermOf(0)).toBe('Spring Equinox');
    expect(solarTermOf(265.6)).toBe('Major Snow');
    expect(solarTermOf(315)).toBe('Start of Spring');
  });
});

describe('four pillars', () => {
  it('gives 甲子 for the day the People’s Republic was founded, 1 October 1949', () => {
    expect(pillarChars(fourPillars(new Date(Date.UTC(1949, 9, 1, 4)), 116.41).day)).toBe('甲子');
  });

  it('gives 戊午 for 1 January 2000 at noon in Greenwich', () => {
    expect(pillarChars(fourPillars(new Date(Date.UTC(2000, 0, 1, 12)), 0).day)).toBe('戊午');
  });

  it('reads 17 December 2026, 21:40 in Tokyo as 丙午 year, 庚子 month, 乙丑 day, 丁亥 hour', () => {
    const p = fourPillars(tonight, TOKYO_LON);
    expect([p.year, p.month, p.day, p.hour].map(pillarChars)).toEqual(['丙午', '庚子', '乙丑', '丁亥']);
  });

  it('keeps the old year until the Start of Spring', () => {
    expect(pillarChars(fourPillars(new Date(Date.UTC(2026, 1, 3, 0)), TOKYO_LON).year)).toBe('乙巳');
    expect(pillarChars(fourPillars(new Date(Date.UTC(2026, 1, 5, 0)), TOKYO_LON).year)).toBe('丙午');
  });

  it('turns the day at 23:00 true solar time', () => {
    const before = fourPillars(new Date(Date.UTC(2026, 11, 17, 22, 30)), 0);
    const after = fourPillars(new Date(Date.UTC(2026, 11, 17, 23, 30)), 0);
    expect(before.solarHours).toBeLessThan(23);
    expect(after.solarHours).toBeGreaterThan(23);
    expect(pillarChars(before.day)).toBe('乙丑');
    expect(pillarChars(after.day)).toBe('丙寅');
    expect(pillarChars(after.hour)).toBe('戊子');
  });
});

describe('readings of a moment', () => {
  it('writes one reading per tradition, each with a citation in the engine grammar', () => {
    const readings = readingsNow(factsFor(tonight, TOKYO_LON));
    expect(readings.map((r) => r.tradition)).toEqual(['jyotish', 'human-design', 'bazi']);
    expect(readings.map((r) => r.cite)).toEqual([
      expect.stringMatching(/^jy:moon:nakshatra:uttara-bhadrapada:[1-4]$/),
      'hd:gate:11.4',
      'bz:pillar:day:yi-chou',
    ]);
  });
});
