# @yuhd/engine

yuhd's sky engine: Swiss Ephemeris positions, Jyotish, Human Design and BaZi charts, birth-time sensitivity, charts for an unknown birth time, timing, and the closed set of citation IDs a reading may cite. It runs in a module Web Worker. The design is `docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md`. License: AGPL-3.0-only (third-party notices in the repository root).

## The shipped build: `dist/worker`

`pnpm --filter @yuhd/engine build` writes `dist/worker/`. This folder is what the site ships, and it is what `budget:size` and `budget:speed` measure.

| File | What it is |
|---|---|
| `worker-<hash>.js` | The module worker: request handler, the three chart layers, tyme4ts and the Emscripten glue. The build stamps the engine version and the git commit into it (`GITHUB_SHA` in CI, otherwise `git rev-parse HEAD`); every envelope reports both under `engine`. |
| `swisseph-<hash>.wasm` | Swiss Ephemeris 2.10.04 with trimmed exports. The worker checks its SHA-256 before compiling it. |
| `sepl_18-<hash>.se1`, `semo_18-<hash>.se1` | The DE441-based ephemeris files for 1800-2399. The worker checks size and SHA-256 of each. |
| `assets/__vite-browser-external-<hash>.js` | A stub for the glue's Node branch. Browsers never fetch it. |
| `.vite/manifest.json` | The build manifest. `manifest["src/worker/worker.ts"].file` names the worker entry. Read it at deploy time; browsers never fetch it. |

WASM gzip (level 9): 197,697 B of the 200,000 B budget, measured 2026-12-18.

Every asset URL inside the worker is relative to the worker script (Vite `base: './'`), so the folder works under any path, for example `/engine/`.

## Serving it (Phase 3)

1. Copy `dist/worker/` to one static path, for example `/engine/`, keeping its layout.
2. At deploy time, read the worker file name from `.vite/manifest.json` and pass its URL to `createEngineWorker` (below).
3. Serve every file with `Cache-Control: public, max-age=31536000, immutable`. All names carry a content hash, so a new build gets new URLs.
4. Content Security Policy. A worker takes its policy from the headers of its own script response, so a site-wide CSP header needs all three:
   - `worker-src` allows the engine path (for example `'self'`), so the page may start the worker;
   - `script-src` includes `'wasm-unsafe-eval'`, because the worker compiles the WASM bytes with `WebAssembly.compile`;
   - `connect-src` allows the engine path, because the worker fetches the `.wasm` and `.se1` files.
5. Add a Cloudflare Compression Rule for `*.se1` under the engine path. Cloudflare compresses only listed content types, and `.se1` is `application/octet-stream`; without the rule the two files go out raw (about 2.17 MB instead of about 2.03 MB gzip).
6. The engine needs a secure context (HTTPS, or localhost in development): it verifies its files with `crypto.subtle`, which browsers provide only there. Elsewhere `init()` rejects with `wasm-load-failed` or `ephemeris-load-failed` (whichever file check runs first), and the message says a secure context is needed.

## Public API

### `@yuhd/engine/worker` (the page side)

This entry loads no engine code, only the client and the error class, so the page stays small.

- `createEngineWorker(url)` starts the module worker from the shipped worker's URL. The URL is required: this entry names no source worker, so a site bundler never emits one. Tests and the bench use `src/worker/dev-worker.ts`, which builds the worker from source.
- `createEngine(port)` wraps a worker (or any `MessagePort`-like port) and returns an `EngineClient`:
  - `init()`, `chart(input, conventions?)`, `sensitivity(input, conventions?)`, `timing(envelope, asOfUtc, horizonYears?)`, `positions(utc, bodies, zodiac)`, `earth(input, places, conventions?)` (the point each body stood straight above, and the sidereal sign rising at each place). Each resolves to `{ status: 'ok', value }`, or to `{ status: 'stale' }` when a newer request of the same kind was sent before it finished; ignore stale results.
  - Failures reject with `EngineError`, whose `code` is one of `invalid-input` (with `detail.field` naming the field), `wasm-load-failed`, `ephemeris-load-failed`, `swiss-error` or `internal`.
  - If the worker fails to load or throws, every pending request rejects with `wasm-load-failed`, and so does every later one: start a new engine to retry. A reply the page cannot read fails the requests then pending the same way, and the engine stays usable.
  - After such a failure, call `terminate()` on the old client before creating a new one, so the dead worker's memory is released.
  - A request the structured-clone algorithm cannot copy (for example, one holding a function) rejects with `invalid-input` and leaves no pending entry.
  - `terminate()` stops the worker, settles pending requests as stale and makes later requests reject.
- `EngineError`, and the types `EngineErrorCode`, `EngineClient`, `EnginePort`, `Outcome`.

```ts
import { createEngine, createEngineWorker } from '@yuhd/engine/worker';

const engine = createEngine(createEngineWorker(new URL(`/engine/${workerFile}`, location.href)));
await engine.init();
const chart = await engine.chart({
  time: { known: true, utc: '1990-12-30T13:49:32Z' },
  lat: 35.68,
  lon: 139.69,
  sex: 'female',
});
if (chart.status === 'ok') render(chart.value);
```

### `@yuhd/engine/ids`

`enumerateIds(envelopeOrTiming)`, `extractCitations`, `isWellFormedId`, `normalizeId` and `ID_PATTERN`. This entry imports no WASM, so a reading's citations can be checked without loading the engine.

### `@yuhd/engine`

The engine itself, for code that runs it in-process (tests, scripts, the worker): `loadRuntime`, `buildChart`, `computeSensitivity`, `withSensitivity`, `timing`, `enumerateIds`, `createEngine`, `createEngineWorker` and `EngineError`, with the types `Runtime`, `Body`, `Position`, `Zodiac`, `BirthInput`, `ChartEnvelope`, `Conventions`, `ConventionsOverride`, `Warning`, `WarningCode`, `Sensitivity`, `SensitivityEntry`, `TimingReport`, `Contact`, `EngineClient`, `Outcome` and `EngineErrorCode`.

## Notes for writing readings

- **Check citations against both ID sets.** A reading draws on the chart and on the timing report, so accept the union of `enumerateIds(envelope)` and `enumerateIds(timingReport)`.
- **A null `bazi.luck` with sex given has no warning.** For an unknown birth time, luck pillars need a kept month pillar; when a solar term inside the window leaves the month unkept, `luck` is `null` and the only trace is `windowVariation['bz.month']`. The `luck-pillars-omitted` warning means only that sex was not given.
- **For an unknown birth time, quote luck pillars by `startRange`.** Each pillar's `startRange` gives the earliest and latest start across the window. `startAge` has no range: it is the start age at one representative instant, so do not quote it as exact.
- **Two Saturn returns, one event.** `sky:saturn-return:<n>` is tropical and `jy:contact:saturn:saturn` sidereal, so their dates can be weeks or months apart. Say they are one return.
- **Contacts for an unknown birth time are returns only.** The Sun, the Moon, the lagna and its lord need an exact birth time; `contacts` holds only Jupiter or Saturn on its own natal place.
- **Timing gives no Moshier warning.** The chart envelope warns when the birth needs the Moshier ephemeris, but a timing report has no warnings: transits, returns and oppositions after 2399-12-30 UT come from Moshier (within about 2 arcseconds) without saying so.
