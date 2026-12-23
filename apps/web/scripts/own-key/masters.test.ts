import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { indexPlaces } from '../../src/lib/places/places.ts';
import { MASTERS, mastersBirths } from './masters.ts';

const places = indexPlaces(JSON.parse(readFileSync(new URL('../../src/data/places.json', import.meta.url), 'utf8')));
const NOW = Date.parse('2026-12-23T12:00:00Z');

describe('the checklist masters', () => {
  it('finds each master’s birthplace in the place list, in the right state', () => {
    // #when
    const births = mastersBirths(places, NOW);
    // #then
    expect(births.map((b) => b.place.label)).toEqual([
      'Krishnanagar, West Bengal, India',
      'Shrīrāmpur, West Bengal, India',
      'Gorakhpur, Uttar Pradesh, India',
    ]);
  });

  it('reads every master as male with the time unknown, as the series’ sources give them', () => {
    // #when
    const births = mastersBirths(places, NOW);
    // #then
    expect(births.map((b) => [b.input.sex, b.input.time.known])).toEqual(MASTERS.map(() => ['male', false]));
  });

  it('says which master is missing when the place list loses one', () => {
    // #given
    const empty = { search: () => [] };
    // #then
    expect(() => mastersBirths(empty, NOW)).toThrow('Krishnanagar, West Bengal is not in the place list');
  });
});
