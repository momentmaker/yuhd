import type { ChartEnvelope, EarthReport, TimingReport } from '@yuhd/engine';
import type { Element } from '../chart/names.ts';
import { periodHolding } from '../chart/periods.ts';
import { MAX_WONDER, type PlaceRef, type RequestPlaces } from '../reading/menu.ts';
import { type LivedLife, livedIds, livedOf } from './lived.ts';
import { type GeoPoint, headingTo, kmBetween, wrapLon } from './sphere.ts';
import { CLOSE_KM, type EarthBody, farthestKm, kmToLine, type LineAngle, STRONG_ANGLE } from './strong-lines.ts';

/** The birthplace, where the visitor lives, and the places they wonder about, as the tags name them. */
export type PlaceSlot = 'born' | 'home' | 'one' | 'two' | 'three';
export type Toward = 'east' | 'south' | 'west' | 'north' | 'center';
type Sign = NonNullable<EarthReport['rising'][number]>;

export type LineCity = { name: string; label: string; lat: number; lon: number; agrees: boolean };
export type StrongLine = {
  body: EarthBody;
  angle: LineAngle;
  /** Where the body stood straight above at the birth, or at the middle of its range. */
  over: GeoPoint;
  /** The Jyotish ascendant's lord. */
  ruler: boolean;
  /**
   * When the maha dasha this body rules ends, if it is the one running now whatever the birth time in its range: the
   * same instant twice for an exact time.
   */
  chapterUntil: { earliestUtc: string; latestUtc: string } | null;
  /** The largest cities close to it, largest first. */
  cities: LineCity[];
  /** With no large city close, the nearest one. */
  nearest: { name: string; km: number } | null;
  /** The large city it stood straight above, if there was one. */
  above: { name: string } | null;
};
export type BelongingPlace = PlaceRef & {
  slot: PlaceSlot;
  rising: Sign | null;
  close: EarthBody[];
  nearest: { body: EarthBody; km: number } | null;
  /** The compass quarter it lies in from the birthplace; null at the birthplace itself. */
  toward: Exclude<Toward, 'center'> | null;
  agrees: boolean;
};
/** How a birth sky lies on the Earth, for the prompt, its tags, the list and the globe to read alike. */
export type Belonging = {
  /** An exact time draws lines, one within 15 minutes draws bands, and anything wider only latitudes. */
  sure: 'exact' | 'range' | 'day';
  sweepDeg: number;
  lines: StrongLine[];
  latitudes: { body: EarthBody; lat: number; south: number; north: number }[];
  places: BelongingPlace[];
  direction: { element: Element; toward: Toward } | null;
  /** The cities they have lived in, when they named some and there are lines to hold them against. */
  lived?: LivedLife;
};

/** How many of the most populous places count as large cities. */
export const LARGE_CITIES = 1500;
/** The widest birth range still drawn as bands: 15 minutes either way turns the Earth 3.76°. */
const BAND_SWEEP_DEG = 4;
const CITIES_NAMED = 4;
const SLOTS: readonly PlaceSlot[] = ['one', 'two', 'three'];
const ORDER: readonly EarthBody[] = ['sun', 'mars', 'jupiter', 'mercury', 'moon', 'venus', 'saturn'];
const TOWARD: Readonly<Record<Element, Toward>> = {
  wood: 'east',
  fire: 'south',
  metal: 'west',
  water: 'north',
  earth: 'center',
};
/** The way BaZi's five elements point: a wind each for four, and the center for earth. */
export function directionOf(element: Element): { element: Element; toward: Toward } {
  return { element, toward: TOWARD[element] };
}

const QUARTERS = ['north', 'east', 'south', 'west'] as const;

const isEarthBody = (graha: string | undefined): graha is EarthBody => ORDER.some((body) => body === graha);

function quarterFrom(born: GeoPoint, place: GeoPoint): Exclude<Toward, 'center'> | null {
  if (kmBetween(born, place) <= CLOSE_KM) return null;
  return QUARTERS[Math.round(headingTo(born, place) / 90) % 4] ?? null;
}

/** The maha dasha running at a moment, and the span its end could fall in; none when the birth time decides which it is. */
function chapterAt(envelope: ChartEnvelope, ms: number): { lord: string; until: StrongLine['chapterUntil'] } | null {
  const dashas = envelope.jyotish.dashas ?? [];
  const now = periodHolding(dashas, ms);
  if (!now) return null;
  const next = dashas[dashas.indexOf(now) + 1];
  return {
    lord: now.lord,
    until: next?.startRange ?? { earliestUtc: now.endUtc, latestUtc: now.endUtc },
  };
}

