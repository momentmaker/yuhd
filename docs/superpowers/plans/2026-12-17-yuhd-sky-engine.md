# yuhd phase 1 sky engine: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `@yuhd/engine` (`packages/engine`): a sky engine that turns a confirmed birth instant (or an unknown-time window), a place and an optional sex into one versioned chart envelope for Jyotish, Human Design and BaZi, with birth-time sensitivity, citation IDs and a `timing` report, running in Node and in a browser Web Worker.

**Architecture:** One position core wraps Swiss Ephemeris compiled to WASM and reads every return flag. Three layers read positions only from that core: Jyotish (our own code), Human Design (vendored natalengine mechanics behind a positions seam) and BaZi (tyme4ts behind a two-clock adapter; its solar-term instants are the one stated exception). On top sit the envelope builder, a generic time scanner (sensitivity and the unknown-time window), timing, pure citation IDs, and a worker with a typed client. The layers are built first on swisseph-wasm 1.1.0 with the DE441 files swapped in; stage 6 replaces only the loader with our own pinned SE 2.10.04 build.

**Tech Stack:** TypeScript 6.0.3 (strict, ESM), Node 26, pnpm 10.18.2 workspaces, Vitest 5.1.2 with a `node` project and a `browser` project (`@vitest/browser-playwright`, headless Chromium and WebKit), Vite 8.4.4, Biome 2.6.11, swisseph-wasm 1.1.0 (prototype only), tyme4ts 1.5.6 plus a `pnpm patch`, lunar-javascript 1.7.9 (tests only), Emscripten `emscripten/emsdk:6.0.3` in Docker, Python 3.12 with uv for the hand-run reference generators (Skyfield 1.55 with JPL DE440, PyJHora 5.0.6).

**Spec:** [`docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md`](../specs/2026-12-17-yuhd-sky-engine-design.md) (approved 2026-12-17). Parent: [`docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`](../specs/2026-12-17-yuhd-v1-overview-design.md). Read the spec before each stage; section numbers below (§n) point into it.

---

## Global Constraints

Every task's requirements implicitly include this section.

- **Branch:** work on a feature branch cut from `main` after the phase 2 branch merges (or from `phase-2-home` if the user says so). Never commit to `main` directly. Never push without the user asking.
- **Node 26, pnpm 10.18.2, TypeScript strict, ESM only.** The workspace already exists: root `package.json` (scripts `build`, `check`, `test`, `lint`), `pnpm-workspace.yaml` (`apps/*`, `packages/*`), `biome.json`. Do not add another lint or format tool.
- **TDD:** every code task writes the failing test first, runs it red, writes the minimal code, runs it green. Never disable or skip a test to get green.
- **Every commit compiles and passes:** before each commit run `pnpm lint`, `pnpm --filter @yuhd/engine check` and `pnpm --filter @yuhd/engine test` (both Vitest projects). If WebKit or Chromium is missing, run `pnpm --filter @yuhd/engine exec playwright install chromium webkit` once.
- **Commit messages:** conventional style as in the repo (`feat(engine): ...`, `test(engine): ...`, `chore(engine): ...`), body says why, last line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never put backticks inside `git commit -m` (this shell substitutes them). Never use `--no-verify`.
- **Naming:** kebab-case file names. Explicit return types on every exported function. No `TODO` without an issue number. American English in code, tests, docs and messages. No comments that restate code.
- **Relative imports carry the `.ts` extension** (`import { norm360 } from './angles.ts'`). With `allowImportingTsExtensions` and `erasableSyntaxOnly` this lets Node 26 run the engine's scripts directly (`node scripts/x.ts`) and lets Vite bundle the same files. No `enum`, no `namespace`, no constructor parameter properties in our code.
- **`research-local/` is git-excluded and must never be committed** (`.git/info/exclude` already lists it). Generators may read it; fixtures written from it follow §13: only people who have died and whose published chart is the reference keep a name (Gandhi, Ra Uru Hu, the published BaZi charts). Everyone else, living or dead, becomes a bare instant and place under a fixture ID. Never commit a Jovian PDF; commit only gate.line values and the chart's GMT line.
- **Golden expectations come only from independent references** (§13): DE440 via Skyfield, PyJHora 5.0.6 with recorded settings, Jovian Archive charts, published BaZi charts with a cited source, lunar-javascript 1.7.9. The old oracle supplies inputs only, never expected values.
- **Fixtures record their generator and settings** in a `meta` block. Generated JSON is excluded from Biome (Task 6 adds the exclusion).
- **Versions are exact** (no `^`): `swisseph-wasm 1.1.0`, `tyme4ts 1.5.6`, `lunar-javascript 1.7.9`, `typescript 6.0.3`, `vitest 5.1.2`, `@vitest/browser-playwright 5.1.2`, `playwright 1.66.0`, `vite 8.4.4`, `@types/node 26.6.12`.
- **Swiss Ephemeris (§4):** flags `SEFLG_SWIEPH | SEFLG_SPEED`, plus `SEFLG_SIDEREAL` for sidereal values. Sidereal values come only from the sidereal flag or `swe_get_ayanamsa_ex_ut`, never tropical minus `swe_get_ayanamsa_ut`. `swe_set_sid_mode` is set before every sidereal call. A Moshier bit inside 1800-01-01..2399-12-31 throws `ephemeris-load-failed`; outside it sets `source: 'moshier'` and the envelope warns `moshier-ephemeris`. Inputs before 1972 are UT1 (`swe_utc_to_jd` does this).
- **Ephemeris files (§4.2):** `sepl_18.se1` 864,591 bytes, SHA-256 `9f057b316b1890a7f9340d0bf92db96edbab4939dbcc54762b62f6a70a059eb0`; `semo_18.se1` 1,304,771 bytes, SHA-256 `1ca07bd67c24374d77226180c20a4f9996cba013697894810518e7eb582ca4f7`; both from tag `v2.10.04` of `aloistr/swisseph`.
- **Conventions (§6, §9):** Jyotish Lahiri, mean node, sidereal `houses_ex` ascendant, whole-sign houses, Parashara D9/D10, dasha year 365.256364 days. HD true node, design arc 88°. BaZi day rollover 23:00, Default 起运 provider, year/month/起运 on the UTC+8 term clock, day/hour on true solar time. Balance method `yuhd-simple-1`. Unknown-time keep share 0.9.
- **Budgets (§5):** total worker download ≤ 2,500,000 bytes gzip (KB = 1,000 bytes, as the spec's table adds up). First chart ≤ 1 s after `init()` and sensitivity ≤ 1 s after that, Chromium at 4× CPU throttling.
- **Dev servers:** never let a budget or harness server reuse port 3000 (a sibling project often holds it). The speed harness uses port 4317 with `strictPort`.

## Review Focus

Input classes the spec implies but does not test. Each line has its test added to the owning task.

1. **A birth in the first ~88 days of 1800** (birth inside the DE441 range, design moment before it): the chart builds with a `moshier-ephemeris` warning; it must not throw `ephemeris-load-failed`. Test in Task 27.
2. **A date before the Gregorian reform (1582 or earlier):** rejected with `invalid-input` naming `time.utc`, never turned into a BaZi day pillar (tyme4ts reads pre-1582-10-15 dates as Julian-calendar dates while Swiss and `Date` are proleptic Gregorian). Tests in Task 2 and Task 24.
3. **Births near the date line** (Suva 178.44°E and Apia 171.76°W at the same UTC instant): each day pillar follows its own solar date, so the two are one step apart in the sixty cycle. Test in Task 19.
4. **High latitudes** (Longyearbyen 78.22°N, 89.99°N, 70°S): the chart builds with a finite ascendant and the `high-latitude` warning. Test in Task 27.
5. **Very short and maximal unknown-time windows** (5 minutes, exactly 36 hours) and a zero-length window: the 36-hour window is accepted, the zero-length window is rejected with `invalid-input`, and every varying fact's shares sum to 1. Tests in Task 24 (window limits), Task 25 (synthetic sweeps) and Task 26 (real charts).

---

## File structure

```
.gitattributes                         binary handling for .se1 and .wasm
.github/workflows/engine.yml           typecheck + lint, node tests, browser tests, budgets
.github/workflows/wasm-repro.yml       rebuild WASM in Docker, compare SHA-256 (wasm/ changes + weekly)
THIRD_PARTY_NOTICES.md                 every third-party component and license (§14)
biome.json                             + exclude generated fixtures
patches/tyme4ts@1.5.6.patch            getTerm() fix (tyme4ts #46), written by pnpm patch-commit
tools/references/                      hand-run Python generators; outputs are committed fixtures
  pyproject.toml, requirements.lock    pinned with hashes (uv)
  common.py                            paths, fixture writer, UTC parsing
  sanitize_inputs.py                   oracle inputs -> test/fixtures/inputs.json (names stripped)
  positions.py                         DE440 positions, delta T, true node, design instants
  solar_terms.py                       DE440 solar-term instants 1800-2050
  pyjhora_reference.py                 PyJHora end-to-end Jyotish reference
  pyjhora_tables.py                    PyJHora dignity tables
packages/engine/
  package.json, tsconfig.json, vitest.config.ts
  vite.worker.config.ts, vite.bench.config.ts       (stage 6)
  ephe/          sepl_18.se1, semo_18.se1, SHA256SUMS
  wasm/          Dockerfile, build.sh, verify-sources.sh, exported-functions.json,
                 swisseph/ (vendored SE 2.10.04 C), swisseph.mjs, swisseph.wasm, SHA256SUMS   (stage 6)
  scripts/       pick-jovian-targets.ts, size-budget.ts, speed-budget.ts
  bench/         index.html, bench.ts                                                       (stage 6)
  src/
    index.ts                 public API
    env.d.ts                 build-time constant declaration
    core/   angles.ts errors.ts time.ts types.ts swiss-constants.ts ephemeris-files.ts
            swisseph-wasm-backend.ts (stages 1-5) own-backend.ts wasm-sha256.ts (stage 6)
            position-core.ts runtime.ts
    hd/     types.ts vendor/mechanics.ts vendor/incarnation-crosses.ts derive.ts human-design.ts
    jyotish/ tables.ts placements.ts dignity.ts vimshottari.ts jyotish.ts
    bazi/   names.ts clocks.ts tyme.ts pillars.ts luck.ts balance.ts bazi.ts
    envelope/ types.ts conventions.ts input.ts envelope.ts window-facts.ts windowed.ts
    sensitivity/ scanner.ts probes.ts sensitivity.ts window.ts
    timing/ types.ts changes.ts timing.ts
    ids/    vocab.ts grammar.ts enumerate.ts index.ts        (imports no WASM; type-only imports outside ids/)
    worker/ protocol.ts handler.ts worker.ts client.ts
  test/
    helpers/ runtime.ts crossing.ts
    fixtures/ inputs.json de440-reference.json de440-solar-terms.json pyjhora-reference.json
              pyjhora-tables.json hd-jovian.json bazi-published.json
    types/  lunar-javascript.d.ts
    core/ hd/ jyotish/ bazi/ envelope/ ids/ sensitivity/ timing/ worker/ golden/
```

## How every task runs

- Node project only (fast loop while red/green): `pnpm --filter @yuhd/engine exec vitest run --project node <file>`
- Full suite (before every commit): `pnpm --filter @yuhd/engine test` (node, Chromium, WebKit)
- Typecheck: `pnpm --filter @yuhd/engine check`
- Lint and format: `pnpm lint` (fix with `pnpm exec biome check --write .`)

---

## Stage 1: Scaffold and position core

**Goal:** `packages/engine` exists with both Vitest projects and CI; a position core on swisseph-wasm 1.1.0 with the DE441 files reads every return flag; golden position, delta T and node fixtures pass.
**Success Criteria:** `pnpm --filter @yuhd/engine test` green in Node, Chromium and WebKit; DE440 positions within 0.05″ (planets) and 0.1″ (Moon); delta T within 1 s for 1800–2026; true node within 15″; mean node within 20″ of Meeus; 1750 gives Moshier with no error; a missing file in range throws.
**Tests:** `test/core/*.test.ts`, `test/golden/positions.test.ts`.
**Status:** Complete

### Task 1: Scaffold `@yuhd/engine` with both Vitest projects and CI

**Files:**
- Create: `packages/engine/package.json`, `packages/engine/tsconfig.json`, `packages/engine/vitest.config.ts`, `packages/engine/src/env.d.ts`
- Create: `packages/engine/src/core/angles.ts`, `packages/engine/test/core/angles.test.ts`
- Create: `.github/workflows/engine.yml`, `.gitattributes`, `THIRD_PARTY_NOTICES.md`

**Interfaces:**
- Produces: `norm360(deg: number): number` (result in [0, 360)); `angularDifference(a: number, b: number): number` (a − b in (−180, 180]); `arcseconds(deg: number): number`.

- [ ] **Step 1: Create the package manifest**

`packages/engine/package.json`:

```json
{
  "name": "@yuhd/engine",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "license": "AGPL-3.0-only",
  "exports": {
    ".": "./src/index.ts",
    "./ids": "./src/ids/index.ts"
  },
  "scripts": {
    "check": "tsc --noEmit",
    "test": "vitest run",
    "test:node": "vitest run --project node",
    "test:browser": "vitest run --project \"browser*\""
  },
  "devDependencies": {
    "@types/node": "26.6.12",
    "@vitest/browser-playwright": "5.1.2",
    "playwright": "1.66.0",
    "typescript": "6.0.3",
    "vite": "8.4.4",
    "vitest": "5.1.2"
  }
}
```

`packages/engine/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2023", "DOM", "DOM.Iterable"],
    "types": ["node", "vite/client"],
    "strict": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "isolatedModules": true,
    "erasableSyntaxOnly": true,
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src", "test", "scripts", "bench", "*.config.ts"]
}
```

`packages/engine/src/env.d.ts`:

```ts
declare const __YUHD_ENGINE_COMMIT__: string;
```

`packages/engine/vitest.config.ts`:

```ts
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const include = ['test/**/*.test.ts'];

export default defineConfig({
  define: { __YUHD_ENGINE_COMMIT__: JSON.stringify('test') },
  test: {
    testTimeout: 120_000,
    projects: [
      { extends: true, test: { name: 'node', environment: 'node', include } },
      {
        extends: true,
        test: {
          name: 'browser',
          include,
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'webkit' }],
          },
        },
      },
    ],
  },
});
```

- [ ] **Step 2: Install and fetch the browsers**

Run: `pnpm install && pnpm --filter @yuhd/engine exec playwright install chromium webkit`
Expected: install succeeds; `pnpm-lock.yaml` gains the engine importer.

- [ ] **Step 3: Write the failing test**

`packages/engine/test/core/angles.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds, norm360 } from '../../src/core/angles.ts';

describe('norm360', () => {
  it('wraps negative angles into [0, 360)', () => {
    expect(norm360(-30)).toBe(330);
  });

  it('maps 360 to 0', () => {
    expect(norm360(360)).toBe(0);
  });
});

describe('angularDifference', () => {
  it('takes the short way forward across 0°', () => {
    expect(angularDifference(1, 359)).toBeCloseTo(2, 12);
  });

  it('is negative when the first angle is behind', () => {
    expect(angularDifference(359, 1)).toBeCloseTo(-2, 12);
  });
});

describe('arcseconds', () => {
  it('converts degrees to arcseconds', () => {
    expect(arcseconds(0.5)).toBe(1800);
  });
});
```

- [ ] **Step 4: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/core/angles.test.ts`
Expected: FAIL, cannot resolve `../../src/core/angles.ts`.

- [ ] **Step 5: Implement**

`packages/engine/src/core/angles.ts`:

```ts
export function norm360(deg: number): number {
  const x = deg % 360;
  return x < 0 ? x + 360 : x;
}

export function angularDifference(a: number, b: number): number {
  const d = norm360(a - b);
  return d > 180 ? d - 360 : d;
}

export function arcseconds(deg: number): number {
  return deg * 3600;
}
```

- [ ] **Step 6: Run all three projects green**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS in `node`, `browser (chromium)`, `browser (webkit)`.

- [ ] **Step 7: Add CI, attributes and the notices file**

`.gitattributes`:

```
*.se1 binary
*.wasm binary
```

`.github/workflows/engine.yml`:

```yaml
name: engine
on:
  push:
    branches: [main]
  pull_request:
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm --filter @yuhd/engine check
  test-node:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @yuhd/engine test:node
  test-browser:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @yuhd/engine exec playwright install --with-deps chromium webkit
      - run: pnpm --filter @yuhd/engine test:browser
```

`THIRD_PARTY_NOTICES.md` (later tasks append rows; keep the table in §14 order):

```markdown
# Third-party notices

yuhd is AGPL-3.0. It includes or uses the components below.

| Component | License | How yuhd uses it |
|---|---|---|
| Swiss Ephemeris 2.10.04 C sources and DE441 `.se1` files (Astrodienst AG) | AGPL-3.0 (Astrodienst dual license) | `.se1` files shipped in `packages/engine/ephe/`; C sources vendored and built in stage 6. Astrodienst forbids using the authors' names in promotion. |
| JPL DE440, Skyfield | public domain, MIT | Offline fixture generation only (`tools/references/`) |
```

- [ ] **Step 8: Lint, typecheck, commit**

Run: `pnpm lint && pnpm --filter @yuhd/engine check && pnpm --filter @yuhd/engine test`
Expected: all green.

```bash
git add packages/engine .github/workflows/engine.yml .gitattributes THIRD_PARTY_NOTICES.md pnpm-lock.yaml
git commit -m "chore(engine): scaffold @yuhd/engine with node and browser test projects" -m "Every engine test runs in Node and in headless Chromium and WebKit (WebKit stands in for iOS Safari), so browser-only failures show up before the site uses the engine. CI runs typecheck, lint and both projects." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Engine errors and UTC input parsing

**Files:**
- Create: `packages/engine/src/core/errors.ts`, `packages/engine/src/core/time.ts`
- Test: `packages/engine/test/core/time.test.ts`

**Interfaces:**
- Produces:
  - `type EngineErrorCode = 'invalid-input' | 'wasm-load-failed' | 'ephemeris-load-failed' | 'swiss-error' | 'internal'`
  - `class EngineError extends Error { readonly code: EngineErrorCode; readonly detail: unknown }` with `constructor(code, message, detail?)`
  - `type UtcParts = { year: number; month: number; day: number; hour: number; minute: number; second: number }`
  - `type Moment = { jdUt: number; unixMs: number }` (the same instant on both scales; `unixMs` is in the input's scale, UT1 before 1972)
  - `parseUtc(iso: string, field: string): UtcParts` (throws `invalid-input` with `detail.field`)
  - `unixMsOf(parts: UtcParts): number`, `shiftMoment(m: Moment, seconds: number): Moment`, `momentFromJd(anchor: Moment, jdUt: number): Moment`, `isoFromUnixMs(ms: number): string`
  - constants `MIN_YEAR = 1583`, `MAX_YEAR = 2999`, `UNIX_EPOCH_JD = 2440587.5`

- [ ] **Step 1: Write the failing test**

`packages/engine/test/core/time.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EngineError } from '../../src/core/errors.ts';
import { isoFromUnixMs, momentFromJd, parseUtc, shiftMoment, unixMsOf } from '../../src/core/time.ts';

function fieldOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof EngineError && error.code === 'invalid-input') {
      return (error.detail as { field?: string }).field;
    }
    throw error;
  }
  return undefined;
}

describe('parseUtc', () => {
  it('reads an ISO 8601 UTC time into parts', () => {
    expect(parseUtc('1990-12-30T13:49:32Z', 'time.utc')).toEqual({
      year: 1990, month: 12, day: 30, hour: 13, minute: 49, second: 32,
    });
  });

  it('keeps milliseconds as a fractional second', () => {
    expect(parseUtc('2000-01-01T00:00:00.250Z', 'time.utc').second).toBe(0.25);
  });

  it('rejects a time without the Z suffix and names the field', () => {
    expect(fieldOf(() => parseUtc('1990-12-30T13:49:32', 'time.utc'))).toBe('time.utc');
  });

  it('rejects a date that does not exist', () => {
    expect(fieldOf(() => parseUtc('2023-02-30T12:00:00Z', 'time.utc'))).toBe('time.utc');
  });

  it('rejects a leap second, which Date cannot represent', () => {
    expect(fieldOf(() => parseUtc('2016-12-31T23:59:60Z', 'time.utc'))).toBe('time.utc');
  });

  it('rejects dates before the Gregorian reform', () => {
    expect(fieldOf(() => parseUtc('1582-10-20T12:00:00Z', 'time.utc'))).toBe('time.utc');
  });

  it('rejects years after 2999', () => {
    expect(fieldOf(() => parseUtc('3000-01-01T00:00:00Z', 'time.utc'))).toBe('time.utc');
  });
});

describe('moments', () => {
  it('turns parts into Unix milliseconds', () => {
    expect(unixMsOf(parseUtc('1970-01-01T00:00:01.5Z', 't'))).toBe(1500);
  });

  it('shifts both scales together', () => {
    expect(shiftMoment({ jdUt: 2451545, unixMs: 0 }, 86_400)).toEqual({ jdUt: 2451546, unixMs: 86_400_000 });
  });

  it('maps a Julian day onto the anchor scale', () => {
    const anchor = { jdUt: 2451545, unixMs: 946_728_000_000 };
    expect(momentFromJd(anchor, 2451545.5).unixMs).toBe(946_771_200_000);
  });

  it('formats milliseconds as ISO UTC', () => {
    expect(isoFromUnixMs(946_728_000_000)).toBe('2000-01-01T12:00:00.000Z');
  });
});
```

- [ ] **Step 2: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/core/time.test.ts`
Expected: FAIL, cannot resolve `errors.ts`.

- [ ] **Step 3: Implement**

`packages/engine/src/core/errors.ts`:

```ts
export type EngineErrorCode = 'invalid-input' | 'wasm-load-failed' | 'ephemeris-load-failed' | 'swiss-error' | 'internal';

export class EngineError extends Error {
  readonly code: EngineErrorCode;
  readonly detail: unknown;

  constructor(code: EngineErrorCode, message: string, detail?: unknown) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.detail = detail;
  }
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
```

`packages/engine/src/core/time.ts`:

```ts
import { EngineError } from './errors.ts';

export type UtcParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };
export type Moment = { jdUt: number; unixMs: number };

export const MIN_YEAR = 1583;
export const MAX_YEAR = 2999;
export const UNIX_EPOCH_JD = 2440587.5;
const MS_PER_DAY = 86_400_000;
const ISO_UTC = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d{1,3})?)Z$/;

function invalid(field: string, message: string): EngineError {
  return new EngineError('invalid-input', `${field}: ${message}`, { field });
}

export function unixMsOf(parts: UtcParts): number {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, 0) + Math.round(parts.second * 1000);
}

export function parseUtc(iso: string, field: string): UtcParts {
  const match = ISO_UTC.exec(iso);
  if (!match) throw invalid(field, `expected an ISO 8601 UTC time such as 1990-12-30T13:49:32Z, got "${iso}"`);
  const [year, month, day, hour, minute] = [match[1], match[2], match[3], match[4], match[5]].map(Number);
  const second = Number(match[6]);
  if (year < MIN_YEAR || year > MAX_YEAR) throw invalid(field, `year must be between ${MIN_YEAR} and ${MAX_YEAR}`);
  const parts = { year, month, day, hour, minute, second };
  const check = new Date(Date.UTC(year, month - 1, day));
  const realDate = check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  if (!realDate || hour > 23 || minute > 59 || second >= 60) throw invalid(field, `"${iso}" is not a real date and time`);
  return parts;
}

export function shiftMoment(moment: Moment, seconds: number): Moment {
  return { jdUt: moment.jdUt + seconds / 86_400, unixMs: moment.unixMs + seconds * 1000 };
}

export function momentFromJd(anchor: Moment, jdUt: number): Moment {
  return { jdUt, unixMs: anchor.unixMs + (jdUt - anchor.jdUt) * MS_PER_DAY };
}

export function isoFromUnixMs(ms: number): string {
  return new Date(Math.round(ms)).toISOString();
}
```

- [ ] **Step 4: Run green, then the full suite**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/core/time.test.ts && pnpm --filter @yuhd/engine test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/engine/src/core/errors.ts packages/engine/src/core/time.ts packages/engine/test/core/time.test.ts
git commit -m "feat(engine): typed engine errors and strict UTC input parsing" -m "Bad instants fail fast with invalid-input and the offending field. Years before 1583 are refused because tyme4ts reads them on the Julian calendar while Swiss and Date use the Gregorian one." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: DE441 ephemeris files and a verified loader

**Files:**
- Create: `packages/engine/ephe/sepl_18.se1`, `packages/engine/ephe/semo_18.se1`, `packages/engine/ephe/SHA256SUMS`
- Create: `packages/engine/src/core/ephemeris-files.ts`
- Test: `packages/engine/test/core/ephemeris-files.test.ts`

**Interfaces:**
- Consumes: `EngineError` (Task 2).
- Produces:
  - `type EphemerisFileName = 'sepl_18.se1' | 'semo_18.se1'`
  - `type EphemerisFileSpec = { file: EphemerisFileName; bytes: number; sha256: string }`, `EPHEMERIS_FILES: readonly EphemerisFileSpec[]`
  - `type LoadedEphemerisFile = EphemerisFileSpec & { header: string; data: Uint8Array }`
  - `type FileFetcher = (url: URL) => Promise<Uint8Array>`, `defaultFetcher: FileFetcher` (Node `file:` URLs via `node:fs/promises`, otherwise `fetch`)
  - `sha256Hex(data: Uint8Array): Promise<string>`, `readHeader(data: Uint8Array): string`
  - `verifyEphemerisFile(spec: EphemerisFileSpec, data: Uint8Array): Promise<LoadedEphemerisFile>`
  - `loadEphemerisFiles(fetchFile?: FileFetcher): Promise<LoadedEphemerisFile[]>`

- [ ] **Step 1: Download the files from the tag and record their hashes**

```bash
mkdir -p packages/engine/ephe
curl -fsSLo packages/engine/ephe/sepl_18.se1 https://raw.githubusercontent.com/aloistr/swisseph/v2.10.04/ephe/sepl_18.se1
curl -fsSLo packages/engine/ephe/semo_18.se1 https://raw.githubusercontent.com/aloistr/swisseph/v2.10.04/ephe/semo_18.se1
(cd packages/engine/ephe && shasum -a 256 sepl_18.se1 semo_18.se1 > SHA256SUMS && cat SHA256SUMS)
```

Expected: the two hashes in Global Constraints, sizes 864,591 and 1,304,771 bytes. If either differs, stop and tell the user.

- [ ] **Step 2: Write the failing test**

`packages/engine/test/core/ephemeris-files.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  EPHEMERIS_FILES,
  defaultFetcher,
  loadEphemerisFiles,
  verifyEphemerisFile,
} from '../../src/core/ephemeris-files.ts';
import { EngineError } from '../../src/core/errors.ts';

describe('ephemeris files', () => {
  it('loads both DE441 files and reads their headers', async () => {
    const files = await loadEphemerisFiles();
    expect(files.map((f) => f.file)).toEqual(['sepl_18.se1', 'semo_18.se1']);
    for (const file of files) expect(file.header).toContain('based on JPL Ephemeris DE441');
  });

  it('rejects a file whose bytes were changed', async () => {
    const spec = EPHEMERIS_FILES[0];
    const url = new URL(`../../ephe/${spec.file}`, import.meta.url);
    const data = new Uint8Array(await defaultFetcher(url));
    data[1000] ^= 0xff;
    await expect(verifyEphemerisFile(spec, data)).rejects.toMatchObject({ code: 'ephemeris-load-failed' });
  });

  it('rejects a truncated file', async () => {
    const spec = EPHEMERIS_FILES[1];
    await expect(verifyEphemerisFile(spec, new Uint8Array(10))).rejects.toBeInstanceOf(EngineError);
  });
});
```

- [ ] **Step 3: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/core/ephemeris-files.test.ts`
Expected: FAIL, cannot resolve `ephemeris-files.ts`.

- [ ] **Step 4: Implement**

`packages/engine/src/core/ephemeris-files.ts`:

```ts
import { EngineError, messageOf } from './errors.ts';

export type EphemerisFileName = 'sepl_18.se1' | 'semo_18.se1';
export type EphemerisFileSpec = { file: EphemerisFileName; bytes: number; sha256: string };
export type LoadedEphemerisFile = EphemerisFileSpec & { header: string; data: Uint8Array };
export type FileFetcher = (url: URL) => Promise<Uint8Array>;

export const EPHEMERIS_FILES: readonly EphemerisFileSpec[] = [
  { file: 'sepl_18.se1', bytes: 864_591, sha256: '9f057b316b1890a7f9340d0bf92db96edbab4939dbcc54762b62f6a70a059eb0' },
  { file: 'semo_18.se1', bytes: 1_304_771, sha256: '1ca07bd67c24374d77226180c20a4f9996cba013697894810518e7eb582ca4f7' },
];

const EPHEMERIS_URLS: Record<EphemerisFileName, URL> = {
  'sepl_18.se1': new URL('../../ephe/sepl_18.se1', import.meta.url),
  'semo_18.se1': new URL('../../ephe/semo_18.se1', import.meta.url),
};

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function readHeader(data: Uint8Array): string {
  const text = new TextDecoder('latin1').decode(data.subarray(0, 512));
  return text.split('\r\n')[2] ?? '';
}

export async function verifyEphemerisFile(spec: EphemerisFileSpec, data: Uint8Array): Promise<LoadedEphemerisFile> {
  const actual = await sha256Hex(data);
  if (data.byteLength !== spec.bytes || actual !== spec.sha256) {
    throw new EngineError(
      'ephemeris-load-failed',
      `${spec.file}: expected ${spec.bytes} bytes with SHA-256 ${spec.sha256}, got ${data.byteLength} bytes with ${actual}`,
    );
  }
  return { ...spec, header: readHeader(data), data };
}

export async function defaultFetcher(url: URL): Promise<Uint8Array> {
  if (url.protocol === 'file:') {
    const { readFile } = await import(/* @vite-ignore */ 'node:fs/promises');
    return new Uint8Array(await readFile(url));
  }
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new EngineError('ephemeris-load-failed', `${url.href}: ${messageOf(error)}`);
  }
  if (!response.ok) throw new EngineError('ephemeris-load-failed', `${url.href}: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function loadEphemerisFiles(fetchFile: FileFetcher = defaultFetcher): Promise<LoadedEphemerisFile[]> {
  return Promise.all(
    EPHEMERIS_FILES.map(async (spec) => verifyEphemerisFile(spec, await fetchFile(EPHEMERIS_URLS[spec.file]))),
  );
}
```

- [ ] **Step 5: Run green in all projects**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS (the browser projects fetch the files through Vite).

- [ ] **Step 6: Commit**

```bash
git add packages/engine/ephe packages/engine/src/core/ephemeris-files.ts packages/engine/test/core/ephemeris-files.test.ts
git commit -m "feat(engine): ship the DE441 ephemeris files with SHA-256 verification" -m "The two .se1 files from Swiss Ephemeris v2.10.04 are committed so a clone builds with no network. Every load checks size and SHA-256, so a server answering with the wrong bytes fails loudly instead of degrading positions." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Swiss backend on swisseph-wasm 1.1.0 and the position core

**Files:**
- Create: `packages/engine/src/core/types.ts`, `packages/engine/src/core/swiss-constants.ts`, `packages/engine/src/core/swisseph-wasm-backend.ts`, `packages/engine/src/core/position-core.ts`, `packages/engine/src/core/runtime.ts`
- Create: `packages/engine/test/helpers/runtime.ts`, `packages/engine/test/helpers/errors.ts`
- Test: `packages/engine/test/core/position-core.test.ts`
- Modify: `packages/engine/package.json` (dependency `swisseph-wasm` 1.1.0)

**Interfaces:**
- Consumes: `EngineError`, `messageOf` (Task 2); `UtcParts`, `Moment` (Task 2); `LoadedEphemerisFile`, `FileFetcher`, `defaultFetcher`, `loadEphemerisFiles` (Task 3); `norm360` (Task 1).
- Produces (`core/types.ts`):
  - `type Body = 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto' | 'mean-node' | 'true-node'`
  - `type Ayanamsa = 'lahiri' | 'true-citra' | 'raman' | 'krishnamurti' | 'true-pushya'`
  - `type Zodiac = { kind: 'tropical' } | { kind: 'sidereal'; ayanamsa: Ayanamsa }`, `TROPICAL: Zodiac`
  - `type Position = { lon: number; lat: number; speed: number; source: 'swiss' | 'moshier' }`
  - `interface PositionCore` exactly as §4.4 (`swissVersion`, `toJulian`, `deltaTSeconds`, `position`, `ayanamsa`, `ascendant`, `sunCrossing`, `siderealTimeHours`, `equationOfTimeMinutes`)
  - `interface SwissBackend` (the narrow Swiss surface the core wraps; see code)
  - `type SwissInfo = { version: string; wasmSha256: string; ephemeris: { file: string; header: string; sha256: string }[] }`, `type Runtime = { core: PositionCore; swiss: SwissInfo }`
- Produces (other files): `createSwissephWasmBackend(fetchFile: FileFetcher): Promise<SwissBackend>`; `createPositionCore(backend: SwissBackend, files: readonly LoadedEphemerisFile[]): PositionCore`; `isFullPrecision(jdUt: number): boolean`; `loadRuntime(options?: RuntimeOptions): Promise<Runtime>` with `RuntimeOptions = { fetchFile?: FileFetcher; backend?: (fetchFile: FileFetcher) => Promise<SwissBackend> }`; test helper `sharedRuntime(): Promise<Runtime>`.

- [ ] **Step 1: Add the prototype dependency**

Run: `pnpm --filter @yuhd/engine add -E swisseph-wasm@1.1.0`
Expected: `"swisseph-wasm": "1.1.0"` under `dependencies`.

- [ ] **Step 2: Write the failing test**

`packages/engine/test/helpers/runtime.ts`:

```ts
import { loadRuntime } from '../../src/core/runtime.ts';
import type { Runtime } from '../../src/core/types.ts';

let shared: Promise<Runtime> | undefined;

export function sharedRuntime(): Promise<Runtime> {
  shared ??= loadRuntime();
  return shared;
}
```

`packages/engine/test/helpers/errors.ts`:

```ts
import { EngineError } from '../../src/core/errors.ts';

export function errorCodeOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof EngineError) return error.code;
    throw error;
  }
  return undefined;
}

export function errorFieldOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof EngineError) return (error.detail as { field?: string } | undefined)?.field;
    throw error;
  }
  return undefined;
}
```

`packages/engine/test/core/position-core.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { defaultFetcher } from '../../src/core/ephemeris-files.ts';
import { createPositionCore } from '../../src/core/position-core.ts';
import { createSwissephWasmBackend } from '../../src/core/swisseph-wasm-backend.ts';
import { TROPICAL } from '../../src/core/types.ts';
import { errorCodeOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core, swiss } = await sharedRuntime();
const J2000 = 2451545.0;

describe('position core on swisseph-wasm 1.1.0 with DE441 files', () => {
  it('reports the bundled Swiss Ephemeris version', () => {
    expect(core.swissVersion()).toBe('2.10.03');
  });

  it('records both DE441 files in its metadata', () => {
    expect(swiss.ephemeris.map((e) => e.file)).toEqual(['sepl_18.se1', 'semo_18.se1']);
  });

  it('converts UTC to UT and TT Julian days', () => {
    const { jdUt, jdTt } = core.toJulian({ year: 2000, month: 1, day: 1, hour: 12, minute: 0, second: 0 });
    expect(Math.abs(jdUt - J2000) * 86_400).toBeLessThan(1);
    expect((jdTt - jdUt) * 86_400).toBeCloseTo(63.8, 0);
  });

  it('returns delta T in seconds', () => {
    expect(core.deltaTSeconds(J2000)).toBeCloseTo(63.8, 0);
  });

  it('places the apparent Sun near 280.37° at J2000 from the Swiss files', () => {
    const sun = core.position(J2000, 'sun', TROPICAL);
    expect(sun.lon).toBeCloseTo(280.37, 2);
    expect(sun.source).toBe('swiss');
    expect(sun.speed).toBeGreaterThan(0.9);
  });

  it('falls back to Moshier with a flag for 1750, outside the files', () => {
    const jd1750 = core.toJulian({ year: 1750, month: 6, day: 1, hour: 0, minute: 0, second: 0 }).jdUt;
    expect(core.position(jd1750, 'moon', TROPICAL).source).toBe('moshier');
  });

  it('uses the files at both ends of the full-precision range', () => {
    const first = core.toJulian({ year: 1800, month: 1, day: 1, hour: 0, minute: 0, second: 0 }).jdUt;
    const last = core.toJulian({ year: 2399, month: 12, day: 31, hour: 23, minute: 59, second: 0 }).jdUt;
    expect(core.position(first, 'moon', TROPICAL).source).toBe('swiss');
    expect(core.position(last, 'moon', TROPICAL).source).toBe('swiss');
  });

  it('refuses a silent Moshier fallback inside 1800-2399 when a file is missing', async () => {
    const bare = createPositionCore(await createSwissephWasmBackend(defaultFetcher), []);
    expect(errorCodeOf(() => bare.position(J2000, 'moon', TROPICAL))).toBe('ephemeris-load-failed');
  });

  it('rejects a date Swiss cannot convert', () => {
    const feb30 = { year: 2023, month: 2, day: 30, hour: 0, minute: 0, second: 0 };
    expect(errorCodeOf(() => core.toJulian(feb30))).toBe('invalid-input');
  });
});
```

- [ ] **Step 3: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/core/position-core.test.ts`
Expected: FAIL, cannot resolve `runtime.ts`.

- [ ] **Step 4: Implement the types and constants**

`packages/engine/src/core/types.ts`:

```ts
import type { UtcParts } from './time.ts';

export type Body =
  | 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto'
  | 'mean-node' | 'true-node';
export type Ayanamsa = 'lahiri' | 'true-citra' | 'raman' | 'krishnamurti' | 'true-pushya';
export type Zodiac = { kind: 'tropical' } | { kind: 'sidereal'; ayanamsa: Ayanamsa };
export type Position = { lon: number; lat: number; speed: number; source: 'swiss' | 'moshier' };

export const TROPICAL: Zodiac = { kind: 'tropical' };

export interface PositionCore {
  swissVersion(): string;
  toJulian(utc: UtcParts): { jdUt: number; jdTt: number };
  deltaTSeconds(jdUt: number): number;
  position(jdUt: number, body: Body, zodiac: Zodiac): Position;
  ayanamsa(jdUt: number, mode: Ayanamsa): number;
  ascendant(jdUt: number, lat: number, lon: number, zodiac: Zodiac): { asc: number; mc: number };
  sunCrossing(targetLon: number, jdUtFrom: number): number;
  siderealTimeHours(jdUt: number): number;
  equationOfTimeMinutes(jdUt: number): number;
}

export interface SwissBackend {
  readonly wasmSha256: string;
  readonly expectedSwissVersion: string;
  version(): string;
  writeFile(path: string, data: Uint8Array): void;
  setEphePath(path: string): void;
  utcToJd(parts: UtcParts): { jdTt: number; jdUt: number };
  deltaTDays(jdUt: number, flags: number): number;
  calcUt(jdUt: number, body: number, flags: number): { xx: ArrayLike<number>; retflag: number; error: string };
  setSidMode(mode: number): void;
  ayanamsaExUt(jdUt: number, flags: number): { value: number; retflag: number; error: string };
  housesEx(jdUt: number, flags: number, lat: number, lon: number): { asc: number; mc: number; retflag: number };
  solcrossUt(targetLon: number, jdUt: number, flags: number): number;
  sidtimeHours(jdUt: number): number;
  timeEquDays(jdUt: number): number;
}

export type SwissInfo = { version: string; wasmSha256: string; ephemeris: { file: string; header: string; sha256: string }[] };
export type Runtime = { core: PositionCore; swiss: SwissInfo };
```

`packages/engine/src/core/swiss-constants.ts`:

```ts
import type { Ayanamsa, Body } from './types.ts';

export const SEFLG_SWIEPH = 2;
export const SEFLG_MOSEPH = 4;
export const SEFLG_SPEED = 256;
export const SEFLG_SIDEREAL = 65_536;
export const SE_GREG_CAL = 1;
export const J2000_JD = 2451545.0;
export const FULL_PRECISION_START_JD = 2378496.5;
export const FULL_PRECISION_END_JD = 2597641.5;

export const BODY_ID: Readonly<Record<Body, number>> = {
  sun: 0, moon: 1, mercury: 2, venus: 3, mars: 4, jupiter: 5, saturn: 6,
  uranus: 7, neptune: 8, pluto: 9, 'mean-node': 10, 'true-node': 11,
};

export const SIDEREAL_MODE: Readonly<Record<Ayanamsa, number>> = {
  lahiri: 1, raman: 3, krishnamurti: 5, 'true-citra': 27, 'true-pushya': 29,
};
```

`FULL_PRECISION_START_JD` is 1800-01-01T00:00 UT and `FULL_PRECISION_END_JD` is 2400-01-01T00:00 UT.

- [ ] **Step 5: Implement the swisseph-wasm backend**

Spec §4.5: use `calc_ut_ex()` and the throwing `utc_to_jd()` from 1.1.0; call through `SweModule.ccall` where the wrapper still drops a return code (`swe_get_ayanamsa_ex_ut`, `swe_houses_ex`).

`packages/engine/src/core/swisseph-wasm-backend.ts`:

```ts
import SwissEph, { type SwissEphModule } from 'swisseph-wasm';
import type { FileFetcher } from './ephemeris-files.ts';
import { EngineError, messageOf } from './errors.ts';
import { SE_GREG_CAL } from './swiss-constants.ts';
import type { SwissBackend } from './types.ts';

export const SWISSEPH_WASM_SHA256 = 'a6e5f53cc39bac07f44b4ce54e5f90f6bd1e25b6d20df2ea0bc4c1374d09842c';
const SWISSEPH_WASM_SWISS_VERSION = '2.10.03';
const SERR_DOUBLES = 32;

type EmscriptenFs = {
  mkdir(path: string): void;
  writeFile(path: string, data: Uint8Array): void;
  analyzePath(path: string): { exists: boolean };
};

function withDoubles<T>(module: SwissEphModule, count: number, use: (pointer: number) => T): T {
  const pointer = module._malloc(count * 8);
  if (pointer === 0) throw new EngineError('internal', `Swiss heap allocation of ${count} doubles failed`);
  try {
    return use(pointer);
  } finally {
    module._free(pointer);
  }
}

export async function createSwissephWasmBackend(_fetchFile: FileFetcher): Promise<SwissBackend> {
  const swe = new SwissEph();
  try {
    await swe.initSwissEph();
  } catch (error) {
    throw new EngineError('wasm-load-failed', `swisseph-wasm 1.1.0 failed to load: ${messageOf(error)}`);
  }
  const module = swe.SweModule;
  const fs = module.FS as unknown as EmscriptenFs;

  return {
    wasmSha256: SWISSEPH_WASM_SHA256,
    expectedSwissVersion: SWISSEPH_WASM_SWISS_VERSION,
    version: () => swe.version(),
    writeFile(path, data) {
      const dir = path.slice(0, path.lastIndexOf('/'));
      if (!fs.analyzePath(dir).exists) fs.mkdir(dir);
      fs.writeFile(path, data);
    },
    setEphePath(path) {
      swe.set_ephe_path(path);
    },
    utcToJd(p) {
      try {
        const r = swe.utc_to_jd(p.year, p.month, p.day, p.hour, p.minute, p.second, SE_GREG_CAL);
        return { jdTt: r.julianDayET, jdUt: r.julianDayUT };
      } catch (error) {
        throw new EngineError('invalid-input', `time.utc: Swiss rejected the date: ${messageOf(error)}`, { field: 'time.utc' });
      }
    },
    deltaTDays: (jdUt, flags) => swe.deltat_ex(jdUt, flags),
    calcUt(jdUt, body, flags) {
      try {
        const r = swe.calc_ut_ex(jdUt, body, flags);
        return { xx: r.xx, retflag: r.retflag, error: r.warning };
      } catch (error) {
        return { xx: [], retflag: -1, error: messageOf(error) };
      }
    },
    setSidMode(mode) {
      swe.set_sid_mode(mode, 0, 0);
    },
    ayanamsaExUt(jdUt, flags) {
      return withDoubles(module, 1 + SERR_DOUBLES, (pointer) => {
        const serr = pointer + 8;
        const retflag = module.ccall('swe_get_ayanamsa_ex_ut', 'number', ['number', 'number', 'number', 'number'], [
          jdUt, flags, pointer, serr,
        ]) as number;
        return { value: module.HEAPF64[pointer >> 3], retflag, error: module.UTF8ToString(serr) };
      });
    },
    housesEx(jdUt, flags, lat, lon) {
      return withDoubles(module, 13 + 10, (cusps) => {
        const ascmc = cusps + 13 * 8;
        const retflag = module.ccall(
          'swe_houses_ex', 'number',
          ['number', 'number', 'number', 'number', 'number', 'number', 'number'],
          [jdUt, flags, lat, lon, 'W'.charCodeAt(0), cusps, ascmc],
        ) as number;
        return { asc: module.HEAPF64[ascmc >> 3], mc: module.HEAPF64[(ascmc >> 3) + 1], retflag };
      });
    },
    solcrossUt(targetLon, jdUt, flags) {
      try {
        return swe.solcross_ut(targetLon, jdUt, flags);
      } catch (error) {
        throw new EngineError('swiss-error', `swe_solcross_ut failed: ${messageOf(error)}`, { targetLon, jdUt });
      }
    },
    sidtimeHours: (jdUt) => swe.sidtime(jdUt),
    timeEquDays(jdUt) {
      try {
        return swe.time_equ(jdUt);
      } catch (error) {
        throw new EngineError('swiss-error', `swe_time_equ failed: ${messageOf(error)}`, { jdUt });
      }
    },
  };
}
```

- [ ] **Step 6: Implement the core and the runtime**

`packages/engine/src/core/position-core.ts`:

```ts
import { norm360 } from './angles.ts';
import type { LoadedEphemerisFile } from './ephemeris-files.ts';
import { EngineError } from './errors.ts';
import {
  BODY_ID, FULL_PRECISION_END_JD, FULL_PRECISION_START_JD, SEFLG_MOSEPH, SEFLG_SIDEREAL, SEFLG_SPEED,
  SEFLG_SWIEPH, SIDEREAL_MODE,
} from './swiss-constants.ts';
import type { PositionCore, SwissBackend, Zodiac } from './types.ts';

export const EPHE_DIR = '/ephe';

export function isFullPrecision(jdUt: number): boolean {
  return jdUt >= FULL_PRECISION_START_JD && jdUt < FULL_PRECISION_END_JD;
}

function sourceOf(retflag: number, jdUt: number, call: string, warning: string): 'swiss' | 'moshier' {
  if ((retflag & SEFLG_MOSEPH) === 0) return 'swiss';
  if (isFullPrecision(jdUt)) {
    throw new EngineError('ephemeris-load-failed', `${call} fell back to Moshier inside 1800-2399: ${warning}`, { jdUt });
  }
  return 'moshier';
}

export function createPositionCore(backend: SwissBackend, files: readonly LoadedEphemerisFile[]): PositionCore {
  for (const file of files) backend.writeFile(`${EPHE_DIR}/${file.file}`, file.data);
  backend.setEphePath(EPHE_DIR);

  const siderealFlag = (zodiac: Zodiac): number => {
    if (zodiac.kind === 'tropical') return 0;
    backend.setSidMode(SIDEREAL_MODE[zodiac.ayanamsa]);
    return SEFLG_SIDEREAL;
  };

  return {
    swissVersion: () => backend.version(),
    toJulian: (utc) => backend.utcToJd(utc),
    deltaTSeconds: (jdUt) => backend.deltaTDays(jdUt, SEFLG_SWIEPH) * 86_400,
    position(jdUt, body, zodiac) {
      const flags = SEFLG_SWIEPH | SEFLG_SPEED | siderealFlag(zodiac);
      const { xx, retflag, error } = backend.calcUt(jdUt, BODY_ID[body], flags);
      if (retflag < 0) throw new EngineError('swiss-error', `swe_calc_ut(${body}) failed: ${error}`, { jdUt, body });
      return { lon: xx[0], lat: xx[1], speed: xx[3], source: sourceOf(retflag, jdUt, `swe_calc_ut(${body})`, error) };
    },
    ayanamsa(jdUt, mode) {
      backend.setSidMode(SIDEREAL_MODE[mode]);
      const result = backend.ayanamsaExUt(jdUt, SEFLG_SWIEPH);
      if (result.retflag < 0) throw new EngineError('swiss-error', `swe_get_ayanamsa_ex_ut failed: ${result.error}`, { jdUt });
      sourceOf(result.retflag, jdUt, 'swe_get_ayanamsa_ex_ut', result.error);
      return result.value;
    },
    ascendant(jdUt, lat, lon, zodiac) {
      const result = backend.housesEx(jdUt, siderealFlag(zodiac), lat, lon);
      if (result.retflag < 0) throw new EngineError('swiss-error', 'swe_houses_ex failed', { jdUt, lat, lon });
      return { asc: result.asc, mc: result.mc };
    },
    sunCrossing: (targetLon, jdUtFrom) => backend.solcrossUt(norm360(targetLon), jdUtFrom, SEFLG_SWIEPH),
    siderealTimeHours: (jdUt) => backend.sidtimeHours(jdUt),
    equationOfTimeMinutes: (jdUt) => backend.timeEquDays(jdUt) * 1440,
  };
}
```

`packages/engine/src/core/runtime.ts`:

```ts
import { type FileFetcher, defaultFetcher, loadEphemerisFiles } from './ephemeris-files.ts';
import { EngineError } from './errors.ts';
import { createPositionCore } from './position-core.ts';
import { BODY_ID, J2000_JD, SEFLG_SPEED, SEFLG_SWIEPH } from './swiss-constants.ts';
import { createSwissephWasmBackend } from './swisseph-wasm-backend.ts';
import type { Runtime, SwissBackend } from './types.ts';

export type RuntimeOptions = {
  fetchFile?: FileFetcher;
  backend?: (fetchFile: FileFetcher) => Promise<SwissBackend>;
};

export async function loadRuntime(options: RuntimeOptions = {}): Promise<Runtime> {
  const fetchFile = options.fetchFile ?? defaultFetcher;
  const createBackend = options.backend ?? createSwissephWasmBackend;
  const [backend, files] = await Promise.all([createBackend(fetchFile), loadEphemerisFiles(fetchFile)]);

  const version = backend.version();
  if (version !== backend.expectedSwissVersion) {
    throw new EngineError('wasm-load-failed', `expected Swiss Ephemeris ${backend.expectedSwissVersion}, module reports ${version}`);
  }
  const core = createPositionCore(backend, files);
  const canary = backend.calcUt(J2000_JD, BODY_ID.sun, SEFLG_SWIEPH | SEFLG_SPEED);
  if (canary.retflag < 0 || (canary.retflag & SEFLG_SWIEPH) === 0) {
    throw new EngineError('ephemeris-load-failed', `canary position did not use the DE441 files (retflag ${canary.retflag}): ${canary.error}`);
  }
  return {
    core,
    swiss: {
      version,
      wasmSha256: backend.wasmSha256,
      ephemeris: files.map(({ file, header, sha256 }) => ({ file, header, sha256 })),
    },
  };
}
```

- [ ] **Step 7: Run green in all projects**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS. If the browser projects fail to load `swisseph.data`, check that Vite serves `node_modules/swisseph-wasm/wasm/` (it should through `new URL(..., import.meta.url)` in the wrapper) before changing any code. If the range-end test fails, the files' real coverage differs from §4.2: stop and tell the user; never widen the in-range window to make it pass.

- [ ] **Step 8: Commit**

```bash
git add packages/engine pnpm-lock.yaml
git commit -m "feat(engine): position core on swisseph-wasm 1.1.0 with DE441 files" -m "Every Swiss call's return flag is read. A Moshier fallback outside 1800-2399 is reported as source moshier; inside that range it throws ephemeris-load-failed, so a missing file can never silently degrade a chart (the bug reported upstream as swisseph-wasm 9). The loader checks the Swiss version and a canary position." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Ayanamsa, ascendant, Sun crossing, sidereal time and equation of time

**Files:**
- Test: `packages/engine/test/core/sidereal.test.ts`
- Modify: none expected (Task 4 wired these methods); fix only what the tests expose.

**Interfaces:**
- Consumes: `PositionCore` methods `ayanamsa`, `ascendant`, `sunCrossing`, `siderealTimeHours`, `equationOfTimeMinutes`, `position` (Task 4); `angularDifference`, `arcseconds` (Task 1).

- [ ] **Step 1: Write the tests**

`packages/engine/test/core/sidereal.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds } from '../../src/core/angles.ts';
import { TROPICAL } from '../../src/core/types.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const jd1990 = core.toJulian({ year: 1990, month: 12, day: 30, hour: 13, minute: 49, second: 32 }).jdUt;

describe('sidereal values', () => {
  it('matches tropical minus the ayanamsa from get_ayanamsa_ex_ut exactly', () => {
    const tropical = core.position(jd1990, 'sun', TROPICAL).lon;
    const sidereal = core.position(jd1990, 'sun', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon;
    const ayanamsa = core.ayanamsa(jd1990, 'lahiri');
    expect(Math.abs(arcseconds(angularDifference(tropical - ayanamsa, sidereal)))).toBeLessThan(0.001);
  });

  it('separates Lahiri from True Chitra by tens of arcseconds (the old mislabel)', () => {
    const lahiri = core.position(jd1990, 'sun', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon;
    const chitra = core.position(jd1990, 'sun', { kind: 'sidereal', ayanamsa: 'true-citra' }).lon;
    const gap = Math.abs(arcseconds(angularDifference(lahiri, chitra)));
    expect(gap).toBeGreaterThan(30);
    expect(gap).toBeLessThan(80);
  });

  it('sets the sidereal mode before every call', () => {
    const first = core.position(jd1990, 'moon', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon;
    core.position(jd1990, 'moon', { kind: 'sidereal', ayanamsa: 'raman' });
    expect(core.position(jd1990, 'moon', { kind: 'sidereal', ayanamsa: 'lahiri' }).lon).toBe(first);
  });
});

describe('ascendant', () => {
  it('is the tropical ascendant minus the ayanamsa when sidereal', () => {
    const tropical = core.ascendant(jd1990, 51.5, -0.13, TROPICAL).asc;
    const sidereal = core.ascendant(jd1990, 51.5, -0.13, { kind: 'sidereal', ayanamsa: 'lahiri' }).asc;
    const ayanamsa = core.ayanamsa(jd1990, 'lahiri');
    expect(Math.abs(arcseconds(angularDifference(tropical - ayanamsa, sidereal)))).toBeLessThan(1);
  });
});

describe('time helpers', () => {
  it('finds the next Sun crossing after a start date', () => {
    const equinox = core.sunCrossing(0, core.toJulian({ year: 2026, month: 1, day: 1, hour: 0, minute: 0, second: 0 }).jdUt);
    const expected = core.toJulian({ year: 2026, month: 3, day: 20, hour: 14, minute: 46, second: 0 }).jdUt;
    expect(Math.abs(equinox - expected) * 1440).toBeLessThan(2);
  });

  it('returns Greenwich sidereal time in hours', () => {
    expect(core.siderealTimeHours(2451545.0)).toBeCloseTo(18.697, 2);
  });

  it('returns the equation of time in minutes', () => {
    const nov3 = core.toJulian({ year: 2026, month: 11, day: 3, hour: 12, minute: 0, second: 0 }).jdUt;
    expect(core.equationOfTimeMinutes(nov3)).toBeCloseTo(16.4, 0);
  });
});
```

- [ ] **Step 2: Run them**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/core/sidereal.test.ts`
Expected: PASS if Task 4 is right. These tests pin behavior Task 4 already wired; if one fails, fix the core (not the expectation) unless the expectation is shown wrong by an independent source, and record that source in the test name.

- [ ] **Step 3: Full suite and commit**

```bash
pnpm lint && pnpm --filter @yuhd/engine check && pnpm --filter @yuhd/engine test
git add packages/engine/test/core/sidereal.test.ts packages/engine/src/core
git commit -m "test(engine): pin sidereal, ascendant and time helpers of the core" -m "Sidereal values must come from the sidereal flag or get_ayanamsa_ex_ut; tropical minus get_ayanamsa_ut is off by the nutation in longitude (up to 18.7 arcseconds). Lahiri and True Chitra must stay distinct, the old engine's mislabel." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Reference tooling: sanitized inputs and DE440 fixtures

Run by hand on the maintainer's machine; outputs are committed. Needs `research-local/oracle/golden.json` (git-excluded, never committed).

**Files:**
- Create: `tools/references/pyproject.toml`, `tools/references/requirements.lock`, `tools/references/.gitignore`, `tools/references/common.py`, `tools/references/sanitize_inputs.py`, `tools/references/positions.py`
- Create (generated): `packages/engine/test/fixtures/inputs.json`, `packages/engine/test/fixtures/de440-reference.json`
- Modify: `biome.json` (exclude generated fixtures)

**Interfaces:**
- Produces `inputs.json`: `{ meta, cases: { id: string; utc: string; lat: number | null; lon: number | null; tags: string[] }[] }`. IDs: `gandhi`, `ra-uru-hu`, `bruce-lee`, `elizabeth-ii`, `mao-zedong`, `deng-xiaoping`; all others `ref-NNN`, `rnd-NNN`, `term-edge-NNN`, `zi-edge-NNN`.
- Produces `de440-reference.json`: `{ meta, cases: Record<id, { jdTt: number; deltaTSeconds: number; lon: Record<'sun'|'moon'|'mercury'|'venus'|'mars'|'jupiter'|'saturn'|'uranus'|'neptune'|'pluto', number>; trueNode: number; designJdTt: number }> }` (all longitudes apparent, geocentric, true ecliptic and equinox of date; the design instant in TT so tests compare at matched TT).

- [ ] **Step 1: Create the uv project and lock it with hashes**

`tools/references/pyproject.toml`:

```toml
[project]
name = "yuhd-references"
version = "1.0.0"
description = "Hand-run generators for yuhd engine golden fixtures"
requires-python = "==3.12.*"
dependencies = ["skyfield==1.55"]
```

`tools/references/.gitignore`:

```
.cache/
.venv/
__pycache__/
```

```bash
cd tools/references
uv venv --python 3.12 .venv
uv pip compile pyproject.toml --generate-hashes -o requirements.lock
uv pip sync --require-hashes requirements.lock
```

Expected: `requirements.lock` lists every package with `--hash=sha256:` lines.

- [ ] **Step 2: Write the shared helpers**

`tools/references/common.py`:

```python
"""Shared helpers for the yuhd reference generators. Run by hand; outputs are committed."""
import json
import sys
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
FIXTURES = REPO / "packages" / "engine" / "test" / "fixtures"
CACHE = HERE / ".cache"


def parse_utc(iso: str) -> datetime:
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(timezone.utc)


def load_inputs() -> list[dict]:
    return json.loads((FIXTURES / "inputs.json").read_text())["cases"]


def package_versions(*names: str) -> dict:
    return {name: version(name) for name in names}


def write_fixture(name: str, meta: dict, payload: dict) -> None:
    FIXTURES.mkdir(parents=True, exist_ok=True)
    header = {"generator": f"tools/references/{Path(sys.argv[0]).name}", "python": sys.version.split()[0], **meta}
    text = json.dumps({"meta": header, **payload}, indent=1, sort_keys=True, ensure_ascii=False)
    (FIXTURES / name).write_text(text + "\n")
    print(f"wrote {FIXTURES / name}")
```

- [ ] **Step 3: Write the input sanitizer**

`tools/references/sanitize_inputs.py`:

```python
"""Write packages/engine/test/fixtures/inputs.json from the old oracle's INPUTS only.

The oracle (research-local/oracle/golden.json, git-excluded) supplies instants and places;
its expected values are dropped. A case keeps a name only when the person has died and
their published chart is a reference (spec section 13). Everyone else becomes a fixture ID.

usage: .venv/bin/python -I sanitize_inputs.py ../../research-local/oracle/golden.json
"""
import json
import sys
from datetime import timedelta

from common import parse_utc, write_fixture

NAMED_REFERENCES = {
    "famous-jyotish:Gandhi": "gandhi",
    "famous-hd:Ra Uru Hu": "ra-uru-hu",
    "famous-bazi:Bruce Lee": "bruce-lee",
    "famous-bazi:Elizabeth II": "elizabeth-ii",
    "famous-bazi:Mao Zedong": "mao-zedong",
    "famous-bazi:Deng Xiaoping": "deng-xiaoping",
}
PREFIX = {"random": "rnd", "solar-term-edge": "term-edge", "zi-hour-edge": "zi-edge"}
TAG = {"random": "random", "solar-term-edge": "term-edge", "zi-hour-edge": "zi-edge"}


def iso_ms(raw: str) -> str:
    t = parse_utc(raw)
    t = t.replace(microsecond=0) + timedelta(milliseconds=round(t.microsecond / 1000))
    frac = f".{t.microsecond // 1000:03d}" if t.microsecond else ""
    return t.strftime("%Y-%m-%dT%H:%M:%S") + frac + "Z"


def main(golden_path: str) -> None:
    golden = json.load(open(golden_path))
    counters: dict[str, int] = {}
    cases = []
    for case in golden["cases"]:
        kind = case["id"].split(":")[0]
        if case["id"] in NAMED_REFERENCES:
            new_id, tags = NAMED_REFERENCES[case["id"]], ["named"]
        else:
            prefix = PREFIX.get(kind, "ref")
            counters[prefix] = counters.get(prefix, 0) + 1
            new_id, tags = f"{prefix}-{counters[prefix]:03d}", [TAG[kind]] if kind in TAG else []
        cases.append({"id": new_id, "utc": iso_ms(case["utc"]), "lat": case["lat"], "lon": case["lon"], "tags": tags})
    meta = {"source": "old-engine oracle INPUTS only (instants and places); expected values dropped", "count": len(cases)}
    write_fixture("inputs.json", meta, {"cases": cases})


if __name__ == "__main__":
    main(sys.argv[1])
```

- [ ] **Step 4: Write the DE440 generator**

`tools/references/positions.py`:

```python
"""DE440 reference values for the position core (spec section 13), via Skyfield.

Per input case: TT, delta T, apparent geocentric longitudes in the true ecliptic and equinox
of date (Sun to Pluto; Mars to Pluto as system barycenters, as in the Swiss sepl files),
the osculating (true) lunar node, and the HD design instant (apparent Sun 88 degrees earlier).
Inputs before 1972 are read as UT1, later ones as UTC, the engine's convention.

usage: .venv/bin/python -I positions.py
"""
import math

from skyfield.api import Loader
from skyfield.framelib import ecliptic_frame

from common import CACHE, load_inputs, package_versions, parse_utc, write_fixture

load = Loader(str(CACHE), verbose=False)
ts = load.timescale()
eph = load("de440.bsp")
earth = eph["earth"]
TARGETS = {
    "sun": "sun", "moon": "moon", "mercury": "mercury", "venus": "venus",
    "mars": "mars barycenter", "jupiter": "jupiter barycenter", "saturn": "saturn barycenter",
    "uranus": "uranus barycenter", "neptune": "neptune barycenter", "pluto": "pluto barycenter",
}


def time_of(iso: str):
    t = parse_utc(iso)
    second = t.second + t.microsecond / 1e6
    if t.year < 1972:
        return ts.ut1(t.year, t.month, t.day, t.hour, t.minute, second)
    return ts.utc(t.year, t.month, t.day, t.hour, t.minute, second)


def apparent_lon(t, name: str) -> float:
    _lat, lon, _distance = earth.at(t).observe(eph[name]).apparent().frame_latlon(ecliptic_frame)
    return lon.degrees % 360.0


def true_node(t) -> float:
    r, v = (eph["moon"] - earth).at(t).frame_xyz_and_velocity(ecliptic_frame)
    rx, ry, rz = r.au
    vx, vy, vz = v.au_per_d
    hx = ry * vz - rz * vy
    hy = rz * vx - rx * vz
    return math.degrees(math.atan2(hx, -hy)) % 360.0


def design_jd_tt(t) -> float:
    target = (apparent_lon(t, "sun") - 88.0) % 360.0

    def behind(tt: float) -> bool:
        return ((apparent_lon(ts.tt_jd(tt), "sun") - target + 540.0) % 360.0) - 180.0 < 0

    lo, hi = t.tt - 95.0, t.tt - 84.0
    while hi - lo > 1e-9:
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if behind(mid) else (lo, mid)
    return (lo + hi) / 2


def main() -> None:
    cases = {}
    for case in load_inputs():
        t = time_of(case["utc"])
        cases[case["id"]] = {
            "jdTt": t.tt,
            "deltaTSeconds": float(t.delta_t),
            "lon": {body: apparent_lon(t, target) for body, target in TARGETS.items()},
            "trueNode": true_node(t),
            "designJdTt": design_jd_tt(t),
        }
    meta = {
        **package_versions("skyfield", "jplephem"),
        "kernel": "de440.bsp",
        "frame": "apparent geocentric, true ecliptic and equinox of date",
        "planets": "Mars to Pluto as system barycenters",
        "timeScale": "inputs before 1972 read as UT1, later as UTC",
    }
    write_fixture("de440-reference.json", meta, {"cases": cases})


if __name__ == "__main__":
    main()
```

- [ ] **Step 5: Exclude generated fixtures from Biome**

In `biome.json`, add `"!**/test/fixtures"` to `files.includes` after `"!docs"`.

- [ ] **Step 6: Generate, inspect, check for names**

```bash
cd tools/references
.venv/bin/python -I sanitize_inputs.py ../../research-local/oracle/golden.json
.venv/bin/python -I positions.py
cd ../..
grep -ciE 'obama|bullock|einstein|kahlo|lennon|krishnamurti|yogananda' packages/engine/test/fixtures/*.json
```

Expected: 245 cases; the grep prints `0` for every file. If it prints anything else, stop: a name leaked.

- [ ] **Step 7: Commit**

```bash
git add tools/references packages/engine/test/fixtures/inputs.json packages/engine/test/fixtures/de440-reference.json biome.json
git commit -m "test(engine): DE440 reference fixtures and sanitized oracle inputs" -m "Golden values come only from independent references: Skyfield with JPL DE440 for positions, delta T, the osculating node and design instants. The old oracle contributes instants and places only, and only people who have died and whose published chart is a reference keep their names." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Golden position, delta T and node tests

**Files:**
- Create: `packages/engine/test/helpers/reference.ts`
- Test: `packages/engine/test/golden/positions.test.ts`

**Interfaces:**
- Consumes: `inputs.json`, `de440-reference.json` (Task 6); `PositionCore` (Task 4); `parseUtc` (Task 2).
- Produces (test helper): `type De440Case`, `de440Of(id: string): De440Case`, `utFromTt(core: PositionCore, jdTt: number): number`, `ttFromUt(core: PositionCore, jdUt: number): number`, `inputOf(id: string): { id: string; utc: string; lat: number | null; lon: number | null; tags: string[] }`.

- [ ] **Step 1: Write the helper and the tests**

`packages/engine/test/helpers/reference.ts`:

```ts
import type { PositionCore } from '../../src/core/types.ts';
import reference from '../fixtures/de440-reference.json';
import inputs from '../fixtures/inputs.json';

export type De440Case = (typeof reference.cases)[keyof typeof reference.cases];
export type InputCase = (typeof inputs.cases)[number];

export function de440Of(id: string): De440Case {
  const found = (reference.cases as Record<string, De440Case | undefined>)[id];
  if (!found) throw new Error(`no DE440 reference for ${id}`);
  return found;
}

export function inputOf(id: string): InputCase {
  const found = inputs.cases.find((c) => c.id === id);
  if (!found) throw new Error(`no input fixture ${id}`);
  return found;
}

export function utFromTt(core: PositionCore, jdTt: number): number {
  let jdUt = jdTt;
  for (let i = 0; i < 4; i++) jdUt = jdTt - core.deltaTSeconds(jdUt) / 86_400;
  return jdUt;
}

export function ttFromUt(core: PositionCore, jdUt: number): number {
  return jdUt + core.deltaTSeconds(jdUt) / 86_400;
}
```

`packages/engine/test/golden/positions.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds, norm360 } from '../../src/core/angles.ts';
import { parseUtc } from '../../src/core/time.ts';
import { type Body, TROPICAL } from '../../src/core/types.ts';
import inputs from '../fixtures/inputs.json';
import { de440Of as refOf, inputOf, utFromTt } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const PLANETS = ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const;

function offBy(jdUt: number, body: Body, expected: number): number {
  return Math.abs(arcseconds(angularDifference(core.position(jdUt, body, TROPICAL).lon, expected)));
}

function meeusMeanNode(jdTt: number): number {
  const t = (jdTt - 2451545.0) / 36525;
  return norm360(125.0445479 - 1934.1362891 * t + 0.0020754 * t * t + t ** 3 / 467441 - t ** 4 / 60616000);
}

describe('positions against JPL DE440 at matched TT', () => {
  it('keeps the Sun and planets within 0.05″', () => {
    const misses = inputs.cases.flatMap((c) => {
      const ref = refOf(c.id);
      const jdUt = utFromTt(core, ref.jdTt);
      return PLANETS.filter((body) => offBy(jdUt, body, ref.lon[body]) > 0.05).map((body) => `${c.id} ${body}`);
    });
    expect(misses).toEqual([]);
  });

  it('keeps the Moon within 0.1″', () => {
    const misses = inputs.cases.filter((c) => offBy(utFromTt(core, refOf(c.id).jdTt), 'moon', refOf(c.id).lon.moon) > 0.1);
    expect(misses.map((c) => c.id)).toEqual([]);
  });

  it('keeps the true node within 15″ of the osculating node', () => {
    const misses = inputs.cases.filter((c) => offBy(utFromTt(core, refOf(c.id).jdTt), 'true-node', refOf(c.id).trueNode) > 15);
    expect(misses.map((c) => c.id)).toEqual([]);
  });

  it('keeps the mean node within 20″ of the Meeus polynomial', () => {
    const misses = inputs.cases.filter((c) => {
      const ref = refOf(c.id);
      return offBy(utFromTt(core, ref.jdTt), 'mean-node', meeusMeanNode(ref.jdTt)) > 20;
    });
    expect(misses.map((c) => c.id)).toEqual([]);
  });
});

describe('delta T against Skyfield, 1800-2026', () => {
  it('stays within 1 s', () => {
    const misses = inputs.cases
      .filter((c) => Number(c.utc.slice(0, 4)) <= 2026)
      .filter((c) => {
        const ref = refOf(c.id);
        return Math.abs(core.deltaTSeconds(utFromTt(core, ref.jdTt)) - ref.deltaTSeconds) > 1;
      });
    expect(misses.map((c) => c.id)).toEqual([]);
  });
});

describe('pre-1972 input is UT1', () => {
  it("puts Gandhi's 1869 Moon where DE440 has it when the input is read as UT1", () => {
    const jdUt = core.toJulian(parseUtc(inputOf('gandhi').utc, 'utc')).jdUt;
    expect(offBy(jdUt, 'moon', refOf('gandhi').lon.moon)).toBeLessThan(1);
  });
});
```

- [ ] **Step 2: Run**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS. A miss here is a real defect: investigate with `superpowers:systematic-debugging` (frame, barycenter, time scale) before touching any tolerance. Tolerances come from §13 and must not change.

- [ ] **Step 3: Commit and mark Stage 1 complete**

```bash
git add packages/engine/test/golden/positions.test.ts packages/engine/test/helpers/reference.ts
git commit -m "test(engine): golden positions, delta T and nodes against DE440" -m "Tolerances are the spec's: 0.05 arcseconds for the Sun and planets, 0.1 for the Moon, 1 s for delta T, 15 for the true node and 20 for the mean node. Gandhi's 1869 Moon guards the UT1 reading of pre-1972 input, which the old engine got wrong by up to 29 arcseconds." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update this plan's Stage 1 **Status** to Complete.

---

## Stage 2: Human Design layer

**Goal:** vendored natalengine mechanics behind a positions seam, our authority fix, a full HD chart from the core, and at least 20 new Jovian Archive references committed as fixtures.
**Success Criteria:** 15 rule cases and 3 Ego cases exact; design instant within 1 s of DE440; Ra Uru Hu 26/26; every new Jovian chart 26/26 with the true node; the node-split chart fails with the mean node.
**Tests:** `test/hd/*.test.ts`.
**Status:** Complete

### Task 8: Vendored mechanics: gate wheel, lines, centers, channels, cross names

**Files:**
- Create: `packages/engine/src/hd/types.ts`, `packages/engine/src/hd/vendor/mechanics.ts`, `packages/engine/src/hd/vendor/incarnation-crosses.ts` (generated from the npm tarball)
- Test: `packages/engine/test/hd/mechanics.test.ts`
- Modify: `THIRD_PARTY_NOTICES.md`

**Interfaces:**
- Consumes: `norm360` (Task 1).
- Produces (`hd/types.ts`):
  - `type Center = 'head' | 'ajna' | 'throat' | 'g' | 'heart' | 'sacral' | 'spleen' | 'solar-plexus' | 'root'`, `CENTERS: readonly Center[]` in that order
  - `type HdBody = 'sun' | 'earth' | 'moon' | 'north-node' | 'south-node' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto'`, `HD_BODIES` in that order
  - `type HdSide = 'personality' | 'design'`
  - `type HdType = 'generator' | 'manifesting-generator' | 'projector' | 'manifestor' | 'reflector'`
  - `type HdAuthority = 'emotional' | 'sacral' | 'splenic' | 'ego-manifested' | 'ego-projected' | 'self-projected' | 'mental' | 'lunar'`
  - `type HdDefinition = 'none' | 'single' | 'split' | 'triple-split' | 'quadruple-split'`, `type CrossAngle = 'rax' | 'lax' | 'jx'`
  - `type Channel = readonly [number, number]` (low gate first)
  - `type Activation = { side: HdSide; body: HdBody; lon: number; gate: number; line: number }`
  - `type ActivationSlot = { side: HdSide; body: HdBody; lon: number | null; gate: number | null; line: number | null }`
  - `type HumanDesignChart` (see code)
- Produces (`vendor/mechanics.ts`): `GATE_WHEEL_OFFSET`, `GATE_SPAN`, `LINE_SPAN`, `GATE_ORDER`, `CHANNELS: readonly Channel[]`, `gateOf(lon: number): number`, `lineOf(lon: number): number`, `centerOfGate(gate: number): Center`, `channelCenters(channel: Channel): [Center, Center]`, `motorReachesThroat(channels: readonly Channel[]): boolean`, `countComponents(centers: ReadonlySet<Center>, channels: readonly Channel[]): number`, `crossAngleOf(personalityLine: number, designLine: number): CrossAngle`.
- Produces (`vendor/incarnation-crosses.ts`): `INCARNATION_CROSSES: Readonly<Record<number, readonly [string, string, string]>>` (Right Angle, Juxtaposition, Left Angle).

- [ ] **Step 1: Write the failing test**

`packages/engine/test/hd/mechanics.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { INCARNATION_CROSSES } from '../../src/hd/vendor/incarnation-crosses.ts';
import {
  CHANNELS, GATE_ORDER, centerOfGate, channelCenters, crossAngleOf, gateOf, lineOf,
} from '../../src/hd/vendor/mechanics.ts';

const EPS = 1e-9;

describe('gate wheel', () => {
  it('starts gate 25 line 1 at 358.25°', () => {
    expect([gateOf(358.25), lineOf(358.25)]).toEqual([25, 1]);
  });

  it('ends gate 36 line 6 just before 358.25°', () => {
    expect([gateOf(358.25 - EPS), lineOf(358.25 - EPS)]).toEqual([36, 6]);
  });

  it('wraps through 0° inside gate 25', () => {
    expect([gateOf(0), lineOf(0)]).toEqual([25, 2]);
  });

  it('starts gate 41 at 302°', () => {
    expect([gateOf(302), lineOf(302), gateOf(302 - EPS), lineOf(302 - EPS)]).toEqual([41, 1, 60, 6]);
  });

  it('lists every gate once', () => {
    expect([...GATE_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 64 }, (_, i) => i + 1));
  });
});

describe('channels', () => {
  it('has the 36 channels, low gate first, each joining two different centers', () => {
    expect(CHANNELS).toHaveLength(36);
    for (const channel of CHANNELS) {
      expect(channel[0]).toBeLessThan(channel[1]);
      const [a, b] = channelCenters(channel);
      expect(a).not.toBe(b);
    }
  });

  it('puts gate 34 in the sacral and gate 20 in the throat', () => {
    expect([centerOfGate(34), centerOfGate(20)]).toEqual(['sacral', 'throat']);
  });
});

describe('incarnation crosses', () => {
  it('names 64 crosses, three angles each', () => {
    expect(Object.keys(INCARNATION_CROSSES)).toHaveLength(64);
    expect(INCARNATION_CROSSES[51]).toEqual(['Penetration', 'Shock', 'The Clarion']);
  });

  it('takes the angle from the profile', () => {
    expect([crossAngleOf(4, 1), crossAngleOf(6, 2), crossAngleOf(1, 3), crossAngleOf(5, 1)]).toEqual(['jx', 'lax', 'rax', 'lax']);
  });
});
```

- [ ] **Step 2: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/hd/mechanics.test.ts`
Expected: FAIL, cannot resolve `incarnation-crosses.ts`.

- [ ] **Step 3: Write the HD types**

`packages/engine/src/hd/types.ts`:

```ts
export type Center = 'head' | 'ajna' | 'throat' | 'g' | 'heart' | 'sacral' | 'spleen' | 'solar-plexus' | 'root';
export const CENTERS: readonly Center[] = ['head', 'ajna', 'throat', 'g', 'heart', 'sacral', 'spleen', 'solar-plexus', 'root'];

export type HdBody =
  | 'sun' | 'earth' | 'moon' | 'north-node' | 'south-node' | 'mercury' | 'venus' | 'mars'
  | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto';
export const HD_BODIES: readonly HdBody[] = [
  'sun', 'earth', 'moon', 'north-node', 'south-node', 'mercury', 'venus', 'mars',
  'jupiter', 'saturn', 'uranus', 'neptune', 'pluto',
];

export type HdSide = 'personality' | 'design';
export type HdType = 'generator' | 'manifesting-generator' | 'projector' | 'manifestor' | 'reflector';
export type HdAuthority =
  | 'emotional' | 'sacral' | 'splenic' | 'ego-manifested' | 'ego-projected' | 'self-projected' | 'mental' | 'lunar';
export type HdDefinition = 'none' | 'single' | 'split' | 'triple-split' | 'quadruple-split';
export type CrossAngle = 'rax' | 'lax' | 'jx';
export type Channel = readonly [number, number];

export type Activation = { side: HdSide; body: HdBody; lon: number; gate: number; line: number };
export type ActivationSlot = { side: HdSide; body: HdBody; lon: number | null; gate: number | null; line: number | null };

export type HumanDesignChart = {
  designUtc: string | null;
  activations: ActivationSlot[];
  type: HdType | null;
  authority: HdAuthority | null;
  profile: { personality: number; design: number } | null;
  definition: HdDefinition | null;
  centers: { center: Center; state: 'defined' | 'open' | null }[];
  channels: [number, number][] | null;
  cross: { angle: CrossAngle; gates: [number, number, number, number]; name: string } | null;
};
```

- [ ] **Step 4: Write the vendored mechanics**

`packages/engine/src/hd/vendor/mechanics.ts`:

```ts
/*
 * Human Design mechanics adapted to TypeScript from natalengine 1.6.1,
 * src/calculators/humandesign.js (https://github.com/Unforced-Dev/natalengine).
 * Kept: gate wheel, gate order, lines, gate centers, channels, the motor-to-throat
 * search, definition counting and the cross angle. Descriptions are not vendored.
 * Renamed to yuhd names: "solar" is "solar-plexus".
 *
 * MIT License
 *
 * Copyright (c) 2024 unforced
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import { norm360 } from '../../core/angles.ts';
import { EngineError } from '../../core/errors.ts';
import type { Center, Channel, CrossAngle } from '../types.ts';

export const GATE_WHEEL_OFFSET = 358.25;
export const GATE_SPAN = 5.625;
export const LINE_SPAN = 0.9375;

export const GATE_ORDER: readonly number[] = [
  25, 17, 21, 51, 42, 3, 27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56, 31, 33,
  7, 4, 29, 59, 40, 64, 47, 6, 46, 18, 48, 57, 32, 50, 28, 44, 1, 43, 14, 34, 9, 5, 26, 11,
  10, 58, 38, 54, 61, 60, 41, 19, 13, 49, 30, 55, 37, 63, 22, 36,
];

const CENTER_GATES: Readonly<Record<Center, readonly number[]>> = {
  head: [61, 63, 64],
  ajna: [4, 11, 17, 24, 43, 47],
  throat: [8, 12, 16, 20, 23, 31, 33, 35, 45, 56, 62],
  g: [1, 2, 7, 10, 13, 15, 25, 46],
  heart: [21, 26, 40, 51],
  sacral: [3, 5, 9, 14, 27, 29, 34, 42, 59],
  spleen: [18, 28, 32, 44, 48, 50, 57],
  'solar-plexus': [6, 22, 30, 36, 37, 49, 55],
  root: [19, 38, 39, 41, 52, 53, 54, 58, 60],
};

const GATE_CENTER = new Map<number, Center>(
  (Object.entries(CENTER_GATES) as [Center, readonly number[]][]).flatMap(([center, gates]) =>
    gates.map((gate): [number, Center] => [gate, center]),
  ),
);

export const CHANNELS: readonly Channel[] = [
  [1, 8], [2, 14], [3, 60], [4, 63], [5, 15], [6, 59], [7, 31], [9, 52], [10, 20], [10, 34], [10, 57], [11, 56],
  [12, 22], [13, 33], [16, 48], [17, 62], [18, 58], [19, 49], [20, 34], [20, 57], [21, 45], [23, 43], [24, 61], [25, 51],
  [26, 44], [27, 50], [28, 38], [29, 46], [30, 41], [32, 54], [34, 57], [35, 36], [37, 40], [39, 55], [42, 53], [47, 64],
];

const MOTORS: ReadonlySet<Center> = new Set(['sacral', 'heart', 'solar-plexus', 'root']);

function wheelOffset(lon: number): number {
  return norm360(norm360(lon) - GATE_WHEEL_OFFSET);
}

export function gateOf(lon: number): number {
  return GATE_ORDER[Math.min(Math.floor(wheelOffset(lon) / GATE_SPAN), 63)];
}

export function lineOf(lon: number): number {
  return Math.min(Math.floor((wheelOffset(lon) % GATE_SPAN) / LINE_SPAN) + 1, 6);
}

export function centerOfGate(gate: number): Center {
  const center = GATE_CENTER.get(gate);
  if (!center) throw new EngineError('internal', `gate ${gate} has no center`);
  return center;
}

export function channelCenters(channel: Channel): [Center, Center] {
  return [centerOfGate(channel[0]), centerOfGate(channel[1])];
}

function adjacency(channels: readonly Channel[]): Map<Center, Set<Center>> {
  const links = new Map<Center, Set<Center>>();
  for (const channel of channels) {
    const [a, b] = channelCenters(channel);
    links.set(a, (links.get(a) ?? new Set()).add(b));
    links.set(b, (links.get(b) ?? new Set()).add(a));
  }
  return links;
}

function reachable(start: Center, links: Map<Center, Set<Center>>): Set<Center> {
  const seen = new Set<Center>([start]);
  const queue: Center[] = [start];
  while (queue.length > 0) {
    const current = queue.shift() as Center;
    for (const next of links.get(current) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

export function motorReachesThroat(channels: readonly Channel[]): boolean {
  const links = adjacency(channels);
  if (!links.has('throat')) return false;
  return [...reachable('throat', links)].some((center) => MOTORS.has(center));
}

export function countComponents(centers: ReadonlySet<Center>, channels: readonly Channel[]): number {
  const links = adjacency(channels);
  const seen = new Set<Center>();
  let components = 0;
  for (const center of centers) {
    if (seen.has(center)) continue;
    components += 1;
    for (const member of reachable(center, links)) seen.add(member);
  }
  return components;
}

export function crossAngleOf(personalityLine: number, designLine: number): CrossAngle {
  const profile = `${personalityLine}/${designLine}`;
  if (profile === '4/1') return 'jx';
  if (['5/1', '5/2', '6/2', '6/3'].includes(profile)) return 'lax';
  return 'rax';
}
```

- [ ] **Step 5: Generate the cross names from the npm tarball**

```bash
work="$(mktemp -d)"
(cd "$work" && npm pack natalengine@1.6.1 --silent && tar xzf natalengine-1.6.1.tgz)
node -e '
const fs = require("node:fs");
const dir = process.argv[1];
const license = fs.readFileSync(`${dir}/package/LICENSE`, "utf8").trim().split("\n").map((l) => ` * ${l}`.trimEnd()).join("\n");
const source = fs.readFileSync(`${dir}/package/src/data/incarnation-crosses.js`, "utf8").split("\n");
if (!source[34].startsWith("export const INCARNATION_CROSSES")) throw new Error("upstream layout changed");
const rows = source.slice(35, 99);
const header = "/*\n * Incarnation cross names from natalengine 1.6.1, src/data/incarnation-crosses.js\n * (https://github.com/Unforced-Dev/natalengine). Each gate lists [Right Angle, Juxtaposition, Left Angle].\n *\n" + license + "\n */\n";
const body = "export const INCARNATION_CROSSES: Readonly<Record<number, readonly [string, string, string]>> = {\n" + rows.join("\n") + "\n};\n";
fs.writeFileSync("packages/engine/src/hd/vendor/incarnation-crosses.ts", header + body);
' "$work"
pnpm exec biome format --write packages/engine/src/hd/vendor/incarnation-crosses.ts
```

Expected: the file has 64 entries, `1:` through `64:`, and the MIT notice.

- [ ] **Step 6: Run green**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

- [ ] **Step 7: Add the notice and commit**

Append to the table in `THIRD_PARTY_NOTICES.md`:

```markdown
| natalengine 1.6.1 mechanics (© 2024 unforced) | MIT | Vendored in `packages/engine/src/hd/vendor/`, notice kept in each file |
```

```bash
git add packages/engine/src/hd packages/engine/test/hd/mechanics.test.ts THIRD_PARTY_NOTICES.md
git commit -m "feat(engine): vendor natalengine Human Design mechanics" -m "Only the mechanics come across (gate wheel at 358.25 degrees, order, lines, centers, channels, cross names) with the MIT notice in each file. Descriptions and gene-key texts stay out, per the no-adaptation rule." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: Derivation from active gates, with the Ego authority fix

**Files:**
- Create: `packages/engine/src/hd/derive.ts`
- Test: `packages/engine/test/hd/derive.test.ts`

**Interfaces:**
- Consumes: `CHANNELS`, `channelCenters`, `motorReachesThroat`, `countComponents` (Task 8); HD types (Task 8).
- Produces:
  - `type Derivation = { definedCenters: ReadonlySet<Center>; channels: [number, number][]; type: HdType; authority: HdAuthority; definition: HdDefinition }`
  - `activeChannels(gates: ReadonlySet<number>): [number, number][]` (sorted as in `CHANNELS`)
  - `heartReachesThroat(channels: readonly Channel[]): boolean`
  - `authorityOf(defined: ReadonlySet<Center>, channels: readonly Channel[]): HdAuthority`
  - `deriveFromGates(gates: ReadonlySet<number>): Derivation`

- [ ] **Step 1: Write the failing test**

The 15 rule cases are `research-local/eval/human-design/results/mechanics-check.txt`; the Ego cases follow natalengine #19 and §6.2.

`packages/engine/test/hd/derive.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { deriveFromGates } from '../../src/hd/derive.ts';
import type { HdAuthority, HdDefinition, HdType } from '../../src/hd/types.ts';

const RULE_CASES: [number[], HdType, HdAuthority, HdDefinition][] = [
  [[], 'reflector', 'lunar', 'none'],
  [[1, 41, 3], 'reflector', 'lunar', 'none'],
  [[5, 15], 'generator', 'sacral', 'single'],
  [[34, 20], 'manifesting-generator', 'sacral', 'single'],
  [[34, 20, 30, 41], 'manifesting-generator', 'emotional', 'split'],
  [[21, 45], 'manifestor', 'ego-manifested', 'single'],
  [[35, 36], 'manifestor', 'emotional', 'single'],
  [[25, 51], 'projector', 'ego-projected', 'single'],
  [[7, 31], 'projector', 'self-projected', 'single'],
  [[23, 43], 'projector', 'mental', 'single'],
  [[61, 24, 23, 43], 'projector', 'mental', 'single'],
  [[18, 58], 'projector', 'splenic', 'single'],
  [[57, 20], 'projector', 'splenic', 'single'],
  [[59, 6, 12, 22], 'manifesting-generator', 'emotional', 'single'],
  [[5, 15, 30, 41, 11, 56], 'generator', 'emotional', 'triple-split'],
];

describe('derivation from active gates (15 published rule cases)', () => {
  it.each(RULE_CASES)('gates %j give %s, %s, %s', (gates, type, authority, definition) => {
    const d = deriveFromGates(new Set(gates));
    expect([d.type, d.authority, d.definition]).toEqual([type, authority, definition]);
  });
});

describe('Ego authority (natalengine 19)', () => {
  it('is Ego Manifested when the Heart reaches the Throat directly', () => {
    expect(deriveFromGates(new Set([21, 45])).authority).toBe('ego-manifested');
  });

  it('is Ego Manifested when the Heart reaches the Throat through the G', () => {
    const d = deriveFromGates(new Set([25, 51, 1, 8]));
    expect([d.type, d.authority]).toEqual(['manifestor', 'ego-manifested']);
  });

  it('is Ego Projected, not Self-projected, for Heart to G without the Throat', () => {
    expect(deriveFromGates(new Set([25, 51])).authority).toBe('ego-projected');
  });
});

describe('channels and centers', () => {
  it('lists active channels low gate first in table order', () => {
    expect(deriveFromGates(new Set([57, 10, 20, 34])).channels).toEqual([[10, 20], [10, 34], [10, 57], [20, 34], [20, 57], [34, 57]]);
  });

  it('defines only the centers on active channels', () => {
    expect([...deriveFromGates(new Set([34, 20, 1])).definedCenters].sort()).toEqual(['sacral', 'throat']);
  });

  it('counts four separate areas as quadruple-split', () => {
    expect(deriveFromGates(new Set([5, 15, 30, 41, 11, 56, 26, 44])).definition).toBe('quadruple-split');
  });
});
```

The quadruple case by hand: 5-15 (sacral-G), 30-41 (solar plexus-root), 11-56 (ajna-throat) and 26-44 (heart-spleen) share no center, so four areas.

- [ ] **Step 2: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/hd/derive.test.ts`
Expected: FAIL, cannot resolve `derive.ts`.

- [ ] **Step 3: Implement**

`packages/engine/src/hd/derive.ts`:

```ts
import type { Center, Channel, HdAuthority, HdDefinition, HdType } from './types.ts';
import { CHANNELS, channelCenters, countComponents, motorReachesThroat } from './vendor/mechanics.ts';

export type Derivation = {
  definedCenters: ReadonlySet<Center>;
  channels: [number, number][];
  type: HdType;
  authority: HdAuthority;
  definition: HdDefinition;
};

const G_TO_THROAT: readonly Channel[] = [[1, 8], [7, 31], [10, 20], [13, 33]];
const DEFINITIONS: readonly HdDefinition[] = ['none', 'single', 'split', 'triple-split', 'quadruple-split'];

function hasChannel(channels: readonly Channel[], [a, b]: Channel): boolean {
  return channels.some(([x, y]) => x === a && y === b);
}

export function activeChannels(gates: ReadonlySet<number>): [number, number][] {
  return CHANNELS.filter(([a, b]) => gates.has(a) && gates.has(b)).map(([a, b]): [number, number] => [a, b]);
}

export function heartReachesThroat(channels: readonly Channel[]): boolean {
  if (hasChannel(channels, [21, 45])) return true;
  return hasChannel(channels, [25, 51]) && G_TO_THROAT.some((channel) => hasChannel(channels, channel));
}

export function authorityOf(defined: ReadonlySet<Center>, channels: readonly Channel[]): HdAuthority {
  if (defined.has('solar-plexus')) return 'emotional';
  if (defined.has('sacral')) return 'sacral';
  if (defined.has('spleen')) return 'splenic';
  if (defined.has('heart')) return heartReachesThroat(channels) ? 'ego-manifested' : 'ego-projected';
  if (defined.has('g')) return 'self-projected';
  if (defined.size === 0) return 'lunar';
  return 'mental';
}

function typeOf(defined: ReadonlySet<Center>, channels: readonly Channel[]): HdType {
  if (defined.size === 0) return 'reflector';
  const motorThroat = motorReachesThroat(channels);
  if (defined.has('sacral')) return motorThroat ? 'manifesting-generator' : 'generator';
  return motorThroat ? 'manifestor' : 'projector';
}

export function deriveFromGates(gates: ReadonlySet<number>): Derivation {
  const channels = activeChannels(gates);
  const definedCenters = new Set(channels.flatMap((channel) => channelCenters(channel)));
  const components = countComponents(definedCenters, channels);
  return {
    definedCenters,
    channels,
    type: typeOf(definedCenters, channels),
    authority: authorityOf(definedCenters, channels),
    definition: DEFINITIONS[Math.min(components, 4)],
  };
}
```

- [ ] **Step 4: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/hd/derive.ts packages/engine/test/hd/derive.test.ts
git commit -m "feat(engine): derive HD type, authority and definition with the Ego fix" -m "Ego Manifested needs the Heart to reach the Throat, directly or through the G; Heart to G alone is Ego Projected. The old engine and natalengine 19 returned Self-projected there." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: Human Design chart from the core: design instant and 26 activations

**Files:**
- Create: `packages/engine/src/hd/human-design.ts`, `packages/engine/test/helpers/crossing.ts`, `packages/engine/test/fixtures/hd-jovian.json`
- Test: `packages/engine/test/hd/human-design.test.ts`

**Interfaces:**
- Consumes: `PositionCore`, `TROPICAL` (Task 4); `Moment`, `momentFromJd`, `isoFromUnixMs`, `parseUtc`, `unixMsOf` (Task 2); `deriveFromGates` (Task 9); `gateOf`, `lineOf`, `crossAngleOf`, `INCARNATION_CROSSES` (Task 8); test helpers `de440Of`, `inputOf`, `utFromTt`, `ttFromUt` (Task 7).
- Produces:
  - `DESIGN_ARC_DEG = 88`
  - `designMoment(core: PositionCore, birth: Moment): Moment` (`sunCrossing(sunLon − 88°, birth − 100 days)`)
  - `activationsAt(core: PositionCore, jdUt: number, side: HdSide, node: 'true' | 'mean'): Activation[]` (13, in `HD_BODIES` order; Earth = Sun + 180°, south node = north node + 180°)
  - `chartFromActivations(activations: readonly Activation[], designUtc: string | null): HumanDesignChart`
  - `computeHumanDesign(core: PositionCore, birth: Moment, options: { node: 'true' | 'mean' }): HumanDesignChart`
  - test helper `momentOf(core: PositionCore, utc: string): Moment`; `bisectInstant(isBefore: (jd: number) => boolean, lo: number, hi: number): number`
  - fixture `hd-jovian.json`: `{ meta, charts: { id: string; gmtUtc: string; source: string; lat: number | null; lon: number | null; nodeSplitSides: HdSide[]; personality: Record<HdBody, string>; design: Record<HdBody, string> }[] }` (`nodeSplitSides` lists the sides whose north-node line differs between true and mean node)

- [ ] **Step 1: Seed the Jovian fixture with Ra Uru Hu**

The values are the Jovian Archive calculator output for Ra Uru Hu as transcribed in hd-mcp's tests (second-hand; see `research-local/eval/human-design/scripts/ra-jovian-check.mjs`).

`packages/engine/test/fixtures/hd-jovian.json`:

```json
{
  "meta": {
    "convention": "gate.line per activation as printed on the Jovian Archive chart; gmtUtc is the chart's GMT line",
    "policy": "PDFs are never committed; only people who have died are named, everyone else is a fixture ID"
  },
  "charts": [
    {
      "id": "ra-uru-hu",
      "gmtUtc": "1948-04-09T05:05:00Z",
      "source": "Jovian Archive calculator output as transcribed in hd-mcp tests/test_chart.py (JOVIAN_RA), retrieved 2026-12-14; second-hand",
      "lat": null,
      "lon": null,
      "nodeSplitSides": ["personality", "design"],
      "personality": {
        "sun": "51.5", "earth": "57.5", "moon": "51.1", "north-node": "2.1", "south-node": "1.1",
        "mercury": "25.3", "venus": "20.6", "mars": "7.6", "jupiter": "10.1", "saturn": "7.3",
        "uranus": "12.1", "neptune": "48.3", "pluto": "33.6"
      },
      "design": {
        "sun": "61.1", "earth": "62.1", "moon": "41.3", "north-node": "23.3", "south-node": "43.3",
        "mercury": "60.1", "venus": "49.5", "mars": "40.2", "jupiter": "26.1", "saturn": "4.3",
        "uranus": "12.1", "neptune": "48.4", "pluto": "7.2"
      }
    }
  ]
}
```

- [ ] **Step 2: Write the helpers and the failing test**

`packages/engine/test/helpers/crossing.ts`:

```ts
import { parseUtc, unixMsOf, type Moment } from '../../src/core/time.ts';
import type { PositionCore } from '../../src/core/types.ts';

export function momentOf(core: PositionCore, utc: string): Moment {
  const parts = parseUtc(utc, 'utc');
  return { jdUt: core.toJulian(parts).jdUt, unixMs: unixMsOf(parts) };
}

export function bisectInstant(isBefore: (jd: number) => boolean, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  while ((b - a) * 86_400 > 0.01) {
    const mid = (a + b) / 2;
    if (isBefore(mid)) a = mid;
    else b = mid;
  }
  return b;
}
```

`packages/engine/test/hd/human-design.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { angularDifference } from '../../src/core/angles.ts';
import { TROPICAL } from '../../src/core/types.ts';
import { activationsAt, computeHumanDesign, designMoment } from '../../src/hd/human-design.ts';
import { GATE_WHEEL_OFFSET, LINE_SPAN, gateOf, lineOf } from '../../src/hd/vendor/mechanics.ts';
import jovian from '../fixtures/hd-jovian.json';
import inputs from '../fixtures/inputs.json';
import { bisectInstant, momentOf } from '../helpers/crossing.ts';
import { de440Of, ttFromUt, utFromTt } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

function gateLines(chart: ReturnType<typeof computeHumanDesign>, side: 'personality' | 'design'): Record<string, string> {
  return Object.fromEntries(chart.activations.filter((a) => a.side === side).map((a) => [a.body, `${a.gate}.${a.line}`]));
}

describe('design instant', () => {
  it('is within 1 s of DE440 (Sun 88° earlier), compared at matched TT', () => {
    const misses = inputs.cases
      .filter((c) => c.utc >= '1800-04-01')
      .filter((c) => {
        const ref = de440Of(c.id);
        const birthUt = utFromTt(core, ref.jdTt);
        const design = designMoment(core, { jdUt: birthUt, unixMs: 0 });
        return Math.abs(ttFromUt(core, design.jdUt) - ref.designJdTt) * 86_400 > 1;
      });
    expect(misses.map((c) => c.id)).toEqual([]);
  });
});

describe('Ra Uru Hu against Jovian Archive', () => {
  const ra = jovian.charts[0];
  const chart = computeHumanDesign(core, momentOf(core, ra.gmtUtc), { node: 'true' });

  it('matches all 26 activations with the true node', () => {
    expect([gateLines(chart, 'personality'), gateLines(chart, 'design')]).toEqual([ra.personality, ra.design]);
  });

  it('derives the published type, authority, profile, definition and channels', () => {
    expect([chart.type, chart.authority, chart.profile, chart.definition]).toEqual([
      'manifestor', 'splenic', { personality: 5, design: 1 }, 'single',
    ]);
    expect(chart.channels).toEqual([[10, 20], [10, 57], [20, 57], [23, 43], [25, 51]]);
  });

  it('names the Left Angle Cross of the Clarion', () => {
    expect(chart.cross).toEqual({ angle: 'lax', gates: [51, 57, 61, 62], name: 'The Clarion' });
  });

  it('misses Jovian on a node line with the mean node (the old engine convention)', () => {
    const mean = computeHumanDesign(core, momentOf(core, ra.gmtUtc), { node: 'mean' });
    const nodes = (lines: Record<string, string>): string[] => [lines['north-node'], lines['south-node']];
    expect(nodes(gateLines(mean, 'personality'))).not.toEqual(nodes(ra.personality));
  });
});

describe('Ego authority regression instants', () => {
  it.each([
    ['1988-03-19T11:33:16Z', 'ego-projected'],
    ['1990-12-30T13:49:32Z', 'ego-manifested'],
    ['1969-04-29T19:28:35Z', 'ego-manifested'],
  ])('%s is %s', (utc, authority) => {
    expect(computeHumanDesign(core, momentOf(core, utc), { node: 'true' }).authority).toBe(authority);
  });
});

describe('line and gate edges at ±1 s', () => {
  it('moves the personality Sun to the next line exactly at the edge', () => {
    const start = momentOf(core, '2026-01-01T00:00:00Z');
    const sunLon = core.position(start.jdUt, 'sun', TROPICAL).lon;
    const steps = Math.ceil(angularDifference(sunLon, GATE_WHEEL_OFFSET) / LINE_SPAN + 1e-9);
    const edge = GATE_WHEEL_OFFSET + steps * LINE_SPAN;
    const at = core.sunCrossing(edge, start.jdUt);
    const sun = (jd: number) => activationsAt(core, jd, 'personality', 'true')[0];
    const before = sun(at - 1 / 86_400);
    const after = sun(at + 1 / 86_400);
    expect([before.gate, before.line]).toEqual([gateOf(edge - 1e-6), lineOf(edge - 1e-6)]);
    expect([after.gate, after.line]).toEqual([gateOf(edge + 1e-6), lineOf(edge + 1e-6)]);
  });

  it('moves the personality Moon to the next gate exactly at the edge', () => {
    const start = momentOf(core, '2026-01-01T00:00:00Z').jdUt;
    const moonGate = (jd: number) => activationsAt(core, jd, 'personality', 'true')[2].gate;
    const first = moonGate(start);
    const at = bisectInstant((jd) => moonGate(jd) === first, start, start + 1);
    expect(moonGate(at - 1 / 86_400)).toBe(first);
    expect(moonGate(at + 1 / 86_400)).not.toBe(first);
  });
});
```

- [ ] **Step 3: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/hd/human-design.test.ts`
Expected: FAIL, cannot resolve `human-design.ts`.

- [ ] **Step 4: Implement**

`packages/engine/src/hd/human-design.ts`:

```ts
import { norm360 } from '../core/angles.ts';
import { type Moment, isoFromUnixMs, momentFromJd } from '../core/time.ts';
import { type Body, type PositionCore, TROPICAL } from '../core/types.ts';
import { deriveFromGates } from './derive.ts';
import {
  type Activation, CENTERS, HD_BODIES, type HdBody, type HdSide, type HumanDesignChart,
} from './types.ts';
import { INCARNATION_CROSSES } from './vendor/incarnation-crosses.ts';
import { crossAngleOf, gateOf, lineOf } from './vendor/mechanics.ts';

export const DESIGN_ARC_DEG = 88;
const ANGLE_INDEX = { rax: 0, jx: 1, lax: 2 } as const;

export function designMoment(core: PositionCore, birth: Moment): Moment {
  const sunLon = core.position(birth.jdUt, 'sun', TROPICAL).lon;
  return momentFromJd(birth, core.sunCrossing(norm360(sunLon - DESIGN_ARC_DEG), birth.jdUt - 100));
}

function sourceOf(body: HdBody, node: 'true' | 'mean'): { body: Body; offset: number } {
  const nodeBody: Body = node === 'true' ? 'true-node' : 'mean-node';
  switch (body) {
    case 'earth':
      return { body: 'sun', offset: 180 };
    case 'north-node':
      return { body: nodeBody, offset: 0 };
    case 'south-node':
      return { body: nodeBody, offset: 180 };
    default:
      return { body, offset: 0 };
  }
}

export function activationsAt(core: PositionCore, jdUt: number, side: HdSide, node: 'true' | 'mean'): Activation[] {
  const longitudes = new Map<Body, number>();
  const lonOf = (body: Body): number => {
    const cached = longitudes.get(body);
    if (cached !== undefined) return cached;
    const lon = core.position(jdUt, body, TROPICAL).lon;
    longitudes.set(body, lon);
    return lon;
  };
  return HD_BODIES.map((body) => {
    const source = sourceOf(body, node);
    const lon = norm360(lonOf(source.body) + source.offset);
    return { side, body, lon, gate: gateOf(lon), line: lineOf(lon) };
  });
}

function find(activations: readonly Activation[], side: HdSide, body: HdBody): Activation {
  const found = activations.find((a) => a.side === side && a.body === body);
  if (!found) throw new Error(`missing ${side} ${body} activation`);
  return found;
}

export function chartFromActivations(activations: readonly Activation[], designUtc: string | null): HumanDesignChart {
  const derived = deriveFromGates(new Set(activations.map((a) => a.gate)));
  const pSun = find(activations, 'personality', 'sun');
  const pEarth = find(activations, 'personality', 'earth');
  const dSun = find(activations, 'design', 'sun');
  const dEarth = find(activations, 'design', 'earth');
  const angle = crossAngleOf(pSun.line, dSun.line);
  return {
    designUtc,
    activations: [...activations],
    type: derived.type,
    authority: derived.authority,
    profile: { personality: pSun.line, design: dSun.line },
    definition: derived.definition,
    centers: CENTERS.map((center) => ({ center, state: derived.definedCenters.has(center) ? 'defined' : 'open' })),
    channels: derived.channels,
    cross: {
      angle,
      gates: [pSun.gate, pEarth.gate, dSun.gate, dEarth.gate],
      name: INCARNATION_CROSSES[pSun.gate][ANGLE_INDEX[angle]],
    },
  };
}

export function computeHumanDesign(core: PositionCore, birth: Moment, options: { node: 'true' | 'mean' }): HumanDesignChart {
  const design = designMoment(core, birth);
  const activations = [
    ...activationsAt(core, birth.jdUt, 'personality', options.node),
    ...activationsAt(core, design.jdUt, 'design', options.node),
  ];
  return chartFromActivations(activations, isoFromUnixMs(design.unixMs));
}
```

- [ ] **Step 5: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS. If Ra misses one activation, compare the longitude with its line edge before suspecting the wheel; the evaluation matched 26/26 with the same convention.

```bash
git add packages/engine/src/hd/human-design.ts packages/engine/test/hd/human-design.test.ts packages/engine/test/helpers/crossing.ts packages/engine/test/fixtures/hd-jovian.json
git commit -m "feat(engine): Human Design chart from Swiss positions" -m "The vendored mechanics take 13 tropical longitudes per moment from the core; the design moment is the Sun crossing 88 degrees earlier. The true node matches Jovian Archive on Ra Uru Hu; the mean node, the old engine's convention, does not." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: New Jovian references (at least 20), collected in the maintainer's browser

This task has a human-paced, interactive part. Do not start the collection without the maintainer present.

**Files:**
- Create: `packages/engine/scripts/pick-jovian-targets.ts`, `packages/engine/scripts/jovian-targets.json` (generated, committed)
- Modify: `packages/engine/test/fixtures/hd-jovian.json` (append the collected charts)
- Test: `packages/engine/test/hd/jovian.test.ts`

**Interfaces:**
- Consumes: `loadRuntime` (Task 4); `activationsAt`, `designMoment`, `chartFromActivations` (Task 10).
- Produces: `jovian-targets.json`: `{ targets: { id: string; utc: string; city: string; zone: string; lat: number; lon: number; localTime: string; expected: { type: HdType; authority: HdAuthority }; nodeSplitSides: HdSide[] }[] }`.

- [ ] **Step 1: Write the failing coverage test**

`packages/engine/test/hd/jovian.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { computeHumanDesign } from '../../src/hd/human-design.ts';
import type { HumanDesignChart } from '../../src/hd/types.ts';
import jovian from '../fixtures/hd-jovian.json';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const TYPES = ['generator', 'manifesting-generator', 'projector', 'manifestor', 'reflector'];
const AUTHORITIES = ['emotional', 'sacral', 'splenic', 'ego-manifested', 'ego-projected', 'self-projected', 'mental', 'lunar'];
const ERAS: [string, string][] = [['1800', '1900'], ['1900', '1950'], ['1950', '2000'], ['2000', '2030']];

function gateLines(chart: HumanDesignChart, side: string): Record<string, string> {
  return Object.fromEntries(chart.activations.filter((a) => a.side === side).map((a) => [a.body, `${a.gate}.${a.line}`]));
}

const charts = jovian.charts.map((ref) => ({
  ref,
  chart: computeHumanDesign(core, momentOf(core, ref.gmtUtc), { node: 'true' }),
}));

describe('Jovian Archive references', () => {
  it('has Ra Uru Hu plus at least 20 new charts', () => {
    expect(charts.length).toBeGreaterThanOrEqual(21);
  });

  it('matches every activation with the true node', () => {
    const misses = charts.filter(({ ref, chart }) => {
      const same = JSON.stringify([gateLines(chart, 'personality'), gateLines(chart, 'design')]);
      return same !== JSON.stringify([ref.personality, ref.design]);
    });
    expect(misses.map(({ ref }) => ref.id)).toEqual([]);
  });

  it('covers every type and authority', () => {
    expect(new Set(charts.map(({ chart }) => chart.type))).toEqual(new Set(TYPES));
    expect(new Set(charts.map(({ chart }) => chart.authority))).toEqual(new Set(AUTHORITIES));
  });

  it('spans the eras from the 1800s to the 2020s and both hemispheres', () => {
    for (const [from, to] of ERAS) expect(charts.some(({ ref }) => ref.gmtUtc >= from && ref.gmtUtc < to)).toBe(true);
    expect(charts.some(({ ref }) => (ref.lat ?? 0) > 0)).toBe(true);
    expect(charts.some(({ ref }) => (ref.lat ?? 0) < 0)).toBe(true);
  });

  it('includes a new chart whose true and mean nodes fall in different lines, and the mean node misses it', () => {
    const split = charts.filter(({ ref }) => ref.nodeSplitSides.length > 0 && ref.id !== 'ra-uru-hu');
    expect(split.length).toBeGreaterThanOrEqual(1);
    for (const { ref } of split) {
      const mean = computeHumanDesign(core, momentOf(core, ref.gmtUtc), { node: 'mean' });
      for (const side of ref.nodeSplitSides as ('personality' | 'design')[]) {
        expect(gateLines(mean, side)['north-node']).not.toBe(ref[side]['north-node']);
      }
    }
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/hd/jovian.test.ts`
Expected: FAIL (only Ra is present).

- [ ] **Step 2: Write the target picker**

`packages/engine/scripts/pick-jovian-targets.ts`:

```ts
import { writeFileSync } from 'node:fs';
import { loadRuntime } from '../src/core/runtime.ts';
import { activationsAt, chartFromActivations, designMoment } from '../src/hd/human-design.ts';
import type { HdAuthority, HdType } from '../src/hd/types.ts';

type City = { city: string; zone: string; lat: number; lon: number };
const CITIES: readonly City[] = [
  { city: 'London, United Kingdom', zone: 'Europe/London', lat: 51.507, lon: -0.128 },
  { city: 'New York, United States', zone: 'America/New_York', lat: 40.713, lon: -74.006 },
  { city: 'Mexico City, Mexico', zone: 'America/Mexico_City', lat: 19.433, lon: -99.133 },
  { city: 'Lima, Peru', zone: 'America/Lima', lat: -12.046, lon: -77.043 },
  { city: 'Buenos Aires, Argentina', zone: 'America/Argentina/Buenos_Aires', lat: -34.604, lon: -58.382 },
  { city: 'Cape Town, South Africa', zone: 'Africa/Johannesburg', lat: -33.925, lon: 18.424 },
  { city: 'Nairobi, Kenya', zone: 'Africa/Nairobi', lat: -1.286, lon: 36.817 },
  { city: 'Cairo, Egypt', zone: 'Africa/Cairo', lat: 30.044, lon: 31.236 },
  { city: 'Mumbai, India', zone: 'Asia/Kolkata', lat: 19.076, lon: 72.878 },
  { city: 'Tokyo, Japan', zone: 'Asia/Tokyo', lat: 35.676, lon: 139.65 },
  { city: 'Sydney, Australia', zone: 'Australia/Sydney', lat: -33.869, lon: 151.209 },
  { city: 'Auckland, New Zealand', zone: 'Pacific/Auckland', lat: -36.848, lon: 174.763 },
];
const ERAS: readonly [number, number][] = [[1800, 1850], [1850, 1900], [1900, 1950], [1950, 2000], [2000, 2027]];
const MINIMUM = 20;

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function localTime(unixMs: number, zone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(unixMs));
}

const { core } = await loadRuntime();
const random = mulberry32(20261217);
const REQUIRED_TAGS = 5 + 8 + ERAS.length + 2 + 1;
const covered = new Set<string>();
const pairs = new Set<string>();
const picked: object[] = [];

for (let i = 0; i < 300_000; i++) {
  if (covered.size >= REQUIRED_TAGS && picked.length >= MINIMUM) break;
  const [fromYear, toYear] = ERAS[i % ERAS.length];
  const from = fromYear === 1800 ? Date.UTC(1800, 3, 1) : Date.UTC(fromYear, 0, 1);
  const unixMs = Math.floor((from + random() * (Date.UTC(toYear, 0, 1) - from)) / 60_000) * 60_000;
  const city = CITIES[Math.floor(random() * CITIES.length)];
  const birth = { jdUt: unixMs / 86_400_000 + 2440587.5, unixMs };
  const designJd = designMoment(core, birth).jdUt;
  const trueActs = [...activationsAt(core, birth.jdUt, 'personality', 'true'), ...activationsAt(core, designJd, 'design', 'true')];
  const meanActs = [...activationsAt(core, birth.jdUt, 'personality', 'mean'), ...activationsAt(core, designJd, 'design', 'mean')];
  const chart = chartFromActivations(trueActs, null);
  const nodeSplitSides = trueActs
    .filter((a, k) => a.body === 'north-node' && a.line !== meanActs[k].line)
    .map((a) => a.side);
  const tags = [
    `type:${chart.type}`, `authority:${chart.authority}`, `era:${fromYear}`, `hemisphere:${city.lat > 0 ? 'N' : 'S'}`,
    ...(nodeSplitSides.length > 0 ? ['node-split'] : []),
  ];
  const pair = `${chart.type}@${fromYear}`;
  const addsTag = tags.some((tag) => !covered.has(tag));
  const addsPair = covered.size >= REQUIRED_TAGS && !pairs.has(pair);
  if (!addsTag && !addsPair) continue;
  for (const tag of tags) covered.add(tag);
  pairs.add(pair);
  picked.push({
    id: `jovian-${String(picked.length + 1).padStart(2, '0')}`,
    utc: new Date(unixMs).toISOString().replace('.000Z', 'Z'),
    ...city,
    localTime: localTime(unixMs, city.zone),
    expected: { type: chart.type as HdType, authority: chart.authority as HdAuthority },
    nodeSplitSides,
  });
}

if (covered.size < REQUIRED_TAGS) throw new Error(`coverage incomplete: ${[...covered].sort().join(', ')}`);
if (picked.length < MINIMUM) throw new Error(`only ${picked.length} targets; raise the search size`);
writeFileSync(new URL('./jovian-targets.json', import.meta.url), `${JSON.stringify({ targets: picked }, null, 2)}\n`);
console.log(`wrote ${picked.length} targets covering ${covered.size} tags`);
```

The 21 required tags are 5 types, 8 authorities, 5 eras, 2 hemispheres and the node split. A candidate is taken when it adds an uncovered tag; once all 21 are covered, further candidates are taken only for a new (type, era) pair until 20 are picked. No random padding.

Run: `node packages/engine/scripts/pick-jovian-targets.ts`
Expected: `wrote N targets covering 21 tags`, N ≥ 20. Commit the script and `jovian-targets.json` before collecting.

- [ ] **Step 3: Collect the charts with the maintainer (interactive)**

Protocol, one target at a time:
1. The maintainer opens the Jovian Archive chart calculator in their own browser, signs in if needed, and confirms the site's terms allow generating these charts for verification.
2. Claude drives that browser tab through the Chrome DevTools MCP tools: name = the fixture ID (for example `jovian-07`), the target's `localTime` date and time, and its `city`. Never type a real person's name.
3. Read off the chart: 13 personality and 13 design gate.line values and the GMT line printed on the chart. Do not download or save the PDF anywhere in the repo.
4. Append one entry to `hd-jovian.json` `charts`: `id`, `gmtUtc` (from the chart's GMT line, `YYYY-MM-DDTHH:MM:00Z`), `source` (`"Jovian Archive chart calculator, collected 2026-12-NN"`), `lat`, `lon` (the city's), `nodeSplitSides` (from the target), and the 26 values.
5. Wait at least a minute before the next chart: human pace.

If the GMT line differs from the target's `utc` (Jovian resolved the time zone differently), keep the GMT line: tests run at the instant Jovian used.

- [ ] **Step 4: Run green**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS. A mismatch is evidence, not noise: check the longitude against the line edge, then the node convention, then the GMT line, before anything else.

- [ ] **Step 5: Commit**

```bash
git add packages/engine/scripts/pick-jovian-targets.ts packages/engine/scripts/jovian-targets.json packages/engine/test/fixtures/hd-jovian.json packages/engine/test/hd/jovian.test.ts
git commit -m "test(engine): new Jovian Archive references under fixture IDs" -m "The prototype engine picked at least 20 moments covering every type and authority, both Ego cases, Reflector, the 1800s to the 2020s, both hemispheres and a chart where true and mean nodes fall in different lines. Only gate.line values and each chart's GMT line are committed, never the PDFs." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 2 **Status** to Complete.

---

## Stage 3: Jyotish layer

**Goal:** our own Jyotish layer on Swiss sidereal positions: placements, vargas, dignity, whole-sign houses and lords, and Vimshottari maha and antar periods on Julian days, verified against PyJHora 5.0.6 with recorded settings.
**Success Criteria:** exact nakshatra, pada, D9 and D10 for all PyJHora cases; 234 lagnas within 1″; dasha boundaries within 1 s; Gandhi's first mahadasha and the antardasha running at birth are right.
**Tests:** `test/jyotish/*.test.ts`, `test/golden/jyotish.test.ts`.
**Status:** Complete

### Task 12: Jyotish tables and pure placements (sign, nakshatra, pada, D9, D10, houses)

**Files:**
- Create: `packages/engine/src/jyotish/tables.ts`, `packages/engine/src/jyotish/placements.ts`
- Test: `packages/engine/test/jyotish/placements.test.ts`

**Interfaces:**
- Consumes: `norm360` (Task 1).
- Produces (`tables.ts`): `SIGNS`, `type Sign`; `NAKSHATRAS`, `type Nakshatra`; `GRAHAS`, `type Graha`; `type PlanetGraha = Exclude<Graha, 'rahu' | 'ketu'>`; `SIGN_LORD: readonly PlanetGraha[]` (by sign index); `DASHA_SEQUENCE: readonly Graha[]`; `DASHA_YEARS: Readonly<Record<Graha, number>>`.
- Produces (`placements.ts`): `NAKSHATRA_SPAN`; `signIndex(lon: number): number`; `degreeInSign(lon: number): number`; `nakshatraOf(lon: number): { index: number; pada: number }`; `navamsaIndex(lon: number): number`; `dasamsaIndex(lon: number): number`; `wholeSignHouse(sign: number, lagnaSign: number): number`; `houseLords(lagnaSign: number): { house: number; lord: PlanetGraha }[]`.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/jyotish/placements.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  dasamsaIndex, houseLords, nakshatraOf, navamsaIndex, signIndex, wholeSignHouse,
} from '../../src/jyotish/placements.ts';
import { NAKSHATRAS, SIGNS } from '../../src/jyotish/tables.ts';

const EPS = 1e-9;
const sign = (i: number): string => SIGNS[i];
const nak = (lon: number): string => {
  const { index, pada } = nakshatraOf(lon);
  return `${NAKSHATRAS[index]}:${pada}`;
};

describe('signs', () => {
  it.each([[0, 'aries'], [30 - EPS, 'aries'], [30, 'taurus'], [359.9, 'pisces'], [-1, 'pisces']])('%d° is %s', (lon, name) => {
    expect(sign(signIndex(lon))).toBe(name);
  });
});

describe('nakshatras and padas at their edges', () => {
  it.each([
    [0, 'ashwini:1'],
    [360 / 27 - EPS, 'ashwini:4'],
    [360 / 27, 'bharani:1'],
    [120 - EPS, 'ashlesha:4'],
    [120, 'magha:1'],
    [360 - EPS, 'revati:4'],
  ])('%d° is %s', (lon, expected) => {
    expect(nak(lon)).toBe(expected);
  });
});

describe('D9 by Parashara', () => {
  it.each([
    [0, 'aries'],
    [30, 'capricorn'],
    [60, 'libra'],
    [45, 'taurus'],
    [30 + 10 / 3 - EPS, 'capricorn'],
    [30 + 10 / 3, 'aquarius'],
  ])('%d° falls in the %s navamsa', (lon, name) => {
    expect(sign(navamsaIndex(lon))).toBe(name);
  });
});

describe('D10 by Parashara', () => {
  it.each([
    [0, 'aries'],
    [45, 'gemini'],
    [33, 'aquarius'],
    [33 - EPS, 'capricorn'],
  ])('%d° falls in the %s dasamsa', (lon, name) => {
    expect(sign(dasamsaIndex(lon))).toBe(name);
  });
});

describe('whole-sign houses', () => {
  it('counts houses from the lagna sign', () => {
    expect(wholeSignHouse(3, 6)).toBe(10);
  });

  it('gives Saturn as lord of the 10th for an Aries lagna', () => {
    expect(houseLords(0)[9]).toEqual({ house: 10, lord: 'saturn' });
  });
});
```

- [ ] **Step 2: Run it red**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/jyotish/placements.test.ts`
Expected: FAIL, cannot resolve `placements.ts`.

- [ ] **Step 3: Implement**

`packages/engine/src/jyotish/tables.ts`:

```ts
export const SIGNS = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;
export type Sign = (typeof SIGNS)[number];

export const NAKSHATRAS = [
  'ashwini', 'bharani', 'krittika', 'rohini', 'mrigashira', 'ardra', 'punarvasu', 'pushya', 'ashlesha',
  'magha', 'purva-phalguni', 'uttara-phalguni', 'hasta', 'chitra', 'swati', 'vishakha', 'anuradha', 'jyeshtha',
  'mula', 'purva-ashadha', 'uttara-ashadha', 'shravana', 'dhanishta', 'shatabhisha', 'purva-bhadrapada', 'uttara-bhadrapada', 'revati',
] as const;
export type Nakshatra = (typeof NAKSHATRAS)[number];

export const GRAHAS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const;
export type Graha = (typeof GRAHAS)[number];
export type PlanetGraha = Exclude<Graha, 'rahu' | 'ketu'>;

export const SIGN_LORD: readonly PlanetGraha[] = [
  'mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter',
];

export const DASHA_SEQUENCE: readonly Graha[] = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury'];
export const DASHA_YEARS: Readonly<Record<Graha, number>> = {
  ketu: 7, venus: 20, sun: 6, moon: 10, mars: 7, rahu: 18, jupiter: 16, saturn: 19, mercury: 17,
};
```

`packages/engine/src/jyotish/placements.ts` (multiply before dividing so exact edges such as 30° or 120° land in the right bin):

```ts
import { norm360 } from '../core/angles.ts';
import { type PlanetGraha, SIGN_LORD } from './tables.ts';

export const NAKSHATRA_SPAN = 360 / 27;

export function signIndex(lon: number): number {
  return Math.min(Math.floor(norm360(lon) / 30), 11);
}

export function degreeInSign(lon: number): number {
  return norm360(lon) - signIndex(lon) * 30;
}

export function nakshatraOf(lon: number): { index: number; pada: number } {
  const x = norm360(lon);
  const index = Math.min(Math.floor((x * 27) / 360), 26);
  const pada = (Math.min(Math.floor((x * 108) / 360), 107) % 4) + 1;
  return { index, pada };
}

export function navamsaIndex(lon: number): number {
  return Math.min(Math.floor((norm360(lon) * 9) / 30), 107) % 12;
}

export function dasamsaIndex(lon: number): number {
  const sign = signIndex(lon);
  const part = Math.min(Math.floor(degreeInSign(lon) / 3), 9);
  const start = sign % 2 === 0 ? sign : sign + 8;
  return (start + part) % 12;
}

export function wholeSignHouse(sign: number, lagnaSign: number): number {
  return ((sign - lagnaSign + 12) % 12) + 1;
}

export function houseLords(lagnaSign: number): { house: number; lord: PlanetGraha }[] {
  return Array.from({ length: 12 }, (_, i) => ({ house: i + 1, lord: SIGN_LORD[(lagnaSign + i) % 12] }));
}
```

- [ ] **Step 4: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/jyotish packages/engine/test/jyotish/placements.test.ts
git commit -m "feat(engine): Jyotish placements, Parashara D9 and D10, whole-sign houses" -m "Pure functions over a sidereal longitude, tested at their edges. Multiplying before dividing keeps exact boundaries such as 30 or 120 degrees in the right sign and nakshatra." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 13: Dignity, checked against PyJHora's tables

**Files:**
- Create: `packages/engine/src/jyotish/dignity.ts`, `tools/references/jhora_offline.py`, `tools/references/pyjhora_tables.py`
- Create (generated): `packages/engine/test/fixtures/pyjhora-tables.json`
- Modify: `tools/references/pyproject.toml`, `tools/references/requirements.lock`
- Test: `packages/engine/test/jyotish/dignity.test.ts`

**Interfaces:**
- Consumes: `signIndex`, `degreeInSign` (Task 12); `SIGN_LORD`, `Graha`, `PlanetGraha` (Task 12).
- Produces: `type Dignity = 'exalted' | 'debilitated' | 'moolatrikona' | 'own' | 'friend' | 'neutral' | 'enemy'`; `EXALTATION_SIGN`, `MOOLATRIKONA: Readonly<Record<PlanetGraha, { sign: number; from: number; to: number }>>`, `NATURAL_FRIENDS`, `NATURAL_ENEMIES`; `dignityOf(graha: Graha, siderealLon: number): Dignity | null`.
- Produces `pyjhora-tables.json`: `{ meta, houseStrengths: Record<PlanetGraha, number[12]>, strengthCodes: Record<'own'|'exalted'|'friend'|'neutral'|'enemy'|'debilitated', number>, moolatrikona: Record<PlanetGraha, [number, number, number]>, friends, neutrals, enemies: Record<PlanetGraha, PlanetGraha[]> }`.

**Open question carried by this task:** §6.1 orders the checks "exalted, debilitated, moolatrikona, own…". Read literally with exaltation by whole sign, the Moon's moolatrikona (Taurus 3–30°) and Mercury's (Virgo 15–20°) can never be reported, and PyJHora's own sign table calls Mercury in Virgo "own", not exalted. The code below follows the spec literally and a test pins the disagreement. If the user chooses BPHS degree-bounded exaltation (Moon 0–3° Taurus, Mercury 0–15° Virgo), check exaltation by those ranges in `dignityOf` and update the pinned list.

PyJHora's sign table (`house_strengths_of_planets`) also departs from its own natural-friendship lists in two cells: Sun in Cancer (table says neutral, the Moon is the Sun's natural friend) and Venus in Sagittarius (table says friend, Jupiter is Venus's natural neutral). §6.1 says "natural friend, neutral or enemy of the sign lord", so the engine follows the friendship lists, which match PyJHora's exactly, and the test pins those two cells as known differences.

- [ ] **Step 1: Generate PyJHora's tables**

Add PyJHora to `tools/references/pyproject.toml` dependencies: `dependencies = ["skyfield==1.55", "PyJHora==5.0.6"]`, then re-lock and sync:

```bash
cd tools/references
uv pip compile pyproject.toml --generate-hashes -o requirements.lock
uv pip sync --require-hashes requirements.lock
```

`tools/references/jhora_offline.py` (import before any `jhora` module; PyJHora's utils import network clients at import time):

```python
"""Replace PyJHora's network-capable imports with inert stubs so nothing can call out."""
import sys
import types


def _refuse(*_args, **_kwargs):
    raise RuntimeError("network disabled in yuhd reference generation")


for _name in ("requests", "geocoder", "certifi", "timezonefinder", "geopy", "geopy.geocoders"):
    _module = types.ModuleType(_name)
    _module.__getattr__ = lambda _attr: _refuse
    sys.modules[_name] = _module
sys.modules["timezonefinder"].TimezoneFinder = _refuse
sys.modules["geopy.geocoders"].Nominatim = _refuse
sys.modules["requests"].RequestException = RuntimeError
```

`tools/references/pyjhora_tables.py`:

```python
"""PyJHora 5.0.6 dignity tables for the engine's dignity test (spec section 6.1).

usage: .venv/bin/python -I pyjhora_tables.py
"""
import jhora_offline  # noqa: F401
from jhora import const

from common import package_versions, write_fixture

PLANETS = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]


def by_planet(rows):
    return {PLANETS[i]: [PLANETS[j] for j in rows[i]] for i in range(7)}


def main() -> None:
    payload = {
        "houseStrengths": {PLANETS[i]: list(const.house_strengths_of_planets[i]) for i in range(7)},
        "strengthCodes": {
            "own": const._OWNER_RULER, "exalted": const._EXALTED_UCCHAM, "friend": const._FRIEND,
            "neutral": const._NEUTRAL_SAMAM, "enemy": const._ENEMY, "debilitated": const._DEBILITATED_NEECHAM,
        },
        "moolatrikona": {PLANETS[i]: list(const.moola_trikona_range_of_planets[i]) for i in range(7)},
        "friends": by_planet(const._friendly_planets),
        "neutrals": by_planet(const._neutral_planets),
        "enemies": by_planet(const._enemy_planets),
    }
    write_fixture("pyjhora-tables.json", {**package_versions("PyJHora"), "source": "jhora/const.py"}, payload)


if __name__ == "__main__":
    main()
```

Run: `cd tools/references && .venv/bin/python -I pyjhora_tables.py`
Expected: `wrote .../pyjhora-tables.json`; `moolatrikona.moon` is `[1, 3.0, 30.0]`.

- [ ] **Step 2: Write the failing test**

`packages/engine/test/jyotish/dignity.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { MOOLATRIKONA, NATURAL_ENEMIES, NATURAL_FRIENDS, dignityOf } from '../../src/jyotish/dignity.ts';
import { type PlanetGraha, SIGNS } from '../../src/jyotish/tables.ts';
import tables from '../fixtures/pyjhora-tables.json';

const PLANETS: readonly PlanetGraha[] = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
const codeName = new Map(Object.entries(tables.strengthCodes).map(([name, code]) => [code, name]));

describe('tables against PyJHora 5.0.6', () => {
  it('uses the same moolatrikona ranges', () => {
    for (const p of PLANETS) {
      const { sign, from, to } = MOOLATRIKONA[p];
      expect([sign, from, to]).toEqual(tables.moolatrikona[p]);
    }
  });

  it('uses the same natural friends and enemies', () => {
    for (const p of PLANETS) {
      expect([...NATURAL_FRIENDS[p]].sort()).toEqual([...tables.friends[p]].sort());
      expect([...NATURAL_ENEMIES[p]].sort()).toEqual([...tables.enemies[p]].sort());
    }
  });

  it('differs from the sign table only in three known cells', () => {
    const disagreements: string[] = [];
    for (const p of PLANETS) {
      tables.houseStrengths[p].forEach((code, sign) => {
        const theirs = codeName.get(code);
        const ours = dignityOf(p, sign * 30 + 25);
        if (theirs !== ours) disagreements.push(`${p}:${SIGNS[sign]}:${theirs}->${ours}`);
      });
    }
    expect(disagreements).toEqual([
      'sun:cancer:neutral->friend',
      'mercury:virgo:own->exalted',
      'venus:sagittarius:friend->neutral',
    ]);
  });
});

describe('dignity rules', () => {
  it.each([
    ['sun', 4 * 30 + 10, 'moolatrikona'],
    ['sun', 4 * 30 + 25, 'own'],
    ['mars', 5, 'moolatrikona'],
    ['mars', 15, 'own'],
    ['moon', 30 + 10, 'exalted'],
    ['jupiter', 9 * 30 + 5, 'debilitated'],
    ['jupiter', 5 * 30 + 5, 'enemy'],
    ['sun', 2 * 30 + 5, 'neutral'],
  ] as const)('%s at %d° is %s', (graha, lon, dignity) => {
    expect(dignityOf(graha, lon)).toBe(dignity);
  });

  it('gives Rahu and Ketu no dignity in v1', () => {
    expect([dignityOf('rahu', 45), dignityOf('ketu', 225)]).toEqual([null, null]);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/jyotish/dignity.test.ts`
Expected: FAIL, cannot resolve `dignity.ts`.

- [ ] **Step 3: Implement**

`packages/engine/src/jyotish/dignity.ts`:

```ts
import { degreeInSign, signIndex } from './placements.ts';
import { type Graha, type PlanetGraha, SIGN_LORD } from './tables.ts';

export type Dignity = 'exalted' | 'debilitated' | 'moolatrikona' | 'own' | 'friend' | 'neutral' | 'enemy';

export const EXALTATION_SIGN: Readonly<Record<PlanetGraha, number>> = {
  sun: 0, moon: 1, mars: 9, mercury: 5, jupiter: 3, venus: 11, saturn: 6,
};

export const MOOLATRIKONA: Readonly<Record<PlanetGraha, { sign: number; from: number; to: number }>> = {
  sun: { sign: 4, from: 0, to: 20 },
  moon: { sign: 1, from: 3, to: 30 },
  mars: { sign: 0, from: 0, to: 12 },
  mercury: { sign: 5, from: 15, to: 20 },
  jupiter: { sign: 8, from: 0, to: 10 },
  venus: { sign: 6, from: 0, to: 15 },
  saturn: { sign: 10, from: 0, to: 20 },
};

const OWN_SIGNS: Readonly<Record<PlanetGraha, readonly number[]>> = {
  sun: [4], moon: [3], mars: [0, 7], mercury: [2, 5], jupiter: [8, 11], venus: [1, 6], saturn: [9, 10],
};

export const NATURAL_FRIENDS: Readonly<Record<PlanetGraha, readonly PlanetGraha[]>> = {
  sun: ['moon', 'mars', 'jupiter'],
  moon: ['sun', 'mercury'],
  mars: ['sun', 'moon', 'jupiter'],
  mercury: ['sun', 'venus'],
  jupiter: ['sun', 'moon', 'mars'],
  venus: ['mercury', 'saturn'],
  saturn: ['mercury', 'venus'],
};

export const NATURAL_ENEMIES: Readonly<Record<PlanetGraha, readonly PlanetGraha[]>> = {
  sun: ['venus', 'saturn'],
  moon: [],
  mars: ['mercury'],
  mercury: ['moon'],
  jupiter: ['mercury', 'venus'],
  venus: ['sun', 'moon'],
  saturn: ['sun', 'moon', 'mars'],
};

export function dignityOf(graha: Graha, siderealLon: number): Dignity | null {
  if (graha === 'rahu' || graha === 'ketu') return null;
  const sign = signIndex(siderealLon);
  const degree = degreeInSign(siderealLon);
  if (sign === EXALTATION_SIGN[graha]) return 'exalted';
  if (sign === (EXALTATION_SIGN[graha] + 6) % 12) return 'debilitated';
  const mt = MOOLATRIKONA[graha];
  if (sign === mt.sign && degree >= mt.from && degree < mt.to) return 'moolatrikona';
  if (OWN_SIGNS[graha].includes(sign)) return 'own';
  const lord = SIGN_LORD[sign];
  if (NATURAL_FRIENDS[graha].includes(lord)) return 'friend';
  if (NATURAL_ENEMIES[graha].includes(lord)) return 'enemy';
  return 'neutral';
}
```

- [ ] **Step 4: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/jyotish/dignity.ts packages/engine/test/jyotish/dignity.test.ts packages/engine/test/fixtures/pyjhora-tables.json tools/references
git commit -m "feat(engine): Jyotish dignity with BPHS moolatrikona ranges" -m "Exalted, debilitated, moolatrikona, own, then the natural relation to the sign lord, in the spec's order. The moolatrikona ranges and friendships are checked against PyJHora's tables. Three cells of PyJHora's sign table differ and are pinned: Mercury in Virgo while the exaltation rule is an open question, and Sun in Cancer and Venus in Sagittarius, where its sign table departs from its own friendship lists." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 14: Vimshottari maha and antar periods on Julian days

**Files:**
- Create: `packages/engine/src/jyotish/vimshottari.ts`
- Test: `packages/engine/test/jyotish/vimshottari.test.ts`
- Modify: `THIRD_PARTY_NOTICES.md`

**Interfaces:**
- Consumes: `DASHA_SEQUENCE`, `DASHA_YEARS`, `Graha` (Task 12); `norm360` (Task 1).
- Produces: `type DashaPeriod = { lord: Graha; startJd: number; endJd: number }`; `type MahaPeriod = DashaPeriod & { antars: DashaPeriod[] }`; `birthLordOf(moonSiderealLon: number): Graha`; `subPeriods(period: DashaPeriod): DashaPeriod[]`; `vimshottari(birthJdUt: number, moonSiderealLon: number, yearDays: number): MahaPeriod[]`.

- [ ] **Step 1: Write the failing test**

Gandhi's numbers: PyJHora gives the Mercury mahadasha from JD 2398711.0475909533 (1855-05-07) for his injected Moon at 117.964794° sidereal; the Mercury–Saturn antardasha runs from JD 2403937.2573991865 (1869-08-27) to 2404920.4057789533 (1872-05-06).

`packages/engine/test/jyotish/vimshottari.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { birthLordOf, subPeriods, vimshottari } from '../../src/jyotish/vimshottari.ts';

const GANDHI_BIRTH_JD = 2403972.606550926;
const GANDHI_MOON = 117.964794;
const YEAR = 365.256364;
const dayOf = (jd: number): string => new Date((jd - 2440587.5) * 86_400_000).toISOString().slice(0, 10);

describe('Vimshottari', () => {
  const mahas = vimshottari(GANDHI_BIRTH_JD, GANDHI_MOON, YEAR);

  it('takes the birth lord from the Moon nakshatra', () => {
    expect(birthLordOf(GANDHI_MOON)).toBe('mercury');
  });

  it('starts the first mahadasha at its true start, before birth', () => {
    expect(mahas[0].lord).toBe('mercury');
    expect(Math.abs(mahas[0].startJd - 2398711.0475909533) * 86_400).toBeLessThan(1);
    expect(dayOf(mahas[0].startJd)).toBe('1855-05-07');
  });

  it('runs the antardashas in full from that start, so the one at birth is right', () => {
    const running = mahas[0].antars.find((a) => a.startJd <= GANDHI_BIRTH_JD && GANDHI_BIRTH_JD < a.endJd);
    expect(running?.lord).toBe('saturn');
    expect(running && [dayOf(running.startJd), dayOf(running.endJd)]).toEqual(['1869-08-27', '1872-05-06']);
  });

  it('never rounds to midnight', () => {
    expect(mahas[0].startJd % 1).not.toBeCloseTo(0.5, 3);
  });

  it('spans 120 years of the chosen length', () => {
    expect((mahas[8].endJd - mahas[0].startJd) / YEAR).toBeCloseTo(120, 9);
  });

  it('fills each mahadasha exactly with its nine antardashas', () => {
    for (const maha of mahas) {
      expect(maha.antars).toHaveLength(9);
      expect(maha.antars[0].lord).toBe(maha.lord);
      expect(maha.antars[0].startJd).toBe(maha.startJd);
      expect(maha.antars[8].endJd).toBe(maha.endJd);
    }
  });

  it('splits any period by the 120-year proportions', () => {
    const subs = subPeriods({ lord: 'venus', startJd: 0, endJd: 120 });
    expect(subs.map((s) => s.endJd - s.startJd)).toEqual([20, 6, 10, 7, 18, 16, 19, 17, 7]);
  });

  it('scales with the year length', () => {
    const julian = vimshottari(GANDHI_BIRTH_JD, GANDHI_MOON, 365.25);
    expect((julian[8].endJd - julian[0].startJd) / 365.25).toBeCloseTo(120, 9);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/jyotish/vimshottari.test.ts`
Expected: FAIL, cannot resolve `vimshottari.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/jyotish/vimshottari.ts`:

```ts
/*
 * Vimshottari model follows @prisri/jyotish (ISC, https://github.com/prisriorg/jyotish): the first
 * mahadasha starts at its true start (birth minus the elapsed share of the lord's years) and its
 * antardashas run in full from there. All arithmetic is on Julian days, never rounded to midnight.
 */
import { norm360 } from '../core/angles.ts';
import { DASHA_SEQUENCE, DASHA_YEARS, type Graha } from './tables.ts';

export type DashaPeriod = { lord: Graha; startJd: number; endJd: number };
export type MahaPeriod = DashaPeriod & { antars: DashaPeriod[] };

const TOTAL_YEARS = 120;

function sequenceFrom(lord: Graha): Graha[] {
  const start = DASHA_SEQUENCE.indexOf(lord);
  return DASHA_SEQUENCE.map((_, i) => DASHA_SEQUENCE[(start + i) % DASHA_SEQUENCE.length]);
}

function nakshatraPosition(moonSiderealLon: number): number {
  return (norm360(moonSiderealLon) * 27) / 360;
}

export function birthLordOf(moonSiderealLon: number): Graha {
  return DASHA_SEQUENCE[Math.floor(nakshatraPosition(moonSiderealLon)) % DASHA_SEQUENCE.length];
}

export function subPeriods(period: DashaPeriod): DashaPeriod[] {
  const span = period.endJd - period.startJd;
  let start = period.startJd;
  return sequenceFrom(period.lord).map((lord, i, lords) => {
    const end = i === lords.length - 1 ? period.endJd : start + (span * DASHA_YEARS[lord]) / TOTAL_YEARS;
    const sub = { lord, startJd: start, endJd: end };
    start = end;
    return sub;
  });
}

export function vimshottari(birthJdUt: number, moonSiderealLon: number, yearDays: number): MahaPeriod[] {
  const position = nakshatraPosition(moonSiderealLon);
  const elapsed = position - Math.floor(position);
  const first = birthLordOf(moonSiderealLon);
  let start = birthJdUt - elapsed * DASHA_YEARS[first] * yearDays;
  return sequenceFrom(first).map((lord) => {
    const maha = { lord, startJd: start, endJd: start + DASHA_YEARS[lord] * yearDays };
    start = maha.endJd;
    return { ...maha, antars: subPeriods(maha) };
  });
}
```

- [ ] **Step 3: Run green, add the attribution, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

Append to `THIRD_PARTY_NOTICES.md`:

```markdown
| @prisri/jyotish dasha model | ISC | Model followed in `packages/engine/src/jyotish/vimshottari.ts`, attribution in the source header |
```

```bash
git add packages/engine/src/jyotish/vimshottari.ts packages/engine/test/jyotish/vimshottari.test.ts THIRD_PARTY_NOTICES.md
git commit -m "feat(engine): Vimshottari periods from the true first-mahadasha start" -m "The first mahadasha starts before birth by the elapsed share of its lord's years, and its antardashas run in full from that start, so the one running at birth is right (the astrology-insights bug). Julian-day arithmetic with no rounding to midnight (the openastrology-library bug). Year length 365.256364 days, switchable." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 15: PyJHora end-to-end reference fixtures

Run by hand. Reads the committed `inputs.json`; writes `pyjhora-reference.json`.

**Files:**
- Create: `tools/references/pyjhora_reference.py`
- Create (generated): `packages/engine/test/fixtures/pyjhora-reference.json`

**Interfaces:**
- Produces `pyjhora-reference.json`: `{ meta, cases: Record<id, { jdUt: number; lagna: Ref; grahas: Record<Graha, Ref>; vimshottari: [maha: Graha, antar: Graha, startJd: number, endJd: number][] }> }` with `Ref = { lon: number; nakshatra: [index0: number, pada: number]; d9: number; d10: number }` (sign indices 0–11). Only cases with both `lat` and `lon`.

- [ ] **Step 1: Write the generator**

`tools/references/pyjhora_reference.py`:

```python
"""PyJHora 5.0.6 end-to-end Jyotish reference (spec section 13).

Settings: LAHIRI ayanamsa, mean node, apparent positions (not FLG_TRUEPOS), dasha year
365.256364 days (MEAN_SIDEREAL_YEAR), D9 and D10 with chart_method 1. PyJHora's shipped
defaults differ (True Pushya, true node, FLG_TRUEPOS); every setting is set here and recorded.
pyswisseph reads the engine's own DE441 files. PyJHora builds its Julian day from civil time,
so the time is shifted by UT1-UTC: PyJHora then sees the same UT1 instant as the engine.

usage: .venv/bin/python -I pyjhora_reference.py
"""
import jhora_offline  # noqa: F401
from jhora import const

const.PLANET_POSITIONS_TRUE = False
const.set_node_mode(False)

import swisseph as swe  # noqa: E402
from jhora import utils  # noqa: E402
from jhora.horoscope.chart import charts  # noqa: E402
from jhora.horoscope.dhasa.graha import vimsottari  # noqa: E402
from jhora.panchanga import drik  # noqa: E402

from common import REPO, load_inputs, package_versions, parse_utc, write_fixture  # noqa: E402

NAMES = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"]


def ref_of(lon: float, d9: int, d10: int) -> dict:
    n, p, _ = drik.nakshatra_pada(lon)
    return {"lon": lon, "nakshatra": [n - 1, p], "d9": d9, "d10": d10}


def varga(fn, positions):
    return {str(k): r for k, (r, _) in fn(positions, chart_method=1)}


def main() -> None:
    swe.set_ephe_path(str(REPO / "packages" / "engine" / "ephe"))
    drik.set_ayanamsa_mode("LAHIRI")
    if hasattr(drik, "set_planet_list"):
        drik.set_planet_list(set_rahu_ketu_as_true_nodes=False)
    cases = {}
    for case in load_inputs():
        if case["lat"] is None or case["lon"] is None:
            continue
        t = parse_utc(case["utc"])
        second = t.second + t.microsecond / 1e6
        _jd_et, jd_ut1 = swe.utc_to_jd(t.year, t.month, t.day, t.hour, t.minute, second, swe.GREG_CAL)
        naive = swe.julday(t.year, t.month, t.day, t.hour + t.minute / 60 + second / 3600)
        dob = drik.Date(t.year, t.month, t.day)
        tob = (t.hour, t.minute, second + (jd_ut1 - naive) * 86400.0)
        jd = utils.julian_day_number(dob, tob)
        place = drik.Place("fixture", case["lat"], case["lon"], 0.0)
        rasi = charts.rasi_chart(jd, place)
        positions = [[k, (r, l)] for k, (r, l) in rasi]
        lons = {str(k): r * 30 + l for k, (r, l) in rasi}
        d9 = varga(charts.navamsa_chart, positions)
        d10 = varga(charts.dasamsa_chart, positions)
        _balance, rows = vimsottari.get_dhasa_antardhasa(
            dob, tob, place,
            dhasa_level_index=const.MAHA_DHASA_DEPTH.ANTARA,
            dhasa_duration_type=const.DHASA_YEAR_DURATION.MEAN_SIDEREAL_YEAR,
            return_exact_bounds=True,
        )
        cases[case["id"]] = {
            "jdUt": jd,
            "lagna": ref_of(lons["L"], d9["L"], d10["L"]),
            "grahas": {NAMES[i]: ref_of(lons[str(i)], d9[str(i)], d10[str(i)]) for i in range(9)},
            "vimshottari": [[NAMES[lords[0]], NAMES[lords[1]], start, end] for lords, start, end, _ in rows],
        }
    meta = {
        **package_versions("PyJHora", "pyswisseph"),
        "ayanamsa": "LAHIRI", "node": "mean", "positions": "apparent (PLANET_POSITIONS_TRUE = False)",
        "dashaYear": f"MEAN_SIDEREAL_YEAR = {const.sidereal_year} days", "vargaMethod": {"D9": 1, "D10": 1},
        "ephemeris": "packages/engine/ephe (DE441)",
    }
    write_fixture("pyjhora-reference.json", meta, {"cases": cases})


if __name__ == "__main__":
    main()
```

- [ ] **Step 2: Generate and sanity-check**

```bash
cd tools/references && .venv/bin/python -I pyjhora_reference.py && cd ../..
node -e 'const f=require("./packages/engine/test/fixtures/pyjhora-reference.json"); const ids=Object.keys(f.cases); console.log(ids.length, f.cases.gandhi.vimshottari[0]); if (Math.abs(f.cases.gandhi.jdUt - 2403972.606550926) > 1e-6) process.exit(1);'
```

Expected: `234` cases; Gandhi's first row is `["mercury","mercury",2398711.04…,…]`. If the shipped API names differ from the evaluation's (`get_dhasa_antardhasa`, `MAHA_DHASA_DEPTH`, `DHASA_YEAR_DURATION`), read `jhora/horoscope/dhasa/graha/vimsottari.py` in the venv and match it; do not change any setting.

- [ ] **Step 3: Commit**

```bash
git add tools/references/pyjhora_reference.py packages/engine/test/fixtures/pyjhora-reference.json
git commit -m "test(engine): PyJHora end-to-end Jyotish reference fixtures" -m "PyJHora 5.0.6 with every setting stated: Lahiri, mean node, apparent positions, the mean sidereal year and Parashara D9 and D10, reading the same DE441 files at the same UT1 instant. Its shipped defaults differ, so the settings travel in the fixture." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 16: Jyotish chart from the core, golden against PyJHora

**Files:**
- Create: `packages/engine/src/jyotish/jyotish.ts`
- Test: `packages/engine/test/jyotish/jyotish.test.ts`, `packages/engine/test/golden/jyotish.test.ts`

**Interfaces:**
- Consumes: `PositionCore`, `Ayanamsa`, `Body` (Task 4); `Moment`, `momentFromJd`, `isoFromUnixMs` (Task 2); placements (Task 12); `dignityOf`, `Dignity` (Task 13); `vimshottari`, `MahaPeriod`, `DashaPeriod` (Task 14); `norm360`.
- Produces:
  - `type JyotishConventions = { ayanamsa: Ayanamsa; node: 'mean' | 'true'; dashaYearDays: 365.256364 | 365.25 | 365.2425 }`
  - `type GrahaPlacement = { graha: Graha; lon: number | null; sign: Sign | null; degree: number | null; nakshatra: Nakshatra | null; pada: number | null; house: number | null; d9: Sign | null; vargottama: boolean | null; d10: Sign | null; dignity: Dignity | null; retrograde: boolean | null }`
  - `type LagnaPlacement = { lon: number; sign: Sign; nakshatra: Nakshatra; pada: number; d9: Sign; d10: Sign }`
  - `type DashaRange = { earliestUtc: string; latestUtc: string }`, `type DashaOut = { lord: Graha; startUtc: string; endUtc: string; startRange: DashaRange | null }`, `type MahaOut = DashaOut & { antars: DashaOut[] }`
  - `type JyotishChart = { ayanamsaDeg: number; lagna: LagnaPlacement | null; grahas: GrahaPlacement[]; houseLords: { house: number; lord: PlanetGraha }[] | null; dashas: MahaOut[] | null }`
  - `grahaLongitude(core: PositionCore, jdUt: number, graha: Graha, conventions: JyotishConventions): { lon: number; speed: number }`
  - `placementOf(graha: Graha, lon: number, speed: number, lagnaSign: number | null): GrahaPlacement`
  - `dashasOut(anchor: Moment, mahas: readonly MahaPeriod[]): MahaOut[]`
  - `computeJyotish(core: PositionCore, birth: Moment, place: { lat: number; lon: number } | null, conventions: JyotishConventions): JyotishChart`

- [ ] **Step 1: Write the failing tests**

`packages/engine/test/jyotish/jyotish.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { computeJyotish, grahaLongitude } from '../../src/jyotish/jyotish.ts';
import { nakshatraOf, navamsaIndex } from '../../src/jyotish/placements.ts';
import { bisectInstant, momentOf } from '../helpers/crossing.ts';
import { inputOf } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const LAHIRI = { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 } as const;
const gandhi = inputOf('gandhi');
const chart = computeJyotish(core, momentOf(core, gandhi.utc), { lat: 21.6422, lon: 69.6093 }, LAHIRI);

describe("Gandhi's chart", () => {
  it('has the published Libra lagna and the Moon in Ashlesha', () => {
    expect(chart.lagna?.sign).toBe('libra');
    expect(chart.grahas.find((g) => g.graha === 'moon')?.nakshatra).toBe('ashlesha');
  });

  it('starts with the Mercury mahadasha on 1855-05-07', () => {
    expect(chart.dashas?.[0].lord).toBe('mercury');
    expect(chart.dashas?.[0].startUtc.slice(0, 10)).toBe('1855-05-07');
  });

  it('has Mercury-Saturn running at birth, 1869-08-27 to 1872-05-06', () => {
    const saturn = chart.dashas?.[0].antars.find((a) => a.lord === 'saturn');
    expect([saturn?.startUtc.slice(0, 10), saturn?.endUtc.slice(0, 10)]).toEqual(['1869-08-27', '1872-05-06']);
  });

  it('puts Ketu opposite Rahu with the same motion', () => {
    const rahu = chart.grahas.find((g) => g.graha === 'rahu');
    const ketu = chart.grahas.find((g) => g.graha === 'ketu');
    expect(((ketu?.lon ?? 0) - (rahu?.lon ?? 0) + 360) % 360).toBeCloseTo(180, 9);
    expect(ketu?.retrograde).toBe(rahu?.retrograde);
  });

  it('gives house lords for all 12 houses', () => {
    expect(chart.houseLords?.map((h) => h.house)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(chart.houseLords?.[0].lord).toBe('venus');
  });
});

describe('without a place', () => {
  it('leaves the lagna, houses and lords null', () => {
    const noPlace = computeJyotish(core, momentOf(core, gandhi.utc), null, LAHIRI);
    expect([noPlace.lagna, noPlace.houseLords, noPlace.grahas[0].house]).toEqual([null, null, null]);
  });
});

describe('edges at ±1 s', () => {
  const start = momentOf(core, '2026-01-01T00:00:00Z').jdUt;
  const second = 1 / 86_400;

  it('moves the Moon to the next pada and navamsa exactly at the edge', () => {
    const cell = (jd: number): string => {
      const lon = grahaLongitude(core, jd, 'moon', LAHIRI).lon;
      const { index, pada } = nakshatraOf(lon);
      return `${index}:${pada}:${navamsaIndex(lon)}`;
    };
    const first = cell(start);
    const at = bisectInstant((jd) => cell(jd) === first, start, start + 0.5);
    expect(cell(at - second)).toBe(first);
    expect(cell(at + second)).not.toBe(first);
  });

  it('moves the lagna to the next sign exactly at the edge', () => {
    const sign = (jd: number): string | undefined => computeJyotish(core, { jdUt: jd, unixMs: 0 }, { lat: 28.61, lon: 77.21 }, LAHIRI).lagna?.sign;
    const first = sign(start);
    const at = bisectInstant((jd) => sign(jd) === first, start, start + 0.25);
    expect(sign(at - second)).toBe(first);
    expect(sign(at + second)).not.toBe(first);
  });
});
```

`packages/engine/test/golden/jyotish.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { angularDifference, arcseconds } from '../../src/core/angles.ts';
import { computeJyotish, grahaLongitude } from '../../src/jyotish/jyotish.ts';
import { dasamsaIndex, nakshatraOf, navamsaIndex } from '../../src/jyotish/placements.ts';
import { GRAHAS } from '../../src/jyotish/tables.ts';
import { vimshottari } from '../../src/jyotish/vimshottari.ts';
import pyjhora from '../fixtures/pyjhora-reference.json';
import { momentOf } from '../helpers/crossing.ts';
import { inputOf } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const LAHIRI = { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 } as const;
const cases = Object.entries(pyjhora.cases);

function cell(lon: number): string {
  const { index, pada } = nakshatraOf(lon);
  return `${index}:${pada}:${navamsaIndex(lon)}:${dasamsaIndex(lon)}`;
}

describe('Jyotish against PyJHora 5.0.6', () => {
  it('covers the 234 cases with a place', () => {
    expect(cases).toHaveLength(234);
  });

  it('matches nakshatra, pada, D9 and D10 exactly for every graha', () => {
    const misses = cases.flatMap(([id, ref]) => {
      const birth = momentOf(core, inputOf(id).utc);
      return GRAHAS.filter((g) => {
        const ours = cell(grahaLongitude(core, birth.jdUt, g, LAHIRI).lon);
        const r = ref.grahas[g];
        return ours !== `${r.nakshatra[0]}:${r.nakshatra[1]}:${r.d9}:${r.d10}`;
      }).map((g) => `${id} ${g}`);
    });
    expect(misses).toEqual([]);
  });

  it('keeps every lagna within 1″ (the old engine was off by up to 4.4°)', () => {
    const misses = cases.filter(([id, ref]) => {
      const input = inputOf(id);
      const chart = computeJyotish(core, momentOf(core, input.utc), { lat: input.lat ?? 0, lon: input.lon ?? 0 }, LAHIRI);
      return Math.abs(arcseconds(angularDifference(chart.lagna?.lon ?? Number.NaN, ref.lagna.lon))) > 1;
    });
    expect(misses.map(([id]) => id)).toEqual([]);
  });

  it('keeps maha and antar boundaries within 1 s', () => {
    const misses = cases.filter(([id, ref]) => {
      const birth = momentOf(core, inputOf(id).utc);
      const moon = grahaLongitude(core, birth.jdUt, 'moon', LAHIRI).lon;
      const ours = vimshottari(birth.jdUt, moon, LAHIRI.dashaYearDays).flatMap((m) => m.antars.map((a) => [m.lord, a.lord, a.startJd]));
      return ref.vimshottari.some(([maha, antar, start], i) => {
        const [m, a, s] = ours[i];
        return m !== maha || a !== antar || Math.abs((s as number) - (start as number)) * 86_400 > 1;
      });
    });
    expect(misses.map(([id]) => id)).toEqual([]);
  });
});
```

If PyJHora's rows start at a different maha than ours (for example it lists from birth instead of the first maha's true start), align by the first row whose maha and antar match before comparing; record what you found in the test name. Do not loosen the 1 s tolerance.

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/jyotish/jyotish.test.ts test/golden/jyotish.test.ts`
Expected: FAIL, cannot resolve `jyotish.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/jyotish/jyotish.ts`:

```ts
import { norm360 } from '../core/angles.ts';
import { type Moment, isoFromUnixMs, momentFromJd } from '../core/time.ts';
import type { Ayanamsa, Body, PositionCore, Zodiac } from '../core/types.ts';
import { type Dignity, dignityOf } from './dignity.ts';
import {
  dasamsaIndex, degreeInSign, houseLords, nakshatraOf, navamsaIndex, signIndex, wholeSignHouse,
} from './placements.ts';
import { GRAHAS, type Graha, NAKSHATRAS, type Nakshatra, type PlanetGraha, SIGNS, type Sign } from './tables.ts';
import { type MahaPeriod, vimshottari } from './vimshottari.ts';

export type JyotishConventions = { ayanamsa: Ayanamsa; node: 'mean' | 'true'; dashaYearDays: 365.256364 | 365.25 | 365.2425 };
export type GrahaPlacement = {
  graha: Graha;
  lon: number | null;
  sign: Sign | null;
  degree: number | null;
  nakshatra: Nakshatra | null;
  pada: number | null;
  house: number | null;
  d9: Sign | null;
  vargottama: boolean | null;
  d10: Sign | null;
  dignity: Dignity | null;
  retrograde: boolean | null;
};
export type LagnaPlacement = { lon: number; sign: Sign; nakshatra: Nakshatra; pada: number; d9: Sign; d10: Sign };
export type DashaRange = { earliestUtc: string; latestUtc: string };
export type DashaOut = { lord: Graha; startUtc: string; endUtc: string; startRange: DashaRange | null };
export type MahaOut = DashaOut & { antars: DashaOut[] };
export type JyotishChart = {
  ayanamsaDeg: number;
  lagna: LagnaPlacement | null;
  grahas: GrahaPlacement[];
  houseLords: { house: number; lord: PlanetGraha }[] | null;
  dashas: MahaOut[] | null;
};

export function grahaLongitude(core: PositionCore, jdUt: number, graha: Graha, conventions: JyotishConventions): { lon: number; speed: number } {
  const zodiac: Zodiac = { kind: 'sidereal', ayanamsa: conventions.ayanamsa };
  const node: Body = conventions.node === 'mean' ? 'mean-node' : 'true-node';
  if (graha === 'rahu' || graha === 'ketu') {
    const rahu = core.position(jdUt, node, zodiac);
    return { lon: norm360(rahu.lon + (graha === 'ketu' ? 180 : 0)), speed: rahu.speed };
  }
  const p = core.position(jdUt, graha, zodiac);
  return { lon: p.lon, speed: p.speed };
}

export function placementOf(graha: Graha, lon: number, speed: number, lagnaSign: number | null): GrahaPlacement {
  const sign = signIndex(lon);
  const { index, pada } = nakshatraOf(lon);
  const d9 = navamsaIndex(lon);
  return {
    graha,
    lon,
    sign: SIGNS[sign],
    degree: degreeInSign(lon),
    nakshatra: NAKSHATRAS[index],
    pada,
    house: lagnaSign === null ? null : wholeSignHouse(sign, lagnaSign),
    d9: SIGNS[d9],
    vargottama: d9 === sign,
    d10: SIGNS[dasamsaIndex(lon)],
    dignity: dignityOf(graha, lon),
    retrograde: speed < 0,
  };
}

function lagnaOf(lon: number): LagnaPlacement {
  const { index, pada } = nakshatraOf(lon);
  return {
    lon, sign: SIGNS[signIndex(lon)], nakshatra: NAKSHATRAS[index], pada,
    d9: SIGNS[navamsaIndex(lon)], d10: SIGNS[dasamsaIndex(lon)],
  };
}

export function dashasOut(anchor: Moment, mahas: readonly MahaPeriod[]): MahaOut[] {
  const iso = (jd: number): string => isoFromUnixMs(momentFromJd(anchor, jd).unixMs);
  return mahas.map((maha) => ({
    lord: maha.lord,
    startUtc: iso(maha.startJd),
    endUtc: iso(maha.endJd),
    startRange: null,
    antars: maha.antars.map((a) => ({ lord: a.lord, startUtc: iso(a.startJd), endUtc: iso(a.endJd), startRange: null })),
  }));
}

export function computeJyotish(
  core: PositionCore,
  birth: Moment,
  place: { lat: number; lon: number } | null,
  conventions: JyotishConventions,
): JyotishChart {
  const zodiac: Zodiac = { kind: 'sidereal', ayanamsa: conventions.ayanamsa };
  const lagnaLon = place ? core.ascendant(birth.jdUt, place.lat, place.lon, zodiac).asc : null;
  const lagnaSign = lagnaLon === null ? null : signIndex(lagnaLon);
  const grahas = GRAHAS.map((graha) => {
    const { lon, speed } = grahaLongitude(core, birth.jdUt, graha, conventions);
    return placementOf(graha, lon, speed, lagnaSign);
  });
  const moonLon = grahaLongitude(core, birth.jdUt, 'moon', conventions).lon;
  return {
    ayanamsaDeg: core.ayanamsa(birth.jdUt, conventions.ayanamsa),
    lagna: lagnaLon === null ? null : lagnaOf(lagnaLon),
    grahas,
    houseLords: lagnaSign === null ? null : houseLords(lagnaSign),
    dashas: dashasOut(birth, vimshottari(birth.jdUt, moonLon, conventions.dashaYearDays)),
  };
}
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/jyotish/jyotish.ts packages/engine/test/jyotish/jyotish.test.ts packages/engine/test/golden/jyotish.test.ts
git commit -m "feat(engine): Jyotish chart from Swiss sidereal positions" -m "Grahas, lagna from sidereal houses_ex, whole-sign houses and lords, dignity, retrograde flags and Vimshottari periods. Golden against PyJHora 5.0.6: exact nakshatra, pada, D9 and D10, lagnas within 1 arcsecond and dasha boundaries within 1 s." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 3 **Status** to Complete.

---

## Stage 4: BaZi layer

**Goal:** tyme4ts 1.5.6 with the #46 patch behind a two-clock adapter (UTC+8 term clock for year, month and 起运; true solar time for day and hour), pillars with hidden stems and ten gods, clashes, luck pillars that are never assumed, and the `yuhd-simple-1` balance.
**Success Criteria:** the 1883 #46 case gives 壬戌 and a first luck pillar 辛酉 under one day; tyme4ts terms within 5 s of DE440 for 1800–2050; published charts exact; lunar-javascript agrees on 10,000 random instants.
**Tests:** `test/bazi/*.test.ts`, `test/golden/bazi.test.ts`.
**Status:** Complete

### Task 17: tyme4ts 1.5.6 with the getTerm() patch (#46)

**Files:**
- Modify: `packages/engine/package.json` (dependency), root `package.json` or `pnpm-workspace.yaml` (whichever `pnpm patch-commit` writes `patchedDependencies` to), `THIRD_PARTY_NOTICES.md`
- Create: `patches/tyme4ts@1.5.6.patch`
- Test: `packages/engine/test/bazi/tyme-patch.test.ts`

**Interfaces:**
- Produces: a patched `tyme4ts` whose `SolarTime.prototype.getTerm()` also steps forward when the next term's precise instant has passed.

- [ ] **Step 1: Add the dependency and write the failing test**

Run: `pnpm --filter @yuhd/engine add -E tyme4ts@1.5.6`

`packages/engine/test/bazi/tyme-patch.test.ts` (the 31 affected 节 are listed in `research-local/upstream-issues/out/tyme4ts-1.md`):

```ts
import { describe, expect, it } from 'vitest';
import { ChildLimit, Gender, SolarTerm, SolarTime } from 'tyme4ts';

const AFFECTED: [number, string][] = [
  [1701, '立冬'], [1704, '立秋'], [1708, '立秋'], [1712, '白露'], [1716, '白露'], [1718, '小暑'], [1720, '白露'],
  [1722, '寒露'], [1726, '寒露'], [1726, '立冬'], [1730, '寒露'], [1730, '立冬'], [1751, '寒露'], [1774, '白露'],
  [1781, '大雪'], [1784, '寒露'], [1817, '寒露'], [1824, '立秋'], [1829, '立冬'], [1836, '白露'], [1844, '芒种'],
  [1850, '寒露'], [1851, '大雪'], [1862, '立冬'], [1867, '小暑'], [1879, '小寒'], [1883, '寒露'], [1884, '大雪'],
  [1886, '立秋'], [1895, '立冬'], [1898, '白露'],
];
const month = (t: SolarTime): string => t.getLunarHour().getEightChar().getMonth().getName();

describe('tyme4ts getTerm() patch (upstream 46)', () => {
  it('gives 1883-10-08 23:30 (UTC+8) the 壬戌 month', () => {
    const t = SolarTime.fromYmdHms(1883, 10, 8, 23, 30, 0);
    expect([t.getTerm().getName(), month(t)]).toEqual(['寒露', '壬戌']);
  });

  it('starts a male first luck pillar 辛酉 in under one day', () => {
    const limit = ChildLimit.fromSolarTime(SolarTime.fromYmdHms(1883, 10, 8, 23, 30, 0), Gender.MAN);
    expect([limit.isForward(), limit.getYearCount(), limit.getMonthCount(), limit.getDayCount()]).toEqual([false, 0, 0, 0]);
    expect(limit.getStartDecadeFortune().getName()).toBe('辛酉');
  });

  it.each(AFFECTED)('changes the month one second after the %i %s instant', (year, name) => {
    const precise = SolarTerm.fromName(year, name).getJulianDay().getSolarTime();
    expect(month(precise.next(1))).not.toBe(month(precise.next(-1)));
  });

  it('changes the month within ±1 s of every jie, 1800-2399', () => {
    const misses: string[] = [];
    for (let year = 1800; year < 2400; year++) {
      for (let index = 1; index < 24; index += 2) {
        const precise = SolarTerm.fromIndex(year, index).getJulianDay().getSolarTime();
        if (month(precise.next(1)) === month(precise.next(-1))) misses.push(`${year}:${index}`);
      }
    }
    expect(misses).toEqual([]);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bazi/tyme-patch.test.ts`
Expected: FAIL: month `辛酉` instead of `壬戌`, and 31 edge failures.

- [ ] **Step 2: Patch with pnpm**

Run: `pnpm patch tyme4ts@1.5.6` and note the temporary directory it prints.

In that directory, edit both `dist/lib/index.mjs` and `dist/lib/index.cjs`. Find the `SolarTime` class's `getTerm()` (the one that starts `let term = this.getSolarDay().getTerm();`) and replace its body:

```js
  getTerm() {
    let term = this.getSolarDay().getTerm();
    if (this.isBefore(term.getJulianDay().getSolarTime())) {
      term = term.next(-1);
    } else {
      const next = term.next(1);
      if (!this.isBefore(next.getJulianDay().getSolarTime())) {
        term = next;
      }
    }
    return term;
  }
```

Run: `pnpm patch-commit <that directory>`
Expected: `patches/tyme4ts@1.5.6.patch` exists and `patchedDependencies` lists it.

- [ ] **Step 3: Run green, record the notice, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

Append to `THIRD_PARTY_NOTICES.md`:

```markdown
| tyme4ts 1.5.6 (6tail) | MIT | Dependency, with `patches/tyme4ts@1.5.6.patch` (getTerm fix, upstream issue 46); drop the patch when upstream ships a fix |
```

```bash
git add packages/engine/package.json pnpm-lock.yaml patches package.json pnpm-workspace.yaml THIRD_PARTY_NOTICES.md packages/engine/test/bazi/tyme-patch.test.ts
git commit -m "fix(engine): patch tyme4ts getTerm for terms that fall before their calendar day" -m "Without it, 31 jie between 1701 and 1898 give the old month pillar and the wrong qiyun for births between the precise term and midnight (tyme4ts issue 46). The three-line patch changed nothing on 200,000 random instants in the evaluation." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 18: Names and the two-clock adapter

**Files:**
- Create: `packages/engine/src/bazi/names.ts`, `packages/engine/src/bazi/clocks.ts`, `packages/engine/src/bazi/tyme.ts`
- Test: `packages/engine/test/bazi/clocks.test.ts`

**Interfaces:**
- Consumes: `Moment`, `PositionCore` (Tasks 2, 4).
- Produces (`names.ts`): `STEMS`, `type Stem`; `BRANCHES`, `type Branch`; `BAZI_ELEMENTS`, `type BaziElement` (`'wood' | 'fire' | 'earth' | 'metal' | 'water'`); `TEN_GODS`, `type TenGod` (tyme4ts `TenStar` index order); `type Polarity = 'yang' | 'yin'`; `type StemBranch = { stem: Stem; branch: Branch }`; `sixtyIndex(sb: StemBranch): number`; `stemBranchId(sb: StemBranch): string` (`'jia-xu'`).
- Produces (`clocks.ts`): `type WallClock = { year; month; day; hour; minute; second }`; `TERM_CLOCK_OFFSET_MINUTES = 480`; `wallClockAt(unixMs: number, offsetMinutes: number): WallClock` (floored to the whole second); `termClock(moment: Moment): WallClock`; `trueSolarOffsetMinutes(core: PositionCore, moment: Moment, lonDeg: number): number`; `trueSolarClock(core: PositionCore, moment: Moment, lonDeg: number): WallClock`; `formatWallClock(clock: WallClock): string`; `unixMsOfWallClock(clock: WallClock, offsetMinutes: number): number`.
- Produces (`tyme.ts`): `type DayRollover = '23:00' | '00:00'`; `type LuckStart = 'default' | 'china95' | 'lunar-sect1' | 'lunar-sect2'`; `solarTimeOf(clock: WallClock): SolarTime`; `eightCharAt(clock: WallClock, rollover: DayRollover): EightChar`; `childLimitAt(clock: WallClock, sex: 'male' | 'female', method: LuckStart): ChildLimit`. Both restore tyme4ts's global provider afterwards.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/bazi/clocks.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  formatWallClock, termClock, trueSolarClock, trueSolarOffsetMinutes, unixMsOfWallClock, wallClockAt,
} from '../../src/bazi/clocks.ts';
import { STEMS, sixtyIndex, stemBranchId } from '../../src/bazi/names.ts';
import { eightCharAt } from '../../src/bazi/tyme.ts';
import { LunarHour } from 'tyme4ts';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

describe('wall clocks', () => {
  it('floors to the whole second, never rounding across 23:00', () => {
    expect(formatWallClock(wallClockAt(Date.UTC(2000, 0, 1, 22, 59, 59, 999), 0))).toBe('2000-01-01T22:59:59');
  });

  it('reads the term clock on UTC+8', () => {
    expect(formatWallClock(termClock(momentOf(core, '1883-10-08T15:30:00Z')))).toBe('1883-10-08T23:30:00');
  });

  it('puts true solar time at longitude/15 h plus the equation of time', () => {
    const m = momentOf(core, '2026-11-03T12:00:00Z');
    expect(trueSolarOffsetMinutes(core, m, 15)).toBeCloseTo(60 + core.equationOfTimeMinutes(m.jdUt), 9);
    expect(formatWallClock(trueSolarClock(core, m, 0)).slice(11, 16)).toBe('12:16');
  });

  it('round-trips a wall clock to Unix milliseconds', () => {
    expect(unixMsOfWallClock(wallClockAt(1_000_000_000_000, 480), 480)).toBe(1_000_000_000_000);
  });
});

describe('names', () => {
  it('builds IDs and sixty-cycle positions', () => {
    expect(stemBranchId({ stem: 'jia', branch: 'xu' })).toBe('jia-xu');
    expect(sixtyIndex({ stem: 'jia', branch: 'zi' })).toBe(0);
    expect(sixtyIndex({ stem: 'gui', branch: 'hai' })).toBe(59);
    expect(STEMS).toHaveLength(10);
  });
});

describe('tyme4ts provider scoping', () => {
  it('restores the global eight-char provider after a 00:00-rollover call', () => {
    const before = LunarHour.provider;
    eightCharAt({ year: 2000, month: 6, day: 15, hour: 23, minute: 30, second: 0 }, '00:00');
    expect(LunarHour.provider).toBe(before);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bazi/clocks.test.ts`
Expected: FAIL, cannot resolve `clocks.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/bazi/names.ts`:

```ts
export const STEMS = ['jia', 'yi', 'bing', 'ding', 'wu', 'ji', 'geng', 'xin', 'ren', 'gui'] as const;
export type Stem = (typeof STEMS)[number];
export const BRANCHES = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'] as const;
export type Branch = (typeof BRANCHES)[number];
export const BAZI_ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water'] as const;
export type BaziElement = (typeof BAZI_ELEMENTS)[number];
export const TEN_GODS = [
  'bi-jian', 'jie-cai', 'shi-shen', 'shang-guan', 'pian-cai', 'zheng-cai', 'qi-sha', 'zheng-guan', 'pian-yin', 'zheng-yin',
] as const;
export type TenGod = (typeof TEN_GODS)[number];
export type Polarity = 'yang' | 'yin';
export type StemBranch = { stem: Stem; branch: Branch };

export function stemBranchId(sb: StemBranch): string {
  return `${sb.stem}-${sb.branch}`;
}

export function sixtyIndex(sb: StemBranch): number {
  const stem = STEMS.indexOf(sb.stem);
  const branch = BRANCHES.indexOf(sb.branch);
  for (let i = stem; i < 60; i += 10) if (i % 12 === branch) return i;
  throw new Error(`${stemBranchId(sb)} is not in the sixty cycle`);
}
```

`packages/engine/src/bazi/clocks.ts`:

```ts
import type { Moment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';

export type WallClock = { year: number; month: number; day: number; hour: number; minute: number; second: number };
export const TERM_CLOCK_OFFSET_MINUTES = 480;

export function wallClockAt(unixMs: number, offsetMinutes: number): WallClock {
  const d = new Date(Math.floor((unixMs + offsetMinutes * 60_000) / 1000) * 1000);
  return {
    year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
    hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(),
  };
}

export function unixMsOfWallClock(clock: WallClock, offsetMinutes: number): number {
  return Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second) - offsetMinutes * 60_000;
}

export function termClock(moment: Moment): WallClock {
  return wallClockAt(moment.unixMs, TERM_CLOCK_OFFSET_MINUTES);
}

export function trueSolarOffsetMinutes(core: PositionCore, moment: Moment, lonDeg: number): number {
  return lonDeg * 4 + core.equationOfTimeMinutes(moment.jdUt);
}

export function trueSolarClock(core: PositionCore, moment: Moment, lonDeg: number): WallClock {
  return wallClockAt(moment.unixMs, trueSolarOffsetMinutes(core, moment, lonDeg));
}

export function formatWallClock(clock: WallClock): string {
  const p = (n: number, width = 2): string => String(n).padStart(width, '0');
  return `${p(clock.year, 4)}-${p(clock.month)}-${p(clock.day)}T${p(clock.hour)}:${p(clock.minute)}:${p(clock.second)}`;
}
```

`packages/engine/src/bazi/tyme.ts`:

```ts
import {
  ChildLimit, China95ChildLimitProvider, DefaultChildLimitProvider, DefaultEightCharProvider, type EightChar, Gender,
  LunarHour, LunarSect1ChildLimitProvider, LunarSect2ChildLimitProvider, LunarSect2EightCharProvider, SolarTime,
} from 'tyme4ts';
import type { WallClock } from './clocks.ts';

export type DayRollover = '23:00' | '00:00';
export type LuckStart = 'default' | 'china95' | 'lunar-sect1' | 'lunar-sect2';

const CHILD_LIMIT_PROVIDERS = {
  default: () => new DefaultChildLimitProvider(),
  china95: () => new China95ChildLimitProvider(),
  'lunar-sect1': () => new LunarSect1ChildLimitProvider(),
  'lunar-sect2': () => new LunarSect2ChildLimitProvider(),
} as const;

export function solarTimeOf(clock: WallClock): SolarTime {
  return SolarTime.fromYmdHms(clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second);
}

export function eightCharAt(clock: WallClock, rollover: DayRollover): EightChar {
  const previous = LunarHour.provider;
  LunarHour.provider = rollover === '23:00' ? new DefaultEightCharProvider() : new LunarSect2EightCharProvider();
  try {
    return solarTimeOf(clock).getLunarHour().getEightChar();
  } finally {
    LunarHour.provider = previous;
  }
}

export function childLimitAt(clock: WallClock, sex: 'male' | 'female', method: LuckStart): ChildLimit {
  const previous = ChildLimit.provider;
  ChildLimit.provider = CHILD_LIMIT_PROVIDERS[method]();
  try {
    return ChildLimit.fromSolarTime(solarTimeOf(clock), sex === 'male' ? Gender.MAN : Gender.WOMAN);
  } finally {
    ChildLimit.provider = previous;
  }
}
```

The test expects `12:16` for true solar time at 0° on 2026-11-03 12:00 UT because the equation of time is about +16.4 minutes then (Task 5 pins it).

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/bazi packages/engine/test/bazi/clocks.test.ts
git commit -m "feat(engine): BaZi clock adapter and pinyin names" -m "Year, month and qiyun read the birth instant on tyme4ts's UTC+8 term clock; day and hour read true solar time from the core's equation of time. Both wall clocks are floored to the second so 23:00 is never crossed by rounding, and tyme4ts's global providers are restored after each call." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 19: Pillars, hidden stems, ten gods and clashes

**Files:**
- Create: `packages/engine/src/bazi/pillars.ts`
- Test: `packages/engine/test/bazi/pillars.test.ts`

**Interfaces:**
- Consumes: names, clocks, `eightCharAt`, `DayRollover` (Task 18); `PositionCore`, `Moment`.
- Produces:
  - `type PillarName = 'year' | 'month' | 'day' | 'hour'`, `PILLAR_NAMES`
  - `type HiddenStem = { stem: Stem; element: BaziElement; tenGod: TenGod | null }` (main, middle, residual order)
  - `type Pillar = { stem: Stem; branch: Branch; element: BaziElement; polarity: Polarity; branchElement: BaziElement; tenGod: TenGod | null; hidden: HiddenStem[] }`
  - `type PillarIds = Record<PillarName, StemBranch>`
  - `pillarIdsAt(core: PositionCore, moment: Moment, lonDeg: number, rollover: DayRollover): PillarIds`
  - `pillarOf(ids: StemBranch, dayMaster: Stem | null, isDayPillar: boolean): Pillar`
  - `clashesOf(ids: Partial<Record<PillarName, StemBranch | null>>): [PillarName, PillarName][]`

- [ ] **Step 1: Write the failing test**

`packages/engine/test/bazi/pillars.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { trueSolarOffsetMinutes } from '../../src/bazi/clocks.ts';
import { sixtyIndex, stemBranchId } from '../../src/bazi/names.ts';
import { clashesOf, pillarIdsAt, pillarOf } from '../../src/bazi/pillars.ts';
import { shiftMoment } from '../../src/core/time.ts';
import inputs from '../fixtures/inputs.json';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

describe('ten gods and hidden stems for a jia day master', () => {
  it('reads geng-chen as qi-sha with hidden wu, yi, gui', () => {
    const p = pillarOf({ stem: 'geng', branch: 'chen' }, 'jia', false);
    expect(p.tenGod).toBe('qi-sha');
    expect(p.hidden.map((h) => `${h.stem}:${h.tenGod}`)).toEqual(['wu:pian-cai', 'yi:jie-cai', 'gui:zheng-yin']);
  });

  it('reads ding-hai as shang-guan with hidden ren, jia', () => {
    const p = pillarOf({ stem: 'ding', branch: 'hai' }, 'jia', false);
    expect([p.tenGod, ...p.hidden.map((h) => h.stem)]).toEqual(['shang-guan', 'ren', 'jia']);
  });

  it('gives the day stem no ten god', () => {
    expect(pillarOf({ stem: 'jia', branch: 'xu' }, 'jia', true).tenGod).toBeNull();
  });

  it('gives element and polarity of the stem and the branch element', () => {
    const p = pillarOf({ stem: 'jia', branch: 'xu' }, 'jia', true);
    expect([p.element, p.polarity, p.branchElement]).toEqual(['wood', 'yang', 'earth']);
  });
});

describe('clashes', () => {
  it('finds chen-xu between year and day and between day and hour', () => {
    const ids = {
      year: { stem: 'geng', branch: 'chen' }, month: { stem: 'ding', branch: 'hai' },
      day: { stem: 'jia', branch: 'xu' }, hour: { stem: 'wu', branch: 'chen' },
    } as const;
    expect(clashesOf(ids)).toEqual([['year', 'day'], ['day', 'hour']]);
  });
});

describe('term clock, not true solar time, sets the month (old engine bug)', () => {
  const edges = inputs.cases.filter((c) => c.tags.includes('term-edge'));

  it('changes the month between the cases 3 minutes either side of each term', () => {
    const same: string[] = [];
    for (let i = 0; i < edges.length; i += 2) {
      const before = pillarIdsAt(core, momentOf(core, edges[i].utc), 0, '23:00').month;
      const after = pillarIdsAt(core, momentOf(core, edges[i + 1].utc), 0, '23:00').month;
      if (stemBranchId(before) === stemBranchId(after)) same.push(edges[i].id);
    }
    expect(same).toEqual([]);
  });

  it('does not depend on the birthplace longitude', () => {
    const moved = edges.filter((c) => {
      const m = momentOf(core, c.utc);
      return stemBranchId(pillarIdsAt(core, m, -170, '23:00').month) !== stemBranchId(pillarIdsAt(core, m, 170, '23:00').month);
    });
    expect(moved.map((c) => c.id)).toEqual([]);
  });
});

describe('23:00 true solar time at ±1 s', () => {
  const target = Date.UTC(2000, 5, 15, 23, 0, 0);
  let unixMs = target;
  for (let i = 0; i < 4; i++) {
    const m = { jdUt: unixMs / 86_400_000 + 2440587.5, unixMs };
    unixMs = target - trueSolarOffsetMinutes(core, m, 0) * 60_000;
  }
  const at = { jdUt: unixMs / 86_400_000 + 2440587.5, unixMs };
  const before = shiftMoment(at, -1);
  const after = shiftMoment(at, 1);

  it('rolls the day over at 23:00 by default', () => {
    const step = sixtyIndex(pillarIdsAt(core, after, 0, '23:00').day) - sixtyIndex(pillarIdsAt(core, before, 0, '23:00').day);
    expect((step + 60) % 60).toBe(1);
  });

  it('keeps the day until midnight with the 00:00 convention', () => {
    expect(pillarIdsAt(core, after, 0, '00:00').day).toEqual(pillarIdsAt(core, before, 0, '00:00').day);
  });

  it('starts the zi hour at 23:00 either way', () => {
    expect(pillarIdsAt(core, after, 0, '00:00').hour.branch).toBe('zi');
    expect(pillarIdsAt(core, before, 0, '00:00').hour.branch).toBe('hai');
  });
});

describe('births near the date line', () => {
  it('follow each place solar date: Suva is one day after Apia at the same instant', () => {
    const m = momentOf(core, '2000-06-15T00:00:00Z');
    const suva = pillarIdsAt(core, m, 178.44, '23:00').day;
    const apia = pillarIdsAt(core, m, -171.76, '23:00').day;
    expect((sixtyIndex(suva) - sixtyIndex(apia) + 60) % 60).toBe(1);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bazi/pillars.test.ts`
Expected: FAIL, cannot resolve `pillars.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/bazi/pillars.ts`:

```ts
import { EarthBranch, HeavenStem, type SixtyCycle, YinYang } from 'tyme4ts';
import type { Moment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import { termClock, trueSolarClock } from './clocks.ts';
import {
  BAZI_ELEMENTS, BRANCHES, type BaziElement, type Branch, type Polarity, STEMS, type Stem, type StemBranch, TEN_GODS, type TenGod,
} from './names.ts';
import { type DayRollover, eightCharAt } from './tyme.ts';

export type PillarName = 'year' | 'month' | 'day' | 'hour';
export const PILLAR_NAMES: readonly PillarName[] = ['year', 'month', 'day', 'hour'];
export type HiddenStem = { stem: Stem; element: BaziElement; tenGod: TenGod | null };
export type Pillar = {
  stem: Stem;
  branch: Branch;
  element: BaziElement;
  polarity: Polarity;
  branchElement: BaziElement;
  tenGod: TenGod | null;
  hidden: HiddenStem[];
};
export type PillarIds = Record<PillarName, StemBranch>;

function idsOf(cycle: SixtyCycle): StemBranch {
  return { stem: STEMS[cycle.getHeavenStem().getIndex()], branch: BRANCHES[cycle.getEarthBranch().getIndex()] };
}

export function pillarIdsAt(core: PositionCore, moment: Moment, lonDeg: number, rollover: DayRollover): PillarIds {
  const term = eightCharAt(termClock(moment), rollover);
  const solar = eightCharAt(trueSolarClock(core, moment, lonDeg), rollover);
  return { year: idsOf(term.getYear()), month: idsOf(term.getMonth()), day: idsOf(solar.getDay()), hour: idsOf(solar.getHour()) };
}

export function pillarOf(ids: StemBranch, dayMaster: Stem | null, isDayPillar: boolean): Pillar {
  const stem = HeavenStem.fromIndex(STEMS.indexOf(ids.stem));
  const branch = EarthBranch.fromIndex(BRANCHES.indexOf(ids.branch));
  const master = dayMaster === null ? null : HeavenStem.fromIndex(STEMS.indexOf(dayMaster));
  const tenGodOf = (target: HeavenStem): TenGod | null => (master ? TEN_GODS[master.getTenStar(target).getIndex()] : null);
  const hidden = [...branch.getHideHeavenStems()]
    .sort((a, b) => b.getType() - a.getType())
    .map((h) => {
      const s = h.getHeavenStem();
      return { stem: STEMS[s.getIndex()], element: BAZI_ELEMENTS[s.getElement().getIndex()], tenGod: tenGodOf(s) };
    });
  return {
    stem: ids.stem,
    branch: ids.branch,
    element: BAZI_ELEMENTS[stem.getElement().getIndex()],
    polarity: stem.getYinYang() === YinYang.YANG ? 'yang' : 'yin',
    branchElement: BAZI_ELEMENTS[branch.getElement().getIndex()],
    tenGod: isDayPillar ? null : tenGodOf(stem),
    hidden,
  };
}

export function clashesOf(ids: Partial<Record<PillarName, StemBranch | null>>): [PillarName, PillarName][] {
  const present = PILLAR_NAMES.filter((name) => ids[name]);
  const clashes: [PillarName, PillarName][] = [];
  present.forEach((a, i) => {
    for (const b of present.slice(i + 1)) {
      const branchA = BRANCHES.indexOf((ids[a] as StemBranch).branch);
      const branchB = BRANCHES.indexOf((ids[b] as StemBranch).branch);
      if ((branchA + 6) % 12 === branchB) clashes.push([a, b]);
    }
  });
  return clashes;
}
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/bazi/pillars.ts packages/engine/test/bazi/pillars.test.ts
git commit -m "feat(engine): BaZi pillars with hidden stems, ten gods and clashes" -m "Year and month come from the UTC+8 term clock and do not move with the birthplace; day and hour come from true solar time, so the 23:00 rollover and the date line follow the local sun. This fixes the old engine's term-clock bug near solar terms." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 20: Luck pillars, never assumed

**Files:**
- Create: `packages/engine/src/bazi/luck.ts`
- Test: `packages/engine/test/bazi/luck.test.ts`

**Interfaces:**
- Consumes: `childLimitAt`, `LuckStart` (Task 18); `termClock`, `unixMsOfWallClock`, `TERM_CLOCK_OFFSET_MINUTES` (Task 18); names; `isoFromUnixMs`, `Moment`.
- Produces:
  - `type LuckPillar = StemBranch & { startUtc: string; endUtc: string; startRange: { earliestUtc: string; latestUtc: string } | null }`
  - `type LuckPillars = { direction: 'forward' | 'backward'; startAge: { years: number; months: number; days: number }; startUtc: string; pillars: LuckPillar[] }` (ten pillars)
  - `computeLuck(birth: Moment, sex: 'male' | 'female', method: LuckStart): LuckPillars`

Each pillar starts 10·i calendar years after the 起运 instant on the UTC+8 clock and ends where the next starts (the spec gives no rule for the end instants; see the open questions).

- [ ] **Step 1: Write the failing test**

`packages/engine/test/bazi/luck.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { computeLuck } from '../../src/bazi/luck.ts';
import { sixtyIndex, stemBranchId } from '../../src/bazi/names.ts';
import inputs from '../fixtures/inputs.json';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const birth1883 = momentOf(core, '1883-10-08T15:30:00Z');

describe('luck pillars', () => {
  it('starts a male 1883-10-08 23:30 (UTC+8) chart backward with 辛酉 in under a day (tyme4ts 46)', () => {
    const luck = computeLuck(birth1883, 'male', 'default');
    expect([luck.direction, luck.startAge, stemBranchId(luck.pillars[0])]).toEqual([
      'backward', { years: 0, months: 0, days: 0 }, 'xin-you',
    ]);
    expect(Date.parse(luck.startUtc) - birth1883.unixMs).toBeLessThan(86_400_000);
  });

  it('runs a yin-year male backward and a yin-year female forward', () => {
    expect(computeLuck(birth1883, 'male', 'default').direction).toBe('backward');
    expect(computeLuck(birth1883, 'female', 'default').direction).toBe('forward');
  });

  it('gives ten consecutive pillars that tile time without gaps', () => {
    const luck = computeLuck(birth1883, 'female', 'default');
    expect(luck.pillars).toHaveLength(10);
    luck.pillars.forEach((p, i) => {
      if (i > 0) expect(sixtyIndex(p)).toBe((sixtyIndex(luck.pillars[i - 1]) + 1) % 60);
      if (i < 9) expect(p.endUtc).toBe(luck.pillars[i + 1].startUtc);
    });
    expect(luck.pillars[0].startUtc).toBe(luck.startUtc);
  });

  it('uses the real qiyun, not a fixed 3 years (old engine bug)', () => {
    const years = new Set(
      inputs.cases.filter((c) => c.tags.includes('random')).map((c) => computeLuck(momentOf(core, c.utc), 'male', 'default').startAge.years),
    );
    expect(years.size).toBeGreaterThanOrEqual(5);
  });

  it('switches the qiyun method', () => {
    const gandhi = momentOf(core, '1869-10-02T02:33:26Z');
    expect(computeLuck(gandhi, 'male', 'china95').startUtc).not.toBe(computeLuck(gandhi, 'male', 'default').startUtc);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bazi/luck.test.ts`
Expected: FAIL, cannot resolve `luck.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/bazi/luck.ts`:

```ts
import { isoFromUnixMs, type Moment } from '../core/time.ts';
import { TERM_CLOCK_OFFSET_MINUTES, type WallClock, termClock, unixMsOfWallClock } from './clocks.ts';
import { BRANCHES, STEMS, type StemBranch } from './names.ts';
import { type LuckStart, childLimitAt } from './tyme.ts';

export type LuckPillar = StemBranch & { startUtc: string; endUtc: string; startRange: { earliestUtc: string; latestUtc: string } | null };
export type LuckPillars = {
  direction: 'forward' | 'backward';
  startAge: { years: number; months: number; days: number };
  startUtc: string;
  pillars: LuckPillar[];
};

const COUNT = 10;

export function computeLuck(birth: Moment, sex: 'male' | 'female', method: LuckStart): LuckPillars {
  const limit = childLimitAt(termClock(birth), sex, method);
  const end = limit.getEndTime();
  const startWall: WallClock = {
    year: end.getYear(), month: end.getMonth(), day: end.getDay(), hour: end.getHour(), minute: end.getMinute(), second: end.getSecond(),
  };
  const startOf = (i: number): string =>
    isoFromUnixMs(unixMsOfWallClock({ ...startWall, year: startWall.year + 10 * i }, TERM_CLOCK_OFFSET_MINUTES));
  const first = limit.getStartDecadeFortune();
  const pillars = Array.from({ length: COUNT }, (_, i): LuckPillar => {
    const cycle = first.next(i).getSixtyCycle();
    return {
      stem: STEMS[cycle.getHeavenStem().getIndex()],
      branch: BRANCHES[cycle.getEarthBranch().getIndex()],
      startUtc: startOf(i),
      endUtc: startOf(i + 1),
      startRange: null,
    };
  });
  return {
    direction: limit.isForward() ? 'forward' : 'backward',
    startAge: { years: limit.getYearCount(), months: limit.getMonthCount(), days: limit.getDayCount() },
    startUtc: startOf(0),
    pillars,
  };
}
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/bazi/luck.ts packages/engine/test/bazi/luck.test.ts
git commit -m "feat(engine): BaZi luck pillars from the real qiyun" -m "Direction comes from year-stem polarity and sex; the start age and instant come from tyme4ts's Default provider (switchable), not the old engine's fixed 3 years. Luck pillars need sex and are never assumed; the caller omits them when sex is not given." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 21: Element balance, method yuhd-simple-1

**Files:**
- Create: `packages/engine/src/bazi/balance.ts`
- Test: `packages/engine/test/bazi/balance.test.ts`

**Interfaces:**
- Consumes: `Pillar`, `PillarName`, `PILLAR_NAMES`, `pillarOf` (Task 19); `BaziElement`, `BAZI_ELEMENTS` (Task 18).
- Produces:
  - `type Strength = 'strong' | 'balanced' | 'weak'`
  - `type Balance = { method: 'yuhd-simple-1'; weights: Record<BaziElement, number>; total: number; strongest: BaziElement[]; weakest: BaziElement[]; missing: BaziElement[]; supportShare: number; strength: Strength; favorable: BaziElement }`
  - `strengthOf(supportShare: number): Strength`
  - `favorableOf(strength: Strength, weights: Record<BaziElement, number>, dayMaster: BaziElement): BaziElement`
  - `computeBalance(pillars: Partial<Record<PillarName, Pillar | null>>, dayMaster: BaziElement): Balance`

Rules (§6.3): each stem 1; each branch 1 split over its hidden stems 0.6/0.3/0.1, 0.7/0.3 or 1; the month branch counts double (total 9 with four pillars, 7 without the hour). Support share = (day-master element + resource) / total; above 0.55 strong, below 0.45 weak. Favorable: weak → resource, strong → output, balanced → the lowest-weight of output, wealth, officer, first in that order on a tie. `strongest` and `weakest` list every element tied at the extreme.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/bazi/balance.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { computeBalance, favorableOf, strengthOf } from '../../src/bazi/balance.ts';
import { pillarOf } from '../../src/bazi/pillars.ts';

const bruceLee = {
  year: pillarOf({ stem: 'geng', branch: 'chen' }, 'jia', false),
  month: pillarOf({ stem: 'ding', branch: 'hai' }, 'jia', false),
  day: pillarOf({ stem: 'jia', branch: 'xu' }, 'jia', true),
  hour: pillarOf({ stem: 'wu', branch: 'chen' }, 'jia', false),
};

describe('yuhd-simple-1', () => {
  const balance = computeBalance(bruceLee, 'wood');

  it('weighs stems, hidden stems and the doubled month branch to a total of 9', () => {
    expect(balance.total).toBeCloseTo(9, 9);
    expect(balance.weights.wood).toBeCloseTo(2.2, 9);
    expect(balance.weights.fire).toBeCloseTo(1.1, 9);
    expect(balance.weights.earth).toBeCloseTo(2.8, 9);
    expect(balance.weights.metal).toBeCloseTo(1.3, 9);
    expect(balance.weights.water).toBeCloseTo(1.6, 9);
  });

  it('names the strongest, weakest and missing elements', () => {
    expect([balance.strongest, balance.weakest, balance.missing]).toEqual([['earth'], ['fire'], []]);
  });

  it('finds a weak jia day master whose favorable element is its resource, water', () => {
    expect(balance.supportShare).toBeCloseTo(3.8 / 9, 9);
    expect([balance.strength, balance.favorable]).toEqual(['weak', 'water']);
  });

  it('totals 7 when the hour pillar is unknown', () => {
    expect(computeBalance({ ...bruceLee, hour: null }, 'wood').total).toBeCloseTo(7, 9);
  });
});

describe('thresholds and the favorable rule', () => {
  it.each([[0.551, 'strong'], [0.55, 'balanced'], [0.45, 'balanced'], [0.449, 'weak']] as const)('%d is %s', (share, strength) => {
    expect(strengthOf(share)).toBe(strength);
  });

  it('gives a strong day master its output element', () => {
    expect(favorableOf('strong', { wood: 7, fire: 1, earth: 1, metal: 0, water: 0 }, 'wood')).toBe('fire');
  });

  it('gives a balanced day master the lightest of output, wealth and officer, output first on a tie', () => {
    expect(favorableOf('balanced', { wood: 3, fire: 1, earth: 1, metal: 2, water: 2 }, 'wood')).toBe('fire');
    expect(favorableOf('balanced', { wood: 3, fire: 2, earth: 1, metal: 2, water: 1 }, 'wood')).toBe('earth');
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bazi/balance.test.ts`
Expected: FAIL, cannot resolve `balance.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/bazi/balance.ts`:

```ts
import { BAZI_ELEMENTS, type BaziElement } from './names.ts';
import { PILLAR_NAMES, type Pillar, type PillarName } from './pillars.ts';

export type Strength = 'strong' | 'balanced' | 'weak';
export type Balance = {
  method: 'yuhd-simple-1';
  weights: Record<BaziElement, number>;
  total: number;
  strongest: BaziElement[];
  weakest: BaziElement[];
  missing: BaziElement[];
  supportShare: number;
  strength: Strength;
  favorable: BaziElement;
};

const HIDDEN_WEIGHTS: Readonly<Record<number, readonly number[]>> = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
const GENERATES: Readonly<Record<BaziElement, BaziElement>> = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };
const CONTROLS: Readonly<Record<BaziElement, BaziElement>> = { wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood' };

const round = (x: number): number => Math.round(x * 1e9) / 1e9;
const resourceOf = (dm: BaziElement): BaziElement => BAZI_ELEMENTS.find((e) => GENERATES[e] === dm) as BaziElement;
const officerOf = (dm: BaziElement): BaziElement => BAZI_ELEMENTS.find((e) => CONTROLS[e] === dm) as BaziElement;

export function strengthOf(supportShare: number): Strength {
  if (supportShare > 0.55) return 'strong';
  if (supportShare < 0.45) return 'weak';
  return 'balanced';
}

export function favorableOf(strength: Strength, weights: Record<BaziElement, number>, dayMaster: BaziElement): BaziElement {
  if (strength === 'weak') return resourceOf(dayMaster);
  if (strength === 'strong') return GENERATES[dayMaster];
  const candidates = [GENERATES[dayMaster], CONTROLS[dayMaster], officerOf(dayMaster)];
  return candidates.reduce((best, e) => (weights[e] < weights[best] ? e : best));
}

export function computeBalance(pillars: Partial<Record<PillarName, Pillar | null>>, dayMaster: BaziElement): Balance {
  const raw: Record<BaziElement, number> = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const name of PILLAR_NAMES) {
    const pillar = pillars[name];
    if (!pillar) continue;
    raw[pillar.element] += 1;
    const split = HIDDEN_WEIGHTS[pillar.hidden.length];
    const branchWeight = name === 'month' ? 2 : 1;
    pillar.hidden.forEach((hidden, i) => {
      raw[hidden.element] += split[i] * branchWeight;
    });
  }
  const weights = Object.fromEntries(BAZI_ELEMENTS.map((e) => [e, round(raw[e])])) as Record<BaziElement, number>;
  const total = round(BAZI_ELEMENTS.reduce((sum, e) => sum + weights[e], 0));
  const max = Math.max(...BAZI_ELEMENTS.map((e) => weights[e]));
  const min = Math.min(...BAZI_ELEMENTS.map((e) => weights[e]));
  const supportShare = (weights[dayMaster] + weights[resourceOf(dayMaster)]) / total;
  const strength = strengthOf(supportShare);
  return {
    method: 'yuhd-simple-1',
    weights,
    total,
    strongest: BAZI_ELEMENTS.filter((e) => weights[e] === max),
    weakest: BAZI_ELEMENTS.filter((e) => weights[e] === min),
    missing: BAZI_ELEMENTS.filter((e) => weights[e] === 0),
    supportShare,
    strength,
    favorable: favorableOf(strength, weights, dayMaster),
  };
}
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/bazi/balance.ts packages/engine/test/bazi/balance.test.ts
git commit -m "feat(engine): BaZi element balance, method yuhd-simple-1" -m "There is no independent oracle for balance, so the method is stated on every chart and not switchable in v1. Any change to its rules ships under a new name so stored charts keep saying which method they used." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 22: BaZi chart assembly

**Files:**
- Create: `packages/engine/src/bazi/bazi.ts`
- Test: `packages/engine/test/bazi/bazi.test.ts`

**Interfaces:**
- Consumes: Tasks 18–21.
- Produces:
  - `type BaziConventions = { dayRollover: DayRollover; luckStart: LuckStart }`
  - `type BaziChart = { clocks: { termClockUtc8: string | null; trueSolar: string | null }; pillars: Record<PillarName, Pillar | null>; dayMaster: { stem: Stem; element: BaziElement; polarity: Polarity } | null; clashes: [PillarName, PillarName][]; balance: Balance | null; luck: LuckPillars | null }`
  - `assembleBazi(ids: Record<PillarName, StemBranch | null>, clocks: BaziChart['clocks'], luck: LuckPillars | null): BaziChart` (pure; recomputes every derived output from the pillars it is given)
  - `computeBazi(core: PositionCore, birth: Moment, options: { lon: number; sex: 'male' | 'female' | null; withHour: boolean; conventions: BaziConventions }): BaziChart`

- [ ] **Step 1: Write the failing test**

`packages/engine/test/bazi/bazi.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { computeBazi } from '../../src/bazi/bazi.ts';
import { stemBranchId } from '../../src/bazi/names.ts';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const DEFAULTS = { dayRollover: '23:00', luckStart: 'default' } as const;
const birth = momentOf(core, '1940-11-27T15:12:00Z');

describe('BaZi chart', () => {
  const chart = computeBazi(core, birth, { lon: -122.25, sex: 'male', withHour: true, conventions: DEFAULTS });

  it('records both wall clocks so anyone can check them', () => {
    expect(chart.clocks.termClockUtc8).toBe('1940-11-27T23:12:00');
    expect(chart.clocks.trueSolar?.slice(0, 13)).toBe('1940-11-27T07');
  });

  it('builds four pillars, the day master and the balance', () => {
    expect(Object.values(chart.pillars).map((p) => (p ? stemBranchId(p) : null))).toHaveLength(4);
    expect(chart.dayMaster?.stem).toBe(chart.pillars.day?.stem);
    expect(chart.balance?.method).toBe('yuhd-simple-1');
  });

  it('omits luck pillars when sex is not given, never assuming a direction', () => {
    expect(computeBazi(core, birth, { lon: -122.25, sex: null, withHour: true, conventions: DEFAULTS }).luck).toBeNull();
  });

  it('drops the hour pillar when asked, and balances over 7', () => {
    const noHour = computeBazi(core, birth, { lon: -122.25, sex: null, withHour: false, conventions: DEFAULTS });
    expect([noHour.pillars.hour, noHour.clocks.trueSolar]).toEqual([null, null]);
    expect(noHour.balance?.total).toBeCloseTo(7, 9);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bazi/bazi.test.ts`
Expected: FAIL, cannot resolve `bazi.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/bazi/bazi.ts`:

```ts
import type { Moment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import { type Balance, computeBalance } from './balance.ts';
import { formatWallClock, termClock, trueSolarClock } from './clocks.ts';
import { type LuckPillars, computeLuck } from './luck.ts';
import type { BaziElement, Polarity, Stem, StemBranch } from './names.ts';
import { PILLAR_NAMES, type Pillar, type PillarName, clashesOf, pillarIdsAt, pillarOf } from './pillars.ts';
import type { DayRollover, LuckStart } from './tyme.ts';

export type BaziConventions = { dayRollover: DayRollover; luckStart: LuckStart };
export type BaziChart = {
  clocks: { termClockUtc8: string | null; trueSolar: string | null };
  pillars: Record<PillarName, Pillar | null>;
  dayMaster: { stem: Stem; element: BaziElement; polarity: Polarity } | null;
  clashes: [PillarName, PillarName][];
  balance: Balance | null;
  luck: LuckPillars | null;
};

export function assembleBazi(
  ids: Record<PillarName, StemBranch | null>,
  clocks: BaziChart['clocks'],
  luck: LuckPillars | null,
): BaziChart {
  const dayStem = ids.day?.stem ?? null;
  const pillars = Object.fromEntries(
    PILLAR_NAMES.map((name) => {
      const sb = ids[name];
      return [name, sb ? pillarOf(sb, dayStem, name === 'day') : null];
    }),
  ) as Record<PillarName, Pillar | null>;
  const day = pillars.day;
  return {
    clocks,
    pillars,
    dayMaster: day ? { stem: day.stem, element: day.element, polarity: day.polarity } : null,
    clashes: clashesOf(ids),
    balance: day ? computeBalance(pillars, day.element) : null,
    luck,
  };
}

export function computeBazi(
  core: PositionCore,
  birth: Moment,
  options: { lon: number; sex: 'male' | 'female' | null; withHour: boolean; conventions: BaziConventions },
): BaziChart {
  const ids = pillarIdsAt(core, birth, options.lon, options.conventions.dayRollover);
  const clocks = {
    termClockUtc8: formatWallClock(termClock(birth)),
    trueSolar: options.withHour ? formatWallClock(trueSolarClock(core, birth, options.lon)) : null,
  };
  const luck = options.sex ? computeLuck(birth, options.sex, options.conventions.luckStart) : null;
  return assembleBazi({ ...ids, hour: options.withHour ? ids.hour : null }, clocks, luck);
}
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/bazi/bazi.ts packages/engine/test/bazi/bazi.test.ts
git commit -m "feat(engine): assemble the BaZi chart from the two clocks" -m "Pillars, day master, clashes, balance and luck in one chart, with both wall clocks recorded so the clock choice is checkable. The assembly is pure, so the unknown-time window can rebuild the derived outputs from the pillars it keeps." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 23: BaZi golden tests: DE440 solar terms, published charts, lunar-javascript

**Files:**
- Create: `tools/references/solar_terms.py`
- Create (generated): `packages/engine/test/fixtures/de440-solar-terms.json`
- Create (maintainer-confirmed): `packages/engine/test/fixtures/bazi-published.json`
- Create: `packages/engine/test/types/lunar-javascript.d.ts`, `packages/engine/test/helpers/random.ts`
- Modify: `packages/engine/package.json` (devDependency `lunar-javascript` 1.7.9)
- Test: `packages/engine/test/golden/bazi.test.ts`

**Interfaces:**
- Produces `de440-solar-terms.json`: `{ meta, terms: [lonDeg: number, ut1UnixMs: number][] }` for 1799-12-01 to 2051-01-31.
- Produces `bazi-published.json`: `{ meta, charts: { id: string; utc: string; lon: number; pillars: Record<'year' | 'month' | 'day' | 'hour', string>; source: string }[] }`.
- Produces `mulberry32(seed: number): () => number` (test helper).

- [ ] **Step 1: Generate the DE440 solar terms**

`tools/references/solar_terms.py`:

```python
"""DE440 solar-term instants (apparent Sun longitude = k * 15 degrees), 1800-2050, via Skyfield.

usage: .venv/bin/python -I solar_terms.py
"""
from skyfield import almanac_east_asia
from skyfield.api import Loader
from skyfield.searchlib import find_discrete

from common import CACHE, package_versions, write_fixture


def main() -> None:
    load = Loader(str(CACHE), verbose=False)
    ts = load.timescale()
    eph = load("de440.bsp")
    times, indices = find_discrete(ts.utc(1799, 12, 1), ts.utc(2051, 1, 31), almanac_east_asia.solar_terms(eph))
    terms = [[(int(i) * 15) % 360, round((t.ut1 - 2440587.5) * 86_400_000)] for t, i in zip(times, indices)]
    meta = {**package_versions("skyfield"), "kernel": "de440.bsp", "definition": "apparent geocentric Sun longitude of date", "scale": "UT1 Unix milliseconds"}
    write_fixture("de440-solar-terms.json", meta, {"terms": terms})


if __name__ == "__main__":
    main()
```

Run: `cd tools/references && .venv/bin/python -I solar_terms.py`
Expected: about 6,050 terms.

- [ ] **Step 2: Get sources for the published charts (maintainer)**

The four candidates (Bruce Lee, Elizabeth II, Mao Zedong, Deng Xiaoping) have pillars but no confirmed sources yet (§13). Ask the maintainer for one citation per chart (book, page or URL, and the birth data it used). Commit only charts with a source. Values from the candidates list, with instants and longitudes from `inputs.json`:

`packages/engine/test/fixtures/bazi-published.json` (keep only confirmed entries; `source` filled from the maintainer's citation):

```json
{
  "meta": { "policy": "published charts of people who have died, each with a cited source; pillars as published" },
  "charts": [
    { "id": "bruce-lee", "utc": "1940-11-27T15:12:00Z", "lon": -122.25,
      "pillars": { "year": "geng-chen", "month": "ding-hai", "day": "jia-xu", "hour": "wu-chen" }, "source": "" },
    { "id": "elizabeth-ii", "utc": "1926-04-21T02:40:00Z", "lon": -0.0958,
      "pillars": { "year": "bing-yin", "month": "ren-chen", "day": "geng-chen", "hour": "ding-chou" }, "source": "" },
    { "id": "mao-zedong", "utc": "1893-12-25T23:52:00Z", "lon": 112.5,
      "pillars": { "year": "gui-si", "month": "jia-zi", "day": "ding-you", "hour": "jia-chen" }, "source": "" },
    { "id": "deng-xiaoping", "utc": "1904-08-22T04:00:00Z", "lon": 105.6,
      "pillars": { "year": "jia-chen", "month": "ren-shen", "day": "wu-zi", "hour": "ding-si" }, "source": "" }
  ]
}
```

If the maintainer cannot confirm any source yet, stop this task here and report; do not commit a chart without a source.

- [ ] **Step 3: Add lunar-javascript and write the failing tests**

Run: `pnpm --filter @yuhd/engine add -D -E lunar-javascript@1.7.9`

`packages/engine/test/types/lunar-javascript.d.ts`:

```ts
declare module 'lunar-javascript' {
  type EightChar = { setSect(sect: number): void; getYear(): string; getMonth(): string; getDay(): string; getTime(): string };
  type Lunar = { getEightChar(): EightChar };
  const lunar: {
    Solar: { fromYmdHms(y: number, m: number, d: number, h: number, mi: number, s: number): { getLunar(): Lunar } };
  };
  export default lunar;
}
```

`packages/engine/test/helpers/random.ts`:

```ts
export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}
```

`packages/engine/test/golden/bazi.test.ts`:

```ts
import lunar from 'lunar-javascript';
import { SolarTerm } from 'tyme4ts';
import { describe, expect, it } from 'vitest';
import { TERM_CLOCK_OFFSET_MINUTES, termClock, trueSolarClock, unixMsOfWallClock, type WallClock } from '../../src/bazi/clocks.ts';
import { stemBranchId } from '../../src/bazi/names.ts';
import { pillarIdsAt } from '../../src/bazi/pillars.ts';
import { eightCharAt } from '../../src/bazi/tyme.ts';
import published from '../fixtures/bazi-published.json';
import solarTerms from '../fixtures/de440-solar-terms.json';
import { momentOf } from '../helpers/crossing.ts';
import { mulberry32 } from '../helpers/random.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

describe('tyme4ts solar terms against DE440, 1800-2050', () => {
  it('stays within 5 s for every term', () => {
    const byLon = new Map<number, number[]>();
    for (const [lon, ms] of solarTerms.terms) byLon.set(lon, [...(byLon.get(lon) ?? []), ms]);
    const misses: string[] = [];
    for (let year = 1800; year <= 2050; year++) {
      for (let index = 0; index < 24; index++) {
        const t = SolarTerm.fromIndex(year, index).getJulianDay().getSolarTime();
        const wall: WallClock = { year: t.getYear(), month: t.getMonth(), day: t.getDay(), hour: t.getHour(), minute: t.getMinute(), second: t.getSecond() };
        const ms = unixMsOfWallClock(wall, TERM_CLOCK_OFFSET_MINUTES);
        const lon = (270 + 15 * index) % 360;
        const nearest = (byLon.get(lon) ?? []).reduce((best, x) => (Math.abs(x - ms) < Math.abs(best - ms) ? x : best), Number.POSITIVE_INFINITY);
        if (Math.abs(nearest - ms) > 5000) misses.push(`${year}:${index} off by ${Math.abs(nearest - ms)} ms`);
      }
    }
    expect(misses).toEqual([]);
  });
});

describe('published charts', () => {
  it.each(published.charts)('$id matches its published pillars ($source)', (chart) => {
    expect(chart.source.length).toBeGreaterThan(0);
    const ids = pillarIdsAt(core, momentOf(core, chart.utc), chart.lon, '23:00');
    expect({
      year: stemBranchId(ids.year), month: stemBranchId(ids.month), day: stemBranchId(ids.day), hour: stemBranchId(ids.hour),
    }).toEqual(chart.pillars);
  });
});

describe('lunar-javascript 1.7.9 on the same clocks', () => {
  it('agrees on all four pillars for 10,000 random instants, 1800-2399', () => {
    const random = mulberry32(17_122_026);
    const start = Date.UTC(1800, 0, 1);
    const span = Date.UTC(2400, 0, 1) - start;
    const misses: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      const unixMs = Math.floor((start + random() * span) / 1000) * 1000;
      const lon = random() * 360 - 180;
      const moment = { jdUt: unixMs / 86_400_000 + 2440587.5, unixMs };
      const termWall = termClock(moment);
      const solarWall = trueSolarClock(core, moment, lon);
      const ours = [eightCharAt(termWall, '23:00').getYear().getName(), eightCharAt(termWall, '23:00').getMonth().getName(),
        eightCharAt(solarWall, '23:00').getDay().getName(), eightCharAt(solarWall, '23:00').getHour().getName()];
      const ym = lunar.Solar.fromYmdHms(termWall.year, termWall.month, termWall.day, termWall.hour, termWall.minute, termWall.second).getLunar().getEightChar();
      const dh = lunar.Solar.fromYmdHms(solarWall.year, solarWall.month, solarWall.day, solarWall.hour, solarWall.minute, solarWall.second).getLunar().getEightChar();
      dh.setSect(1);
      const theirs = [ym.getYear(), ym.getMonth(), dh.getDay(), dh.getTime()];
      if (ours.join() !== theirs.join()) misses.push(`${new Date(unixMs).toISOString()} lon ${lon.toFixed(3)}: ${ours} vs ${theirs}`);
    }
    expect(misses).toEqual([]);
  });
});
```

lunar-javascript `setSect(1)` rolls the day at 23:00, matching tyme4ts's Default provider. With the #46 patch the expectation is exact agreement; a miss inside one of the 31 listed 1701–1898 windows means the patch is not active.

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/golden/bazi.test.ts`
Expected: PASS once the fixtures exist. If a term misses by more than 5 s in 1800–1899 (the range the evaluation did not measure, D3), stop and report it to the user with the list: D3's decision depends on it.

- [ ] **Step 4: Full suite and commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add tools/references/solar_terms.py packages/engine/test/fixtures/de440-solar-terms.json packages/engine/test/fixtures/bazi-published.json packages/engine/test/types packages/engine/test/helpers/random.ts packages/engine/test/golden/bazi.test.ts packages/engine/package.json pnpm-lock.yaml
git commit -m "test(engine): BaZi golden tests against DE440 terms, published charts and lunar-javascript" -m "tyme4ts's own solar-term series is kept (spec D3) only while it stays within 5 s of DE440 for 1800-2050; this measures 1800-1899 for the first time. Published charts carry a cited source, and lunar-javascript, a separate code base by the same author, must agree on 10,000 random instants." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 4 **Status** to Complete.

---

## Stage 5: Envelope, unknown time, citation IDs, sensitivity, timing

**Goal:** the versioned chart envelope (§9) for known and unknown birth times, the closed citation ID set (§10), birth-time sensitivity (§7), the 90% rule for unknown times (§8, D4), and `timing` (§11).
**Success Criteria:** byte-identical envelopes apart from `computedAt`; every enumerated ID well-formed and none from null fields; sensitivity boundaries confirmed by independent recomputation; the day master kept at about 96% for a whole-day window; Gandhi's current dasha, Saturn return and Uranus opposition land where expected.
**Tests:** `test/envelope/*.test.ts`, `test/sensitivity/*.test.ts`, `test/ids/*.test.ts`, `test/timing/*.test.ts`.
**Status:** Complete

### Task 24: Conventions and input validation

**Files:**
- Create: `packages/engine/src/envelope/types.ts`, `packages/engine/src/envelope/conventions.ts`, `packages/engine/src/envelope/input.ts`
- Test: `packages/engine/test/envelope/input.test.ts`

**Interfaces:**
- Consumes: `parseUtc`, `unixMsOf`, `Moment`, `EngineError` (Task 2); `PositionCore` (Task 4); `JyotishConventions` (Task 16); `BaziConventions` (Task 22); chart types from Tasks 8, 16, 22.
- Produces (`envelope/types.ts`): `type Sex = 'male' | 'female'`; `type BirthInput` exactly as §9; `type Conventions` exactly as §9; `type ConventionsOverride = { jyotish?: Partial<JyotishConventions>; humanDesign?: Partial<{ node: 'true' | 'mean' }>; bazi?: Partial<BaziConventions> }`; `type WarningCode`; `type Warning = { code: WarningCode; message: string }`; `type Charts = { humanDesign; jyotish; bazi }`; the shared result types `SensitivityKey`, `SensitivityEntry`, `Sensitivity` (§7 output, used by Task 29), `ValueShare`, `FactVariation`, `WindowVariation` (§8 output, used by Tasks 25 and 26); `type ChartEnvelope` exactly as §9. Keeping these types here means every later task compiles on its own.
- Produces (`conventions.ts`): `DEFAULT_CONVENTIONS: Conventions`; `resolveConventions(override?: unknown): Conventions` (deep partial of the three switchable groups; `fixed` and unknown keys are `invalid-input`).
- Produces (`input.ts`): `MAX_WINDOW_SECONDS = 129_600`; `type KnownInput = { kind: 'known'; moment: Moment; lat: number; lon: number; sex: Sex | null }`; `type WindowInput = { kind: 'window'; start: Moment; end: Moment; mid: Moment; durationSeconds: number; lat: number; lon: number; sex: Sex | null }`; `type ValidatedInput = KnownInput | WindowInput`; `momentFromUtc(core: PositionCore, iso: string, field: string): Moment`; `validateInput(core: PositionCore, input: unknown): ValidatedInput`.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/envelope/input.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONVENTIONS, resolveConventions } from '../../src/envelope/conventions.ts';
import { MAX_WINDOW_SECONDS, validateInput } from '../../src/envelope/input.ts';
import { errorFieldOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const known = { time: { known: true, utc: '1990-12-30T13:49:32Z' }, lat: 35.68, lon: 139.69, sex: null };
const windowOf = (start: string, end: string) => ({
  time: { known: false, windowStartUtc: start, windowEndUtc: end }, lat: 35.68, lon: 139.69, sex: 'female',
});

describe('validateInput', () => {
  it('accepts a known instant', () => {
    expect(validateInput(core, known).kind).toBe('known');
  });

  it.each([
    [{ ...known, lat: 90.0001 }, 'lat'],
    [{ ...known, lat: Number.NaN }, 'lat'],
    [{ ...known, lon: -180.5 }, 'lon'],
    [{ ...known, sex: undefined }, 'sex'],
    [{ ...known, sex: 'other' }, 'sex'],
    [{ ...known, time: { known: true, utc: '1582-12-31T00:00:00Z' } }, 'time.utc'],
    [{ ...known, time: { known: 'yes' } }, 'time'],
    [windowOf('2000-06-15T12:00:00Z', '2000-06-15T00:00:00Z'), 'time.windowEndUtc'],
    [windowOf('2000-06-15T00:00:00Z', '2000-06-15T00:00:00Z'), 'time.windowEndUtc'],
    [windowOf('2000-06-15T00:00:00Z', '2000-06-16T12:00:01Z'), 'time.windowEndUtc'],
  ])('rejects %j naming %s', (input, field) => {
    expect(errorFieldOf(() => validateInput(core, input))).toBe(field);
  });

  it('accepts a window of exactly 36 hours and finds its midpoint', () => {
    const v = validateInput(core, windowOf('2000-06-15T00:00:00Z', '2000-06-16T12:00:00Z'));
    if (v.kind !== 'window') throw new Error('expected a window');
    expect(v.durationSeconds).toBe(MAX_WINDOW_SECONDS);
    expect(new Date(v.mid.unixMs).toISOString()).toBe('2000-06-15T18:00:00.000Z');
  });
});

describe('resolveConventions', () => {
  it('returns the defaults', () => {
    expect(resolveConventions()).toEqual(DEFAULT_CONVENTIONS);
  });

  it('switches one field and keeps the rest', () => {
    const c = resolveConventions({ jyotish: { ayanamsa: 'true-citra' } });
    expect([c.jyotish.ayanamsa, c.jyotish.node]).toEqual(['true-citra', 'mean']);
  });

  it.each([
    [{ jyotish: { ayanamsa: 'fagan' } }, 'conventions.jyotish.ayanamsa'],
    [{ fixed: { houses: 'placidus' } }, 'conventions.fixed'],
    [{ bazi: { dayRollover: '23:30' } }, 'conventions.bazi.dayRollover'],
    [{ humanDesign: { arc: 90 } }, 'conventions.humanDesign.arc'],
  ])('rejects %j naming %s', (override, field) => {
    expect(errorFieldOf(() => resolveConventions(override))).toBe(field);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/envelope/input.test.ts`
Expected: FAIL, cannot resolve `conventions.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/envelope/types.ts`:

```ts
import type { BaziChart, BaziConventions } from '../bazi/bazi.ts';
import type { HumanDesignChart } from '../hd/types.ts';
import type { JyotishChart, JyotishConventions } from '../jyotish/jyotish.ts';

export type Sex = 'male' | 'female';
export type BirthInput = {
  time: { known: true; utc: string } | { known: false; windowStartUtc: string; windowEndUtc: string };
  lat: number;
  lon: number;
  sex: Sex | null;
};
export type Conventions = {
  jyotish: JyotishConventions;
  humanDesign: { node: 'true' | 'mean' };
  bazi: BaziConventions;
  fixed: {
    pre1972: 'ut1';
    houses: 'whole-sign';
    vargas: 'parashara';
    designArcDeg: 88;
    baziClocks: 'utc8-terms+true-solar';
    baziBalance: 'yuhd-simple-1';
    unknownTimeKeepShare: 0.9;
  };
};
export type ConventionsOverride = {
  jyotish?: Partial<JyotishConventions>;
  humanDesign?: Partial<Conventions['humanDesign']>;
  bazi?: Partial<BaziConventions>;
};
export type WarningCode = 'moshier-ephemeris' | 'high-latitude' | 'luck-pillars-omitted' | 'time-unknown';
export type Warning = { code: WarningCode; message: string };
export type Charts = { humanDesign: HumanDesignChart; jyotish: JyotishChart; bazi: BaziChart };

export type SensitivityKey =
  | 'hd-type' | 'hd-authority' | 'hd-profile' | 'ascendant-sign' | 'moon-nakshatra' | 'bz-hour' | 'bz-day' | 'bz-month' | 'bz-year';
export type SensitivityEntry = {
  value: string;
  holdsBeforeSeconds: number | null;
  holdsAfterSeconds: number | null;
  before: string | null;
  after: string | null;
};
export type Sensitivity = Record<SensitivityKey, SensitivityEntry>;

export type ValueShare = { value: string; share: number; ranges: { fromUtc: string; toUtc: string }[] };
export type FactVariation = { kept: string | null; share: number | null; values: ValueShare[] };
export type WindowVariation = Record<string, FactVariation>;

export type ChartEnvelope = {
  schema: 1;
  engine: {
    version: string;
    commit: string;
    swiss: { version: string; wasmSha256: string; ephemeris: { file: string; header: string; sha256: string }[] };
  };
  computedAt: string;
  input: BirthInput;
  conventions: Conventions;
  warnings: Warning[];
  jyotish: JyotishChart;
  humanDesign: HumanDesignChart;
  bazi: BaziChart;
  sensitivity: Sensitivity | null;
  windowVariation: WindowVariation | null;
};
```

`packages/engine/src/envelope/conventions.ts`:

```ts
import { EngineError } from '../core/errors.ts';
import type { Conventions } from './types.ts';

export const DEFAULT_CONVENTIONS: Conventions = {
  jyotish: { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 },
  humanDesign: { node: 'true' },
  bazi: { dayRollover: '23:00', luckStart: 'default' },
  fixed: {
    pre1972: 'ut1', houses: 'whole-sign', vargas: 'parashara', designArcDeg: 88,
    baziClocks: 'utc8-terms+true-solar', baziBalance: 'yuhd-simple-1', unknownTimeKeepShare: 0.9,
  },
};

const CHOICES: Readonly<Record<string, Readonly<Record<string, readonly unknown[]>>>> = {
  jyotish: {
    ayanamsa: ['lahiri', 'true-citra', 'raman', 'krishnamurti', 'true-pushya'],
    node: ['mean', 'true'],
    dashaYearDays: [365.256364, 365.25, 365.2425],
  },
  humanDesign: { node: ['true', 'mean'] },
  bazi: { dayRollover: ['23:00', '00:00'], luckStart: ['default', 'china95', 'lunar-sect1', 'lunar-sect2'] },
};

function invalid(field: string, message: string): EngineError {
  return new EngineError('invalid-input', `${field}: ${message}`, { field });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function resolveConventions(override?: unknown): Conventions {
  const merged = structuredClone(DEFAULT_CONVENTIONS);
  if (override === undefined || override === null) return merged;
  if (!isRecord(override)) throw invalid('conventions', 'must be an object');
  for (const [group, values] of Object.entries(override)) {
    if (group === 'fixed') throw invalid('conventions.fixed', 'fixed conventions cannot be changed');
    const choices = CHOICES[group];
    if (!choices) throw invalid(`conventions.${group}`, 'unknown convention group');
    if (values === undefined) continue;
    if (!isRecord(values)) throw invalid(`conventions.${group}`, 'must be an object');
    for (const [field, value] of Object.entries(values)) {
      const allowed = choices[field];
      if (!allowed) throw invalid(`conventions.${group}.${field}`, 'unknown convention');
      if (value === undefined) continue;
      if (!allowed.includes(value)) throw invalid(`conventions.${group}.${field}`, `must be one of ${allowed.join(', ')}`);
      (merged[group as 'jyotish' | 'humanDesign' | 'bazi'] as Record<string, unknown>)[field] = value;
    }
  }
  return merged;
}
```

`packages/engine/src/envelope/input.ts`:

```ts
import { EngineError } from '../core/errors.ts';
import { type Moment, parseUtc, unixMsOf } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import type { Sex } from './types.ts';

export const MAX_WINDOW_SECONDS = 36 * 3600;
export type KnownInput = { kind: 'known'; moment: Moment; lat: number; lon: number; sex: Sex | null };
export type WindowInput = {
  kind: 'window';
  start: Moment;
  end: Moment;
  mid: Moment;
  durationSeconds: number;
  lat: number;
  lon: number;
  sex: Sex | null;
};
export type ValidatedInput = KnownInput | WindowInput;

function invalid(field: string, message: string): EngineError {
  return new EngineError('invalid-input', `${field}: ${message}`, { field });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberIn(value: unknown, field: string, limit: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < -limit || value > limit) {
    throw invalid(field, `must be a number from -${limit} to ${limit}`);
  }
  return value;
}

export function momentFromUtc(core: PositionCore, iso: string, field: string): Moment {
  const parts = parseUtc(iso, field);
  return { jdUt: core.toJulian(parts).jdUt, unixMs: unixMsOf(parts) };
}

export function validateInput(core: PositionCore, input: unknown): ValidatedInput {
  if (!isRecord(input)) throw invalid('input', 'must be an object');
  const lat = numberIn(input.lat, 'lat', 90);
  const lon = numberIn(input.lon, 'lon', 180);
  const sex = input.sex;
  if (sex !== 'male' && sex !== 'female' && sex !== null) throw invalid('sex', "must be 'male', 'female' or null");
  const time = input.time;
  if (!isRecord(time) || typeof time.known !== 'boolean') throw invalid('time', 'must say whether the time is known');
  if (time.known) {
    if (typeof time.utc !== 'string') throw invalid('time.utc', 'must be a string');
    return { kind: 'known', moment: momentFromUtc(core, time.utc, 'time.utc'), lat, lon, sex };
  }
  if (typeof time.windowStartUtc !== 'string') throw invalid('time.windowStartUtc', 'must be a string');
  if (typeof time.windowEndUtc !== 'string') throw invalid('time.windowEndUtc', 'must be a string');
  const start = momentFromUtc(core, time.windowStartUtc, 'time.windowStartUtc');
  const end = momentFromUtc(core, time.windowEndUtc, 'time.windowEndUtc');
  const durationSeconds = (end.unixMs - start.unixMs) / 1000;
  if (durationSeconds <= 0) throw invalid('time.windowEndUtc', 'must be after time.windowStartUtc');
  if (durationSeconds > MAX_WINDOW_SECONDS) throw invalid('time.windowEndUtc', 'the window may be at most 36 hours long');
  const mid = { jdUt: (start.jdUt + end.jdUt) / 2, unixMs: (start.unixMs + end.unixMs) / 2 };
  return { kind: 'window', start, end, mid, durationSeconds, lat, lon, sex };
}
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine check && pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/envelope packages/engine/test/envelope/input.test.ts
git commit -m "feat(engine): validate birth input and conventions, failing fast by field" -m "A bad instant, latitude, longitude, sex, a reversed or empty window, or one longer than 36 hours throws invalid-input naming the field. Fixed conventions cannot be overridden; switchable ones accept only their listed values." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 25: Window sweep and value shares (pure)

**Files:**
- Create: `packages/engine/src/sensitivity/window.ts`
- Test: `packages/engine/test/sensitivity/window.test.ts`

**Interfaces:**
- Consumes (types): `ValueShare`, `FactVariation` (values sorted by share, largest first), `WindowVariation` from `envelope/types.ts` (Task 24).
- Produces:
  - `type FactSampler = (offsetSeconds: number) => ReadonlyMap<string, string>`
  - `type Segment = { value: string; from: number; to: number }` (offsets in seconds from the window start)
  - `WINDOW_STEP_SECONDS = 600` (the shortest safe step among window facts, BaZi day)
  - `firstChange(valueAt: (t: number) => string, from: number, to: number): number` (first offset with a different value, to 1 s)
  - `sweepFacts(sample: FactSampler, durationSeconds: number, stepSeconds: number): Map<string, Segment[]>`
  - `summarizeSegments(segments: readonly Segment[], durationSeconds: number, keepShare: number, isoAt: (offset: number) => string): FactVariation`

- [ ] **Step 1: Write the failing test**

`packages/engine/test/sensitivity/window.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { firstChange, summarizeSegments, sweepFacts } from '../../src/sensitivity/window.ts';

const facts = (entries: [string, (t: number) => string][]) => (t: number) => new Map(entries.map(([k, f]) => [k, f(t)]));
const isoAt = (t: number): string => new Date(Date.UTC(2000, 0, 1) + t * 1000).toISOString();
const shareSum = (duration: number, segments: { from: number; to: number }[]): number =>
  segments.reduce((sum, s) => sum + (s.to - s.from) / duration, 0);

describe('firstChange', () => {
  it('finds a change to within 1 s', () => {
    const at = firstChange((t) => (t < 3000.4 ? 'a' : 'b'), 0, 3600);
    expect(at).toBeGreaterThanOrEqual(3000.4);
    expect(at - 3000.4).toBeLessThanOrEqual(1);
  });
});

describe('sweepFacts', () => {
  it('keeps a constant fact as one segment', () => {
    const segments = sweepFacts(facts([['k', () => 'x']]), 86_400, 600).get('k');
    expect(segments).toEqual([{ value: 'x', from: 0, to: 86_400 }]);
  });

  it('finds two changes inside one step', () => {
    const value = (t: number): string => (t < 100 ? 'a' : t < 200 ? 'b' : 'c');
    const segments = sweepFacts(facts([['k', value]]), 3600, 600).get('k') ?? [];
    expect(segments.map((s) => s.value)).toEqual(['a', 'b', 'c']);
  });

  it.each([300, 86_400, 129_600])('gives shares that sum to 1 for a %d s window', (duration) => {
    const sweep = sweepFacts(facts([['k', (t) => String(Math.floor(t / 7000))], ['m', (t) => (t < 100 ? 'p' : 'q')]]), duration, 600);
    for (const segments of sweep.values()) expect(shareSum(duration, segments)).toBeCloseTo(1, 12);
  });
});

describe('summarizeSegments with the 90% rule', () => {
  it('keeps a value that holds for at least 90% and marks where it would differ', () => {
    const v = summarizeSegments([{ value: 'jia-zi', from: 0, to: 82_800 }, { value: 'yi-chou', from: 82_800, to: 86_400 }], 86_400, 0.9, isoAt);
    expect(v.kept).toBe('jia-zi');
    expect(v.share).toBeCloseTo(23 / 24, 12);
    expect(v.values[1]).toEqual({ value: 'yi-chou', share: 1 / 24, ranges: [{ fromUtc: isoAt(82_800), toUtc: isoAt(86_400) }] });
  });

  it('drops a value below 90%', () => {
    const v = summarizeSegments([{ value: 'a', from: 0, to: 50 }, { value: 'b', from: 50, to: 100 }], 100, 0.9, isoAt);
    expect([v.kept, v.share]).toEqual([null, null]);
  });

  it('adds up a value that returns in several ranges', () => {
    const v = summarizeSegments(
      [{ value: 'a', from: 0, to: 46 }, { value: 'b', from: 46, to: 50 }, { value: 'a', from: 50, to: 100 }], 100, 0.9, isoAt,
    );
    expect([v.kept, v.values[0].ranges.length]).toEqual(['a', 2]);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/sensitivity/window.test.ts`
Expected: FAIL, cannot resolve `window.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/sensitivity/window.ts`:

```ts
import type { FactVariation, ValueShare } from '../envelope/types.ts';

export type FactSampler = (offsetSeconds: number) => ReadonlyMap<string, string>;
export type Segment = { value: string; from: number; to: number };

export const WINDOW_STEP_SECONDS = 600;

export function firstChange(valueAt: (t: number) => string, from: number, to: number): number {
  const initial = valueAt(from);
  let lo = from;
  let hi = to;
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2;
    if (valueAt(mid) === initial) lo = mid;
    else hi = mid;
  }
  return hi;
}

export function sweepFacts(sample: FactSampler, durationSeconds: number, stepSeconds: number): Map<string, Segment[]> {
  const cache = new Map<number, ReadonlyMap<string, string>>();
  const factsAt = (t: number): ReadonlyMap<string, string> => {
    const hit = cache.get(t);
    if (hit) return hit;
    const fresh = sample(t);
    cache.set(t, fresh);
    return fresh;
  };
  const valueOf = (key: string) => (t: number): string => factsAt(t).get(key) ?? 'null';
  const keys = [...factsAt(0).keys()];
  const segments = new Map(keys.map((key): [string, Segment[]] => [key, [{ value: valueOf(key)(0), from: 0, to: durationSeconds }]]));
  for (let a = 0; a < durationSeconds; a += stepSeconds) {
    const b = Math.min(a + stepSeconds, durationSeconds);
    for (const key of keys) {
      const at = valueOf(key);
      const list = segments.get(key) ?? [];
      let lo = a;
      while (at(lo) !== at(b)) {
        const change = firstChange(at, lo, b);
        list[list.length - 1].to = change;
        list.push({ value: at(change), from: change, to: durationSeconds });
        lo = change;
      }
    }
  }
  return segments;
}

export function summarizeSegments(
  segments: readonly Segment[],
  durationSeconds: number,
  keepShare: number,
  isoAt: (offset: number) => string,
): FactVariation {
  const byValue = new Map<string, ValueShare>();
  for (const segment of segments) {
    const entry = byValue.get(segment.value) ?? { value: segment.value, share: 0, ranges: [] };
    entry.share += (segment.to - segment.from) / durationSeconds;
    entry.ranges.push({ fromUtc: isoAt(segment.from), toUtc: isoAt(segment.to) });
    byValue.set(segment.value, entry);
  }
  const values = [...byValue.values()].sort((x, y) => y.share - x.share || x.value.localeCompare(y.value));
  const top = values[0];
  const kept = top.share >= keepShare ? top.value : null;
  return { kept, share: kept === null ? null : top.share, values };
}
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/sensitivity/window.ts packages/engine/test/sensitivity/window.test.ts
git commit -m "feat(engine): sweep a time window and share out each fact's values" -m "One generic sweep steps through the window at the shortest safe step and bisects every change to 1 s, including two changes inside one step. A value that holds for at least 90% of the window is kept and marked with its share and the clock ranges where it would differ (spec D4)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 26: Charts for an unknown birth time

**Files:**
- Create: `packages/engine/src/envelope/window-facts.ts`, `packages/engine/src/envelope/windowed.ts`
- Test: `packages/engine/test/envelope/windowed.test.ts`

**Interfaces:**
- Consumes: `sweepFacts`, `summarizeSegments`, `WINDOW_STEP_SECONDS`, `Segment` (Task 25); `WindowVariation` (Task 24); `computeHumanDesign` (Task 10); `computeJyotish`, `grahaLongitude`, `dashasOut`, `MahaOut` (Task 16); `vimshottari` (Task 14); `computeBazi`, `assembleBazi` (Task 22); `computeLuck` (Task 20); `INCARNATION_CROSSES` (Task 8); `WindowInput` (Task 24); `Charts`, `Conventions` (Task 24).
- Produces:
  - `chartFacts(charts: Charts): Map<string, string>` with keys `hd.type`, `hd.authority`, `hd.definition`, `hd.profile`, `hd.cross`, `hd.channels`, `hd.center.<center>`, `hd.<side>.<body>`, `jy.<graha>.sign|nakshatra|pada|d9|d10|dignity|retrograde`, `bz.year|month|day`
  - `type WindowedCharts = Charts & { variation: WindowVariation }`
  - `computeWindowedCharts(core: PositionCore, input: WindowInput, conventions: Conventions): WindowedCharts`

Rules (§8, D4, and the plan's reading of the gaps listed as open questions):
- Facts are sampled with the ascendant and the hour pillar switched off, so those are always `null`, with houses, house lords and the lagna's D9 and D10.
- The midpoint chart is the base. Each fact takes its kept value; a fact below 90% becomes `null`. Continuous values (longitudes, degree in sign) stay at the midpoint only when the kept discrete values equal the midpoint's; otherwise they are `null`. The design instant is `null` (it moves with the birth time).
- BaZi derived outputs (ten gods, hidden stems, day master, balance, clashes) are rebuilt from the kept pillars with `assembleBazi`.
- Dashas exist only when the Moon's nakshatra is kept. Main dates come from the midpoint (or the middle of the kept nakshatra's span if the midpoint is outside it); each boundary carries `startRange` from the earliest and latest instants of that span.
- Luck pillars need `sex` and a kept year pillar; each pillar carries `startRange` the same way (an assumption; see open questions).
- `windowVariation` lists only facts that take more than one value.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/envelope/windowed.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { resolveConventions } from '../../src/envelope/conventions.ts';
import { validateInput } from '../../src/envelope/input.ts';
import { computeWindowedCharts } from '../../src/envelope/windowed.ts';
import { grahaLongitude } from '../../src/jyotish/jyotish.ts';
import { nakshatraOf } from '../../src/jyotish/placements.ts';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const conventions = resolveConventions();
const nextDay = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

function windowed(startUtc: string, endUtc: string, sex: 'male' | 'female' | null = null) {
  const input = validateInput(core, { time: { known: false, windowStartUtc: startUtc, windowEndUtc: endUtc }, lat: 51.5, lon: 0, sex });
  if (input.kind !== 'window') throw new Error('expected a window');
  return computeWindowedCharts(core, input, conventions);
}

function moonNakshatraAt(utc: string): number {
  return nakshatraOf(grahaLongitude(core, momentOf(core, utc).jdUt, 'moon', conventions.jyotish).lon).index;
}

function findDay(changesMidday: boolean): string {
  for (let d = 0; d < 60; d++) {
    const day = new Date(Date.UTC(2000, 5, 1 + d)).toISOString().slice(0, 10);
    const [h0, h4, h20, h24] = ['T00:00:00Z', 'T04:00:00Z', 'T20:00:00Z', 'T23:59:59Z'].map((t) => moonNakshatraAt(`${day}${t}`));
    if (changesMidday && h0 === h4 && h4 !== h20 && h20 === h24) return day;
    if (!changesMidday && h0 === h24) return day;
  }
  throw new Error('no suitable day');
}

describe('a whole day with an unknown time', () => {
  const day = findDay(false);
  const charts = windowed(`${day}T00:00:00Z`, `${nextDay(day)}T00:00:00Z`, 'male');

  it('never guesses the ascendant, houses or the hour pillar', () => {
    expect([charts.jyotish.lagna, charts.jyotish.houseLords, charts.bazi.pillars.hour]).toEqual([null, null, null]);
    expect(charts.jyotish.grahas.every((g) => g.house === null)).toBe(true);
  });

  it('keeps the day master at about 96%, unless born after about 23:00', () => {
    const v = charts.variation['bz.day'];
    expect(v.kept).not.toBeNull();
    expect(v.share).toBeGreaterThan(0.94);
    expect(v.share).toBeLessThan(0.97);
    expect(v.values[1].ranges[0].fromUtc.slice(11, 13)).toMatch(/^2[23]$/);
    expect(charts.bazi.dayMaster).not.toBeNull();
  });

  it('gives dashas with a start range when the Moon stays in one nakshatra', () => {
    const first = charts.jyotish.dashas?.[0];
    expect(first?.startRange).not.toBeNull();
    expect(Date.parse(first?.startRange?.earliestUtc ?? '')).toBeLessThan(Date.parse(first?.startRange?.latestUtc ?? ''));
  });

  it('gives luck pillars a start range when sex is given', () => {
    expect(charts.bazi.luck?.pillars[0].startRange).not.toBeNull();
  });

  it('lists only facts that vary, with shares summing to 1', () => {
    for (const [key, v] of Object.entries(charts.variation)) {
      expect(v.values.length, key).toBeGreaterThan(1);
      expect(v.values.reduce((sum, x) => sum + x.share, 0), key).toBeCloseTo(1, 9);
    }
  });
});

describe('a day on which the Moon changes nakshatra between 04:00 and 20:00', () => {
  const day = findDay(true);
  const charts = windowed(`${day}T00:00:00Z`, `${nextDay(day)}T00:00:00Z`);

  it('leaves the Moon nakshatra and the dashas null', () => {
    const moon = charts.jyotish.grahas.find((g) => g.graha === 'moon');
    expect([moon?.nakshatra, charts.jyotish.dashas]).toEqual([null, null]);
    expect(charts.variation['jy.moon.nakshatra'].kept).toBeNull();
  });
});

describe('short and maximal windows', () => {
  it.each([
    ['2000-06-15T00:00:00Z', '2000-06-15T00:05:00Z'],
    ['2000-06-15T00:00:00Z', '2000-06-16T12:00:00Z'],
  ])('builds charts from %s to %s with shares summing to 1', (start, end) => {
    const charts = windowed(start, end);
    expect(charts.humanDesign.designUtc).toBeNull();
    for (const v of Object.values(charts.variation)) expect(v.values.reduce((sum, x) => sum + x.share, 0)).toBeCloseTo(1, 9);
  });
});
```

`findDay(true)` picks a day whose Moon changes nakshatra once between 04:00 and 20:00 UTC, so neither side can reach 90%.

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/envelope/windowed.test.ts`
Expected: FAIL, cannot resolve `windowed.ts`.

- [ ] **Step 2: Implement the fact table**

`packages/engine/src/envelope/window-facts.ts`:

```ts
import { stemBranchId } from '../bazi/names.ts';
import type { Charts } from './types.ts';

export function chartFacts(charts: Charts): Map<string, string> {
  const facts = new Map<string, string>();
  const hd = charts.humanDesign;
  facts.set('hd.type', String(hd.type));
  facts.set('hd.authority', String(hd.authority));
  facts.set('hd.definition', String(hd.definition));
  facts.set('hd.profile', hd.profile ? `${hd.profile.personality}-${hd.profile.design}` : 'null');
  facts.set('hd.cross', hd.cross ? `${hd.cross.angle}:${hd.cross.gates.join('-')}` : 'null');
  facts.set('hd.channels', hd.channels ? hd.channels.map((c) => c.join('-')).join(',') : 'null');
  for (const c of hd.centers) facts.set(`hd.center.${c.center}`, String(c.state));
  for (const a of hd.activations) facts.set(`hd.${a.side}.${a.body}`, `${a.gate}.${a.line}`);
  for (const g of charts.jyotish.grahas) {
    facts.set(`jy.${g.graha}.sign`, String(g.sign));
    facts.set(`jy.${g.graha}.nakshatra`, String(g.nakshatra));
    facts.set(`jy.${g.graha}.pada`, String(g.pada));
    facts.set(`jy.${g.graha}.d9`, String(g.d9));
    facts.set(`jy.${g.graha}.d10`, String(g.d10));
    facts.set(`jy.${g.graha}.dignity`, String(g.dignity));
    facts.set(`jy.${g.graha}.retrograde`, String(g.retrograde));
  }
  for (const name of ['year', 'month', 'day'] as const) {
    const pillar = charts.bazi.pillars[name];
    facts.set(`bz.${name}`, pillar ? stemBranchId(pillar) : 'null');
  }
  return facts;
}
```

- [ ] **Step 3: Implement the windowed charts**

`packages/engine/src/envelope/windowed.ts`:

```ts
import { assembleBazi, computeBazi } from '../bazi/bazi.ts';
import { computeLuck, type LuckPillars } from '../bazi/luck.ts';
import { BRANCHES, STEMS, type StemBranch } from '../bazi/names.ts';
import { type Moment, isoFromUnixMs, momentFromJd, shiftMoment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import { computeHumanDesign } from '../hd/human-design.ts';
import type { CrossAngle, HumanDesignChart } from '../hd/types.ts';
import { INCARNATION_CROSSES } from '../hd/vendor/incarnation-crosses.ts';
import { type JyotishChart, type MahaOut, computeJyotish, dashasOut, grahaLongitude } from '../jyotish/jyotish.ts';
import { NAKSHATRAS, SIGNS } from '../jyotish/tables.ts';
import { vimshottari } from '../jyotish/vimshottari.ts';
import { type Segment, WINDOW_STEP_SECONDS, summarizeSegments, sweepFacts } from '../sensitivity/window.ts';
import type { WindowInput } from './input.ts';
import type { Charts, Conventions, Sex, WindowVariation } from './types.ts';
import { chartFacts } from './window-facts.ts';

export type WindowedCharts = Charts & { variation: WindowVariation };
type Kept = (key: string) => string | null;

const ANGLE_INDEX: Readonly<Record<CrossAngle, number>> = { rax: 0, jx: 1, lax: 2 };

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  if (value === null || value === 'null') return null;
  if (!(allowed as readonly string[]).includes(value)) throw new Error(`unexpected fact value ${value}`);
  return value as T;
}

function stemBranchOf(value: string | null): StemBranch | null {
  if (value === null || value === 'null') return null;
  const [stem, branch] = value.split('-');
  return { stem: oneOf(stem, STEMS) as StemBranch['stem'], branch: oneOf(branch, BRANCHES) as StemBranch['branch'] };
}

function region(segments: readonly Segment[] | undefined, value: string): { from: number; to: number } {
  const matching = (segments ?? []).filter((s) => s.value === value);
  return { from: Math.min(...matching.map((s) => s.from)), to: Math.max(...matching.map((s) => s.to)) };
}

function applyHd(c: HumanDesignChart, kept: Kept): HumanDesignChart {
  const profile = kept('hd.profile');
  const cross = kept('hd.cross');
  const channels = kept('hd.channels');
  const crossOf = (value: string): HumanDesignChart['cross'] => {
    const [angle, gates] = value.split(':') as [CrossAngle, string];
    const four = gates.split('-').map(Number) as [number, number, number, number];
    return { angle, gates: four, name: INCARNATION_CROSSES[four[0]][ANGLE_INDEX[angle]] };
  };
  return {
    designUtc: null,
    activations: c.activations.map((a) => {
      const value = kept(`hd.${a.side}.${a.body}`);
      if (value === null) return { ...a, lon: null, gate: null, line: null };
      const [gate, line] = value.split('.').map(Number);
      return gate === a.gate && line === a.line ? a : { ...a, lon: null, gate, line };
    }),
    type: oneOf(kept('hd.type'), ['generator', 'manifesting-generator', 'projector', 'manifestor', 'reflector']),
    authority: oneOf(kept('hd.authority'), [
      'emotional', 'sacral', 'splenic', 'ego-manifested', 'ego-projected', 'self-projected', 'mental', 'lunar',
    ]),
    profile: profile === null ? null : { personality: Number(profile.split('-')[0]), design: Number(profile.split('-')[1]) },
    definition: oneOf(kept('hd.definition'), ['none', 'single', 'split', 'triple-split', 'quadruple-split']),
    centers: c.centers.map(({ center }) => ({ center, state: oneOf(kept(`hd.center.${center}`), ['defined', 'open']) })),
    channels: channels === null ? null : channels === '' ? [] : channels.split(',').map((p) => p.split('-').map(Number) as [number, number]),
    cross: cross === null ? null : crossOf(cross),
  };
}

function applyJyotish(c: JyotishChart, kept: Kept, dashas: MahaOut[] | null): JyotishChart {
  return {
    ayanamsaDeg: c.ayanamsaDeg,
    lagna: null,
    houseLords: null,
    dashas,
    grahas: c.grahas.map((g) => {
      const sign = oneOf(kept(`jy.${g.graha}.sign`), SIGNS);
      const nakshatra = oneOf(kept(`jy.${g.graha}.nakshatra`), NAKSHATRAS);
      const padaText = kept(`jy.${g.graha}.pada`);
      const pada = padaText === null ? null : Number(padaText);
      const d9 = oneOf(kept(`jy.${g.graha}.d9`), SIGNS);
      const retrograde = kept(`jy.${g.graha}.retrograde`);
      const consistent = sign === g.sign && nakshatra === g.nakshatra && pada === g.pada;
      return {
        ...g,
        lon: consistent ? g.lon : null,
        degree: consistent ? g.degree : null,
        sign,
        nakshatra,
        pada,
        house: null,
        d9,
        vargottama: sign !== null && d9 !== null ? sign === d9 : null,
        d10: oneOf(kept(`jy.${g.graha}.d10`), SIGNS),
        dignity: oneOf(kept(`jy.${g.graha}.dignity`), ['exalted', 'debilitated', 'moolatrikona', 'own', 'friend', 'neutral', 'enemy']),
        retrograde: retrograde === null ? null : retrograde === 'true',
      };
    }),
  };
}

function rangeOf(a: string, b: string): { earliestUtc: string; latestUtc: string } {
  return Date.parse(a) <= Date.parse(b) ? { earliestUtc: a, latestUtc: b } : { earliestUtc: b, latestUtc: a };
}

export function computeWindowedCharts(core: PositionCore, input: WindowInput, conventions: Conventions): WindowedCharts {
  const at = (offset: number): Moment => shiftMoment(input.start, offset);
  const chartsAt = (m: Moment, sex: Sex | null): Charts => ({
    humanDesign: computeHumanDesign(core, m, { node: conventions.humanDesign.node }),
    jyotish: computeJyotish(core, m, null, conventions.jyotish),
    bazi: computeBazi(core, m, { lon: input.lon, sex, withHour: false, conventions: conventions.bazi }),
  });
  const segments = sweepFacts((t) => chartFacts(chartsAt(at(t), null)), input.durationSeconds, WINDOW_STEP_SECONDS);
  const isoAt = (offset: number): string => isoFromUnixMs(at(offset).unixMs);
  const summaries = new Map(
    [...segments].map(([key, list]) => [key, summarizeSegments(list, input.durationSeconds, conventions.fixed.unknownTimeKeepShare, isoAt)]),
  );
  const kept: Kept = (key) => summaries.get(key)?.kept ?? null;
  const midOffset = input.durationSeconds / 2;
  const representative = (span: { from: number; to: number }): number =>
    midOffset >= span.from && midOffset < span.to ? midOffset : (span.from + span.to) / 2;
  const mid = chartsAt(input.mid, input.sex);

  const moonNakshatra = kept('jy.moon.nakshatra');
  let dashas: MahaOut[] | null = null;
  if (moonNakshatra !== null) {
    const span = region(segments.get('jy.moon.nakshatra'), moonNakshatra);
    const mahasAt = (offset: number) => {
      const m = at(offset);
      return vimshottari(m.jdUt, grahaLongitude(core, m.jdUt, 'moon', conventions.jyotish).lon, conventions.jyotish.dashaYearDays);
    };
    const iso = (jd: number): string => isoFromUnixMs(momentFromJd(input.start, jd).unixMs);
    const early = mahasAt(span.from);
    const late = mahasAt(Math.max(span.from, span.to - 1));
    dashas = dashasOut(input.start, mahasAt(representative(span))).map((maha, i) => ({
      ...maha,
      startRange: rangeOf(iso(early[i].startJd), iso(late[i].startJd)),
      antars: maha.antars.map((antar, j) => ({
        ...antar,
        startRange: rangeOf(iso(early[i].antars[j].startJd), iso(late[i].antars[j].startJd)),
      })),
    }));
  }

  const yearPillar = kept('bz.year');
  let luck: LuckPillars | null = null;
  if (input.sex !== null && yearPillar !== null) {
    const span = region(segments.get('bz.year'), yearPillar);
    const sex = input.sex;
    const luckAt = (offset: number): LuckPillars => computeLuck(at(offset), sex, conventions.bazi.luckStart);
    const early = luckAt(span.from);
    const late = luckAt(Math.max(span.from, span.to - 1));
    const main = luckAt(representative(span));
    luck = { ...main, pillars: main.pillars.map((p, i) => ({ ...p, startRange: rangeOf(early.pillars[i].startUtc, late.pillars[i].startUtc) })) };
  }

  const bazi = assembleBazi(
    { year: stemBranchOf(yearPillar), month: stemBranchOf(kept('bz.month')), day: stemBranchOf(kept('bz.day')), hour: null },
    { termClockUtc8: null, trueSolar: null },
    luck,
  );
  const variation = Object.fromEntries([...summaries].filter(([, v]) => v.values.length > 1));
  return { humanDesign: applyHd(mid.humanDesign, kept), jyotish: applyJyotish(mid.jyotish, kept, dashas), bazi, variation };
}
```

- [ ] **Step 4: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS. Note the runtime: one whole-day window samples about 150 to 400 charts; if the Node test takes over a few seconds, profile before changing the step (the step is a correctness bound, not a tuning knob).

```bash
git add packages/engine/src/envelope/window-facts.ts packages/engine/src/envelope/windowed.ts packages/engine/test/envelope/windowed.test.ts
git commit -m "feat(engine): charts for an unknown birth time under the 90% rule" -m "The ascendant, everything built on it and the hour pillar are always missing. Every other fact is swept across the window: kept when one value holds for at least 90% of it, marked with its share, otherwise null. BaZi outputs are rebuilt from the kept pillars, and dashas and luck pillars carry start ranges across the span where their basis holds." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 27: The chart envelope, warnings and determinism

**Files:**
- Create: `packages/engine/src/envelope/envelope.ts`, `packages/engine/src/index.ts`
- Test: `packages/engine/test/envelope/envelope.test.ts`

**Interfaces:**
- Consumes: Tasks 10, 16, 22, 24, 26; `isFullPrecision` (Task 4); `designMoment` (Task 10); `Runtime` (Task 4).
- Produces:
  - `engineInfo(runtime: Runtime): ChartEnvelope['engine']` (version from `package.json`, commit from `__YUHD_ENGINE_COMMIT__` or `'unbuilt'`)
  - `warningsFor(core: PositionCore, input: ValidatedInput): Warning[]` (fixed order: `moshier-ephemeris`, `high-latitude`, `luck-pillars-omitted`, `time-unknown`)
  - `buildChart(runtime: Runtime, input: BirthInput, conventions?: unknown, options?: { now?: () => Date }): ChartEnvelope`
  - `src/index.ts` re-exports the public API as it grows: `loadRuntime`, `buildChart`, types.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/envelope/envelope.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildChart } from '../../src/envelope/envelope.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { errorFieldOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const fixed = (iso: string) => () => new Date(iso);
const gandhi: BirthInput = { time: { known: true, utc: '1869-10-02T02:33:26Z' }, lat: 21.6422, lon: 69.6093, sex: 'male' };
const codes = (input: BirthInput): string[] => buildChart(runtime, input).warnings.map((w) => w.code);

describe('chart envelope v1', () => {
  const envelope = buildChart(runtime, gandhi, undefined, { now: fixed('2026-12-17T00:00:00Z') });

  it('carries schema, engine, conventions and the three charts', () => {
    expect(envelope.schema).toBe(1);
    expect(envelope.engine.swiss.ephemeris.map((e) => e.header)).toEqual([
      expect.stringContaining('DE441'), expect.stringContaining('DE441'),
    ]);
    expect(envelope.conventions.jyotish.ayanamsa).toBe('lahiri');
    expect([envelope.sensitivity, envelope.windowVariation]).toEqual([null, null]);
    expect(envelope.jyotish.lagna?.sign).toBe('libra');
  });

  it('is byte-identical for the same input apart from computedAt', () => {
    const again = buildChart(runtime, gandhi, undefined, { now: fixed('2030-01-01T00:00:00Z') });
    const strip = (e: typeof envelope) => JSON.stringify({ ...e, computedAt: '' });
    expect(strip(again)).toBe(strip(envelope));
    expect(JSON.stringify(buildChart(runtime, gandhi, undefined, { now: fixed('2026-12-17T00:00:00Z') }))).toBe(JSON.stringify(envelope));
  });

  it('records a switched convention', () => {
    expect(buildChart(runtime, gandhi, { jyotish: { ayanamsa: 'true-citra' } }).conventions.jyotish.ayanamsa).toBe('true-citra');
  });

  it('rejects bad input naming the field', () => {
    expect(errorFieldOf(() => buildChart(runtime, { ...gandhi, lon: 200 }))).toBe('lon');
  });
});

describe('warnings', () => {
  it('has none for a normal chart with sex given', () => {
    expect(codes(gandhi)).toEqual([]);
  });

  it('omits luck pillars without sex, never assuming a direction', () => {
    expect(codes({ ...gandhi, sex: null })).toEqual(['luck-pillars-omitted']);
    expect(buildChart(runtime, { ...gandhi, sex: null }).bazi.luck).toBeNull();
  });

  it('warns, and does not fail, when the design moment falls before the DE441 files', () => {
    expect(codes({ ...gandhi, time: { known: true, utc: '1800-02-01T12:00:00Z' } })).toEqual(['moshier-ephemeris']);
  });

  it('warns for dates outside 1800-2399', () => {
    expect(codes({ ...gandhi, time: { known: true, utc: '1750-06-01T12:00:00Z' } })).toEqual(['moshier-ephemeris']);
  });

  it.each([[78.22, 15.65], [89.99, 0], [-70, 0]])('warns at latitude %d and still gives a finite ascendant', (lat, lon) => {
    const e = buildChart(runtime, { ...gandhi, time: { known: true, utc: '1990-12-30T13:49:32Z' }, lat, lon });
    expect(e.warnings.map((w) => w.code)).toEqual(['high-latitude']);
    expect(Number.isFinite(e.jyotish.lagna?.lon)).toBe(true);
  });

  it('flags an unknown time and fills windowVariation', () => {
    const e = buildChart(runtime, {
      ...gandhi, time: { known: false, windowStartUtc: '1990-12-30T00:00:00Z', windowEndUtc: '1990-12-31T00:00:00Z' },
    });
    expect(e.warnings.map((w) => w.code)).toEqual(['time-unknown']);
    expect(e.windowVariation).not.toBeNull();
    expect(e.sensitivity).toBeNull();
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/envelope/envelope.test.ts`
Expected: FAIL, cannot resolve `envelope.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/envelope/envelope.ts`:

```ts
import packageJson from '../../package.json' with { type: 'json' };
import { computeBazi } from '../bazi/bazi.ts';
import { isFullPrecision } from '../core/position-core.ts';
import type { PositionCore, Runtime } from '../core/types.ts';
import { computeHumanDesign, designMoment } from '../hd/human-design.ts';
import { computeJyotish } from '../jyotish/jyotish.ts';
import { resolveConventions } from './conventions.ts';
import { type KnownInput, type ValidatedInput, validateInput } from './input.ts';
import type { BirthInput, ChartEnvelope, Charts, Conventions, Warning, WarningCode } from './types.ts';
import { computeWindowedCharts } from './windowed.ts';

const HIGH_LATITUDE_DEG = 66;
const MESSAGES: Readonly<Record<WarningCode, string>> = {
  'moshier-ephemeris':
    'Some positions fall outside 1800-2399, so they come from the Moshier analytic ephemeris (within about 2 arcseconds) instead of the DE441 files.',
  'high-latitude': 'Above 66° latitude the ascendant moves erratically; treat the ascendant and houses with care.',
  'luck-pillars-omitted': 'Sex was not given, so BaZi luck pillars are omitted. They are never assumed.',
  'time-unknown':
    'The birth time is unknown. The ascendant, houses and hour pillar are missing; other findings are kept only where they hold for at least 90% of the time window.',
};

export function engineInfo(runtime: Runtime): ChartEnvelope['engine'] {
  return {
    version: packageJson.version,
    commit: typeof __YUHD_ENGINE_COMMIT__ === 'string' ? __YUHD_ENGINE_COMMIT__ : 'unbuilt',
    swiss: { ...runtime.swiss, ephemeris: runtime.swiss.ephemeris.map((e) => ({ ...e })) },
  };
}

export function warningsFor(core: PositionCore, input: ValidatedInput): Warning[] {
  const earliest = input.kind === 'known' ? input.moment : input.start;
  const latest = input.kind === 'known' ? input.moment : input.end;
  const active: Record<WarningCode, boolean> = {
    'moshier-ephemeris': !isFullPrecision(designMoment(core, earliest).jdUt) || !isFullPrecision(latest.jdUt),
    'high-latitude': Math.abs(input.lat) > HIGH_LATITUDE_DEG,
    'luck-pillars-omitted': input.sex === null,
    'time-unknown': input.kind === 'window',
  };
  return (Object.keys(MESSAGES) as WarningCode[]).filter((code) => active[code]).map((code) => ({ code, message: MESSAGES[code] }));
}

function knownCharts(core: PositionCore, input: KnownInput, conventions: Conventions): Charts {
  return {
    humanDesign: computeHumanDesign(core, input.moment, { node: conventions.humanDesign.node }),
    jyotish: computeJyotish(core, input.moment, { lat: input.lat, lon: input.lon }, conventions.jyotish),
    bazi: computeBazi(core, input.moment, { lon: input.lon, sex: input.sex, withHour: true, conventions: conventions.bazi }),
  };
}

export function buildChart(
  runtime: Runtime,
  input: BirthInput,
  conventions?: unknown,
  options: { now?: () => Date } = {},
): ChartEnvelope {
  const resolved = resolveConventions(conventions);
  const validated = validateInput(runtime.core, input);
  const windowed = validated.kind === 'window' ? computeWindowedCharts(runtime.core, validated, resolved) : null;
  const charts = validated.kind === 'known' ? knownCharts(runtime.core, validated, resolved) : (windowed as Charts);
  return {
    schema: 1,
    engine: engineInfo(runtime),
    computedAt: (options.now ?? (() => new Date()))().toISOString(),
    input: structuredClone(input),
    conventions: resolved,
    warnings: warningsFor(runtime.core, validated),
    jyotish: charts.jyotish,
    humanDesign: charts.humanDesign,
    bazi: charts.bazi,
    sensitivity: null,
    windowVariation: windowed ? windowed.variation : null,
  };
}
```

`packages/engine/src/index.ts`:

```ts
export { loadRuntime } from './core/runtime.ts';
export type { Body, Position, Runtime, Zodiac } from './core/types.ts';
export { buildChart } from './envelope/envelope.ts';
export type { BirthInput, ChartEnvelope, Conventions, ConventionsOverride, Warning, WarningCode } from './envelope/types.ts';
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/envelope/envelope.ts packages/engine/src/index.ts packages/engine/test/envelope/envelope.test.ts
git commit -m "feat(engine): chart envelope v1 with warnings and determinism" -m "One versioned shape for all three systems, with the conventions, the Swiss version, WASM and ephemeris hashes, and warnings for Moshier dates, high latitudes, omitted luck pillars and unknown times. The same input and engine give a byte-identical envelope apart from computedAt." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 28: Citation IDs: grammar, vocabularies, enumerateIds(envelope)

**Files:**
- Create: `packages/engine/src/ids/vocab.ts`, `packages/engine/src/ids/grammar.ts`, `packages/engine/src/ids/enumerate.ts`, `packages/engine/src/ids/index.ts`
- Test: `packages/engine/test/ids/ids.test.ts`

**Interfaces:**
- Consumes (types only): `ChartEnvelope` (Task 24).
- Produces: `ID_PATTERN`; `normalizeId(raw: string): string` (trim and lowercase only); `isWellFormedId(id: string): boolean`; `type Citation = { raw: string; id: string; start: number; end: number }`; `extractCitations(text: string): Citation[]` (`⟦…⟧`, U+27E6/U+27E7); `enumerateIds(source: ChartEnvelope): string[]` (sorted, unique; Task 30 widens it to timing reports); vocabulary arrays in `vocab.ts`.
- Rule: files in `src/ids/` import only from `src/ids/` or with `import type`. A test enforces it.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/ids/ids.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { BRANCHES, STEMS, TEN_GODS } from '../../src/bazi/names.ts';
import { buildChart } from '../../src/envelope/envelope.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { CENTERS, HD_BODIES } from '../../src/hd/types.ts';
import { enumerateIds, extractCitations, isWellFormedId } from '../../src/ids/index.ts';
import * as vocab from '../../src/ids/vocab.ts';
import { GRAHAS, NAKSHATRAS, SIGNS } from '../../src/jyotish/tables.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const gandhi: BirthInput = { time: { known: true, utc: '1869-10-02T02:33:26Z' }, lat: 21.6422, lon: 69.6093, sex: 'male' };
const ids = enumerateIds(buildChart(runtime, gandhi));

describe('grammar', () => {
  it.each([
    'hd:type:manifesting-generator', 'hd:authority:ego-projected', 'hd:profile:6-2', 'hd:center:heart:open', 'hd:channel:20-34',
    'hd:gate:34.2', 'hd:design:moon:59.4', 'hd:cross:lax:51-57-61-62', 'jy:venus:d9:taurus', 'jy:moon:nakshatra:ashlesha:4',
    'jy:saturn:house:8', 'jy:house:10:lord:mars', 'jy:jupiter:dignity:exalted', 'jy:dasha:venus:saturn', 'bz:pillar:day:jia-xu',
    'bz:day-master:jia', 'bz:ten-god:month:shang-guan', 'bz:favorable:water', 'bz:clash:year-day', 'bz:luck:jia-shen',
    'bz:annual:2027:ding-wei', 'sky:saturn-return:2', 'jy:transit:saturn:pisces',
  ])('accepts the spec example %s', (id) => {
    expect(isWellFormedId(id)).toBe(true);
  });

  it.each(['HD:gate:34', 'hd', 'xx:gate:34', 'hd:gate:34 2', 'hd::gate'])('rejects %s', (id) => {
    expect(isWellFormedId(id)).toBe(false);
  });

  it('extracts citations, trimming and lowercasing only', () => {
    expect(extractCitations('A gift ⟦ HD:Gate:34.2 ⟧ and ⟦jy:moon⟧.').map((c) => c.id)).toEqual(['hd:gate:34.2', 'jy:moon']);
  });
});

describe('enumerateIds(envelope)', () => {
  it('produces only well-formed IDs', () => {
    expect(ids.filter((id) => !isWellFormedId(id))).toEqual([]);
  });

  it('covers placements, dashas and BaZi parts from the chart', () => {
    for (const id of ['jy:lagna:sign:libra', 'jy:moon:nakshatra:ashlesha', 'jy:dasha:mercury', 'jy:dasha:mercury:saturn']) {
      expect(ids).toContain(id);
    }
    expect(ids.some((id) => id.startsWith('bz:day-master:'))).toBe(true);
    expect(ids.some((id) => id.startsWith('bz:luck:'))).toBe(true);
    expect(ids.filter((id) => id.startsWith('hd:personality:') || id.startsWith('hd:design:'))).toHaveLength(26);
  });

  it('gives null fields no IDs', () => {
    const noSex = enumerateIds(buildChart(runtime, { ...gandhi, sex: null }));
    expect(noSex.some((id) => id.startsWith('bz:luck:'))).toBe(false);
    const unknown = enumerateIds(buildChart(runtime, {
      ...gandhi, time: { known: false, windowStartUtc: '1869-10-02T00:00:00Z', windowEndUtc: '1869-10-03T00:00:00Z' },
    }));
    expect(unknown.filter((id) => id.startsWith('jy:lagna:') || id.startsWith('bz:pillar:hour:') || id.includes(':house:'))).toEqual([]);
  });
});

describe('src/ids imports no WASM', () => {
  const sources = import.meta.glob('../../src/ids/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

  it('imports and re-exports only from ids/ or with import type', () => {
    const offending = Object.entries(sources).flatMap(([file, text]) =>
      text.split('\n').filter((line) => /^(import|export) .* from '/.test(line) && !/^(import|export) type /.test(line) && !/from '\.\/[a-z-]+\.ts'/.test(line))
        .map((line) => `${file}: ${line}`),
    );
    expect(offending).toEqual([]);
  });

  it('keeps its vocabularies equal to the engine tables', () => {
    expect([vocab.SIGNS, vocab.NAKSHATRAS, vocab.GRAHAS, vocab.HD_BODIES, vocab.CENTERS, vocab.STEMS, vocab.BRANCHES, vocab.TEN_GODS])
      .toEqual([[...SIGNS], [...NAKSHATRAS], [...GRAHAS], [...HD_BODIES], [...CENTERS], [...STEMS], [...BRANCHES], [...TEN_GODS]]);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/ids/ids.test.ts`
Expected: FAIL, cannot resolve `ids/index.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/ids/vocab.ts` (copies, not imports: `src/ids` must load without the engine):

```ts
export const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
export const NAKSHATRAS = [
  'ashwini', 'bharani', 'krittika', 'rohini', 'mrigashira', 'ardra', 'punarvasu', 'pushya', 'ashlesha', 'magha', 'purva-phalguni',
  'uttara-phalguni', 'hasta', 'chitra', 'swati', 'vishakha', 'anuradha', 'jyeshtha', 'mula', 'purva-ashadha', 'uttara-ashadha',
  'shravana', 'dhanishta', 'shatabhisha', 'purva-bhadrapada', 'uttara-bhadrapada', 'revati',
];
export const GRAHAS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
export const HD_BODIES = [
  'sun', 'earth', 'moon', 'north-node', 'south-node', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto',
];
export const CENTERS = ['head', 'ajna', 'throat', 'g', 'heart', 'sacral', 'spleen', 'solar-plexus', 'root'];
export const STEMS = ['jia', 'yi', 'bing', 'ding', 'wu', 'ji', 'geng', 'xin', 'ren', 'gui'];
export const BRANCHES = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'];
export const TEN_GODS = ['bi-jian', 'jie-cai', 'shi-shen', 'shang-guan', 'pian-cai', 'zheng-cai', 'qi-sha', 'zheng-guan', 'pian-yin', 'zheng-yin'];
export const PILLARS = ['year', 'month', 'day', 'hour'] as const;
```

`packages/engine/src/ids/grammar.ts`:

```ts
export const ID_PATTERN = /^(hd|jy|bz|sky)(:[a-z0-9.-]+)+$/;
export type Citation = { raw: string; id: string; start: number; end: number };

export function normalizeId(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isWellFormedId(id: string): boolean {
  return ID_PATTERN.test(id);
}

export function extractCitations(text: string): Citation[] {
  return [...text.matchAll(/⟦([^⟦⟧]*)⟧/g)].map((match) => ({
    raw: match[1],
    id: normalizeId(match[1]),
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
}
```

`packages/engine/src/ids/enumerate.ts`:

```ts
import type { ChartEnvelope } from '../envelope/types.ts';
import { PILLARS } from './vocab.ts';

function envelopeIds(e: ChartEnvelope): string[] {
  const ids: string[] = [];
  const hd = e.humanDesign;
  if (hd.type) ids.push(`hd:type:${hd.type}`);
  if (hd.authority) ids.push(`hd:authority:${hd.authority}`);
  if (hd.definition) ids.push(`hd:definition:${hd.definition}`);
  if (hd.profile) ids.push(`hd:profile:${hd.profile.personality}-${hd.profile.design}`);
  for (const c of hd.centers) if (c.state) ids.push(`hd:center:${c.center}:${c.state}`);
  for (const [lo, hi] of hd.channels ?? []) ids.push(`hd:channel:${lo}-${hi}`);
  for (const a of hd.activations) {
    if (a.gate === null) continue;
    ids.push(`hd:gate:${a.gate}`);
    if (a.line !== null) ids.push(`hd:gate:${a.gate}.${a.line}`, `hd:${a.side}:${a.body}:${a.gate}.${a.line}`);
  }
  if (hd.cross) ids.push(`hd:cross:${hd.cross.angle}:${hd.cross.gates.join('-')}`);

  const jy = e.jyotish;
  if (jy.lagna) {
    const l = jy.lagna;
    ids.push(`jy:lagna:sign:${l.sign}`, `jy:lagna:d9:${l.d9}`, `jy:lagna:d10:${l.d10}`);
    ids.push(`jy:lagna:nakshatra:${l.nakshatra}`, `jy:lagna:nakshatra:${l.nakshatra}:${l.pada}`);
  }
  for (const g of jy.grahas) {
    if (g.sign) ids.push(`jy:${g.graha}:sign:${g.sign}`);
    if (g.d9) ids.push(`jy:${g.graha}:d9:${g.d9}`);
    if (g.d10) ids.push(`jy:${g.graha}:d10:${g.d10}`);
    if (g.nakshatra) {
      ids.push(`jy:${g.graha}:nakshatra:${g.nakshatra}`);
      if (g.pada !== null) ids.push(`jy:${g.graha}:nakshatra:${g.nakshatra}:${g.pada}`);
    }
    if (g.house !== null) ids.push(`jy:${g.graha}:house:${g.house}`);
    if (g.vargottama) ids.push(`jy:${g.graha}:vargottama`);
    if (g.retrograde) ids.push(`jy:${g.graha}:retrograde`);
    if (g.dignity) ids.push(`jy:${g.graha}:dignity:${g.dignity}`);
  }
  for (const h of jy.houseLords ?? []) ids.push(`jy:house:${h.house}:lord:${h.lord}`);
  for (const maha of jy.dashas ?? []) {
    ids.push(`jy:dasha:${maha.lord}`);
    for (const antar of maha.antars) ids.push(`jy:dasha:${maha.lord}:${antar.lord}`);
  }

  const bz = e.bazi;
  for (const name of PILLARS) {
    const p = bz.pillars[name];
    if (!p) continue;
    ids.push(`bz:pillar:${name}:${p.stem}-${p.branch}`);
    if (p.tenGod) ids.push(`bz:ten-god:${name}:${p.tenGod}`);
    for (const h of p.hidden) {
      ids.push(`bz:hidden:${name}:${h.stem}`);
      if (h.tenGod) ids.push(`bz:ten-god:${name}:hidden:${h.tenGod}`);
    }
  }
  if (bz.dayMaster) ids.push(`bz:day-master:${bz.dayMaster.stem}`);
  if (bz.balance) {
    const b = bz.balance;
    ids.push(...b.strongest.map((el) => `bz:element:strongest:${el}`), ...b.weakest.map((el) => `bz:element:weakest:${el}`));
    ids.push(...b.missing.map((el) => `bz:element:missing:${el}`), `bz:strength:${b.strength}`, `bz:favorable:${b.favorable}`);
  }
  for (const [a, b] of bz.clashes) ids.push(`bz:clash:${a}-${b}`);
  for (const p of bz.luck?.pillars ?? []) ids.push(`bz:luck:${p.stem}-${p.branch}`);
  return ids;
}

export function enumerateIds(source: ChartEnvelope): string[] {
  return [...new Set(envelopeIds(source))].sort();
}
```

`packages/engine/src/ids/index.ts`:

```ts
export { enumerateIds } from './enumerate.ts';
export { type Citation, ID_PATTERN, extractCitations, isWellFormedId, normalizeId } from './grammar.ts';
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/ids packages/engine/test/ids
git commit -m "feat(engine): closed set of citation IDs for an envelope" -m "enumerateIds is a pure function in src/ids, which imports no WASM, so paste-back checking works without loading the engine. IDs follow the spec's grammar and vocabularies; null fields contribute none." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 29: Birth-time sensitivity

**Files:**
- Create: `packages/engine/src/sensitivity/scanner.ts`, `packages/engine/src/sensitivity/probes.ts`, `packages/engine/src/sensitivity/sensitivity.ts`
- Modify: `packages/engine/src/index.ts`
- Test: `packages/engine/test/sensitivity/scanner.test.ts`, `packages/engine/test/sensitivity/sensitivity.test.ts`

**Interfaces:**
- Consumes: `activationsAt`, `designMoment` (Task 10); `deriveFromGates` (Task 9); `grahaLongitude` (Task 16); placements and tables (Task 12); `pillarIdsAt` (Task 19); `stemBranchId` (Task 18); `KnownInput`, `validateInput`, `resolveConventions` (Task 24); `ChartEnvelope` (Task 24).
- Produces:
  - `type Probe = { stepSeconds: number; fingerprint: (offsetSeconds: number) => string; evaluate: (offsetSeconds: number) => string }`
  - `type Hold = { holdsSeconds: number | null; neighbor: string | null }`; `SCAN_LIMIT_SECONDS = 43_200`
  - `scanDirection(probe: Probe, direction: 1 | -1, limitSeconds?: number): Hold`
  - `SENSITIVITY_KEYS: readonly SensitivityKey[]` in the order `hd-type, hd-authority, hd-profile, ascendant-sign, moon-nakshatra, bz-hour, bz-day, bz-month, bz-year` (`SensitivityKey`, `SensitivityEntry` and `Sensitivity` are the Task 24 types)
  - `sensitivityProbes(core: PositionCore, input: KnownInput, conventions: Conventions): Record<SensitivityKey, Probe>` with the §7 safe steps (120, 1200, 1200, 3600 for profile, 3600 for Moon nakshatra, 600, 600, 3600, 3600 s)
  - `computeSensitivity(runtime: Runtime, input: BirthInput, conventions?: unknown): Sensitivity | null` (`null` for unknown time)
  - `withSensitivity(envelope: ChartEnvelope, sensitivity: Sensitivity | null): ChartEnvelope`

Algorithm (§7): walk out from birth in safe steps to ±12 h; when the fingerprint changes inside a step, bisect to 1 s; evaluate the conclusion there; if unchanged, continue from that point. `holdsSeconds` is the last whole second at which the conclusion still held; `null` means it held across ±12 h.

- [ ] **Step 1: Write the failing tests**

`packages/engine/test/sensitivity/scanner.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { scanDirection } from '../../src/sensitivity/scanner.ts';

const probe = (change: (t: number) => string, fingerprint = change, stepSeconds = 600) => ({ stepSeconds, fingerprint, evaluate: change });

describe('scanDirection', () => {
  it('finds when a conclusion changes after birth, to the second', () => {
    expect(scanDirection(probe((t) => (t < 125.4 ? 'A' : 'B')), 1)).toEqual({ holdsSeconds: 125, neighbor: 'B' });
  });

  it('finds when it changes before birth', () => {
    expect(scanDirection(probe((t) => (t > -3600.7 ? 'A' : 'Z')), -1)).toEqual({ holdsSeconds: 3600, neighbor: 'Z' });
  });

  it('returns null when nothing changes within 12 hours', () => {
    expect(scanDirection(probe(() => 'A'), 1)).toEqual({ holdsSeconds: null, neighbor: null });
  });

  it('continues past a fingerprint change that leaves the conclusion alone', () => {
    const fingerprint = (t: number): string => (t < 100 ? 'f0' : t < 300 ? 'f1' : 'f2');
    const conclusion = (t: number): string => (t < 300 ? 'A' : 'B');
    const hold = scanDirection({ stepSeconds: 600, fingerprint, evaluate: conclusion }, 1);
    expect(hold.neighbor).toBe('B');
    expect(hold.holdsSeconds).toBeGreaterThanOrEqual(299);
    expect(hold.holdsSeconds).toBeLessThanOrEqual(300);
  });
});
```

`packages/engine/test/sensitivity/sensitivity.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { stemBranchId } from '../../src/bazi/names.ts';
import { pillarIdsAt } from '../../src/bazi/pillars.ts';
import { shiftMoment } from '../../src/core/time.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { computeHumanDesign } from '../../src/hd/human-design.ts';
import { computeJyotish } from '../../src/jyotish/jyotish.ts';
import { computeSensitivity } from '../../src/sensitivity/sensitivity.ts';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const { core } = runtime;
const LAHIRI = { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 } as const;
const input: BirthInput = { time: { known: true, utc: '1948-04-09T05:05:00Z' }, lat: 43.65, lon: -79.38, sex: null };
const birth = momentOf(core, '1948-04-09T05:05:00Z');
const sensitivity = computeSensitivity(runtime, input);

const independent: Record<string, (seconds: number) => string> = {
  'hd-type': (s) => String(computeHumanDesign(core, shiftMoment(birth, s), { node: 'true' }).type),
  'ascendant-sign': (s) => String(computeJyotish(core, shiftMoment(birth, s), { lat: 43.65, lon: -79.38 }, LAHIRI).lagna?.sign),
  'moon-nakshatra': (s) => String(computeJyotish(core, shiftMoment(birth, s), null, LAHIRI).grahas[1].nakshatra),
  'bz-hour': (s) => stemBranchId(pillarIdsAt(core, shiftMoment(birth, s), -79.38, '23:00').hour),
};

describe('birth-time sensitivity (Ra Uru Hu, Toronto)', () => {
  it('reports every conclusion', () => {
    expect(Object.keys(sensitivity ?? {})).toEqual([
      'hd-type', 'hd-authority', 'hd-profile', 'ascendant-sign', 'moon-nakshatra', 'bz-hour', 'bz-day', 'bz-month', 'bz-year',
    ]);
  });

  it.each(Object.keys(independent))('places the %s boundaries where an independent recomputation flips', (key) => {
    const entry = sensitivity?.[key as keyof typeof sensitivity];
    const value = independent[key];
    expect(entry?.value).toBe(value(0));
    if (entry?.holdsAfterSeconds != null) {
      expect(value(entry.holdsAfterSeconds - 1)).toBe(entry.value);
      expect(value(entry.holdsAfterSeconds + 2)).toBe(entry.after);
    }
    if (entry?.holdsBeforeSeconds != null) {
      expect(value(-(entry.holdsBeforeSeconds - 1))).toBe(entry.value);
      expect(value(-(entry.holdsBeforeSeconds + 2))).toBe(entry.before);
    }
  });

  it('bounds the ascendant sign within a few hours either side', () => {
    const asc = sensitivity?.['ascendant-sign'];
    expect((asc?.holdsBeforeSeconds ?? Number.POSITIVE_INFINITY) + (asc?.holdsAfterSeconds ?? Number.POSITIVE_INFINITY)).toBeLessThan(4 * 3600);
  });

  it('is null for an unknown birth time', () => {
    expect(computeSensitivity(runtime, { ...input, time: { known: false, windowStartUtc: '1948-04-09T00:00:00Z', windowEndUtc: '1948-04-10T00:00:00Z' } })).toBeNull();
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/sensitivity/scanner.test.ts test/sensitivity/sensitivity.test.ts`
Expected: FAIL, cannot resolve `scanner.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/sensitivity/scanner.ts`:

```ts
export type Probe = { stepSeconds: number; fingerprint: (offsetSeconds: number) => string; evaluate: (offsetSeconds: number) => string };
export type Hold = { holdsSeconds: number | null; neighbor: string | null };
export const SCAN_LIMIT_SECONDS = 12 * 3600;

export function scanDirection(probe: Probe, direction: 1 | -1, limitSeconds: number = SCAN_LIMIT_SECONDS): Hold {
  const original = probe.evaluate(0);
  let from = 0;
  let fingerprint = probe.fingerprint(0);
  while (Math.abs(from) < limitSeconds) {
    const to = direction * Math.min(Math.abs(from) + probe.stepSeconds, limitSeconds);
    if (probe.fingerprint(to) === fingerprint) {
      from = to;
      continue;
    }
    let held = from;
    let changed = to;
    while (Math.abs(changed - held) > 1) {
      const mid = (held + changed) / 2;
      if (probe.fingerprint(mid) === fingerprint) held = mid;
      else changed = mid;
    }
    const value = probe.evaluate(changed);
    if (value !== original) return { holdsSeconds: Math.floor(Math.abs(held)), neighbor: value };
    from = changed;
    fingerprint = probe.fingerprint(changed);
  }
  return { holdsSeconds: null, neighbor: null };
}
```

`packages/engine/src/sensitivity/probes.ts`:

```ts
import { stemBranchId } from '../bazi/names.ts';
import { type PillarIds, pillarIdsAt } from '../bazi/pillars.ts';
import { type Moment, shiftMoment } from '../core/time.ts';
import type { PositionCore, Zodiac } from '../core/types.ts';
import type { KnownInput } from '../envelope/input.ts';
import type { Conventions, SensitivityKey } from '../envelope/types.ts';
import { deriveFromGates, type Derivation } from '../hd/derive.ts';
import { activationsAt, designMoment } from '../hd/human-design.ts';
import type { Activation } from '../hd/types.ts';
import { grahaLongitude } from '../jyotish/jyotish.ts';
import { nakshatraOf, signIndex } from '../jyotish/placements.ts';
import { NAKSHATRAS, SIGNS } from '../jyotish/tables.ts';
import type { Probe } from './scanner.ts';

export const SENSITIVITY_KEYS: readonly SensitivityKey[] = [
  'hd-type', 'hd-authority', 'hd-profile', 'ascendant-sign', 'moon-nakshatra', 'bz-hour', 'bz-day', 'bz-month', 'bz-year',
];

function memo<T>(compute: (t: number) => T): (t: number) => T {
  const cache = new Map<number, T>();
  return (t) => {
    if (cache.has(t)) return cache.get(t) as T;
    const value = compute(t);
    cache.set(t, value);
    return value;
  };
}

export function sensitivityProbes(core: PositionCore, input: KnownInput, conventions: Conventions): Record<SensitivityKey, Probe> {
  const at = (t: number): Moment => shiftMoment(input.moment, t);
  const node = conventions.humanDesign.node;
  const activations = memo((t): Activation[] => {
    const m = at(t);
    return [...activationsAt(core, m.jdUt, 'personality', node), ...activationsAt(core, designMoment(core, m).jdUt, 'design', node)];
  });
  const gates = (t: number): string => activations(t).map((a) => a.gate).join(',');
  const derived = memo((t): Derivation => deriveFromGates(new Set(activations(t).map((a) => a.gate))));
  const profile = (t: number): string => `${activations(t)[0].line}-${activations(t)[13].line}`;
  const sidereal: Zodiac = { kind: 'sidereal', ayanamsa: conventions.jyotish.ayanamsa };
  const ascendant = (t: number): string => SIGNS[signIndex(core.ascendant(at(t).jdUt, input.lat, input.lon, sidereal).asc)];
  const moon = (t: number): string => NAKSHATRAS[nakshatraOf(grahaLongitude(core, at(t).jdUt, 'moon', conventions.jyotish).lon).index];
  const pillars = memo((t): PillarIds => pillarIdsAt(core, at(t), input.lon, conventions.bazi.dayRollover));
  const pillar = (name: keyof PillarIds) => (t: number): string => stemBranchId(pillars(t)[name]);
  const same = (stepSeconds: number, f: (t: number) => string): Probe => ({ stepSeconds, fingerprint: f, evaluate: f });
  return {
    'hd-type': { stepSeconds: 1200, fingerprint: gates, evaluate: (t) => derived(t).type },
    'hd-authority': { stepSeconds: 1200, fingerprint: gates, evaluate: (t) => derived(t).authority },
    'hd-profile': same(3600, profile),
    'ascendant-sign': same(120, ascendant),
    'moon-nakshatra': same(3600, moon),
    'bz-hour': same(600, pillar('hour')),
    'bz-day': same(600, pillar('day')),
    'bz-month': same(3600, pillar('month')),
    'bz-year': same(3600, pillar('year')),
  };
}
```

`packages/engine/src/sensitivity/sensitivity.ts`:

```ts
import type { Runtime } from '../core/types.ts';
import { resolveConventions } from '../envelope/conventions.ts';
import { validateInput } from '../envelope/input.ts';
import type { BirthInput, ChartEnvelope, Sensitivity, SensitivityEntry, SensitivityKey } from '../envelope/types.ts';
import { SENSITIVITY_KEYS, sensitivityProbes } from './probes.ts';
import { scanDirection } from './scanner.ts';

export type { Sensitivity, SensitivityEntry };

export function computeSensitivity(runtime: Runtime, input: BirthInput, conventions?: unknown): Sensitivity | null {
  const resolved = resolveConventions(conventions);
  const validated = validateInput(runtime.core, input);
  if (validated.kind === 'window') return null;
  const probes = sensitivityProbes(runtime.core, validated, resolved);
  const entries = SENSITIVITY_KEYS.map((key): [SensitivityKey, SensitivityEntry] => {
    const probe = probes[key];
    const before = scanDirection(probe, -1);
    const after = scanDirection(probe, 1);
    return [key, {
      value: probe.evaluate(0),
      holdsBeforeSeconds: before.holdsSeconds,
      holdsAfterSeconds: after.holdsSeconds,
      before: before.neighbor,
      after: after.neighbor,
    }];
  });
  return Object.fromEntries(entries) as Sensitivity;
}

export function withSensitivity(envelope: ChartEnvelope, sensitivity: Sensitivity | null): ChartEnvelope {
  return { ...envelope, sensitivity };
}
```

Add to `src/index.ts`:

```ts
export { computeSensitivity, withSensitivity } from './sensitivity/sensitivity.ts';
export type { Sensitivity, SensitivityEntry } from './sensitivity/sensitivity.ts';
```

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

```bash
git add packages/engine/src/sensitivity packages/engine/src/index.ts packages/engine/test/sensitivity
git commit -m "feat(engine): birth-time sensitivity with one generic scanner" -m "Each conclusion declares a fingerprint and a safe step shorter than its fastest change; the scanner walks out to 12 hours either side, bisects every fingerprint change to 1 s and keeps going when the conclusion survives it. Phase 3 can then say how far the birth time may move before each conclusion changes." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 30: Timing for a given today, and its citation IDs

**Files:**
- Create: `packages/engine/src/bazi/annual.ts`, `packages/engine/src/timing/types.ts`, `packages/engine/src/timing/changes.ts`, `packages/engine/src/timing/timing.ts`
- Modify: `packages/engine/src/ids/enumerate.ts` (accept a `TimingReport`), `packages/engine/src/index.ts`
- Test: `packages/engine/test/timing/timing.test.ts`

**Interfaces:**
- Consumes: `subPeriods` (Task 14); `SIGNS`, `signIndex`, `grahaLongitude`, `wholeSignHouse` (Tasks 12, 16); tyme helpers and clocks (Task 18); `validateInput`, `momentFromUtc` (Task 24); `ChartEnvelope` (Task 24); `angularDifference`, `TROPICAL`.
- Produces (`bazi/annual.ts`): `lichunUnixMs(year: number): number`; `annualPillar(year: number): StemBranch`.
- Produces (`timing/changes.ts`): `findValueChanges(valueAt: (jd: number) => string, fromJd: number, toJd: number, stepDays: number): { jd: number; value: string }[]`; `findAngleCrossings(diffAt: (jd: number) => number, fromJd: number, toJd: number, stepDays: number): number[]` (both to 1 s).
- Produces (`timing/types.ts`):
  - `type Dated = { startUtc: string; endUtc: string }`
  - `type TimingChange = { kind: 'maha' | 'antar' | 'pratyantar'; lords: Graha[]; atUtc: string } | { kind: 'luck'; stem: Stem; branch: Branch; atUtc: string } | { kind: 'annual'; year: number; stem: Stem; branch: Branch; atUtc: string }`
  - `type Ingress = { body: 'jupiter' | 'saturn'; sign: Sign; atUtc: string; houseFromLagna: number | null; houseFromMoon: number | null }`
  - `type TurningPoint = { kind: 'maha'; lord: Graha; atUtc: string } | { kind: 'luck'; stem: Stem; branch: Branch; atUtc: string } | { kind: 'saturn-return'; n: number; hitsUtc: string[] } | { kind: 'uranus-opposition'; hitsUtc: string[] }`
  - `type TimingReport = { kind: 'timing'; asOfUtc: string; horizonYears: number; ageYears: number; current: { dasha: { maha: Graha; antar: Graha; pratyantar: Graha; mahaPeriod: Dated; antarPeriod: Dated; pratyantarPeriod: Dated } | null; luck: (StemBranch & Dated) | null; annual: { year: number; stem: Stem; branch: Branch } & Dated }; transits: { jupiter: Sign; saturn: Sign }; changes: TimingChange[]; ingresses: Ingress[]; turningPoints: TurningPoint[] }`
- Produces (`timing/timing.ts`): `LIFETIME_YEARS = 120`; `timing(runtime: Runtime, envelope: ChartEnvelope, asOfUtc: string, horizonYears?: number): TimingReport` (`horizonYears` in (0, 120], default 1).
- Produces (ids): `enumerateIds(source: ChartEnvelope | TimingReport): string[]`; timing IDs are pratyantar dashas, annual pillars, `sky:saturn-return:<n>`, `sky:uranus-opposition`, `jy:transit:<jupiter|saturn>:<sign>`.

Saturn returns and the Uranus opposition are tropical (§11) and are searched over 120 years from birth (the Vimshottari span; the spec gives no lifetime span). For an unknown-time envelope, birth is the window midpoint.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/timing/timing.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { annualPillar, lichunUnixMs } from '../../src/bazi/annual.ts';
import { buildChart } from '../../src/envelope/envelope.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { enumerateIds, isWellFormedId } from '../../src/ids/index.ts';
import { timing } from '../../src/timing/timing.ts';
import { errorFieldOf } from '../helpers/errors.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const gandhiInput: BirthInput = { time: { known: true, utc: '1869-10-02T02:33:26Z' }, lat: 21.6422, lon: 69.6093, sex: 'male' };
const gandhi = buildChart(runtime, gandhiInput);
const between = (iso: string, from: string, to: string): boolean => iso >= from && iso <= to;

describe("Gandhi's timing at 1900-01-01", () => {
  const report = timing(runtime, gandhi, '1900-01-01T00:00:00Z', 1);

  it('gives his age in whole years', () => {
    expect(report.ageYears).toBe(30);
  });

  it('is in the Sun mahadasha, Moon antardasha', () => {
    expect([report.current.dasha?.maha, report.current.dasha?.antar]).toEqual(['sun', 'moon']);
  });

  it('finds the first Saturn return in 1897-1900, every retrograde pass included', () => {
    const first = report.turningPoints.find((t) => t.kind === 'saturn-return' && t.n === 1);
    expect(first && first.kind === 'saturn-return' && first.hitsUtc.length).toBeGreaterThanOrEqual(1);
    if (first?.kind === 'saturn-return') for (const hit of first.hitsUtc) expect(between(hit, '1897-01-01', '1900-12-31')).toBe(true);
  });

  it('finds the Uranus opposition around 1910', () => {
    const opposition = report.turningPoints.find((t) => t.kind === 'uranus-opposition');
    if (opposition?.kind !== 'uranus-opposition') throw new Error('no Uranus opposition');
    for (const hit of opposition.hitsUtc) expect(between(hit, '1908-01-01', '1913-12-31')).toBe(true);
  });

  it('lists every mahadasha change after birth among the turning points', () => {
    expect(report.turningPoints.filter((t) => t.kind === 'maha')).toHaveLength(8);
  });

  it('enumerates only well-formed timing IDs, including the Saturn return', () => {
    const ids = enumerateIds(report);
    expect(ids.filter((id) => !isWellFormedId(id))).toEqual([]);
    expect(ids).toContain('sky:saturn-return:1');
    expect(ids.some((id) => /^jy:dasha:sun:moon:[a-z]+$/.test(id))).toBe(true);
  });
});

describe('annual pillar and ingresses', () => {
  it('gives 2027 the ding-wei annual pillar from Lichun', () => {
    expect(annualPillar(2027)).toEqual({ stem: 'ding', branch: 'wei' });
    expect(new Date(lichunUnixMs(2027)).toISOString().slice(0, 10)).toBe('2027-02-04');
    const report = timing(runtime, gandhi, '2027-06-01T00:00:00Z', 1);
    expect(report.current.annual).toMatchObject({ year: 2027, stem: 'ding', branch: 'wei' });
    expect(enumerateIds(report)).toContain('bz:annual:2027:ding-wei');
  });

  it('finds Saturn entering sidereal Pisces and Jupiter entering sidereal Gemini in 2025, with houses', () => {
    const report = timing(runtime, gandhi, '2025-01-01T00:00:00Z', 1);
    const saturn = report.ingresses.find((i) => i.body === 'saturn' && i.sign === 'pisces');
    const jupiter = report.ingresses.find((i) => i.body === 'jupiter' && i.sign === 'gemini');
    expect(saturn && between(saturn.atUtc, '2025-03-15', '2025-04-15')).toBe(true);
    expect(jupiter && between(jupiter.atUtc, '2025-05-01', '2025-05-31')).toBe(true);
    expect(saturn?.houseFromLagna).not.toBeNull();
    expect(saturn?.houseFromMoon).not.toBeNull();
  });
});

describe('validation', () => {
  it.each([[0], [121], [Number.NaN]])('rejects horizonYears %d', (h) => {
    expect(errorFieldOf(() => timing(runtime, gandhi, '2025-01-01T00:00:00Z', h))).toBe('horizonYears');
  });

  it('rejects a bad asOfUtc', () => {
    expect(errorFieldOf(() => timing(runtime, gandhi, '2025-13-01T00:00:00Z'))).toBe('asOfUtc');
  });

  it('works without dashas or luck pillars', () => {
    const unknown = buildChart(runtime, {
      ...gandhiInput, sex: null, time: { known: false, windowStartUtc: '1990-06-15T00:00:00Z', windowEndUtc: '1990-06-15T12:00:00Z' },
    });
    const report = timing(runtime, unknown, '2026-12-17T00:00:00Z');
    expect(report.current.luck).toBeNull();
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/timing/timing.test.ts`
Expected: FAIL, cannot resolve `annual.ts`.

- [ ] **Step 2: Implement the helpers**

`packages/engine/src/bazi/annual.ts`:

```ts
import { SolarTerm } from 'tyme4ts';
import { TERM_CLOCK_OFFSET_MINUTES, unixMsOfWallClock, wallClockAt } from './clocks.ts';
import { BRANCHES, STEMS, type StemBranch } from './names.ts';
import { eightCharAt } from './tyme.ts';

export function lichunUnixMs(year: number): number {
  const t = SolarTerm.fromName(year, '立春').getJulianDay().getSolarTime();
  const wall = { year: t.getYear(), month: t.getMonth(), day: t.getDay(), hour: t.getHour(), minute: t.getMinute(), second: t.getSecond() };
  return unixMsOfWallClock(wall, TERM_CLOCK_OFFSET_MINUTES);
}

export function annualPillar(year: number): StemBranch {
  const cycle = eightCharAt(wallClockAt(lichunUnixMs(year) + 1000, TERM_CLOCK_OFFSET_MINUTES), '23:00').getYear();
  return { stem: STEMS[cycle.getHeavenStem().getIndex()], branch: BRANCHES[cycle.getEarthBranch().getIndex()] };
}
```

`packages/engine/src/timing/changes.ts`:

```ts
const SECOND = 1 / 86_400;

function bisect(isFirstSide: (jd: number) => boolean, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  while (b - a > SECOND) {
    const mid = (a + b) / 2;
    if (isFirstSide(mid)) a = mid;
    else b = mid;
  }
  return b;
}

export function findValueChanges(valueAt: (jd: number) => string, fromJd: number, toJd: number, stepDays: number): { jd: number; value: string }[] {
  const changes: { jd: number; value: string }[] = [];
  let a = fromJd;
  let va = valueAt(a);
  while (a < toJd) {
    const b = Math.min(a + stepDays, toJd);
    const vb = valueAt(b);
    if (vb !== va) {
      const jd = bisect((x) => valueAt(x) === va, a, b);
      const value = valueAt(jd);
      changes.push({ jd, value });
      a = jd;
      va = value;
      continue;
    }
    a = b;
  }
  return changes;
}

export function findAngleCrossings(diffAt: (jd: number) => number, fromJd: number, toJd: number, stepDays: number): number[] {
  const hits: number[] = [];
  let a = fromJd;
  let da = diffAt(a);
  while (a < toJd) {
    const b = Math.min(a + stepDays, toJd);
    const db = diffAt(b);
    if (Math.sign(da) !== Math.sign(db) && Math.abs(da - db) < 180) {
      const side = Math.sign(da);
      hits.push(bisect((x) => Math.sign(diffAt(x)) === side, a, b));
    }
    a = b;
    da = db;
  }
  return hits;
}
```

- [ ] **Step 3: Implement the types and `timing`**

`packages/engine/src/timing/types.ts`:

```ts
import type { Branch, Stem, StemBranch } from '../bazi/names.ts';
import type { Graha, Sign } from '../jyotish/tables.ts';

export type Dated = { startUtc: string; endUtc: string };
export type TimingChange =
  | { kind: 'maha' | 'antar' | 'pratyantar'; lords: Graha[]; atUtc: string }
  | { kind: 'luck'; stem: Stem; branch: Branch; atUtc: string }
  | { kind: 'annual'; year: number; stem: Stem; branch: Branch; atUtc: string };
export type Ingress = { body: 'jupiter' | 'saturn'; sign: Sign; atUtc: string; houseFromLagna: number | null; houseFromMoon: number | null };
export type TurningPoint =
  | { kind: 'maha'; lord: Graha; atUtc: string }
  | { kind: 'luck'; stem: Stem; branch: Branch; atUtc: string }
  | { kind: 'saturn-return'; n: number; hitsUtc: string[] }
  | { kind: 'uranus-opposition'; hitsUtc: string[] };
export type TimingReport = {
  kind: 'timing';
  asOfUtc: string;
  horizonYears: number;
  ageYears: number;
  current: {
    dasha: { maha: Graha; antar: Graha; pratyantar: Graha; mahaPeriod: Dated; antarPeriod: Dated; pratyantarPeriod: Dated } | null;
    luck: (StemBranch & Dated) | null;
    annual: { year: number; stem: Stem; branch: Branch } & Dated;
  };
  transits: { jupiter: Sign; saturn: Sign };
  changes: TimingChange[];
  ingresses: Ingress[];
  turningPoints: TurningPoint[];
};
```

`packages/engine/src/timing/timing.ts`:

```ts
import { annualPillar, lichunUnixMs } from '../bazi/annual.ts';
import { angularDifference } from '../core/angles.ts';
import { EngineError } from '../core/errors.ts';
import { type Moment, isoFromUnixMs, momentFromJd } from '../core/time.ts';
import { type Runtime, TROPICAL } from '../core/types.ts';
import { momentFromUtc, validateInput } from '../envelope/input.ts';
import type { ChartEnvelope } from '../envelope/types.ts';
import { grahaLongitude } from '../jyotish/jyotish.ts';
import { signIndex, wholeSignHouse } from '../jyotish/placements.ts';
import { SIGNS, type Sign } from '../jyotish/tables.ts';
import { subPeriods } from '../jyotish/vimshottari.ts';
import { findAngleCrossings, findValueChanges } from './changes.ts';
import type { Dated, Ingress, TimingChange, TimingReport, TurningPoint } from './types.ts';

export const LIFETIME_YEARS = 120;
const YEAR_DAYS = 365.2425;
const SATURN_PERIOD_YEARS = 29.457;

function invalid(field: string, message: string): EngineError {
  return new EngineError('invalid-input', `${field}: ${message}`, { field });
}

function contains(period: Dated, ms: number): boolean {
  return Date.parse(period.startUtc) <= ms && ms < Date.parse(period.endUtc);
}

function ageYears(birthMs: number, asOfMs: number): number {
  const b = new Date(birthMs);
  const a = new Date(asOfMs);
  const before = a.getUTCMonth() < b.getUTCMonth() || (a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() < b.getUTCDate());
  return a.getUTCFullYear() - b.getUTCFullYear() - (before ? 1 : 0);
}

export function timing(runtime: Runtime, envelope: ChartEnvelope, asOfUtc: string, horizonYears = 1): TimingReport {
  if (!(Number.isFinite(horizonYears) && horizonYears > 0 && horizonYears <= LIFETIME_YEARS)) {
    throw invalid('horizonYears', `must be more than 0 and at most ${LIFETIME_YEARS}`);
  }
  const { core } = runtime;
  const asOf = momentFromUtc(core, asOfUtc, 'asOfUtc');
  const input = validateInput(core, envelope.input);
  const birth: Moment = input.kind === 'known' ? input.moment : input.mid;
  const endMs = asOf.unixMs + horizonYears * YEAR_DAYS * 86_400_000;
  const endJd = asOf.jdUt + horizonYears * YEAR_DAYS;
  const iso = (jd: number): string => isoFromUnixMs(momentFromJd(asOf, jd).unixMs);
  const within = (atUtc: string): boolean => Date.parse(atUtc) > asOf.unixMs && Date.parse(atUtc) <= endMs;
  const changes: TimingChange[] = [];

  let dasha: TimingReport['current']['dasha'] = null;
  for (const maha of envelope.jyotish.dashas ?? []) {
    if (within(maha.startUtc)) changes.push({ kind: 'maha', lords: [maha.lord], atUtc: maha.startUtc });
    for (const antar of maha.antars) {
      if (within(antar.startUtc)) changes.push({ kind: 'antar', lords: [maha.lord, antar.lord], atUtc: antar.startUtc });
      const antarMs = { lord: antar.lord, startJd: Date.parse(antar.startUtc), endJd: Date.parse(antar.endUtc) };
      if (antarMs.endJd <= asOf.unixMs || antarMs.startJd > endMs) continue;
      for (const p of subPeriods(antarMs)) {
        const period = { startUtc: isoFromUnixMs(p.startJd), endUtc: isoFromUnixMs(p.endJd) };
        if (within(period.startUtc)) changes.push({ kind: 'pratyantar', lords: [maha.lord, antar.lord, p.lord], atUtc: period.startUtc });
        if (contains(period, asOf.unixMs)) {
          dasha = { maha: maha.lord, antar: antar.lord, pratyantar: p.lord, mahaPeriod: { startUtc: maha.startUtc, endUtc: maha.endUtc },
            antarPeriod: { startUtc: antar.startUtc, endUtc: antar.endUtc }, pratyantarPeriod: period };
        }
      }
    }
  }

  const luckPillars = envelope.bazi.luck?.pillars ?? [];
  const currentLuck = luckPillars.find((p) => contains(p, asOf.unixMs));
  for (const p of luckPillars) if (within(p.startUtc)) changes.push({ kind: 'luck', stem: p.stem, branch: p.branch, atUtc: p.startUtc });

  const calendarYear = new Date(asOf.unixMs).getUTCFullYear();
  const annualYear = asOf.unixMs >= lichunUnixMs(calendarYear) ? calendarYear : calendarYear - 1;
  const annual = {
    year: annualYear, ...annualPillar(annualYear),
    startUtc: isoFromUnixMs(lichunUnixMs(annualYear)), endUtc: isoFromUnixMs(lichunUnixMs(annualYear + 1)),
  };
  if (within(annual.endUtc)) changes.push({ kind: 'annual', year: annualYear + 1, ...annualPillar(annualYear + 1), atUtc: annual.endUtc });

  const lagnaSign = envelope.jyotish.lagna ? SIGNS.indexOf(envelope.jyotish.lagna.sign) : null;
  const moonSign = envelope.jyotish.grahas.find((g) => g.graha === 'moon')?.sign ?? null;
  const signAt = (body: 'jupiter' | 'saturn') => (jd: number): string => SIGNS[signIndex(grahaLongitude(core, jd, body, envelope.conventions.jyotish).lon)];
  const ingresses: Ingress[] = (['jupiter', 'saturn'] as const).flatMap((body) =>
    findValueChanges(signAt(body), asOf.jdUt, endJd, 1).map(({ jd, value }) => {
      const sign = SIGNS.indexOf(value as Sign);
      return {
        body, sign: value as Sign, atUtc: iso(jd),
        houseFromLagna: lagnaSign === null ? null : wholeSignHouse(sign, lagnaSign),
        houseFromMoon: moonSign === null ? null : wholeSignHouse(sign, SIGNS.indexOf(moonSign)),
      };
    }),
  );

  const lifeEnd = birth.jdUt + LIFETIME_YEARS * YEAR_DAYS;
  const tropical = (body: 'saturn' | 'uranus', jd: number): number => core.position(jd, body, TROPICAL).lon;
  const natalSaturn = tropical('saturn', birth.jdUt);
  const natalUranus = tropical('uranus', birth.jdUt);
  const saturnHits = findAngleCrossings((jd) => angularDifference(tropical('saturn', jd), natalSaturn), birth.jdUt + YEAR_DAYS, lifeEnd, 5);
  const returns = new Map<number, string[]>();
  for (const jd of saturnHits) {
    const n = Math.round((jd - birth.jdUt) / YEAR_DAYS / SATURN_PERIOD_YEARS);
    returns.set(n, [...(returns.get(n) ?? []), iso(jd)]);
  }
  const oppositionHits = findAngleCrossings((jd) => angularDifference(tropical('uranus', jd), natalUranus + 180), birth.jdUt, lifeEnd, 10);
  const turningPoints: TurningPoint[] = [
    ...(envelope.jyotish.dashas ?? []).filter((m) => Date.parse(m.startUtc) > birth.unixMs).map((m): TurningPoint => ({ kind: 'maha', lord: m.lord, atUtc: m.startUtc })),
    ...luckPillars.map((p): TurningPoint => ({ kind: 'luck', stem: p.stem, branch: p.branch, atUtc: p.startUtc })),
    ...[...returns].map(([n, hitsUtc]): TurningPoint => ({ kind: 'saturn-return', n, hitsUtc })),
    ...(oppositionHits.length > 0 ? [{ kind: 'uranus-opposition', hitsUtc: oppositionHits.map(iso) } as TurningPoint] : []),
  ];

  return {
    kind: 'timing',
    asOfUtc,
    horizonYears,
    ageYears: ageYears(birth.unixMs, asOf.unixMs),
    current: { dasha, luck: currentLuck ? { stem: currentLuck.stem, branch: currentLuck.branch, startUtc: currentLuck.startUtc, endUtc: currentLuck.endUtc } : null, annual },
    transits: { jupiter: signAt('jupiter')(asOf.jdUt) as Sign, saturn: signAt('saturn')(asOf.jdUt) as Sign },
    changes: changes.sort((a, b) => a.atUtc.localeCompare(b.atUtc)),
    ingresses: ingresses.sort((a, b) => a.atUtc.localeCompare(b.atUtc)),
    turningPoints,
  };
}
```

- [ ] **Step 4: Widen `enumerateIds` to timing reports**

In `packages/engine/src/ids/enumerate.ts` add `import type { TimingReport } from '../timing/types.ts';`, add this function, and replace `enumerateIds`:

```ts
function timingIds(t: TimingReport): string[] {
  const ids: string[] = [];
  const d = t.current.dasha;
  if (d) ids.push(`jy:dasha:${d.maha}:${d.antar}:${d.pratyantar}`);
  for (const c of t.changes) {
    if (c.kind === 'pratyantar') ids.push(`jy:dasha:${c.lords.join(':')}`);
    if (c.kind === 'annual') ids.push(`bz:annual:${c.year}:${c.stem}-${c.branch}`);
  }
  ids.push(`bz:annual:${t.current.annual.year}:${t.current.annual.stem}-${t.current.annual.branch}`);
  ids.push(`jy:transit:jupiter:${t.transits.jupiter}`, `jy:transit:saturn:${t.transits.saturn}`);
  for (const i of t.ingresses) ids.push(`jy:transit:${i.body}:${i.sign}`);
  for (const p of t.turningPoints) {
    if (p.kind === 'saturn-return') ids.push(`sky:saturn-return:${p.n}`);
    if (p.kind === 'uranus-opposition') ids.push('sky:uranus-opposition');
  }
  return ids;
}

export function enumerateIds(source: ChartEnvelope | TimingReport): string[] {
  const ids = 'schema' in source ? envelopeIds(source) : timingIds(source);
  return [...new Set(ids)].sort();
}
```

Add to `src/index.ts`:

```ts
export { timing } from './timing/timing.ts';
export type { TimingReport } from './timing/types.ts';
export { enumerateIds } from './ids/index.ts';
```

- [ ] **Step 5: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS. If the Gandhi Sun-Moon expectation fails by a few days, print the Sun mahadasha's antardasha dates and compare with Task 16's PyJHora-checked boundaries before touching the test.

```bash
git add packages/engine/src/bazi/annual.ts packages/engine/src/timing packages/engine/src/ids/enumerate.ts packages/engine/src/index.ts packages/engine/test/timing
git commit -m "feat(engine): timing for a given today" -m "Current maha, antar and pratyantar dashas, luck and annual pillars with dates; changes within the horizon; Jupiter and Saturn sidereal ingresses with houses from the lagna and the Moon; and lifetime turning points, including every Saturn return and the Uranus opposition as exact tropical dates. Timing is computed on demand and never stored in the envelope." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 5 **Status** to Complete.

---

## Stage 6: Own Swiss Ephemeris 2.10.04 build, worker, budgets

**Goal:** replace swisseph-wasm with our own reproducible SE 2.10.04 WASM (only the loader changes), ship the worker and its typed client, and enforce the size and speed budgets in CI.
**Success Criteria:** the whole suite passes on the own build; `swe_version` is 2.10.04; a Docker rebuild matches `SHA256SUMS`; the worker download is at most 2,500,000 bytes gzip; first chart and sensitivity each within 1 s at 4× CPU throttling.
**Tests:** `test/core/own-backend.test.ts`, `test/worker/worker.test.ts`, `scripts/size-budget.ts`, `scripts/speed-budget.ts`, `.github/workflows/wasm-repro.yml`.
**Status:** Complete

### Task 31: Vendored SE 2.10.04 sources and the pinned Docker build

**Files:**
- Create: `packages/engine/wasm/swisseph/` (C sources and headers from tag `v2.10.04`, plus `LICENSE`), `packages/engine/wasm/verify-sources.sh`, `packages/engine/wasm/Dockerfile`, `packages/engine/wasm/build.sh`, `packages/engine/wasm/exported-functions.json`
- Create (built, committed): `packages/engine/wasm/swisseph.mjs`, `packages/engine/wasm/swisseph.wasm`, `packages/engine/wasm/SHA256SUMS`, `packages/engine/wasm/swisseph.d.mts`
- Create: `packages/engine/src/core/wasm-sha256.ts`
- Test: `packages/engine/test/core/wasm-build.test.ts`
- Modify: `biome.json` (exclude `**/wasm/swisseph.mjs`)

**Interfaces:**
- Produces: `SWISS_WASM_SHA256: string` (the committed `swisseph.wasm` hash); a default export `createSwissModule(options: { wasmBinary: Uint8Array }): Promise<SwissModule>` from `wasm/swisseph.mjs`, typed by `swisseph.d.mts`.

- [ ] **Step 1: Vendor the C sources and add the check script**

```bash
work="$(mktemp -d)"
git clone --quiet --depth 1 --branch v2.10.04 https://github.com/aloistr/swisseph.git "$work/swisseph"
git -C "$work/swisseph" rev-parse HEAD
mkdir -p packages/engine/wasm/swisseph
for f in swecl.c swedate.c swedate.h swedll.h swehel.c swehouse.c swehouse.h swejpl.c swejpl.h swemmoon.c swemplan.c \
         swemptab.h swenut2000a.h sweodef.h sweph.c sweph.h swephexp.h swephlib.c swephlib.h LICENSE; do
  cp "$work/swisseph/$f" packages/engine/wasm/swisseph/
done
```

Expected: `06678c788c5e944fae05c808113d55b88ece3733`. Not vendored: `swetest.c`, `swemini.c`, `obama.c`, `swevents.*`, `sweephe4.*`, `swephgen4.c` (programs and generators, not library code).

`packages/engine/wasm/verify-sources.sh`:

```bash
#!/usr/bin/env bash
# Fails unless every vendored Swiss Ephemeris file is byte-identical to tag v2.10.04.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone --quiet --depth 1 --branch v2.10.04 https://github.com/aloistr/swisseph.git "$work/swisseph"
test "$(git -C "$work/swisseph" rev-parse HEAD)" = "06678c788c5e944fae05c808113d55b88ece3733"
for file in "$here"/swisseph/*; do
  cmp "$file" "$work/swisseph/$(basename "$file")"
done
echo "vendored sources match v2.10.04"
```

Run: `chmod +x packages/engine/wasm/*.sh && packages/engine/wasm/verify-sources.sh`
Expected: `vendored sources match v2.10.04`.

- [ ] **Step 2: Pin the toolchain and write the build**

Check the digest is still what the evaluation used: `docker buildx imagetools inspect emscripten/emsdk:6.0.3 | grep Digest` must print `sha256:bb0910e6a18bb9bd7cb31ae4ed40f9073148b78cb2cdb8ea8676454e0d85425c` (checked 2026-12-17). If it differs, stop and tell the user: a retagged image breaks reproducibility.

`packages/engine/wasm/Dockerfile`:

```dockerfile
FROM emscripten/emsdk:6.0.3@sha256:bb0910e6a18bb9bd7cb31ae4ed40f9073148b78cb2cdb8ea8676454e0d85425c
WORKDIR /src
```

`packages/engine/wasm/exported-functions.json` (exactly §4.1's list):

```json
["_swe_version", "_swe_set_ephe_path", "_swe_utc_to_jd", "_swe_jdut1_to_utc", "_swe_julday", "_swe_revjul",
 "_swe_deltat_ex", "_swe_calc_ut", "_swe_houses_ex", "_swe_set_sid_mode", "_swe_get_ayanamsa_ex_ut", "_swe_sidtime",
 "_swe_time_equ", "_swe_solcross_ut", "_swe_get_current_file_data", "_swe_close", "_malloc", "_free"]
```

`packages/engine/wasm/build.sh` (`SOURCE_DATE_EPOCH` is the v2.10.04 tag time, 2026-12-01T12:48:04Z; the output path inside the container is always `/out` so the glue never embeds a host path):

```bash
#!/usr/bin/env bash
# Builds swisseph.mjs and swisseph.wasm from the vendored sources in the pinned emsdk image.
# usage: build.sh [output-dir]   (default: this directory)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:-$here}" && cd "${1:-$here}" && pwd)"
docker build --quiet -t yuhd-swisseph-build "$here" > /dev/null
docker run --rm -e SOURCE_DATE_EPOCH=1796129284 -v "$here":/src:ro -v "$out":/out -w /src yuhd-swisseph-build \
  emcc -O3 \
    swisseph/swecl.c swisseph/swedate.c swisseph/swehel.c swisseph/swehouse.c swisseph/swejpl.c \
    swisseph/swemmoon.c swisseph/swemplan.c swisseph/sweph.c swisseph/swephlib.c \
    -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker,node -sALLOW_MEMORY_GROWTH -sDYNAMIC_EXECUTION=0 \
    -sEXPORT_NAME=createSwissModule \
    -sEXPORTED_FUNCTIONS=@exported-functions.json \
    -sEXPORTED_RUNTIME_METHODS=ccall,FS,HEAPF64,HEAP32,UTF8ToString,stringToUTF8 \
    -o /out/swisseph.mjs
(cd "$out" && shasum -a 256 swisseph.mjs swisseph.wasm)
```

`EXPORT_NAME` and `EXPORTED_RUNTIME_METHODS` are not in §4.1's flag list; the loader needs both (open question 10 records this).

- [ ] **Step 3: Build twice and compare**

```bash
packages/engine/wasm/build.sh | tee packages/engine/wasm/SHA256SUMS
packages/engine/wasm/build.sh "$(mktemp -d)"
gzip -9c packages/engine/wasm/swisseph.wasm | wc -c
```

Expected: both runs print the same two hashes; the gzip size is at most 200,000 bytes (§5). If the second build differs, find the nondeterminism (timestamps, paths) before going on.

`packages/engine/wasm/swisseph.d.mts`:

```ts
export type SwissModule = {
  ccall(name: string, returnType: 'number' | 'string' | null, argTypes: ('number' | 'string')[], args: (number | string)[]): unknown;
  _malloc(bytes: number): number;
  _free(pointer: number): void;
  readonly HEAPF64: Float64Array;
  readonly HEAP32: Int32Array;
  UTF8ToString(pointer: number): string;
  stringToUTF8(text: string, pointer: number, maxBytes: number): void;
  FS: { mkdir(path: string): void; writeFile(path: string, data: Uint8Array): void; analyzePath(path: string): { exists: boolean } };
};
export default function createSwissModule(options: { wasmBinary: Uint8Array }): Promise<SwissModule>;
```

`packages/engine/src/core/wasm-sha256.ts` (copy the `swisseph.wasm` hash from `SHA256SUMS`):

```ts
export const SWISS_WASM_SHA256 = '<the swisseph.wasm line of wasm/SHA256SUMS>';
```

The value is the 64-hex-digit hash the build printed, not a placeholder; the test below fails until they match.

Add `"!**/wasm/swisseph.mjs"` to `biome.json` `files.includes` (generated glue).

- [ ] **Step 4: Write the test**

`packages/engine/test/core/wasm-build.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { defaultFetcher, sha256Hex } from '../../src/core/ephemeris-files.ts';
import { SWISS_WASM_SHA256 } from '../../src/core/wasm-sha256.ts';

const text = new TextDecoder().decode(await defaultFetcher(new URL('../../wasm/SHA256SUMS', import.meta.url)));
const sums = new Map(text.trim().split('\n').map((line) => [line.split(/\s+/)[1], line.split(/\s+/)[0]]));

describe('own Swiss Ephemeris build', () => {
  it('bakes the committed swisseph.wasm hash into the loader', () => {
    expect(SWISS_WASM_SHA256).toBe(sums.get('swisseph.wasm'));
  });

  it('ships the bytes SHA256SUMS describes', async () => {
    for (const file of ['swisseph.wasm', 'swisseph.mjs']) {
      expect(await sha256Hex(await defaultFetcher(new URL(`../../wasm/${file}`, import.meta.url)))).toBe(sums.get(file));
    }
  });
});
```

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/engine/wasm packages/engine/src/core/wasm-sha256.ts packages/engine/test/core/wasm-build.test.ts biome.json
git commit -m "build(engine): reproducible Swiss Ephemeris 2.10.04 WASM" -m "The C sources are vendored from tag v2.10.04 with a script that checks them byte for byte, built in emscripten/emsdk 6.0.3 pinned by digest with SOURCE_DATE_EPOCH, and only the functions the core calls are exported. The built files are committed so a clone needs no Docker; SHA256SUMS lets anyone rebuild and compare." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 32: Own-build backend and loader; retire swisseph-wasm

**Files:**
- Create: `packages/engine/src/core/own-backend.ts`
- Modify: `packages/engine/src/core/runtime.ts` (default backend), `packages/engine/test/core/position-core.test.ts` (version 2.10.04, own backend for the missing-file test), `packages/engine/package.json` (remove `swisseph-wasm`), `THIRD_PARTY_NOTICES.md`
- Delete: `packages/engine/src/core/swisseph-wasm-backend.ts`
- Test: `packages/engine/test/core/own-backend.test.ts`

**Interfaces:**
- Consumes: `SwissBackend`, `FileFetcher`, `sha256Hex`, `SWISS_WASM_SHA256`, `createSwissModule`.
- Produces: `createOwnBackend(fetchFile: FileFetcher): Promise<SwissBackend>` with `expectedSwissVersion = '2.10.04'`. `loadRuntime()` now fetches the WASM and both `.se1` files in parallel, checks each SHA-256, writes the files to `/ephe`, checks `swe_version` and a canary (§4.3).

- [ ] **Step 1: Write the failing test**

`packages/engine/test/core/own-backend.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { defaultFetcher } from '../../src/core/ephemeris-files.ts';
import { createOwnBackend } from '../../src/core/own-backend.ts';
import { loadRuntime } from '../../src/core/runtime.ts';

describe('runtime on the own SE 2.10.04 build', () => {
  it('loads Swiss Ephemeris 2.10.04 with both DE441 files', async () => {
    const runtime = await loadRuntime();
    expect(runtime.swiss.version).toBe('2.10.04');
    expect(runtime.swiss.ephemeris.map((e) => e.file)).toEqual(['sepl_18.se1', 'semo_18.se1']);
  });

  it('refuses a WASM file whose bytes changed', async () => {
    const tampered = async (url: URL): Promise<Uint8Array> => {
      const bytes = new Uint8Array(await defaultFetcher(url));
      if (url.pathname.endsWith('.wasm')) bytes[100] ^= 0xff;
      return bytes;
    };
    await expect(loadRuntime({ fetchFile: tampered })).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });

  it('reports a WASM file that cannot be fetched as wasm-load-failed', async () => {
    const missing = async (url: URL): Promise<Uint8Array> => {
      if (url.pathname.endsWith('.wasm')) throw new Error('404');
      return defaultFetcher(url);
    };
    await expect(createOwnBackend(missing)).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/core/own-backend.test.ts`
Expected: FAIL, cannot resolve `own-backend.ts`.

- [ ] **Step 2: Implement the backend**

`packages/engine/src/core/own-backend.ts`:

```ts
import createSwissModule, { type SwissModule } from '../../wasm/swisseph.mjs';
import { type FileFetcher, sha256Hex } from './ephemeris-files.ts';
import { EngineError, messageOf } from './errors.ts';
import { SE_GREG_CAL } from './swiss-constants.ts';
import type { SwissBackend } from './types.ts';
import { SWISS_WASM_SHA256 } from './wasm-sha256.ts';

const SERR_BYTES = 256;
const WASM_URL = new URL('../../wasm/swisseph.wasm', import.meta.url);
const N = 'number' as const;

function backendFromModule(m: SwissModule, wasmSha256: string): SwissBackend {
  const withMemory = <T>(bytes: number, use: (pointer: number) => T): T => {
    const pointer = m._malloc(bytes);
    if (pointer === 0) throw new EngineError('internal', `Swiss heap allocation of ${bytes} bytes failed`);
    try {
      return use(pointer);
    } finally {
      m._free(pointer);
    }
  };
  const double = (pointer: number, index = 0): number => m.HEAPF64[(pointer >> 3) + index];

  return {
    wasmSha256,
    expectedSwissVersion: '2.10.04',
    version: () =>
      withMemory(SERR_BYTES, (p) => {
        m.ccall('swe_version', N, [N], [p]);
        return m.UTF8ToString(p);
      }),
    writeFile(path, data) {
      const dir = path.slice(0, path.lastIndexOf('/'));
      if (!m.FS.analyzePath(dir).exists) m.FS.mkdir(dir);
      m.FS.writeFile(path, data);
    },
    setEphePath(path) {
      m.ccall('swe_set_ephe_path', null, ['string'], [path]);
    },
    utcToJd(t) {
      return withMemory(16 + SERR_BYTES, (p) => {
        const ret = m.ccall('swe_utc_to_jd', N, [N, N, N, N, N, N, N, N, N], [
          t.year, t.month, t.day, t.hour, t.minute, t.second, SE_GREG_CAL, p, p + 16,
        ]) as number;
        if (ret < 0) {
          throw new EngineError('invalid-input', `time.utc: Swiss rejected the date: ${m.UTF8ToString(p + 16)}`, { field: 'time.utc' });
        }
        return { jdTt: double(p, 0), jdUt: double(p, 1) };
      });
    },
    deltaTDays: (jdUt, flags) => withMemory(SERR_BYTES, (serr) => m.ccall('swe_deltat_ex', N, [N, N, N], [jdUt, flags, serr]) as number),
    calcUt(jdUt, body, flags) {
      return withMemory(48 + SERR_BYTES, (p) => {
        const retflag = m.ccall('swe_calc_ut', N, [N, N, N, N, N], [jdUt, body, flags, p, p + 48]) as number;
        return { xx: Array.from({ length: 6 }, (_, i) => double(p, i)), retflag, error: m.UTF8ToString(p + 48) };
      });
    },
    setSidMode(mode) {
      m.ccall('swe_set_sid_mode', null, [N, N, N], [mode, 0, 0]);
    },
    ayanamsaExUt(jdUt, flags) {
      return withMemory(8 + SERR_BYTES, (p) => {
        const retflag = m.ccall('swe_get_ayanamsa_ex_ut', N, [N, N, N, N], [jdUt, flags, p, p + 8]) as number;
        return { value: double(p), retflag, error: m.UTF8ToString(p + 8) };
      });
    },
    housesEx(jdUt, flags, lat, lon) {
      return withMemory((13 + 10) * 8, (cusps) => {
        const ascmc = cusps + 13 * 8;
        const retflag = m.ccall('swe_houses_ex', N, [N, N, N, N, N, N, N], [jdUt, flags, lat, lon, 'W'.charCodeAt(0), cusps, ascmc]) as number;
        return { asc: double(ascmc, 0), mc: double(ascmc, 1), retflag };
      });
    },
    solcrossUt(targetLon, jdUt, flags) {
      return withMemory(SERR_BYTES, (serr) => {
        const jd = m.ccall('swe_solcross_ut', N, [N, N, N, N], [targetLon, jdUt, flags, serr]) as number;
        if (!(jd >= jdUt)) throw new EngineError('swiss-error', `swe_solcross_ut failed: ${m.UTF8ToString(serr)}`, { targetLon, jdUt });
        return jd;
      });
    },
    sidtimeHours: (jdUt) => m.ccall('swe_sidtime', N, [N], [jdUt]) as number,
    timeEquDays(jdUt) {
      return withMemory(8 + SERR_BYTES, (p) => {
        const ret = m.ccall('swe_time_equ', N, [N, N, N], [jdUt, p, p + 8]) as number;
        if (ret < 0) throw new EngineError('swiss-error', `swe_time_equ failed: ${m.UTF8ToString(p + 8)}`, { jdUt });
        return double(p);
      });
    },
  };
}

export async function createOwnBackend(fetchFile: FileFetcher): Promise<SwissBackend> {
  let bytes: Uint8Array;
  try {
    bytes = await fetchFile(WASM_URL);
  } catch (error) {
    throw new EngineError('wasm-load-failed', `${WASM_URL.href}: ${messageOf(error)}`);
  }
  const actual = await sha256Hex(bytes);
  if (actual !== SWISS_WASM_SHA256) {
    throw new EngineError('wasm-load-failed', `swisseph.wasm has SHA-256 ${actual}, the build expects ${SWISS_WASM_SHA256}`);
  }
  try {
    return backendFromModule(await createSwissModule({ wasmBinary: bytes }), actual);
  } catch (error) {
    throw new EngineError('wasm-load-failed', `swisseph.wasm failed to instantiate: ${messageOf(error)}`);
  }
}
```

- [ ] **Step 3: Switch the runtime and retire the prototype**

In `packages/engine/src/core/runtime.ts`, replace the `createSwissephWasmBackend` import with `import { createOwnBackend } from './own-backend.ts';` and make it the default: `const createBackend = options.backend ?? createOwnBackend;`.

In `packages/engine/test/core/position-core.test.ts`: expect `'2.10.04'` from `core.swissVersion()`, and build the bare core with `createOwnBackend(defaultFetcher)`.

```bash
git rm packages/engine/src/core/swisseph-wasm-backend.ts
pnpm --filter @yuhd/engine remove swisseph-wasm
grep -rn "swisseph-wasm" packages/engine/src packages/engine/test
```

Expected: the grep prints nothing.

- [ ] **Step 4: Run the whole suite on the own build**

Run: `pnpm lint && pnpm --filter @yuhd/engine check && pnpm --filter @yuhd/engine test`
Expected: PASS, including every golden test. A golden failure that appears only now is a build or binding defect (2.10.03 to 2.10.04 changes no position beyond the tolerances): debug the binding, never the tolerance.

- [ ] **Step 5: Update the notice and commit**

In `THIRD_PARTY_NOTICES.md`, change the Swiss Ephemeris row's "How yuhd uses it" to: "C sources vendored in `packages/engine/wasm/swisseph/` and built to WASM; `.se1` files shipped in `packages/engine/ephe/`. Astrodienst forbids using the authors' names in promotion."

```bash
git add -A packages/engine THIRD_PARTY_NOTICES.md pnpm-lock.yaml
git commit -m "feat(engine): load our own Swiss Ephemeris 2.10.04 build" -m "init fetches the WASM and both DE441 files in parallel, checks each SHA-256 against the build, mounts the files at /ephe, and checks the Swiss version and a canary position. Only the loader changed; every golden test passes unchanged. swisseph-wasm, the prototype path, is removed." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 33: Worker protocol, worker entry and typed client

**Files:**
- Create: `packages/engine/src/worker/protocol.ts`, `packages/engine/src/worker/handler.ts`, `packages/engine/src/worker/worker.ts`, `packages/engine/src/worker/client.ts`
- Modify: `packages/engine/src/index.ts`, `packages/engine/package.json` (`exports["./worker"]`)
- Test: `packages/engine/test/worker/worker.test.ts`

**Interfaces:**
- Consumes: `loadRuntime`, `buildChart`, `computeSensitivity`, `timing`, `parseUtc`, `EngineError`, `Body`, `Zodiac`, `Position`.
- Produces (`protocol.ts`): `type Request` and `type Response` exactly as §12 (with `conventions?: ConventionsOverride`); `type EngineErrorPayload = { code: EngineErrorCode; message: string; detail?: unknown }`; `toErrorPayload(error: unknown): EngineErrorPayload`.
- Produces (`handler.ts`): `type Handler = (request: unknown) => Promise<Response>`; `createRequestHandler(load: () => Promise<Runtime>, now?: () => Date): Handler` (one request at a time; a failed load is retried on the next request); `positionsAt(runtime: Runtime, utc: string, bodies: unknown, zodiac: unknown): Position[]`.
- Produces (`client.ts`): `type EnginePort = { postMessage(message: Request): void; addEventListener(type: 'message', listener: (event: MessageEvent<Response>) => void): void; start?(): void }`; `type Outcome<T> = { status: 'ok'; value: T } | { status: 'stale' }`; `type EngineClient = { init(); chart(input, conventions?); sensitivity(input, conventions?); timing(envelope, asOfUtc, horizonYears?); positions(utc, bodies, zodiac) }` each returning `Promise<Outcome<…>>`; `createEngineWorker(): Worker`; `createEngine(port?: EnginePort): EngineClient`.

Stale results (§12: "the client drops stale results by request ID; there is no cancel"): when a newer request of the same type has been sent, an older one settles as `{ status: 'stale' }` instead of its result or error (open question 6).

- [ ] **Step 1: Write the failing test**

`packages/engine/test/worker/worker.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { Runtime } from '../../src/core/types.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { createEngine } from '../../src/worker/client.ts';
import { type Handler, createRequestHandler } from '../../src/worker/handler.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const gandhi: BirthInput = { time: { known: true, utc: '1869-10-02T02:33:26Z' }, lat: 21.6422, lon: 69.6093, sex: 'male' };

function connect(handler: Handler) {
  const channel = new MessageChannel();
  channel.port1.addEventListener('message', (event) => {
    void handler(event.data).then((response) => channel.port1.postMessage(response));
  });
  channel.port1.start();
  return createEngine(channel.port2);
}

describe('engine client over a message port', () => {
  const engine = connect(createRequestHandler(sharedRuntime));

  it('initializes and reports the Swiss version', async () => {
    const outcome = await engine.init();
    expect(outcome.status === 'ok' && outcome.value.swiss.version).toBeTruthy();
  });

  it('returns a chart envelope', async () => {
    const outcome = await engine.chart(gandhi);
    expect(outcome.status === 'ok' && outcome.value.schema).toBe(1);
  });

  it('rejects bad input with invalid-input naming the field', async () => {
    await expect(engine.chart({ ...gandhi, lat: 91 })).rejects.toMatchObject({ code: 'invalid-input', message: expect.stringContaining('lat') });
  });

  it('drops a stale chart when a newer one was requested', async () => {
    const [first, second] = await Promise.all([engine.chart(gandhi), engine.chart({ ...gandhi, sex: 'female' })]);
    expect(first.status).toBe('stale');
    expect(second.status === 'ok' && second.value.input.sex).toBe('female');
  });

  it('returns positions for the living sky', async () => {
    const outcome = await engine.positions('2026-12-17T12:00:00Z', ['sun', 'moon'], { kind: 'tropical' });
    expect(outcome.status === 'ok' && outcome.value.map((p) => p.source)).toEqual(['swiss', 'swiss']);
  });
});

describe('request handler', () => {
  it('rejects an unknown request type naming the field', async () => {
    const response = await createRequestHandler(sharedRuntime)({ id: 7, type: 'horoscope' });
    expect(response).toMatchObject({ id: 7, ok: false, error: { code: 'invalid-input', detail: { field: 'type' } } });
  });

  it('retries a failed load on the next request', async () => {
    let calls = 0;
    const load = async (): Promise<Runtime> => {
      calls += 1;
      if (calls === 1) throw Object.assign(new Error('offline'), { code: 'wasm-load-failed' });
      return sharedRuntime();
    };
    const handle = createRequestHandler(load);
    expect((await handle({ id: 1, type: 'init' })).ok).toBe(false);
    expect((await handle({ id: 2, type: 'init' })).ok).toBe(true);
  });

  it('answers in request order', async () => {
    const handle = createRequestHandler(sharedRuntime);
    const ids: number[] = [];
    await Promise.all([1, 2, 3].map((id) => handle({ id, type: 'init' }).then((r) => ids.push(r.id))));
    expect(ids).toEqual([1, 2, 3]);
  });
});
```

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/worker/worker.test.ts`
Expected: FAIL, cannot resolve `client.ts`.

- [ ] **Step 2: Implement**

`packages/engine/src/worker/protocol.ts`:

```ts
import { EngineError, type EngineErrorCode, messageOf } from '../core/errors.ts';
import type { Body, Zodiac } from '../core/types.ts';
import type { BirthInput, ChartEnvelope, ConventionsOverride } from '../envelope/types.ts';

export type Request =
  | { id: number; type: 'init' }
  | { id: number; type: 'chart'; input: BirthInput; conventions?: ConventionsOverride }
  | { id: number; type: 'sensitivity'; input: BirthInput; conventions?: ConventionsOverride }
  | { id: number; type: 'timing'; envelope: ChartEnvelope; asOfUtc: string; horizonYears?: number }
  | { id: number; type: 'positions'; utc: string; bodies: Body[]; zodiac: Zodiac };
export type EngineErrorPayload = { code: EngineErrorCode; message: string; detail?: unknown };
export type Response = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: EngineErrorPayload };

export function toErrorPayload(error: unknown): EngineErrorPayload {
  if (error instanceof EngineError) return { code: error.code, message: error.message, detail: error.detail };
  return { code: 'internal', message: messageOf(error) };
}
```

`packages/engine/src/worker/handler.ts`:

```ts
import { EngineError } from '../core/errors.ts';
import { parseUtc } from '../core/time.ts';
import type { Body, Position, Runtime, Zodiac } from '../core/types.ts';
import { buildChart } from '../envelope/envelope.ts';
import { computeSensitivity } from '../sensitivity/sensitivity.ts';
import { timing } from '../timing/timing.ts';
import { type Request, type Response, toErrorPayload } from './protocol.ts';

export type Handler = (request: unknown) => Promise<Response>;

const BODIES: readonly Body[] = [
  'sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'mean-node', 'true-node',
];
const AYANAMSAS = ['lahiri', 'true-citra', 'raman', 'krishnamurti', 'true-pushya'];
const TYPES = ['init', 'chart', 'sensitivity', 'timing', 'positions'];

function invalid(field: string, message: string): EngineError {
  return new EngineError('invalid-input', `${field}: ${message}`, { field });
}

export function positionsAt(runtime: Runtime, utc: string, bodies: unknown, zodiac: unknown): Position[] {
  const parts = parseUtc(utc, 'utc');
  if (!Array.isArray(bodies) || !bodies.every((b) => BODIES.includes(b))) throw invalid('bodies', `must list bodies from ${BODIES.join(', ')}`);
  const z = zodiac as Zodiac;
  const validZodiac = z?.kind === 'tropical' || (z?.kind === 'sidereal' && AYANAMSAS.includes(z.ayanamsa));
  if (!validZodiac) throw invalid('zodiac', 'must be tropical or sidereal with a known ayanamsa');
  const jdUt = runtime.core.toJulian(parts).jdUt;
  return (bodies as Body[]).map((body) => runtime.core.position(jdUt, body, z));
}

export function createRequestHandler(load: () => Promise<Runtime>, now: () => Date = () => new Date()): Handler {
  let runtime: Promise<Runtime> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  const getRuntime = (): Promise<Runtime> => {
    runtime ??= load().catch((error: unknown) => {
      runtime = undefined;
      throw error;
    });
    return runtime;
  };
  const run = async (request: Request): Promise<unknown> => {
    if (!TYPES.includes(request.type)) throw invalid('type', `must be one of ${TYPES.join(', ')}`);
    const rt = await getRuntime();
    switch (request.type) {
      case 'init':
        return { swiss: rt.swiss };
      case 'chart':
        return buildChart(rt, request.input, request.conventions, { now });
      case 'sensitivity':
        return computeSensitivity(rt, request.input, request.conventions);
      case 'timing':
        return timing(rt, request.envelope, request.asOfUtc, request.horizonYears);
      case 'positions':
        return positionsAt(rt, request.utc, request.bodies, request.zodiac);
    }
  };
  return (raw) => {
    const request = raw as Request;
    const id = typeof request?.id === 'number' ? request.id : -1;
    const result = queue.then(() => run(request)).then(
      (value): Response => ({ id, ok: true, result: value }),
      (error: unknown): Response => ({ id, ok: false, error: toErrorPayload(error) }),
    );
    queue = result;
    return result;
  };
}
```

`packages/engine/src/worker/worker.ts`:

```ts
import { loadRuntime } from '../core/runtime.ts';
import { createRequestHandler } from './handler.ts';
import type { Response } from './protocol.ts';

type WorkerScope = {
  addEventListener(type: 'message', listener: (event: MessageEvent<unknown>) => void): void;
  postMessage(message: Response): void;
};

const scope = globalThis as unknown as WorkerScope;
const handle = createRequestHandler(() => loadRuntime());
scope.addEventListener('message', (event) => {
  void handle(event.data).then((response) => scope.postMessage(response));
});
```

`packages/engine/src/worker/client.ts`:

```ts
import { EngineError } from '../core/errors.ts';
import type { Body, Position, SwissInfo, Zodiac } from '../core/types.ts';
import type { BirthInput, ChartEnvelope, ConventionsOverride, Sensitivity } from '../envelope/types.ts';
import type { TimingReport } from '../timing/types.ts';
import type { Request, Response } from './protocol.ts';

export type EnginePort = {
  postMessage(message: Request): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<Response>) => void): void;
  start?(): void;
};
export type Outcome<T> = { status: 'ok'; value: T } | { status: 'stale' };
export type EngineClient = {
  init(): Promise<Outcome<{ swiss: SwissInfo }>>;
  chart(input: BirthInput, conventions?: ConventionsOverride): Promise<Outcome<ChartEnvelope>>;
  sensitivity(input: BirthInput, conventions?: ConventionsOverride): Promise<Outcome<Sensitivity | null>>;
  timing(envelope: ChartEnvelope, asOfUtc: string, horizonYears?: number): Promise<Outcome<TimingReport>>;
  positions(utc: string, bodies: Body[], zodiac: Zodiac): Promise<Outcome<Position[]>>;
};
type Pending = { type: Request['type']; resolve: (outcome: Outcome<unknown>) => void; reject: (error: EngineError) => void };
type Unsent = Request extends infer R ? (R extends Request ? Omit<R, 'id'> : never) : never;

export function createEngineWorker(): Worker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
}

export function createEngine(port: EnginePort = createEngineWorker()): EngineClient {
  let nextId = 1;
  const pending = new Map<number, Pending>();
  const latest = new Map<Request['type'], number>();
  port.addEventListener('message', (event) => {
    const response = event.data;
    const entry = pending.get(response.id);
    if (!entry) return;
    pending.delete(response.id);
    if (latest.get(entry.type) !== response.id) entry.resolve({ status: 'stale' });
    else if (response.ok) entry.resolve({ status: 'ok', value: response.result });
    else entry.reject(new EngineError(response.error.code, response.error.message, response.error.detail));
  });
  port.start?.();
  const send = <T>(request: Unsent): Promise<Outcome<T>> => {
    const id = nextId++;
    latest.set(request.type, id);
    return new Promise((resolve, reject) => {
      pending.set(id, { type: request.type, resolve: resolve as (o: Outcome<unknown>) => void, reject });
      port.postMessage({ ...request, id } as Request);
    });
  };
  return {
    init: () => send({ type: 'init' }),
    chart: (input, conventions) => send({ type: 'chart', input, conventions }),
    sensitivity: (input, conventions) => send({ type: 'sensitivity', input, conventions }),
    timing: (envelope, asOfUtc, horizonYears) => send({ type: 'timing', envelope, asOfUtc, horizonYears }),
    positions: (utc, bodies, zodiac) => send({ type: 'positions', utc, bodies, zodiac }),
  };
}
```

Add to `src/index.ts`: `export { createEngine, createEngineWorker, type EngineClient, type Outcome } from './worker/client.ts';` and add `"./worker": "./src/worker/client.ts"` to `exports` in `package.json`.

- [ ] **Step 3: Run green, full suite, commit**

Run: `pnpm --filter @yuhd/engine test`
Expected: PASS in Node and both browsers (the tests use a `MessageChannel`, so they run identically everywhere; the real `Worker` is exercised by the speed harness in Task 34).

```bash
git add packages/engine/src/worker packages/engine/src/index.ts packages/engine/package.json packages/engine/test/worker
git commit -m "feat(engine): worker protocol and typed client" -m "One worker answers one request at a time because Swiss keeps global state. Bad input fails fast with invalid-input and the field; a failed load is retried on the next request; and the client drops a result once a newer request of the same type was sent." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 34: Size and speed budgets, CI jobs and the reproducibility workflow

**Files:**
- Create: `packages/engine/vite.worker.config.ts`, `packages/engine/vite.bench.config.ts`, `packages/engine/bench/index.html`, `packages/engine/bench/bench.ts`, `packages/engine/scripts/size-budget.ts`, `packages/engine/scripts/speed-budget.ts`, `.github/workflows/wasm-repro.yml`
- Modify: `packages/engine/package.json` (scripts), `.github/workflows/engine.yml` (budgets job)

**Interfaces:**
- Consumes: `createEngine` (Task 33).
- Produces: scripts `build` (worker bundle to `dist/worker/`), `budget:size`, `budget:speed`; CI jobs `budgets` and `wasm-repro`.

- [ ] **Step 1: Bundle the worker**

`packages/engine/vite.worker.config.ts`:

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  define: { __YUHD_ENGINE_COMMIT__: JSON.stringify(process.env.GITHUB_SHA ?? 'local') },
  build: {
    outDir: 'dist/worker',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: { worker: 'src/worker/worker.ts' },
      output: { format: 'es', entryFileNames: '[name]-[hash].js', assetFileNames: '[name]-[hash][extname]' },
    },
  },
});
```

Add to `packages/engine/package.json` scripts: `"build": "vite build --config vite.worker.config.ts"`, `"budget:size": "node scripts/size-budget.ts"`, `"budget:speed": "node scripts/speed-budget.ts"`.

Run: `pnpm --filter @yuhd/engine build && ls packages/engine/dist/worker`
Expected: `worker-<hash>.js`, `swisseph-<hash>.wasm`, `sepl_18-<hash>.se1`, `semo_18-<hash>.se1` (hashed names, so they can be served `immutable`).

- [ ] **Step 2: Write the size budget**

`packages/engine/scripts/size-budget.ts`:

```ts
import { readFileSync, readdirSync } from 'node:fs';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const DIR = new URL('../dist/worker/', import.meta.url);
const TOTAL_GZIP_BUDGET = 2_500_000;
const WASM_GZIP_BUDGET = 200_000;
const JS_GZIP_BUDGET = 131_000;

type Row = { file: string; raw: number; gzip: number; brotli: number; servedAsIs: number };

const rows: Row[] = readdirSync(DIR).map((file) => {
  const raw = readFileSync(new URL(file, DIR));
  const gzip = gzipSync(raw, { level: 9 }).length;
  const brotli = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length;
  return { file, raw: raw.length, gzip, brotli, servedAsIs: file.endsWith('.se1') ? raw.length : gzip };
});
const sum = (pick: (r: Row) => number, filter: (r: Row) => boolean = () => true): number =>
  rows.filter(filter).reduce((total, r) => total + pick(r), 0);
const kb = (bytes: number): string => (bytes / 1000).toFixed(1).padStart(9);

console.log(`${'file'.padEnd(32)}${'raw KB'.padStart(9)}${'gzip KB'.padStart(9)}${'br KB'.padStart(9)}${'as served*'.padStart(11)}`);
for (const r of rows) console.log(`${r.file.padEnd(32)}${kb(r.raw)}${kb(r.gzip)}${kb(r.brotli)}${kb(r.servedAsIs).padStart(11)}`);
console.log(`${'total'.padEnd(32)}${kb(sum((r) => r.raw))}${kb(sum((r) => r.gzip))}${kb(sum((r) => r.brotli))}${kb(sum((r) => r.servedAsIs)).padStart(11)}`);
console.log('* .se1 raw: Cloudflare does not compress application/octet-stream until phase 3 adds a Compression Rule.');

const failures = [
  [sum((r) => r.gzip), TOTAL_GZIP_BUDGET, 'total gzip'],
  [sum((r) => r.gzip, (r) => r.file.endsWith('.wasm')), WASM_GZIP_BUDGET, 'Swiss WASM gzip'],
  [sum((r) => r.gzip, (r) => r.file.endsWith('.js')), JS_GZIP_BUDGET, 'JavaScript gzip (glue, worker, layers, tyme4ts)'],
].filter(([actual, budget]) => (actual as number) > (budget as number));
for (const [actual, budget, what] of failures) console.error(`OVER BUDGET: ${what} ${actual} bytes > ${budget}`);
if (failures.length > 0) process.exitCode = 1;
```

Run: `pnpm --filter @yuhd/engine budget:size`
Expected: the table, total gzip about 2.36 MB, exit code 0.

- [ ] **Step 3: Write the speed harness and budget**

`packages/engine/vite.bench.config.ts`:

```ts
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'bench',
  define: { __YUHD_ENGINE_COMMIT__: JSON.stringify('bench') },
  worker: { format: 'es' },
  build: { outDir: '../dist/bench', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 },
  preview: { port: 4317, strictPort: true },
});
```

`packages/engine/bench/index.html`:

```html
<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>yuhd engine speed harness</title></head>
  <body><script type="module" src="./bench.ts"></script></body>
</html>
```

`packages/engine/bench/bench.ts`:

```ts
import type { BirthInput } from '../src/envelope/types.ts';
import { createEngine } from '../src/worker/client.ts';

const input: BirthInput = { time: { known: true, utc: '1990-12-30T13:49:32Z' }, lat: 35.68, lon: 139.69, sex: 'female' };
const engine = createEngine();
const t0 = performance.now();
await engine.init();
const t1 = performance.now();
await engine.chart(input);
const t2 = performance.now();
await engine.sensitivity(input);
const t3 = performance.now();
(globalThis as unknown as { __bench: unknown }).__bench = { initMs: t1 - t0, chartMs: t2 - t1, sensitivityMs: t3 - t2 };
```

`packages/engine/scripts/speed-budget.ts`:

```ts
import { chromium } from 'playwright';
import { build, preview } from 'vite';

const CONFIG = new URL('../vite.bench.config.ts', import.meta.url).pathname;
const BUDGET_MS = 1000;
type Bench = { initMs: number; chartMs: number; sensitivityMs: number };

await build({ configFile: CONFIG });
const server = await preview({ configFile: CONFIG });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('http://localhost:4317/');
  const handle = await page.waitForFunction(() => (globalThis as unknown as { __bench?: Bench }).__bench, null, { timeout: 120_000 });
  const bench = (await handle.jsonValue()) as Bench;
  console.log(`init ${bench.initMs.toFixed(0)} ms, first chart ${bench.chartMs.toFixed(0)} ms, sensitivity ${bench.sensitivityMs.toFixed(0)} ms (Chromium, 4x CPU throttling)`);
  if (bench.chartMs > BUDGET_MS || bench.sensitivityMs > BUDGET_MS) {
    console.error(`OVER BUDGET: each must be at most ${BUDGET_MS} ms`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await server.close();
}
```

Run: `pnpm --filter @yuhd/engine exec playwright install chromium && pnpm --filter @yuhd/engine budget:speed`
Expected: three timings, exit code 0. If over budget, profile in the harness (Chrome DevTools performance trace) before changing any step size: steps are correctness bounds from §7.

- [ ] **Step 4: CI jobs**

Append to `.github/workflows/engine.yml` under `jobs:`:

```yaml
  budgets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @yuhd/engine exec playwright install --with-deps chromium
      - run: pnpm --filter @yuhd/engine build
      - run: pnpm --filter @yuhd/engine budget:size
      - run: pnpm --filter @yuhd/engine budget:speed
```

`.github/workflows/wasm-repro.yml`:

```yaml
name: wasm-repro
on:
  push:
    paths: ['packages/engine/wasm/**']
  pull_request:
    paths: ['packages/engine/wasm/**']
  schedule:
    - cron: '17 4 * * 1'
jobs:
  rebuild:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: packages/engine/wasm/verify-sources.sh
      - run: packages/engine/wasm/build.sh "$RUNNER_TEMP/wasm"
      - run: cd "$RUNNER_TEMP/wasm" && sha256sum -c "$GITHUB_WORKSPACE/packages/engine/wasm/SHA256SUMS"
```

- [ ] **Step 5: Full check and commit**

Run: `pnpm lint && pnpm --filter @yuhd/engine check && pnpm --filter @yuhd/engine test && pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/engine budget:size`
Expected: all green.

```bash
git add packages/engine/vite.worker.config.ts packages/engine/vite.bench.config.ts packages/engine/bench packages/engine/scripts/size-budget.ts packages/engine/scripts/speed-budget.ts packages/engine/package.json .github/workflows
git commit -m "ci(engine): size and speed budgets and a WASM reproducibility job" -m "CI fails above 2.5 MB gzip for the worker download and prints the per-file table, including what the .se1 files cost until phase 3 compresses them. A Playwright harness at 4x CPU throttling holds the first chart and sensitivity to 1 s each. A weekly job rebuilds the WASM in Docker and compares SHA-256." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 6 **Status** to Complete. When all six stages are complete, use superpowers:finishing-a-development-branch.

---

## After this plan (not in scope)

- **Hand the engine to `apps/web`.** The home page's low-precision sky model (`apps/web/src/scripts/sky/astro.ts`, `traditions.ts`) is a stand-in. Replacing it with the engine's `positions` request is a later step. §5 asks the living sky not to wait for the 2 MB files: that needs a small engine addition (a runtime with no `.se1` files whose positions are allowed to be Moshier inside 1800–2399, clearly flagged), which this plan does not build.
- **Phase 3 obligations this engine creates:** `'wasm-unsafe-eval'` in `script-src`; `_headers` serving the hashed engine files with `Cache-Control: immutable`; a Cloudflare Compression Rule for the `.se1` path; a budget check against real transfer bytes from the deployed site (§5).
- **Later:** publishing `@yuhd/engine` to npm; dropping the tyme4ts patch when upstream ships the #46 fix; upstream offers made during the evaluation (swisseph-wasm emsdk pinning and drift check) await the user's go-ahead.

## Open questions for the user

These came out of writing this plan against the spec. Tasks that depend on an answer say so; the plan proceeds on the stated assumption until told otherwise.

1. **Dignity order (Task 13).** Read literally, exaltation by whole sign makes the Moon's moolatrikona (Taurus 3–30°) and Mercury's (Virgo 15–20°) unreachable, and PyJHora's sign table calls Mercury in Virgo "own". Keep the literal rule, or bound exaltation by BPHS degrees (Moon 0–3°, Mercury 0–15°)?
2. **Which fields the unknown-time window sweeps (Task 26).** §8 says "every other time-dependent conclusion". The plan sweeps every discrete field (HD type, authority, profile, definition, cross, centers, channels and all 26 activations; each graha's sign, nakshatra, pada, D9, D10, dignity and retrograde flag; BaZi year, month and day pillars) and keeps continuous values (longitudes) only where the kept discrete values match the midpoint. Confirm, or narrow to the §7 conclusions.
3. **Luck pillars with an unknown time (Task 26).** The 起运 start moves about four months per day of birth-time uncertainty. The spec gives `startRange` only to dashas; the plan gives luck pillars the same treatment. Confirm.
4. **Balance without an hour pillar (Task 21).** §6.3 says the weights total 9; without the hour pillar they total 7. The plan computes shares over 7. Confirm.
5. **Ties in the balance (Task 21).** `strongest` and `weakest` list every tied element; the balanced-case favorable element breaks ties in the order output, wealth, officer. Confirm.
6. **Stale results in the client (Task 33).** §12 says the client drops stale results by request ID. The plan settles a superseded request (same type, newer one sent) as `{ status: 'stale' }`. Confirm the API shape phase 3 wants.
7. **Supported input range (Task 2).** The spec sets no bounds. The plan accepts 1583–2999 and rejects leap-second inputs (`:60`), because tyme4ts reads pre-1582-10-15 dates on the Julian calendar. Confirm.
8. **Published BaZi chart sources (Task 23).** The four candidates need citations from the maintainer before they are committed. How many confirmed charts are enough to ship?
9. **Size budget gate in phase 1 (Task 34).** §5 says the check measures real transfer bytes from the deployed site, which does not exist until phase 3. The plan gates on local gzip (≤ 2,500,000 bytes, KB = 1,000) and prints the uncompressed-.se1 cost (about 2.50 MB) as information. Confirm.
10. **Build flags (Task 31).** The loader needs `-sEXPORT_NAME` and `-sEXPORTED_RUNTIME_METHODS=ccall,FS,HEAPF64,HEAP32,UTF8ToString,stringToUTF8`, which §4.1's flag list omits. Fine to add?
11. **Luck pillar end instants (Task 20).** The plan starts pillar *i* 10·*i* calendar years after 起运 on the UTC+8 clock and ends it where the next starts. Confirm.
12. **Lifetime span for turning points (Task 30).** The plan searches Saturn returns and the Uranus opposition over 120 years from birth. Confirm.
13. **Names in fixtures (Task 6).** Besides living people (anonymized), the oracle includes people who have died but are not references (Einstein, Kahlo, Lennon, Krishnamurti, Yogananda). The plan anonymizes them too, naming only Gandhi, Ra Uru Hu and the published BaZi charts. Confirm.

## Spec coverage

| Spec | Where |
|---|---|
| §1 scope, §2 D1 (pnpm, `packages/engine`) | Task 1 |
| D2 dasha year | Tasks 14, 16, 24 |
| D3 tyme4ts terms, checked 1800–2050 | Task 23 |
| D4 90% rule | Tasks 25, 26 |
| D5 Moshier outside 1800–2399 with a warning | Tasks 4, 27 |
| D6 additions (day and year pillars in sensitivity, clashes, lords, retrograde, timing) | Tasks 19, 16, 29, 30 |
| §3 layout, tooling, committed WASM and ephemeris, CI | Tasks 1, 3, 31, 34 |
| §4.1 SE 2.10.04 build, flags, reproducibility | Task 31 |
| §4.2 ephemeris files | Task 3 |
| §4.3 loading, SHA-256, version and canary | Tasks 4, 32 |
| §4.4 core API, return flags, sidereal rule, UT1 | Tasks 4, 5, 7 |
| §4.5 prototype path | Tasks 4–30 |
| §5 budgets | Task 34 |
| §6.1 Jyotish | Tasks 12–16 |
| §6.2 Human Design | Tasks 8–11 |
| §6.3 BaZi | Tasks 17–23 |
| §7 sensitivity | Task 29 |
| §8 unknown time | Tasks 24–27 |
| §9 envelope, determinism, versioning fields | Tasks 24, 27 |
| §10 citation IDs | Tasks 28, 30 |
| §11 timing | Task 30 |
| §12 worker API | Task 33 |
| §13 verification matrix, fixtures policy, boundary cases, regression table | Tasks 6, 7, 10, 11, 12, 15, 16, 19, 20, 23 |
| §14 licenses, `THIRD_PARTY_NOTICES.md` | Tasks 1, 8, 14, 17, 32 |
