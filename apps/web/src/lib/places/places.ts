import { kmBetween } from '../earth/sphere.ts';
import { foldName } from './fold.ts';
import { COORDINATE_SCALE, type PlacesFile } from './places-file.ts';

export type Place = {
  name: string;
  label: string;
  lat: number;
  lon: number;
  timeZone: string;
  lmtUntil: number | null;
};
export type PlaceIndex = {
  search(query: string, limit?: number): Place[];
  /** The most populous places, largest first. */
  largest(count: number): Place[];
  /**
   * The city at a point, for its name and time zone where only coordinates were kept: the listed place itself, else
   * the largest within 10 km rather than one of its quarters, else the nearest.
   */
  cityAt(point: { lat: number; lon: number }): Place | null;
};

const SAME_CITY_KM = 10;

type Entry = { place: Place; names: string[]; context: string[] };

function labelOf(name: string, region: string | undefined, country: string): string {
  const parts = [name];
  if (region && foldName(region) !== foldName(name)) parts.push(region);
  parts.push(country);
  return parts.join(', ');
}

function entries(file: PlacesFile): Entry[] {
  const { columns } = file;
  return columns.name.map((name, i) => {
    const regionIndex = columns.region[i] ?? -1;
    const [regionName, regionCode] = regionIndex >= 0 ? (file.regions[regionIndex] ?? ['', '']) : ['', ''];
    const [countryName, countryCode] = file.countries[columns.country[i] ?? -1] ?? ['', ''];
    const zone = file.zones[columns.zone[i] ?? -1] ?? { id: 'Etc/UTC', lmtUntil: null };
    const alternates = columns.alternates[i] ?? '';
    return {
      place: {
        name,
        label: labelOf(name, regionName || undefined, countryName),
        lat: (columns.lat[i] ?? 0) / COORDINATE_SCALE,
        lon: (columns.lon[i] ?? 0) / COORDINATE_SCALE,
        timeZone: zone.id,
        lmtUntil: zone.lmtUntil,
      },
      names: [foldName(name), ...(alternates ? alternates.split('|') : [])],
      context: foldName(`${regionName} ${regionCode} ${countryName} ${countryCode}`).split(' ').filter(Boolean),
    };
  });
}

/** 0: exact name, 1: name starts with the query, 2: name start plus region or country words, 3: a later word. */
function tier(entry: Entry, query: string, tokens: readonly string[]): number | null {
  if (entry.names.some((name) => name === query)) return 0;
  if (entry.names.some((name) => name.startsWith(query))) return 1;
  for (let k = tokens.length - 1; k >= 1; k--) {
    const head = tokens.slice(0, k).join(' ');
    const rest = tokens.slice(k);
    if (
      entry.names.some((name) => name.startsWith(head)) &&
      rest.every((token) => entry.context.some((word) => word.startsWith(token)))
    ) {
      return 2;
    }
  }
  if (entry.names.some((name) => name.split(' ').some((word) => word.startsWith(query)))) return 3;
  return null;
}

export function indexPlaces(file: PlacesFile): PlaceIndex {
  const all = entries(file);
  return {
    search(query, limit = 8) {
      const folded = foldName(query);
      if (folded === '') return [];
      const tokens = folded.split(' ');
      const hits: { tier: number; place: Place }[] = [];
      for (const entry of all) {
        const t = tier(entry, folded, tokens);
        if (t !== null) hits.push({ tier: t, place: entry.place });
      }
      return hits
        .sort((a, b) => a.tier - b.tier)
        .slice(0, limit)
        .map((hit) => hit.place);
    },
    largest: (count) => all.slice(0, count).map((entry) => entry.place),
    cityAt(point) {
      let nearest: { place: Place; km: number } | null = null;
      let largest: Place | null = null;
      for (const { place } of all) {
        if (place.lat === point.lat && place.lon === point.lon) return place;
        const km = kmBetween(point, place);
        if (largest === null && km <= SAME_CITY_KM) largest = place;
        if (nearest === null || km < nearest.km) nearest = { place, km };
      }
      return largest ?? nearest?.place ?? null;
    },
  };
}

export async function loadPlaces(url: string, fetcher: typeof fetch = fetch): Promise<PlaceIndex> {
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`places did not load (HTTP ${response.status})`);
  return indexPlaces((await response.json()) as PlacesFile);
}
