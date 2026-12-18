import { describe, expect, it } from 'vitest';
import { placeForTimeZone, zonedTimeToUtc } from './places';

describe('time zones', () => {
  it('turns a Kyoto wall-clock time into UTC', () => {
    const utc = zonedTimeToUtc({ year: 1990, month: 5, day: 17, hour: 8, minute: 30 }, 'Asia/Tokyo');
    expect(utc.toISOString()).toBe('1990-05-16T23:30:00.000Z');
  });

  it('applies summer time in New York', () => {
    const utc = zonedTimeToUtc({ year: 2026, month: 7, day: 1, hour: 12, minute: 0 }, 'America/New_York');
    expect(utc.toISOString()).toBe('2026-07-01T16:00:00.000Z');
  });

  it('falls back to the zone meridian when no city is listed', () => {
    const place = placeForTimeZone('Asia/Yerevan', new Date(Date.UTC(2026, 11, 17)));
    expect(place.lon).toBe(60);
  });
});
