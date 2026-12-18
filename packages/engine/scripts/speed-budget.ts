import { cpSync, existsSync, readFileSync } from 'node:fs';
import { type Browser, chromium } from 'playwright';
import { build, preview } from 'vite';

const CONFIG = new URL('../vite.bench.config.ts', import.meta.url).pathname;
const WORKER_DIST = new URL('../dist/worker/', import.meta.url);
const BENCH_WORKER_DIR = new URL('../dist/bench/worker/', import.meta.url);
const WORKER_ENTRY = 'src/worker/worker.ts';
const BUDGET_MS = 1000;
const CPU_SLOWDOWN = 4;
type Timings = { initMs: number; chartMs: number; sensitivityMs: number; window24hMs: number; window36hMs: number };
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
    const measured = TASKS.map(([key, label]) => ({ label, ms: bench[key], scaled: bench[key] * CPU_SLOWDOWN }));
    console.log(
      `shipped worker dist/worker/${workerFile}: init ${bench.initMs.toFixed(0)} ms; ${measured
        .map((t) => `${t.label} ${t.ms.toFixed(0)} ms (x${CPU_SLOWDOWN} estimate ${t.scaled.toFixed(0)} ms)`)
        .join(', ')}; budget ${BUDGET_MS} ms at ${CPU_SLOWDOWN}x slower CPU, estimated by scaling`,
    );
    const over = measured.filter((t) => t.scaled > BUDGET_MS);
    if (over.length > 0) {
      console.error(
        `OVER BUDGET: each scaled estimate must be at most ${BUDGET_MS} ms (${over.map((t) => t.label).join(', ')})`,
      );
      process.exitCode = 1;
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
