import { describe, expect, it } from 'vitest';
import type { SkyEvent } from './calendar';
import {
  arrivalTitle,
  arrivalValueText,
  clampOffset,
  DAY_MS,
  dayLabel,
  daylight,
  HOUR_MS,
  localDayKey,
  localDays,
  MINUTE_MS,
  type Moment,
  momentDate,
  momentNear,
  momentsAround,
  offsetWords,
  plainMomentDate,
  SCRUB_DAYS,
  sliderValueText,
  snapTarget,
  stepMoment,
} from './time-ruler';

const CHICAGO = { lat: 41.88, lon: -87.63, timeZone: 'America/Chicago' };
const NOW = Date.UTC(2026, 11, 18, 4, 30);
const word = (e: SkyEvent): string => `${e.kind}: ${e.name}`;
const moment = (at: number, sentence = 'The Moon is full.'): Moment => ({ at, kind: 'full-moon', sentence });
const MOMENTS = [moment(NOW - 2 * DAY_MS), moment(NOW + 3 * HOUR_MS), moment(NOW + 30 * HOUR_MS)];
const utc = (iso: string): number => new Date(iso).getTime();
const KYOTO_ZONE = 'Asia/Tokyo';
/** 30 December 1990, 22:49 in Kyoto. */
const BIRTH = utc('1990-12-30T13:49:00Z');

