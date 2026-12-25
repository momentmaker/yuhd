import type { ChartEnvelope, EarthReport, TimingReport } from '@yuhd/engine';
import { isWellFormedId } from '@yuhd/engine/ids';
import { describe, expect, it } from 'vitest';
import placesJson from '../../data/places.json';
import exactJson from '../chart/fixtures/exact.json';
import windowJson from '../chart/fixtures/window.json';
import { indexPlaces } from '../places/places.ts';
import type { PlacesFile } from '../places/places-file.ts';
import exactTimingJson from '../reading/fixtures/exact-timing-1y.json';
import windowTimingJson from '../reading/fixtures/window-timing-1y.json';
import { type Belonging, belongingIds, belongingOf, LARGE_CITIES } from './belonging.ts';
import earthJson from './fixtures/earth.json';

const EXACT = exactJson as unknown as ChartEnvelope;
const WINDOW = windowJson as unknown as ChartEnvelope;
const TIMING = exactTimingJson as unknown as TimingReport;
const WINDOW_TIMING = windowTimingJson as unknown as TimingReport;
const EARTH = earthJson as unknown as Record<'exact' | 'range' | 'day', EarthReport>;
const index = indexPlaces(placesJson as unknown as PlacesFile);
const cities = index.largest(LARGE_CITIES);
const TOKYO = { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.68, lon: 139.69 };
const CHICAGO = { name: 'Chicago', label: 'Chicago, Illinois, United States', lat: 41.85, lon: -87.65 };
const LISBON = { name: 'Lisbon', label: 'Lisbon, Portugal', lat: 38.72, lon: -9.13 };

const from = (over: Partial<Parameters<typeof belongingOf>[0]> = {}): Belonging =>
  belongingOf({
    envelope: EXACT,
    timing: TIMING,
    report: EARTH.exact,
    born: TOKYO,
    places: { home: CHICAGO, wonder: [LISBON] },
    cities,
    ...over,
  });
/** The exact chart with another favorable element, for the directions it points. */
const favoring = (favorable: 'wood' | 'fire' | 'earth' | 'metal' | 'water'): ChartEnvelope => {
  const { balance } = EXACT.bazi;
  if (!balance) throw new Error('the exact fixture has a balance');
  return { ...EXACT, bazi: { ...EXACT.bazi, balance: { ...balance, favorable } } };
};

