import type { Moment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import { type Balance, computeBalance } from './balance.ts';
import { formatWallClock, termClock, trueSolarClock } from './clocks.ts';
import { computeLuck, type LuckPillars } from './luck.ts';
import type { BaziElement, Polarity, Stem, StemBranch } from './names.ts';
import { clashesOf, PILLAR_NAMES, type Pillar, type PillarName, pillarIdsAt, pillarOf } from './pillars.ts';
import type { DayRollover, LuckStart } from './tyme.ts';

export type BaziConventions = { dayRollover: DayRollover; luckStart: LuckStart };
export type BaziChart = {
  clocks: { termClockUtc8: string | null; trueSolar: string | null };
  pillars: Record<PillarName, Pillar | null>;
  dayMaster: { stem: Stem; element: BaziElement; polarity: Polarity } | null;
  clashes: [PillarName, PillarName][];
  balance: Balance | null;
  luck: LuckPillars | null;
};

export function assembleBazi(
  ids: Record<PillarName, StemBranch | null>,
  clocks: BaziChart['clocks'],
  luck: LuckPillars | null,
): BaziChart {
  const dayStem = ids.day?.stem ?? null;
  const pillars = Object.fromEntries(
    PILLAR_NAMES.map((name) => {
      const sb = ids[name];
      return [name, sb ? pillarOf(sb, dayStem, name === 'day') : null];
    }),
  ) as Record<PillarName, Pillar | null>;
  const day = pillars.day;
  return {
    clocks,
    pillars,
    dayMaster: day ? { stem: day.stem, element: day.element, polarity: day.polarity } : null,
    clashes: clashesOf(ids),
    balance: day ? computeBalance(pillars, day.element) : null,
    luck,
  };
}

export function computeBazi(
  core: PositionCore,
  birth: Moment,
  options: { lon: number; sex: 'male' | 'female' | null; withHour: boolean; conventions: BaziConventions },
): BaziChart {
  const ids = pillarIdsAt(core, birth, options.lon, options.conventions.dayRollover);
  const clocks = {
    termClockUtc8: formatWallClock(termClock(birth)),
    trueSolar: options.withHour ? formatWallClock(trueSolarClock(core, birth, options.lon)) : null,
  };
  const luck = options.sex ? computeLuck(birth, options.sex, options.conventions.luckStart) : null;
  return assembleBazi({ ...ids, hour: options.withHour ? ids.hour : null }, clocks, luck);
}
