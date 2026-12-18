import { readdirSync, readFileSync, statSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const DIR = new URL('../dist/worker/', import.meta.url);
const TOTAL_GZIP_BUDGET = 2_500_000;
const WASM_GZIP_BUDGET = 200_000;
const JS_GZIP_BUDGET = 131_000;

type Row = { file: string; raw: number; gzip: number; brotli: number; servedAsIs: number };

const rows: Row[] = readdirSync(DIR, { recursive: true })
  .map(String)
  .filter((file) => statSync(new URL(file, DIR)).isFile())
  .map((file) => {
    const raw = readFileSync(new URL(file, DIR));
    const gzip = gzipSync(raw, { level: 9 }).length;
    const brotli = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
    return { file, raw: raw.length, gzip, brotli, servedAsIs: file.endsWith('.se1') ? raw.length : gzip };
  });
const sum = (pick: (r: Row) => number, filter: (r: Row) => boolean = () => true): number =>
  rows.filter(filter).reduce((total, r) => total + pick(r), 0);
const kb = (bytes: number): string => (bytes / 1000).toFixed(1).padStart(9);

console.log(
  `${'file'.padEnd(32)}${'raw KB'.padStart(9)}${'gzip KB'.padStart(9)}${'br KB'.padStart(9)}${'as served*'.padStart(11)}`,
);
for (const r of rows)
  console.log(`${r.file.padEnd(32)}${kb(r.raw)}${kb(r.gzip)}${kb(r.brotli)}${kb(r.servedAsIs).padStart(11)}`);
console.log(
  `${'total'.padEnd(32)}${kb(sum((r) => r.raw))}${kb(sum((r) => r.gzip))}${kb(sum((r) => r.brotli))}${kb(sum((r) => r.servedAsIs)).padStart(11)}`,
);
console.log('* .se1 raw: Cloudflare does not compress application/octet-stream until phase 3 adds a Compression Rule.');

const failures = [
  [sum((r) => r.gzip), TOTAL_GZIP_BUDGET, 'total gzip'],
  [
    sum(
      (r) => r.gzip,
      (r) => r.file.endsWith('.wasm'),
    ),
    WASM_GZIP_BUDGET,
    'Swiss WASM gzip',
  ],
  [
    sum(
      (r) => r.gzip,
      (r) => r.file.endsWith('.js'),
    ),
    JS_GZIP_BUDGET,
    'JavaScript gzip (glue, worker, layers, tyme4ts)',
  ],
].filter(([actual, budget]) => (actual as number) > (budget as number));
for (const [actual, budget, what] of failures) console.error(`OVER BUDGET: ${what} ${actual} bytes > ${budget}`);
if (failures.length > 0) process.exitCode = 1;
