import type { BirthInput, ConventionsOverride } from '@yuhd/engine';
import type { ReadingRequest } from './menu.ts';

/** Which path wrote the reading: a copied prompt pasted back, the visitor's own key, or the free path (phase 4). */
export type ReadingSource = { path: 'copy' } | { path: 'own-key' | 'free'; provider: string; model: string };
export type ThreadTurn = { role: 'visitor' | 'reader'; text: string; at: string };

/** A reading as the device keeps it (spec §6.1): a prompt waiting for its reading, or a reading kept. */
export type ReadingRecord = {
  id: string;
  profileId: string;
  /** When the prompt was made, or for a paste with no prompt, when it was pasted. */
  createdAt: string;
  state: 'waiting' | 'kept';
  /** When the reading was kept; null while waiting. */
  keptAt: string | null;
  /** Null for a reading pasted with no prompt of yuhd's to answer. */
  request: ReadingRequest | null;
  /** The prompt's local date, YYYY-MM-DD (the paste's, when there was no prompt). */
  promptDate: string;
  /** The instant the timing was taken as of: the ID set is rebuilt from it. */
  asOfUtc: string;
  promptVersion: number | null;
  engineVersion: string;
  /** The birth and conventions the chart was computed from, so the ID set can be rebuilt as it was. */
  input: BirthInput;
  conventions: ConventionsOverride;
  /** The prompt as sent or copied; null when yuhd made none. */
  prompt: string | null;
  source: ReadingSource;
  /** The reading itself; empty while waiting. */
  text: string;
  /** The IDs its citations are checked against; null after an import, until /reading rebuilds them (spec §6.2). */
  ids: string[] | null;
  /** Read from a `.yuhd` file: its prompt is the file's, so its facts are named from the chart rebuilt for it. */
  imported?: true;
  thread: ThreadTurn[];
  stoppedEarly: boolean;
};

/** Only this many of a profile's newest waiting requests are kept. */
export const WAITING_KEPT = 5;

/** Newest first, by when each was made. */
export function newestFirst(a: Pick<ReadingRecord, 'createdAt'>, b: Pick<ReadingRecord, 'createdAt'>): number {
  return b.createdAt.localeCompare(a.createdAt);
}
