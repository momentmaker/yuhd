import { bodyOfId, type SkyBody } from '../chart/links.ts';
import { type Book, bookOf, citationsOf, plainText } from '../reading/book.ts';
import { type CitationCount, checkCitations, countCitations } from '../reading/citations.ts';
import { type Frontis, frontispieces } from '../reading/frontis.ts';
import { parseReading } from '../reading/markdown.ts';
import type { ReadingRequest } from '../reading/menu.ts';
import { type PromptFact, promptFacts } from '../reading/notes.ts';
import { PRESETS } from '../reading/own-key/presets.ts';
import { rememberedIds } from '../reading/remembered.ts';
import type { Master, MasterChart } from './masters.ts';

/** What write:masters asks every remembered reading for (spec §3), so the book gives each section its question's figure. */
export const REMEMBERED_REQUEST: ReadingRequest = {
  ticks: ['gifts', 'calling', 'purpose'],
  voice: 'gentle',
  question: '',
  child: false,
};

export type MasterReading = {
  title: string;
  book: Book;
  /** Every fact a remembered reading of him may cite. */
  ids: ReadonlySet<string>;
  /** The facts his marks rest on, as the prompt that wrote the reading gave them. */
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  count: CitationCount;
  /** A figure for each page, then one for the last; his page draws About this reading's own. */
  frontis: Frontis[];
  /** The reading's first sentence, for the index. */
  opening: string;
  /** The bodies the reading leans on, in the order it first cites them, each with how often (the index's constellation). */
  cited: { body: SkyBody; n: number }[];
};

/** A master's kept reading as his page and the index show it, checked against the facts of his life. */
export function masterReading(
  master: Master,
  kept: { text: string; prompt: string },
  chart: MasterChart,
): MasterReading {
  const ids = new Set(rememberedIds(chart.envelope, master.died.date));
  const blocks = parseReading(kept.text, ids);
  const book = bookOf(blocks);
  const cited: { body: SkyBody; n: number }[] = [];
  for (const c of citationsOf(blocks)) {
    const body = c.status === 'found' ? bodyOfId(c.id) : null;
    if (!body) continue;
    const seen = cited.find((x) => x.body === body);
    if (seen) seen.n += 1;
    else cited.push({ body, n: 1 });
  }
  const first = book.pages[0]?.blocks.find((b) => b.kind === 'paragraph');
  const words = first && first.kind === 'paragraph' ? plainText(first.children).replace(/\s+/g, ' ').trim() : '';
  return {
    title: book.title ?? master.name,
    book,
    ids,
    facts: promptFacts(kept.prompt),
    count: countCitations(checkCitations(kept.text, ids)),
    frontis: frontispieces(book.pages, REMEMBERED_REQUEST, chart.envelope),
    opening: words.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? words,
    cited,
  };
}

/** A day as his page writes it: "January 5, 1893". */
export const longDate = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

/** His page's two lines of dates (the comps' decision 8): his birth, with a recorded hour; his death, or the time unknown. */
export function bornLine(master: Master): { born: string; died: string } {
  const hour = master.born.timeWords ? `, ${master.born.timeWords}` : '';
  return {
    born: `Born ${longDate(master.born.date)}${hour}, in ${master.born.place.name}`,
    died: `Died ${longDate(master.died.date)}${master.born.timeWords ? '' : ' · birth time not recorded'}`,
  };
}

/** A model as its provider names it ("Claude Opus 5.5"), or its ID when no preset names it. */
export function modelWords(id: string): string {
  for (const preset of PRESETS) {
    const name = preset.names?.[id];
    if (name) return name;
  }
  return id;
}
