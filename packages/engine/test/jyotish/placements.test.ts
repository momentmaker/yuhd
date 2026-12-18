import { describe, expect, it } from 'vitest';
import {
  dasamsaIndex,
  houseLords,
  nakshatraOf,
  navamsaIndex,
  signIndex,
  wholeSignHouse,
} from '../../src/jyotish/placements.ts';
import { NAKSHATRAS, SIGNS } from '../../src/jyotish/tables.ts';

const EPS = 1e-9;
const sign = (i: number): string => SIGNS[i];
const nak = (lon: number): string => {
  const { index, pada } = nakshatraOf(lon);
  return `${NAKSHATRAS[index]}:${pada}`;
};

describe('signs', () => {
  it.each([
    [0, 'aries'],
    [30 - EPS, 'aries'],
    [30, 'taurus'],
    [359.9, 'pisces'],
    [-1, 'pisces'],
  ])('%s° is %s', (lon, name) => {
    expect(sign(signIndex(lon))).toBe(name);
  });
});

describe('nakshatras and padas at their edges', () => {
  it.each([
    [0, 'ashwini:1'],
    [360 / 27 - EPS, 'ashwini:4'],
    [360 / 27, 'bharani:1'],
    [120 - EPS, 'ashlesha:4'],
    [120, 'magha:1'],
    [360 - EPS, 'revati:4'],
  ])('%s° is %s', (lon, expected) => {
    expect(nak(lon)).toBe(expected);
  });
});

describe('D9 by Parashara', () => {
  it.each([
    [0, 'aries'],
    [30, 'capricorn'],
    [60, 'libra'],
    [45, 'taurus'],
    [30 + 10 / 3 - EPS, 'capricorn'],
    [30 + 10 / 3, 'aquarius'],
  ])('%s° falls in the %s navamsa', (lon, name) => {
    expect(sign(navamsaIndex(lon))).toBe(name);
  });
});

describe('D10 by Parashara', () => {
  it.each([
    [0, 'aries'],
    [45, 'gemini'],
    [33, 'aquarius'],
    [33 - EPS, 'capricorn'],
  ])('%s° falls in the %s dasamsa', (lon, name) => {
    expect(sign(dasamsaIndex(lon))).toBe(name);
  });
});

describe('whole-sign houses', () => {
  it('counts houses from the lagna sign', () => {
    expect(wholeSignHouse(3, 6)).toBe(10);
  });

  it('gives Saturn as lord of the 10th for an Aries lagna', () => {
    expect(houseLords(0)[9]).toEqual({ house: 10, lord: 'saturn' });
  });
});
