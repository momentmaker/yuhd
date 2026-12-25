import { describe, expect, it } from 'vitest';
import { type BirthPlace, resolveBirth, type TimeMode } from '../lib/birth/resolve.ts';
import { type Answers, answeredSky } from './answered-sky.ts';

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
