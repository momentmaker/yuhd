import { createEngine, createEngineWorker, type EngineClient, EngineError } from '@yuhd/engine/worker';

export type EngineFactory = () => EngineClient;
export type EngineHandle = {
  /** Runs a job on the shared engine, starting and initializing it on first use. */
  run<T>(job: (engine: EngineClient) => Promise<T>): Promise<T>;
  /** Stops the engine; the next job starts a fresh one. */
  reset(): void;
};

/** Errors about the request itself; the engine stays usable after them. */
const KEEPS_ENGINE = new Set(['invalid-input', 'swiss-error']);

export function shippedEngine(): EngineClient {
  return createEngine(createEngineWorker(new URL(__ENGINE_WORKER_URL__, location.href)));
}

export function engineHandle(factory: EngineFactory = shippedEngine): EngineHandle {
  let client: EngineClient | null = null;
  let ready: Promise<EngineClient> | null = null;
  const reset = (): void => {
    client?.terminate();
    client = null;
    ready = null;
  };
  const start = (): Promise<EngineClient> => {
    ready ??= (async () => {
      const engine = factory();
      client = engine;
      await engine.init();
      return engine;
    })();
    return ready;
  };
  return {
    async run(job) {
      try {
        return await job(await start());
      } catch (error) {
        if (!(error instanceof EngineError && KEEPS_ENGINE.has(error.code))) reset();
        throw error;
      }
    },
    reset,
  };
}
