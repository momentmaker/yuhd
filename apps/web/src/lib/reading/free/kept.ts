import { isRecord } from '../own-key/adapter.ts';
import type { PromptInput } from '../prompt.ts';
import type { FreeProvider } from './api.ts';

/**
 * A free reading's questions as this device keeps them for their 7 days (free-reading spec §2 step 5): its reading and
 * profile, its token, its provider and model, how many questions it allows and how many are used, and the chart data
 * its reading was written from, which each question sends again, as the Worker answers only about that chart.
 */
export type FreeKept = {
  reading: string;
  profile: string;
  token: string;
  provider: FreeProvider;
  model: string;
  expires: string;
  questions: number;
  /** Questions whose answer began, as the Worker counts them, or all of them once it said there are no more. */
  used: number;
  chart: PromptInput;
};

const open = (entry: FreeKept, now: Date): boolean => Date.parse(entry.expires) > now.getTime();

/** The kept list with this reading's entry in place of any it had, and any past its 7 days let go. */
export function keepFree(list: readonly FreeKept[], entry: FreeKept, now: Date): FreeKept[] {
  return [...list.filter((kept) => kept.reading !== entry.reading && open(kept, now)), entry];
}

/** How many questions a reading has left. */
export const freeLeft = (entry: FreeKept): number => Math.max(entry.questions - entry.used, 0);

const changed = (list: readonly FreeKept[], reading: string, change: (entry: FreeKept) => FreeKept): FreeKept[] =>
  list.map((entry) => (entry.reading === reading ? change(entry) : entry));

/** The list with a question counted against a reading, once its answer began (the Worker counts it then). */
export const asked = (list: readonly FreeKept[], reading: string): FreeKept[] =>
  changed(list, reading, (entry) => ({ ...entry, used: entry.used + 1 }));

/** The list with a reading's questions all used, as the Worker said. */
export const usedUp = (list: readonly FreeKept[], reading: string): FreeKept[] =>
  changed(list, reading, (entry) => ({ ...entry, used: entry.questions }));

/** The list without a deleted reading's entry. */
export const without = (list: readonly FreeKept[], reading: string): FreeKept[] =>
  list.filter((entry) => entry.reading !== reading);

/** A reading's entry while its questions are open. */
export function freeKeptFor(list: readonly FreeKept[], reading: string, now: Date): FreeKept | null {
  return list.find((kept) => kept.reading === reading && open(kept, now)) ?? null;
}

function isKept(value: unknown): value is FreeKept {
  if (!isRecord(value)) return false;
  const { reading, profile, token, provider, model, expires, questions, used, chart } = value;
  return (
    typeof reading === 'string' &&
    typeof profile === 'string' &&
    typeof used === 'number' &&
    typeof token === 'string' &&
    (provider === 'anthropic' || provider === 'openai') &&
    typeof model === 'string' &&
    typeof expires === 'string' &&
    typeof questions === 'number' &&
    isRecord(chart)
  );
}

/** The kept list as the store gave it: entries of the right shape, any past their 7 days left out. */
export function keptFrom(value: unknown, now: Date): FreeKept[] {
  return Array.isArray(value) ? value.filter(isKept).filter((kept) => open(kept, now)) : [];
}
