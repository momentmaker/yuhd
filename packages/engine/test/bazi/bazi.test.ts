import { describe, expect, it } from 'vitest';
import { computeBazi } from '../../src/bazi/bazi.ts';
import { stemBranchId } from '../../src/bazi/names.ts';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const DEFAULTS = { dayRollover: '23:00', luckStart: 'default' } as const;
const birth = momentOf(core, '1940-11-27T15:12:00Z');

describe('BaZi chart', () => {
  const chart = computeBazi(core, birth, { lon: -122.25, sex: 'male', withHour: true, conventions: DEFAULTS });

  it('records both wall clocks so anyone can check them', () => {
    expect(chart.clocks.termClockUtc8).toBe('1940-11-27T23:12:00');
    expect(chart.clocks.trueSolar?.slice(0, 13)).toBe('1940-11-27T07');
  });

  it('builds four pillars, the day master and the balance', () => {
    const ids = Object.values(chart.pillars).map((p) => (p ? stemBranchId(p) : null));
    expect(ids).toHaveLength(4);
    expect(ids.every((id) => typeof id === 'string')).toBe(true);
    expect(chart.dayMaster?.stem).toBe(chart.pillars.day?.stem);
    expect(chart.balance?.method).toBe('yuhd-simple-1');
  });

  it('omits luck pillars when sex is not given, never assuming a direction', () => {
    expect(
      computeBazi(core, birth, { lon: -122.25, sex: null, withHour: true, conventions: DEFAULTS }).luck,
    ).toBeNull();
  });

  it('drops the hour pillar when asked, and balances over 7', () => {
    const noHour = computeBazi(core, birth, { lon: -122.25, sex: null, withHour: false, conventions: DEFAULTS });
    expect([noHour.pillars.hour, noHour.clocks.trueSolar]).toEqual([null, null]);
    expect(noHour.balance?.total).toBeCloseTo(7, 9);
  });
});
