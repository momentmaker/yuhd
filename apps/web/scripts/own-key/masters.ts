import type { BirthInput } from '@yuhd/engine';
import { resolveBirth } from '../../src/lib/birth/resolve.ts';
import type { Place, PlaceIndex } from '../../src/lib/places/places.ts';

export type Master = {
  slug: string;
  name: string;
  date: string;
  /** What to search the place list for, and the state its label must name. */
  query: string;
  state: string;
  note: string;
};

export type MasterBirth = { master: Master; place: Place; input: BirthInput };

/**
 * Three masters from the Saints & Sages series (the maintainer's thepilgrimage project), all of whom have died, their
 * births as the series' sources give them. No birth time is recorded for any.
 */
export const MASTERS: readonly Master[] = [
  {
    slug: 'lahiri-mahasaya',
    name: 'Lahiri Mahasaya',
    date: '1828-09-30',
    query: 'Krishnanagar',
    state: 'West Bengal',
    note: 'born in Ghurni, now part of Krishnanagar (Ghurni is not in the place list)',
  },
  {
    slug: 'sri-yukteswar',
    name: 'Sri Yukteswar',
    date: '1855-05-10',
    query: 'Serampore',
    state: 'West Bengal',
    note: 'born in Serampore (Shrīrāmpur)',
  },
  {
    slug: 'yogananda',
    name: 'Paramahansa Yogananda',
    date: '1893-01-05',
    query: 'Gorakhpur',
    state: 'Uttar Pradesh',
    note: 'born in Gorakhpur; the often-quoted 8:38 PM is unverified, so the time is unknown here',
  },
];

/** Each master's birth as the engine takes it: the birthplace from the place list, the time unknown, male. */
export function mastersBirths(places: PlaceIndex, nowMs: number): MasterBirth[] {
  return MASTERS.map((master) => {
    const place = places.search(master.query, 5).find((p) => p.label.includes(master.state));
    if (!place) throw new Error(`${master.query}, ${master.state} is not in the place list`);
    const resolved = resolveBirth({ place, date: master.date, time: { kind: 'unknown' }, fold: null }, nowMs);
    if (resolved.status !== 'ok') throw new Error(`${master.name}'s birth didn't resolve: ${resolved.status}`);
    return { master, place, input: { time: resolved.time, lat: place.lat, lon: place.lon, sex: 'male' } };
  });
}