export function belongingOf(from: {
  envelope: ChartEnvelope;
  timing: TimingReport;
  /** The engine's report for the birth, its rising signs for the birthplace, home and each place wondered about. */
  report: EarthReport;
  born: PlaceRef;
  places: RequestPlaces;
  /** The large cities, most populous first. */
  cities: readonly PlaceRef[];
}): Belonging {
  const { envelope, timing, report, born, cities } = from;
  const sure = report.sweepDeg === 0 ? 'exact' : report.sweepDeg <= BAND_SWEEP_DEG ? 'range' : 'day';
  const ruler = envelope.jyotish.houseLords?.find((house) => house.house === 1)?.lord;
  const chapter = chapterAt(envelope, Date.parse(timing.asOfUtc));
  const favorable = envelope.bazi.balance?.favorable;
  const direction = favorable ? directionOf(favorable) : null;
  const inDirection = (place: GeoPoint): boolean => direction !== null && quarterFrom(born, place) === direction.toward;
  const isClose = (over: GeoPoint, angle: LineAngle, place: GeoPoint): boolean =>
    farthestKm(over, angle, place, report.sweepDeg) <= CLOSE_KM;

  const strongLine = (body: EarthBody): StrongLine[] => {
    const over = report.overhead.find((point) => point.body === body);
    if (!over) return [];
    const angle = STRONG_ANGLE[body];
    const near = cities.filter((city) => isClose(over, angle, city)).slice(0, CITIES_NAMED);
    const byDistance = <T extends GeoPoint>(
      places: readonly T[],
      km: (place: T) => number,
    ): { place: T; km: number } | null =>
      places.reduce<{ place: T; km: number } | null>((best, place) => {
        const away = km(place);
        return best === null || away < best.km ? { place, km: away } : best;
      }, null);
    const nearest = near.length === 0 && sure === 'exact' ? byDistance(cities, (c) => kmToLine(over, angle, c)) : null;
    const above = sure === 'exact' ? byDistance(cities, (c) => kmBetween(over, c)) : null;
    return [
      {
        body,
        angle,
        over: { lat: over.lat, lon: wrapLon(over.lon) },
        ruler: ruler === body,
        chapterUntil: chapter?.lord === body ? chapter.until : null,
        cities: near.map(({ name, label, lat, lon }) => ({ name, label, lat, lon, agrees: inDirection({ lat, lon }) })),
        nearest: nearest && { name: nearest.place.name, km: nearest.km },
        above: above && above.km <= CLOSE_KM ? { name: above.place.name } : null,
      },
    ];
  };
  const leads = [ruler, chapter?.lord].filter(isEarthBody);
  const ordered = [...new Set([...leads, ...ORDER])];
  const lines = sure === 'day' ? [] : ordered.flatMap(strongLine);

  const named: { slot: PlaceSlot; place: PlaceRef }[] = [
    { slot: 'born', place: born },
    ...(from.places.home ? [{ slot: 'home' as const, place: from.places.home }] : []),
    ...from.places.wonder.slice(0, MAX_WONDER).map((place, i) => ({ slot: SLOTS[i] ?? 'three', place })),
  ];
  const places = named.map(({ slot, place }, i): BelongingPlace => {
    const away = lines.map((line) => ({ body: line.body, km: kmToLine(line.over, line.angle, place) }));
    const close = lines.filter((line) => isClose(line.over, line.angle, place)).map((line) => line.body);
    away.sort((a, b) => a.km - b.km);
    return {
      name: place.name,
      label: place.label,
      lat: place.lat,
      lon: place.lon,
      slot,
      rising: report.rising[i] ?? null,
      close,
      nearest: sure === 'exact' ? (away[0] ?? null) : null,
      toward: slot === 'born' ? null : quarterFrom(born, place),
      agrees: slot !== 'born' && close.length > 0 && inDirection(place),
    };
  });
  return {
    sure,
    sweepDeg: report.sweepDeg,
    lines,
    latitudes: report.overhead.map(({ body, lat, south, north }) => ({ body, lat, south, north })),
    places,
    direction,
    ...(from.places.lived && sure !== 'day'
      ? {
          lived: livedOf(from.places.lived, {
            sure,
            sweepDeg: report.sweepDeg,
            lines,
            dashas: envelope.jyotish.dashas,
          }),
        }
      : {}),
  };
}

/** The places a report's rising signs are asked for, in the order `belongingOf` reads them. */
export function placesAsked(born: PlaceRef, places: RequestPlaces): GeoPoint[] {
  return [born, ...(places.home ? [places.home] : []), ...places.wonder.slice(0, MAX_WONDER)].map(({ lat, lon }) => ({
    lat,
    lon,
  }));
}

/** Every tag a reading may cite about where a birth sky belongs: only what is true for this birth and these places. */
export function belongingIds(belonging: Belonging): string[] {
  const { lines, places, direction } = belonging;
  return [
    ...lines.map((line) => `sky:strong:${line.body}`),
    ...lines.filter((line) => line.above !== null).map((line) => `sky:overhead:${line.body}`),
    ...places.flatMap((place) => [
      ...place.close.map((body) => `sky:near:${place.slot}:${body}`),
      ...(place.rising ? [`jy:rising-at:${place.slot}:${place.rising}`] : []),
    ]),
    ...(direction ? [`bz:direction:${direction.toward}`] : []),
    ...(belonging.lived ? livedIds(belonging.lived) : []),
  ];
}
