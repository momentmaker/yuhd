import { describe, expect, it } from 'vitest';
import { bodies, localSiderealDegrees } from '../../scripts/sky/astro.ts';
import { EXACT } from '../chart/testing.ts';
import type { PlaceRef } from '../reading/menu.ts';
import { BY_CHANCE, chaptersOf, livedIds, livedOf, matchOf } from './lived.ts';
import { kmBetween, wrapLon } from './sphere.ts';
import { CLOSE_KM, type EarthBody, kmToLine, STRONG_ANGLE } from './strong-lines.ts';
import { CHICAGO, EARTH, LOS_ANGELES, PLACES, tokyoBelonging } from './testing.ts';

const DASHAS = EXACT.jyotish.dashas ?? [];
const DHAKA: PlaceRef = { name: 'Dhaka', label: 'Dhaka, Dhaka Division, Bangladesh', lat: 23.71, lon: 90.41 };
const stay = (place: PlaceRef, from: number, to: number) => ({ ...place, from, to });
const lifeOf = (stays: ReturnType<typeof stay>[], report = EARTH.exact) =>
  livedOf({ stays, felt: null }, { ...tokyoBelonging({ report }), dashas: DASHAS });

describe('the chapters a stay covered', () => {
  // #given the fixtures' Tokyo birth: Mars to 1995, Rahu to 2013, Jupiter to 2029
  it.each([
    ['one chapter', 2000, 2008, ['rahu']],
    ['two, across their change', 2010, 2018, ['rahu', 'jupiter']],
    ['no chapter whose change falls in a year only partly lived there', 2013, 2018, ['jupiter']],
    ['a single year held by one chapter', 2016, 2016, ['jupiter']],
    ['none for a single year two chapters shared', 2013, 2013, []],
    ['the moment between two years', 2004, 2005, ['rahu']],
  ])('are %s', (_, from, to, lords) => {
    expect(chaptersOf(DASHAS, from, to)).toEqual(lords);
  });

  it('leave out one the birth time decides', () => {
    // #given a birth range that moves the change from Rahu to Jupiter between 2012 and 2015
    const range = { earliestUtc: '2012-03-01T00:00:00Z', latestUtc: '2015-03-01T00:00:00Z' };
    const moving = DASHAS.map((maha) => (maha.lord === 'jupiter' ? { ...maha, startRange: range } : maha));
    expect(chaptersOf(moving, 2012, 2014)).toEqual([]);
    expect(chaptersOf(moving, 2010, 2017)).toEqual(['rahu', 'jupiter']);
  });

  it('leave out one a single year may have shared, when the birth time puts the change in it or the next', () => {
    const range = { earliestUtc: '2012-11-01T00:00:00Z', latestUtc: '2013-02-01T00:00:00Z' };
    const moving = DASHAS.map((maha) => (maha.lord === 'jupiter' ? { ...maha, startRange: range } : maha));
    expect([2011, 2012, 2013, 2014].map((year) => chaptersOf(moving, year, year))).toEqual([
      ['rahu'],
      [],
      [],
      ['jupiter'],
    ]);
  });
});

describe('livedOf', () => {
  it('meets the line of the chapter lived through there', () => {
    const [dhaka, losAngeles] = lifeOf([stay(DHAKA, 2015, 2019), stay(LOS_ANGELES, 2015, 2019)]).stays;
    if (!dhaka || !losAngeles) throw new Error('two stays');
    // #then Dhaka, by Jupiter's line in Jupiter's chapter, is a match; Los Angeles, by Mercury's, is only close
    expect(matchOf(dhaka)?.body).toBe('jupiter');
    expect(matchOf(dhaka)?.km).toBeLessThan(CLOSE_KM);
    expect([losAngeles.close.map(({ body }) => body), matchOf(losAngeles)]).toEqual([['mercury'], null]);
  });

  it('names the nearest line when none is close, and tags only what is', () => {
    const life = lifeOf([stay(CHICAGO, 2000, 2008), stay(DHAKA, 2015, 2019)]);
    expect(life.stays[0]?.close).toEqual([]);
    expect(life.stays[0]?.nearest?.body).toBe('mercury');
    expect(livedIds(life)).toEqual(['sky:near:lived2:jupiter']);
  });

  it('gives no distance for a birth time known within a range', () => {
    const { stays } = lifeOf([stay(DHAKA, 2015, 2019), stay(CHICAGO, 2000, 2008)], EARTH.range);
    expect(stays.every(({ close, nearest }) => nearest === null && close.every(({ km }) => km === null))).toBe(true);
  });
});

describe('what chance gives', () => {
  it('is what the page says it is, for one to six cities', () => {
    // #given random births, each life cut into random stays from birth to now, in large cities of one region
    let seed = 11;
    const random = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
    const cities = PLACES.largest(1500);
    const CHAPTERS = [
      ['ketu', 7],
      ['venus', 20],
      ['sun', 6],
      ['moon', 10],
      ['mars', 7],
      ['rahu', 18],
      ['jupiter', 16],
      ['saturn', 19],
      ['mercury', 17],
    ] as const;
    const BIRTHS = 1500;
    const counts = BY_CHANCE.map(() => ({ some: 0, chapter: 0 }));
    for (let birth = 0; birth < BIRTHS; birth++) {
      const born = 1950 + random() * 55;
      const at = new Date(Date.UTC(1950, 0, 1) + (born - 1950) * 365.25 * 86_400_000);
      const sidereal = localSiderealDegrees(at, 0);
      const over = bodies(at).map((b) => ({
        body: b.name.toLowerCase() as EarthBody,
        lat: b.dec,
        lon: wrapLon(b.ra * 15 - sidereal),
      }));
      const middle = pick(cities);
      const region = cities.filter((city) => kmBetween(city, middle) < 2500);
      let lord = Math.floor(random() * CHAPTERS.length);
      let from = born - random() * CHAPTERS[lord as 0][1];
      const chapters: { lord: string; from: number; to: number }[] = [];
      while (from < 2030) {
        const [name, years] = CHAPTERS[lord as 0];
        chapters.push({ lord: name, from, to: from + years });
        from += years;
        lord = (lord + 1) % CHAPTERS.length;
      }
      counts.forEach((count, i) => {
        const cuts = [born, ...BY_CHANCE.slice(0, i + 1).map(() => born + random() * (2026 - born))].sort(
          (a, b) => a - b,
        );
        const stays = cuts.slice(1).map((to, j) => {
          const city = pick(region);
          const close = over.filter((o) => kmToLine(o, STRONG_ANGLE[o.body], city) <= CLOSE_KM).map((o) => o.body);
          const lords = chapters.filter((c) => c.from < to && c.to > (cuts[j] ?? 0)).map((c) => c.lord);
          return { some: close.length > 0, chapter: close.some((body) => lords.includes(body)) };
        });
        if (stays.some(({ some }) => some)) count.some += 1;
        if (stays.some(({ chapter }) => chapter)) count.chapter += 1;
      });
    }
    // #then each share is within what so many births can tell of the number the page gives
    counts.forEach((count, i) => {
      expect(Math.abs((100 * count.some) / BIRTHS - (BY_CHANCE[i]?.some ?? 0))).toBeLessThan(3.5);
      expect(Math.abs((100 * count.chapter) / BIRTHS - (BY_CHANCE[i]?.chapter ?? 0))).toBeLessThan(2);
    });
  });
});
