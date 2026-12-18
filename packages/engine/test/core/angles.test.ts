import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds, norm360 } from '../../src/core/angles.ts';

describe('norm360', () => {
  it('wraps negative angles into [0, 360)', () => {
    expect(norm360(-30)).toBe(330);
  });

  it('maps 360 to 0', () => {
    expect(norm360(360)).toBe(0);
  });

  it('maps -360 to positive zero', () => {
    expect(Object.is(norm360(-360), 0)).toBe(true);
  });

  it('maps a tiny negative angle to 0 instead of 360', () => {
    expect(Object.is(norm360(-1e-20), 0)).toBe(true);
  });

  it('maps 720 to 0', () => {
    expect(Object.is(norm360(720), 0)).toBe(true);
  });
});

describe('angularDifference', () => {
  it('takes the short way forward across 0°', () => {
    expect(angularDifference(1, 359)).toBeCloseTo(2, 12);
  });

  it('is negative when the first angle is behind', () => {
    expect(angularDifference(359, 1)).toBeCloseTo(-2, 12);
  });
});

describe('angularDifference boundaries', () => {
  it('reports exactly opposite angles as +180', () => {
    expect(angularDifference(180, 0)).toBe(180);
  });

  it('reports the reverse opposite as +180 too, never -180', () => {
    expect(angularDifference(0, 180)).toBe(180);
  });

  it('reports equal angles as 0', () => {
    expect(Object.is(angularDifference(123.5, 123.5), 0)).toBe(true);
  });
});

describe('arcseconds', () => {
  it('converts degrees to arcseconds', () => {
    expect(arcseconds(0.5)).toBe(1800);
  });
});
