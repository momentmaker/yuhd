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

/** The words to show so far: a tag still being written is left out, so its mark appears whole (comps decision 8). */
export function shownText(text: string): string {
  return text.replace(/⟦[^⟦⟧]*$/, '');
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
