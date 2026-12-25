// The sky the home page draws (Schlyter's orbital elements): light enough to work out on every frame, and within a
// tenth of a degree of JPL DE440 from 1869 to 2030 (astro.test.ts). Anything a reading cites comes from the sky
// engine (packages/engine) instead.

export const DEG = Math.PI / 180;
export const rev = (x: number): number => ((x % 360) + 360) % 360;
const sin = (d: number): number => Math.sin(d * DEG);
const cos = (d: number): number => Math.cos(d * DEG);
const atan2d = (y: number, x: number): number => Math.atan2(y, x) / DEG;

export const julianDay = (date: Date): number => date.getTime() / 86_400_000 + 2_440_587.5;

export type BodyName = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn';

export interface Body {
  name: BodyName;
  /** Tropical ecliptic longitude of date, degrees. */
  lon: number;
  lat: number;
  /** Right ascension in hours and declination in degrees, of date. */
  ra: number;
  dec: number;
  /** Moon only: elongation from the Sun in degrees (0 new, 180 full) and lit fraction. */
  elongation?: number;
  illuminated?: number;
}

type Elements = (d: number) => [n: number, i: number, w: number, a: number, e: number, m: number];

const PLANETS: ReadonlyArray<[BodyName, Elements]> = [
  [
    'Mercury',
    (d) => [
      48.3313 + 3.24587e-5 * d,
      7.0047 + 5e-8 * d,
      29.1241 + 1.01444e-5 * d,
      0.387098,
      0.205635 + 5.59e-10 * d,
      168.6562 + 4.0923344368 * d,
    ],
  ],
  [
    'Venus',
    (d) => [
      76.6799 + 2.4659e-5 * d,
      3.3946 + 2.75e-8 * d,
      54.891 + 1.38374e-5 * d,
      0.72333,
      0.006773 - 1.302e-9 * d,
      48.0052 + 1.6021302244 * d,
    ],
  ],
  [
    'Mars',
    (d) => [
      49.5574 + 2.11081e-5 * d,
      1.8497 - 1.78e-8 * d,
      286.5016 + 2.92961e-5 * d,
      1.523688,
      0.093405 + 2.516e-9 * d,
      18.6021 + 0.5240207766 * d,
    ],
  ],
  [
    'Jupiter',
    (d) => [
      100.4542 + 2.76854e-5 * d,
      1.303 - 1.557e-7 * d,
      273.8777 + 1.64505e-5 * d,
      5.20256,
      0.048498 + 4.469e-9 * d,
      19.895 + 0.0830853001 * d,
    ],
  ],
  [
    'Saturn',
    (d) => [
      113.6634 + 2.3898e-5 * d,
      2.4886 - 1.081e-7 * d,
      339.3939 + 2.97661e-5 * d,
      9.55475,
      0.055546 - 9.499e-9 * d,
      316.967 + 0.0334442282 * d,
    ],
  ],
];

function eccentricAnomaly(meanAnomaly: number, e: number): number {
  let ecc = meanAnomaly + (e / DEG) * sin(meanAnomaly) * (1 + e * cos(meanAnomaly));
  for (let k = 0; k < 6; k++) {
    ecc -= (ecc - (e / DEG) * sin(ecc) - meanAnomaly) / (1 - e * cos(ecc));
  }
  return ecc;
}

function orbitPosition(n: number, i: number, w: number, a: number, e: number, m: number): [number, number, number] {
  const ecc = eccentricAnomaly(rev(m), e);
  const xv = a * (cos(ecc) - e);
  const yv = a * Math.sqrt(1 - e * e) * sin(ecc);
  const v = atan2d(yv, xv);
  const r = Math.hypot(xv, yv);
  return [
    r * (cos(n) * cos(v + w) - sin(n) * sin(v + w) * cos(i)),
    r * (sin(n) * cos(v + w) + cos(n) * sin(v + w) * cos(i)),
    r * sin(v + w) * sin(i),
  ];
}

export const obliquity = (date: Date): number => 23.4393 - 3.563e-7 * (julianDay(date) - 2_451_543.5);

