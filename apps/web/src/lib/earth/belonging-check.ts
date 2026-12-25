import { EARTH_BODIES, SIGNS } from '@yuhd/engine/ids';
import { ELEMENTS, GRAHA_NAMES, type Graha, isKey } from '../chart/names.ts';
import { isFeltPlace, isPlaceText, LIVED_SLOTS, placeRefFrom, stayFrom } from '../reading/menu.ts';
import {
  type Belonging,
  type BelongingPlace,
  directionOf,
  type LineCity,
  type PlaceSlot,
  type StrongLine,
} from './belonging.ts';
import type { LivedLife, LivedStay } from './lived.ts';
import { type EarthBody, STRONG_ANGLE } from './strong-lines.ts';

type Fields = Record<string, unknown>;
const SURE = ['exact', 'range', 'day'] as const;
const PLACE_SLOTS: readonly PlaceSlot[] = ['born', 'home', 'one', 'two', 'three'];
const QUARTERS = ['east', 'south', 'west', 'north'] as const;
const CITIES_MOST = 4;
const HALF_THE_EARTH_KM = 20_100;
const GRAHAS_IN_A_LIFE = 9;

/** Thrown for a value the page never makes; `belongingFrom` turns it into null. */
class Forged extends Error {}
const refuse = (): never => {
  throw new Forged();
};
const fields = (v: unknown): Fields =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Fields) : refuse();
const list = <T>(v: unknown, most: number, each: (item: unknown) => T): T[] =>
  Array.isArray(v) && v.length <= most ? v.map(each) : refuse();
const number = (v: unknown, lo: number, hi: number): number =>
  typeof v === 'number' && v >= lo && v <= hi ? v : refuse();
const flag = (v: unknown): boolean => (typeof v === 'boolean' ? v : refuse());
const oneOf = <T extends string>(v: unknown, of: readonly T[]): T => of.find((item) => item === v) ?? refuse();
const orNull = <T>(v: unknown, read: (value: unknown) => T): T | null => (v === null ? null : read(v));
const placeText = (v: unknown): string => (isPlaceText(v) ? v : refuse());
const instant = (v: unknown): string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]{8,12}Z$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : refuse();
const point = (v: Fields) => ({ lat: number(v['lat'], -90, 90), lon: number(v['lon'], -180, 180) });
const body = (v: unknown): EarthBody => oneOf(v, EARTH_BODIES);
const named = (v: unknown): { name: string } => ({ name: placeText(fields(v)['name']) });
const place = (v: unknown) => placeRefFrom(v) ?? refuse();

function lineOf(v: unknown): StrongLine {
  const line = fields(v);
  const of = body(line['body']);
  return {
    body: of,
    angle: oneOf(line['angle'], [STRONG_ANGLE[of]]),
    over: point(fields(line['over'])),
    ruler: flag(line['ruler']),
    chapterUntil: orNull(line['chapterUntil'], (until) => ({
      earliestUtc: instant(fields(until)['earliestUtc']),
      latestUtc: instant(fields(until)['latestUtc']),
    })),
    cities: list(line['cities'], CITIES_MOST, (c): LineCity => ({ ...place(c), agrees: flag(fields(c)['agrees']) })),
    nearest: orNull(line['nearest'], (n) => ({ ...named(n), km: number(fields(n)['km'], 0, HALF_THE_EARTH_KM) })),
    above: orNull(line['above'], named),
  };
}

function placeOf(v: unknown): BelongingPlace {
  const at = fields(v);
  return {
    ...place(v),
    slot: oneOf(at['slot'], PLACE_SLOTS),
    rising: orNull(at['rising'], (sign) => oneOf(sign, SIGNS)),
    close: list(at['close'], EARTH_BODIES.length, body),
    nearest: orNull(at['nearest'], (n) => ({
      body: body(fields(n)['body']),
      km: number(fields(n)['km'], 0, HALF_THE_EARTH_KM),
    })),
    toward: orNull(at['toward'], (quarter) => oneOf(quarter, QUARTERS)),
    agrees: flag(at['agrees']),
  };
}

function livedFrom(v: unknown, hasHome: boolean): LivedLife {
  const lived = fields(v);
  const stays = list(lived['stays'], LIVED_SLOTS.length, (s): Omit<LivedStay, 'slot'> => {
    const at = fields(s);
    const near = (c: unknown) => ({
      body: body(fields(c)['body']),
      km: orNull(fields(c)['km'], (km) => number(km, 0, HALF_THE_EARTH_KM)),
    });
    return {
      ...(stayFrom(s) ?? refuse()),
      close: list(at['close'], EARTH_BODIES.length, near),
      nearest: orNull(at['nearest'], (n) => ({
        body: body(fields(n)['body']),
        km: number(fields(n)['km'], 0, HALF_THE_EARTH_KM),
      })),
      chapters: list(
        at['chapters'],
        GRAHAS_IN_A_LIFE,
        (lord) => (isKey(GRAHA_NAMES, String(lord)) ? lord : refuse()) as Graha,
      ),
    };
  }).map((stay, i): LivedStay => {
    const slot = LIVED_SLOTS[i] ?? refuse();
    return fields((lived['stays'] as unknown[])[i])['slot'] === slot ? { ...stay, slot } : refuse();
  });
  if (stays.length === 0) return refuse();
  if (lived['felt'] === undefined) return { stays };
  return { stays, felt: orNull(lived['felt'], (f) => (isFeltPlace(f, stays.length, hasHome) ? f : refuse())) };
}

/**
 * Where a birth sky belongs, as a device sent it to the Worker, with only the fields the page makes; null when any part
 * is one it couldn't have. Its words go into a prompt, so names are held to what a place's name is written in.
 */
export function belongingFrom(value: unknown): Belonging | null {
  try {
    const b = fields(value);
    const places = list(b['places'], PLACE_SLOTS.length, placeOf);
    if (places[0]?.slot !== 'born') return null;
    return {
      sure: oneOf(b['sure'], SURE),
      sweepDeg: number(b['sweepDeg'], 0, 180),
      lines: list(b['lines'], EARTH_BODIES.length, lineOf),
      latitudes: list(b['latitudes'], EARTH_BODIES.length, (v) => {
        const at = fields(v);
        const latitude = (key: string): number => number(at[key], -90, 90);
        return { body: body(at['body']), lat: latitude('lat'), south: latitude('south'), north: latitude('north') };
      }),
      places,
      direction: orNull(b['direction'], (v) => {
        const direction = directionOf(oneOf(fields(v)['element'], ELEMENTS));
        return fields(v)['toward'] === direction.toward ? direction : refuse();
      }),
      ...(b['lived'] === undefined
        ? {}
        : {
            lived: livedFrom(
              b['lived'],
              places.some((at) => at.slot === 'home'),
            ),
          }),
    };
  } catch (error) {
    if (error instanceof Forged) return null;
    throw error;
  }
}
