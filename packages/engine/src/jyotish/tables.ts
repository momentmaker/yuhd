import type { GRAHAS, NAKSHATRAS, SIGNS } from '../ids/vocab.ts';

export { GRAHAS, NAKSHATRAS, SIGNS } from '../ids/vocab.ts';

export type Sign = (typeof SIGNS)[number];
export type Nakshatra = (typeof NAKSHATRAS)[number];
export type Graha = (typeof GRAHAS)[number];
export type PlanetGraha = Exclude<Graha, 'rahu' | 'ketu'>;

export const SIGN_LORD: readonly PlanetGraha[] = [
  'mars',
  'venus',
  'mercury',
  'moon',
  'sun',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'saturn',
  'jupiter',
];

export const DASHA_SEQUENCE: readonly Graha[] = [
  'ketu',
  'venus',
  'sun',
  'moon',
  'mars',
  'rahu',
  'jupiter',
  'saturn',
  'mercury',
];
export const DASHA_YEARS: Readonly<Record<Graha, number>> = {
  ketu: 7,
  venus: 20,
  sun: 6,
  moon: 10,
  mars: 7,
  rahu: 18,
  jupiter: 16,
  saturn: 19,
  mercury: 17,
};