export function eclipticToEquatorial(lon: number, lat: number, eps = 23.4393): { ra: number; dec: number } {
  const x = cos(lon) * cos(lat);
  const y = sin(lon) * cos(lat);
  const z = sin(lat);
  const ye = y * cos(eps) - z * sin(eps);
  const ze = y * sin(eps) + z * cos(eps);
  return { ra: rev(atan2d(ye, x)) / 15, dec: atan2d(ze, Math.hypot(x, ye)) };
}

type EclipticBody = Omit<Body, 'ra' | 'dec'>;

interface SunOrbit {
  lon: number;
  /** Mean anomaly and argument of perihelion, which the Moon's perturbations need. */
  ms: number;
  ws: number;
  /** Distance in AU, which turns the planets' heliocentric places geocentric. */
  rs: number;
}

const daysFrom2000 = (date: Date): number => julianDay(date) - 2_451_543.5;
const obliquityOn = (d: number): number => 23.4393 - 3.563e-7 * d;
const withEquatorial = (b: EclipticBody, eps: number): Body => ({ ...b, ...eclipticToEquatorial(b.lon, b.lat, eps) });

function sunOrbit(d: number): SunOrbit {
  const ws = 282.9404 + 4.70935e-5 * d;
  const es = 0.016709 - 1.151e-9 * d;
  const ms = rev(356.047 + 0.9856002585 * d);
  const eccS = eccentricAnomaly(ms, es);
  const xvs = cos(eccS) - es;
  const yvs = Math.sqrt(1 - es * es) * sin(eccS);
  return { lon: rev(atan2d(yvs, xvs) + ws), ms, ws, rs: Math.hypot(xvs, yvs) };
}

function moonOn(d: number, sun: SunOrbit): EclipticBody {
  const { ms, ws } = sun;
  const nm = 125.1228 - 0.0529538083 * d;
  const wm = 318.0634 + 0.1643573223 * d;
  const mm = rev(115.3654 + 13.0649929509 * d);
  const [xm, ym, zm] = orbitPosition(nm, 5.1454, wm, 60.2666, 0.0549, mm);
  const ls = ms + ws;
  const lm = mm + wm + nm;
  const dd = lm - ls;
  const f = lm - nm;
  const moonLon =
    atan2d(ym, xm) -
    1.274 * sin(mm - 2 * dd) +
    0.658 * sin(2 * dd) -
    0.186 * sin(ms) -
    0.059 * sin(2 * mm - 2 * dd) -
    0.057 * sin(mm - 2 * dd + ms) +
    0.053 * sin(mm + 2 * dd) +
    0.046 * sin(2 * dd - ms) +
    0.041 * sin(mm - ms) -
    0.035 * sin(dd) -
    0.031 * sin(mm + ms) -
    0.015 * sin(2 * f - 2 * dd) +
    0.011 * sin(mm - 4 * dd);
  const moonLat =
    atan2d(zm, Math.hypot(xm, ym)) -
    0.173 * sin(f - 2 * dd) -
    0.055 * sin(mm - f - 2 * dd) -
    0.046 * sin(mm + f - 2 * dd) +
    0.033 * sin(f + 2 * dd) +
    0.017 * sin(2 * mm + f);
  const elongation = rev(moonLon - sun.lon);
  return { name: 'Moon', lon: rev(moonLon), lat: moonLat, elongation, illuminated: (1 - cos(elongation)) / 2 };
}

/** The Sun alone, for work that samples it many times, such as finding sunrise. */
export function sunAt(date: Date): Body {
  const d = daysFrom2000(date);
  return withEquatorial({ name: 'Sun', lon: sunOrbit(d).lon, lat: 0 }, obliquityOn(d));
}

/** The Sun and the Moon without the planets, for work that samples them many times, such as the calendar. */
export function sunAndMoon(date: Date): [sun: Body, moon: Body] {
  const d = daysFrom2000(date);
  const eps = obliquityOn(d);
  const sun = sunOrbit(d);
  return [withEquatorial({ name: 'Sun', lon: sun.lon, lat: 0 }, eps), withEquatorial(moonOn(d, sun), eps)];
}

