import { describe, expect, it } from 'vitest';
import { clockText, confirmationSentence, formatOffset, suggestionText } from './confirm.ts';
import { type BirthDetails, type BirthPlace, type Resolved, resolveBirth } from './resolve.ts';

const TOKYO: BirthPlace = {
  name: 'Tokyo',
  label: 'Tokyo, Japan',
  lat: 35.6895,
  lon: 139.6917,
  timeZone: 'Asia/Tokyo',
  lmtUntil: Date.UTC(1887, 11, 31, 15),
};
const LA: BirthPlace = {
  name: 'Los Angeles',
  label: 'Los Angeles, California, United States',
  lat: 34.0522,
  lon: -118.2437,
  timeZone: 'America/Los_Angeles',
  lmtUntil: Date.UTC(1883, 10, 18, 20),
};
const SACRAMENTO: BirthPlace = { ...LA, name: 'Sacramento', lon: -121.4944 };
const NOW = Date.UTC(2026, 11, 18);

function sentence(details: BirthDetails): string {
  const resolved = resolveBirth(details, NOW);
  if (resolved.status !== 'ok') throw new Error(`not ok: ${JSON.stringify(resolved)}`);
  return confirmationSentence(details, resolved as Extract<Resolved, { status: 'ok' }>);
}

describe('formatOffset', () => {
  it.each([
    [0, 'UTC'],
    [32400, 'UTC+9'],
    [-25200, 'UTC−7'],
    [19800, 'UTC+5:30'],
    [-29159, 'UTC−8:05:59'],
    [1172, 'UTC+0:19:32'],
  ])('%i is %s', (seconds, text) => {
    expect(formatOffset(seconds)).toBe(text);
  });
});

describe('clockText', () => {
  it.each([
    ['00:00', '12:00 AM'],
    ['07:12', '7:12 AM'],
    ['12:00', '12:00 PM'],
    ['19:12', '7:12 PM'],
  ])('%s is %s', (hhmm, text) => {
    expect(clockText(hhmm)).toBe(text);
  });
});

describe('suggestionText', () => {
  it('gives the clock time when the suggestion is the same day', () => {
    expect(suggestionText({ status: 'skipped', suggestion: '03:30' })).toBe('3:30 AM');
  });

  it('names the day when the suggestion is past midnight', () => {
    expect(suggestionText({ status: 'skipped', suggestion: '00:30', suggestionDate: '2009-06-20' })).toBe(
      '12:30 AM on June 20',
    );
  });
});

describe('confirmationSentence', () => {
  it('reads an exact time with its offset and zone name', () => {
    expect(sentence({ place: TOKYO, date: '1990-12-30', time: { kind: 'exact', time: '22:49' }, fold: null })).toBe(
      '10:49 PM, read as UTC+9 (Japan Standard Time).',
    );
  });

  it("names the birthplace's local mean time", () => {
    expect(
      sentence({ place: SACRAMENTO, date: '1850-06-01', time: { kind: 'exact', time: '12:00' }, fold: null }),
    ).toBe("12:00 PM, read as Sacramento's local mean time, UTC−8:05:59.");
  });

  it('says a rough time and its width', () => {
    expect(
      sentence({
        place: TOKYO,
        date: '1990-12-30',
        time: { kind: 'rough', time: '14:00', widthMinutes: 60 },
        fold: null,
      }),
    ).toBe('Around 2:00 PM, give or take an hour, read as UTC+9 (Japan Standard Time).');
  });

  it('says both offsets when a window crosses a clock change', () => {
    expect(
      sentence({ place: LA, date: '2021-03-14', time: { kind: 'rough', time: '02:00', widthMinutes: 60 }, fold: null }),
    ).toBe(
      'Around 2:00 AM, give or take an hour, read as UTC−8 (Pacific Standard Time) at the start and UTC−7 (Pacific Daylight Time) at the end.',
    );
  });

  it('says a part of the day and an unknown time', () => {
    expect(sentence({ place: TOKYO, date: '1990-12-30', time: { kind: 'part', part: 'morning' }, fold: null })).toBe(
      'Sometime in the morning (6 AM to noon), read as UTC+9 (Japan Standard Time).',
    );
    expect(sentence({ place: TOKYO, date: '1990-12-30', time: { kind: 'unknown' }, fold: null })).toBe(
      'Time unknown, so the whole day, read as UTC+9 (Japan Standard Time).',
    );
  });
});
