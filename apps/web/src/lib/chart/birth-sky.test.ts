import { describe, expect, it } from 'vitest';
import { DEG, horizontal, localSiderealDegrees } from '../../scripts/sky/astro.ts';
import { STARS } from '../../scripts/sky/stars.ts';
import { birthSky, eclipticPositions, type Horizontal, skyMoment, skyRequest } from './birth-sky.ts';
import { facingFor, wrapDegrees } from './sky-view.ts';
import { EXACT, positionsAt, WINDOW } from './testing.ts';

function skyFor(input: typeof EXACT.input, node: 'true' | 'mean' = 'true') {
  const request = skyRequest(node);
  return birthSky(input, eclipticPositions(request, positionsAt(skyMoment(input).toISOString(), request)));
}

function degreesApart(a: Horizontal, b: Horizontal): number {
  const cos =
    Math.sin(a.alt * DEG) * Math.sin(b.alt * DEG) +
    Math.cos(a.alt * DEG) * Math.cos(b.alt * DEG) * Math.cos((a.az - b.az) * DEG);
  return Math.acos(Math.min(1, cos)) / DEG;
}

describe('the sky at the birth', () => {
  it('is drawn for the birth instant, or for the middle of a birth-time window', () => {
    expect(skyMoment(EXACT.input).toISOString()).toBe('1990-12-30T13:49:32.000Z');
    expect(skyMoment(WINDOW.input).toISOString()).toBe('1990-12-30T03:00:00.000Z');
  });

  it('asks the engine for the ten bodies and the lunar node Human Design uses', () => {
    expect(skyRequest('true')).toHaveLength(11);
    expect(skyRequest('true').at(-1)).toBe('true-node');
    expect(skyRequest('mean').at(-1)).toBe('mean-node');
  });

  it('puts the south node and Earth opposite the north node and the Sun', () => {
    const request = skyRequest('true');
    const positions = eclipticPositions(request, positionsAt('1990-12-30T13:49:32Z', request));
    expect(positions['south-node']?.lon).toBeCloseTo(((positions['north-node']?.lon ?? 0) + 180) % 360, 6);
    expect(positions.earth?.lon).toBeCloseTo(((positions.sun?.lon ?? 0) + 180) % 360, 6);
  });

  it('refuses an engine answer that does not match the request', () => {
    expect(() => eclipticPositions(skyRequest('true'), [])).toThrow('asked the engine for 11 positions and got 0');
  });

  it('at 10:49 PM in Tokyo has the Moon high, Mars and Jupiter up and the Sun far below', () => {
    const sky = skyFor(EXACT.input);
    expect(sky.daylight).toBe(false);
    expect(sky.placements.moon?.alt).toBeGreaterThan(75);
    expect(sky.placements.mars?.alt).toBeGreaterThan(55);
    expect(sky.placements.jupiter?.alt).toBeGreaterThan(40);
    expect(sky.placements.sun?.alt).toBeLessThan(-70);
    expect(sky.stars.filter((star) => star.alt > 0).length).toBeGreaterThan(95);
    expect(sky.stars.find((star) => star.name === 'Sirius')?.alt).toBeCloseTo(35.6, 0);
    expect(sky.moonLit).toBeGreaterThan(0.95);
  });

  it('at noon is a daytime sky with the Sun about 31° up and the Moon below the horizon', () => {
    const sky = skyFor(WINDOW.input);
    expect(sky.daylight).toBe(true);
    expect(sky.placements.sun?.alt).toBeCloseTo(31, 0);
    expect(sky.placements.moon?.alt).toBeLessThan(0);
  });

  it('puts Earth at the point of the sky opposite the Sun', () => {
    const sky = skyFor(EXACT.input);
    expect(sky.placements.earth?.alt).toBeCloseTo(-(sky.placements.sun?.alt ?? 0), 6);
  });

  it("traces the Sun's path through the Sun", () => {
    const sky = skyFor(EXACT.input);
    expect(sky.ecliptic).toHaveLength(120);
    const near = sky.ecliptic[93];
    expect(Math.abs((near?.alt ?? 0) - (sky.placements.sun?.alt ?? 0))).toBeLessThan(1);
  });

  it("finds the Sun's path at any longitude: through the points it is drawn by, and through the Sun", () => {
    // #given the Tokyo sky with the Sun placed
    const sky = skyFor(EXACT.input);
    const sun = sky.placements.sun;
    if (!sun) throw new Error('the fixture has the Sun');
    // #when the path is asked for at 279° and at the Sun's own longitude
    // #then it is the drawn point at 279°, and within the Sun's small latitude of the Sun
    expect(sky.pathAt(279)).toEqual(sky.ecliptic[93]);
    expect(degreesApart(sky.pathAt(sun.lon), sun)).toBeLessThan(0.01);
  });

  it('draws the stars before the engine answers', () => {
    const sky = birthSky(EXACT.input, null);
    expect(sky.placements).toEqual({});
    expect(sky.moonLit).toBeNull();
    expect(sky.stars.filter((star) => star.alt > 0).length).toBeGreaterThan(95);
  });

  it('above the Arctic Circle in December keeps the Sun down and draws without throwing', () => {
    const sky = skyFor({ ...EXACT.input, lat: 69.65, lon: 18.96 });
    expect(sky.daylight).toBe(false);
    expect(sky.placements.sun?.alt).toBeLessThan(0);
    expect(sky.ecliptic).toHaveLength(120);
  });

  it("south of the equator has the Sun's path crossing high in the north, the side the page faces", () => {
    const sydney = { ...EXACT.input, lat: -33.87, lon: 151.21 };
    const highest = skyFor(sydney).ecliptic.reduce((a, b) => (b.alt > a.alt ? b : a));
    expect(Math.abs(wrapDegrees(highest.az))).toBeLessThan(10);
    expect(facingFor(sydney.lat)).toBe(0);
  });

  it('in 1800 puts the stars where they stood then: Sirius about 2.1° from its J2000 place', () => {
    const input = { ...EXACT.input, time: { known: true as const, utc: '1800-12-30T13:49:32Z' } };
    const sirius = STARS.find(([name]) => name === 'Sirius');
    if (!sirius) throw new Error('no Sirius in the star list');
    const lst = localSiderealDegrees(skyMoment(input), input.lon);
    const j2000Place = horizontal(sirius[1], sirius[2], lst, input.lat);
    const drawn = birthSky(input, null).stars.find((star) => star.name === 'Sirius');
    expect(degreesApart(drawn ?? { az: 0, alt: -90 }, j2000Place)).toBeCloseTo(2.14, 1);
  });
});

describe('the positions fixture', () => {
  it('refuses a moment it does not hold', () => {
    expect(() => positionsAt('1990-12-30T13:50:00Z', skyRequest('true'))).toThrow(
      'the positions fixture has no moment 1990-12-30T13:50:00Z',
    );
  });
});
