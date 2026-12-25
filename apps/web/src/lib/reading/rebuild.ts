import type { BirthInput, ChartEnvelope, ConventionsOverride, TimingReport } from '@yuhd/engine';
import { computeEnvelope } from '../chart/chart-session.ts';
import type { EngineHandle } from '../engine/engine-store.ts';
import type { ReadingRecord } from './record.ts';

/** The chart and year a reading was written for. */
export type ReadingChart = { envelope: ChartEnvelope; timing: TimingReport };

/** The profile's chart as the page holds it, with the birth and conventions it was computed from. */
export type HeldChart = { input: BirthInput; conventions: ConventionsOverride; envelope: ChartEnvelope };

/** A value as JSON with every object's keys in order, so the same birth written in another order compares equal. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
}

/** Whether a reading was made from this birth, under these conventions: a profile's birth can be edited after it. */
export function sameBirth(
  reading: Pick<ReadingRecord, 'input' | 'conventions'>,
  held: Pick<HeldChart, 'input' | 'conventions'>,
): boolean {
  return (
    canonical(held.input) === canonical(reading.input) && canonical(held.conventions) === canonical(reading.conventions)
  );
}

/**
 * The chart and year a reading was written for, rebuilt with the engine as it is now (spec §6.2: nothing in a file is
 * trusted): the profile's own chart when the reading was made from the same birth and conventions, as most are, else
 * one charted from the reading's; its year as of the reading's moment. Null when the engine answered for a newer
 * request; an engine error is thrown.
 */
export async function readingChart(
  engine: EngineHandle,
  reading: ReadingRecord,
  held: HeldChart | null,
): Promise<ReadingChart | null> {
  const envelope =
    held && sameBirth(reading, held)
      ? held.envelope
      : await computeEnvelope(engine, reading.input, reading.conventions);
  if (!envelope) return null;
  const year = await engine.run((client) => client.timing(envelope, reading.asOfUtc));
  return year.status === 'ok' ? { envelope, timing: year.value } : null;
}
