import { SolarTerm } from 'tyme4ts';
import { TERM_CLOCK_OFFSET_MINUTES, unixMsOfWallClock, wallClockAt } from './clocks.ts';
import { BRANCHES, STEMS, type StemBranch } from './names.ts';
import { eightCharAt, wallClockOfSolarTime } from './tyme.ts';

export function lichunUnixMs(year: number): number {
  const t = SolarTerm.fromName(year, '立春').getJulianDay().getSolarTime();
  return unixMsOfWallClock(wallClockOfSolarTime(t), TERM_CLOCK_OFFSET_MINUTES);
}

export function annualPillar(year: number): StemBranch {
  const cycle = eightCharAt(wallClockAt(lichunUnixMs(year) + 1000, TERM_CLOCK_OFFSET_MINUTES), '23:00').getYear();
  return { stem: STEMS[cycle.getHeavenStem().getIndex()], branch: BRANCHES[cycle.getEarthBranch().getIndex()] };
}
