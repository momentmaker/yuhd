import { describe, expect, it } from 'vitest';
import { bodies, horizontal, localSiderealDegrees } from '../../scripts/sky/astro.ts';
import { skyThere } from './sky-there.ts';
import { EARTH, LISBON, TOKYO, tokyoBelonging } from './testing.ts';

describe('skyThere', () => {
  it.each([
    ['Tokyo', TOKYO],
    ['Lisbon', LISBON],
  ])("says what the page's own sky shows over %s", (_, place) => {
    // #given the birth moment drawn by the home page's sky
    const at = new Date('1990-12-30T13:49:32Z');
    const drawn = bodies(at).map((body) => ({
      body: body.name.toLowerCase(),
      alt: horizontal(body.ra, body.dec, localSiderealDegrees(at, place.lon), place.lat).alt,
    }));
    // #when the same bodies are placed from where each stood overhead
    const there = skyThere(tokyoBelonging().lines, 0, place);
    // #then both have the same bodies up and down
    expect([...there.up].sort()).toEqual(
      drawn
        .filter(({ alt }) => alt > 1)
        .map(({ body }) => body)
        .sort(),
    );
    expect([...there.down].sort()).toEqual(
      drawn
        .filter(({ alt }) => alt < -1)
        .map(({ body }) => body)
        .sort(),
    );
    expect(there.up.length + there.down.length + there.edge.length).toBe(7);
  });

  it('lists what is up from the highest down', () => {
    const { lines } = tokyoBelonging();
    const altitude = new Map(
      bodies(new Date('1990-12-30T13:49:32Z')).map((body) => [
        body.name.toLowerCase(),
        horizontal(body.ra, body.dec, localSiderealDegrees(new Date('1990-12-30T13:49:32Z'), TOKYO.lon), TOKYO.lat).alt,
      ]),
    );
    const heights = skyThere(lines, 0, TOKYO).up.map((body) => altitude.get(body) ?? 0);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
  });

  it('puts a body that rises or sets there within the birth time on the horizon, not up or down', () => {
    // #given a body over the equator, and a place it rises on at the birth time
    const line = { body: 'mars', over: { lat: 0, lon: 0 } } as const;
    const place = { lat: 0, lon: -87 };
    // #when the time is exact, it is up; known within 15 minutes, it may still be down
    expect(skyThere([line], 0, place)).toEqual({ up: ['mars'], down: [], edge: [], sunUp: false });
    expect(skyThere([line], 3.76, place)).toEqual({ up: [], down: [], edge: ['mars'], sunUp: false });
  });

  it('knows when there is daylight to lift', () => {
    const { lines } = tokyoBelonging({ report: EARTH.exact });
    expect([skyThere(lines, 0, TOKYO).sunUp, skyThere(lines, 0, LISBON).sunUp]).toEqual([false, true]);
  });
});
