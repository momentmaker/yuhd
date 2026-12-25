import { describe, expect, it, vi } from 'vitest';
import { bodies, bodyNamed, horizontal, localSiderealDegrees } from '../src/scripts/sky/astro.ts';
import { SKY_PLACE, skyImage, skyNow } from './sky-image.ts';

/** 21:00 in Kyoto at the winter solstice, when the Moon, Jupiter and Saturn are up; and noon the same day. */
const NIGHT = new Date('2026-12-21T12:00:00Z');
const NOON = new Date('2026-12-21T03:00:00Z');

const labels = (svg: string): string[] => [...svg.matchAll(/data-name="([^"]+)"/g)].map((m) => m[1] as string);

describe('the README’s live sky', () => {
  it('names the Moon and planets that are up over Kyoto, and none that are under the horizon', () => {
    // #given which bodies stand clear of the hills, which reach about 12° up, and which are under the horizon
    const lst = localSiderealDegrees(NIGHT, SKY_PLACE.lon);
    const altitude = (b: { ra: number; dec: number }) => horizontal(b.ra, b.dec, lst, SKY_PLACE.lat).alt;
    const moonAndPlanets = bodies(NIGHT).filter((b) => b.name !== 'Sun');
    const up = moonAndPlanets.filter((b) => altitude(b) > 13).map((b) => (b.name === 'Moon' ? 'the Moon' : b.name));
    const down = moonAndPlanets.filter((b) => altitude(b) < 0).map((b) => (b.name === 'Moon' ? 'the Moon' : b.name));
    // #when the sky is drawn
    const named = labels(skyImage(NIGHT));
    // #then every one that is up is named, and none that is down
    expect([up.length > 0, up.filter((n) => !named.includes(n)), down.filter((n) => named.includes(n))]).toEqual([
      true,
      [],
      [],
    ]);
  });

  it('draws the Moon where it stands: by its azimuth across, by its altitude up', () => {
    const moon = bodyNamed(bodies(NIGHT), 'Moon');
    const { alt, az } = horizontal(moon.ra, moon.dec, localSiderealDegrees(NIGHT, SKY_PLACE.lon), SKY_PLACE.lat);
    const at = /data-body="Moon" transform="translate\(([\d.]+) ([\d.]+)\)"/.exec(skyImage(NIGHT));
    expect([Number(at?.[1]), Number(at?.[2])]).toEqual([
      expect.closeTo(600 + (az - 180) * (1200 / 280), 0),
      expect.closeTo(430 - alt * (1200 / 280), 0),
    ]);
  });

  it('lights the Moon from the Sun’s side after midnight too, when the Sun has passed due north', () => {
    // #given 03:00 in Kyoto, a waxing Moon sinking in the west and the Sun under the horizon beyond it
    const svg = skyImage(new Date('2026-12-21T18:00:00Z'));
    // #then its lit side faces down and slightly right, not back up the sky
    expect(Number(/transform="rotate\((-?[\d.]+)\)"/.exec(svg)?.[1])).toBeCloseTo(65, -1);
  });

  it('is honestly blue by day: no stars, and the Sun named', () => {
    const noon = skyImage(NOON);
    expect([noon.includes('data-layer="stars"'), labels(noon).includes('the Sun')]).toEqual([false, true]);
  });

  it('shows stars at night, and no Sun under the hills', () => {
    const night = skyImage(NIGHT);
    expect([night.includes('data-layer="stars"'), labels(night).includes('the Sun')]).toEqual([true, false]);
  });

  it('says the place and its own clock time, so a copy kept by a cache is never a false claim', () => {
    expect(skyImage(NIGHT)).toContain('>The real sky over Kyoto at 21:00 on 21 December 2026</title>');
  });

  it('keeps names off one another through a whole day', () => {
    const clashes: string[] = [];
    for (let hour = 0; hour < 24; hour++) {
      const svg = skyImage(new Date(NIGHT.getTime() + hour * 3_600_000));
      const boxes = [...svg.matchAll(/data-name="([^"]+)" data-box="([^"]+)"/g)].map((m) => ({
        name: m[1] as string,
        box: (m[2] as string).split(' ').map(Number) as [number, number, number, number],
      }));
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1))
          if (a.box[0] < b.box[2] && b.box[0] < a.box[2] && a.box[1] < b.box[3] && b.box[1] < a.box[3])
            clashes.push(`${hour}h: ${a.name} over ${b.name}`);
    }
    expect(clashes).toEqual([]);
  });

  it('stays light enough for a README: under 150 KB before compression, day or night', () => {
    const sizes = Array.from({ length: 24 }, (_, h) => skyImage(new Date(NIGHT.getTime() + h * 3_600_000)).length);
    expect(Math.max(...sizes)).toBeLessThan(150_000);
  });

  it('loads nothing and runs nothing: no script, link, font or outside image', () => {
    expect(skyImage(NIGHT)).not.toMatch(/<script|<image|<foreignObject|@import|@font-face|href="(?!#)|url\((?!#)/);
  });
});

describe('the sky as it is served', () => {
  it('is drawn once a minute at most, however often it is asked for', () => {
    // #given a sky asked for twice in one minute and once in the next
    const draw = vi.fn((at: Date) => at.toISOString());
    const minute = Date.parse('2027-01-12T17:00:00Z');
    // #when each is served
    const served = [minute + 5_000, minute + 59_000, minute + 60_000].map((now) => skyNow(now, draw));
    // #then the first two are one drawing, of the minute they fall in
    expect([served, draw.mock.calls.length]).toEqual([
      ['2027-01-12T17:00:00.000Z', '2027-01-12T17:00:00.000Z', '2027-01-12T17:01:00.000Z'],
      2,
    ]);
  });
});