export function bodies(date: Date): Body[] {
  const d = daysFrom2000(date);
  const eps = obliquityOn(d);
  const sun = sunOrbit(d);
  const xs = sun.rs * cos(sun.lon);
  const ys = sun.rs * sin(sun.lon);

  const raw: EclipticBody[] = [{ name: 'Sun', lon: sun.lon, lat: 0 }, moonOn(d, sun)];

  const mj = rev(19.895 + 0.0830853001 * d);
  const msat = rev(316.967 + 0.0334442282 * d);
  for (const [name, elements] of PLANETS) {
    const [xh, yh, zh] = orbitPosition(...elements(d));
    let lon = atan2d(yh + ys, xh + xs);
    let lat = atan2d(zh, Math.hypot(xh + xs, yh + ys));
    if (name === 'Jupiter') {
      lon +=
        -0.332 * sin(2 * mj - 5 * msat - 67.6) -
        0.056 * sin(2 * mj - 2 * msat + 21) +
        0.042 * sin(3 * mj - 5 * msat + 21) -
        0.036 * sin(mj - 2 * msat) +
        0.022 * cos(mj - msat) +
        0.023 * sin(2 * mj - 3 * msat + 52) -
        0.016 * sin(mj - 5 * msat - 69);
    }
    if (name === 'Saturn') {
      lon +=
        0.812 * sin(2 * mj - 5 * msat - 67.6) -
        0.229 * cos(2 * mj - 4 * msat - 2) +
        0.119 * sin(mj - 2 * msat - 3) +
        0.046 * sin(2 * mj - 6 * msat - 69) +
        0.014 * sin(mj - 3 * msat + 32);
      lat += -0.02 * cos(2 * mj - 4 * msat - 2) + 0.018 * sin(2 * mj - 6 * msat - 49);
    }
    raw.push({ name, lon: rev(lon), lat });
  }

  return raw.map((b) => withEquatorial(b, eps));
}

export function bodyNamed(list: readonly Body[], name: BodyName): Body {
  const found = list.find((b) => b.name === name);
  if (!found) throw new Error(`No ${name} in the body list`);
  return found;
}

/** Local sidereal time in degrees. */
export const localSiderealDegrees = (date: Date, lonDeg: number): number =>
  rev(280.46061837 + 360.98564736629 * (julianDay(date) - 2_451_545) + lonDeg);

/** Altitude and azimuth (from north, eastward), degrees. */
export function horizontal(
  raHours: number,
  decDeg: number,
  lstDeg: number,
  latDeg: number,
): { alt: number; az: number } {
  const h = lstDeg - raHours * 15;
  const alt = Math.asin(sin(decDeg) * sin(latDeg) + cos(decDeg) * cos(latDeg) * cos(h)) / DEG;
  const az = rev(atan2d(-sin(h) * cos(decDeg), sin(decDeg) * cos(latDeg) - cos(decDeg) * sin(latDeg) * cos(h)));
  return { alt, az };
}

/**
 * The way the Moon's lit side faces, as a screen angle in radians (0 right, π/2 down) under a sky drawn zenith up with
 * azimuth running right. It is the great circle toward the Sun, not the line between their drawn places: a flat map of
 * the sky bends that line, by more than 90° at times.
 */
export function towardSun(moon: { alt: number; az: number }, sun: { alt: number; az: number }): number {
  const across = cos(sun.alt) * sin(sun.az - moon.az);
  const up = cos(moon.alt) * sin(sun.alt) - sin(moon.alt) * cos(sun.alt) * cos(sun.az - moon.az);
  return Math.atan2(-up, across);
}

export function galacticToEquatorial(l: number, b: number): { ra: number; dec: number } {
  const ra0 = 192.85948;
  const dec0 = 27.12825;
  const l0 = 122.93192;
  const dec = Math.asin(sin(dec0) * sin(b) + cos(dec0) * cos(b) * cos(l0 - l)) / DEG;
  const ra = rev(ra0 + atan2d(cos(b) * sin(l0 - l), cos(dec0) * sin(b) - sin(dec0) * cos(b) * cos(l0 - l)));
  return { ra: ra / 15, dec };
}

/** Equation of time in minutes (apparent minus mean solar time), good to about half a minute. */
export function equationOfTimeMinutes(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - start) / 86_400_000;
  const b = (360 / 365) * (dayOfYear - 81);
  return 9.87 * sin(2 * b) - 7.53 * cos(b) - 1.5 * sin(b);
}
