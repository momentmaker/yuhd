import { describe, expect, it } from 'vitest';
import type { Body } from './astro';
import { closePasses } from './transits';

const body = (name: Body['name'], lon: number): Body => ({ name, lon, lat: 0, ra: 0, dec: 0 });

describe('close passes', () => {
  it('finds a body sitting within the orb of a birth body, across 0°', () => {
    const passes = closePasses([body('Saturn', 359)], [body('Moon', 1.5), body('Sun', 90)]);
    expect(passes).toEqual([{ moving: 'Saturn', natal: 'Moon', orb: 2.5 }]);
  });

  it('sorts the closest first and leaves out wide ones', () => {
    const passes = closePasses([body('Jupiter', 100), body('Mars', 10)], [body('Sun', 101), body('Venus', 10.2)], 3);
    expect(passes.map((p) => p.moving)).toEqual(['Mars', 'Jupiter']);
  });
});
