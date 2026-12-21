import {
  createEngine,
  createEngineWorker,
  type EngineClient,
  EngineError,
  type EngineErrorCode,
} from '@yuhd/engine/worker';

export type EngineFactory = () => EngineClient;
export type EngineHandle = {
  /** Runs a job on the shared engine, starting and initializing it on first use. */
  run<T>(job: (engine: EngineClient) => Promise<T>): Promise<T>;
  /** Stops the engine; the next job starts a fresh one. */
  reset(): void;
};

/** Errors about the request itself; the engine stays usable after them. */
const KEEPS_ENGINE: ReadonlySet<EngineErrorCode> = new Set(['invalid-input', 'swiss-error']);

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
      const attempt = start();
      try {
        return await job(await attempt);
      } catch (error) {
        const keepsEngine = error instanceof EngineError && KEEPS_ENGINE.has(error.code);
        // A job that ran on an engine already replaced must not stop its replacement.
        if (!keepsEngine && ready === attempt) reset();
        throw error;
      }
    },
    reset,
  };
}
