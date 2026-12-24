import { type CitationCount, checkCitations, countCitations } from '../citations.ts';
import { type ReadingRequest, ticksFor } from '../menu.ts';
import type { EndReason, ReplyPart } from './adapter.ts';
import type { Problem } from './problems.ts';

/** A reading as it is written with the visitor's key: its words so far, and how it ended or what went wrong. */
export type Writing = { text: string; ended: EndReason | null; problem: Problem | null };

export const NOT_YET: Writing = { text: '', ended: null, problem: null };

/** The writing after one more part of the reply; a reply that has ended or failed takes no more. */
export function written(state: Writing, part: ReplyPart): Writing {
  if (state.ended !== null || state.problem !== null) return state;
  if (part.kind === 'text') return { ...state, text: state.text + part.text };
  if (part.kind === 'end') return { ...state, ended: part.reason };
  return { ...state, problem: part.problem };
}

/**
 * The words to show so far: a tag still being written is left out, so its mark appears whole (comps decision 8), as is
 * a heading until its line ends; a bold or italic run still being written is closed where its words end, so it shows
 * as it will rather than as marks that snap to emphasis when the run closes.
 */
export function shownText(text: string): string {
  // A tag is short and on one line; a stray bracket with more after it is the reading's own words, shown as written.
  const whole = text.replace(/⟦[^⟦⟧\n]{0,80}$/, '');
  // A heading waits for its line to end, so a page's name arrives whole and the contents never spell it out.
  return closeEmphasis(whole.replace(/(^|\n)#{1,6}(?:[ \t][^\n]*)?$/, '$1'));
}

/** Closes the bold and italic runs the last paragraph leaves open; earlier paragraphs are whole. */
function closeEmphasis(text: string): string {
  const start = text.lastIndexOf('\n\n') + 1;
  const bold = closeRun(text.slice(start), '**', (p) => p.match(/\*\*/g)?.length ?? 0);
  // A single star opens a run only where Markdown would: a word follows it, and no letter or digit comes before it
  // ("4*" and "2*3" are the reading's own words). A run is open when its last opener has no closer after it.
  const singles = (p: string): number => {
    const plain = p.replace(/\*\*/g, '').replace(/^[ \t]*\* /gm, '');
    let open = false;
    for (let i = plain.indexOf('*'); i !== -1; i = plain.indexOf('*', i + 1)) {
      const before = plain[i - 1] ?? ' ';
      const after = plain[i + 1] ?? ' ';
      if (!open && !/\s/.test(after) && !/[\p{L}\p{N}]/u.test(before)) open = true;
      else if (open && !/\s/.test(before)) open = false;
    }
    return open ? 1 : 0;
  };
  return text.slice(0, start) + closeRun(bold, '*', singles);
}

/**
 * Closes a run of `mark` left open, after its last word. An opening mark with nothing after it yet is left out, and half
 * of a closing pair (a bold run's first star) is made whole.
 */
function closeRun(paragraph: string, mark: '**' | '*', count: (paragraph: string) => number): string {
  if (count(paragraph) % 2 === 0) return paragraph;
  const words = paragraph.trimEnd();
  const after = paragraph.slice(words.length);
  const alone = mark === '*' ? /(^|[^*])\*$/ : /(^|[^*])\*\*$/;
  if (alone.test(words)) return words.slice(0, -mark.length) + after;
  if (mark === '**' && /[^*]\*$/.test(words)) return `${words}*${after}`;
  return `${words}${mark}${after}`;
}

/** The foot's tally while it writes: the words so far, and its whole tags checked against the chart (spec §7). */
export function writingTally(text: string, ids: ReadonlySet<string>): { words: number; count: CitationCount } {
  const shown = shownText(text);
  const words = shown
    .replace(/⟦[^⟦⟧]*⟧/g, ' ')
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  return { words, count: countCitations(checkCitations(shown, ids)) };
}

/** The pages a request asks for, worded as its menu words them: the core, each question chosen, the visitor's own. */
export function plannedPages(request: ReadingRequest): string[] {
  const menu = ticksFor(request.child);
  return [
    'The core',
    ...request.ticks.flatMap((id) => menu.filter((tick) => tick.id === id).map((tick) => tick.label)),
    ...(request.question.trim() ? ['Your question'] : []),
  ];
}

/**
 * The pages asked for that haven't begun, for the contents while a reading is written (comps decision 8): matched to
 * the pages written by name, so an untitled opening shifts nothing; a page the reading named itself counts as begun, in
 * the plan's order. The core is the first page whatever it is called.
 */
export function comingPages(request: ReadingRequest, written: readonly (string | null)[]): string[] {
  const planned = plannedPages(request);
  const titled = written.filter((title): title is string => title !== null);
  const last = planned.reduce((at, title, i) => (titled.includes(title) ? i : at), -1);
  return planned.slice(Math.max(1, last + 1, titled.length));
}

/** One part of the foot's tally, and its tone: the mark count lit, what missed in the error tone (comps decision 8). */
export type TallyPart = { text: string; tone: 'marks' | 'miss' | null };

/** The foot's tally in parts: "312 words · 24 marks · all in your chart", or what isn't, as the paste summary says it. */
export function tallyParts({ words, count }: { words: number; count: CitationCount }): TallyPart[] {
  if (words === 0 && count.total === 0) return [{ text: 'Waiting for its first words', tone: null }];
  const parts: TallyPart[] = [
    { text: `${words} ${words === 1 ? 'word' : 'words'}`, tone: null },
    { text: `${count.total} ${count.total === 1 ? 'mark' : 'marks'}`, tone: 'marks' },
  ];
  if (count.notInChart === 0 && count.malformed === 0) return [...parts, { text: 'all in your chart', tone: null }];
  return [
    ...parts,
    { text: `${count.found} in your chart`, tone: null },
    ...(count.notInChart > 0 ? [{ text: `${count.notInChart} not found`, tone: 'miss' as const }] : []),
    ...(count.malformed > 0 ? [{ text: `${count.malformed} not readable`, tone: 'miss' as const }] : []),
  ];
}

/** The pages the menu names, as a reading titles them: they run into a sentence ("partway through your gifts"). */
const MENU_PAGES: ReadonlySet<string> = new Set([
  'The core',
  'Your question',
  ...ticksFor(false).map((tick) => tick.label),
  ...ticksFor(true).map((tick) => tick.label),
]);

/**
 * A page's title inside a sentence (own-key comps decision 9): one the menu names runs in lowercased ("your gifts");
 * one the reading named itself keeps its own words, quoted.
 */
export function pageInSentence(title: string): string {
  return MENU_PAGES.has(title) ? `${title.charAt(0).toLowerCase()}${title.slice(1)}` : `“${title}”`;
}

/** How a reading that ended before its end ended, and on which page, in one sentence. */
export function endedHow(reason: Exclude<EndReason, 'done'>, provider: string, where: string | null = null): string {
  const partway = where ? ` partway through ${pageInSentence(where)}` : '';
  const how = where
    ? {
        stopped: `Stopped early,${partway}.`,
        'cut-short': `It ran out of room${partway}.`,
        refused: `${provider} stopped it${partway}.`,
        dropped: `The connection closed${partway}.`,
      }[reason]
    : {
        stopped: 'Stopped early.',
        'cut-short': 'It ran out of room before its end.',
        refused: `${provider} stopped it partway.`,
        dropped: 'The connection closed before it finished.',
      }[reason];
  return how;
}

/**
 * How a reading that ended before its end ended, and on which page, for the foot (own-key comps decision 9). A free
 * reading can't be written again (`again` false): its slot was spent once its words began.
 */
export function endedLine(
  reason: Exclude<EndReason, 'done'>,
  provider: string,
  where: string | null = null,
  again = true,
): string {
  const how = endedHow(reason, provider, where);
  return `${how} ${again ? 'Keep it as it is, or write it again.' : 'Keep it as it is: a free reading is written once.'}`;
}
