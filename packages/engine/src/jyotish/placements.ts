import { norm360 } from '../core/angles.ts';
import { type PlanetGraha, SIGN_LORD } from './tables.ts';

export const NAKSHATRA_SPAN = 360 / 27;

export function signIndex(lon: number): number {
  return Math.min(Math.floor(norm360(lon) / 30), 11);
}

export function degreeInSign(lon: number): number {
  return norm360(lon) - signIndex(lon) * 30;
}

export function nakshatraOf(lon: number): { index: number; pada: number } {
  const x = norm360(lon);
  const index = Math.min(Math.floor((x * 27) / 360), 26);
  const pada = (Math.min(Math.floor((x * 108) / 360), 107) % 4) + 1;
  return { index, pada };
}

export function navamsaIndex(lon: number): number {
  return Math.min(Math.floor((norm360(lon) * 9) / 30), 107) % 12;
}

export function dasamsaIndex(lon: number): number {
  const sign = signIndex(lon);
  const part = Math.min(Math.floor(degreeInSign(lon) / 3), 9);
  const start = sign % 2 === 0 ? sign : sign + 8;
  return (start + part) % 12;
}

export function wholeSignHouse(sign: number, lagnaSign: number): number {
  return ((sign - lagnaSign + 12) % 12) + 1;
}

export function houseLords(lagnaSign: number): { house: number; lord: PlanetGraha }[] {
  return Array.from({ length: 12 }, (_, i) => ({ house: i + 1, lord: SIGN_LORD[(lagnaSign + i) % 12] }));
}
