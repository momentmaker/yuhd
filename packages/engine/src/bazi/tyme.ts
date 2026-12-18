import {
  ChildLimit,
  China95ChildLimitProvider,
  DefaultChildLimitProvider,
  DefaultEightCharProvider,
  type EightChar,
  Gender,
  LunarHour,
  LunarSect1ChildLimitProvider,
  LunarSect2ChildLimitProvider,
  LunarSect2EightCharProvider,
  SolarTime,
} from 'tyme4ts';
import type { WallClock } from './clocks.ts';

export type DayRollover = '23:00' | '00:00';
export type LuckStart = 'default' | 'china95' | 'lunar-sect1' | 'lunar-sect2';

const CHILD_LIMIT_PROVIDERS = {
  default: () => new DefaultChildLimitProvider(),
  china95: () => new China95ChildLimitProvider(),
  'lunar-sect1': () => new LunarSect1ChildLimitProvider(),
  'lunar-sect2': () => new LunarSect2ChildLimitProvider(),
} as const;

export function solarTimeOf(clock: WallClock): SolarTime {
  return SolarTime.fromYmdHms(clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second);
}

export function wallClockOfSolarTime(t: SolarTime): WallClock {
  return {
    year: t.getYear(),
    month: t.getMonth(),
    day: t.getDay(),
    hour: t.getHour(),
    minute: t.getMinute(),
    second: t.getSecond(),
  };
}

export function eightCharAt(clock: WallClock, rollover: DayRollover): EightChar {
  const previous = LunarHour.provider;
  LunarHour.provider = rollover === '23:00' ? new DefaultEightCharProvider() : new LunarSect2EightCharProvider();
  try {
    return solarTimeOf(clock).getLunarHour().getEightChar();
  } finally {
    LunarHour.provider = previous;
  }
}

export function childLimitAt(clock: WallClock, sex: 'male' | 'female', method: LuckStart): ChildLimit {
  const previous = ChildLimit.provider;
  ChildLimit.provider = CHILD_LIMIT_PROVIDERS[method]();
  try {
    return ChildLimit.fromSolarTime(solarTimeOf(clock), sex === 'male' ? Gender.MAN : Gender.WOMAN);
  } finally {
    ChildLimit.provider = previous;
  }
}
