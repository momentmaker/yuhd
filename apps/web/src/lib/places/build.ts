import { foldName } from './fold.ts';
import { COORDINATE_SCALE, type PlacesFile, type PlacesMeta } from './places-file.ts';

export type City = {
  /** The GeoNames ID. */
  id: number;
  name: string;
  alternates: string[];
  lat: number;
  lon: number;
  country: string;
  admin1: string;
  population: number;
  timeZone: string;
};

/** Curated old names and exonyms by GeoNames ID, as in tools/places/exonyms.json. */
export type Exonyms = Readonly<Record<string, { place: string; names: readonly string[] }>>;

const ALTERNATES_MIN_POPULATION = 100_000;
const MAX_ALTERNATES = 6;
const MIN_ALTERNATE_LENGTH = 3;
const MAX_ALTERNATE_LENGTH = 40;
const LATIN = /^[a-z0-9 ]+$/;
const AIRPORT_CODE = /^[A-Z]{3,4}$/;

export function parseCities(text: string): City[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .flatMap((line) => {
      const f = line.split('\t');
      const timeZone = f[17] ?? '';
      if (timeZone === '') return [];
      return [
        {
          id: Number(f[0]),
          name: f[1] ?? '',
          alternates: (f[3] ?? '').split(',').filter((a) => a !== ''),
          lat: Number(f[4]),
          lon: Number(f[5]),
          country: f[8] ?? '',
          admin1: f[10] ?? '',
          population: Number(f[14] ?? 0),
          timeZone,
        },
      ];
    });
}

export function parseAdmin1(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split('\n')) {
    const [key, name] = line.split('\t');
    if (key && name) map.set(key, name);
  }
  return map;
}

export function parseCountries(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.trim() === '') continue;
    const f = line.split('\t');
    if (f[0] && f[4]) map.set(f[0], f[4]);
  }
  return map;
}

/** Checks each curated entry against the cities, failing on the first bad one, and returns the names by GeoNames ID. */
export function curatedNames(exonyms: Exonyms, cities: readonly City[]): Map<number, readonly string[]> {
  const byId = new Map(cities.map((city) => [city.id, city]));
  const curated = new Map<number, readonly string[]>();
  for (const [id, { place, names }] of Object.entries(exonyms)) {
    const city = byId.get(Number(id));
    if (!city) throw new Error(`exonyms.json: GeoNames ID ${id} (${place}) is not in cities15000`);
    if (city.name !== place) throw new Error(`exonyms.json: GeoNames ID ${id} is ${city.name}, not ${place}`);
    for (const name of names) {
      const folded = foldName(name);
      if (folded.length < MIN_ALTERNATE_LENGTH || !LATIN.test(folded)) {
        throw new Error(`exonyms.json: "${name}" for ${place} does not fold to three or more Latin letters`);
      }
    }
    curated.set(city.id, names);
  }
  return curated;
}

/**
 * Folded Latin-script alternate names ("bombay" for Mumbai), joined by "|". Every curated name comes first; GeoNames'
 * own alternates of large places fill the rest up to MAX_ALTERNATES, leaving out airport codes and fragments.
 */
export function latinAlternates(city: City, curated: readonly string[] = []): string {
  const own = foldName(city.name);
  const kept: string[] = [];
  const keep = (folded: string): void => {
    if (folded !== own && !kept.includes(folded)) kept.push(folded);
  };
  for (const name of curated) keep(foldName(name));
  if (city.population < ALTERNATES_MIN_POPULATION) return kept.join('|');
  for (const alternate of city.alternates) {
    if (kept.length >= MAX_ALTERNATES) break;
    if (AIRPORT_CODE.test(alternate)) continue;
    const folded = foldName(alternate);
    if (folded.length < MIN_ALTERNATE_LENGTH || folded.length > MAX_ALTERNATE_LENGTH) continue;
    if (/^\d+$/.test(folded) || !LATIN.test(folded)) continue;
    keep(folded);
  }
  return kept.join('|');
}

export function buildPlacesFile(input: {
  cities: readonly City[];
  curated: ReadonlyMap<number, readonly string[]>;
  admin1: ReadonlyMap<string, string>;
  countries: ReadonlyMap<string, string>;
  lmtUntil: (timeZone: string) => number | null;
  meta: PlacesMeta;
}): PlacesFile {
  const countries: [string, string][] = [];
  const regions: [string, string][] = [];
  const zones: { id: string; lmtUntil: number | null }[] = [];
  const countryIndex = new Map<string, number>();
  const regionIndex = new Map<string, number>();
  const zoneIndex = new Map<string, number>();
  const sorted = [...input.cities].sort((a, b) => b.population - a.population || a.name.localeCompare(b.name));
  const columns: PlacesFile['columns'] = {
    name: [],
    region: [],
    country: [],
    lat: [],
    lon: [],
    zone: [],
    alternates: [],
  };
  for (const city of sorted) {
    let country = countryIndex.get(city.country);
    if (country === undefined) {
      country = countries.push([input.countries.get(city.country) ?? city.country, city.country]) - 1;
      countryIndex.set(city.country, country);
    }
    const regionKey = `${city.country}.${city.admin1}`;
    const regionName = input.admin1.get(regionKey);
    let region = regionName ? regionIndex.get(regionKey) : -1;
    if (region === undefined && regionName) {
      region = regions.push([regionName, city.admin1]) - 1;
      regionIndex.set(regionKey, region);
    }
    let zone = zoneIndex.get(city.timeZone);
    if (zone === undefined) {
      zone = zones.push({ id: city.timeZone, lmtUntil: input.lmtUntil(city.timeZone) }) - 1;
      zoneIndex.set(city.timeZone, zone);
    }
    columns.name.push(city.name);
    columns.region.push(region ?? -1);
    columns.country.push(country);
    columns.lat.push(Math.round(city.lat * COORDINATE_SCALE));
    columns.lon.push(Math.round(city.lon * COORDINATE_SCALE));
    columns.zone.push(zone);
    columns.alternates.push(latinAlternates(city, input.curated.get(city.id)));
  }
  return { meta: input.meta, countries, regions, zones, columns };
}

/** JSON with one column value per line, so a GeoNames refresh shows as a readable diff. */
export function serializePlaces(file: PlacesFile): string {
  const { columns, ...head } = file;
  const lines = Object.entries(columns).map(
    ([key, values]) =>
      `${JSON.stringify(key)}:[\n${(values as unknown[]).map((v) => JSON.stringify(v)).join(',\n')}\n]`,
  );
  return `${JSON.stringify(head).slice(0, -1)},"columns":{\n${lines.join(',\n')}\n}}\n`;
}
