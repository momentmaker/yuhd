import { describe, expect, it } from 'vitest';
import { annualPillar, lichunUnixMs } from '../../src/bazi/annual.ts';
import { buildChart } from '../../src/envelope/envelope.ts';
import type { BirthInput, ChartEnvelope } from '../../src/envelope/types.ts';
import { enumerateIds, isWellFormedId } from '../../src/ids/index.ts';
import { grahaLongitude } from '../../src/jyotish/jyotish.ts';
import { timing } from '../../src/timing/timing.ts';
import { errorFieldOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const gandhiInput: BirthInput = {
  time: { known: true, utc: '1869-10-02T02:33:26Z' },
  lat: 21.6422,
  lon: 69.6093,
  sex: 'male',
};
const gandhi = buildChart(runtime, gandhiInput);
const between = (iso: string, from: string, to: string): boolean => iso >= from && iso <= to;

describe("Gandhi's timing at 1900-01-01", () => {
  const report = timing(runtime, gandhi, '1900-01-01T00:00:00Z', 1);

  it('gives his age in whole years', () => {
    expect(report.ageYears).toBe(30);
  });

  it('is in the Sun mahadasha, Moon antardasha', () => {
    expect([report.current.dasha?.maha, report.current.dasha?.antar]).toEqual(['sun', 'moon']);
  });

  it('finds the first Saturn return in 1897-1900, every retrograde pass included', () => {
    const first = report.turningPoints.find((t) => t.kind === 'saturn-return' && t.n === 1);
    expect(first && first.kind === 'saturn-return' && first.hitsUtc.length).toBeGreaterThanOrEqual(1);
    if (first?.kind === 'saturn-return')
      for (const hit of first.hitsUtc) expect(between(hit, '1897-01-01', '1900-12-31')).toBe(true);
  });

  it('finds the Uranus opposition around 1910', () => {
    const opposition = report.turningPoints.find((t) => t.kind === 'uranus-opposition');
    if (opposition?.kind !== 'uranus-opposition') throw new Error('no Uranus opposition');
    for (const hit of opposition.hitsUtc) expect(between(hit, '1908-01-01', '1913-12-31')).toBe(true);
  });

  it('lists every mahadasha change after birth among the turning points', () => {
    expect(report.turningPoints.filter((t) => t.kind === 'maha')).toHaveLength(8);
  });

  it('enumerates only well-formed timing IDs, including the Saturn return', () => {
    const ids = enumerateIds(report);
    expect(ids.filter((id) => !isWellFormedId(id))).toEqual([]);
    expect(ids).toContain('sky:saturn-return:1');
    expect(ids.some((id) => /^jy:dasha:sun:moon:[a-z]+$/.test(id))).toBe(true);
  });
});

describe('annual pillar and ingresses', () => {
  it('gives 2027 the ding-wei annual pillar from Lichun', () => {
    expect(annualPillar(2027)).toEqual({ stem: 'ding', branch: 'wei' });
    expect(new Date(lichunUnixMs(2027)).toISOString().slice(0, 10)).toBe('2027-02-04');
    const report = timing(runtime, gandhi, '2027-06-01T00:00:00Z', 1);
    expect(report.current.annual).toMatchObject({ year: 2027, stem: 'ding', branch: 'wei' });
    expect(enumerateIds(report)).toContain('bz:annual:2027:ding-wei');
  });

  it('finds Saturn entering sidereal Pisces and Jupiter entering sidereal Gemini in 2025, with houses', () => {
    const report = timing(runtime, gandhi, '2025-01-01T00:00:00Z', 1);
    const saturn = report.ingresses.find((i) => i.body === 'saturn' && i.sign === 'pisces');
    const jupiter = report.ingresses.find((i) => i.body === 'jupiter' && i.sign === 'gemini');
    expect(saturn && between(saturn.atUtc, '2025-03-15', '2025-04-15')).toBe(true);
    expect(jupiter && between(jupiter.atUtc, '2025-05-01', '2025-05-31')).toBe(true);
    expect(saturn?.houseFromLagna).toBe(6);
    expect(saturn?.houseFromMoon).toBe(9);
  });
});

describe('motion and contacts: the Tokyo test chart, as of 2026-12-18', () => {
  const tokyoInput: BirthInput = {
    time: { known: true, utc: '1990-12-30T13:49:32Z' },
    lat: 35.68,
    lon: 139.69,
    sex: 'female',
  };
  const tokyo = buildChart(runtime, tokyoInput);
  const asOf = '2026-12-18T00:00:00Z';
  const year = timing(runtime, tokyo, asOf, 1);
  const twelve = timing(runtime, tokyo, asOf, 12);
  const jdOf = (iso: string): number => Date.parse(iso) / 86_400_000 + 2_440_587.5;

  it('marks a sign change made moving backward', () => {
    const jupiter = year.ingresses.find((i) => i.body === 'jupiter' && i.sign === 'cancer');
    const saturn = year.ingresses.find((i) => i.body === 'saturn' && i.sign === 'aries');
    expect([jupiter?.retrograde, saturn?.retrograde]).toEqual([true, false]);
  });

  it('says Jupiter is moving backward on 2026-12-18, two weeks after it turned', () => {
    expect(year.retrograde.jupiter).toBe(true);
  });

  it('finds no Jupiter return in 2027: Jupiter turns direct at Cancer 22.8°, short of the natal 18°', () => {
    expect(year.contacts.filter((c) => c.body === 'jupiter' && c.point === 'jupiter')).toEqual([]);
  });

  it('finds Jupiter on the natal Sun, Moon, ascendant, its lord and its own place within twelve years', () => {
    const points = twelve.contacts.filter((c) => c.body === 'jupiter').map((c) => c.point);
    expect(points).toEqual(expect.arrayContaining(['sun', 'moon', 'lagna', 'mercury', 'jupiter']));
  });

  it('puts every contact hit inside the horizon, with the body on its natal sidereal point', () => {
    const end = Date.parse(asOf) + 12 * 365.2425 * 86_400_000;
    const natal = (point: string): number =>
      point === 'lagna'
        ? (tokyo.jyotish.lagna?.lon ?? Number.NaN)
        : (tokyo.jyotish.grahas.find((g) => g.graha === point)?.lon ?? Number.NaN);
    expect(twelve.contacts.length).toBeGreaterThan(0);
    for (const c of twelve.contacts) {
      for (const hit of c.hitsUtc) {
        expect(Date.parse(hit) > Date.parse(asOf) && Date.parse(hit) <= end).toBe(true);
        const at = grahaLongitude(runtime.core, jdOf(hit), c.body, tokyo.conventions.jyotish).lon;
        const off = Math.abs(((at - natal(c.point) + 540) % 360) - 180);
        expect(off).toBeLessThan(0.01);
      }
    }
  });

  it('finds only returns for a birth-time range', () => {
    const range = buildChart(runtime, {
      ...tokyoInput,
      time: { known: false, windowStartUtc: '1990-12-30T09:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
    });
    const report = timing(runtime, range, asOf, 12);
    expect(report.contacts.length).toBeGreaterThan(0);
    expect(report.contacts.filter((c) => c.point !== c.body)).toEqual([]);
  });

  it('enumerates an ID for every contact', () => {
    const ids = enumerateIds(twelve);
    for (const c of twelve.contacts) expect(ids).toContain(`jy:contact:${c.body}:${c.point}`);
  });
});

describe('validation', () => {
  it('rejects an asOfUtc before birth', () => {
    expect(errorFieldOf(() => timing(runtime, gandhi, '1860-01-01T00:00:00Z'))).toBe('asOfUtc');
  });

  it('rejects an asOfUtc before the window start for an unknown time', () => {
    const unknown = buildChart(runtime, {
      ...gandhiInput,
      time: { known: false, windowStartUtc: '1990-06-15T00:00:00Z', windowEndUtc: '1990-06-15T12:00:00Z' },
    });
    expect(errorFieldOf(() => timing(runtime, unknown, '1990-06-14T23:00:00Z'))).toBe('asOfUtc');
  });

  it('prints the same Saturn-return hits whatever asOf is', () => {
    const hitsAt = (asOf: string): string[] | undefined => {
      const t = timing(runtime, gandhi, asOf).turningPoints.find((p) => p.kind === 'saturn-return' && p.n === 1);
      return t?.kind === 'saturn-return' ? t.hitsUtc : undefined;
    };
    const first = hitsAt('1900-01-01T00:00:00Z');
    expect(first?.length).toBeGreaterThanOrEqual(1);
    expect(hitsAt('2025-03-07T13:45:00Z')).toEqual(first);
  });

  it.each([[0], [121], [Number.NaN]])('rejects horizonYears %d', (h) => {
    expect(errorFieldOf(() => timing(runtime, gandhi, '2025-01-01T00:00:00Z', h))).toBe('horizonYears');
  });

  it('rejects an envelope that is not an object naming envelope', () => {
    expect(errorFieldOf(() => timing(runtime, null as unknown as ChartEnvelope, '1900-01-01T00:00:00Z'))).toBe(
      'envelope',
    );
  });

  it('rejects an envelope of another schema naming envelope.schema', () => {
    const later = { ...gandhi, schema: 2 } as unknown as ChartEnvelope;
    expect(errorFieldOf(() => timing(runtime, later, '1900-01-01T00:00:00Z'))).toBe('envelope.schema');
  });

  it.each([
    [
      'an unknown ayanamsa',
      { ...gandhi.conventions, jyotish: { ...gandhi.conventions.jyotish, ayanamsa: 'fagan' } },
      'envelope.conventions.jyotish.ayanamsa',
    ],
    ['a missing node', { ...gandhi.conventions, humanDesign: {} }, 'envelope.conventions.humanDesign.node'],
    [
      'no BaZi group',
      { jyotish: gandhi.conventions.jyotish, humanDesign: gandhi.conventions.humanDesign },
      'envelope.conventions.bazi',
    ],
    ['no conventions', undefined, 'envelope.conventions'],
  ])('rejects an envelope with %s naming the field', (_title, conventions, field) => {
    const envelope = { ...gandhi, conventions } as unknown as ChartEnvelope;
    expect(errorFieldOf(() => timing(runtime, envelope, '1900-01-01T00:00:00Z'))).toBe(field);
  });

  it('rejects a bad asOfUtc', () => {
    expect(errorFieldOf(() => timing(runtime, gandhi, '2025-13-01T00:00:00Z'))).toBe('asOfUtc');
  });

  it('works without dashas or luck pillars', () => {
    const unknown = buildChart(runtime, {
      ...gandhiInput,
      sex: null,
      time: { known: false, windowStartUtc: '1990-06-15T00:00:00Z', windowEndUtc: '1990-06-15T12:00:00Z' },
    });
    expect(unknown.jyotish.dashas).toBeNull();
    const report = timing(runtime, unknown, '2026-12-17T00:00:00Z');
    expect(report.current.luck).toBeNull();
    expect(report.current.dasha).toBeNull();
  });
});
