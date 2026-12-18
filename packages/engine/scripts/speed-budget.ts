import { cpSync, existsSync, readFileSync } from 'node:fs';
import { type Browser, chromium } from 'playwright';
import { build, preview } from 'vite';

const CONFIG = new URL('../vite.bench.config.ts', import.meta.url).pathname;
const WORKER_DIST = new URL('../dist/worker/', import.meta.url);
const BENCH_WORKER_DIR = new URL('../dist/bench/worker/', import.meta.url);
const WORKER_ENTRY = 'src/worker/worker.ts';
const BUDGET_MS = 1000;
/** A mid-range phone is taken as about 4x slower than the reference desktop (engine spec section 5, R69). */
const PHONE_SLOWDOWN = 4;
/** Median reference-kernel time in Chromium on the reference desktop (Apple M5 Pro), measured 2026-12-18. */
const REFERENCE_KERNEL_MS = 23;
type Timings = {
  referenceMs: number;
  initMs: number;
  chartMs: number;
  sensitivityMs: number;
  window24hMs: number;
  window36hMs: number;
};
type Bench = Timings | { error: string };
const TASKS: readonly [keyof Timings, string][] = [
  ['chartMs', 'first chart'],
  ['sensitivityMs', 'sensitivity'],
  ['window24hMs', '24 h unknown-time chart'],
  ['window36hMs', '36 h unknown-time chart'],
];

function shippedWorkerFile(): string {
  const manifest = new URL('.vite/manifest.json', WORKER_DIST);
  if (!existsSync(manifest)) {
    throw new Error('dist/worker has no build manifest: run pnpm --filter @yuhd/engine build first');
  }
  const entries = JSON.parse(readFileSync(manifest, 'utf8')) as Record<string, { file: string }>;
  const entry = entries[WORKER_ENTRY];
  if (!entry) throw new Error(`dist/worker/.vite/manifest.json has no entry for ${WORKER_ENTRY}`);
  return entry.file;
}

const workerFile = shippedWorkerFile();
await build({ configFile: CONFIG });
cpSync(WORKER_DIST, BENCH_WORKER_DIR, { recursive: true });
const server = await preview({ configFile: CONFIG });
let browser: Browser | undefined;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`http://localhost:4317/?worker=${encodeURIComponent(`worker/${workerFile}`)}`);
  const handle = await page.waitForFunction(() => (globalThis as unknown as { __bench?: Bench }).__bench, null, {
    timeout: 120_000,
  });
  const bench = (await handle.jsonValue()) as Bench;
  if ('error' in bench) {
    console.error(`BENCH FAILED: the shipped worker (dist/worker/${workerFile}) did not run: ${bench.error}`);
    process.exitCode = 1;
  } else {
    const speed = REFERENCE_KERNEL_MS / bench.referenceMs;
    const measured = TASKS.map(([key, label]) => {
      const onReference = bench[key] * speed;
      return { label, ms: bench[key], onReference, estimate: onReference * PHONE_SLOWDOWN };
    });
    console.log(
      `reference kernel ${bench.referenceMs.toFixed(0)} ms here, ${REFERENCE_KERNEL_MS} ms on the reference desktop ` +
        `(this machine runs at ${speed.toFixed(2)}x the reference)`,
    );
    console.log(
      `shipped worker dist/worker/${workerFile}: init ${bench.initMs.toFixed(0)} ms; ${measured
        .map(
          (t) =>
            `${t.label} ${t.ms.toFixed(0)} ms (${t.onReference.toFixed(0)} ms on the reference, phone estimate ${t.estimate.toFixed(0)} ms)`,
        )
        .join(', ')}; budget ${BUDGET_MS} ms on a phone ${PHONE_SLOWDOWN}x slower than the reference desktop`,
    );
    const over = measured.filter((t) => t.estimate > BUDGET_MS);
    if (over.length > 0) {
      console.error(
        `OVER BUDGET: each phone estimate must be at most ${BUDGET_MS} ms (${over.map((t) => t.label).join(', ')})`,
      );
      process.exitCode = 1;
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
