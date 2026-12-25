import { describe, expect, it } from 'vitest';
import { localSiderealDegrees } from './astro.ts';
import type { Place } from './places.ts';
import { type Stand, standAt, travel } from './travel.ts';

const place = (name: string, lat: number, lon: number): Place => ({ name, lat, lon, timeZone: 'UTC' });
const KYOTO = place('Kyoto', 35.01, 135.77);
const SYDNEY = place('Sydney', -33.87, 151.21);
const APIA = place('Apia', -13.83, -171.77);
const TONIGHT = Date.UTC(2026, 11, 25, 4);
const BIRTH = Date.UTC(1990, 11, 30, 13, 49);

/** How far the dome is turned at a stand, in degrees of local sidereal time. */
const turned = (s: Stand): number => localSiderealDegrees(new Date(s.turnedTo), s.place.lon);
const apart = (a: number, b: number): number => Math.abs(((((a - b + 180) % 360) + 360) % 360) - 180);

describe('the sky’s way from one moment and place to another', () => {
  it('starts exactly where the sky stands, though the place it goes to is another meridian', () => {
    const from = standAt(TONIGHT, KYOTO);
    const start = travel(from, { at: BIRTH, place: SYDNEY })(0);
    expect([start.at, start.place.lat, apart(turned(start), turned(from)) < 1e-3]).toEqual([TONIGHT, KYOTO.lat, true]);
  });

  it('ends exactly at the answer, its dome turned to that very moment', () => {
    const end = travel(standAt(TONIGHT, KYOTO), { at: BIRTH, place: SYDNEY })(1);
    expect(end).toEqual({ ...standAt(BIRTH, SYDNEY), light: 1 });
    expect([end.at, end.turnedTo]).toEqual([BIRTH, BIRTH]);
  });

  it('eases the daylight from one end to the other, never flashing through the days between', () => {
    // #given a way of 36 years from one noon to another
    const noon = standAt(Date.UTC(2026, 11, 24, 3), KYOTO);
    const way = travel(noon, { at: Date.UTC(1990, 5, 30, 3), place: KYOTO });
    // #when the Sun's height for the light is read at every frame
    const heights = Array.from({ length: 121 }, (_, i) => way(i / 120).sunAlt);
    // #then it only ever rises, as June's noon Sun stands higher than December's
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
  });

  it('keeps to the Sun itself over a way of hours, through a night if there is one', () => {
    // #given six in the evening and four the next morning in Kyoto
    const evening = standAt(Date.UTC(2026, 11, 24, 9), KYOTO);
    const way = travel(evening, { at: Date.UTC(2026, 11, 24, 19), place: KYOTO });
    // #then the light goes well below both on the way
    expect(way(0.5).sunAlt).toBeLessThan(Math.min(evening.sunAlt, way(1).sunAlt) - 20);
  });

  it('turns the short way, never more than half a circle, and never jumps on its way', () => {
    // #given ways that cross the date line, the equator and a century
    const ways = [
      travel(standAt(TONIGHT, KYOTO), { at: BIRTH, place: SYDNEY }),
      travel(standAt(BIRTH, SYDNEY), { at: BIRTH, place: APIA }),
      travel(standAt(BIRTH, KYOTO), { at: Date.UTC(1828, 8, 30, 3), place: KYOTO }),
    ];
    for (const way of ways) {
      const steps = Array.from({ length: 201 }, (_, i) => turned(way(i / 200)));
      const moves = steps.slice(1).map((s, i) => apart(s, steps[i] as number));
      // #then each step is small, and together they are at most half a turn
      expect([Math.max(...moves) < 3, moves.reduce((sum, m) => sum + m, 0) <= 180.01]).toEqual([true, true]);
    }
  });

  it('goes dark only as it crosses the equator, where the view turns to face the other pole', () => {
    const over = travel(standAt(BIRTH, KYOTO), { at: BIRTH, place: SYDNEY });
    const along = travel(standAt(BIRTH, KYOTO), { at: BIRTH, place: place('Oslo', 59.9, 10.7) });
    expect([over(0.5).light < 0.1, along(0.5).light, over(0.49).place.lat > 0, over(0.51).place.lat < 0]).toEqual([
      true,
      1,
      true,
      true,
    ]);
  });

  it('carries on from the middle of an earlier way when a new answer comes', () => {
    const midway = travel(standAt(TONIGHT, KYOTO), { at: BIRTH, place: KYOTO })(0.4);
    const next = travel(midway, { at: BIRTH + 3_600_000, place: KYOTO })(0);
    expect([next.at, apart(turned(next), turned(midway)) < 1e-3]).toEqual([midway.at, true]);
  });
});
