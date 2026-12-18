import { isoFromUnixMs, type Moment } from '../core/time.ts';
import { TERM_CLOCK_OFFSET_MINUTES, termClock, unixMsOfWallClock } from './clocks.ts';
import { BRANCHES, STEMS, type StemBranch } from './names.ts';
import { childLimitAt, type LuckStart, wallClockOfSolarTime } from './tyme.ts';

export type LuckPillar = StemBranch & {
  startUtc: string;
  endUtc: string;
  startRange: { earliestUtc: string; latestUtc: string } | null;
};
export type LuckPillars = {
  direction: 'forward' | 'backward';
  startAge: { years: number; months: number; days: number };
  startUtc: string;
  pillars: LuckPillar[];
};

const COUNT = 10;

export function computeLuck(birth: Moment, sex: 'male' | 'female', method: LuckStart): LuckPillars {
  const limit = childLimitAt(termClock(birth), sex, method);
  const end = limit.getEndTime();
  const startWall = wallClockOfSolarTime(end);
  const startOf = (i: number): string =>
    isoFromUnixMs(unixMsOfWallClock({ ...startWall, year: startWall.year + 10 * i }, TERM_CLOCK_OFFSET_MINUTES));
  const first = limit.getStartDecadeFortune();
  const pillars = Array.from({ length: COUNT }, (_, i): LuckPillar => {
    const cycle = first.next(i).getSixtyCycle();
    return {
      stem: STEMS[cycle.getHeavenStem().getIndex()],
      branch: BRANCHES[cycle.getEarthBranch().getIndex()],
      startUtc: startOf(i),
      endUtc: startOf(i + 1),
      startRange: null,
    };
  });
  return {
    direction: limit.isForward() ? 'forward' : 'backward',
    startAge: { years: limit.getYearCount(), months: limit.getMonthCount(), days: limit.getDayCount() },
    startUtc: startOf(0),
    pillars,
  };
}
