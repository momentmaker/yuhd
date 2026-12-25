import type { Belonging, BelongingPlace, StrongLine, Toward } from './belonging.ts';
import type { EarthBody, LineAngle } from './strong-lines.ts';

/** The words the prompt, the list and the globe share for the strong lines, so all three say the same thing. */
export const LINE_FOR: Readonly<Record<EarthBody, string>> = {
  sun: 'being seen, standing',
  mars: 'drive, building',
  jupiter: 'teaching, faith, growth',
  mercury: 'words, study, trade',
  moon: 'home, feeling settled',
  venus: 'love, art, ease',
  saturn: 'long work, discipline',
};
const NAMES: Readonly<Record<EarthBody, string>> = {
  sun: 'Sun',
  moon: 'Moon',
  mercury: 'Mercury',
  venus: 'Venus',
  mars: 'Mars',
  jupiter: 'Jupiter',
  saturn: 'Saturn',
};
export const ANGLE_WORDS: Readonly<Record<LineAngle, string>> = {
  highest: 'at its highest',
  lowest: 'at its lowest',
  rising: 'rising',
  setting: 'setting',
};

/** "Mercury" or "Sun", as a label. */
export const earthBodyLabel = (body: EarthBody): string => NAMES[body];
/** "Mercury" or "the Sun", in a sentence. */
export const earthBodyName = (body: EarthBody): string =>
  body === 'sun' || body === 'moon' ? `the ${NAMES[body]}` : NAMES[body];
export const lineName = (line: Pick<StrongLine, 'body' | 'angle'>): string =>
  `${NAMES[line.body]} ${ANGLE_WORDS[line.angle]}`;

/** A distance to the nearest 10 km, its unit never wrapped away from it. */
export const kmWords = (km: number): string => `${(Math.round(km / 10) * 10).toLocaleString('en-US')}\u00a0km`;

/** "A", "A and B", "A, B and C". */
export function listed(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/** The kilometers a band reaches either way at the equator, for a birth time known within a range. */
export const bandKm = (belonging: Belonging): string => kmWords(belonging.sweepDeg * 111.32);

export const TOWARD_WORDS: Readonly<Record<Toward, string>> = {
  east: 'east',
  south: 'south',
  west: 'west',
  north: 'north',
  center: 'the center',
};

/** What a place is to the visitor, in the site's words. */
export const PLACE_ROLE: Readonly<Record<BelongingPlace['slot'], string>> = {
  born: 'where you were born',
  home: 'where you live',
  one: 'a place you wonder about',
  two: 'a place you wonder about',
  three: 'a place you wonder about',
};
