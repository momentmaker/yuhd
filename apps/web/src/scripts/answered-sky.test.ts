import { describe, expect, it } from 'vitest';
import { type BirthPlace, resolveBirth, type TimeMode } from '../lib/birth/resolve.ts';
import { type Answers, answeredSky, momentLine } from './answered-sky.ts';

const placeOf = (name: string, lat: number, lon: number, timeZone: string): BirthPlace => ({
  name,
  label: name,
  lat,
  lon,
  timeZone,
  lmtUntil: null,
});
const KYOTO = placeOf('Kyoto', 35.01, 135.77, 'Asia/Tokyo');
const NEW_YORK = placeOf('New York', 40.71, -74.01, 'America/New_York');
const APIA = placeOf('Apia', -13.83, -171.77, 'Pacific/Apia');
/** 21:00 in Kyoto on 24 December 2026. */
const TONIGHT = {
  at: Date.parse('2026-12-24T12:00:00Z'),
  place: { name: 'Kyoto', lat: 35.01, lon: 135.77, timeZone: 'Asia/Tokyo' },
};
const exact = (time: string): TimeMode => ({ kind: 'exact', time });
const sky = (answers: Partial<Answers>) =>
  answeredSky({ date: '', time: exact(''), place: null, ...answers }, TONIGHT, TONIGHT.at);

describe('the sky the answers ask for so far', () => {
  it('is none until a whole date or a city is given: a half-typed year asks for nothing', () => {
    expect([sky({}), sky({ time: exact('22:49') }), sky({ date: '0199-12-30' }), sky({ date: '1799-12-31' })]).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it('keeps tonight’s clock and place until the time and the city are given', () => {
    expect(sky({ date: '1990-12-30' })).toEqual({ at: Date.parse('1990-12-30T12:00:00Z'), place: TONIGHT.place });
  });

  it('is tonight’s sky from the city when only a city is given', () => {
    const asked = sky({ place: NEW_YORK });
    expect([asked?.at, asked?.place.name]).toEqual([TONIGHT.at, 'New York']);
  });

  it('is the very moment “Looks right” confirms, for every way of giving the time', () => {
    const ways: TimeMode[] = [
      exact('22:49'),
      { kind: 'rough', time: '22:49', widthMinutes: 15 },
      { kind: 'rough', time: '00:10', widthMinutes: 180 },
      { kind: 'part', part: 'morning' },
      { kind: 'part', part: 'night' },
      { kind: 'unknown' },
    ];
    for (const time of ways)
      for (const place of [KYOTO, NEW_YORK]) {
        const confirmed = resolveBirth({ date: '1990-12-30', time, place, fold: null }, TONIGHT.at);
        if (confirmed.status !== 'ok') throw new Error('this birth resolves');
        const middle = Math.round((confirmed.start.utcMs + confirmed.end.utcMs) / 2);
        expect(sky({ date: '1990-12-30', time, place })?.at).toBe(middle);
      }
  });

  it('shows the earlier of a repeated hour, and the clock after a skipped one, until the form asks', () => {
    expect([
      sky({ date: '2024-11-03', time: exact('01:30'), place: NEW_YORK })?.at,
      sky({ date: '2024-03-10', time: exact('02:30'), place: NEW_YORK })?.at,
    ]).toEqual([Date.parse('2024-11-03T05:30:00Z'), Date.parse('2024-03-10T07:30:00Z')]);
  });

  it('is none for a day that never was there, or one still to come', () => {
    expect([
      sky({ date: '2011-12-30', time: exact('10:00'), place: APIA }),
      sky({ date: '2027-02-01', time: exact('10:00'), place: KYOTO }),
    ]).toEqual([null, null]);
  });
});

describe('the line that says what the sky shows', () => {
  const line = (answers: Partial<Answers> | null, locale = 'en-US') => {
    const whole = answers && { date: '', time: exact(''), place: null, ...answers };
    const asked = whole ? answeredSky(whole, TONIGHT, TONIGHT.at) : TONIGHT;
    return asked && momentLine(asked, whole, locale).replace(/\u202f/g, ' ');
  };

  it('gives tonight before anything is answered', () => {
    expect(line(null)).toBe('Thu, Dec 24, 2026, 9:00 PM · Kyoto');
  });

  it('gives the birth as it was answered', () => {
    expect(line({ date: '1990-12-30', time: exact('22:49'), place: NEW_YORK })).toBe(
      'Sun, Dec 30, 1990, 10:49 PM · New York',
    );
  });

  it('writes them the way the visitor does, as the sentence itself', () => {
    expect(line({ date: '1990-12-30', time: exact('22:49'), place: NEW_YORK }, 'en-GB')).toBe(
      'Sun, 30 Dec 1990, 22:49 · New York',
    );
  });

  it('says about for a time that is a guess at the middle of a window', () => {
    expect(line({ date: '1990-12-30', time: { kind: 'unknown' }, place: KYOTO })).toBe(
      'Sun, Dec 30, 1990, about 12:00 PM · Kyoto',
    );
  });

  it('does not say about for tonight, whose time is known', () => {
    expect(line({ time: { kind: 'unknown' }, place: KYOTO })).toBe('Thu, Dec 24, 2026, 9:00 PM · Kyoto');
  });

  it('keeps to the birthplace’s own clock from before time zones', () => {
    const place = { ...NEW_YORK, lmtUntil: Date.parse('1883-11-18T17:00:00Z') };
    expect(line({ date: '1850-03-14', time: exact('06:30'), place })).toBe('Thu, Mar 14, 1850, 6:30 AM · New York');
  });
});
