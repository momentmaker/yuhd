import type { EARTH_BODIES } from '@yuhd/engine/ids';
import {
  clamp,
  DEG,
  dot,
  type GeoPoint,
  KM_PER_DEGREE,
  kmBetween,
  pointOf,
  type Vec,
  vecOf,
  wrapLon,
} from './sphere.ts';

export type EarthBody = (typeof EARTH_BODIES)[number];
/** Where in the sky a body stood along one of its lines. */
export type LineAngle = 'highest' | 'lowest' | 'rising' | 'setting';

/**
 * Dig bala, directional strength (Brihat Parashara Hora Shastra 3.35): the one place in the sky where each body is
 * strongest. East is the rising horizon, south the highest point, west the setting horizon and north the lowest.
 */
export const STRONG_ANGLE: Readonly<Record<EarthBody, LineAngle>> = {
  sun: 'highest',
  mars: 'highest',
  jupiter: 'rising',
  mercury: 'rising',
  moon: 'lowest',
  venus: 'lowest',
  saturn: 'setting',
};
/** A place this near a line is close to it (spec §4): about one large city in twelve is, to one of the seven. */
export const CLOSE_KM = 200;

/** A line's middle, on the equator, and the way it runs from there: every line is half of a great circle. */
function halfCircle(over: GeoPoint, angle: LineAngle): { middle: Vec; along: Vec } {
  const { lat, lon } = over;
  if (angle === 'highest') return { middle: vecOf({ lat: 0, lon }), along: [0, 0, 1] };
  if (angle === 'lowest') return { middle: vecOf({ lat: 0, lon: lon + 180 }), along: [0, 0, 1] };
  const north: Vec = [
    -Math.sin(lat * DEG) * Math.cos(lon * DEG),
    -Math.sin(lat * DEG) * Math.sin(lon * DEG),
    Math.cos(lat * DEG),
  ];
  return { middle: vecOf({ lat: 0, lon: lon + (angle === 'rising' ? -90 : 90) }), along: north };
}

/** Points along the line where a body, standing above `over`, is at an angle of the sky; `slide` turns the Earth under it. */
export function linePoints(over: GeoPoint, angle: LineAngle, slide = 0, step = 3): (GeoPoint & { v: Vec })[] {
  const { middle, along } = halfCircle({ lat: over.lat, lon: over.lon + slide }, angle);
  const count = Math.round(180 / step);
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = (-90 + (i * 180) / count) * DEG;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const v: Vec = [c * middle[0] + s * along[0], c * middle[1] + s * along[1], c * middle[2] + s * along[2]];
    return { ...pointOf(v), v };
  });
}

/** How far a place is from the line, in km: across to it, or to its end when the place lies beyond. */
export function kmToLine(over: GeoPoint, angle: LineAngle, place: GeoPoint): number {
  const { middle, along } = halfCircle(over, angle);
  const v = vecOf(place);
  if (dot(v, middle) < 0) {
    const end = (sign: 1 | -1): GeoPoint => pointOf([sign * along[0], sign * along[1], sign * along[2]]);
    return Math.min(kmBetween(place, end(1)), kmBetween(place, end(-1)));
  }
  const pole: Vec = [
    middle[1] * along[2] - middle[2] * along[1],
    middle[2] * along[0] - middle[0] * along[2],
    middle[0] * along[1] - middle[1] * along[0],
  ];
  return (Math.abs(Math.asin(clamp(dot(v, pole), -1, 1))) / DEG) * KM_PER_DEGREE;
}

/** The farthest a place is from the line while the Earth turns `sweep` degrees either way: how sure "close" is. */
export function farthestKm(over: GeoPoint, angle: LineAngle, place: GeoPoint, sweep: number): number {
  if (sweep === 0) return kmToLine(over, angle, place);
  const slides = [-1, -0.5, 0, 0.5, 1].map((share) => share * sweep);
  return Math.max(...slides.map((slide) => kmToLine({ lat: over.lat, lon: wrapLon(over.lon + slide) }, angle, place)));
}
