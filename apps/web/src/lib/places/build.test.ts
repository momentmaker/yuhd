import { describe, expect, it } from 'vitest';
import {
  buildPlacesFile,
  type City,
  curatedNames,
  latinAlternates,
  parseAdmin1,
  parseCities,
  parseCountries,
  serializePlaces,
} from './build.ts';
import type { PlacesFile } from './places-file.ts';

const row = (fields: Record<number, string>): string =>
  Array.from({ length: 19 }, (_, i) => fields[i] ?? '').join('\t');

const CITIES = [
  row({
    0: '1275339',
    1: 'Mumbai',
    3: 'Bombay,Bambai,मुंबई,BOM',
    4: '19.07283',
    5: '72.88261',
    8: 'IN',
    10: '16',
    14: '12691836',
    17: 'Asia/Kolkata',
  }),
  row({
    0: '4250542',
    1: 'Springfield',
    3: 'Springfild',
    4: '39.80172',
    5: '-89.64371',
    8: 'US',
    10: 'IL',
    14: '114394',
    17: 'America/Chicago',
  }),
  row({ 1: 'Nowhere', 4: '1', 5: '2', 8: 'US', 10: 'IL', 14: '20000', 17: '' }),
].join('\n');
const ADMIN1 = 'IN.16\tMaharashtra\tMaharashtra\t1264418\nUS.IL\tIllinois\tIllinois\t4896861\n';
const COUNTRIES = '#ISO\tISO3\n#comment\nIN\tIND\t356\tIN\tIndia\nUS\tUSA\t840\tUS\tUnited States\n';

describe('the GeoNames parsers', () => {
  it('read cities, skipping rows with no time zone', () => {
    const cities = parseCities(CITIES);
    expect(cities.map((c) => c.name)).toEqual(['Mumbai', 'Springfield']);
    expect(cities[1]).toMatchObject({
      id: 4250542,
      lat: 39.80172,
      lon: -89.64371,
      country: 'US',
      admin1: 'IL',
      population: 114394,
    });
  });

  it('read regions and countries', () => {
    expect(parseAdmin1(ADMIN1).get('US.IL')).toBe('Illinois');
    expect(parseCountries(COUNTRIES).get('IN')).toBe('India');
  });

  it('keep Latin alternates of large places only, folded and deduplicated', () => {
    const [mumbai, springfield] = parseCities(CITIES);
    expect(mumbai && latinAlternates(mumbai)).toBe('bombay|bambai');
    expect(springfield && latinAlternates(springfield)).toBe('springfild');
  });
});

const city = (fields: Partial<City>): City => ({
  id: 1,
  name: 'Place',
  alternates: [],
  lat: 0,
  lon: 0,
  country: 'XX',
  admin1: '',
  population: 1_000_000,
  timeZone: 'Etc/UTC',
  ...fields,
});

describe('latinAlternates', () => {
  it('leaves out airport-style codes and fragments under three letters', () => {
    const beijing = city({ name: 'Beijing', alternates: ['BJS', 'ZBAA', 'Bj', 'Pei', 'Bac Kinh'] });
    expect(latinAlternates(beijing)).toBe('pei|bac kinh');
  });

  it('keeps a lowercase or mixed-case short name that is not a code', () => {
    expect(latinAlternates(city({ name: 'Turku', alternates: ['Åbo', 'Abo'] }))).toBe('abo');
  });

  it('puts curated names first, then GeoNames alternates up to six in all', () => {
    const alternates = ['Kiew', 'Kijow', 'Kyjiw', 'Kijev', 'Kiova', 'Kyjev', 'Kiyev'];
    expect(latinAlternates(city({ name: 'Kyiv', alternates }), ['Kiev'])).toBe('kiev|kiew|kijow|kyjiw|kijev|kiova');
  });

  it('keeps every curated name even past six, with no GeoNames alternates after them', () => {
    const curated = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
    expect(latinAlternates(city({ alternates: ['Eight'] }), curated)).toBe('one|two|three|four|five|six|seven');
  });

  it('keeps curated names of a place too small for GeoNames alternates', () => {
    const nuuk = city({ name: 'Nuuk', population: 14_798, alternates: ['Nuk'] });
    expect(latinAlternates(nuuk, ['Godthåb'])).toBe('godthab');
  });

  it('does not repeat a curated name GeoNames also lists, or the place name', () => {
    const munich = city({ name: 'Munich', alternates: ['München', 'Monaco di Baviera'] });
    expect(latinAlternates(munich, ['München', 'Munich'])).toBe('munchen|monaco di baviera');
  });
});

