import { describe, expect, it } from 'vitest';
import { type BirthDetails, type BirthPlace, resolveBirth, type TimeMode } from './resolve.ts';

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
const SACRAMENTO: BirthPlace = {
  ...LA,
  name: 'Sacramento',
  label: 'Sacramento, California, United States',
  lat: 38.5816,
  lon: -121.4944,
};
const APIA: BirthPlace = {
  name: 'Apia',
  label: 'Apia, Samoa',
  lat: -13.8333,
  lon: -171.7667,
  timeZone: 'Pacific/Apia',
  lmtUntil: null,
};
const SAO_PAULO: BirthPlace = {
  name: 'São Paulo',
  label: 'São Paulo, Brazil',
  lat: -23.5475,
  lon: -46.6361,
  timeZone: 'America/Sao_Paulo',
  lmtUntil: null,
};
const KWAJALEIN: BirthPlace = {
  name: 'Kwajalein',
  label: 'Kwajalein, Marshall Islands',
  lat: 9.19,
  lon: 167.42,
  timeZone: 'Pacific/Kwajalein',
  lmtUntil: null,
};
const NUUK: BirthPlace = {
  name: 'Nuuk',
  label: 'Nuuk, Sermersooq, Greenland',
  lat: 64.1835,
  lon: -51.7216,
  timeZone: 'America/Nuuk',
  lmtUntil: null,
};
const DHAKA: BirthPlace = {
  name: 'Dhaka',
  label: 'Dhaka, Dhaka Division, Bangladesh',
  lat: 23.7104,
  lon: 90.4074,
  timeZone: 'Asia/Dhaka',
  lmtUntil: null,
};
const NOW = Date.UTC(2026, 11, 18, 3, 0);

const birth = (place: BirthPlace, date: string, time: TimeMode, fold: BirthDetails['fold'] = null): BirthDetails => ({
  place,
  date,
  time,
  fold,
});
const iso = (ms: number): string => new Date(ms).toISOString().replace('.000Z', 'Z');

describe('resolveBirth, exact times', () => {
  it('reads a standard time', () => {
    const r = resolveBirth(birth(TOKYO, '1990-12-30', { kind: 'exact', time: '22:49' }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: true, utc: '1990-12-30T13:49:00Z' } });
    expect(r.status === 'ok' && r.start).toEqual({
      utcMs: Date.UTC(1990, 11, 30, 13, 49),
      offsetSeconds: 32400,
      basis: 'zone',
    });
  });

  it('asks which one when clocks fell back, and honors the answer', () => {
    const asked = resolveBirth(birth(LA, '2021-11-07', { kind: 'exact', time: '01:30' }), NOW);
    expect(asked).toEqual({
      status: 'ambiguous',
      earlier: { utcMs: Date.UTC(2021, 10, 7, 8, 30), offsetSeconds: -25200, basis: 'zone' },
      later: { utcMs: Date.UTC(2021, 10, 7, 9, 30), offsetSeconds: -28800, basis: 'zone' },
    });
    const later = resolveBirth(birth(LA, '2021-11-07', { kind: 'exact', time: '01:30' }, 'later'), NOW);
    expect(later).toMatchObject({ status: 'ok', time: { known: true, utc: '2021-11-07T09:30:00Z' } });
  });

  it('suggests the time after a spring-forward gap', () => {
    expect(resolveBirth(birth(LA, '2021-03-14', { kind: 'exact', time: '02:30' }), NOW)).toEqual({
      status: 'skipped',
      suggestion: '03:30',
    });
  });

  it('suggests the same instant on the clock after the gap', () => {
    expect(resolveBirth(birth(LA, '2021-03-14', { kind: 'exact', time: '02:37' }), NOW)).toEqual({
      status: 'skipped',
      suggestion: '03:37',
    });
  });

  it('suggests across the end of local mean time', () => {
    expect(resolveBirth(birth(SACRAMENTO, '1883-11-18', { kind: 'exact', time: '11:55' }), NOW)).toEqual({
      status: 'skipped',
      suggestion: '12:00',
    });
  });

  it('suggests the next day when the time after a gap is past midnight (Nuuk, 2026-03-28)', () => {
    expect(resolveBirth(birth(NUUK, '2026-03-28', { kind: 'exact', time: '23:30' }), NOW)).toEqual({
      status: 'skipped',
      suggestion: '00:30',
      suggestionDate: '2026-03-29',
    });
  });

  it('suggests the next day when the time after a gap is past midnight (Dhaka, 2009-06-19)', () => {
    expect(resolveBirth(birth(DHAKA, '2009-06-19', { kind: 'exact', time: '23:30' }), NOW)).toEqual({
      status: 'skipped',
      suggestion: '00:30',
      suggestionDate: '2009-06-20',
    });
  });

  it('suggests the next day for a rough time centered in a gap at midnight (Dhaka, 2009-06-19)', () => {
    const rough: TimeMode = { kind: 'rough', time: '23:30', widthMinutes: 15 };
    expect(resolveBirth(birth(DHAKA, '2009-06-19', rough), NOW)).toEqual({
      status: 'skipped',
      suggestion: '00:30',
      suggestionDate: '2009-06-20',
    });
  });

  it('says a whole skipped date was skipped (Samoa, 2011-12-30)', () => {
    expect(resolveBirth(birth(APIA, '2011-12-30', { kind: 'exact', time: '12:00' }), NOW)).toEqual({
      status: 'invalid',
      reason: 'date-skipped',
    });
    expect(resolveBirth(birth(APIA, '2011-12-30', { kind: 'unknown' }), NOW)).toEqual({
      status: 'invalid',
      reason: 'date-skipped',
    });
  });

  it("uses the birthplace's local mean time before its zone adopted standard time", () => {
    const r = resolveBirth(birth(SACRAMENTO, '1850-06-01', { kind: 'exact', time: '12:00' }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: true, utc: '1850-06-01T20:05:59Z' } });
    expect(r.status === 'ok' && r.start.basis).toBe('local-mean-time');
    expect(r.status === 'ok' && r.start.offsetSeconds).toBe(-29159);
  });
});

