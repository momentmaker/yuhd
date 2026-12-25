import { norm360 } from '../core/angles.ts';
import { invalid, isRecord } from '../core/errors.ts';
import type { Moment } from '../core/time.ts';
import type { PositionCore, Runtime } from '../core/types.ts';
import { resolveConventions } from '../envelope/conventions.ts';
import { validateInput } from '../envelope/input.ts';
import type { BirthInput } from '../envelope/types.ts';
import { EARTH_BODIES } from '../ids/vocab.ts';
import { signIndex } from '../jyotish/placements.ts';
import { SIGNS, type Sign } from '../jyotish/tables.ts';

export type EarthBody = (typeof EARTH_BODIES)[number];
export type GeoPoint = { lat: number; lon: number };
/** The place a body stood straight above, and the latitudes it stood over through the birth's whole time range. */
export type OverheadPoint = { body: EarthBody; lat: number; lon: number; south: number; north: number };
export type EarthReport = {
  /** How far the Earth turned in half the birth's time range, in degrees; 0 for an exact time. */
  sweepDeg: number;
  /** At the birth, or at the middle of its range. */
  overhead: OverheadPoint[];
  /** For each place asked, the sidereal sign rising there, or null when it isn't the same through the range. */
  rising: (Sign | null)[];
};

export const MAX_PLACES = 8;
/** Every sign has passed the horizon somewhere in half a day, and near a pole they pass out of turn. */
const LONGEST_RISING_SECONDS = 3 * 3600;
/** The Moon's latitude over the Earth bends within a day, so a range is read at more than its ends. */
const STEPS = 12;

const east = (deg: number): number => norm360(deg + 180) - 180;

function validPlaces(places: unknown): GeoPoint[] {
  if (!Array.isArray(places)) throw invalid('places', 'must be a list');
  if (places.length > MAX_PLACES) throw invalid('places', `must list at most ${MAX_PLACES} places`);
  return places.map((place: unknown, i) => {
    const lat = isRecord(place) ? place.lat : undefined;
    const lon = isRecord(place) ? place.lon : undefined;
    if (typeof lat !== 'number' || !(Math.abs(lat) < 90)) {
      throw invalid(`places[${i}].lat`, 'must be a number strictly between -90 and 90');
    }
    if (typeof lon !== 'number' || !(Math.abs(lon) <= 180)) {
      throw invalid(`places[${i}].lon`, 'must be a number from -180 to 180');
    }
    return { lat, lon };
  });
}

function overheadAt(core: PositionCore, body: EarthBody, jdUt: number): GeoPoint {
  const { ra, dec } = core.equatorial(jdUt, body);
  return { lat: dec, lon: east(ra - core.siderealTimeHours(jdUt) * 15) };
}

/** Where on the Earth each body of a birth sky stood, and which sign was rising at the places asked about. */
export function earth(runtime: Runtime, input: BirthInput, places: GeoPoint[], conventions?: unknown): EarthReport {
  const { core } = runtime;
  const birth = validateInput(core, input);
  const asked = validPlaces(places);
  const { ayanamsa } = resolveConventions(conventions).jyotish;
  const at: Moment = birth.kind === 'known' ? birth.moment : birth.mid;
  const seconds = birth.kind === 'known' ? 0 : birth.durationSeconds;
  const moments =
    birth.kind === 'known'
      ? [at.jdUt]
      : Array.from(
          { length: STEPS + 1 },
          (_, i) => birth.start.jdUt + (i / STEPS) * (birth.end.jdUt - birth.start.jdUt),
        );

  const overhead = EARTH_BODIES.map((body): OverheadPoint => {
    const here = overheadAt(core, body, at.jdUt);
    const latitudes = [here.lat, ...(seconds > 0 ? moments.map((jd) => overheadAt(core, body, jd).lat) : [])];
    return { body, ...here, south: Math.min(...latitudes), north: Math.max(...latitudes) };
  });
  const rising = asked.map((place): Sign | null => {
    if (seconds > LONGEST_RISING_SECONDS) return null;
    const signs = moments.map((jd) =>
      signIndex(core.ascendant(jd, place.lat, place.lon, { kind: 'sidereal', ayanamsa }).asc),
    );
    return signs.every((sign) => sign === signs[0]) ? (SIGNS[signs[0] ?? -1] ?? null) : null;
  });
  const turned = (core.siderealTimeHours(at.jdUt + seconds / 2 / 86_400) - core.siderealTimeHours(at.jdUt)) * 15;
  return { sweepDeg: seconds >= 86_000 ? 180 : norm360(turned), overhead, rising };
}
