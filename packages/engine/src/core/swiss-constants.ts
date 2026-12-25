import type { Ayanamsa, Body } from './types.ts';

export const SEFLG_SWIEPH = 2;
export const SEFLG_MOSEPH = 4;
export const SEFLG_SPEED = 256;
export const SEFLG_EQUATORIAL = 2_048;
export const SEFLG_SIDEREAL = 65_536;
export const SE_GREG_CAL = 1;
export const J2000_JD = 2451545.0;
export const FULL_PRECISION_START_JD = 2378497.5;
export const FULL_PRECISION_END_JD = 2597640.5;

export const BODY_ID: Readonly<Record<Body, number>> = {
  sun: 0,
  moon: 1,
  mercury: 2,
  venus: 3,
  mars: 4,
  jupiter: 5,
  saturn: 6,
  uranus: 7,
  neptune: 8,
  pluto: 9,
  'mean-node': 10,
  'true-node': 11,
};

export const SIDEREAL_MODE: Readonly<Record<Ayanamsa, number>> = {
  lahiri: 1,
  raman: 3,
  krishnamurti: 5,
  'true-citra': 27,
  'true-pushya': 29,
};

export const BODIES = Object.keys(BODY_ID) as Body[];
export const AYANAMSAS = Object.keys(SIDEREAL_MODE) as Ayanamsa[];
