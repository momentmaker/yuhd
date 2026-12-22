import { computeEnvelope } from '../chart/chart-session.ts';
import type { EngineHandle } from '../engine/engine-store.ts';
import { readingIds } from './citations.ts';
import type { ReadingRecord } from './record.ts';

/**
 * An imported reading's IDs, rebuilt from its own birth, conventions and moment with the engine as it is now (spec
 * §6.2): nothing in a file is trusted. Null when the engine answered for a newer request; an engine error is thrown.
 */
export async function rebuildIds(engine: EngineHandle, reading: ReadingRecord): Promise<string[] | null> {
  const envelope = await computeEnvelope(engine, reading.input, reading.conventions);
  if (!envelope) return null;
  const year = await engine.run((client) => client.timing(envelope, reading.asOfUtc));
  return year.status === 'ok' ? readingIds(envelope, year.value) : null;
}
