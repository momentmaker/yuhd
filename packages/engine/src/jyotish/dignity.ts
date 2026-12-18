import type { DIGNITIES } from '../ids/vocab.ts';
import { degreeInSign, signIndex } from './placements.ts';
import { type Graha, type PlanetGraha, SIGN_LORD } from './tables.ts';

export type Dignity = (typeof DIGNITIES)[number];

export const EXALTATION_SIGN: Readonly<Record<PlanetGraha, number>> = {
  sun: 0,
  moon: 1,
  mars: 9,
  mercury: 5,
  jupiter: 3,
  venus: 11,
  saturn: 6,
};

export const MOOLATRIKONA: Readonly<Record<PlanetGraha, { sign: number; from: number; to: number }>> = {
  sun: { sign: 4, from: 0, to: 20 },
  moon: { sign: 1, from: 3, to: 30 },
  mars: { sign: 0, from: 0, to: 12 },
  mercury: { sign: 5, from: 15, to: 20 },
  jupiter: { sign: 8, from: 0, to: 10 },
  venus: { sign: 6, from: 0, to: 15 },
  saturn: { sign: 10, from: 0, to: 20 },
};

const OWN_SIGNS: Readonly<Record<PlanetGraha, readonly number[]>> = {
  sun: [4],
  moon: [3],
  mars: [0, 7],
  mercury: [2, 5],
  jupiter: [8, 11],
  venus: [1, 6],
  saturn: [9, 10],
};

export const NATURAL_FRIENDS: Readonly<Record<PlanetGraha, readonly PlanetGraha[]>> = {
  sun: ['moon', 'mars', 'jupiter'],
  moon: ['sun', 'mercury'],
  mars: ['sun', 'moon', 'jupiter'],
  mercury: ['sun', 'venus'],
  jupiter: ['sun', 'moon', 'mars'],
  venus: ['mercury', 'saturn'],
  saturn: ['mercury', 'venus'],
};

export const NATURAL_ENEMIES: Readonly<Record<PlanetGraha, readonly PlanetGraha[]>> = {
  sun: ['venus', 'saturn'],
  moon: [],
  mars: ['mercury'],
  mercury: ['moon'],
  jupiter: ['mercury', 'venus'],
  venus: ['sun', 'moon'],
  saturn: ['sun', 'moon', 'mars'],
};

export function dignityOf(graha: Graha, siderealLon: number): Dignity | null {
  if (graha === 'rahu' || graha === 'ketu') return null;
  const sign = signIndex(siderealLon);
  const degree = degreeInSign(siderealLon);
  if (sign === EXALTATION_SIGN[graha]) return 'exalted';
  if (sign === (EXALTATION_SIGN[graha] + 6) % 12) return 'debilitated';
  const mt = MOOLATRIKONA[graha];
  if (sign === mt.sign && degree >= mt.from && degree < mt.to) return 'moolatrikona';
  if (OWN_SIGNS[graha].includes(sign)) return 'own';
  const lord = SIGN_LORD[sign];
  if (NATURAL_FRIENDS[graha].includes(lord)) return 'friend';
  if (NATURAL_ENEMIES[graha].includes(lord)) return 'enemy';
  return 'neutral';
}
