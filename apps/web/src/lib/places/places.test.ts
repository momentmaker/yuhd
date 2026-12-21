import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { indexPlaces, loadPlaces } from './places.ts';
import type { PlacesFile } from './places-file.ts';

const FILE: PlacesFile = {
  meta: { source: 'test', license: 'test', files: [], tz: 'test' },
  countries: [
    ['France', 'FR'],
    ['United States', 'US'],
    ['India', 'IN'],
    ['Germany', 'DE'],
    ['Poland', 'PL'],
    ['Japan', 'JP'],
  ],
  regions: [
    ['Île-de-France', '11'],
    ['Texas', 'TX'],
    ['Illinois', 'IL'],
    ['Missouri', 'MO'],
    ['Maharashtra', '16'],
    ['Bavaria', '02'],
    ['California', 'CA'],
    ['Lesser Poland', '77'],
    ['Tokyo', '40'],
  ],
  zones: [
    { id: 'Europe/Paris', lmtUntil: null },
    { id: 'America/Chicago', lmtUntil: null },
    { id: 'Asia/Kolkata', lmtUntil: null },
    { id: 'Europe/Berlin', lmtUntil: null },
    { id: 'America/Los_Angeles', lmtUntil: Date.UTC(1883, 10, 18, 20) },
    { id: 'Europe/Warsaw', lmtUntil: null },
    { id: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) },
  ],
  columns: {
    name: ['Tokyo', 'Mumbai', 'Paris', 'Munich', 'San Francisco', 'Kraków', 'Springfield', 'Springfield', 'Paris'],
    region: [8, 4, 0, 5, 6, 7, 3, 2, 1],
    country: [5, 2, 0, 3, 1, 4, 1, 1, 1],
    lat: [35690, 19073, 48853, 48137, 37775, 50061, 37215, 39802, 33661],
    lon: [139692, 72883, 2349, 11576, -122419, 19937, -93298, -89644, -95556],
    zone: [6, 2, 0, 3, 4, 5, 1, 1, 1],
    alternates: ['edo', 'bombay|bambai', 'parigi', 'munchen|muenchen', '', 'cracow', '', '', ''],
  },
};

const index = indexPlaces(FILE);
const labels = (query: string): string[] => index.search(query).map((place) => place.label);

describe('place search', () => {
  it('ranks by population and labels with region and country', () => {
    expect(labels('par')).toEqual(['Paris, Île-de-France, France', 'Paris, Texas, United States']);
  });

  it('narrows by region or country words, codes included', () => {
    expect(labels('paris tx')[0]).toBe('Paris, Texas, United States');
    expect(labels('Springfield, IL')[0]).toBe('Springfield, Illinois, United States');
    expect(labels('springfield missouri')[0]).toBe('Springfield, Missouri, United States');
  });

  it('finds local and old spellings', () => {
    expect(labels('München')[0]).toBe('Munich, Bavaria, Germany');
    expect(labels('bombay')[0]).toBe('Mumbai, Maharashtra, India');
    expect(labels('krakow')[0]).toBe('Kraków, Lesser Poland, Poland');
  });

  it('matches a later word of the name', () => {
    expect(labels('francisco')).toEqual(['San Francisco, California, United States']);
  });

  it('leaves out a region that only repeats the name', () => {
    expect(labels('tokyo')).toEqual(['Tokyo, Japan']);
  });

  it('carries coordinates, zone and the end of local mean time', () => {
    expect(index.search('tokyo')[0]).toEqual({
      name: 'Tokyo',
      label: 'Tokyo, Japan',
      lat: 35.69,
      lon: 139.692,
      timeZone: 'Asia/Tokyo',
      lmtUntil: Date.UTC(1887, 11, 31, 15),
    });
  });

  it('returns nothing for an empty or unmatched query', () => {
    expect(index.search('  ')).toEqual([]);
    expect(index.search('zzzz')).toEqual([]);
  });

  it('caps the list', () => {
    expect(index.search('s', 2)).toHaveLength(2);
  });
});

describe('loadPlaces', () => {
  it('fetches and indexes the file', async () => {
    const fetcher = (async () => new Response(JSON.stringify(FILE))) as typeof fetch;
    const loaded = await loadPlaces('/places.json', fetcher);
    expect(loaded.search('mumbai')).toHaveLength(1);
  });

  it('says plainly when the file did not load', async () => {
    const fetcher = (async () => new Response('', { status: 503 })) as typeof fetch;
    await expect(loadPlaces('/places.json', fetcher)).rejects.toThrow('places did not load (HTTP 503)');
  });
});

describe('the real places file', () => {
  const real = indexPlaces(JSON.parse(readFileSync(new URL('../../data/places.json', import.meta.url), 'utf8')));

  it('finds the big cities by their names', () => {
    expect(real.search('tokyo')[0]?.label).toBe('Tokyo, Japan');
    expect(real.search('bombay')[0]?.name).toBe('Mumbai');
    expect(real.search('münchen')[0]?.name).toBe('Munich');
  });

  it.each([
    ['peking', 'Beijing, China'],
    ['kiev', 'Kyiv, Kyiv City, Ukraine'],
    ['madras', 'Chennai, Tamil Nadu, India'],
    ['saigon', 'Ho Chi Minh City, Ho Chi Minh City (HCMC), Vietnam'],
    ['rangoon', 'Yangon, Myanmar'],
    ['firenze', 'Florence, Tuscany, Italy'],
    ['den haag', 'The Hague, South Holland, The Netherlands'],
    ['bombay', 'Mumbai, Maharashtra, India'],
    ['wien', 'Vienna, Austria'],
  ])('ranks the right city first for the old or local name %s', (query, label) => {
    expect(real.search(query)[0]?.label).toBe(label);
  });

  it('answers a keystroke in under 30 ms, as the median of 25 typed in a row', () => {
    // A keystroke slowed by the rest of the suite running beside it says nothing about the search; the median does.
    const times: number[] = [];
    for (let round = 0; round < 5; round += 1) {
      for (const query of ['s', 'sa', 'san', 'san f', 'san fr']) {
        const t0 = performance.now();
        real.search(query);
        times.push(performance.now() - t0);
      }
    }
    const median = times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
    expect(median).toBeLessThan(30);
  });
});
