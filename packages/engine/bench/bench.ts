import type { BirthInput } from '../src/envelope/types.ts';
import { createEngine, createEngineWorker } from '../src/worker/client.ts';
import { createDevEngineWorker } from '../src/worker/dev-worker.ts';
import { timeReferenceKernel } from './reference-kernel.ts';

const input: BirthInput = {
  time: { known: true, utc: '1990-12-30T13:49:32Z' },
  lat: 35.68,
  lon: 139.69,
  sex: 'female',
};
const unknownTime = (windowStartUtc: string, windowEndUtc: string): BirthInput => ({
  ...input,
  time: { known: false, windowStartUtc, windowEndUtc },
});
const shippedWorker = new URLSearchParams(location.search).get('worker');
const scope = globalThis as unknown as { __bench: unknown };
try {
  const engine = createEngine(
    shippedWorker === null ? createDevEngineWorker() : createEngineWorker(new URL(shippedWorker, location.href)),
  );
  const referenceMs = timeReferenceKernel();
  const t0 = performance.now();
  await engine.init();
  const t1 = performance.now();
  await engine.chart(input);
  const t2 = performance.now();
  await engine.sensitivity(input);
  const t3 = performance.now();
  await engine.chart(unknownTime('1990-12-29T15:00:00Z', '1990-12-30T15:00:00Z'));
  const t4 = performance.now();
  await engine.chart(unknownTime('1990-12-29T09:00:00Z', '1990-12-30T21:00:00Z'));
  const t5 = performance.now();
  scope.__bench = {
    referenceMs,
    initMs: t1 - t0,
    chartMs: t2 - t1,
    sensitivityMs: t3 - t2,
    window24hMs: t4 - t3,
    window36hMs: t5 - t4,
  };
} catch (error) {
  scope.__bench = { error: error instanceof Error ? error.message : String(error) };
}
