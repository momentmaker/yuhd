import type { ChartEnvelope, EarthReport, TimingReport } from '@yuhd/engine';
import placesJson from '../../data/places.json';
import exactJson from '../chart/fixtures/exact.json';
import { indexPlaces } from '../places/places.ts';
import type { PlacesFile } from '../places/places-file.ts';
import exactTimingJson from '../reading/fixtures/exact-timing-1y.json';
import type { PlaceRef } from '../reading/menu.ts';
import { type Belonging, belongingOf, LARGE_CITIES } from './belonging.ts';
import earthJson from './fixtures/earth.json';

/** The fixtures' Tokyo birth on the Earth, asked about Chicago and Lisbon, for the tests that read a `Belonging`. */
export const TOKYO: PlaceRef = { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.68, lon: 139.69 };
export const CHICAGO: PlaceRef = {
  name: 'Chicago',
  label: 'Chicago, Illinois, United States',
  lat: 41.85,
  lon: -87.65,
};
export const LISBON: PlaceRef = { name: 'Lisbon', label: 'Lisbon, Portugal', lat: 38.72, lon: -9.13 };
export const LOS_ANGELES: PlaceRef = {
  name: 'Los Angeles',
  label: 'Los Angeles, California, United States',
  lat: 34.05,
  lon: -118.24,
};
export const EARTH = earthJson as unknown as Record<'exact' | 'range' | 'day', EarthReport>;
export const PLACES = indexPlaces(placesJson as unknown as PlacesFile);

export function tokyoBelonging(over: Partial<Parameters<typeof belongingOf>[0]> = {}): Belonging {
  return belongingOf({
    envelope: exactJson as unknown as ChartEnvelope,
    timing: exactTimingJson as unknown as TimingReport,
    report: EARTH.exact,
    born: TOKYO,
    places: { home: CHICAGO, wonder: [LISBON] },
    cities: PLACES.largest(LARGE_CITIES),
    ...over,
  });
}
