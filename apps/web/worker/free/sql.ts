export type SqlValue = string | number | null;
export type SqlRow = Record<string, SqlValue>;

/**
 * The part of a Durable Object's SQLite storage (`ctx.storage.sql`) the ledger uses; tests give it an in-memory
 * database instead (testing.ts).
 */
export type Sql = { exec<T extends SqlRow = SqlRow>(query: string, ...bindings: SqlValue[]): { toArray(): T[] } };
