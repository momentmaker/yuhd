/** The Earth as a sphere: places as unit vectors, and the distances and headings between them. */
export type Vec = readonly [number, number, number];
export type GeoPoint = { lat: number; lon: number };

export const DEG = Math.PI / 180;
/** One degree of a great circle on a sphere of the Earth's mean radius (6,371 km). */
export const KM_PER_DEGREE = 111.195;

export const clamp = (x: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, x));
/** Any longitude as one from -180 to 180. */
export const wrapLon = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function vecOf({ lat, lon }: GeoPoint): Vec {
  const c = Math.cos(lat * DEG);
  return [c * Math.cos(lon * DEG), c * Math.sin(lon * DEG), Math.sin(lat * DEG)];
}

export function pointOf(v: Vec): GeoPoint {
  return { lat: Math.asin(clamp(v[2], -1, 1)) / DEG, lon: Math.atan2(v[1], v[0]) / DEG };
}

export function kmBetween(a: GeoPoint, b: GeoPoint): number {
  const [u, v] = [vecOf(a), vecOf(b)];
  const across = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
  return (Math.atan2(across, dot(u, v)) / DEG) * KM_PER_DEGREE;
}

/** The compass heading the shortest way from one place to another sets out on, in degrees from north through east. */
export function headingTo(from: GeoPoint, to: GeoPoint): number {
  const turn = (to.lon - from.lon) * DEG;
  const [a, b] = [from.lat * DEG, to.lat * DEG];
  const east = Math.sin(turn) * Math.cos(b);
  const north = Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(turn);
  return (Math.atan2(east, north) / DEG + 360) % 360;
}
