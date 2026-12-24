import type { BirthInput, ChartEnvelope } from '@yuhd/engine';
import { resolveBirth, type TimeMode } from '../birth/resolve.ts';
import type { EclipticPositions } from '../chart/birth-sky.ts';
import type { Place, PlaceIndex } from '../places/places.ts';
import type { Pronoun, Remembered } from '../reading/remembered.ts';

/** How the Saints & Sages series grades a birth date; a legend's date gets no page (spec §1). */
export type Grade = 'record' | 'reported';

/** A master as his data file in src/data/saints-and-sages/ holds him (the Saints & Sages pages, spec §4). */
export type Master = {
  slug: string;
  name: string;
  /** Other names and spellings he went by, so write:masters can flag a draft that names him (spec §5). */
  aliases: string[];
  pronoun: Pronoun;
  /** The sex at birth, which sets the way BaZi's luck pillars run. */
  sex: 'male' | 'female';
  born: {
    date: string;
    time: TimeMode;
    /** The birth time in the source's own words, when it gives one ("about 9 in the morning"). */
    timeWords: string | null;
    /**
     * What to search the place list for, the state its label must name, the birthplace as his page names it ("Ghurni,
     * now Krishnanagar"), and a note when the chart's place differs.
     */
    place: { query: string; state: string; name: string; note: string | null };
    grade: Grade;
    /** Where the date comes from and what disputes it, as the episode's ledger gives them. */
    note: string;
  };
  died: { date: string; place: string };
  episode: { title: string; youtubeId: string; url: string };
  /** The kept reading's facts; its text and prompt sit beside the file. Null until one is approved and kept. */
  reading: { model: string; written: string; promptVersion: number } | null;
};

export type MasterBirth = { place: Place; input: BirthInput };

/**
 * A master's chart as the tools computed it from his birth and saved beside his file (`<slug>.chart.json`): the
 * engine's chart, the birth sky's tropical positions the reading page's band draws, and the Moon's arc across the birth
 * window (null for an exact time). The site's pages read it, so no engine runs at build or on the page.
 */
export type MasterChart = { envelope: ChartEnvelope; positions: EclipticPositions; moon: [number, number] | null };

const GRADES: readonly Grade[] = ['record', 'reported'];
const WIDTHS: readonly number[] = [15, 60, 180];
const PARTS: readonly string[] = ['night', 'morning', 'afternoon', 'evening'];
/** Where every episode page lives; a link anywhere else is a mistake in the file. */
export const SERIES = 'https://walktalkmeditate.com/saints-and-sages/';

type Fields = Record<string, unknown>;
const isFields = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads one master's data file (`file` is its name without `.json`), failing with the file and field named. */
export function parseMaster(raw: unknown, file: string): Master {
  const fail = (message: string): never => {
    throw new Error(`${file}.json: ${message}`);
  };
  const at = (path: string): unknown => {
    let value: unknown = raw;
    for (const key of path.split('.')) value = isFields(value) ? value[key] : undefined;
    if (value === undefined) fail(`${path} is missing`);
    return value;
  };
  const text = (path: string): string => {
    const value = at(path);
    return typeof value === 'string' && value.trim() !== '' ? value : fail(`${path} is not a string`);
  };
  const textOrNull = (path: string): string | null => (at(path) === null ? null : text(path));
  const date = (path: string): string => {
    const value = text(path);
    const day = new Date(`${value}T00:00:00Z`);
    const real =
      /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
    return real ? value : fail(`${path} is not a YYYY-MM-DD date: ${value}`);
  };
  const oneOf = <T extends string>(path: string, allowed: readonly T[]): T => {
    const value = text(path);
    return (allowed as readonly string[]).includes(value)
      ? (value as T)
      : fail(`${path} is "${value}", not one of ${allowed.join(', ')}`);
  };

  const slug = text('slug');
  if (slug !== file) fail(`slug is "${slug}", but the file is named ${file}`);
  const bornDate = date('born.date');
  const diedDate = date('died.date');
  if (diedDate <= bornDate) fail('died.date comes before born.date');
  if (diedDate > new Date().toISOString().slice(0, 10)) fail('died.date is in the future');
  const url = text('episode.url');
  if (!url.startsWith(SERIES)) fail(`episode.url is not a page under ${SERIES}`);
  const reading = at('reading');
  const aliases = at('aliases');
  if (!Array.isArray(aliases) || aliases.some((alias) => typeof alias !== 'string' || alias.trim() === ''))
    fail('aliases is not a list of names');
  return {
    slug,
    name: text('name'),
    aliases: aliases as string[],
    pronoun: oneOf('pronoun', ['he', 'she']),
    sex: oneOf('sex', ['male', 'female']),
    born: {
      date: bornDate,
      time: timeMode(at('born.time')) ?? fail('born.time is not a birth time the site reads'),
      timeWords: textOrNull('born.timeWords'),
      place: {
        query: text('born.place.query'),
        state: text('born.place.state'),
        name: text('born.place.name'),
        note: textOrNull('born.place.note'),
      },
      grade: oneOf('born.grade', GRADES),
      note: text('born.note'),
    },
    died: { date: diedDate, place: text('died.place') },
    episode: { title: text('episode.title'), youtubeId: text('episode.youtubeId'), url },
    reading:
      reading === null
        ? null
        : {
            model: text('reading.model'),
            written: date('reading.written'),
            promptVersion: Number.isInteger(at('reading.promptVersion'))
              ? (at('reading.promptVersion') as number)
              : fail('reading.promptVersion is not a whole number'),
          },
  };
}

