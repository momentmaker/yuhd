import { describe, expect, it } from 'vitest';
import { stemBranchId } from '../../src/bazi/names.ts';
import { pillarIdsAt } from '../../src/bazi/pillars.ts';
import { shiftMoment } from '../../src/core/time.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { computeHumanDesign } from '../../src/hd/human-design.ts';
import { computeJyotish } from '../../src/jyotish/jyotish.ts';
import { computeSensitivity } from '../../src/sensitivity/sensitivity.ts';
import { momentOf } from '../helpers/crossing.ts';
import { inputOf } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const { core } = runtime;
const LAHIRI = { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 } as const;
const fixture = inputOf('rnd-006');
if (fixture.lat === null || fixture.lon === null) throw new Error('rnd-006 needs a place');
const { utc, lat, lon } = fixture;
const input: BirthInput = { time: { known: true, utc }, lat, lon, sex: null };
const birth = momentOf(core, utc);
const sensitivity = computeSensitivity(runtime, input);

const independent: Record<string, (seconds: number) => string> = {
  'hd-type': (s) => String(computeHumanDesign(core, shiftMoment(birth, s), { node: 'true' }).type),
  'hd-profile': (s) => {
    const profile = computeHumanDesign(core, shiftMoment(birth, s), { node: 'true' }).profile;
    return `${profile?.personality}-${profile?.design}`;
  },
  'ascendant-sign': (s) => String(computeJyotish(core, shiftMoment(birth, s), { lat, lon }, LAHIRI).lagna?.sign),
  'moon-nakshatra': (s) => String(computeJyotish(core, shiftMoment(birth, s), null, LAHIRI).grahas[1].nakshatra),
  'bz-hour': (s) => stemBranchId(pillarIdsAt(core, shiftMoment(birth, s), lon, '23:00').hour),
};

describe('birth-time sensitivity (fixture case rnd-006)', () => {
  it('reports every conclusion', () => {
    expect(Object.keys(sensitivity ?? {})).toEqual([
      'hd-type',
      'hd-authority',
      'hd-profile',
      'ascendant-sign',
      'moon-nakshatra',
      'bz-hour',
      'bz-day',
      'bz-month',
      'bz-year',
    ]);
  });

  it.each(Object.keys(independent))('places the %s boundaries where an independent recomputation flips', (key) => {
    const entry = sensitivity?.[key as keyof typeof sensitivity];
    const value = independent[key];
    expect(entry?.value).toBe(value(0));
    if (entry?.holdsAfterSeconds != null) {
      expect(value(entry.holdsAfterSeconds - 1)).toBe(entry.value);
      expect(value(entry.holdsAfterSeconds + 2)).toBe(entry.after);
    }
    if (entry?.holdsBeforeSeconds != null) {
      expect(value(-(entry.holdsBeforeSeconds - 1))).toBe(entry.value);
      expect(value(-(entry.holdsBeforeSeconds + 2))).toBe(entry.before);
    }
  });

  it('bounds the ascendant sign within a few hours either side', () => {
    const asc = sensitivity?.['ascendant-sign'];
    expect(
      (asc?.holdsBeforeSeconds ?? Number.POSITIVE_INFINITY) + (asc?.holdsAfterSeconds ?? Number.POSITIVE_INFINITY),
    ).toBeLessThan(4 * 3600);
  });

  it('is null for an unknown birth time', () => {
    expect(
      computeSensitivity(runtime, {
        ...input,
        time: { known: false, windowStartUtc: '1968-05-19T00:00:00Z', windowEndUtc: '1968-05-20T00:00:00Z' },
      }),
    ).toBeNull();
  });
});
