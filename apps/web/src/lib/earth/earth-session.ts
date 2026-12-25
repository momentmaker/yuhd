import type { ChartEnvelope, ConventionsOverride, EarthReport, TimingReport } from '@yuhd/engine';
import { skyMoment } from '../chart/birth-sky.ts';
import type { EngineHandle } from '../engine/engine-store.ts';
import type { Place, PlaceIndex } from '../places/places.ts';
import { type PlaceRef, placeRefFrom, type RequestPlaces } from '../reading/menu.ts';
import { type Belonging, belongingOf, LARGE_CITIES, type PlaceSlot, placesAsked } from './belonging.ts';
import type { GeoPoint } from './sphere.ts';

/** A place on the globe that the visitor can stand in, with the clock there. */
export type EarthPlace = GeoPoint & { key: PlaceSlot; name: string; timeZone: string };
/** All that the globe and its list draw of one birth. */
export type Earth = {
  at: Date;
  belonging: Belonging;
  /** The birthplace first. */
  places: readonly EarthPlace[];
  /** Today's cities, largest first, lit where it was night. */
  lights: readonly GeoPoint[];
  /** The cities lived in, in the order they were. */
  life: readonly (GeoPoint & { name: string })[];
};

/** Enough cities that every coast can be told at night, few enough to draw each frame. */
const LIGHTS = 4000;

const refOf = ({ name, label, lat, lon }: Place | PlaceRef): PlaceRef => ({ name, label, lat, lon });
const samePoint = (a: GeoPoint, b: GeoPoint): boolean => a.lat === b.lat && a.lon === b.lon;

/**
 * The birthplace a chart was cast for, by name: the profile's own while it is still there, or the listed city for a
 * kept reading whose profile has been moved since. A profile can come from a file and the name goes into a prompt, so
 * one no place could have gives way to the listed city's too.
 */
export function bornIn(birth: GeoPoint, profilePlace: PlaceRef, index: PlaceIndex): PlaceRef {
  const own = samePoint(birth, profilePlace) ? placeRefFrom(profilePlace) : null;
  if (own) return own;
  const city = index.cityAt(birth);
  return city
    ? { ...refOf(city), lat: birth.lat, lon: birth.lon }
    : { name: 'your birthplace', label: 'your birthplace', lat: birth.lat, lon: birth.lon };
}

/** Works out a birth sky over the Earth. Null when the engine answered a newer request; an engine error is thrown. */
export async function earthOf(
  engine: EngineHandle,
  index: PlaceIndex,
  from: {
    envelope: ChartEnvelope;
    timing: TimingReport;
    conventions: ConventionsOverride;
    born: PlaceRef;
    places: RequestPlaces;
  },
): Promise<Earth | null> {
  const { envelope, timing, conventions, born, places } = from;
  const asked = placesAsked(born, places);
  const report = await engine.run((client) => client.earth(envelope.input, asked, conventions));
  if (report.status !== 'ok') return null;
  return drawnFrom(report.value, index, { envelope, timing, born, places });
}

function drawnFrom(
  report: EarthReport,
  index: PlaceIndex,
  from: { envelope: ChartEnvelope; timing: TimingReport; born: PlaceRef; places: RequestPlaces },
): Earth {
  const lights = index.largest(LIGHTS);
  const belonging = belongingOf({ ...from, report, cities: lights.slice(0, LARGE_CITIES) });
  return {
    at: skyMoment(from.envelope.input),
    belonging,
    places: belonging.places.map(({ slot, name, lat, lon }) => ({
      key: slot,
      name,
      lat,
      lon,
      timeZone: index.cityAt({ lat, lon })?.timeZone ?? 'UTC',
    })),
    lights,
    life: [...(belonging.lived?.stays ?? [])]
      .sort((a, b) => a.from - b.from || a.to - b.to)
      .map(({ name, lat, lon }) => ({ name, lat, lon })),
  };
}
