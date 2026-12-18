import { LunarHour } from 'tyme4ts';
import { describe, expect, it } from 'vitest';
import {
  formatWallClock,
  termClock,
  trueSolarClock,
  trueSolarOffsetMinutes,
  unixMsOfWallClock,
  wallClockAt,
} from '../../src/bazi/clocks.ts';
import { STEMS, sixtyIndex, stemBranchId } from '../../src/bazi/names.ts';
import { eightCharAt } from '../../src/bazi/tyme.ts';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

describe('wall clocks', () => {
  it('floors to the whole second, never rounding across 23:00', () => {
    expect(formatWallClock(wallClockAt(Date.UTC(2000, 0, 1, 22, 59, 59, 999), 0))).toBe('2000-01-01T22:59:59');
  });

  it('reads the term clock on UTC+8', () => {
    expect(formatWallClock(termClock(momentOf(core, '1883-10-08T15:30:00Z')))).toBe('1883-10-08T23:30:00');
  });

  it('puts true solar time at longitude/15 h plus the equation of time', () => {
    const m = momentOf(core, '2026-11-03T12:00:00Z');
    expect(trueSolarOffsetMinutes(core, m, 15)).toBeCloseTo(60 + core.equationOfTimeMinutes(m.jdUt), 9);
    expect(formatWallClock(trueSolarClock(core, m, 0)).slice(11, 16)).toBe('12:16');
  });

  it('round-trips a wall clock to Unix milliseconds', () => {
    expect(unixMsOfWallClock(wallClockAt(1_000_000_000_000, 480), 480)).toBe(1_000_000_000_000);
  });
});

describe('names', () => {
  it('builds IDs and sixty-cycle positions', () => {
    expect(stemBranchId({ stem: 'jia', branch: 'xu' })).toBe('jia-xu');
    expect(sixtyIndex({ stem: 'jia', branch: 'zi' })).toBe(0);
    expect(sixtyIndex({ stem: 'gui', branch: 'hai' })).toBe(59);
    expect(STEMS).toHaveLength(10);
  });
});

describe('tyme4ts provider scoping', () => {
  it('restores the global eight-char provider after a 00:00-rollover call', () => {
    const before = LunarHour.provider;
    eightCharAt({ year: 2000, month: 6, day: 15, hour: 23, minute: 30, second: 0 }, '00:00');
    expect(LunarHour.provider).toBe(before);
  });

  it('applies the 00:00 rollover only inside the call', () => {
    const clock = { year: 2000, month: 6, day: 15, hour: 23, minute: 30, second: 0 };
    const sect2Day = eightCharAt(clock, '00:00').getDay().getName();
    const defaultDay = eightCharAt(clock, '23:00').getDay().getName();
    expect(sect2Day).not.toBe(defaultDay);
  });
});
