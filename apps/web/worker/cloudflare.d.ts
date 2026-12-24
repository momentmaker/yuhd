/**
 * The few Cloudflare runtime types the Worker uses, declared here rather than pulled in whole from
 * @cloudflare/workers-types: the Durable Object base class, its SQLite storage and its namespace (free-reading spec
 * §4). Wrangler resolves `cloudflare:workers` when it bundles; tests never import it.
 */
declare module 'cloudflare:workers' {
  export type SqlStorageValue = string | number | null;
  export type SqlStorage = {
    exec<T extends Record<string, SqlStorageValue>>(query: string, ...bindings: SqlStorageValue[]): { toArray(): T[] };
  };
  export type DurableObjectState = { storage: { sql: SqlStorage } };
  export type DurableObjectId = { toString(): string };
  /** A Durable Object's methods as its stub calls them: each over RPC, each giving a promise. */
  export type DurableObjectStub<T> = {
    [K in keyof T]: T[K] extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>> : never;
  };
  export type DurableObjectNamespace<T> = {
    idFromName(name: string): DurableObjectId;
    get(id: DurableObjectId): DurableObjectStub<T>;
  };
  export abstract class DurableObject<Env = unknown> {
    protected readonly ctx: DurableObjectState;
    protected readonly env: Env;
    constructor(ctx: DurableObjectState, env: Env);
  }
}
