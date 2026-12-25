import { EARTH_BODIES } from '@yuhd/engine/ids';
import { describe, expect, it } from 'vitest';
import inputs from '../../../../../packages/engine/test/fixtures/inputs.json';
import places from '../../data/places.json';
import { bodies, localSiderealDegrees } from '../../scripts/sky/astro';
import { DEG, dot, headingTo, kmBetween, pointOf, vecOf, wrapLon } from './sphere.ts';
import { CLOSE_KM, kmToLine, type LineAngle, linePoints, STRONG_ANGLE } from './strong-lines.ts';

const ANGLES: LineAngle[] = ['highest', 'lowest', 'rising', 'setting'];
const OVER = [
  { lat: 21.9, lon: 109 },
  { lat: -23.2, lon: -26.6 },
  { lat: 0, lon: 179.5 },
  { lat: 28.4, lon: -179.9 },
];

describe('the strong lines', () => {
  it('follow the verse: where in the sky each body is strongest (BPHS 3.35)', () => {
    expect(STRONG_ANGLE).toEqual({
      sun: 'highest',
      mars: 'highest',
      jupiter: 'rising',
      mercury: 'rising',
      moon: 'lowest',
      venus: 'lowest',
      saturn: 'setting',
    });
    expect(Object.keys(STRONG_ANGLE).sort()).toEqual([...EARTH_BODIES].sort());
  });

  it('put the body on the meridian or the horizon at every point of its line, on the side they name', () => {
    for (const over of OVER)
      for (const angle of ANGLES)
        for (const point of linePoints(over, angle)) {
          const altitude = Math.asin(dot(vecOf(over), vecOf(point))) / DEG;
          const hourAngle = wrapLon(point.lon - over.lon);
          if (Math.abs(point.lat) > 88) continue;
          if (angle === 'highest') expect(Math.abs(hourAngle)).toBeLessThan(1e-6);
          if (angle === 'lowest') expect(Math.abs(hourAngle)).toBeCloseTo(180, 6);
          if (angle === 'rising' || angle === 'setting') expect(altitude).toBeCloseTo(0, 6);
          // West of the point under a body it is still coming up; east of it, going down.
          if (angle === 'rising') expect(Math.sin(hourAngle * DEG)).toBeLessThanOrEqual(1e-9);
          if (angle === 'setting') expect(Math.sin(hourAngle * DEG)).toBeGreaterThanOrEqual(-1e-9);
        }
  });

  it('measure a place’s distance as the nearest point of the line itself, near poles and across 180° too', () => {
    const spots = [
      { lat: 38.72, lon: -9.13 },
      { lat: -36.85, lon: 174.76 },
      { lat: 66.5, lon: -179.8 },
      { lat: 78.2, lon: 15.6 },
      { lat: -54.8, lon: -68.3 },
      { lat: 0, lon: 0 },
    ];
    for (const over of OVER)
      for (const angle of ANGLES)
        for (const spot of spots) {
          const nearest = Math.min(...linePoints(over, angle, 0, 0.05).map((point) => kmBetween(point, spot)));
          expect(Math.abs(kmToLine(over, angle, spot) - nearest)).toBeLessThan(4);
        }
  });

  it('take in about one large city in twelve, as the page says', () => {
    // #given the 500 largest cities and one in six of the reference births
    const { lat, lon } = places.columns;
    const cities = Array.from({ length: 500 }, (_, i) => ({ lat: (lat[i] ?? 0) / 1000, lon: (lon[i] ?? 0) / 1000 }));
    let near = 0;
    let all = 0;
    inputs.cases.forEach((birth, i) => {
      if (i % 6 !== 0) return;
      const at = new Date(birth.utc);
      const sky = bodies(at).map((b) => ({
        angle: STRONG_ANGLE[b.name.toLowerCase() as keyof typeof STRONG_ANGLE],
        over: { lat: b.dec, lon: wrapLon(b.ra * 15 - localSiderealDegrees(at, 0)) },
      }));
      // #when each is asked whether one of the birth's seven lines is close
      for (const city of cities) {
        all += 1;
        if (sky.some(({ over, angle }) => kmToLine(over, angle, city) <= CLOSE_KM)) near += 1;
      }
    });
    // #then the share is a twelfth, give or take
    expect(near / all).toBeGreaterThan(1 / 14);
    expect(near / all).toBeLessThan(1 / 10.5);
  });
});

describe('distances and headings', () => {
  it('measures the way between two cities', () => {
    expect(kmBetween({ lat: 35.68, lon: 139.69 }, { lat: 38.72, lon: -9.13 })).toBeCloseTo(11_140, -2);
    expect(kmBetween({ lat: 10, lon: 179.9 }, { lat: 10, lon: -179.9 })).toBeCloseTo(21.9, 0);
  });

  it('sets out the shortest way, which is not the flat map’s', () => {
    expect(headingTo({ lat: 0, lon: 0 }, { lat: 0, lon: 90 })).toBeCloseTo(90, 6);
    // Moscow to San Francisco starts out nearly due north, over the pole, though a flat map puts it west.
    expect(headingTo({ lat: 55.75, lon: 37.62 }, { lat: 37.77, lon: -122.42 })).toBeCloseTo(344.3, 1);
    expect(headingTo({ lat: 10, lon: 179 }, { lat: 10, lon: -179 })).toBeCloseTo(89.8, 0);
  });

  it('goes to a vector and back', () => {
    for (const point of OVER) {
      const back = pointOf(vecOf(point));
      expect(back.lat).toBeCloseTo(point.lat, 9);
      expect(back.lon).toBeCloseTo(point.lon, 9);
    }
  });
});
