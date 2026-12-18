import lunar from 'lunar-javascript';
import { SolarTerm } from 'tyme4ts';
import { describe, expect, it } from 'vitest';
import {
  TERM_CLOCK_OFFSET_MINUTES,
  termClock,
  trueSolarClock,
  unixMsOfWallClock,
  type WallClock,
} from '../../src/bazi/clocks.ts';
import { stemBranchId } from '../../src/bazi/names.ts';
import { pillarIdsAt } from '../../src/bazi/pillars.ts';
import { eightCharAt, wallClockOfSolarTime } from '../../src/bazi/tyme.ts';
import { momentFromUnixMs } from '../../src/core/time.ts';
import published from '../fixtures/bazi-published.json';
import solarTerms from '../fixtures/de440-solar-terms.json';
import { momentOf } from '../helpers/crossing.ts';
import { mulberry32 } from '../helpers/random.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

function lunarEightChar(clock: WallClock) {
  const eightChar = lunar.Solar.fromYmdHms(clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second)
    .getLunar()
    .getEightChar();
  eightChar.setSect(1);
  return eightChar;
}

const termsByLon = new Map<number, number[]>();
for (const [lon, ms] of solarTerms.terms) termsByLon.set(lon, [...(termsByLon.get(lon) ?? []), ms]);

function termMisses(firstYear: number, lastYear: number, toleranceMs: number): { checked: number; misses: string[] } {
  const misses: string[] = [];
  let checked = 0;
  for (let year = firstYear; year <= lastYear; year++) {
    for (let index = 0; index < 24; index++) {
      const term = SolarTerm.fromIndex(year, index).getJulianDay().getSolarTime();
      const ms = unixMsOfWallClock(wallClockOfSolarTime(term), TERM_CLOCK_OFFSET_MINUTES);
      const nearest = (termsByLon.get((270 + 15 * index) % 360) ?? []).reduce(
        (best, x) => (Math.abs(x - ms) < Math.abs(best - ms) ? x : best),
        Number.POSITIVE_INFINITY,
      );
      checked++;
      if (Math.abs(nearest - ms) > toleranceMs) misses.push(`${year}:${index} off by ${Math.abs(nearest - ms)} ms`);
    }
  }
  return { checked, misses };
}

describe('tyme4ts solar terms against DE440 (spec D3)', () => {
  it('stays within 5 s for every term, 1900-2050', () => {
    expect(termMisses(1900, 2050, 5000)).toEqual({ checked: 151 * 24, misses: [] });
  });

  it('stays within 7.5 s for every term, 1800-1899, where tyme4ts runs up to 7.05 s late', () => {
    expect(termMisses(1800, 1899, 7500)).toEqual({ checked: 100 * 24, misses: [] });
  });
});

describe('published charts', () => {
  it('holds at least one chart', () => {
    expect(published.charts.length).toBeGreaterThan(0);
  });

  it.each(published.charts)('$id matches its published pillars', (chart) => {
    expect(chart.source.length).toBeGreaterThan(0);
    expect(chart.birthAsPublished.length).toBeGreaterThan(0);
    const ids = pillarIdsAt(core, momentOf(core, chart.utc), chart.lon, '23:00');
    expect({
      year: stemBranchId(ids.year),
      month: stemBranchId(ids.month),
      day: stemBranchId(ids.day),
      hour: stemBranchId(ids.hour),
    }).toEqual(chart.pillars);
  });
});

describe('lunar-javascript 1.7.9 on the same clocks', () => {
  it('agrees on all four pillars for 10,000 random instants, 1800-2399', () => {
    const random = mulberry32(17_122_026);
    const start = Date.UTC(1800, 0, 1);
    const span = Date.UTC(2400, 0, 1) - start;
    const misses: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      const unixMs = Math.floor((start + random() * span) / 1000) * 1000;
      const lon = random() * 360 - 180;
      const moment = momentFromUnixMs(unixMs);
      const termWall = termClock(moment);
      const solarWall = trueSolarClock(core, moment, lon);
      const termOurs = eightCharAt(termWall, '23:00');
      const solarOurs = eightCharAt(solarWall, '23:00');
      const ours = [
        termOurs.getYear().getName(),
        termOurs.getMonth().getName(),
        solarOurs.getDay().getName(),
        solarOurs.getHour().getName(),
      ];
      const yearMonth = lunarEightChar(termWall);
      const dayHour = lunarEightChar(solarWall);
      const theirs = [yearMonth.getYear(), yearMonth.getMonth(), dayHour.getDay(), dayHour.getTime()];
      if (ours.join() !== theirs.join()) {
        misses.push(`${new Date(unixMs).toISOString()} lon ${lon.toFixed(3)}: ${ours} vs ${theirs}`);
      }
    }
    expect(misses).toEqual([]);
  });
});
