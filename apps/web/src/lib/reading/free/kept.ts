import { isRecord } from '../own-key/adapter.ts';
import type { PromptInput } from '../prompt.ts';
import type { FreeProvider } from './api.ts';

/**
 * A free reading's questions as this device keeps them for their 7 days (free-reading spec §2 step 5): its token, its
 * provider and model, how many questions it allows, and the chart data its reading was written from, which each
 * question sends again, as the Worker answers only about that chart.
 */
export type FreeKept = {
  reading: string;
  token: string;
  provider: FreeProvider;
  model: string;
  expires: string;
  questions: number;
  chart: PromptInput;
};

const open = (entry: FreeKept, now: Date): boolean => Date.parse(entry.expires) > now.getTime();

/** The kept list with this reading's entry in place of any it had, and any past its 7 days let go. */
export function keepFree(list: readonly FreeKept[], entry: FreeKept, now: Date): FreeKept[] {
  return [...list.filter((kept) => kept.reading !== entry.reading && open(kept, now)), entry];
}

/** A reading's entry while its questions are open. */
export function freeKeptFor(list: readonly FreeKept[], reading: string, now: Date): FreeKept | null {
  return list.find((kept) => kept.reading === reading && open(kept, now)) ?? null;
}

function isKept(value: unknown): value is FreeKept {
  if (!isRecord(value)) return false;
  const { reading, token, provider, model, expires, questions, chart } = value;
  return (
    typeof reading === 'string' &&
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
