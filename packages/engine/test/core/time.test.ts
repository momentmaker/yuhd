import { describe, expect, it } from 'vitest';
import { EngineError } from '../../src/core/errors.ts';
import {
  isoFromJd,
  isoFromUnixMs,
  momentFromJd,
  momentFromUnixMs,
  parseUtc,
  shiftMoment,
  unixMsOf,
} from '../../src/core/time.ts';

function fieldOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof EngineError && error.code === 'invalid-input') {
      return (error.detail as { field?: string }).field;
    }
    throw error;
  }
  return undefined;
}

describe('parseUtc', () => {
  it('reads an ISO 8601 UTC time into parts', () => {
    expect(parseUtc('1990-12-30T13:49:32Z', 'time.utc')).toEqual({
      year: 1990,
      month: 12,
      day: 30,
      hour: 13,
      minute: 49,
      second: 32,
    });
  });

  it('keeps milliseconds as a fractional second', () => {
    expect(parseUtc('2000-01-01T00:00:00.250Z', 'time.utc').second).toBe(0.25);
  });

  it('rejects a time without the Z suffix and names the field', () => {
    expect(fieldOf(() => parseUtc('1990-12-30T13:49:32', 'time.utc'))).toBe('time.utc');
  });

  it('rejects a date that does not exist', () => {
    expect(fieldOf(() => parseUtc('2023-02-30T12:00:00Z', 'time.utc'))).toBe('time.utc');
  });

  it('rejects a leap second, which Date cannot represent', () => {
    expect(fieldOf(() => parseUtc('2016-12-31T23:59:60Z', 'time.utc'))).toBe('time.utc');
  });

  it('rejects dates before the Gregorian reform', () => {
    expect(fieldOf(() => parseUtc('1582-10-20T12:00:00Z', 'time.utc'))).toBe('time.utc');
  });

  it('rejects years after 2999', () => {
    expect(fieldOf(() => parseUtc('3000-01-01T00:00:00Z', 'time.utc'))).toBe('time.utc');
  });

  it.each(['1990-12-30T24:00:00Z', '1990-12-30T12:60:00Z'])('rejects the out-of-range clock time %s', (iso) => {
    expect(fieldOf(() => parseUtc(iso, 'time.utc'))).toBe('time.utc');
  });

  it('reports invalid-input as the error code', () => {
    expect(() => parseUtc('nope', 'time.utc')).toThrow(expect.objectContaining({ code: 'invalid-input' }));
  });
});

describe('moments', () => {
  it('turns parts into Unix milliseconds', () => {
    expect(unixMsOf(parseUtc('1970-01-01T00:00:01.5Z', 't'))).toBe(1500);
  });

  it('shifts both scales together', () => {
    expect(shiftMoment({ jdUt: 2451545, unixMs: 0 }, 86_400)).toEqual({ jdUt: 2451546, unixMs: 86_400_000 });
  });

  it('maps a Julian day onto the anchor scale', () => {
    const anchor = { jdUt: 2451545, unixMs: 946_728_000_000 };
    expect(momentFromJd(anchor, 2451545.5).unixMs).toBe(946_771_200_000);
  });

  it('formats milliseconds as ISO UTC', () => {
    expect(isoFromUnixMs(946_728_000_000)).toBe('2000-01-01T12:00:00.000Z');
  });

  it('formats a Julian day as ISO UTC on the anchor scale', () => {
    const anchor = { jdUt: 2451545, unixMs: 946_728_000_000 };
    expect(isoFromJd(anchor, 2451545.5)).toBe('2000-01-02T00:00:00.000Z');
  });

  it('places the Unix epoch at its Julian day', () => {
    expect(momentFromUnixMs(0)).toEqual({ jdUt: 2440587.5, unixMs: 0 });
  });

  it('places J2000 at Julian day 2451545', () => {
    expect(momentFromUnixMs(946_728_000_000).jdUt).toBe(2451545);
  });
});
