import { describe, expect, it } from 'vitest';
import { foldName } from './fold.ts';

describe('foldName', () => {
  it.each([
    ['München', 'munchen'],
    ['Kraków', 'krakow'],
    ['Ærøskøbing', 'aeroskobing'],
    ['Straße', 'strasse'],
    ['  Springfield,   IL ', 'springfield il'],
    ["Xi'an", 'xi an'],
    ['Łódź', 'lodz'],
  ])('%s folds to %s', (input, folded) => {
    expect(foldName(input)).toBe(folded);
  });
});
