import type { BirthInput, Body, Position } from '@yuhd/engine';
import {
  DEG,
  eclipticToEquatorial,
  horizontal,
  julianDay,
  localSiderealDegrees,
  obliquity,
  rev,
  sunAt,
} from '../../scripts/sky/astro.ts';
import { STARS } from '../../scripts/sky/stars.ts';
import { SKY_BODIES, type SkyBody } from './links.ts';

export type Horizontal = { az: number; alt: number };
export type SkyStar = Horizontal & { name: string; mag: number; ci: number };
export type Placement = Horizontal & { lon: number };
export type EclipticPositions = Partial<Record<SkyBody, { lon: number; lat: number }>>;
export type BirthSky = {
  at: Date;
  /** The Sun above −6°: the sky is blue and only the Sun and the Moon are drawn. */
  daylight: boolean;
  stars: SkyStar[];
  /** The Sun's path, every 3° of longitude, in longitude order. */
  ecliptic: Horizontal[];
  /** The Sun's path at any tropical longitude, where its scales are marked. */
  pathAt: (lon: number) => Horizontal;
  placements: Partial<Record<SkyBody, Placement>>;
  /**
   * The Moon's lit fraction, 0 at new and 1 at full; null until the engine answers. Its lit limb faces the Sun,
   * at the angle sky-view's towardSun gives.
   */
  moonLit: number | null;
};

const PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const;
/** Annual precession in right ascension (m) and declination (n), in arcseconds, at J2000 (Meeus 21.1). */
const PRECESSION_M = 46.1244;
const PRECESSION_N = 20.0431;

/**
 * A J2000 star moved to the equinox of the date, to first order. Back to 1800 that holds to 0.05° for every
 * star in the list but Polaris, which it leaves about 0.9° off (unprecessed, Polaris would be 1.1° off).
 */
function precessed(raHours: number, decDeg: number, at: Date): { ra: number; dec: number } {
  const years = (julianDay(at) - 2_451_545) / 365.25;
  const ra = raHours * 15;
  const raShift = PRECESSION_M + PRECESSION_N * Math.sin(ra * DEG) * Math.tan(decDeg * DEG);
  const decShift = PRECESSION_N * Math.cos(ra * DEG);
  return { ra: rev(ra + (years * raShift) / 3600) / 15, dec: decDeg + (years * decShift) / 3600 };
}

/** The instant the sky is drawn for: the birth time, or the middle of a birth-time window. */
export function skyMoment(input: BirthInput): Date {
  const time = input.time;
  return time.known
    ? new Date(time.utc)
    : new Date((Date.parse(time.windowStartUtc) + Date.parse(time.windowEndUtc)) / 2);
}

/** What to ask the engine for: the ten bodies and the lunar node Human Design uses. */
export function skyRequest(node: 'true' | 'mean'): Body[] {
  return [...PLANETS, node === 'true' ? 'true-node' : 'mean-node'];
}

/** The engine's tropical positions by sky body; the south node and Earth are the points opposite. */
export function eclipticPositions(request: readonly Body[], positions: readonly Position[]): EclipticPositions {
  if (request.length !== positions.length) {
    throw new Error(`asked the engine for ${request.length} positions and got ${positions.length}`);
  }
  const out: EclipticPositions = {};
  request.forEach((body, i) => {
    const p = positions[i];
    if (!p) return;
    if (body === 'true-node' || body === 'mean-node') {
      out['north-node'] = { lon: p.lon, lat: p.lat };
      out['south-node'] = { lon: rev(p.lon + 180), lat: -p.lat };
    } else {
      out[body] = { lon: p.lon, lat: p.lat };
    }
  });
  if (out.sun) out.earth = { lon: rev(out.sun.lon + 180), lat: -out.sun.lat };
  return out;
}

export function birthSky(input: BirthInput, positions: EclipticPositions | null): BirthSky {
  const at = skyMoment(input);
  const lst = localSiderealDegrees(at, input.lon);
  const eps = obliquity(at);
  const toHorizon = (lon: number, lat: number): Horizontal => {
    const { ra, dec } = eclipticToEquatorial(lon, lat, eps);
    return horizontal(ra, dec, lst, input.lat);
  };
  const sun = sunAt(at);
  const daylight = horizontal(sun.ra, sun.dec, lst, input.lat).alt > -6;
  const stars = STARS.map(([name, ra2000, dec2000, mag, ci]) => {
    const { ra, dec } = precessed(ra2000, dec2000, at);
    return { name, mag, ci, ...horizontal(ra, dec, lst, input.lat) };
  }).filter((star) => star.alt > -1);
  const pathAt = (lon: number): Horizontal => toHorizon(lon, 0);
  const ecliptic = Array.from({ length: 120 }, (_, i) => pathAt(i * 3));
  const placements: Partial<Record<SkyBody, Placement>> = {};
  for (const body of SKY_BODIES) {
    const p = positions?.[body];
    if (p) placements[body] = { lon: p.lon, ...toHorizon(p.lon, p.lat) };
  }
  const moon = positions?.moon;
  const solar = positions?.sun;
  const moonLit = moon && solar ? (1 - Math.cos((moon.lon - solar.lon) * DEG)) / 2 : null;
  return { at, daylight, stars, ecliptic, pathAt, placements, moonLit };
}