describe('resolveBirth, windows', () => {
  it('turns a rough time into a window', () => {
    const r = resolveBirth(birth(TOKYO, '1990-12-30', { kind: 'rough', time: '14:00', widthMinutes: 60 }), NOW);
    expect(r).toMatchObject({
      status: 'ok',
      time: { known: false, windowStartUtc: '1990-12-30T04:00:00Z', windowEndUtc: '1990-12-30T06:00:00Z' },
    });
  });

  it('reads each end of a window in its own offset across a DST change', () => {
    const r = resolveBirth(birth(LA, '2021-03-14', { kind: 'rough', time: '02:00', widthMinutes: 60 }), NOW);
    expect(r).toMatchObject({
      status: 'ok',
      time: { known: false, windowStartUtc: '2021-03-14T09:00:00Z', windowEndUtc: '2021-03-14T10:00:00Z' },
    });
    expect(r.status === 'ok' && [r.start.offsetSeconds, r.end.offsetSeconds]).toEqual([-28800, -25200]);
  });

  it('turns a part of the day into a window', () => {
    const r = resolveBirth(birth(TOKYO, '1990-12-30', { kind: 'part', part: 'evening' }), NOW);
    expect(r).toMatchObject({
      status: 'ok',
      time: { known: false, windowStartUtc: '1990-12-30T09:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
    });
  });

  it('gives an unknown time the whole local day, 25 h or 23 h on DST days', () => {
    const fall = resolveBirth(birth(LA, '2021-11-07', { kind: 'unknown' }), NOW);
    expect(fall).toMatchObject({
      time: { windowStartUtc: '2021-11-07T07:00:00Z', windowEndUtc: '2021-11-08T08:00:00Z' },
    });
    const spring = resolveBirth(birth(LA, '2021-03-14', { kind: 'unknown' }), NOW);
    expect(spring).toMatchObject({
      time: { windowStartUtc: '2021-03-14T08:00:00Z', windowEndUtc: '2021-03-15T07:00:00Z' },
    });
  });

  it('reads a window edge in a gap at the transition, in the birthplace own clock', () => {
    const r = resolveBirth(birth(SACRAMENTO, '1883-11-18', { kind: 'rough', time: '12:12', widthMinutes: 15 }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: false, windowEndUtc: '1883-11-18T20:27:00Z' } });
    expect(r.status === 'ok' && r.start).toEqual({
      utcMs: Date.UTC(1883, 10, 18, 20, 0, 0),
      offsetSeconds: -28800,
      basis: 'zone',
    });
  });

  it('refuses a rough time on a skipped date', () => {
    expect(resolveBirth(birth(APIA, '2011-12-30', { kind: 'rough', time: '03:00', widthMinutes: 180 }), NOW)).toEqual({
      status: 'invalid',
      reason: 'date-skipped',
    });
  });

  it('gives a 23 h day when midnight is skipped (Sao Paulo, 2018-11-04)', () => {
    const r = resolveBirth(birth(SAO_PAULO, '2018-11-04', { kind: 'unknown' }), NOW);
    expect(r).toMatchObject({
      time: { windowStartUtc: '2018-11-04T03:00:00Z', windowEndUtc: '2018-11-05T02:00:00Z' },
    });
  });

  it('refuses a window longer than 36 h (Kwajalein, 1969-09-30)', () => {
    expect(resolveBirth(birth(KWAJALEIN, '1969-09-30', { kind: 'unknown' }), NOW)).toEqual({
      status: 'invalid',
      reason: 'too-long',
    });
  });

  it('reads the clipped end of a window in the offset at now', () => {
    const now = Date.UTC(2026, 10, 1, 7, 30);
    const r = resolveBirth(birth(LA, '2026-11-01', { kind: 'unknown' }), now);
    expect(r).toMatchObject({ time: { windowStartUtc: '2026-11-01T07:00:00Z', windowEndUtc: '2026-11-01T07:30:00Z' } });
    expect(r.status === 'ok' && r.end.offsetSeconds).toBe(-25200);
  });

  it('ends a window for today at now', () => {
    const r = resolveBirth(birth(TOKYO, '2026-12-18', { kind: 'unknown' }), NOW);
    expect(r).toMatchObject({
      status: 'ok',
      time: { known: false, windowStartUtc: '2026-12-17T15:00:00Z', windowEndUtc: iso(NOW) },
    });
  });
});

describe('resolveBirth, rejections', () => {
  it.each([
    [birth(TOKYO, '1799-12-31', { kind: 'unknown' }), 'too-early'],
    [birth(TOKYO, '2026-02-30', { kind: 'unknown' }), 'date'],
    [birth(TOKYO, '1990-13-01', { kind: 'unknown' }), 'date'],
    [birth(TOKYO, '1990-12-30', { kind: 'exact', time: '24:10' }), 'time'],
    [birth(TOKYO, '1990-12-30', { kind: 'exact', time: '' }), 'time'],
    [birth(TOKYO, '2026-12-19', { kind: 'exact', time: '09:00' }), 'future'],
    [birth(TOKYO, '2027-01-01', { kind: 'unknown' }), 'future'],
  ] as const)('%#: %s', (details, reason) => {
    expect(resolveBirth(details, NOW)).toEqual({ status: 'invalid', reason });
  });
});
