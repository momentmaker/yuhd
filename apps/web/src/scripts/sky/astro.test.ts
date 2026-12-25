import { describe, expect, it } from 'vitest';
import de440 from '../../../../../packages/engine/test/fixtures/de440-reference.json';
import {
  type Body,
  bodies,
  bodyNamed,
  DEG,
  horizontal,
  localSiderealDegrees,
  sunAndMoon,
  sunAt,
  towardSun,
} from './astro';

describe('sky model', () => {
  it('puts the Moon near 223.3° at the J2000 epoch', () => {
    const moon = bodyNamed(bodies(new Date(Date.UTC(2000, 0, 1, 11, 59))), 'Moon');
    expect(moon.lon).toBeCloseTo(223.3, 0);
  });

  it('puts the Sun near 280.4° at the J2000 epoch', () => {
    const sun = bodyNamed(bodies(new Date(Date.UTC(2000, 0, 1, 12))), 'Sun');
    expect(sun.lon).toBeCloseTo(280.4, 0);
  });

  it('shows the half Moon low in the southwest over Tokyo on 17 December 2026 at 21:40', () => {
    const when = new Date(Date.UTC(2026, 11, 17, 12, 40));
    const moon = bodyNamed(bodies(when), 'Moon');
    const { alt, az } = horizontal(moon.ra, moon.dec, localSiderealDegrees(when, 139.69), 35.68);
    expect(moon.illuminated).toBeGreaterThan(0.45);
    expect(moon.illuminated).toBeLessThan(0.6);
    expect(alt).toBeGreaterThan(20);
    expect(az).toBeGreaterThan(225);
    expect(az).toBeLessThan(270);
  });

  it('keeps every body within a tenth of a degree of NASA’s JPL DE440 ephemeris, from 1869 to 2030', () => {
    // #given the moments the engine is tested at, with the places DE440 gives the bodies
    const moments = Object.values(de440.cases);
    const worst = new Map<string, number>();
    for (const { jdTt, deltaTSeconds, lon } of moments) {
      // #when the drawn sky is worked out for each
      for (const body of bodies(new Date((jdTt - 2_440_587.5) * 86_400_000 - deltaTSeconds * 1000))) {
        const theirs = lon[body.name.toLowerCase() as Lowercase<typeof body.name>];
        const miss = Math.abs(((body.lon - theirs + 540) % 360) - 180);
        worst.set(body.name, Math.max(worst.get(body.name) ?? 0, miss));
      }
    }
    // #then no body ever stands further off than a fifth of the Moon's width
    expect(moments.length).toBeGreaterThan(200);
    expect([...worst].filter(([, miss]) => miss >= 0.1)).toEqual([]);
  });

  it('gives the same Sun and Moon on their own as with the planets', () => {
    const when = new Date(Date.UTC(2026, 11, 17, 12, 40));
    const list = bodies(when);
    expect(sunAndMoon(when)).toEqual([bodyNamed(list, 'Sun'), bodyNamed(list, 'Moon')]);
  });

  it('gives the same Sun on its own as with the planets', () => {
    const when = new Date(Date.UTC(2026, 5, 21, 3, 15));
    expect(sunAt(when)).toEqual(bodyNamed(bodies(when), 'Sun'));
  });
});

describe('the way the Moon’s lit side faces', () => {
  /** Meeus's position angle of the bright limb (48.5), turned from celestial north to the zenith, as a screen angle. */
  function byMeeus(moon: Body, sun: Body, lst: number, lat: number): number {
    const [a, d, a0, d0] = [moon.ra * 15 * DEG, moon.dec * DEG, sun.ra * 15 * DEG, sun.dec * DEG];
    const limb = Math.atan2(
      Math.cos(d0) * Math.sin(a0 - a),
      Math.sin(d0) * Math.cos(d) - Math.cos(d0) * Math.sin(d) * Math.cos(a0 - a),
    );
    const h = lst * DEG - a;
    const parallactic = Math.atan2(Math.sin(h), Math.tan(lat * DEG) * Math.cos(d) - Math.sin(d) * Math.cos(h));
    const fromZenith = limb - parallactic;
    return Math.atan2(-Math.cos(fromZenith), -Math.sin(fromZenith));
  }

  it('matches Meeus’s bright limb through a month of hours, north and south of the equator, the Sun up or down', () => {
    // #given every hour of a month over Kyoto and over Sydney
    const misses: string[] = [];
    for (const [lat, lon] of [
      [35.01, 135.77],
      [-33.87, 151.21],
    ] as const)
      for (let hour = 0; hour < 24 * 30; hour++) {
        const at = new Date(Date.UTC(2026, 11, 1, hour));
        const list = bodies(at);
        const [moon, sun] = [bodyNamed(list, 'Moon'), bodyNamed(list, 'Sun')];
        const lst = localSiderealDegrees(at, lon);
        const stand = (b: Body) => horizontal(b.ra, b.dec, lst, lat);
        // #when the way toward the Sun is worked out
        const off = towardSun(stand(moon), stand(sun)) - byMeeus(moon, sun, lst, lat);
        // #then it is the textbook's
        if (Math.abs(Math.sin(off / 2)) > 1e-6) misses.push(`${lat} ${at.toISOString()}`);
      }
    expect(misses).toEqual([]);
  });
});