describe('where a birth sky belongs on the Earth', () => {
  it('leads with the ruling planet’s line, then the chapter’s, then the rest in the spec’s order', () => {
    const { lines } = from();
    expect(lines.map((line) => line.body)).toEqual(['mercury', 'jupiter', 'sun', 'mars', 'moon', 'venus', 'saturn']);
    expect(lines.map((line) => line.ruler)).toEqual([true, false, false, false, false, false, false]);
    expect(lines[1]?.chapterUntil?.latestUtc.slice(0, 4)).toBe('2029');
    expect(lines[1]?.chapterUntil?.earliestUtc).toBe(lines[1]?.chapterUntil?.latestUtc);
    expect(lines.filter((line) => line.chapterUntil !== null)).toHaveLength(1);
  });

  it('names the largest cities within 200 km of a line, or how far the nearest is', () => {
    const { lines } = from();
    expect(lines[0]?.cities.map((city) => city.name).slice(0, 3)).toEqual(['Los Angeles', 'Tijuana', 'San Diego']);
    expect(lines[0]?.nearest).toBeNull();
    const sun = lines.find((line) => line.body === 'sun');
    expect(sun?.cities).toEqual([]);
    expect(sun?.nearest?.name).toBe('João Pessoa');
    expect(sun?.nearest?.km).toBeGreaterThan(800);
  });

  it('names the large city a body stood straight above, when there was one', () => {
    const { lines } = from();
    const above = Object.fromEntries(lines.map((line) => [line.body, line.above?.name ?? null]));
    expect(above['mars']).toMatch(/Nanning|Qinzhou|Beihai/);
    expect(above['venus']).toBeNull();
  });

  it('puts the birthplace first, then home, then the places wondered about', () => {
    const { places } = from({ places: { home: CHICAGO, wonder: [LISBON, TOKYO] } });
    expect(places.map((place) => [place.slot, place.name])).toEqual([
      ['born', 'Tokyo'],
      ['home', 'Chicago'],
      ['one', 'Lisbon'],
      ['two', 'Tokyo'],
    ]);
  });

  it('gives each place its rising sign and its nearest strong line, close or not', () => {
    const [born, , lisbon] = from().places;
    expect([born?.rising, lisbon?.rising]).toEqual(['virgo', 'aries']);
    expect(lisbon?.close).toEqual([]);
    expect(lisbon?.nearest?.body).toBe('sun');
    expect(lisbon?.nearest?.km).toBeGreaterThan(1_400);
    const angeles = { name: 'Los Angeles', label: 'Los Angeles', lat: 34.05, lon: -118.24 };
    expect(from({ places: { home: angeles, wonder: [] } }).places[1]?.close).toEqual(['mercury']);
  });

  it.each([
    ['wood', 'east'],
    ['fire', 'south'],
    ['metal', 'west'],
    ['water', 'north'],
    ['earth', 'center'],
  ] as const)('points %s %s from the birthplace', (element, toward) => {
    expect(from({ envelope: favoring(element) }).direction).toEqual({ element, toward });
  });

  it('marks where two traditions agree: close to a strong line, and in BaZi’s direction', () => {
    // #given Tokyo's birth with wood for its favorable element, which points east
    const belonging = from({ envelope: favoring('wood') });
    const mercury = belonging.lines[0];
    // #then Los Angeles, close to Mercury's line, lies the shortest way northeast to east of Tokyo
    expect(mercury?.cities.filter((city) => city.agrees).map((city) => city.name)).toContain('Los Angeles');
    // #and Dhaka, on Jupiter's line, lies west of it
    expect(belonging.lines[1]?.cities.every((city) => !city.agrees)).toBe(true);
    // #and with the center for a direction, no far place agrees
    expect(
      from()
        .lines.flatMap((line) => line.cities)
        .some((city) => city.agrees),
    ).toBe(false);
  });

  describe('with places lived in', () => {
    const lived = { stays: [{ ...LISBON, from: 2004, to: 2012 }], felt: 'born' as const };

    it('carries them, and tags only the lines close to them', () => {
      const dhaka = { name: 'Dhaka', label: 'Dhaka, Dhaka Division, Bangladesh', lat: 23.71, lon: 90.41 };
      const stays = [...lived.stays, { ...dhaka, from: 2015, to: 2019 }];
      const belonging = from({ places: { home: null, wonder: [], lived: { stays, felt: 'lived2' } } });
      expect(belonging.lived?.stays.map(({ name, chapters }) => [name, chapters])).toEqual([
        ['Lisbon', ['rahu']],
        ['Dhaka', ['jupiter']],
      ]);
      expect(belonging.lived?.felt).toBe('lived2');
      expect(belongingIds(belonging).filter((id) => id.includes('lived'))).toEqual(['sky:near:lived2:jupiter']);
      expect(belongingIds(belonging).every(isWellFormedId)).toBe(true);
    });

    it('leaves them out when no line can be drawn: there is nothing to hold them against', () => {
      expect(from({ report: EARTH.day, places: { home: null, wonder: [], lived } }).lived).toBeUndefined();
      expect(from()).not.toHaveProperty('lived');
    });
  });

  describe('the chapter of a birth known within a range', () => {
    // #given Jupiter's maha dasha ending at a time that moves with the birth
    const endingBetween = (earliestUtc: string, latestUtc: string): ChartEnvelope => {
      const dashas = (EXACT.jyotish.dashas ?? []).map((dasha, i, all) =>
        all[i - 1]?.lord === 'jupiter'
          ? { ...dasha, startUtc: earliestUtc, startRange: { earliestUtc, latestUtc } }
          : dasha,
      );
      return { ...EXACT, jyotish: { ...EXACT.jyotish, dashas } };
    };

    it('gives the span its end could fall in', () => {
      const [earliestUtc, latestUtc] = ['2029-03-02T00:00:00.000Z', '2029-08-20T00:00:00.000Z'];
      const { lines } = from({ envelope: endingBetween(earliestUtc, latestUtc), report: EARTH.range });
      const jupiter = lines.find((line) => line.body === 'jupiter');
      expect(jupiter?.chapterUntil).toEqual({ earliestUtc, latestUtc });
    });

    it('is no planet’s when the birth time decides which chapter runs now', () => {
      const envelope = endingBetween('2026-10-01T00:00:00.000Z', '2027-03-01T00:00:00.000Z');
      const { lines } = from({ envelope, report: EARTH.range });
      expect(lines.every((line) => line.chapterUntil === null)).toBe(true);
    });
  });

  it('says close only where it holds for a whole birth range, and names no nearest line', () => {
    const range = from({ report: EARTH.range });
    expect(range.sure).toBe('range');
    expect(range.lines).toHaveLength(7);
    // 15 minutes slide a line 420 km at the equator, so hardly a city stays within 200 km of it.
    expect(range.lines.flatMap((line) => line.cities).length).toBeLessThan(4);
    expect(range.lines.every((line) => line.nearest === null && line.above === null)).toBe(true);
    expect(range.places.every((place) => place.nearest === null)).toBe(true);
    expect(range.places[0]?.rising).toBeNull();
  });

  it('draws no line without a birth time, and keeps the latitudes', () => {
    const day = from({ envelope: WINDOW, timing: WINDOW_TIMING, report: EARTH.day });
    expect(day.sure).toBe('day');
    expect(day.lines).toEqual([]);
    expect(day.latitudes).toHaveLength(7);
    expect(day.places.map((place) => place.rising)).toEqual([null, null, null]);
  });

  it('names no ruler when the ascendant could change', () => {
    const range = from({ envelope: WINDOW, timing: WINDOW_TIMING, report: EARTH.range });
    expect(range.lines.some((line) => line.ruler)).toBe(false);
    expect(range.lines[0]?.body).not.toBeUndefined();
  });
});

describe('the tags a reading may cite about it', () => {
  it('names each strong line, the places close to one, their rising signs and the direction', () => {
    const angeles = { name: 'Los Angeles', label: 'Los Angeles', lat: 34.05, lon: -118.24 };
    const ids = belongingIds(from({ places: { home: CHICAGO, wonder: [angeles] } }));
    expect(ids).toEqual(expect.arrayContaining(['sky:strong:mercury', 'sky:strong:saturn', 'sky:near:one:mercury']));
    expect(ids).toEqual(expect.arrayContaining(['jy:rising-at:born:virgo', 'bz:direction:center']));
    expect(ids).not.toContain('sky:near:home:mercury');
    expect(ids.every(isWellFormedId)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('leaves out what isn’t known', () => {
    const ids = belongingIds(from({ envelope: WINDOW, timing: WINDOW_TIMING, report: EARTH.day }));
    expect(ids.filter((id) => id.startsWith('sky:') || id.startsWith('jy:'))).toEqual([]);
  });
});
