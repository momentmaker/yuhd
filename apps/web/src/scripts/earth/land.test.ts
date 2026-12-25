import { describe, expect, it } from 'vitest';
import { PLACES } from '../../lib/earth/testing.ts';
import { isLand } from './land.ts';

describe('isLand', () => {
  it.each([
    ['Chicago', 41.9, -88.5],
    ['the Sahara', 23, 10],
    ['Siberia by the date line', 67, 178],
    ['the South Pole', -89.5, 20],
    ['Greenland', 72, -40],
    ['Australia', -25, 135],
  ])('is land in %s', (_, lat, lon) => expect(isLand({ lat, lon })).toBe(true));

  it.each([
    ['the Pacific at the date line', 0, 180],
    ['the North Pole', 89, 0],
    ['the Atlantic', 30, -40],
    ['the Caspian Sea', 41.5, 50.8],
    ['the Southern Ocean', -60, 100],
  ])('is water in %s', (_, lat, lon) => expect(isLand({ lat, lon })).toBe(false));

  it('has nearly every large inland city on land', () => {
    // #given the 1,500 largest cities, whose harbors a coastline this coarse may leave in the water
    const cities = PLACES.largest(1500);
    const ashore = cities.filter(isLand).length / cities.length;
    expect(ashore).toBeGreaterThan(0.88);
  });
});
