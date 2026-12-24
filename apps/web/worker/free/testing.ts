import { DatabaseSync } from 'node:sqlite';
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
