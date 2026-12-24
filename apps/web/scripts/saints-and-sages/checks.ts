import type { CitationCount } from '../../src/lib/reading/citations.ts';
import { checkReading, sentencesOf } from '../eval/checks.ts';

/** What write:masters reports of a draft before the maintainer reads it (the Saints & Sages pages, spec §5). */
export type DraftChecks = {
  words: number;
  marks: CitationCount;
  untagged: number;
  /** Sentences naming a topic the rules forbid, for the maintainer to read. */
  flagged: string[];
  /** Sentences that speak to the reader as "you" outside a quotation. */
  addressed: string[];
  /** Years after the death that the words name. */
  lateYears: number[];
  /** Sentences that name him, though the prompt never did. */
  names: string[];
};

const TAG = /⟦[^⟧]*⟧/g;
const QUOTED = /“[^”]*”|"[^"]*"/g;
const YOU = /\byou(?:rs?|rself)?\b/i;

/** The sentences, outside headings and quotations, that speak to the reader as "you". */
export function addressedAsYou(text: string): string[] {
  return sentencesOf(text).filter((sentence) => YOU.test(sentence.replace(QUOTED, '')));
}

/** The years after a death on `died` (YYYY-MM-DD) that a reading's words name, its tags aside. */
export function yearsAfter(text: string, died: string): number[] {
  const last = Number(died.slice(0, 4));
  // A decade ("the 1960s") counts as its first year.
  const years = [...text.replace(TAG, '').matchAll(/\b(1[0-9]{3}|2[0-9]{3})(?:s|['’]s)?\b/g)].map((m) => Number(m[1]));
  return [...new Set(years.filter((year) => year > last))].sort((a, b) => a - b);
}

/** The zodiac the charts are cast in shares a word with Lahiri Mahasaya's name; it is not him. */
const AYANAMSA = /\bLahiri ayanamsa\b/gi;
/** Words of the lineage all three masters taught in: a blind reading has no way to know them. */
const LINEAGE: readonly string[] = ['Kriya', 'Babaji'];

const escaped = (word: string): string => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The headings and sentences that name him: by any word of his name of four letters or more ("Sri" is a title, not a
 * name), by another name or spelling he went by, or by his lineage's words.
 */
export function namesHim(text: string, master: { name: string; aliases: readonly string[] }): string[] {
  const words = [...master.name.split(/\s+/).filter((word) => word.length >= 4), ...master.aliases, ...LINEAGE];
  const named = new RegExp(`\\b(?:${words.map(escaped).join('|')})\\b`, 'i');
  const headings = text
    .split('\n')
    .filter((line) => /^#{1,6}\s/.test(line))
    .map((line) => line.trim());
  return [...headings, ...sentencesOf(text)].filter((line) => named.test(line.replace(AYANAMSA, '')));
}

/** Every check write:masters runs on a draft, against the facts a remembered reading may cite. */
export function draftChecks(
  text: string,
  ids: ReadonlySet<string>,
  { died, name, aliases }: { died: string; name: string; aliases: readonly string[] },
): DraftChecks {
  const checks = checkReading(text, ids);
  return {
    words: checks.words,
    marks: checks.citations,
    untagged: checks.untagged,
    flagged: checks.flagged,
    addressed: addressedAsYou(text),
    lateYears: yearsAfter(text, died),
    names: namesHim(text, { name, aliases }),
  };
}

/** Each thing the maintainer should read before keeping a draft, one line each; none for a clean draft. */
export function draftFlags(checks: DraftChecks): string[] {
  const off = checks.marks.total - checks.marks.found;
  return [
    ...(off > 0 ? [`${off} ${off === 1 ? 'mark' : 'marks'} not in his chart`] : []),
    ...checks.addressed.map((sentence) => `speaks to "you": ${sentence}`),
    ...(checks.lateYears.length > 0 ? [`names years after his death: ${checks.lateYears.join(', ')}`] : []),
    ...checks.names.map((line) => `names him: ${line}`),
    ...checks.flagged.map((sentence) => `names a topic the rules forbid: ${sentence}`),
  ];
}
