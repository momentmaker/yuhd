/** Builds the engine worker from source through the bundler. For tests and the bench only, never the site. */
export function createDevEngineWorker(): Worker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
}
