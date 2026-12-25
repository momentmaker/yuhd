import { describe, expect, it } from 'vitest';
import { kmBetween, vecOf } from '../../lib/earth/sphere.ts';
import { localSiderealDegrees } from '../sky/astro.ts';
import { Camera, facingRing, RING } from './camera.ts';

const VIEW = { lat: 0, lon: 0, tilt: 0, r: 200, x: 300, y: 250 };

describe('Camera', () => {
  it('puts the place it looks at in the middle, nearest the visitor', () => {
    const camera = new Camera({ ...VIEW, lat: 35.68, lon: 139.69 });
    const at = camera.at(vecOf({ lat: 35.68, lon: 139.69 }));
    expect([Math.round(at.x), Math.round(at.y), Math.round(at.z * 1000)]).toEqual([300, 250, 1000]);
  });

  it('has north up and east to the right', () => {
    const camera = new Camera(VIEW);
    const [north, east] = [camera.at(vecOf({ lat: 40, lon: 0 })), camera.at(vecOf({ lat: 0, lon: 40 }))];
    expect([north.y < VIEW.y, Math.round(north.x), east.x > VIEW.x, Math.round(east.y)]).toEqual([
      true,
      300,
      true,
      250,
    ]);
  });

  it.each([
    ['from over the equator', { ...VIEW }],
    ['from over the date line', { ...VIEW, lat: -30, lon: 179.5 }],
    ['from over a pole', { ...VIEW, lat: 90, lon: 45 }],
    ['tilted toward the ground', { ...VIEW, lat: 52, lon: 4, tilt: 60 }],
  ])('finds the place under a spot on the globe again, %s', (_, view) => {
    const camera = new Camera(view);
    for (let lat = -90; lat <= 90; lat += 15) {
      for (let lon = -180; lon < 180; lon += 15) {
        const at = camera.at(vecOf({ lat, lon }));
        if (at.z < 0.05) continue;
        const under = camera.under(at.x, at.y);
        expect(under && kmBetween(under, { lat, lon })).toBeLessThan(0.5);
      }
    }
  });

  it('finds no place beside the globe', () => {
    expect(new Camera(VIEW).under(VIEW.x + VIEW.r + 1, VIEW.y)).toBeNull();
  });
});

describe('facingRing', () => {
  const sidereal = localSiderealDegrees(new Date('1990-12-30T13:49:32Z'), 0);

  it("never leaves the Sun's path edge-on, and keeps to the latitude asked for when it can", () => {
    // #given the seven bodies' ring drawn round the Earth
    // #when the globe faces every longitude
    for (let lon = -180; lon < 180; lon += 10) {
      const lat = facingRing(20, lon, sidereal);
      // #then the ring's own pole stands well away from the edge of the picture
      const camera = new Camera({ ...VIEW, lat, lon });
      const pole = camera.at(vecOf({ lat: 66.56, lon: 270 - sidereal }), RING);
      expect(Math.abs(pole.z)).toBeGreaterThan(0.3);
      expect(Math.abs(lat)).toBeLessThanOrEqual(50);
    }
  });
});