/** The site's own birth-time modes (lib/birth/resolve.ts), or null for anything else. */
function timeMode(value: unknown): TimeMode | null {
  if (!isFields(value)) return null;
  const clock = typeof value['time'] === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value['time']);
  switch (value['kind']) {
    case 'unknown':
      return { kind: 'unknown' };
    case 'exact':
      return clock ? { kind: 'exact', time: value['time'] as string } : null;
    case 'rough':
      return clock && WIDTHS.includes(value['widthMinutes'] as number)
        ? { kind: 'rough', time: value['time'] as string, widthMinutes: value['widthMinutes'] as 15 | 60 | 180 }
        : null;
    case 'part':
      return PARTS.includes(value['part'] as string) ? (value as TimeMode) : null;
    default:
      return null;
  }
}

/** His birth as the engine takes it: the birthplace from the place list, his time and his sex. */
export function birthOf(master: Master, places: PlaceIndex, nowMs: number): MasterBirth {
  const { query, state } = master.born.place;
  const place = places.search(query, 5).find((p) => p.label.includes(state));
  if (!place) throw new Error(`${master.name}: ${query}, ${state} is not in the place list`);
  const resolved = resolveBirth({ place, date: master.born.date, time: master.born.time, fold: null }, nowMs);
  if (resolved.status !== 'ok') throw new Error(`${master.name}: his birth didn't resolve (${resolved.status})`);
  return { place, input: { time: resolved.time, lat: place.lat, lon: place.lon, sex: master.sex } };
}

/** What the remembered prompt is told of him: the dates of his life and his pronoun, never his name. */
export function rememberedOf(master: Master): Remembered {
  return { born: master.born.date, died: master.died.date, pronoun: master.pronoun };
}

/** Reads a master's saved chart (`file` is his slug), failing with the file and field named. */
export function parseChart(raw: unknown, file: string): MasterChart {
  const fail = (message: string): never => {
    throw new Error(`${file}.chart.json: ${message}`);
  };
  if (!isFields(raw)) return fail('is not an object');
  const envelope = raw['envelope'];
  if (
    !isFields(envelope) ||
    !isFields(envelope['humanDesign']) ||
    !isFields(envelope['jyotish']) ||
    !isFields(envelope['bazi'])
  )
    fail('envelope is not a chart');
  const positions = raw['positions'];
  if (!isFields(positions)) return fail('positions is not an object');
  const sun = positions['sun'];
  if (!isFields(sun) || typeof sun['lon'] !== 'number') fail('positions has no Sun');
  const moon = raw['moon'];
  const arc = Array.isArray(moon) && moon.length === 2 && moon.every((lon) => typeof lon === 'number');
  if (moon !== null && !arc) fail('moon is not null or two longitudes');
  return raw as MasterChart;
}

/** The words a page uses of a master, from the pronoun in the data, so a master who is she needs no code (spec §9). */
export function pronounWords(pronoun: Pronoun): { he: string; his: string; him: string; His: string } {
  return pronoun === 'she'
    ? { he: 'she', his: 'her', him: 'her', His: 'Her' }
    : { he: 'he', his: 'his', him: 'him', His: 'His' };
}

/** The pronoun every master shares, for words about all of them together; null when they differ. */
export function sharedPronoun(masters: readonly { pronoun: Pronoun }[]): Pronoun | null {
  const all = new Set(masters.map((m) => m.pronoun));
  const [only] = all;
  return all.size === 1 && only ? only : null;
}

/** How the index speaks of all the masters' readings together: by the pronoun they share, or by none when they differ. */
export function blindWords(pronoun: Pronoun | null): { sky: string; given: string } {
  if (!pronoun) return { sky: 'the sky of the master’s birth', given: 'the master’s charts and dates, never a name' };
  const w = pronounWords(pronoun);
  return { sky: `the sky ${w.he} was born under`, given: `${w.his} charts and ${w.his} dates, never ${w.his} name` };
}
