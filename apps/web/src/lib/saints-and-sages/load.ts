import undatedJson from '../../data/saints-and-sages-undated.json';
import type { Pronoun } from '../reading/remembered.ts';
import { type Master, type MasterChart, parseChart, parseMaster, SERIES } from './masters.ts';
import { type MasterReading, masterReading } from './reading.ts';

/** A master's page, as the site builds it: his data, his kept reading and its prompt, his saved chart, his reading checked. */
export type MasterPage = { master: Master; text: string; prompt: string; chart: MasterChart; model: MasterReading };
/** A master of the series with no dated birth: the index names him under a sky that can't be drawn. */
export type Undated = { name: string; era: string; episode: string; pronoun: Pronoun };

// Vite reads the data folder at build: the pages need no file system and no engine (spec §6.2).
const JSON_FILES = import.meta.glob<unknown>('../../data/saints-and-sages/*.json', { eager: true, import: 'default' });
const TEXTS = import.meta.glob<string>('../../data/saints-and-sages/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const slugOf = (path: string, suffix: string): string => path.slice(path.lastIndexOf('/') + 1, -suffix.length);

/** Every master with a kept reading, oldest birth first; a master's file without one gets no page (spec §4). */
export function masterPages(): MasterPage[] {
  return masterPagesFrom(JSON_FILES, TEXTS);
}

/**
 * The pages from the data folder's files, keyed by path as Vite reads them. The build stops on a kept reading it can't
 * give a true page: its text, prompt or saved chart missing, or a mark his chart does not hold (spec §6.2).
 */
export function masterPagesFrom(jsonFiles: Record<string, unknown>, texts: Record<string, string>): MasterPage[] {
  const pages: MasterPage[] = [];
  for (const [path, raw] of Object.entries(jsonFiles)) {
    if (path.endsWith('.chart.json')) continue;
    const slug = slugOf(path, '.json');
    const master = parseMaster(raw, slug);
    if (!master.reading) continue;
    const at = (file: string) => `../../data/saints-and-sages/${file}`;
    const text = texts[at(`${slug}.reading.md`)];
    const prompt = texts[at(`${slug}.prompt.md`)];
    const savedChart = jsonFiles[at(`${slug}.chart.json`)];
    if (text === undefined) throw new Error(`${slug}: a kept reading has no ${slug}.reading.md`);
    if (prompt === undefined) throw new Error(`${slug}: a kept reading has no ${slug}.prompt.md`);
    if (savedChart === undefined)
      throw new Error(`${slug}: a kept reading has no saved chart; run write:masters --charts`);
    const chart = parseChart(savedChart, slug);
    const model = masterReading(master, { text, prompt }, chart);
    const { found, total } = model.count;
    if (found < total)
      throw new Error(`${slug}: ${total - found} of the reading’s ${total} marks are not in his chart`);
    pages.push({ master, text, prompt, chart, model });
  }
  return pages.sort((a, b) => a.master.born.date.localeCompare(b.master.born.date));
}

/** Reads the undated masters' file, failing with the entry named. */
export function parseUndated(raw: unknown): Undated[] {
  if (!Array.isArray(raw)) throw new Error('saints-and-sages-undated.json: is not a list');
  return raw.map((entry, i) => {
    const fail = (what: string): never => {
      throw new Error(`saints-and-sages-undated.json: entry ${i + 1} ${what}`);
    };
    const e = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>;
    const text = (key: string): string =>
      typeof e[key] === 'string' && (e[key] as string).trim() ? (e[key] as string) : fail(`has no ${key}`);
    const episode = text('episode');
    if (!episode.startsWith(SERIES)) fail(`has no episode under ${SERIES}`);
    const pronoun = e['pronoun'] === 'he' || e['pronoun'] === 'she' ? e['pronoun'] : fail('has no pronoun, he or she');
    return { name: text('name'), era: text('era'), episode, pronoun };
  });
}

/** The series' masters with no dated birth, as the index closes on them (the comps' decision 6). */
export function undatedMasters(): Undated[] {
  return parseUndated(undatedJson);
}
