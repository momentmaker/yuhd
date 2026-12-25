import type { Belonging } from '../../lib/earth/belonging.ts';
import { DEG, type GeoPoint, KM_PER_DEGREE, kmBetween, type Vec, vecOf, wrapLon } from '../../lib/earth/sphere.ts';
import { type EarthBody, type LineAngle, linePoints, STRONG_ANGLE } from '../../lib/earth/strong-lines.ts';
import { type Body, bodies, localSiderealDegrees } from '../sky/astro.ts';

export type Shown = { body: EarthBody; v: Vec; sky: Body };
export type DrawnLine = {
  body: EarthBody;
  angle: LineAngle;
  /** The line itself; its middle one, for a band. */
  points: (GeoPoint & { v: Vec })[];
  /** Copies slid across the birth time's range: drawn faint and wide, they make its glow or its band. */
  strands: Vec[][];
};
export type Ring = { body: EarthBody; middle: Vec[]; widthDeg: number };

/** Everything the globe draws of one birth, worked out once: turning the globe only looks at it from elsewhere. */
export type Scenery = {
  siderealDeg: number;
  /** The bodies on their ring round the Earth. */
  shown: Shown[];
  sun: Shown | null;
  moon: Shown | null;
  /** The hour is known closely enough for the Earth's turn, and so its day and night, to be drawn. */
  timed: boolean;
  sweepDeg: number;
  band: boolean;
  lines: DrawnLine[];
  /** The other 21, for "Show every line"; none for a band. */
  others: DrawnLine[];
  /** With no hour, the latitude each body passed over, which the turning Earth leaves in place. */
  rings: Ring[];
  /** City lights, largest first. */
  lights: Vec[];
  /** One line through the places of a life, in order, by the shortest ways; empty with fewer than two. */
  thread: Vec[];
};

const ANGLES: readonly LineAngle[] = ['highest', 'lowest', 'rising', 'setting'];
/** A time to the minute was often rounded to five, which slides a line this far either way. */
const ROUNDING_DEG = 0.63;
const RING_STEP = 3;
/** A latitude that moved less than this in the day is a line, not a band. */
const RING_BAND_DEG = 1.5;

const THREAD_STEP_KM = 200;

/** Points along the shortest way from one place to another, both ends included. */
function shortestWay(from: GeoPoint, to: GeoPoint): Vec[] {
  const [a, b] = [vecOf(from), vecOf(to)];
  const km = kmBetween(from, to);
  const angle = (km / KM_PER_DEGREE) * DEG;
  const steps = Math.max(1, Math.ceil(km / THREAD_STEP_KM));
  if (Math.sin(angle) < 1e-6) return [a, b];
  return Array.from({ length: steps + 1 }, (_, i): Vec => {
    const t = i / steps;
    const [p, q] = [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
    return [p * a[0] + q * b[0], p * a[1] + q * b[1], p * a[2] + q * b[2]];
  });
}

export function sceneryOf(
  at: Date,
  belonging: Belonging,
  lights: readonly GeoPoint[],
  life: readonly GeoPoint[] = [],
): Scenery {
  const siderealDeg = localSiderealDegrees(at, 0);
  const shown = bodies(at).flatMap((sky): Shown[] => {
    const body = belonging.latitudes.find((entry) => entry.body === sky.name.toLowerCase())?.body;
    return body ? [{ body, sky, v: vecOf({ lat: sky.dec, lon: wrapLon(sky.ra * 15 - siderealDeg) }) }] : [];
  });
  const band = belonging.sure === 'range';
  const reach = band ? belonging.sweepDeg : ROUNDING_DEG;
  const strandCount = band ? 15 : 3;
  const lines = belonging.lines.map(
    ({ body, angle, over }): DrawnLine => ({
      body,
      angle,
      points: linePoints(over, angle),
      strands: Array.from({ length: strandCount }, (_, i) =>
        linePoints(over, angle, reach * ((2 * i) / (strandCount - 1) - 1)).map(({ v }) => v),
      ),
    }),
  );
  const others =
    belonging.sure === 'exact'
      ? belonging.lines.flatMap(({ body, over }) =>
          ANGLES.filter((angle) => angle !== STRONG_ANGLE[body]).map(
            (angle): DrawnLine => ({ body, angle, points: linePoints(over, angle), strands: [] }),
          ),
        )
      : [];
  const rings =
    belonging.sure === 'day'
      ? belonging.latitudes.map(({ body, south, north }): Ring => {
          const lat = (south + north) / 2;
          const middle = Array.from({ length: 360 / RING_STEP + 1 }, (_, i) => vecOf({ lat, lon: i * RING_STEP }));
          return { body, middle, widthDeg: north - south > RING_BAND_DEG ? north - south : 0 };
        })
      : [];
  return {
    siderealDeg,
    shown,
    sun: shown.find(({ body }) => body === 'sun') ?? null,
    moon: shown.find(({ body }) => body === 'moon') ?? null,
    timed: belonging.sure !== 'day',
    sweepDeg: belonging.sweepDeg,
    band,
    lines,
    others,
    rings,
    lights: lights.map(vecOf),
    thread: life.slice(1).flatMap((place, i) => shortestWay(life[i] ?? place, place)),
  };
}
