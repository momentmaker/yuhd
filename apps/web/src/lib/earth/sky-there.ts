import { clamp, DEG, dot, type GeoPoint, vecOf } from './sphere.ts';
import type { EarthBody } from './strong-lines.ts';

/**
 * The seven bodies over a place at the birth: up, highest first; down; or on the horizon, where the air's bending, the
 * Moon's nearness or a birth time known within a range could have it either way.
 */
export type SkyThere = { up: EarthBody[]; down: EarthBody[]; edge: EarthBody[]; sunUp: boolean };

const HORIZON_DEG = 1;
/** With the Sun lower than this the drawn sky is dark enough to show the planets. */
const DAYLIGHT_DEG = -4;

export function skyThere(
  overhead: readonly { body: EarthBody; over: GeoPoint }[],
  sweepDeg: number,
  place: GeoPoint,
): SkyThere {
  const zenith = vecOf(place);
  const altitude = (over: GeoPoint, slide: number): number =>
    Math.asin(clamp(dot(vecOf({ lat: over.lat, lon: over.lon + slide }), zenith), -1, 1)) / DEG;
  const seen = overhead
    .map(({ body, over }) => {
      const all = [-sweepDeg, 0, sweepDeg].map((slide) => altitude(over, slide));
      return { body, alt: altitude(over, 0), lowest: Math.min(...all), highest: Math.max(...all) };
    })
    .sort((a, b) => b.alt - a.alt);
  const bodies = (some: typeof seen): EarthBody[] => some.map(({ body }) => body);
  return {
    up: bodies(seen.filter(({ lowest }) => lowest > HORIZON_DEG)),
    down: bodies(seen.filter(({ highest }) => highest < -HORIZON_DEG)),
    edge: bodies(seen.filter(({ lowest, highest }) => lowest <= HORIZON_DEG && highest >= -HORIZON_DEG)),
    sunUp: seen.some(({ body, alt }) => body === 'sun' && alt > DAYLIGHT_DEG),
  };
}
