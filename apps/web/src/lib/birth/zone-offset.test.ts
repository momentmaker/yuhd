import { describe, expect, it } from 'vitest';
import { lmtUntil, zoneOffsetSeconds } from './zone-offset.ts';

describe('zoneOffsetSeconds', () => {
  it('gives modern offsets', () => {
    expect(zoneOffsetSeconds('America/Los_Angeles', Date.UTC(2021, 6, 1))).toBe(-7 * 3600);
    expect(zoneOffsetSeconds('Asia/Kolkata', Date.UTC(2021, 0, 1))).toBe(5.5 * 3600);
  });

  it('gives a zone local mean time to the second', () => {
    expect(zoneOffsetSeconds('Asia/Tokyo', Date.UTC(1850, 0, 1))).toBe(9 * 3600 + 18 * 60 + 59);
  });
});

describe('lmtUntil', () => {
  it('finds when a zone left local mean time', () => {
    expect(lmtUntil('America/Los_Angeles')).toBe(Date.UTC(1883, 10, 18, 20, 0, 0));
    expect(lmtUntil('Asia/Tokyo')).toBe(Date.UTC(1887, 11, 31, 15, 0, 0));
  });

  it('is null for a zone tzdata gives no local mean time', () => {
    expect(lmtUntil('Etc/UTC')).toBeNull();
  });
});
