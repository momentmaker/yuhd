import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds } from '../../src/core/angles.ts';
import { momentFromJd } from '../../src/core/time.ts';
import { computeJyotish, grahaLongitude } from '../../src/jyotish/jyotish.ts';
import { dasamsaIndex, nakshatraOf, navamsaIndex } from '../../src/jyotish/placements.ts';
import { GRAHAS } from '../../src/jyotish/tables.ts';
import { vimshottari } from '../../src/jyotish/vimshottari.ts';
import pyjhora from '../fixtures/pyjhora-reference.json';
import { momentOf } from '../helpers/crossing.ts';
import { inputOf, utFromTt } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const LAHIRI = { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 } as const;
const cases = Object.entries(pyjhora.cases);

function cell(lon: number): string {
  const { index, pada } = nakshatraOf(lon);
  return `${index}:${pada}:${navamsaIndex(lon)}:${dasamsaIndex(lon)}`;
}

describe('Jyotish against PyJHora 5.0.6', () => {
  it('covers the 233 cases with a place', () => {
    expect(cases).toHaveLength(233);
  });

  it('matches nakshatra, pada, D9 and D10 exactly for every graha at the reference TT', () => {
    const misses = cases.flatMap(([id, ref]) => {
      const jdUt = utFromTt(core, ref.jdTt);
      return GRAHAS.filter((g) => {
        const ours = cell(grahaLongitude(core, jdUt, g, LAHIRI).lon);
        const r = ref.grahas[g];
        return ours !== `${r.nakshatra[0]}:${r.nakshatra[1]}:${r.d9}:${r.d10}`;
      }).map((g) => `${id} ${g}`);
    });
    expect(misses).toEqual([]);
  });

  it('keeps every lagna within 1″ at the reference UT1 (the old engine was off by up to 4.4°)', () => {
    const misses = cases.filter(([id, ref]) => {
      const input = inputOf(id);
      const chart = computeJyotish(
        core,
        momentFromJd(momentOf(core, input.utc), ref.jdUt),
        { lat: input.lat ?? 0, lon: input.lon ?? 0 },
        LAHIRI,
      );
      if (!chart.lagna) return true;
      return Math.abs(arcseconds(angularDifference(chart.lagna.lon, ref.lagna.lon))) > 1;
    });
    expect(misses.map(([id]) => id)).toEqual([]);
  });

  it('keeps maha and antar boundaries within 1 s, Moon at the reference TT, anchored at the reference UT1', () => {
    const misses = cases.filter(([_id, ref]) => {
      const moon = grahaLongitude(core, utFromTt(core, ref.jdTt), 'moon', LAHIRI).lon;
      const ours = vimshottari(ref.jdUt, moon, LAHIRI.dashaYearDays).flatMap((m) =>
        m.antars.map((a) => [m.lord, a.lord, a.startJd]),
      );
      return ref.vimshottari.some(([maha, antar, start], i) => {
        const [m, a, s] = ours[i];
        return m !== maha || a !== antar || Math.abs((s as number) - (start as number)) * 86_400 > 1;
      });
    });
    expect(misses.map(([id]) => id)).toEqual([]);
  });
});

describe('Delta T of the engine (SE 2.10.04) against the PyJHora reference (SE 2.10.03)', () => {
  const diffs = cases.map(([id, ref]) => ({
    id,
    year: 2000 + (ref.jdUt - 2451544.5) / 365.2425,
    diff: core.deltaTSeconds(ref.jdUt) - ref.deltaTSeconds,
  }));

  // [label, from year, to year, case count, lowest allowed diff, highest allowed diff], in seconds.
  // Bounds are the measured extremes plus about 15%. Both versions use the same table from 1962-01-01.
  it.each([
    ['1800-1900 (observed 0.0104 to 0.0226)', 1800, 1900, 3, 0, 0.026],
    ['1900-1952 (observed 0.00007 to 0.0087)', 1900, 1952, 85, 0, 0.01],
    ['1952-1962 (observed -0.662 to 0.0233)', 1952, 1962, 12, -0.76, 0.027],
    ['1962-mid-2018 (identical table)', 1962, 2018.5, 107, -1e-6, 1e-6],
    ['mid-2018-2021 (observed -8.7e-6 to 3.7e-4)', 2018.5, 2021, 6, -1e-5, 4.2e-4],
    ['2021-2024 (observed -0.0013 to 0.068)', 2021, 2024, 5, -1.5e-3, 0.078],
    ['2024-2027 (observed 0.135 to 0.182)', 2024, 2027, 3, 0.12, 0.21],
    ['2027-2031 (observed 0.342 to 0.770)', 2027, 2031, 12, 0.3, 0.89],
  ])('stays inside the known 2.10.03 to 2.10.04 change over %s', (_label, from, to, count, lowest, highest) => {
    const band = diffs.filter((r) => r.year >= from && r.year < to);
    expect(band).toHaveLength(count);
    expect(band.filter((r) => r.diff < lowest || r.diff > highest).map((r) => `${r.id} ${r.diff}`)).toEqual([]);
  });

  it('covers every case', () => {
    expect(diffs.filter((r) => r.year >= 1800 && r.year < 2031)).toHaveLength(cases.length);
  });
});
