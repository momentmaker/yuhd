import { describe, expect, it } from 'vitest';
import { bisectInstant } from '../../src/core/bisect.ts';
import { computeJyotish, grahaLongitude } from '../../src/jyotish/jyotish.ts';
import { nakshatraOf, navamsaIndex } from '../../src/jyotish/placements.ts';
import { momentOf } from '../helpers/crossing.ts';
import { inputOf } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const LAHIRI = { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 } as const;
const gandhi = inputOf('gandhi');
const chart = computeJyotish(core, momentOf(core, gandhi.utc), { lat: 21.6422, lon: 69.6093 }, LAHIRI);

describe("Gandhi's chart", () => {
  it('has the published Libra lagna and the Moon in Ashlesha', () => {
    expect(chart.lagna?.sign).toBe('libra');
    expect(chart.grahas.find((g) => g.graha === 'moon')?.nakshatra).toBe('ashlesha');
  });

  it('starts with the Mercury mahadasha on 1855-05-20', () => {
    expect(chart.dashas?.[0].lord).toBe('mercury');
    expect(chart.dashas?.[0].startUtc.slice(0, 10)).toBe('1855-05-20');
  });

  it('has Mercury-Saturn running at birth, 1869-09-09 to 1872-05-19', () => {
    const saturn = chart.dashas?.[0].antars.find((a) => a.lord === 'saturn');
    expect([saturn?.startUtc.slice(0, 10), saturn?.endUtc.slice(0, 10)]).toEqual(['1869-09-09', '1872-05-19']);
  });

  it('puts Ketu opposite Rahu with the same motion', () => {
    const rahu = chart.grahas.find((g) => g.graha === 'rahu');
    const ketu = chart.grahas.find((g) => g.graha === 'ketu');
    expect(((ketu?.lon ?? 0) - (rahu?.lon ?? 0) + 360) % 360).toBeCloseTo(180, 9);
    expect(ketu?.retrograde).toBe(rahu?.retrograde);
  });

  it('gives house lords for all 12 houses', () => {
    expect(chart.houseLords?.map((h) => h.house)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(chart.houseLords?.[0].lord).toBe('venus');
  });
});

describe('without a place', () => {
  it('leaves the lagna, houses and lords null', () => {
    const noPlace = computeJyotish(core, momentOf(core, gandhi.utc), null, LAHIRI);
    expect([noPlace.lagna, noPlace.houseLords, noPlace.grahas[0].house]).toEqual([null, null, null]);
    expect(noPlace.dashas).not.toBeNull();
  });
});

describe('edges at ±1 s', () => {
  const start = momentOf(core, '2026-01-01T00:00:00Z').jdUt;
  const second = 1 / 86_400;

  it('moves the Moon to the next pada and navamsa exactly at the edge', () => {
    const cell = (jd: number): string => {
      const lon = grahaLongitude(core, jd, 'moon', LAHIRI).lon;
      const { index, pada } = nakshatraOf(lon);
      return `${index}:${pada}:${navamsaIndex(lon)}`;
    };
    const first = cell(start);
    const at = bisectInstant((jd) => cell(jd) === first, start, start + 0.5);
    expect(cell(at - second)).toBe(first);
    expect(cell(at + second)).not.toBe(first);
  });

  it('moves the lagna to the next sign exactly at the edge', () => {
    const sign = (jd: number): string | undefined =>
      computeJyotish(core, { jdUt: jd, unixMs: 0 }, { lat: 28.61, lon: 77.21 }, LAHIRI).lagna?.sign;
    const first = sign(start);
    const at = bisectInstant((jd) => sign(jd) === first, start, start + 0.25);
    expect(sign(at - second)).toBe(first);
    expect(sign(at + second)).not.toBe(first);
  });
});
