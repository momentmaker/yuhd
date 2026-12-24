import type { Provider } from './config.ts';

const DAY_MS = 86_400_000;

/** The UTC day a moment falls in, as YYYY-MM-DD: the ledger's days turn at 00:00 UTC (spec §1.1). */
export function utcDay(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** When each of a day's slots opens, in ms: `perDay` of them, evenly spaced from 00:00 UTC (spec §4). */
export function slotTimes(day: string, perDay: number): number[] {
  const start = Date.parse(`${day}T00:00:00Z`);
  return Array.from({ length: perDay }, (_, i) => start + Math.round((i * DAY_MS) / perDay));
}

/** How many of today's slots have opened by now, and when the next one opens (tomorrow's first, once all have). */
export function released(nowMs: number, perDay: number): { day: string; count: number; next: number } {
  const day = utcDay(nowMs);
  const times = slotTimes(day, perDay);
  const count = times.filter((t) => t <= nowMs).length;
  const next = times[count] ?? Date.parse(`${day}T00:00:00Z`) + DAY_MS;
  return { day, count, next };
}

/** The provider a slot would go to: even slots Claude, odd slots OpenAI once it has a model (spec §4). */
export function preferredProvider(index: number, openaiReady: boolean): Provider {
  return index % 2 === 1 && openaiReady ? 'openai' : 'anthropic';
}
