import { describe, expect, it } from 'vitest';
import type { SkyBody } from '../chart/links.ts';
import { sharedNames } from './shared-names.ts';

const lons: Partial<Record<SkyBody, number>> = {
  sun: 49,
  mercury: 45.1,
  mars: 42.17,
  'north-node': 42.85,
  venus: 359.5,
  moon: 1,
};
const lonOf = (body: SkyBody): number | null => lons[body] ?? null;

describe('bodies that share one name, standing on one point at a figure’s scale (a deferred minor)', () => {
  it('names bodies within 2° of each other once, together, the first of them carrying the name', () => {
    const names = sharedNames(['sun', 'mercury', 'mars', 'north-node'], lonOf);
    expect([...names]).toEqual([
      ['sun', 'Sun'],
      ['mercury', 'Mercury'],
      ['mars', 'Mars, North Node'],
      ['north-node', null],
    ]);
  });

  it('counts the distance round the circle, so bodies either side of 0° Aries share one too', () => {
    expect(sharedNames(['moon', 'venus'], lonOf).get('moon')).toBe('Moon, Venus');
  });

  it('leaves out a body with no position', () => {
    expect(sharedNames(['sun', 'jupiter'], lonOf).has('jupiter')).toBe(false);
  });
});
