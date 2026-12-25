import type { ChartEnvelope } from '@yuhd/engine';
import type { Graha } from '../chart/names.ts';
import type { Period } from '../chart/periods.ts';
import {
  type FeltPlace,
  isSamePlace,
  LIVED_SLOTS,
  type Lived,
  type LivedSlot,
  type PlaceRef,
  type Stay,
} from '../reading/menu.ts';
import type { Belonging, BelongingPlace } from './belonging.ts';
import { CLOSE_KM, type EarthBody, farthestKm, kmToLine } from './strong-lines.ts';

/** A city lived in, with the strong lines close to it and the chapters of life its years fell in. */
export type LivedStay = Stay & {
  slot: LivedSlot;
  /** Nearest first; the distance only for an exact birth time. */
  close: { body: EarthBody; km: number | null }[];
  /** With no line close, the nearest one, for an exact birth time. */
  nearest: { body: EarthBody; km: number } | null;
  /** The maha dashas it surely covered, whatever the birth time in its range and the days it began and ended. */
  chapters: Graha[];
};
export type LivedLife = { stays: LivedStay[]; felt?: FeltPlace | null };
type Maha = Period & { lord: Graha };

const yearStart = (year: number): number => Date.UTC(year, 0, 1);

/**
 * The chapters a stay of whole years surely covered. "From 2004 to 2012" may have begun in December and ended in
 * January, so only the years between count, and a stay within one year has a chapter only when it held all year.
 */
export function chaptersOf(dashas: readonly Maha[], from: number, to: number): Graha[] {
  const oneYear = from === to;
  const [begins, ends] = oneYear ? [yearStart(from), yearStart(from + 1)] : [yearStart(from + 1), yearStart(to)];
  const covered = dashas.filter((maha, i) => {
    const latestStart = Date.parse(maha.startRange?.latestUtc ?? maha.startUtc);
    const earliestEnd = Date.parse(dashas[i + 1]?.startRange?.earliestUtc ?? maha.endUtc);
    if (oneYear) return latestStart <= begins && earliestEnd >= ends;
    return latestStart <= begins ? earliestEnd > begins : latestStart < ends;
  });
  return covered.map((maha) => maha.lord);
}

export function livedOf(
  lived: Lived,
  chart: Pick<Belonging, 'sure' | 'sweepDeg' | 'lines'> & { dashas: ChartEnvelope['jyotish']['dashas'] },
): LivedLife {
  const { sure, sweepDeg, lines, dashas } = chart;
  const stays = lived.stays.slice(0, LIVED_SLOTS.length).map((stay, i): LivedStay => {
    const away = lines
      .map(({ body, over, angle }) => ({
        body,
        km: kmToLine(over, angle, stay),
        farthest: farthestKm(over, angle, stay, sweepDeg),
      }))
      .sort((a, b) => a.km - b.km);
    const close = away.filter(({ farthest }) => farthest <= CLOSE_KM);
    const [first] = away;
    return {
      ...stay,
      slot: LIVED_SLOTS[i] ?? 'lived6',
      close: close.map(({ body, km }) => ({ body, km: sure === 'exact' ? km : null })),
      nearest: sure === 'exact' && close.length === 0 && first ? { body: first.body, km: first.km } : null,
      chapters: chaptersOf(dashas ?? [], stay.from, stay.to),
    };
  });
  return { stays, ...(lived.felt === undefined ? {} : { felt: lived.felt }) };
}

/** A place by its name, and by what it is to them too when another of theirs is a different place of that name. */
export function nameApart(
  place: Pick<PlaceRef, 'name' | 'lat' | 'lon'>,
  role: string,
  all: readonly Pick<PlaceRef, 'name' | 'lat' | 'lon'>[],
): string {
  const shared = all.some((other) => other.name === place.name && !isSamePlace(other, place));
  return shared ? `${place.name} (${role})` : place.name;
}

/** The place they say felt most like home, by name; null when they haven't said. */
export function feltName(
  { lived, places }: Pick<Belonging, 'lived' | 'places'>,
  roles: Readonly<Record<BelongingPlace['slot'], string>>,
): string | null {
  const all = [
    ...places.map((place) => ({ ...place, role: roles[place.slot] })),
    ...(lived?.stays ?? []).map((stay) => ({ ...stay, role: yearsOf(stay) })),
  ];
  const felt = all.find(({ slot }) => slot === lived?.felt);
  return felt ? nameApart(felt, felt.role, all) : null;
}

/** The line that is close to a stay and ruled by a chapter it covered: the match few lives have by chance. */
export const matchOf = (stay: Pick<LivedStay, 'close' | 'chapters'>): LivedStay['close'][number] | null =>
  stay.close.find(({ body }) => stay.chapters.includes(body)) ?? null;

/** Rahu and Ketu rule chapters but cast no line, so a stay in theirs alone can't meet one. */
export const linelessChapters = (stay: Pick<LivedStay, 'chapters'>): Graha[] =>
  stay.chapters.every((lord) => lord === 'rahu' || lord === 'ketu') ? stay.chapters : [];

export const yearsOf = ({ from, to }: Pick<Stay, 'from' | 'to'>): string =>
  from === to ? `${from}` : `${from} to ${to}`;

export const livedIds = (life: LivedLife): string[] =>
  life.stays.flatMap((stay) => stay.close.map(({ body }) => `sky:near:${stay.slot}:${body}`));

/**
 * Of 100 lives with 1 to 6 past cities, how many have one close to some strong line by chance, and one close to the
 * line of a chapter lived through there. Measured in lived.test.ts on random births, lives and large cities.
 */
export const BY_CHANCE: readonly { some: number; chapter: number }[] = [
  { some: 8, chapter: 3 },
  { some: 14, chapter: 4 },
  { some: 21, chapter: 5 },
  { some: 25, chapter: 6 },
  { some: 28, chapter: 6 },
  { some: 32, chapter: 7 },
];
