import type { UtcParts } from './time.ts';

export type Body =
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto'
  | 'mean-node'
  | 'true-node';
export type Ayanamsa = 'lahiri' | 'true-citra' | 'raman' | 'krishnamurti' | 'true-pushya';
export type Zodiac = { kind: 'tropical' } | { kind: 'sidereal'; ayanamsa: Ayanamsa };
export type Position = { lon: number; lat: number; speed: number; source: 'swiss' | 'moshier' };

export const TROPICAL: Zodiac = { kind: 'tropical' };

export interface PositionCore {
  swissVersion(): string;
  toJulian(utc: UtcParts): { jdUt: number; jdTt: number };
  deltaTSeconds(jdUt: number): number;
  position(jdUt: number, body: Body, zodiac: Zodiac): Position;
  /** Apparent right ascension and declination in degrees, of the true equator and equinox of date. */
  equatorial(jdUt: number, body: Body): { ra: number; dec: number };
  ayanamsa(jdUt: number, mode: Ayanamsa): number;
  ascendant(jdUt: number, lat: number, lon: number, zodiac: Zodiac): { asc: number; mc: number };
  sunCrossing(targetLon: number, jdUtFrom: number): number;
  siderealTimeHours(jdUt: number): number;
  equationOfTimeMinutes(jdUt: number): number;
}

export interface SwissBackend {
  readonly wasmSha256: string;
  readonly expectedSwissVersion: string;
  version(): string;
  writeFile(path: string, data: Uint8Array): void;
  setEphePath(path: string): void;
  utcToJd(parts: UtcParts): { jdTt: number; jdUt: number };
  deltaTDays(jdUt: number, flags: number): number;
  calcUt(jdUt: number, body: number, flags: number): { xx: ArrayLike<number>; retflag: number; error: string };
  setSidMode(mode: number): void;
  ayanamsaExUt(jdUt: number, flags: number): { value: number; retflag: number; error: string };
  housesEx(jdUt: number, flags: number, lat: number, lon: number): { asc: number; mc: number; retflag: number };
  solcrossUt(targetLon: number, jdUt: number, flags: number): number;
  sidtimeHours(jdUt: number): number;
  timeEquDays(jdUt: number): number;
}

export type SwissInfo = {
  version: string;
  wasmSha256: string;
  ephemeris: { file: string; header: string; sha256: string }[];
};
export type Runtime = { core: PositionCore; swiss: SwissInfo };