describe('the moments on the ruler', () => {
  const moments = momentsAround(NOW, SCRUB_DAYS, word);

  it('start within the first two of the 30 days before now', () => {
    expect(((moments[0]?.at ?? 0) - NOW) / DAY_MS).toSatisfy((days: number) => days > -30 && days < -28);
  });

  it('end within the last two of the 30 days after now', () => {
    expect(((moments.at(-1)?.at ?? 0) - NOW) / DAY_MS).toSatisfy((days: number) => days < 30 && days > 28);
  });

  it('come in time order', () => {
    const times = moments.map((m) => m.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it('hold every crossing, not only the first of each kind', () => {
    expect(moments.filter((m) => m.kind === 'moon-mansion').length).toBeGreaterThan(55);
  });

  it('carry the sentence the page words them with', () => {
    expect(moments.find((m) => m.kind === 'solar-term' && m.sentence.includes('Winter Solstice'))?.sentence).toBe(
      'solar-term: Winter Solstice',
    );
  });
});

describe('the day bands', () => {
  const day = localDays(utc('2026-12-18T12:00:00Z'), utc('2026-12-18T12:00:01Z'), CHICAGO.timeZone)[0];
  if (!day) throw new Error('no local day for 18 December 2026 in Chicago');

  const bands = daylight(day, CHICAGO.lat, CHICAGO.lon);
  const minutesFrom = (ms: number | undefined, iso: string): number => Math.abs((ms ?? 0) - utc(iso)) / MINUTE_MS;

  it('give one stretch of daylight in Chicago in December', () => {
    expect(bands).toHaveLength(1);
  });

  it('start at sunrise, 07:16 in Chicago on 18 December', () => {
    expect(minutesFrom(bands[0]?.start, '2026-12-18T13:16:00Z')).toBeLessThan(5);
  });

  it('end at sunset, 16:22 in Chicago on 18 December', () => {
    expect(minutesFrom(bands[0]?.end, '2026-12-18T22:22:00Z')).toBeLessThan(5);
  });

  it('are empty in the polar night', () => {
    expect(daylight(day, 69.65, 18.96)).toEqual([]);
  });

  it('run the whole day under the midnight sun', () => {
    const june = { start: utc('2026-06-21T00:00:00Z'), end: utc('2026-06-22T00:00:00Z') };
    expect(daylight(june, 69.65, 18.96)).toEqual([june]);
  });
});

describe('local days', () => {
  it('run midnight to midnight on the zone clock', () => {
    const [day] = localDays(NOW, NOW + 1, CHICAGO.timeZone);
    expect(day && [day.start, day.end]).toEqual([utc('2026-12-17T06:00:00Z'), utc('2026-12-18T06:00:00Z')]);
  });

  it('are 23 hours long when the clocks spring forward', () => {
    const [day] = localDays(utc('2026-03-08T12:00:00Z'), utc('2026-03-08T12:00:01Z'), CHICAGO.timeZone);
    expect(day && (day.end - day.start) / HOUR_MS).toBe(23);
  });

  it('are 25 hours long when the clocks fall back', () => {
    const [day] = localDays(utc('2026-11-01T12:00:00Z'), utc('2026-11-01T12:00:01Z'), CHICAGO.timeZone);
    expect(day && (day.end - day.start) / HOUR_MS).toBe(25);
  });

  it('keep the quarter ticks on the local clock when the clocks spring forward', () => {
    const [day] = localDays(utc('2026-03-08T12:00:00Z'), utc('2026-03-08T12:00:01Z'), CHICAGO.timeZone);
    expect(day?.quarters).toEqual([
      utc('2026-03-08T11:00:00Z'),
      utc('2026-03-08T17:00:00Z'),
      utc('2026-03-08T23:00:00Z'),
    ]);
  });

  it('put the quarter ticks at 06:00, 12:00 and 18:00 local time', () => {
    const [day] = localDays(NOW, NOW + 1, CHICAGO.timeZone);
    expect(day?.quarters).toEqual([
      utc('2026-12-17T12:00:00Z'),
      utc('2026-12-17T18:00:00Z'),
      utc('2026-12-18T00:00:00Z'),
    ]);
  });

  it('cover every day the span touches', () => {
    expect(localDays(NOW, NOW + 3 * DAY_MS, CHICAGO.timeZone).map((d) => d.date)).toEqual([17, 18, 19, 20]);
  });

  it('label today as today and other days by weekday and date', () => {
    const days = localDays(NOW, NOW + DAY_MS, CHICAGO.timeZone);
    const today = localDayKey(NOW, CHICAGO.timeZone);
    expect(days.map((d) => dayLabel(d, today))).toEqual(['today', 'fri 18']);
  });

  it("label the birth's own day as born around a birth", () => {
    const days = localDays(BIRTH, BIRTH + DAY_MS, KYOTO_ZONE);
    const born = localDayKey(BIRTH, KYOTO_ZONE);
    expect(days.map((d) => dayLabel(d, born, 'born'))).toEqual(['born', 'mon 31']);
  });
});

describe('the moment under the needle', () => {
  it('is the moment within an hour of the shown time', () => {
    expect(momentNear(MOMENTS, NOW + 2.5 * HOUR_MS)).toBe(MOMENTS[1]);
  });

  it('is none when no moment lies within an hour', () => {
    expect(momentNear(MOMENTS, NOW + 1.5 * HOUR_MS)).toBeNull();
  });

  it('is dated from now in the place’s own time', () => {
    expect(momentDate(utc('2026-12-19T03:32:00Z'), NOW, CHICAGO.timeZone)).toBe('tomorrow, 21:32');
  });

  it('is dated by weekday and date beyond tomorrow', () => {
    expect(momentDate(utc('2026-12-24T01:28:00Z'), NOW, CHICAGO.timeZone)).toBe('wed 23, 19:28');
  });

  it("is dated plainly in the birthplace's time around a birth", () => {
    expect(plainMomentDate(utc('1990-12-30T19:12:00Z'), KYOTO_ZONE)).toBe('dec 31, 04:12');
  });
});

describe('letting go of the ruler', () => {
  it('settles on a moment whose dot is within 28px of the needle', () => {
    const at = NOW + 3 * HOUR_MS - (20 / 170) * DAY_MS;
    expect(snapTarget(MOMENTS, at, 170)).toBe(MOMENTS[1]);
  });

  it('stays put when the nearest dot is farther than 28px', () => {
    const at = NOW + 3 * HOUR_MS - (40 / 170) * DAY_MS;
    expect(snapTarget(MOMENTS, at, 170)).toBeNull();
  });

  it('measures the 28px at the phone scale too', () => {
    const at = NOW + 3 * HOUR_MS - (30 / 118) * DAY_MS;
    expect(snapTarget(MOMENTS, at, 118)).toBeNull();
  });
});

describe('stepping between moments', () => {
  it('goes to the next moment after the shown time', () => {
    expect(stepMoment(MOMENTS, NOW, 1)).toBe(MOMENTS[1]);
  });

  it('goes to the previous moment before the shown time', () => {
    expect(stepMoment(MOMENTS, NOW, -1)).toBe(MOMENTS[0]);
  });

  it('moves on from a moment it sits on', () => {
    expect(stepMoment(MOMENTS, NOW + 3 * HOUR_MS, 1)).toBe(MOMENTS[2]);
  });

  it('finds none past the last moment', () => {
    expect(stepMoment(MOMENTS, NOW + 2 * DAY_MS, 1)).toBeNull();
  });
});

describe('clamping the offset', () => {
  it('keeps an offset inside 30 days', () => {
    expect(clampOffset(5 * DAY_MS)).toBe(5 * DAY_MS);
  });

  it('stops at 30 days ahead', () => {
    expect(clampOffset(31 * DAY_MS)).toBe(30 * DAY_MS);
  });

  it('stops at 30 days back', () => {
    expect(clampOffset(-45 * DAY_MS)).toBe(-30 * DAY_MS);
  });
});

describe('the readout', () => {
  it.each([
    [0, 'now'],
    [40_000, 'now'],
    [20 * MINUTE_MS, '+20 min'],
    [3 * HOUR_MS + 20 * MINUTE_MS, '+3 h 20 min'],
    [2 * HOUR_MS, '+2 h'],
    [-(2 * DAY_MS + 4 * HOUR_MS), '−2 days 4 h'],
    [DAY_MS + 20 * MINUTE_MS, '+1 day'],
    [-(23 * HOUR_MS + 59 * MINUTE_MS + 50_000), '−1 day'],
  ])('says %d ms as %s', (ms, said) => {
    expect(offsetWords(ms)).toBe(said);
  });

  it('says born at the birth itself', () => {
    expect(offsetWords(0, 'born')).toBe('born');
  });
});

describe("the slider's value text", () => {
  it('says now at the present', () => {
    expect(sliderValueText(0, null)).toBe('now');
  });

  it('says hours and minutes ahead', () => {
    expect(sliderValueText(3 * HOUR_MS + 20 * MINUTE_MS, null)).toBe('3 hours 20 minutes ahead');
  });

  it('says days and hours back', () => {
    expect(sliderValueText(-(2 * DAY_MS + 4 * HOUR_MS), null)).toBe('2 days 4 hours back');
  });

  it('keeps one hour singular', () => {
    expect(sliderValueText(HOUR_MS, null)).toBe('1 hour ahead');
  });

  it("adds the moment's sentence when on one", () => {
    expect(sliderValueText(DAY_MS, moment(NOW + DAY_MS, 'The Moon is full.'))).toBe('1 day ahead. The Moon is full.');
  });
});

describe('the title around a birth', () => {
  it.each([
    [0, 'The sky when you arrived.'],
    [40_000, 'The sky when you arrived.'],
    [-40_000, 'The sky when you arrived.'],
    [MINUTE_MS, 'The sky 1 minute after you arrived.'],
    [45 * MINUTE_MS, 'The sky 45 minutes after you arrived.'],
    [-(59 * MINUTE_MS + 40_000), 'The sky 1 hour before you arrived.'],
    [3 * HOUR_MS, 'The sky 3 hours after you arrived.'],
    [2 * HOUR_MS + 40 * MINUTE_MS, 'The sky 3 hours after you arrived.'],
    [23 * HOUR_MS + 40 * MINUTE_MS, 'The sky 1 day after you arrived.'],
    [DAY_MS, 'The sky 1 day after you arrived.'],
    [-2 * DAY_MS, 'The sky 2 days before you arrived.'],
    [-(DAY_MS + 13 * HOUR_MS), 'The sky 2 days before you arrived.'],
    [-30 * DAY_MS, 'The sky 30 days before you arrived.'],
  ])('says %d ms as %s', (ms, said) => {
    expect(arrivalTitle(ms)).toBe(said);
  });
});

describe("the slider's value text around a birth", () => {
  it('says at your arrival at the birth', () => {
    expect(arrivalValueText(0, null)).toBe('at your arrival');
  });

  it('says hours after the arrival', () => {
    expect(arrivalValueText(3 * HOUR_MS, null)).toBe('3 hours after your arrival');
  });

  it('says days before the arrival', () => {
    expect(arrivalValueText(-2 * DAY_MS, null)).toBe('2 days before your arrival');
  });

  it('says as much as the readout shows', () => {
    expect(arrivalValueText(-(2 * DAY_MS + 4 * HOUR_MS), null)).toBe('2 days 4 hours before your arrival');
  });

  it('keeps one hour singular', () => {
    expect(arrivalValueText(HOUR_MS, null)).toBe('1 hour after your arrival');
  });

  it("adds the moment's sentence when on one", () => {
    expect(arrivalValueText(DAY_MS, moment(BIRTH + DAY_MS, 'The Moon is new.'))).toBe(
      '1 day after your arrival. The Moon is new.',
    );
  });
});
