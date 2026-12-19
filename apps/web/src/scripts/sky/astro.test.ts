import { describe, expect, it } from 'vitest';
import { bodies, bodyNamed, horizontal, localSiderealDegrees, sunAndMoon, sunAt } from './astro';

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