describe('curatedNames', () => {
  const cities = [city({ id: 2761369, name: 'Vienna' }), city({ id: 3176959, name: 'Florence' })];

  it('maps each GeoNames ID to its curated names', () => {
    const curated = curatedNames({ '2761369': { place: 'Vienna', names: ['Wien'] } }, cities);
    expect(curated).toEqual(new Map([[2761369, ['Wien']]]));
  });

  it('fails on an ID that is not in the cities', () => {
    expect(() => curatedNames({ '999': { place: 'Atlantis', names: ['Poseidonia'] } }, cities)).toThrow(
      'exonyms.json: GeoNames ID 999 (Atlantis) is not in cities15000',
    );
  });

  it('fails on an ID that names a different place', () => {
    expect(() => curatedNames({ '3176959': { place: 'Vienna', names: ['Wien'] } }, cities)).toThrow(
      'exonyms.json: GeoNames ID 3176959 is Florence, not Vienna',
    );
  });

  it('fails on a name that does not fold to three or more Latin letters', () => {
    expect(() => curatedNames({ '2761369': { place: 'Vienna', names: ['Вена'] } }, cities)).toThrow(
      'exonyms.json: "Вена" for Vienna does not fold to three or more Latin letters',
    );
    expect(() => curatedNames({ '2761369': { place: 'Vienna', names: ['W'] } }, cities)).toThrow(
      'exonyms.json: "W" for Vienna does not fold to three or more Latin letters',
    );
  });
});

describe('buildPlacesFile', () => {
  it('builds tables sorted by population with zones and their local-mean-time end', () => {
    const file = buildPlacesFile({
      cities: parseCities(CITIES),
      curated: new Map([[4250542, ['Springfeld']]]),
      admin1: parseAdmin1(ADMIN1),
      countries: parseCountries(COUNTRIES),
      lmtUntil: (zone) => (zone === 'Asia/Kolkata' ? -2_000_000_000_000 : null),
      meta: { source: 'GeoNames cities15000', license: 'CC BY 4.0', files: [], tz: 'test' },
    });
    expect(file.countries).toEqual([
      ['India', 'IN'],
      ['United States', 'US'],
    ]);
    expect(file.regions).toEqual([
      ['Maharashtra', '16'],
      ['Illinois', 'IL'],
    ]);
    expect(file.zones).toEqual([
      { id: 'Asia/Kolkata', lmtUntil: -2_000_000_000_000 },
      { id: 'America/Chicago', lmtUntil: null },
    ]);
    expect(file.columns).toEqual({
      name: ['Mumbai', 'Springfield'],
      region: [0, 1],
      country: [0, 1],
      lat: [19073, 39802],
      lon: [72883, -89644],
      zone: [0, 1],
      alternates: ['bombay|bambai', 'springfeld|springfild'],
    });
  });

  it('serializes one column value per line for readable diffs', () => {
    const file: PlacesFile = {
      meta: { source: 's', license: 'l', files: [], tz: 't' },
      countries: [['India', 'IN']],
      regions: [],
      zones: [{ id: 'Asia/Kolkata', lmtUntil: null }],
      columns: {
        name: ['A', 'B'],
        region: [-1, -1],
        country: [0, 0],
        lat: [1, 2],
        lon: [3, 4],
        zone: [0, 0],
        alternates: ['', 'x'],
      },
    };
    const text = serializePlaces(file);
    expect(JSON.parse(text)).toEqual(file);
    expect(text.split('\n')).toEqual(expect.arrayContaining(['"A",', '"B"']));
  });
});
