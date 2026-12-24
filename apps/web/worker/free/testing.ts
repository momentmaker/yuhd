import { DatabaseSync } from 'node:sqlite';
import exactJson from '../../src/lib/chart/fixtures/exact.json';
import exactTimingJson from '../../src/lib/reading/fixtures/exact-timing-1y.json';
import type { Sql, SqlRow } from './sql.ts';

/** An in-memory SQLite database shaped like a Durable Object's `ctx.storage.sql`, for the ledger's tests. */
export function memorySql(): Sql {
  const db = new DatabaseSync(':memory:');
  return {
    exec: <T extends SqlRow>(query: string, ...bindings: (string | number | null)[]) => {
      const rows = db.prepare(query).all(...bindings) as T[];
      return { toArray: () => rows };
    },
  };
}

/** The chart data the reading page sends, for the Tokyo test chart. */
export const TOKYO_CHART = {
  envelope: exactJson,
  timing: exactTimingJson,
  request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
  age: 35,
  today: '2026-12-18',
  timeZone: 'UTC',
  conventions: {},
  returning: false,
};
