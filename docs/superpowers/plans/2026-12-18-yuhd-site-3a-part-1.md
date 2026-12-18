# yuhd phase 3a, part 1: engine upkeep, yuhd.com cutover, birth details, profiles, chart data and design — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the new yuhd on yuhd.com, retire the old stack, and let a visitor enter birth details (exact, rough or unknown time), confirm how the time was read, and keep any number of profiles on their device; then prepare the chart data and get the chart mockups approved.

**Architecture:** One Cloudflare Worker serves the static Astro build (`apps/web/dist`) and answers the old site's paths. The landing page stays plain TypeScript (`home.ts`) and never loads the engine; `/profiles` and later `/chart` are Svelte 5 islands. Pure logic lives in `apps/web/src/lib/` (birth-time resolution, place search, storage, chart view models) and is unit-tested in Vitest. The engine's shipped `dist/worker` is copied to `/engine/` by an Astro integration.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1 with @astrojs/svelte 9.1.7, TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects), Playwright 1.66.0, idb 8.0.4, Wrangler 4.176.0, GitHub Actions, GeoNames cities15000.

**Spec:** `docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md` (and, for the engine tasks, `docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md`).

**Order versus spec §9:** the engine wiring (spec milestone 2) is built in Stage 2, before the cutover (Stage 3), because the cutover's checks include the engine starting under the live headers. Nothing goes live before Stage 3.

**Part 2** (spec §9 milestones 6 and 7: the chart page's drawings, threads, motion and the finish review) is written after Task 25's mockups are approved. It builds on the view models of Tasks 22–24.

## Global Constraints

- Node ≥ 26, pnpm 10.18.2. Run TypeScript scripts with `node file.ts` (type stripping), as the engine does.
- Pin every new dependency exactly (`pnpm add -E`). Versions: `svelte` 5.61.1, `@astrojs/svelte` 9.1.7, `@sveltejs/vite-plugin-svelte` 7.3.3, `svelte-check` 4.8.1, `idb` 8.0.4, `fake-indexeddb` 6.2.9, `wrangler` 4.176.0, `@playwright/test` 1.66.0, `@axe-core/playwright` 4.14.1, `@lhci/cli` 0.18.0, `@vitest/browser-playwright` 5.1.2, `vitest-browser-svelte` 3.1.0, `tyme4ts` 1.5.7.
- Biome formats and lints everything (`pnpm lint`): 2 spaces, single quotes, semicolons, trailing commas, 120 columns. File names kebab-case (Svelte components PascalCase). Named exports; explicit return types on exported functions; no `any`.
- Copy is American English, plain and warm, second person, short sentences (PRODUCT.md, Brand Commitments). Never write "Nothing leaves your device" anywhere it is not true.
- `DESIGN.md` rules hold: one Ember action per screen, Arc Light only for measured sky facts, 1px hairlines, no cards or panels, inputs are underlined words.
- The landing page (`/`) never requests anything under `/engine/`.
- Privacy: the profile ID only ever appears in a URL fragment; Umami counts page views only, with `data-exclude-search`, `data-exclude-hash` and `data-do-not-track`; no other analytics, no cookies.
- CSP (spec §7.2): no inline `style="..."` attributes, no inline event handlers; inline `<script>` and `<style>` elements are allowed only through the build-time hashes Task 5 writes.
- Birth dates run from 1800-01-01 to today. A birth-time window is at most 36 h.
- Commits: one per task unless the task says otherwise; message body says why; end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never put backticks in `git commit -m`. Never `--no-verify`. Never push; the controller asks the maintainer.
- Never commit `research-local/`, `.superpowers/`, `.claude/`, `.impeccable/`, `apps/web/public/engine/` or `tools/places/.cache/`.

## Review Focus

1. **A date that never happened on that clock** (Samoa skipped 2011-12-30; a spring-forward hour): the visitor gets a plain sentence and a suggestion, never a silently shifted instant. Pinned in Task 11.
2. **Storage that refuses** (private windows where IndexedDB throws, or a full disk): saving still lets the visitor continue, says the profile won't be kept, and offers export. Pinned in Task 14 and Task 19.
3. **A `.yuhd` file that is wrong** (newer version, truncated, a field of the wrong type, 10 MB of junk): import rejects the whole file with one plain reason and writes nothing. Pinned in Task 16.
4. **The engine failing to start in production** (CSP without `'wasm-unsafe-eval'`, an old browser, a blocked worker): a plain message and "Try again", which starts a fresh worker. Pinned in Task 6.
5. **A local or old spelling of a city** ("München", "Bombay", "Peking"): the place is found. Pinned in Task 10.

## File Structure

```
packages/engine/
  bench/reference-kernel.ts            (new) fixed CPU workload for the speed-budget calibration
  bench/bench.ts                       times the kernel; uses the dev worker when no ?worker
  scripts/speed-budget.ts              normalizes timings to the reference desktop, then x4
  src/worker/client.ts                 URL-only createEngineWorker; port required; DataCloneError handled
  src/worker/dev-worker.ts             (new) source-built worker for tests and the bench
  test/bench/reference-kernel.test.ts  (new)
  test/bazi/tyme-getterm.test.ts       (renamed from tyme-patch.test.ts)
apps/web/
  astro.config.ts                      (renamed from .mjs) svelte + engine integration, build.format 'file'
  wrangler.jsonc                       (new) Worker with static assets
  worker/routes.ts, worker/index.ts    (new) old paths: 301 or 410; anything else 404
  integrations/engine.ts               (new) copies packages/engine/dist/worker to public/engine
  scripts/headers.ts, scripts/postbuild.ts   (new) CSP hashes into dist/_headers; service worker
  scripts/og-image.ts, scripts/icons.ts      (new) social image and app icons from the real site
  scripts/smoke.ts                     (new) post-deploy check of the live site
  sw/sw.js                             (new) service worker body (precache list injected at build)
  src/lib/security-headers.ts          (new) one CSP definition for _headers and the Worker
  src/lib/build-info.ts                (new) the commit the build came from
  src/lib/engine/engine-store.ts       (new) lazy engine client with fresh start after failure
  src/lib/engine/engine-messages.ts    (new) EngineError -> plain sentence
  src/lib/places/places.ts             (new) place data types, loading, search
  src/lib/birth/zone-offset.ts         (new) offset of a zone at an instant, to the second
  src/lib/birth/resolve.ts             (new) local birth details -> UTC instant or window
  src/lib/birth/confirm.ts             (new) the confirmation sentence
  src/lib/storage/profiles.ts          (new) Profile type, IndexedDB and memory stores
  src/lib/storage/migrate-kept-sky.ts  (new) old kept sky -> profile
  src/lib/storage/yuhd-file.ts         (new) .yuhd export and import
  src/lib/storage/device.ts            (new) forget everything, persistence, tab sync
  src/lib/chart/*.ts                   (new) facts, sensitivity text, now strip, conventions, links, meanings
  src/content/what-this-is.ts          (new) the ~30 "what this is" lines
  src/scripts/birth-form.ts            (new) the home form: place search, time modes, confirmation
  src/scripts/home-profile.ts          (new) saving and loading the active profile on the home page
  src/scripts/register-sw.ts           (new)
  src/components/SiteFooter.astro      (new)
  src/components/profiles/ProfilesPage.svelte (new)
  src/pages/404.astro, gone.astro, profiles.astro, engine-check.astro, sitemap.xml.ts (new)
  src/data/places.json                 (new, generated by tools/places)
  e2e/*.spec.ts, playwright.config.ts, lighthouserc.json (new)
tools/places/build-places.ts, tools/places/sources.json (new)
.github/workflows/site.yml             (new)
docs/runbooks/2026-12-18-yuhd-cutover.md (new)
```

---

## Stage 1: Engine upkeep

**Goal:** `main` CI green again, tyme4ts upstream fix adopted, the five parked engine items closed.
**Success Criteria:** the speed budget passes on GitHub's runner and on the maintainer's machine with the same meaning; the patch is gone and every BaZi golden test still passes; `./worker` builds no source worker.
**Tests:** `packages/engine/test/**` on node, chromium and webkit; `budget:size`; `budget:speed`.
**Status:** Not Started

### Task 1: Calibrate the speed budget to a reference desktop

The 2026-12-18 push to `main` failed `budget:speed`: GitHub's runner is about 2.1× slower than the maintainer's Apple M5 Pro, so "measured × 4" there estimated a phone about 8× slower than a fast desktop. The intent (engine spec §5, ruling R69) is a mid-range phone, about 4× slower than a fast desktop. A fixed reference workload timed in the same browser normalizes each machine to the reference desktop before the × 4.

**Files:**
- Create: `packages/engine/bench/reference-kernel.ts`
- Create: `packages/engine/test/bench/reference-kernel.test.ts`
- Modify: `packages/engine/bench/bench.ts`
- Modify: `packages/engine/scripts/speed-budget.ts`
- Modify: `docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md` (§5 speed bullet)

**Interfaces:**
- Produces: `referenceKernel(): number`, `timeReferenceKernel(runs?: number): number`; the bench result gains `referenceMs: number`.

- [ ] **Step 1: Write the failing test**

`packages/engine/test/bench/reference-kernel.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { referenceKernel, timeReferenceKernel } from '../../bench/reference-kernel.ts';

describe('speed-budget reference kernel', () => {
  it('computes the pinned checksum, so the workload cannot change without re-measuring the reference', () => {
    expect(referenceKernel()).toBeCloseTo(-482573.1987222758, 4);
  });

  it('reports a positive median time', () => {
    expect(timeReferenceKernel(3)).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bench/reference-kernel.test.ts`
Expected: FAIL, cannot resolve `../../bench/reference-kernel.ts`.

- [ ] **Step 3: Write the kernel**

`packages/engine/bench/reference-kernel.ts`:

```ts
/** A fixed CPU workload. Its time on a machine, against the reference desktop's, says how fast that machine is. */
export function referenceKernel(): number {
  let a = 0x2545f491;
  let sum = 0;
  for (let i = 0; i < 4_000_000; i++) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    sum += Math.sin(r * 6.283185307179586) * Math.sqrt(r);
  }
  return sum;
}

/** Median wall time of the kernel in milliseconds, after one warm-up run. */
export function timeReferenceKernel(runs = 5): number {
  referenceKernel();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    referenceKernel();
    times.push(performance.now() - t0);
  }
  times.sort((x, y) => x - y);
  return times[Math.floor(runs / 2)] ?? Number.NaN;
}
```

- [ ] **Step 4: Run the test to see it pass**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bench/reference-kernel.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Time the kernel in the bench**

In `packages/engine/bench/bench.ts`, import the timer and add `referenceMs` to the result. Replace the line `const t0 = performance.now();` and the `scope.__bench = { ... }` object as shown:

```ts
import { timeReferenceKernel } from './reference-kernel.ts';
```

```ts
  const referenceMs = timeReferenceKernel();
  const t0 = performance.now();
```

```ts
  scope.__bench = {
    referenceMs,
    initMs: t1 - t0,
    chartMs: t2 - t1,
    sensitivityMs: t3 - t2,
    window24hMs: t4 - t3,
    window36hMs: t5 - t4,
  };
```

- [ ] **Step 6: Normalize in the budget script**

In `packages/engine/scripts/speed-budget.ts`:

Replace

```ts
const BUDGET_MS = 1000;
const CPU_SLOWDOWN = 4;
type Timings = { initMs: number; chartMs: number; sensitivityMs: number; window24hMs: number; window36hMs: number };
```

with

```ts
const BUDGET_MS = 1000;
/** A mid-range phone is taken as about 4x slower than the reference desktop (engine spec section 5, R69). */
const PHONE_SLOWDOWN = 4;
/** Median reference-kernel time in Chromium on the reference desktop (Apple M5 Pro), measured 2026-12-18. */
const REFERENCE_KERNEL_MS = 56;
type Timings = {
  referenceMs: number;
  initMs: number;
  chartMs: number;
  sensitivityMs: number;
  window24hMs: number;
  window36hMs: number;
};
```

and replace the block from `const measured = TASKS.map(` through the end of the `if (over.length > 0) { ... }` block with:

```ts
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
```

- [ ] **Step 7: Confirm the reference constant on the reference desktop**

Run on the maintainer's Apple M5 Pro: `pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/engine budget:speed`
Expected: the first line reads `reference kernel N ms here, 56 ms on the reference desktop`. If N differs from 56 by more than 10%, set `REFERENCE_KERNEL_MS` to N (Chromium's median here is the definition), re-run, and note the value in the commit body. All four phone estimates are at most 1000 ms.

- [ ] **Step 8: Update the engine spec's speed bullet**

In `docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md` §5, replace the bullet `- CI checks both with Playwright, running Chromium at 4× CPU throttling.` with:

```markdown
  - CI checks both with Playwright in Chromium. CDP throttling does not reach a dedicated worker, so the check times the shipped worker, times a fixed reference workload in the same page, scales the worker's times to the reference desktop (an Apple M5 Pro, where the workload takes 56 ms) and multiplies by 4 for a mid-range phone (R69, recalibrated 2026-12-18 after GitHub's slower runner failed the unscaled × 4).
```

- [ ] **Step 9: Run the engine checks**

Run: `pnpm lint && pnpm --filter @yuhd/engine check && pnpm --filter @yuhd/engine test:node`
Expected: all pass.

- [ ] **Step 10: Commit**

```bash
git add packages/engine/bench packages/engine/scripts/speed-budget.ts packages/engine/test/bench docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md
git commit -m "fix(engine): calibrate the speed budget to a reference desktop" -m "The budget meant a mid-range phone, about 4x slower than a fast desktop. Multiplying raw times by 4 on GitHub's runner, itself about 2x slower, estimated a phone 8x slower and failed main. A fixed workload timed in the same page now scales each machine to the reference desktop before the x4." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: tyme4ts 1.5.7 replaces the getTerm patch

Upstream fixed issue 46 in tyme4ts 1.5.7 (2026-12-18); the release changes only `SolarTime.getTerm()`.

**Files:**
- Modify: `packages/engine/package.json` (`tyme4ts` 1.5.7, `version` 0.1.1)
- Modify: `packages/engine/src/version.ts` (`ENGINE_VERSION = '0.1.1'`)
- Modify: `pnpm-workspace.yaml` (drop `patchedDependencies`)
- Delete: `patches/tyme4ts@1.5.6.patch`
- Rename: `packages/engine/test/bazi/tyme-patch.test.ts` → `packages/engine/test/bazi/tyme-getterm.test.ts`
- Modify: `THIRD_PARTY_NOTICES.md`, `docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md` (D1 row, §6.3 dependency bullet, licenses row)

**Interfaces:**
- Produces: envelopes report `engine.version` `0.1.1`; the site recomputes saved charts from older versions (Task 14's `needsRecompute`).

- [ ] **Step 1: Make the regression test name the upstream version**

`git mv packages/engine/test/bazi/tyme-patch.test.ts packages/engine/test/bazi/tyme-getterm.test.ts`, then in that file change the describe title `'tyme4ts getTerm() patch (upstream 46)'` to `'tyme4ts getTerm() after the term, before midnight (fixed upstream in 1.5.7, issue 46)'`, and add at the end of the file:

```ts
describe('tyme4ts version', () => {
  it('is 1.5.7, the first release with the getTerm() fix', async () => {
    const pkg = await import('tyme4ts/package.json', { with: { type: 'json' } });
    expect(pkg.default.version).toBe('1.5.7');
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/bazi/tyme-getterm.test.ts`
Expected: the version test FAILS with `expected '1.5.6' to be '1.5.7'`; the 31 affected terms still pass through the patch.

If `tyme4ts/package.json` is not exported by the package, read it instead with `JSON.parse(readFileSync(new URL('../../node_modules/tyme4ts/package.json', import.meta.url), 'utf8'))` (import `readFileSync` from `node:fs`) and make this test node-only by placing it under `describe.runIf(typeof process !== 'undefined' && !!process.versions?.node)`.

- [ ] **Step 3: Upgrade and drop the patch**

Remove the `patchedDependencies:` block (two lines) from `pnpm-workspace.yaml`, delete the patch, and upgrade:

```bash
git rm patches/tyme4ts@1.5.6.patch
pnpm --filter @yuhd/engine add -E tyme4ts@1.5.7
```

Set `"version": "0.1.1"` in `packages/engine/package.json` and `export const ENGINE_VERSION = '0.1.1';` in `packages/engine/src/version.ts`.

- [ ] **Step 4: Run the whole engine suite**

Run: `pnpm --filter @yuhd/engine test`
Expected: every test passes on node, chromium and webkit, including `tyme-getterm.test.ts` (31 affected terms, the 1883 壬戌 case), `test/golden/bazi.test.ts` (DE440 terms, published charts, 10,000 lunar-javascript instants) and the ±1 s solar-term boundary cases. A failure here means 1.5.7 differs from the patch: stop and report it with the failing case; do not adjust tests.

- [ ] **Step 5: Update the docs**

- `THIRD_PARTY_NOTICES.md`, tyme4ts row: `| tyme4ts 1.5.7 (6tail) | MIT | Dependency. 1.5.7 carries the getTerm fix we reported (upstream issue 46); the local patch was dropped |`
- Engine spec D1 row: replace `` `pnpm patch` covers the tyme4ts fix.`` with `tyme4ts 1.5.7 carries the upstream fix for #46.`
- Engine spec §6.3 dependency bullet: replace it with `- **Dependency:** \`tyme4ts\` 1.5.7 (MIT), exact version. 1.5.7 fixes \`getTerm()\` (upstream #46): before it, 31 节 between 1701 and 1898 gave the wrong month pillar and 起运 when the birth fell between the exact term and midnight. Our patch for 1.5.6 (0 failures over 6,012 节, no change on 200,000 random instants) was dropped on 2026-12-18; \`test/bazi/tyme-getterm.test.ts\` keeps the 31 cases.`
- Engine spec licenses row: `| tyme4ts 1.5.7 | MIT | Dependency |`; and in the phase list item 4 replace `tyme4ts patch` with `tyme4ts`.

- [ ] **Step 6: Lint, check, commit**

Run: `pnpm install --frozen-lockfile && pnpm lint && pnpm --filter @yuhd/engine check`
Expected: pass.

```bash
git add pnpm-workspace.yaml pnpm-lock.yaml packages/engine THIRD_PARTY_NOTICES.md docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md
git commit -m "chore(engine): tyme4ts 1.5.7 replaces our getTerm patch" -m "Upstream fixed issue 46 in 1.5.7, changing only SolarTime.getTerm(). The 31 affected terms, the DE440 terms, the published charts and the lunar-javascript sweep all pass without the patch. The engine version moves to 0.1.1 so saved charts are recomputed." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Close the five parked engine items

**Files:**
- Modify: `packages/engine/src/worker/client.ts`
- Create: `packages/engine/src/worker/dev-worker.ts`
- Modify: `packages/engine/test/worker/worker.test.ts`
- Modify: `packages/engine/bench/bench.ts`
- Modify: `packages/engine/README.md`

**Interfaces:**
- Produces: `createEngineWorker(url: string | URL): Worker` (URL required); `createEngine(port: EnginePort): EngineClient` (port required); `createDevEngineWorker(): Worker` from `src/worker/dev-worker.ts` (tests and bench only, not exported by any package entry). A request the structured-clone algorithm rejects rejects with `EngineError('invalid-input')` and leaves no pending entry.

- [ ] **Step 1: Write the failing tests**

In `packages/engine/test/worker/worker.test.ts`:

1. Change the import line to `import { createEngine, createEngineWorker, type EnginePort } from '../../src/worker/client.ts';` plus a new line `import { createDevEngineWorker } from '../../src/worker/dev-worker.ts';`, and replace every call `createEngineWorker()` that has no argument with `createDevEngineWorker()`.
2. Add inside `describe('engine client over a message port', ...)`:

```ts
  it('rejects a request that cannot be cloned with invalid-input and stays usable', async () => {
    const withFunction = { ...gandhi, note: () => 'not cloneable' } as unknown as BirthInput;
    await expect(engine.chart(withFunction)).rejects.toMatchObject({ code: 'invalid-input' });
    const next = await engine.chart(gandhi);
    expect(next.status).toBe('ok');
  });
```

3. Add a new describe block at the end of the file:

```ts
describe('the ./worker entry', () => {
  it('names no source worker, so a site bundler cannot emit a second worker', async () => {
    const source = await import('../../src/worker/client.ts?raw');
    expect(source.default).not.toContain("'./worker.ts'");
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/engine exec vitest run --project node test/worker/worker.test.ts`
Expected: FAIL: `dev-worker.ts` cannot be resolved; once it exists, the clone test fails with a raw `DataCloneError` and the entry test finds `'./worker.ts'`.

- [ ] **Step 3: Write the dev worker and change the client**

`packages/engine/src/worker/dev-worker.ts`:

```ts
/** Builds the engine worker from source through the bundler. For tests and the bench only, never the site. */
export function createDevEngineWorker(): Worker {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
}
```

In `packages/engine/src/worker/client.ts`:

Replace the `createEngineWorker` function and its doc comment with:

```ts
/** Starts the shipped engine worker: pass the URL of dist/worker's entry as the site serves it. */
export function createEngineWorker(url: string | URL): Worker {
  return new Worker(url, { type: 'module' });
}
```

Change `export function createEngine(port: EnginePort = createEngineWorker()): EngineClient {` to `export function createEngine(port: EnginePort): EngineClient {`.

Import `messageOf` alongside `EngineError`: `import { EngineError, messageOf } from '../core/errors.ts';`.

Replace the `send` function with:

```ts
  const send = <T>(request: Unsent): Promise<Outcome<T>> => {
    if (closed) return Promise.reject(closed);
    const id = nextId++;
    try {
      port.postMessage({ ...request, id } as Request);
    } catch (error) {
      return Promise.reject(
        new EngineError('invalid-input', `the engine could not be sent this request: ${messageOf(error)}`),
      );
    }
    latest.set(request.type, id);
    return new Promise((resolve, reject) => {
      pending.set(id, { type: request.type, resolve: resolve as (o: Outcome<unknown>) => void, reject });
    });
  };
```

Replies arrive as message events, never synchronously, so registering the pending entry after `postMessage` is safe.

In `packages/engine/bench/bench.ts`, import `createDevEngineWorker` from `'../src/worker/dev-worker.ts'` and replace the `createEngine(...)` call with:

```ts
  const engine = createEngine(
    shippedWorker === null ? createDevEngineWorker() : createEngineWorker(new URL(shippedWorker, location.href)),
  );
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/engine exec vitest run test/worker/worker.test.ts`
Expected: PASS on node, chromium and webkit.

- [ ] **Step 5: Update the README**

In `packages/engine/README.md`:

- Serving it, item 6: replace `Elsewhere \`init()\` rejects with \`wasm-load-failed\`, saying a secure context is needed.` with `Elsewhere \`init()\` rejects with \`wasm-load-failed\` or \`ephemeris-load-failed\` (whichever file check runs first), and the message says a secure context is needed.`
- Public API, `createEngineWorker(url?)` bullet: replace with `` `createEngineWorker(url)` starts the module worker from the shipped worker's URL. The URL is required: this entry names no source worker, so a site bundler never emits one. Tests and the bench use `src/worker/dev-worker.ts`, which builds the worker from source.``
- `createEngine(port?)` → `createEngine(port)`.
- After the bullet that starts `If the worker fails to load or throws`, add: `  - After such a failure, call \`terminate()\` on the old client before creating a new one, so the dead worker's memory is released.`
- After the bullet about a reply the page cannot read, add: `  - A request the structured-clone algorithm cannot copy (for example, one holding a function) rejects with \`invalid-input\` and leaves no pending entry.`
- Run `pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/engine budget:size` and add under "The shipped build" a line: `WASM gzip (level 9): <printed bytes> B of the 200,000 B budget, measured 2026-12-18.` using the printed `swisseph` gzip size.

- [ ] **Step 6: Run everything, commit**

Run: `pnpm lint && pnpm --filter @yuhd/engine check && pnpm --filter @yuhd/engine test && pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/engine budget:size && pnpm --filter @yuhd/engine budget:speed`
Expected: all pass.

```bash
git add packages/engine
git commit -m "fix(engine): URL-only worker entry, clone errors as invalid-input, README corrections" -m "The five items parked at the end of phase 1: the site bundler can no longer emit a second source-built worker, a request that cannot be cloned rejects cleanly instead of leaving a pending entry, and the README names both secure-context error codes, terminate-before-retry and the WASM headroom." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 1 **Status** to Complete.

---

## Stage 2: Hosting and the engine in the site

**Goal:** a deployable Worker serving the current site with the spec's headers, Umami, SEO files and footer commit; the engine wired into the site behind a lazy store; CI that deploys `main`.
**Success Criteria:** `wrangler deploy` from CI serves the site on the Worker's `workers.dev` address; the smoke check passes there (headers, 410, 404, 301, footer commit, engine cache headers); `/engine-check` computes a chart in Chrome and Safari.
**Tests:** `apps/web` Vitest node project (`worker/`, `scripts/`, `src/lib/`), `scripts/smoke.ts` after deploy.
**Status:** Not Started

### Task 4: The Worker: old paths answer 410 or 301, anything else 404

**Files:**
- Create: `apps/web/wrangler.jsonc`, `apps/web/worker/routes.ts`, `apps/web/worker/index.ts`, `apps/web/worker/index.test.ts`
- Create: `apps/web/src/lib/security-headers.ts`, `apps/web/src/lib/security-headers.test.ts`
- Create: `apps/web/src/pages/404.astro`, `apps/web/src/pages/gone.astro`, `apps/web/vitest.config.ts`
- Rename: `apps/web/astro.config.mjs` → `apps/web/astro.config.ts`
- Modify: `apps/web/src/layouts/Base.astro` (`noindex` prop), `apps/web/src/styles/global.css` (`.plain`), `apps/web/package.json`

**Interfaces:**
- Produces: `routeFor(pathname: string): Route` with `Route = { kind: 'moved'; location: string } | { kind: 'gone' } | { kind: 'not-found' }`; `handle(request: Request, env: Env): Promise<Response>`; `contentSecurityPolicy(inline?: InlineHashes): string`; `SECURITY_HEADERS`; `ANALYTICS_ORIGIN`; `UMAMI_WEBSITE_ID`; `InlineHashes = { scripts: readonly string[]; styles: readonly string[] }`.

**Ruling for the reviewer:** spec §7.1 says old paths answer 410. `/jyotish`, `/human-design` and `/bazi` have a direct new home (the home page's tradition sections), so they answer 301 to `/#jyotish`, `/#human-design` and `/#bazi`; every other old path answers 410. The maintainer confirms this at plan review.

- [ ] **Step 1: Add the dependencies and the Vitest config**

```bash
pnpm --filter @yuhd/web add -D -E wrangler@4.176.0
git mv apps/web/astro.config.mjs apps/web/astro.config.ts
```

`apps/web/astro.config.ts`:

```ts
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://yuhd.com',
  output: 'static',
  build: { format: 'file' },
  devToolbar: { enabled: false },
});
```

`apps/web/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'worker/**/*.test.ts', 'scripts/**/*.test.ts', 'integrations/**/*.test.ts'],
          exclude: ['src/**/*.browser.test.ts'],
        },
      },
    ],
  },
});
```

In `apps/web/package.json` scripts add `"deploy": "wrangler deploy"`.

`apps/web/wrangler.jsonc`:

```jsonc
{
  "$schema": "./node_modules/wrangler/config-schema.json",
  "name": "yuhd",
  "main": "./worker/index.ts",
  "compatibility_date": "2026-12-18",
  "workers_dev": true,
  "preview_urls": false,
  "observability": { "enabled": false },
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "none",
    "html_handling": "auto-trailing-slash",
    // An explicit list turns off the navigate-header heuristic, so every unmatched path reaches the Worker.
    "run_worker_first": ["/api/*"]
  }
}
```

- [ ] **Step 2: Write the failing tests**

`apps/web/src/lib/security-headers.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ANALYTICS_ORIGIN, contentSecurityPolicy, SECURITY_HEADERS } from './security-headers.ts';

describe('content security policy', () => {
  it('allows the engine, Umami and nothing inline by default', () => {
    const csp = contentSecurityPolicy();
    expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN}`);
    expect(csp).toContain(`connect-src 'self' ${ANALYTICS_ORIGIN}`);
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
  });

  it('quotes inline hashes into script-src and style-src', () => {
    const csp = contentSecurityPolicy({ scripts: ['sha256-abc='], styles: ['sha256-def='] });
    expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN} 'sha256-abc='`);
    expect(csp).toContain("style-src 'self' 'sha256-def='");
  });

  it('sets HSTS without includeSubDomains and no referrer', () => {
    expect(SECURITY_HEADERS['Strict-Transport-Security']).toBe('max-age=31536000');
    expect(SECURITY_HEADERS['Referrer-Policy']).toBe('no-referrer');
  });
});
```

`apps/web/worker/index.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { type Env, handle } from './index.ts';
import { routeFor } from './routes.ts';

function fakeEnv(): { env: Env; fetched: string[] } {
  const fetched: string[] = [];
  const env: Env = {
    ASSETS: {
      fetch: async (input) => {
        const url = input instanceof Request ? input.url : String(input);
        fetched.push(new URL(url).pathname);
        return new Response('<!doctype html><title>page</title>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    },
  };
  return { env, fetched };
}

const navigate = (path: string): Request =>
  new Request(`https://yuhd.com${path}`, { headers: { 'Sec-Fetch-Mode': 'navigate' } });

describe('routeFor', () => {
  it.each([
    ['/lives', 'gone'],
    ['/anthony-bourdain', 'gone'],
    ['/david-bowie', 'gone'],
    ['/prince', 'gone'],
    ['/prince/', 'gone'],
    ['/yogananda', 'gone'],
    ['/intake', 'gone'],
    ['/reading', 'gone'],
    ['/reading/print', 'gone'],
    ['/auth/read', 'gone'],
    ['/api/intake/start', 'gone'],
    ['/og-image.png', 'gone'],
    ['/princess', 'not-found'],
    ['/apiary', 'not-found'],
    ['/nowhere', 'not-found'],
  ])('%s is %s', (path, kind) => {
    expect(routeFor(path).kind).toBe(kind);
  });

  it('sends the three tradition pages to their sections on the home page', () => {
    expect(routeFor('/jyotish')).toEqual({ kind: 'moved', location: '/#jyotish' });
    expect(routeFor('/human-design/')).toEqual({ kind: 'moved', location: '/#human-design' });
    expect(routeFor('/bazi')).toEqual({ kind: 'moved', location: '/#bazi' });
  });
});

describe('the Worker', () => {
  it('answers an old page 410 with the gone page and the security headers', async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(navigate('/prince?from=prince-x'), env);
    expect(response.status).toBe(410);
    expect(fetched).toEqual(['/gone']);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
  });

  it('answers an unknown path 404 with the 404 page', async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(navigate('/nowhere'), env);
    expect(response.status).toBe(404);
    expect(fetched).toEqual(['/404']);
  });

  it('redirects /bazi to the BaZi section with 301', async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(navigate('/bazi'), env);
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('https://yuhd.com/#bazi');
    expect(fetched).toEqual([]);
  });
});
```

- [ ] **Step 3: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker src/lib/security-headers.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 4: Write the headers module, the routes and the Worker**

`apps/web/src/lib/security-headers.ts`:

```ts
export const ANALYTICS_ORIGIN = 'https://analytics.walktalkmeditate.org';
export const UMAMI_WEBSITE_ID = 'eb1b5920-d138-4b0a-b110-8b5ab11bc090';

export type InlineHashes = { scripts: readonly string[]; styles: readonly string[] };

/** The site's one Content Security Policy (spec section 7.2), with the build's inline hashes when there are any. */
export function contentSecurityPolicy(inline: InlineHashes = { scripts: [], styles: [] }): string {
  const quoted = (hashes: readonly string[]): string => hashes.map((hash) => ` '${hash}'`).join('');
  return [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN}${quoted(inline.scripts)}`,
    "worker-src 'self'",
    `connect-src 'self' ${ANALYTICS_ORIGIN}`,
    "img-src 'self' data:",
    `style-src 'self'${quoted(inline.styles)}`,
    "font-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Strict-Transport-Security': 'max-age=31536000',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};
```

`apps/web/worker/routes.ts`:

```ts
export type Route = { kind: 'moved'; location: string } | { kind: 'gone' } | { kind: 'not-found' };

/** Old-site pages with a direct new home. */
const MOVED: Readonly<Record<string, string>> = {
  '/jyotish': '/#jyotish',
  '/human-design': '/#human-design',
  '/bazi': '/#bazi',
};

/**
 * The old site's paths (yuhd-archive routes and its last sitemap, 2026-12-18). An entry ending in "/" covers
 * everything under it; any other entry matches exactly.
 */
const GONE: readonly string[] = [
  '/lives',
  '/anthony-bourdain',
  '/david-bowie',
  '/prince',
  '/yogananda',
  '/intake',
  '/confirm',
  '/chat',
  '/reading',
  '/reading/',
  '/login',
  '/privacy',
  '/auth/',
  '/internal/',
  '/api/',
  '/fonts/',
  '/og-image.png',
  '/og-image.svg',
  '/chiefrubberduck.gif',
  '/chiefrubberduck.png',
  '/apple-icon.png',
];

export function routeFor(pathname: string): Route {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const moved = MOVED[path];
  if (moved) return { kind: 'moved', location: moved };
  const gone = GONE.some((entry) => (entry.endsWith('/') ? `${path}/`.startsWith(entry) : path === entry));
  return gone ? { kind: 'gone' } : { kind: 'not-found' };
}
```

`apps/web/worker/index.ts`:

```ts
import { contentSecurityPolicy, SECURITY_HEADERS } from '../src/lib/security-headers.ts';
import { routeFor } from './routes.ts';

export interface Env {
  ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
}

/** _headers covers static assets only, so the Worker's own responses carry the security headers themselves. */
function headersFor(contentType: string | null): Headers {
  const headers = new Headers(SECURITY_HEADERS);
  headers.set('Content-Security-Policy', contentSecurityPolicy());
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  if (contentType) headers.set('Content-Type', contentType);
  return headers;
}

/** Runs only for requests no static file matched. */
export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const route = routeFor(url.pathname);
  if (route.kind === 'moved') {
    const headers = headersFor(null);
    headers.set('Location', new URL(route.location, url).toString());
    return new Response(null, { status: 301, headers });
  }
  const page = await env.ASSETS.fetch(new URL(route.kind === 'gone' ? '/gone' : '/404', url));
  return new Response(page.body, {
    status: route.kind === 'gone' ? 410 : 404,
    headers: headersFor(page.headers.get('Content-Type')),
  });
}

export default { fetch: handle };
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node worker src/lib/security-headers.test.ts`
Expected: PASS.

- [ ] **Step 6: Add the two pages**

In `apps/web/src/layouts/Base.astro`, extend `Props` with `noindex?: boolean`, read it (`const { title, description, noindex = false } = Astro.props;`) and add after the description meta: `{noindex && <meta name="robots" content="noindex" />}`.

`apps/web/src/pages/404.astro`:

```astro
---
import Base from '../layouts/Base.astro';
---

<Base title="Not here · yuhd" description="This page isn't on yuhd." noindex>
  <main class="plain">
    <h1>This page isn't here.</h1>
    <p>The sky is still overhead. <a href="/">Go to the home page</a>.</p>
  </main>
</Base>
```

`apps/web/src/pages/gone.astro`:

```astro
---
import Base from '../layouts/Base.astro';
---

<Base title="Gone · yuhd" description="This page was part of the old yuhd." noindex>
  <main class="plain">
    <h1>This page is gone.</h1>
    <p>
      yuhd was rebuilt from the ground up in December 2026 as an open-source project. The old readings and pages were
      retired with the old site.
    </p>
    <p><a href="/">See the new yuhd</a></p>
  </main>
</Base>
```

Append to `apps/web/src/styles/global.css`:

```css
/* ---- plain pages (404, gone) */

.plain {
  display: grid;
  gap: 24px;
  max-width: 680px;
  padding: clamp(80px, 12vw, 168px) var(--gutter);
}

.plain h1 {
  font-weight: 300;
  font-size: clamp(40px, 5vw, 72px);
  line-height: 1;
  letter-spacing: -0.015em;
}

.plain p {
  color: var(--ink-2);
  max-width: 58ch;
}

.plain a {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: var(--ink-4);
  text-underline-offset: 0.22em;
}

.plain a:hover,
.plain a:focus-visible {
  text-decoration-color: var(--arc);
}
```

- [ ] **Step 7: Build and check the output names**

Run: `pnpm --filter @yuhd/web build && ls apps/web/dist`
Expected: `404.html`, `gone.html` and `index.html` are present (format `file`).

- [ ] **Step 8: Lint, test, commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test`
Expected: pass.

```bash
git add apps/web pnpm-lock.yaml
git commit -m "feat(web): the yuhd Worker answers the old site's paths" -m "One Worker serves the static build. Paths of the old site answer 410 Gone with a plain page, the three tradition pages redirect to their sections on the new home page, and anything else gets the 404 page. The Worker sets the security headers on its own responses because _headers covers static files only." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Headers with build-time hashes, Umami, footer commit, robots, sitemap, social image

**Files:**
- Create: `apps/web/scripts/headers.ts`, `apps/web/scripts/headers.test.ts`, `apps/web/scripts/postbuild.ts`
- Create: `apps/web/src/lib/build-info.ts`, `apps/web/src/lib/build-info.test.ts`
- Create: `apps/web/src/components/SiteFooter.astro`, `apps/web/public/robots.txt`, `apps/web/src/pages/sitemap.xml.ts`
- Create: `apps/web/scripts/og-image.ts`, `apps/web/public/og.png` (generated, committed)
- Modify: `apps/web/astro.config.ts`, `apps/web/src/layouts/Base.astro`, `apps/web/src/pages/index.astro`, `apps/web/src/pages/404.astro`, `apps/web/src/pages/gone.astro`, `apps/web/src/components/GateWheel.astro`, `apps/web/src/styles/global.css`, `apps/web/package.json`

**Interfaces:**
- Consumes: `contentSecurityPolicy`, `SECURITY_HEADERS`, `ANALYTICS_ORIGIN`, `UMAMI_WEBSITE_ID` (Task 4).
- Produces: `inspectHtml(html: string, file: string): PageInspection`, `renderHeaders(pages: readonly PageInspection[]): string`, `sha256(text: string): string`, `PageInspection = { scripts: string[]; styles: string[]; problems: string[] }`; `buildCommit(env?): string`; `Base` props `{ title; description; path?: string; noindex?: boolean }`; `SiteFooter` with a default slot for page-specific lines.

- [ ] **Step 1: Write the failing tests**

`apps/web/scripts/headers.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { inspectHtml, renderHeaders, sha256 } from './headers.ts';

describe('inspectHtml', () => {
  it('hashes inline scripts and styles, and skips external and data scripts', () => {
    const html = [
      '<style>astro-island{display:contents}</style>',
      '<script type="module">window.x=1</script>',
      '<script src="/_astro/a.js"></script>',
      '<script type="application/ld+json">{"a":1}</script>',
    ].join('');
    expect(inspectHtml(html, 'index.html')).toEqual({
      scripts: [sha256('window.x=1')],
      styles: [sha256('astro-island{display:contents}')],
      problems: [],
    });
  });

  it('reports inline style attributes, event handlers and javascript: URLs', () => {
    const html = '<svg><circle style="fill:none"></circle></svg><button onclick="go()">x</button><a href="javascript:void 0">y</a>';
    expect(inspectHtml(html, 'p.html').problems).toEqual([
      'p.html: an inline style attribute (CSP blocks it; use a class)',
      'p.html: an inline event handler attribute',
      'p.html: a javascript: URL',
    ]);
  });

  it('does not mistake words in text for attributes', () => {
    expect(inspectHtml('<p>Read the online style guide: once="x"</p>', 'p.html').problems).toEqual([]);
  });
});

describe('renderHeaders', () => {
  it('writes one site-wide policy with every page hash, and long caching for hashed files', () => {
    const text = renderHeaders([
      { scripts: ['sha256-a='], styles: [], problems: [] },
      { scripts: ['sha256-a=', 'sha256-b='], styles: ['sha256-c='], problems: [] },
    ]);
    expect(text).toContain("'sha256-a=' 'sha256-b='");
    expect(text).toContain("style-src 'self' 'sha256-c='");
    expect(text).toContain('/_astro/*\n  Cache-Control: public, max-age=31536000, immutable');
    expect(text).toContain('/engine/*\n  Cache-Control: public, max-age=31536000, immutable');
    expect(text.split('\n').every((line) => line.length <= 2000)).toBe(true);
  });
});
```

`apps/web/src/lib/build-info.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildCommit } from './build-info.ts';

describe('buildCommit', () => {
  it('uses GITHUB_SHA in CI', () => {
    const sha = 'a'.repeat(40);
    expect(buildCommit({ GITHUB_SHA: sha })).toBe(sha);
  });

  it('falls back to git, or to "unknown" outside a checkout', () => {
    expect(buildCommit({})).toMatch(/^([0-9a-f]{40}|unknown)$/);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/headers.test.ts src/lib/build-info.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write the header tools and build info**

`apps/web/scripts/headers.ts`:

```ts
import { createHash } from 'node:crypto';
import { contentSecurityPolicy, SECURITY_HEADERS } from '../src/lib/security-headers.ts';

export type PageInspection = { scripts: string[]; styles: string[]; problems: string[] };

const JS_TYPES = new Set(['', 'module', 'text/javascript', 'application/javascript']);
const MAX_LINE = 2000;

export function sha256(text: string): string {
  return `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;
}

export function inspectHtml(html: string, file: string): PageInspection {
  const scripts: string[] = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase() ?? '';
    if (JS_TYPES.has(type)) scripts.push(sha256(match[2] ?? ''));
  }
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => sha256(match[1] ?? ''));
  const problems: string[] = [];
  if (/<[a-z][^>]*\sstyle\s*=/i.test(html)) problems.push(`${file}: an inline style attribute (CSP blocks it; use a class)`);
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) problems.push(`${file}: an inline event handler attribute`);
  if (/\b(?:href|src)\s*=\s*["']\s*javascript:/i.test(html)) problems.push(`${file}: a javascript: URL`);
  return { scripts, styles, problems };
}

export function renderHeaders(pages: readonly PageInspection[]): string {
  const scripts = [...new Set(pages.flatMap((page) => page.scripts))].sort();
  const styles = [...new Set(pages.flatMap((page) => page.styles))].sort();
  const lines = ['/*', `  Content-Security-Policy: ${contentSecurityPolicy({ scripts, styles })}`];
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) lines.push(`  ${name}: ${value}`);
  lines.push('', '/_astro/*', '  Cache-Control: public, max-age=31536000, immutable');
  lines.push('', '/engine/*', '  Cache-Control: public, max-age=31536000, immutable', '');
  const tooLong = lines.find((line) => line.length > MAX_LINE);
  if (tooLong) throw new Error(`a _headers line is over ${MAX_LINE} characters: ${tooLong.slice(0, 80)}...`);
  return lines.join('\n');
}
```

`apps/web/scripts/postbuild.ts`:

```ts
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inspectHtml, renderHeaders } from './headers.ts';

const DIST = new URL('../dist/', import.meta.url).pathname;

const htmlFiles = readdirSync(DIST, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
const pages = htmlFiles.map((file) => inspectHtml(readFileSync(join(DIST, file), 'utf8'), file));
const problems = pages.flatMap((page) => page.problems);
if (problems.length > 0) {
  console.error(`postbuild: the CSP would block parts of these pages:\n${problems.join('\n')}`);
  process.exit(1);
}
writeFileSync(join(DIST, '_headers'), renderHeaders(pages));
const hashes = new Set(pages.flatMap((page) => [...page.scripts, ...page.styles])).size;
console.log(`postbuild: wrote dist/_headers for ${pages.length} pages with ${hashes} inline hashes`);
```

`apps/web/src/lib/build-info.ts`:

```ts
import { execFileSync } from 'node:child_process';

/** The commit this build came from: GITHUB_SHA in CI, else the checkout's HEAD, else "unknown". */
export function buildCommit(env: Readonly<Record<string, string | undefined>> = process.env): string {
  const fromCi = env['GITHUB_SHA'];
  if (fromCi && /^[0-9a-f]{40}$/.test(fromCi)) return fromCi;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/headers.test.ts src/lib/build-info.test.ts`
Expected: PASS.

- [ ] **Step 5: Layout, footer, robots, sitemap**

`apps/web/astro.config.ts`: change `build: { format: 'file' }` to `build: { format: 'file', inlineStylesheets: 'never' }`.

`apps/web/package.json`: `"build": "astro check && astro build && node scripts/postbuild.ts"`.

Replace `apps/web/src/layouts/Base.astro` with:

```astro
---
import '@fontsource-variable/ysabeau';
import '@fontsource-variable/ysabeau/wght-italic.css';
import '@fontsource-variable/ysabeau-sc';
import '@fontsource-variable/noto-serif-sc';
import '../styles/global.css';

interface Props {
  title: string;
  description: string;
  /** The page's own path, for the canonical and social URLs. */
  path?: string;
  noindex?: boolean;
}

const { title, description, path = '/', noindex = false } = Astro.props;
const canonical = new URL(path, 'https://yuhd.com').toString();
const image = 'https://yuhd.com/og.png';
---

<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="dark" />
    <meta name="theme-color" content="#03050b" />
    <title>{title}</title>
    <meta name="description" content={description} />
    {noindex && <meta name="robots" content="noindex" />}
    <link rel="canonical" href={canonical} />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="yuhd" />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:url" content={canonical} />
    <meta property="og:image" content={image} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={description} />
    <meta name="twitter:image" content={image} />
    <link rel="preconnect" href="https://analytics.walktalkmeditate.org" />
    <script
      is:inline
      defer
      src="https://analytics.walktalkmeditate.org/script.js"
      data-website-id="eb1b5920-d138-4b0a-b110-8b5ab11bc090"
      data-domains="yuhd.com"
      data-exclude-search="true"
      data-exclude-hash="true"
      data-do-not-track="true"></script>
  </head>
  <body>
    <slot />
  </body>
</html>
```

(The Umami origin and ID literals match `ANALYTICS_ORIGIN` and `UMAMI_WEBSITE_ID`; `data-domains` keeps local and `workers.dev` visits out of the counts.)

`apps/web/src/components/SiteFooter.astro`:

```astro
---
import { buildCommit } from '../lib/build-info';

const commit = buildCommit();
const known = commit !== 'unknown';
---

<footer class="foot">
  <p>yuhd · one sky, three readings</p>
  <slot />
  <p>We count page visits with Umami, without cookies. Your birth details are never sent.</p>
  <p>
    Open source under AGPL-3.0.
    {
      known ? (
        <>
          This site runs commit <a href={`https://github.com/momentmaker/yuhd/commit/${commit}`}>{commit.slice(0, 7)}</a>.
        </>
      ) : (
        <a href="https://github.com/momentmaker/yuhd">Read the source</a>
      )
    }
  </p>
</footer>
```

Append to `global.css` after the `.foot p` rule:

```css
.foot a {
  color: inherit;
  text-decoration: underline;
  text-decoration-color: var(--ink-4);
  text-underline-offset: 0.22em;
}

.foot a:hover,
.foot a:focus-visible {
  text-decoration-color: var(--arc);
}
```

In `apps/web/src/pages/index.astro`, replace the whole `<footer class="foot">...</footer>` element with:

```astro
  <SiteFooter>
    <p>
      This sky places the planets with a simplified model, good to a fraction of a degree. Charts will be computed
      with the full Swiss Ephemeris engine.
    </p>
  </SiteFooter>
```

and add `import SiteFooter from '../components/SiteFooter.astro';` to its frontmatter. Add `<SiteFooter />` after `</main>` in `404.astro` and `gone.astro` with the same import. Pass `path="/"` to `Base` in `index.astro`.

`apps/web/public/robots.txt`:

```
User-agent: *
Allow: /
Disallow: /engine-check

Sitemap: https://yuhd.com/sitemap.xml
```

`apps/web/src/pages/sitemap.xml.ts`:

```ts
import type { APIRoute } from 'astro';

const PAGES: readonly string[] = ['https://yuhd.com/'];

export const GET: APIRoute = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(
      (loc) => `  <url><loc>${loc}</loc></url>`,
    ).join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
```

In `apps/web/src/components/GateWheel.astro`, change `<circle class="wheel-marker" r="5" style="fill: none; stroke: var(--arc); stroke-width: 1.5"></circle>` to `<circle class="wheel-marker wheel-marker-ring" r="5"></circle>`, and append to `global.css` after the last `.wheel-marker` rule:

```css
.wheel-marker-ring {
  fill: none;
  stroke: var(--arc);
  stroke-width: 1.5;
}
```

- [ ] **Step 6: Build and inspect**

Run: `pnpm --filter @yuhd/web build && cat apps/web/dist/_headers && ls apps/web/dist/sitemap.xml apps/web/dist/robots.txt`
Expected: postbuild prints `wrote dist/_headers for 3 pages with 0 inline hashes` (or a small number), `_headers` holds the policy, both files exist, and `grep -c 'This site runs commit' apps/web/dist/index.html` prints 1.

- [ ] **Step 7: Make the social image from the real sky**

`pnpm --filter @yuhd/web add -D -E @playwright/test@1.66.0`, then `apps/web/scripts/og-image.ts`:

```ts
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const PORT = 4418;
const root = new URL('..', import.meta.url).pathname;

async function waitFor(url: string, timeoutMs = 30_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // The preview server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${url} did not answer within ${timeoutMs} ms`);
}

const server = spawn('pnpm', ['exec', 'astro', 'preview', '--port', String(PORT)], { cwd: root, stdio: 'ignore' });
try {
  await waitFor(`http://localhost:${PORT}/`);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:${PORT}/?still&at=2026-12-21T12:00:00Z&place=Kyoto`);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${root}public/og.png` });
  } finally {
    await browser.close();
  }
} finally {
  server.kill();
}
console.log('wrote public/og.png');
```

Run: `pnpm --filter @yuhd/web build && node apps/web/scripts/og-image.ts`, then open `apps/web/public/og.png` and check: the night sky over Kyoto with the hero headline, no browser chrome, nothing cut mid-word. Rebuild so `dist/og.png` exists.

- [ ] **Step 8: Lint, test, commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test && pnpm --filter @yuhd/web build`
Expected: pass.

```bash
git add apps/web pnpm-lock.yaml
git commit -m "feat(web): CSP with build-time hashes, Umami page views, footer commit, robots, sitemap, social image" -m "The build fails if a page needs anything the policy would block, and writes one site-wide policy with the hashes of the few inline scripts and styles Astro emits. Umami counts page views on yuhd.com only, without query, hash or Do Not Track visitors. The footer links the commit the site runs, as AGPL section 13 asks." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: The engine in the site: copy, lazy store, plain errors, /engine-check

**Files:**
- Create: `apps/web/integrations/engine.ts`, `apps/web/integrations/engine.test.ts`
- Create: `apps/web/src/lib/engine/engine-store.ts`, `apps/web/src/lib/engine/engine-store.test.ts`
- Create: `apps/web/src/lib/engine/engine-messages.ts`, `apps/web/src/lib/engine/engine-messages.test.ts`
- Create: `apps/web/src/env.d.ts`, `apps/web/src/pages/engine-check.astro`, `apps/web/src/scripts/engine-check.ts`
- Modify: `apps/web/astro.config.ts`, `apps/web/vitest.config.ts`, `apps/web/package.json`, `.gitignore`

**Interfaces:**
- Consumes: `createEngine(port)`, `createEngineWorker(url)`, `EngineError`, `EngineClient` from `@yuhd/engine/worker` (Task 3).
- Produces: `engineWorkerFile(manifestJson: string): string`; `engineHandle(factory?: EngineFactory): EngineHandle` with `EngineHandle = { run<T>(job: (engine: EngineClient) => Promise<T>): Promise<T>; reset(): void }` and `EngineFactory = () => EngineClient`; `shippedEngine(): EngineClient`; `engineFailureMessage(error: unknown): string`; the global `__ENGINE_WORKER_URL__: string`.

- [ ] **Step 1: Write the failing tests**

`apps/web/integrations/engine.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { engineWorkerFile } from './engine.ts';

describe('engineWorkerFile', () => {
  it('reads the worker entry from the engine build manifest', () => {
    const manifest = JSON.stringify({ 'src/worker/worker.ts': { file: 'worker-AbC123.js', isEntry: true } });
    expect(engineWorkerFile(manifest)).toBe('worker-AbC123.js');
  });

  it('says what to do when the entry is missing', () => {
    expect(() => engineWorkerFile('{}')).toThrow('pnpm --filter @yuhd/engine build');
  });
});
```

`apps/web/src/lib/engine/engine-store.test.ts`:

```ts
import { EngineError, type EngineClient } from '@yuhd/engine/worker';
import { describe, expect, it, vi } from 'vitest';
import { engineHandle } from './engine-store.ts';

type Fake = EngineClient & { terminated: boolean };

function fakeClient(initError?: Error): Fake {
  const client = {
    terminated: false,
    init: vi.fn(async () => {
      if (initError) throw initError;
      return { status: 'ok' as const, value: { swiss: { version: '2.10.04', wasmSha256: 'x', ephemeris: [] } } };
    }),
    chart: vi.fn(),
    sensitivity: vi.fn(),
    timing: vi.fn(),
    positions: vi.fn(),
    terminate: vi.fn(() => {
      client.terminated = true;
    }),
  };
  return client as unknown as Fake;
}

describe('engineHandle', () => {
  it('starts and initializes one engine for concurrent jobs', async () => {
    const client = fakeClient();
    const factory = vi.fn(() => client);
    const handle = engineHandle(factory);
    const results = await Promise.all([handle.run(async () => 1), handle.run(async () => 2)]);
    expect(results).toEqual([1, 2]);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(client.init).toHaveBeenCalledTimes(1);
  });

  it('after a load failure, stops the dead engine and starts a fresh one on the next job', async () => {
    const dead = fakeClient(new EngineError('wasm-load-failed', 'blocked by CSP'));
    const fresh = fakeClient();
    const factory = vi.fn().mockReturnValueOnce(dead).mockReturnValueOnce(fresh);
    const handle = engineHandle(factory);
    await expect(handle.run(async () => 'x')).rejects.toMatchObject({ code: 'wasm-load-failed' });
    expect(dead.terminated).toBe(true);
    await expect(handle.run(async () => 'ok')).resolves.toBe('ok');
    expect(factory).toHaveBeenCalledTimes(2);
  });

  it('keeps the engine when a job fails on its input', async () => {
    const client = fakeClient();
    const factory = vi.fn(() => client);
    const handle = engineHandle(factory);
    await expect(
      handle.run(async () => {
        throw new EngineError('invalid-input', 'lat out of range');
      }),
    ).rejects.toMatchObject({ code: 'invalid-input' });
    await handle.run(async () => 'again');
    expect(factory).toHaveBeenCalledTimes(1);
    expect(client.terminated).toBe(false);
  });

  it('tries again when the worker could not even be created', async () => {
    const client = fakeClient();
    const factory = vi
      .fn<() => EngineClient>()
      .mockImplementationOnce(() => {
        throw new DOMException('refused', 'SecurityError');
      })
      .mockReturnValueOnce(client);
    const handle = engineHandle(factory);
    await expect(handle.run(async () => 1)).rejects.toThrow('refused');
    await expect(handle.run(async () => 2)).resolves.toBe(2);
  });
});
```

`apps/web/src/lib/engine/engine-messages.test.ts`:

```ts
import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it } from 'vitest';
import { engineFailureMessage } from './engine-messages.ts';

describe('engineFailureMessage', () => {
  it.each([
    ['wasm-load-failed', "This browser couldn't start the chart engine."],
    ['ephemeris-load-failed', "The planet tables didn't load."],
    ['invalid-input', "These birth details can't be charted."],
    ['swiss-error', "The ephemeris couldn't place a planet for this moment."],
    ['internal', 'Something went wrong in the chart engine.'],
  ] as const)('%s starts with a plain sentence', (code, start) => {
    expect(engineFailureMessage(new EngineError(code, 'detail'))).toMatch(new RegExp(`^${start.replace('.', '\\.')}`));
  });

  it('never shows a raw error', () => {
    expect(engineFailureMessage(new TypeError('x is undefined'))).toBe('Something went wrong. Try again.');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

First add the workspace dependency so `@yuhd/engine/worker` resolves: in `apps/web/package.json` dependencies add `"@yuhd/engine": "workspace:*"`, then `pnpm install`.

Run: `pnpm --filter @yuhd/web exec vitest run --project node integrations src/lib/engine`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write the integration, the store and the messages**

`apps/web/integrations/engine.ts`:

```ts
import { cpSync, existsSync, readFileSync, rmSync } from 'node:fs';
import type { AstroIntegration } from 'astro';

const ENGINE_DIST = new URL('../../../packages/engine/dist/worker/', import.meta.url);
const PUBLIC_ENGINE = new URL('../public/engine/', import.meta.url);
const WORKER_ENTRY = 'src/worker/worker.ts';
const BUILD_HINT = 'run pnpm --filter @yuhd/engine build first';

export function engineWorkerFile(manifestJson: string): string {
  const manifest = JSON.parse(manifestJson) as Record<string, { file?: string }>;
  const file = manifest[WORKER_ENTRY]?.file;
  if (!file) throw new Error(`the engine build manifest has no ${WORKER_ENTRY} entry: ${BUILD_HINT}`);
  return file;
}

/** Copies the engine's shipped build to /engine/ and tells the site its worker file name. */
export function engine(): AstroIntegration {
  return {
    name: 'yuhd-engine',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        const manifest = new URL('.vite/manifest.json', ENGINE_DIST);
        if (!existsSync(manifest)) throw new Error(`packages/engine/dist/worker is missing: ${BUILD_HINT}`);
        const file = engineWorkerFile(readFileSync(manifest, 'utf8'));
        rmSync(PUBLIC_ENGINE, { recursive: true, force: true });
        cpSync(ENGINE_DIST, PUBLIC_ENGINE, { recursive: true, filter: (source) => !source.includes('/.vite') });
        updateConfig({ vite: { define: { __ENGINE_WORKER_URL__: JSON.stringify(`/engine/${file}`) } } });
      },
    },
  };
}
```

`apps/web/src/env.d.ts`:

```ts
/** The shipped engine worker's path, set at build time by integrations/engine.ts. */
declare const __ENGINE_WORKER_URL__: string;
```

`apps/web/src/lib/engine/engine-store.ts`:

```ts
import { createEngine, createEngineWorker, EngineError, type EngineClient } from '@yuhd/engine/worker';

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
```

`apps/web/src/lib/engine/engine-messages.ts`:

```ts
import { EngineError } from '@yuhd/engine/worker';

const ISSUES = 'If it keeps happening, tell us at github.com/momentmaker/yuhd/issues.';

/** A plain sentence for any engine failure. Error codes and raw messages are never shown. */
export function engineFailureMessage(error: unknown): string {
  if (!(error instanceof EngineError)) return 'Something went wrong. Try again.';
  switch (error.code) {
    case 'wasm-load-failed':
      return "This browser couldn't start the chart engine. Make sure you're on https://yuhd.com and your browser is up to date, then try again.";
    case 'ephemeris-load-failed':
      return "The planet tables didn't load. Check your connection, then try again.";
    case 'invalid-input':
      return "These birth details can't be charted. Check the date, time and place.";
    case 'swiss-error':
      return `The ephemeris couldn't place a planet for this moment. Try again. ${ISSUES}`;
    case 'internal':
      return `Something went wrong in the chart engine. Try again. ${ISSUES}`;
  }
}
```

In `apps/web/vitest.config.ts`, add `define: { __ENGINE_WORKER_URL__: JSON.stringify('/engine/test-worker.js') },` at the top level of `defineConfig({...})`.

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node integrations src/lib/engine`
Expected: PASS.

- [ ] **Step 5: Wire the integration and the check page**

`apps/web/astro.config.ts`:

```ts
import { defineConfig } from 'astro/config';
import { engine } from './integrations/engine.ts';

export default defineConfig({
  site: 'https://yuhd.com',
  output: 'static',
  build: { format: 'file', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  integrations: [engine()],
});
```

Add `apps/web/public/engine/` to the root `.gitignore`. In `apps/web/package.json` set `"dev": "pnpm --filter @yuhd/engine build && astro dev"`.

`apps/web/src/pages/engine-check.astro`:

```astro
---
import Base from '../layouts/Base.astro';
import SiteFooter from '../components/SiteFooter.astro';
---

<Base title="Engine check · yuhd" description="Checks that the chart engine runs in this browser." path="/engine-check" noindex>
  <main class="plain">
    <h1>Engine check</h1>
    <p>This page starts the chart engine in your browser and computes one chart for noon UTC on January 1, 2000, at Greenwich. Nothing is sent anywhere.</p>
    <p data-engine-status role="status">Starting the engine…</p>
    <p><button class="back" type="button" data-engine-retry hidden>Try again</button></p>
  </main>
  <SiteFooter />
</Base>

<script>
  import '../scripts/engine-check';
</script>
```

`apps/web/src/scripts/engine-check.ts`:

```ts
import { engineHandle } from '../lib/engine/engine-store';
import { engineFailureMessage } from '../lib/engine/engine-messages';

const status = document.querySelector<HTMLElement>('[data-engine-status]');
const retry = document.querySelector<HTMLButtonElement>('[data-engine-retry]');
const handle = engineHandle();

async function check(): Promise<void> {
  if (!status || !retry) return;
  retry.hidden = true;
  status.textContent = 'Starting the engine…';
  try {
    const t0 = performance.now();
    const outcome = await handle.run((engine) =>
      engine.chart({ time: { known: true, utc: '2000-01-01T12:00:00Z' }, lat: 51.4779, lon: 0, sex: null }),
    );
    const ms = Math.round(performance.now() - t0);
    if (outcome.status !== 'ok') return;
    const { version, commit, swiss } = outcome.value.engine;
    status.textContent = `Engine ready: version ${version} (${commit.slice(0, 7)}), Swiss Ephemeris ${swiss.version}, ${swiss.ephemeris.length} ephemeris files verified. First chart in ${ms} ms.`;
    status.dataset['state'] = 'ready';
  } catch (error) {
    status.textContent = engineFailureMessage(error);
    status.dataset['state'] = 'failed';
    retry.hidden = false;
  }
}

retry?.addEventListener('click', () => {
  void check();
});
void check();
```

- [ ] **Step 6: See it work in a browser**

Run: `pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web exec wrangler dev --port 8787`
Open `http://localhost:8787/engine-check` in Chrome and in Safari. Expected: "Engine ready: version 0.1.1 …, Swiss Ephemeris 2.10.04, 2 ephemeris files verified." with no CSP errors in the console (wrangler dev applies `_headers`). Also open `http://localhost:8787/` and confirm in the Network panel that nothing under `/engine/` is requested.

- [ ] **Step 7: Lint, test, commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test && pnpm --filter @yuhd/web build`
Expected: pass.

```bash
git add .gitignore apps/web pnpm-lock.yaml
git commit -m "feat(web): the engine in the site behind a lazy store, with plain failure messages" -m "The build copies the engine's shipped worker to /engine/ and names its entry from the build manifest. Pages start the engine on first use; after a load failure the store stops the dead worker and the next job starts a fresh one. /engine-check (noindex) proves the engine runs under the real CSP in each browser before and after the cutover." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Deploys from main, and a smoke check of the live site

**Files:**
- Create: `.github/workflows/site.yml`, `apps/web/scripts/smoke.ts`

**Interfaces:**
- Consumes: the Worker (Task 4), `_headers` (Task 5), `/engine-check` and `/engine/` (Task 6).
- Produces: `node apps/web/scripts/smoke.ts <base-url> [dist-dir]`, exit 0 when every check passes. Repository variable `SITE_URL` and secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (added by the maintainer, Task 8).

- [ ] **Step 1: Write the smoke check**

`apps/web/scripts/smoke.ts`:

```ts
import { readdirSync } from 'node:fs';

const base = (process.argv[2] ?? process.env['SITE_URL'] ?? '').replace(/\/$/, '');
const dist = process.argv[3];
const commit = process.env['GITHUB_SHA'];
if (!base) throw new Error('usage: node scripts/smoke.ts <base-url> [dist-dir]');

const failures: string[] = [];
const expect = (ok: boolean, what: string): void => {
  if (!ok) failures.push(what);
};
const get = (path: string, init: RequestInit = {}): Promise<Response> =>
  fetch(`${base}${path}`, { redirect: 'manual', ...init, headers: { 'Sec-Fetch-Mode': 'navigate', ...init.headers } });

async function homeShowsCommit(): Promise<boolean> {
  if (!commit) return true;
  for (let attempt = 0; attempt < 12; attempt++) {
    const html = await (await get('/')).text();
    if (html.includes(commit.slice(0, 7))) return true;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  return false;
}

const home = await get('/');
const csp = home.headers.get('content-security-policy') ?? '';
expect(home.status === 200, `/ answered ${home.status}`);
expect(csp.includes("'wasm-unsafe-eval'") && csp.includes("frame-ancestors 'none'"), '/ lacks the CSP');
expect(home.headers.get('strict-transport-security') === 'max-age=31536000', '/ lacks HSTS');
expect(await homeShowsCommit(), `the footer never showed commit ${commit?.slice(0, 7)}`);

const gone = await get('/prince');
expect(gone.status === 410, `/prince answered ${gone.status}, not 410`);
expect((gone.headers.get('content-security-policy') ?? '').includes("frame-ancestors 'none'"), '/prince lacks the CSP');
const missing = await get(`/no-such-page-${Date.now()}`);
expect(missing.status === 404, `an unknown path answered ${missing.status}, not 404`);
const moved = await get('/bazi');
expect(moved.status === 301 && (moved.headers.get('location') ?? '').endsWith('/#bazi'), '/bazi did not 301 to /#bazi');
expect((await get('/sitemap.xml')).status === 200, '/sitemap.xml missing');
expect((await get('/robots.txt')).status === 200, '/robots.txt missing');

if (dist) {
  const worker = readdirSync(`${dist}/engine`).find((file) => /^worker-.*\.js$/.test(file));
  expect(Boolean(worker), 'no engine worker in dist/engine');
  if (worker) {
    const response = await get(`/engine/${worker}`, { headers: { 'Sec-Fetch-Mode': 'cors' } });
    expect(response.status === 200, `/engine/${worker} answered ${response.status}`);
    expect((response.headers.get('cache-control') ?? '').includes('immutable'), 'the engine worker is not immutable');
    expect((response.headers.get('content-security-policy') ?? '').includes("'wasm-unsafe-eval'"), 'the worker lacks the CSP');
  }
}

if (failures.length > 0) {
  console.error(`smoke check of ${base} FAILED:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`smoke check of ${base}: all checks passed`);
```

- [ ] **Step 2: Try it against wrangler dev**

Run `pnpm --filter @yuhd/web build`, start `pnpm --filter @yuhd/web exec wrangler dev --port 8787` in the background, wait until `curl -s -o /dev/null http://localhost:8787/` succeeds, run `node apps/web/scripts/smoke.ts http://localhost:8787 apps/web/dist`, then stop wrangler.
Expected: `all checks passed`, except possibly the HSTS line if wrangler dev omits it locally; HSTS must pass on the deployed site.

- [ ] **Step 3: The workflow**

`.github/workflows/site.yml`:

```yaml
name: site
on:
  push:
    branches: [main]
  pull_request:
concurrency:
  group: site-${{ github.ref }}
  cancel-in-progress: false
jobs:
  web:
    runs-on: ubuntu-latest
    timeout-minutes: 25
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm --filter @yuhd/engine test:node
      - run: pnpm --filter @yuhd/engine build
      - run: pnpm --filter @yuhd/web exec playwright install --with-deps chromium webkit
      - run: pnpm --filter @yuhd/web test
      - run: pnpm --filter @yuhd/web build
      - uses: actions/upload-artifact@v4
        with:
          name: web-dist
          path: apps/web/dist
          retention-days: 7
  deploy:
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    needs: web
    runs-on: ubuntu-latest
    timeout-minutes: 15
    environment: production
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - uses: actions/download-artifact@v4
        with:
          name: web-dist
          path: apps/web/dist
      - run: pnpm --filter @yuhd/web exec wrangler deploy
        env:
          CLOUDFLARE_API_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CLOUDFLARE_ACCOUNT_ID: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
      - run: node apps/web/scripts/smoke.ts "${{ vars.SITE_URL }}" apps/web/dist
```

- [ ] **Step 4: Lint and commit**

Run: `pnpm lint`
Expected: pass. (The workflow runs for real once the secrets exist, in Task 8.)

```bash
git add .github/workflows/site.yml apps/web/scripts/smoke.ts
git commit -m "ci(web): deploy main to Cloudflare and smoke-check the live site" -m "Every push to main runs lint, the engine's node tests and the web tests, builds once, deploys that build with wrangler and then checks the live site's headers, old paths, footer commit and engine caching. Pull requests build and test only." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 2 **Status** to Complete.

---

## Stage 3: Cutover

**Goal:** yuhd.com serves the new site; the old stack is gone.
**Success Criteria:** the smoke check passes against `https://yuhd.com`; old paths answer 410 or 301; Umami counts a visit; every teardown item is confirmed removed by the maintainer.
**Tests:** `scripts/smoke.ts` against `https://yuhd.com`; the manual checks in the runbook.
**Status:** Not Started

### Task 8: Cutover runbook and its execution (controller task, maintainer-gated)

This task is not dispatched to an implementer. The controller writes the runbook, then runs each step with the maintainer in the session. **Every step marked GATE waits for the maintainer's explicit OK in that moment; approval of an earlier step does not carry over.** Steps marked MAINTAINER are done by the maintainer (credentials or irreversible deletions).

**Files:**
- Create: `docs/runbooks/2026-12-18-yuhd-cutover.md` (the steps below, plus a log section the controller fills with timestamps and results)
- Modify: `apps/web/wrangler.jsonc` (step 5)

- [ ] **Step 1: Write the runbook, and bring the overview in line with the 3a spec**

Create `docs/runbooks/2026-12-18-yuhd-cutover.md` containing steps 2–9 of this task verbatim, followed by an empty `## Log` section.

Apply spec §1.2 to the documents it names:
- `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md` §3, "Not doing" row: replace "any 'reading about someone else' flow" with "readings framed as about another adult (profiles may hold anyone's birth details; phase 3b decides how readings treat them)"; §7 item 3 becomes "**The site,** split into 3a (site, charts, profiles and the yuhd.com cutover), 3b (readings: prompt builder, copy and own-key paths, citations, paste-back, keepsake) and 3c (meanings)"; §7 item 5 becomes "**Launch:** Hacker News (the domain cutover and the old stack's retirement moved to 3a)"; §4.5 gains a bullet "Analytics: Umami page views only (no query, hash or Do Not Track visitors), stated in the site's data note". Also bring two swisseph-wasm lines up to date: in §4.1 replace "The prototype uses `swisseph-wasm` 1.1.0. We reproduced its 1.0.0 release byte for byte from source, and 1.1.0 fixed our report #9." with "The evaluation used `swisseph-wasm`; we reproduced its 1.0.0 release byte for byte from source, and 1.1.0 fixed our report #9."; in §8 make the list item read "swisseph-wasm [#9](https://github.com/prolaxu/swisseph-wasm/issues/9) (fixed in 1.1.0; upstream then pinned emsdk 6.0.3 and made CI fail on WASM drift, #12)".
- `PRODUCT.md`, Capabilities and Constraints: in **Not doing**, make the same change to the "reading about someone else" item; in **Constraints**, add "Page views are counted with Umami, without cookies; nothing else tracks."

Commit both:

```bash
git add docs/runbooks/2026-12-18-yuhd-cutover.md docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md PRODUCT.md
git commit -m "docs: yuhd.com cutover runbook, and the overview and product brief brought in line with 3a" -m "The runbook gives the order, the gates and the rollback for moving yuhd.com to the new Worker, then the teardown checklist. The overview and PRODUCT.md now say what the 3a spec changed: profiles for anyone, the cutover in 3a, Umami page views." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 2 (MAINTAINER): Credentials**

1. Cloudflare dashboard → My Profile → API Tokens → Create Token, custom, with: Account · Workers Scripts · Edit; Zone (yuhd.com) · Workers Routes · Edit; Zone (yuhd.com) · DNS · Edit. Copy it.
2. GitHub → momentmaker/yuhd → Settings → Environments → New environment `production`. Add secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
3. Repository variable `SITE_URL` = `https://yuhd.<account-subdomain>.workers.dev` (Workers & Pages → Overview shows the subdomain).

- [ ] **Step 3 (GATE): First deploy to workers.dev**

With the maintainer's OK, push `main` (Stages 1–2 merged). Watch the `site` workflow: the deploy and smoke steps pass against the `workers.dev` address. Open `<SITE_URL>/engine-check` in desktop Chrome, desktop Safari, iOS Safari and Android Chrome: each says "Engine ready". Record results in the Log.

- [ ] **Step 4 (GATE): Clear the old routing**

Record first, in the Log, the current values (type, name, content, proxied) of every DNS record for `yuhd.com` and `www.yuhd.com`, and the 7 routes of Worker `yuhd-intake-paused` (`/intake`, `/confirm`, `/chat`, `/api/intake/*`, `/api/checkout`, `/api/chat`, `/api/return-optin`). These are the rollback. Then, with the maintainer's OK: delete those 7 routes, delete the Worker `yuhd-intake-paused`, and delete the `yuhd.com` and `www.yuhd.com` DNS records that point at the old server. yuhd.com is down from here until step 5 completes; do steps 4 and 5 back to back.

- [ ] **Step 5 (GATE): Attach yuhd.com**

Add to `apps/web/wrangler.jsonc`:

```jsonc
  "routes": [{ "pattern": "yuhd.com", "custom_domain": true }],
```

Commit (`ci(web): serve yuhd.com from the new Worker`), and with the maintainer's OK push it; the deploy creates the custom domain and its certificate. Then in the Cloudflare dashboard for yuhd.com:
1. DNS: add `AAAA www 100::` proxied.
2. Rules → Redirect Rules → Single Redirect: when hostname equals `www.yuhd.com`, dynamic redirect to `concat("https://yuhd.com", http.request.uri.path)`, status 301, preserve query string.
3. Rules → Compression Rules: when URI path starts with `/engine/` and ends with `.se1`, enable Brotli and Gzip.
4. Set the repository variable `SITE_URL` to `https://yuhd.com`.

- [ ] **Step 6 (GATE): Verify the live site**

1. Re-run the latest `site` workflow's deploy job (or push a docs commit with OK): smoke passes against `https://yuhd.com`.
2. `curl -sI https://yuhd.com/prince` → 410; `curl -sI https://www.yuhd.com/bazi` → 301 to `https://yuhd.com/bazi`, which then 301s to `/#bazi`.
3. `curl -s -H 'Accept-Encoding: br, gzip' -o /dev/null -w '%{size_download} %{content_type}\n' -D - https://yuhd.com/engine/<sepl file from dist/engine>` shows `content-encoding: br` or `gzip`.
4. Umami (realtime) shows the visit to `/` from the maintainer's browser.
5. `https://yuhd.com/engine-check` says "Engine ready" in the four browsers of step 3.

**Rollback** (only if step 6 fails and cannot be fixed forward within the hour): remove the custom domain from the Worker, restore the DNS records and Worker routes recorded in step 4. The old stack is still running until step 7.

- [ ] **Step 7 (MAINTAINER, irreversible): Teardown**

Only after step 6 passes. Remove only yuhd's own resources; the Umami instance at `analytics.walktalkmeditate.org` and any other site on the same server stay untouched. Tick each in the Log with the date:

1. The prod database and its backups.
2. The fulfill-workdir named volume on the server, and the local `.fulfill-workdir` in the yuhd-archive checkout.
3. SES: the yuhd.com identity and its configuration sets.
4. The Telegram bot (BotFather → /deletebot).
5. Stripe: archive the old products and delete the webhook endpoint; keep the account.
6. Coolify: delete yuhd's applications and services (this also retires the clone-by-name trap noted in memory).

- [ ] **Step 8: Close out**

Append the final Log entries, commit the runbook (`docs: cutover log`), and update the controller's memory notes (`yuhd-rebuild-handoff-2026-12-17.md`: old site retired, routes gone, teardown done).

- [ ] **Step 9: Search engines (optional, MAINTAINER)**

If the maintainer uses Google Search Console for yuhd.com: submit `https://yuhd.com/sitemap.xml`.

Update Stage 3 **Status** to Complete.

---

## Stage 4: Birth details

**Goal:** the home form takes any of ~34k places, an exact, rough or unknown time, and sex; it shows how the time was read and asks when clocks make it ambiguous.
**Success Criteria:** every case in spec §3.3 resolves as specified (folds, gaps, local mean time, windows across DST, 23 h and 25 h days, a skipped date); "München", "Bombay" and "springfield il" find their places; the confirmation sentence matches §3.4.
**Tests:** `src/lib/places/*.test.ts`, `src/lib/birth/*.test.ts` (node), `src/scripts/birth-form.browser.test.ts` (chromium, webkit).
**Status:** Not Started

Stages 4 and 5 merge to `main` together, so the live site never has the new form without profiles.

### Task 9: Zone offsets to the second, and the places file from GeoNames

**Files:**
- Create: `apps/web/src/lib/birth/zone-offset.ts`, `apps/web/src/lib/birth/zone-offset.test.ts`
- Create: `apps/web/src/lib/places/fold.ts`, `apps/web/src/lib/places/fold.test.ts`
- Create: `apps/web/src/lib/places/places-file.ts`, `apps/web/src/lib/places/build.ts`, `apps/web/src/lib/places/build.test.ts`
- Create: `tools/places/build-places.ts`, `tools/places/sources.json` (written by the tool), `apps/web/src/data/places.json` (generated, committed)
- Modify: `.gitignore` (`tools/places/.cache/`), `THIRD_PARTY_NOTICES.md` (GeoNames row)

**Interfaces:**
- Produces: `zoneOffsetSeconds(timeZone: string, utcMs: number): number`; `lmtUntil(timeZone: string): number | null` (UTC ms of the zone's first change away from its local-mean-time offset, or null if tzdata gives it none); `foldName(text: string): string`; types `PlacesFile`, `PlaceRow`, `PlacesMeta` in `places-file.ts`; `parseCities`, `parseAdmin1`, `parseCountries`, `latinAlternates`, `buildPlacesFile`, `serializePlaces` in `build.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/birth/zone-offset.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { lmtUntil, zoneOffsetSeconds } from './zone-offset.ts';

describe('zoneOffsetSeconds', () => {
  it('gives modern offsets', () => {
    expect(zoneOffsetSeconds('America/Los_Angeles', Date.UTC(2021, 6, 1))).toBe(-7 * 3600);
    expect(zoneOffsetSeconds('Asia/Kolkata', Date.UTC(2021, 0, 1))).toBe(5.5 * 3600);
  });

  it('gives a zone local mean time to the second', () => {
    expect(zoneOffsetSeconds('Asia/Tokyo', Date.UTC(1850, 0, 1))).toBe(9 * 3600 + 18 * 60 + 59);
  });
});

describe('lmtUntil', () => {
  it('finds when a zone left local mean time', () => {
    expect(lmtUntil('America/Los_Angeles')).toBe(Date.UTC(1883, 10, 18, 20, 0, 0));
    expect(lmtUntil('Asia/Tokyo')).toBe(Date.UTC(1887, 11, 31, 15, 0, 0));
  });

  it('is null for a zone tzdata gives no local mean time', () => {
    expect(lmtUntil('Etc/UTC')).toBeNull();
  });
});
```

`apps/web/src/lib/places/fold.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { foldName } from './fold.ts';

describe('foldName', () => {
  it.each([
    ['München', 'munchen'],
    ['Kraków', 'krakow'],
    ['Ærøskøbing', 'aeroskobing'],
    ['Straße', 'strasse'],
    ['  Springfield,   IL ', 'springfield il'],
    ["Xi'an", 'xi an'],
    ['Łódź', 'lodz'],
  ])('%s folds to %s', (input, folded) => {
    expect(foldName(input)).toBe(folded);
  });
});
```

`apps/web/src/lib/places/build.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { buildPlacesFile, latinAlternates, parseAdmin1, parseCities, parseCountries, serializePlaces } from './build.ts';

const row = (fields: Record<number, string>): string =>
  Array.from({ length: 19 }, (_, i) => fields[i] ?? '').join('\t');

const CITIES = [
  row({ 1: 'Mumbai', 3: 'Bombay,Bambai,मुंबई,BOM', 4: '19.07283', 5: '72.88261', 8: 'IN', 10: '16', 14: '12691836', 17: 'Asia/Kolkata' }),
  row({ 1: 'Springfield', 3: 'Springfild', 4: '39.80172', 5: '-89.64371', 8: 'US', 10: 'IL', 14: '114394', 17: 'America/Chicago' }),
  row({ 1: 'Nowhere', 4: '1', 5: '2', 8: 'US', 10: 'IL', 14: '20000', 17: '' }),
].join('\n');
const ADMIN1 = 'IN.16\tMaharashtra\tMaharashtra\t1264418\nUS.IL\tIllinois\tIllinois\t4896861\n';
const COUNTRIES = '#ISO\tISO3\n#comment\nIN\tIND\t356\tIN\tIndia\nUS\tUSA\t840\tUS\tUnited States\n';

describe('the GeoNames parsers', () => {
  it('read cities, skipping rows with no time zone', () => {
    const cities = parseCities(CITIES);
    expect(cities.map((c) => c.name)).toEqual(['Mumbai', 'Springfield']);
    expect(cities[1]).toMatchObject({ lat: 39.80172, lon: -89.64371, country: 'US', admin1: 'IL', population: 114394 });
  });

  it('read regions and countries', () => {
    expect(parseAdmin1(ADMIN1).get('US.IL')).toBe('Illinois');
    expect(parseCountries(COUNTRIES).get('IN')).toBe('India');
  });

  it('keep Latin alternates of large places only, folded and deduplicated', () => {
    const [mumbai, springfield] = parseCities(CITIES);
    expect(mumbai && latinAlternates(mumbai)).toBe('bombay|bambai|bom');
    expect(springfield && latinAlternates(springfield)).toBe('springfild');
  });
});

describe('buildPlacesFile', () => {
  it('builds tables sorted by population with zones and their local-mean-time end', () => {
    const file = buildPlacesFile({
      cities: parseCities(CITIES),
      admin1: parseAdmin1(ADMIN1),
      countries: parseCountries(COUNTRIES),
      lmtUntil: (zone) => (zone === 'Asia/Kolkata' ? -2_000_000_000_000 : null),
      meta: { source: 'GeoNames cities15000', license: 'CC BY 4.0', files: [], tz: 'test' },
    });
    expect(file.countries).toEqual([
      ['India', 'IN'],
      ['United States', 'US'],
    ]);
    expect(file.regions).toEqual([
      ['Maharashtra', '16'],
      ['Illinois', 'IL'],
    ]);
    expect(file.zones).toEqual([
      { id: 'Asia/Kolkata', lmtUntil: -2_000_000_000_000 },
      { id: 'America/Chicago', lmtUntil: null },
    ]);
    expect(file.places).toEqual([
      ['Mumbai', 0, 0, 190728, 728826, 0, 12691836, 'bombay|bambai|bom'],
      ['Springfield', 1, 1, 398017, -896437, 1, 114394, 'springfild'],
    ]);
  });

  it('serializes one place per line for readable diffs', () => {
    const text = serializePlaces({
      meta: { source: 's', license: 'l', files: [], tz: 't' },
      countries: [],
      regions: [],
      zones: [],
      places: [
        ['A', 0, 0, 1, 2, 0, 3, ''],
        ['B', 0, 0, 1, 2, 0, 3, ''],
      ],
    });
    expect(text.split('\n').filter((line) => line.startsWith('["'))).toHaveLength(2);
    expect(JSON.parse(text).places).toHaveLength(2);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/birth/zone-offset.test.ts src/lib/places`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write the code**

`apps/web/src/lib/birth/zone-offset.ts`:

```ts
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, format);
  }
  return format;
}

/** Seconds the zone's clocks were ahead of UTC at an instant (taken to the whole second). */
export function zoneOffsetSeconds(timeZone: string, utcMs: number): number {
  const ms = Math.floor(utcMs / 1000) * 1000;
  const parts = formatter(timeZone).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - ms) / 1000);
}

const FROM = Date.UTC(1700, 0, 1);

/**
 * When the zone first changed away from the offset tzdata gives it in 1700 (its local mean time), to the second;
 * null when the offset never changes (zones such as Etc/UTC).
 */
export function lmtUntil(timeZone: string): number | null {
  const base = zoneOffsetSeconds(timeZone, FROM);
  let before = FROM;
  for (let year = 1701; year <= 2100; year++) {
    const at = Date.UTC(year, 0, 1);
    if (zoneOffsetSeconds(timeZone, at) !== base) {
      let lo = before;
      let hi = at;
      while (hi - lo > 1000) {
        const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
        if (zoneOffsetSeconds(timeZone, mid) === base) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    before = at;
  }
  return null;
}
```

`apps/web/src/lib/places/fold.ts`:

```ts
const LETTERS: Readonly<Record<string, string>> = { ß: 'ss', æ: 'ae', ø: 'o', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', ı: 'i', þ: 'th' };

/** Lowercase, accents removed, and everything but letters and digits turned into single spaces. */
export function foldName(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[ßæøœłđðıþ]/g, (letter) => LETTERS[letter] ?? letter)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
```

`apps/web/src/lib/places/places-file.ts`:

```ts
export type PlacesMeta = {
  source: string;
  license: string;
  files: { file: string; sha256: string; retrieved: string }[];
  /** The tzdata version the local-mean-time ends came from. */
  tz: string;
};

/** name, region index (-1 none), country index, latitude x 1e4, longitude x 1e4, zone index, population, alternates. */
export type PlaceRow = [string, number, number, number, number, number, number, string];

export type PlacesFile = {
  meta: PlacesMeta;
  /** [name, ISO code] */
  countries: [string, string][];
  /** [name, GeoNames admin1 code] */
  regions: [string, string][];
  zones: { id: string; lmtUntil: number | null }[];
  /** Sorted by population, largest first. */
  places: PlaceRow[];
};
```

`apps/web/src/lib/places/build.ts`:

```ts
import { foldName } from './fold.ts';
import type { PlaceRow, PlacesFile, PlacesMeta } from './places-file.ts';

export type City = {
  name: string;
  alternates: string[];
  lat: number;
  lon: number;
  country: string;
  admin1: string;
  population: number;
  timeZone: string;
};

const ALTERNATES_MIN_POPULATION = 100_000;
const MAX_ALTERNATES = 12;

export function parseCities(text: string): City[] {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .flatMap((line) => {
      const f = line.split('\t');
      const timeZone = f[17] ?? '';
      if (timeZone === '') return [];
      return [
        {
          name: f[1] ?? '',
          alternates: (f[3] ?? '').split(',').filter((a) => a !== ''),
          lat: Number(f[4]),
          lon: Number(f[5]),
          country: f[8] ?? '',
          admin1: f[10] ?? '',
          population: Number(f[14] ?? 0),
          timeZone,
        },
      ];
    });
}

export function parseAdmin1(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split('\n')) {
    const [key, name] = line.split('\t');
    if (key && name) map.set(key, name);
  }
  return map;
}

export function parseCountries(text: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of text.split('\n')) {
    if (line.startsWith('#') || line.trim() === '') continue;
    const f = line.split('\t');
    if (f[0] && f[4]) map.set(f[0], f[4]);
  }
  return map;
}

/** Folded Latin-script alternate names of large places ("bombay" for Mumbai), joined by "|". */
export function latinAlternates(city: City): string {
  if (city.population < ALTERNATES_MIN_POPULATION) return '';
  const own = foldName(city.name);
  const kept: string[] = [];
  for (const alternate of city.alternates) {
    const folded = foldName(alternate);
    if (folded.length < 2 || folded.length > 40 || folded === own || /^\d+$/.test(folded)) continue;
    if (!/^[a-z0-9 ]+$/.test(folded) || kept.includes(folded)) continue;
    kept.push(folded);
    if (kept.length === MAX_ALTERNATES) break;
  }
  return kept.join('|');
}

export function buildPlacesFile(input: {
  cities: readonly City[];
  admin1: ReadonlyMap<string, string>;
  countries: ReadonlyMap<string, string>;
  lmtUntil: (timeZone: string) => number | null;
  meta: PlacesMeta;
}): PlacesFile {
  const countries: [string, string][] = [];
  const regions: [string, string][] = [];
  const zones: { id: string; lmtUntil: number | null }[] = [];
  const countryIndex = new Map<string, number>();
  const regionIndex = new Map<string, number>();
  const zoneIndex = new Map<string, number>();
  const sorted = [...input.cities].sort((a, b) => b.population - a.population || a.name.localeCompare(b.name));
  const places: PlaceRow[] = sorted.map((city) => {
    let country = countryIndex.get(city.country);
    if (country === undefined) {
      country = countries.push([input.countries.get(city.country) ?? city.country, city.country]) - 1;
      countryIndex.set(city.country, country);
    }
    const regionKey = `${city.country}.${city.admin1}`;
    const regionName = input.admin1.get(regionKey);
    let region = regionName ? regionIndex.get(regionKey) : -1;
    if (region === undefined && regionName) {
      region = regions.push([regionName, city.admin1]) - 1;
      regionIndex.set(regionKey, region);
    }
    let zone = zoneIndex.get(city.timeZone);
    if (zone === undefined) {
      zone = zones.push({ id: city.timeZone, lmtUntil: input.lmtUntil(city.timeZone) }) - 1;
      zoneIndex.set(city.timeZone, zone);
    }
    return [
      city.name,
      region ?? -1,
      country,
      Math.round(city.lat * 1e4),
      Math.round(city.lon * 1e4),
      zone,
      city.population,
      latinAlternates(city),
    ];
  });
  return { meta: input.meta, countries, regions, zones, places };
}

/** JSON with one place per line, so a GeoNames refresh shows as a readable diff. */
export function serializePlaces(file: PlacesFile): string {
  const head = JSON.stringify({ ...file, places: [] }).slice(0, -3);
  return `${head}[\n${file.places.map((row) => JSON.stringify(row)).join(',\n')}\n]}\n`;
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/birth/zone-offset.test.ts src/lib/places`
Expected: PASS. (`serializePlaces` slices off the trailing `[]}` of `"places":[]}`; the test parses the result to prove the shape.)

- [ ] **Step 5: The tool**

`tools/places/build-places.ts`:

```ts
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildPlacesFile, parseAdmin1, parseCities, parseCountries, serializePlaces } from '../../apps/web/src/lib/places/build.ts';
import { lmtUntil } from '../../apps/web/src/lib/birth/zone-offset.ts';

// usage: node tools/places/build-places.ts [--update-lock]
const CACHE = new URL('./.cache/', import.meta.url);
const LOCK = new URL('./sources.json', import.meta.url);
const OUT = new URL('../../apps/web/src/data/places.json', import.meta.url);
const SOURCES = [
  { file: 'cities15000.zip', url: 'https://download.geonames.org/export/dump/cities15000.zip' },
  { file: 'admin1CodesASCII.txt', url: 'https://download.geonames.org/export/dump/admin1CodesASCII.txt' },
  { file: 'countryInfo.txt', url: 'https://download.geonames.org/export/dump/countryInfo.txt' },
] as const;
type Lock = { file: string; sha256: string; retrieved: string }[];

const updateLock = process.argv.includes('--update-lock');
mkdirSync(CACHE, { recursive: true });
const lock: Lock = existsSync(LOCK) ? (JSON.parse(readFileSync(LOCK, 'utf8')) as Lock) : [];
const files: Lock = [];
for (const source of SOURCES) {
  const path = new URL(source.file, CACHE);
  const pinned = lock.find((entry) => entry.file === source.file);
  if (!existsSync(path)) {
    const response = await fetch(source.url);
    if (!response.ok) throw new Error(`${source.url}: HTTP ${response.status}`);
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
  const sha256 = createHash('sha256').update(readFileSync(path)).digest('hex');
  if (pinned && pinned.sha256 !== sha256 && !updateLock) {
    throw new Error(`${source.file} changed since ${pinned.retrieved}; rerun with --update-lock to accept the new dump`);
  }
  const retrieved = pinned?.sha256 === sha256 ? pinned.retrieved : new Date().toISOString().slice(0, 10);
  files.push({ file: source.file, sha256, retrieved });
}
if (updateLock || lock.length === 0) writeFileSync(LOCK, `${JSON.stringify(files, null, 2)}\n`);

const citiesText = execFileSync('unzip', ['-p', new URL('cities15000.zip', CACHE).pathname, 'cities15000.txt'], {
  maxBuffer: 128 * 1024 * 1024,
}).toString('utf8');
const file = buildPlacesFile({
  cities: parseCities(citiesText),
  admin1: parseAdmin1(readFileSync(new URL('admin1CodesASCII.txt', CACHE), 'utf8')),
  countries: parseCountries(readFileSync(new URL('countryInfo.txt', CACHE), 'utf8')),
  lmtUntil,
  meta: { source: 'GeoNames cities15000', license: 'CC BY 4.0, geonames.org', files, tz: process.versions.tz ?? 'unknown' },
});
writeFileSync(OUT, serializePlaces(file));
console.log(`wrote ${file.places.length} places, ${file.zones.length} zones (tzdata ${file.meta.tz})`);
```

Add `tools/places/.cache/` to `.gitignore`.

Run: `node tools/places/build-places.ts`
Expected: `wrote ~33000 places, ~400 zones (tzdata 2026a)`; `tools/places/sources.json` written; then `gzip -9 -c apps/web/src/data/places.json | wc -c` prints a size under 700,000 bytes. If it is over, lower `MAX_ALTERNATES` to 6 and rerun; report the size in the commit body.

- [ ] **Step 6: Credit GeoNames**

`THIRD_PARTY_NOTICES.md`, add a row: `| GeoNames cities15000, admin1 codes, country info | CC BY 4.0 (geonames.org) | Place search data in \`apps/web/src/data/places.json\`, generated by \`tools/places/build-places.ts\` from the dumps pinned in \`tools/places/sources.json\`; credited in the site footer |`

In `apps/web/src/components/SiteFooter.astro`, add after the Umami line: `<p>Place data from <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0).</p>`

- [ ] **Step 7: Lint, test, commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test`
Expected: pass.

```bash
git add .gitignore THIRD_PARTY_NOTICES.md tools/places apps/web/src/lib apps/web/src/data/places.json apps/web/src/components/SiteFooter.astro
git commit -m "feat(web): places from GeoNames with each zone's end of local mean time" -m "A pinned GeoNames dump becomes one compact file of about 33,000 places with region and country names, Latin alternate names for large cities, and for each time zone the instant tzdata says it left local mean time. Births before that instant are read in the birthplace's own mean time." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: Place search

**Files:**
- Create: `apps/web/src/lib/places/places.ts`, `apps/web/src/lib/places/places.test.ts`

**Interfaces:**
- Consumes: `PlacesFile` (Task 9), `foldName` (Task 9).
- Produces: `Place = { name: string; label: string; lat: number; lon: number; timeZone: string; lmtUntil: number | null; population: number }`; `PlaceIndex = { search(query: string, limit?: number): Place[] }`; `indexPlaces(file: PlacesFile): PlaceIndex`; `loadPlaces(url: string, fetcher?: typeof fetch): Promise<PlaceIndex>`.

- [ ] **Step 1: Write the failing test**

`apps/web/src/lib/places/places.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { PlacesFile } from './places-file.ts';
import { indexPlaces, loadPlaces } from './places.ts';

const FILE: PlacesFile = {
  meta: { source: 'test', license: 'test', files: [], tz: 'test' },
  countries: [
    ['France', 'FR'],
    ['United States', 'US'],
    ['India', 'IN'],
    ['Germany', 'DE'],
    ['Poland', 'PL'],
    ['Japan', 'JP'],
  ],
  regions: [
    ['Île-de-France', '11'],
    ['Texas', 'TX'],
    ['Illinois', 'IL'],
    ['Missouri', 'MO'],
    ['Maharashtra', '16'],
    ['Bavaria', '02'],
    ['California', 'CA'],
    ['Lesser Poland', '77'],
    ['Tokyo', '40'],
  ],
  zones: [
    { id: 'Europe/Paris', lmtUntil: null },
    { id: 'America/Chicago', lmtUntil: null },
    { id: 'Asia/Kolkata', lmtUntil: null },
    { id: 'Europe/Berlin', lmtUntil: null },
    { id: 'America/Los_Angeles', lmtUntil: Date.UTC(1883, 10, 18, 20) },
    { id: 'Europe/Warsaw', lmtUntil: null },
    { id: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) },
  ],
  places: [
    ['Tokyo', 8, 5, 356895, 1396917, 6, 8336599, 'edo'],
    ['Mumbai', 4, 2, 190728, 728826, 2, 12691836, 'bombay|bambai'],
    ['Paris', 0, 0, 488534, 23488, 0, 2138551, 'parigi'],
    ['Munich', 5, 3, 481374, 115755, 3, 1260391, 'munchen|muenchen'],
    ['San Francisco', 6, 1, 377749, -1224194, 4, 864816, ''],
    ['Kraków', 7, 4, 500614, 199366, 5, 755050, 'cracow'],
    ['Springfield', 3, 1, 372153, -932982, 1, 169176, ''],
    ['Springfield', 2, 1, 398017, -896437, 1, 114394, ''],
    ['Paris', 1, 1, 336609, -955555, 1, 24782, ''],
  ],
};

const index = indexPlaces(FILE);
const labels = (query: string): string[] => index.search(query).map((place) => place.label);

describe('place search', () => {
  it('ranks by population and labels with region and country', () => {
    expect(labels('par')).toEqual(['Paris, Île-de-France, France', 'Paris, Texas, United States']);
  });

  it('narrows by region or country words, codes included', () => {
    expect(labels('paris tx')[0]).toBe('Paris, Texas, United States');
    expect(labels('Springfield, IL')[0]).toBe('Springfield, Illinois, United States');
    expect(labels('springfield missouri')[0]).toBe('Springfield, Missouri, United States');
  });

  it('finds local and old spellings', () => {
    expect(labels('München')[0]).toBe('Munich, Bavaria, Germany');
    expect(labels('bombay')[0]).toBe('Mumbai, Maharashtra, India');
    expect(labels('krakow')[0]).toBe('Kraków, Lesser Poland, Poland');
  });

  it('matches a later word of the name', () => {
    expect(labels('francisco')).toEqual(['San Francisco, California, United States']);
  });

  it('leaves out a region that only repeats the name', () => {
    expect(labels('tokyo')).toEqual(['Tokyo, Japan']);
  });

  it('carries coordinates, zone and the end of local mean time', () => {
    expect(index.search('tokyo')[0]).toEqual({
      name: 'Tokyo',
      label: 'Tokyo, Japan',
      lat: 35.6895,
      lon: 139.6917,
      timeZone: 'Asia/Tokyo',
      lmtUntil: Date.UTC(1887, 11, 31, 15),
      population: 8336599,
    });
  });

  it('returns nothing for an empty or unmatched query', () => {
    expect(index.search('  ')).toEqual([]);
    expect(index.search('zzzz')).toEqual([]);
  });

  it('caps the list', () => {
    expect(index.search('s', 2)).toHaveLength(2);
  });
});

describe('loadPlaces', () => {
  it('fetches and indexes the file', async () => {
    const fetcher = (async () => new Response(JSON.stringify(FILE))) as typeof fetch;
    const loaded = await loadPlaces('/places.json', fetcher);
    expect(loaded.search('mumbai')).toHaveLength(1);
  });

  it('says plainly when the file did not load', async () => {
    const fetcher = (async () => new Response('', { status: 503 })) as typeof fetch;
    await expect(loadPlaces('/places.json', fetcher)).rejects.toThrow('places did not load (HTTP 503)');
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/places/places.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the search**

`apps/web/src/lib/places/places.ts`:

```ts
import { foldName } from './fold.ts';
import type { PlacesFile } from './places-file.ts';

export type Place = {
  name: string;
  label: string;
  lat: number;
  lon: number;
  timeZone: string;
  lmtUntil: number | null;
  population: number;
};
export type PlaceIndex = { search(query: string, limit?: number): Place[] };

type Entry = { place: Place; names: string[]; context: string[] };

function labelOf(name: string, region: string | undefined, country: string): string {
  const parts = [name];
  if (region && foldName(region) !== foldName(name)) parts.push(region);
  parts.push(country);
  return parts.join(', ');
}

function entries(file: PlacesFile): Entry[] {
  return file.places.map(([name, region, country, latE4, lonE4, zone, population, alternates]) => {
    const [regionName, regionCode] = region >= 0 ? (file.regions[region] ?? ['', '']) : ['', ''];
    const [countryName, countryCode] = file.countries[country] ?? ['', ''];
    const zoneEntry = file.zones[zone] ?? { id: 'Etc/UTC', lmtUntil: null };
    return {
      place: {
        name,
        label: labelOf(name, regionName || undefined, countryName),
        lat: latE4 / 1e4,
        lon: lonE4 / 1e4,
        timeZone: zoneEntry.id,
        lmtUntil: zoneEntry.lmtUntil,
        population,
      },
      names: [foldName(name), ...(alternates ? alternates.split('|') : [])],
      context: foldName(`${regionName} ${regionCode} ${countryName} ${countryCode}`).split(' ').filter(Boolean),
    };
  });
}

/** 0: exact name, 1: name starts with the query, 2: name start plus region or country words, 3: a later word. */
function tier(entry: Entry, query: string, tokens: readonly string[]): number | null {
  if (entry.names.some((name) => name === query)) return 0;
  if (entry.names.some((name) => name.startsWith(query))) return 1;
  for (let k = tokens.length - 1; k >= 1; k--) {
    const head = tokens.slice(0, k).join(' ');
    const rest = tokens.slice(k);
    if (
      entry.names.some((name) => name.startsWith(head)) &&
      rest.every((token) => entry.context.some((word) => word.startsWith(token)))
    ) {
      return 2;
    }
  }
  if (entry.names.some((name) => name.split(' ').some((word) => word.startsWith(query)))) return 3;
  return null;
}

export function indexPlaces(file: PlacesFile): PlaceIndex {
  const all = entries(file);
  return {
    search(query, limit = 8) {
      const folded = foldName(query);
      if (folded === '') return [];
      const tokens = folded.split(' ');
      const hits: { tier: number; place: Place }[] = [];
      for (const entry of all) {
        const t = tier(entry, folded, tokens);
        if (t !== null) hits.push({ tier: t, place: entry.place });
      }
      return hits
        .sort((a, b) => a.tier - b.tier)
        .slice(0, limit)
        .map((hit) => hit.place);
    },
  };
}

export async function loadPlaces(url: string, fetcher: typeof fetch = fetch): Promise<PlaceIndex> {
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`places did not load (HTTP ${response.status})`);
  return indexPlaces((await response.json()) as PlacesFile);
}
```

(`Array.prototype.sort` is stable, so equal tiers keep the file's population order.)

- [ ] **Step 4: Run it to see it pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/places/places.test.ts`
Expected: PASS.

- [ ] **Step 5: Check speed on the real file**

Add a test to `places.test.ts`:

```ts
import { readFileSync } from 'node:fs';

describe('the real places file', () => {
  const real = indexPlaces(JSON.parse(readFileSync(new URL('../../data/places.json', import.meta.url), 'utf8')));

  it('finds the big cities by their names', () => {
    expect(real.search('tokyo')[0]?.label).toBe('Tokyo, Japan');
    expect(real.search('bombay')[0]?.name).toBe('Mumbai');
    expect(real.search('münchen')[0]?.name).toBe('Munich');
  });

  it('answers a keystroke in under 30 ms', () => {
    const t0 = performance.now();
    for (const query of ['s', 'sa', 'san', 'san f', 'san fr']) real.search(query);
    expect((performance.now() - t0) / 5).toBeLessThan(30);
  });
});
```

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/places/places.test.ts`
Expected: PASS. If `real.search('tokyo')[0]?.label` differs because GeoNames names the region differently, print the actual label and pin it; the point is that Tokyo ranks first.

- [ ] **Step 6: Lint, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/places
git commit -m "feat(web): place search with region and country words, codes and old spellings" -m "Every query word after the name may match the region, its code (Texas or TX), the country or its code; large cities also answer to Latin alternate names such as Bombay and Muenchen. Results rank by how well the name matched, then by population." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: Birth details to a UTC instant or window

**Files:**
- Create: `apps/web/src/lib/birth/resolve.ts`, `apps/web/src/lib/birth/resolve.test.ts`

**Interfaces:**
- Consumes: `zoneOffsetSeconds` (Task 9), `Place` (Task 10), `BirthInput` type from `@yuhd/engine` (type-only import).
- Produces:
  - `DayPart = 'night' | 'morning' | 'afternoon' | 'evening'`
  - `TimeMode = { kind: 'exact'; time: string } | { kind: 'rough'; time: string; widthMinutes: 15 | 60 | 180 } | { kind: 'part'; part: DayPart } | { kind: 'unknown' }`
  - `BirthPlace = Pick<Place, 'name' | 'label' | 'lat' | 'lon' | 'timeZone' | 'lmtUntil'>`
  - `BirthDetails = { place: BirthPlace; date: string; time: TimeMode; fold: 'earlier' | 'later' | null }`
  - `Reading = { utcMs: number; offsetSeconds: number; basis: 'zone' | 'local-mean-time' }`
  - `Resolved = { status: 'ok'; time: BirthInput['time']; start: Reading; end: Reading } | { status: 'ambiguous'; earlier: Reading; later: Reading } | { status: 'skipped'; suggestion: string } | { status: 'invalid'; reason: InvalidReason }`, `InvalidReason = 'date' | 'time' | 'too-early' | 'future' | 'date-skipped'`
  - `resolveBirth(details: BirthDetails, nowMs?: number): Resolved`, `readWallTime(wall: Wall, place: BirthPlace): Reading[]`, `localMeanOffsetSeconds(lon: number): number`, `EARLIEST_DATE = '1800-01-01'`, `Wall = { year; month; day; hour; minute }`.

- [ ] **Step 1: Write the failing test**

`apps/web/src/lib/birth/resolve.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { type BirthDetails, type BirthPlace, resolveBirth, type TimeMode } from './resolve.ts';

const TOKYO: BirthPlace = { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.6895, lon: 139.6917, timeZone: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) };
const LA: BirthPlace = { name: 'Los Angeles', label: 'Los Angeles, California, United States', lat: 34.0522, lon: -118.2437, timeZone: 'America/Los_Angeles', lmtUntil: Date.UTC(1883, 10, 18, 20) };
const SACRAMENTO: BirthPlace = { ...LA, name: 'Sacramento', label: 'Sacramento, California, United States', lat: 38.5816, lon: -121.4944 };
const APIA: BirthPlace = { name: 'Apia', label: 'Apia, Samoa', lat: -13.8333, lon: -171.7667, timeZone: 'Pacific/Apia', lmtUntil: null };
const NOW = Date.UTC(2026, 11, 18, 3, 0);

const birth = (place: BirthPlace, date: string, time: TimeMode, fold: BirthDetails['fold'] = null): BirthDetails => ({ place, date, time, fold });
const iso = (ms: number): string => new Date(ms).toISOString().replace('.000Z', 'Z');

describe('resolveBirth, exact times', () => {
  it('reads a standard time', () => {
    const r = resolveBirth(birth(TOKYO, '1990-12-30', { kind: 'exact', time: '22:49' }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: true, utc: '1990-12-30T13:49:00Z' } });
    expect(r.status === 'ok' && r.start).toEqual({ utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' });
  });

  it('asks which one when clocks fell back, and honors the answer', () => {
    const asked = resolveBirth(birth(LA, '2021-11-07', { kind: 'exact', time: '01:30' }), NOW);
    expect(asked).toEqual({
      status: 'ambiguous',
      earlier: { utcMs: Date.UTC(2021, 10, 7, 8, 30), offsetSeconds: -25200, basis: 'zone' },
      later: { utcMs: Date.UTC(2021, 10, 7, 9, 30), offsetSeconds: -28800, basis: 'zone' },
    });
    const later = resolveBirth(birth(LA, '2021-11-07', { kind: 'exact', time: '01:30' }, 'later'), NOW);
    expect(later).toMatchObject({ status: 'ok', time: { known: true, utc: '2021-11-07T09:30:00Z' } });
  });

  it('suggests the time after a spring-forward gap', () => {
    expect(resolveBirth(birth(LA, '2021-03-14', { kind: 'exact', time: '02:30' }), NOW)).toEqual({
      status: 'skipped',
      suggestion: '03:00',
    });
  });

  it('says a whole skipped date was skipped (Samoa, 2011-12-30)', () => {
    expect(resolveBirth(birth(APIA, '2011-12-30', { kind: 'exact', time: '12:00' }), NOW)).toEqual({ status: 'invalid', reason: 'date-skipped' });
    expect(resolveBirth(birth(APIA, '2011-12-30', { kind: 'unknown' }), NOW)).toEqual({ status: 'invalid', reason: 'date-skipped' });
  });

  it("uses the birthplace's local mean time before its zone adopted standard time", () => {
    const r = resolveBirth(birth(SACRAMENTO, '1850-06-01', { kind: 'exact', time: '12:00' }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: true, utc: '1850-06-01T20:05:59Z' } });
    expect(r.status === 'ok' && r.start.basis).toBe('local-mean-time');
    expect(r.status === 'ok' && r.start.offsetSeconds).toBe(-29159);
  });
});

describe('resolveBirth, windows', () => {
  it('turns a rough time into a window', () => {
    const r = resolveBirth(birth(TOKYO, '1990-12-30', { kind: 'rough', time: '14:00', widthMinutes: 60 }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: false, windowStartUtc: '1990-12-30T04:00:00Z', windowEndUtc: '1990-12-30T06:00:00Z' } });
  });

  it('reads each end of a window in its own offset across a DST change', () => {
    const r = resolveBirth(birth(LA, '2021-03-14', { kind: 'rough', time: '02:00', widthMinutes: 60 }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: false, windowStartUtc: '2021-03-14T09:00:00Z', windowEndUtc: '2021-03-14T10:00:00Z' } });
    expect(r.status === 'ok' && [r.start.offsetSeconds, r.end.offsetSeconds]).toEqual([-28800, -25200]);
  });

  it('turns a part of the day into a window', () => {
    const r = resolveBirth(birth(TOKYO, '1990-12-30', { kind: 'part', part: 'evening' }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: false, windowStartUtc: '1990-12-30T09:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' } });
  });

  it('gives an unknown time the whole local day, 25 h or 23 h on DST days', () => {
    const fall = resolveBirth(birth(LA, '2021-11-07', { kind: 'unknown' }), NOW);
    expect(fall).toMatchObject({ time: { windowStartUtc: '2021-11-07T07:00:00Z', windowEndUtc: '2021-11-08T08:00:00Z' } });
    const spring = resolveBirth(birth(LA, '2021-03-14', { kind: 'unknown' }), NOW);
    expect(spring).toMatchObject({ time: { windowStartUtc: '2021-03-14T08:00:00Z', windowEndUtc: '2021-03-15T07:00:00Z' } });
  });

  it('ends a window for today at now', () => {
    const r = resolveBirth(birth(TOKYO, '2026-12-18', { kind: 'unknown' }), NOW);
    expect(r).toMatchObject({ status: 'ok', time: { known: false, windowStartUtc: '2026-12-17T15:00:00Z', windowEndUtc: iso(NOW) } });
  });
});

describe('resolveBirth, rejections', () => {
  it.each([
    [birth(TOKYO, '1799-12-31', { kind: 'unknown' }), 'too-early'],
    [birth(TOKYO, '2026-02-30', { kind: 'unknown' }), 'date'],
    [birth(TOKYO, '1990-13-01', { kind: 'unknown' }), 'date'],
    [birth(TOKYO, '1990-12-30', { kind: 'exact', time: '24:10' }), 'time'],
    [birth(TOKYO, '1990-12-30', { kind: 'exact', time: '' }), 'time'],
    [birth(TOKYO, '2026-12-19', { kind: 'exact', time: '09:00' }), 'future'],
    [birth(TOKYO, '2027-01-01', { kind: 'unknown' }), 'future'],
  ] as const)('%#: %s', (details, reason) => {
    expect(resolveBirth(details, NOW)).toEqual({ status: 'invalid', reason });
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/birth/resolve.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the resolver**

`apps/web/src/lib/birth/resolve.ts`:

```ts
import type { BirthInput } from '@yuhd/engine';
import type { Place } from '../places/places.ts';
import { zoneOffsetSeconds } from './zone-offset.ts';

export type DayPart = 'night' | 'morning' | 'afternoon' | 'evening';
export type TimeMode =
  | { kind: 'exact'; time: string }
  | { kind: 'rough'; time: string; widthMinutes: 15 | 60 | 180 }
  | { kind: 'part'; part: DayPart }
  | { kind: 'unknown' };
export type BirthPlace = Pick<Place, 'name' | 'label' | 'lat' | 'lon' | 'timeZone' | 'lmtUntil'>;
export type BirthDetails = { place: BirthPlace; date: string; time: TimeMode; fold: 'earlier' | 'later' | null };
export type Reading = { utcMs: number; offsetSeconds: number; basis: 'zone' | 'local-mean-time' };
export type InvalidReason = 'date' | 'time' | 'too-early' | 'future' | 'date-skipped';
export type Resolved =
  | { status: 'ok'; time: BirthInput['time']; start: Reading; end: Reading }
  | { status: 'ambiguous'; earlier: Reading; later: Reading }
  | { status: 'skipped'; suggestion: string }
  | { status: 'invalid'; reason: InvalidReason };
export type Wall = { year: number; month: number; day: number; hour: number; minute: number };

export const EARLIEST_DATE = '1800-01-01';
const DAY_PARTS: Readonly<Record<DayPart, readonly [number, number]>> = {
  night: [0, 6],
  morning: [6, 12],
  afternoon: [12, 18],
  evening: [18, 24],
};
const MINUTE = 60_000;
const DAY = 86_400_000;

const wallMs = (w: Wall): number => Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
function wallAt(ms: number): Wall {
  const d = new Date(ms);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}
const iso = (ms: number): string => new Date(ms).toISOString().replace('.000Z', 'Z');
const pad = (n: number): string => String(n).padStart(2, '0');

export function localMeanOffsetSeconds(lon: number): number {
  return Math.round((lon / 15) * 3600);
}

/** Every instant a local wall-clock time names at the place, earliest first: none in a gap, two in a fold. */
export function readWallTime(wall: Wall, place: BirthPlace): Reading[] {
  const local = wallMs(wall);
  const readings: Reading[] = [];
  if (place.lmtUntil !== null) {
    const offsetSeconds = localMeanOffsetSeconds(place.lon);
    const utcMs = local - offsetSeconds * 1000;
    if (utcMs < place.lmtUntil) readings.push({ utcMs, offsetSeconds, basis: 'local-mean-time' });
  }
  const offsets = new Set([-DAY, 0, DAY].map((shift) => zoneOffsetSeconds(place.timeZone, local + shift)));
  for (const offsetSeconds of offsets) {
    const utcMs = local - offsetSeconds * 1000;
    if (place.lmtUntil !== null && utcMs < place.lmtUntil) continue;
    if (zoneOffsetSeconds(place.timeZone, utcMs) === offsetSeconds) readings.push({ utcMs, offsetSeconds, basis: 'zone' });
  }
  const unique = new Map(readings.map((r) => [r.utcMs, r]));
  return [...unique.values()].sort((a, b) => a.utcMs - b.utcMs);
}

function parseDate(text: string): Pick<Wall, 'year' | 'month' | 'day'> | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day ? { year, month, day } : null;
}

function parseClock(text: string): Pick<Wall, 'hour' | 'minute'> | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text);
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

/** A window edge in a gap is read with the offset that widens the window, never narrows it. */
function edge(wall: Wall, place: BirthPlace, which: 'start' | 'end'): Reading {
  const readings = readWallTime(wall, place);
  const found = which === 'start' ? readings[0] : readings[readings.length - 1];
  if (found) return found;
  const local = wallMs(wall);
  const instants = [-DAY, DAY].map((shift) => local - zoneOffsetSeconds(place.timeZone, local + shift) * 1000);
  const utcMs = which === 'start' ? Math.min(...instants) : Math.max(...instants);
  return { utcMs, offsetSeconds: zoneOffsetSeconds(place.timeZone, utcMs), basis: 'zone' };
}

function dateWasSkipped(date: Pick<Wall, 'year' | 'month' | 'day'>, place: BirthPlace): boolean {
  return [0, 6, 12, 18].every((hour) => readWallTime({ ...date, hour, minute: 0 }, place).length === 0);
}

function skipped(wall: Wall, place: BirthPlace): Resolved {
  const local = wallMs(wall);
  for (let step = 15; step <= 26 * 60; step += 15) {
    const later = wallAt(local + step * MINUTE);
    if (readWallTime(later, place).length === 0) continue;
    if (later.day !== wall.day || later.month !== wall.month || later.year !== wall.year) {
      return { status: 'invalid', reason: 'date-skipped' };
    }
    return { status: 'skipped', suggestion: `${pad(later.hour)}:${pad(later.minute)}` };
  }
  return { status: 'invalid', reason: 'date-skipped' };
}

function windowBetween(startWall: Wall, endWall: Wall, place: BirthPlace, nowMs: number): Resolved {
  const start = edge(startWall, place, 'start');
  const latest = edge(endWall, place, 'end');
  const nowFloor = Math.floor(nowMs / MINUTE) * MINUTE;
  const end = latest.utcMs > nowFloor ? { ...latest, utcMs: nowFloor } : latest;
  if (start.utcMs >= end.utcMs) return { status: 'invalid', reason: 'future' };
  return {
    status: 'ok',
    time: { known: false, windowStartUtc: iso(start.utcMs), windowEndUtc: iso(end.utcMs) },
    start,
    end,
  };
}

export function resolveBirth(details: BirthDetails, nowMs: number = Date.now()): Resolved {
  const date = parseDate(details.date);
  if (!date) return { status: 'invalid', reason: 'date' };
  if (details.date < EARLIEST_DATE) return { status: 'invalid', reason: 'too-early' };
  const { place, time } = details;
  if (time.kind === 'exact' || time.kind === 'rough') {
    const clock = parseClock(time.time);
    if (!clock) return { status: 'invalid', reason: 'time' };
    const wall: Wall = { ...date, ...clock };
    if (time.kind === 'rough') {
      const center = wallMs(wall);
      const width = time.widthMinutes * MINUTE;
      return windowBetween(wallAt(center - width), wallAt(center + width), place, nowMs);
    }
    const readings = readWallTime(wall, place);
    if (readings.length === 0) return dateWasSkipped(date, place) ? { status: 'invalid', reason: 'date-skipped' } : skipped(wall, place);
    const [earlier, later] = readings;
    const chosen = readings.length === 1 ? earlier : details.fold === 'earlier' ? earlier : details.fold === 'later' ? later : undefined;
    if (!chosen) {
      return earlier && later ? { status: 'ambiguous', earlier, later } : { status: 'invalid', reason: 'time' };
    }
    if (chosen.utcMs > nowMs) return { status: 'invalid', reason: 'future' };
    return { status: 'ok', time: { known: true, utc: iso(chosen.utcMs) }, start: chosen, end: chosen };
  }
  if (dateWasSkipped(date, place)) return { status: 'invalid', reason: 'date-skipped' };
  const [fromHour, toHour] = time.kind === 'part' ? DAY_PARTS[time.part] : [0, 24];
  const startWall: Wall = { ...date, hour: fromHour, minute: 0 };
  const endWall = wallAt(wallMs({ ...date, hour: 0, minute: 0 }) + toHour * 3_600_000);
  return windowBetween(startWall, endWall, place, nowMs);
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/birth/resolve.test.ts`
Expected: PASS. The LA gap test expects `03:00`: at 02:45 the wall time is still in the gap (02:00–03:00), and 03:00 is the first time the clocks showed. If ICU's data differs from tzdata 2026a on a case, the failure names the exact instant: report it rather than changing the expectation.

- [ ] **Step 5: Lint, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/birth
git commit -m "feat(web): read birth details as a UTC instant or window, honest about clock changes" -m "An exact time in a fall-back hour asks which of the two it was; one in a spring-forward gap gets a suggestion; a date the clocks skipped (Samoa, 2011-12-30) is refused. Births before a zone adopted standard time use the birthplace's own mean time. Rough and unknown times become windows whose ends are each read in their own offset, widening rather than narrowing at a gap." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 12: The confirmation sentence

**Files:**
- Create: `apps/web/src/lib/birth/confirm.ts`, `apps/web/src/lib/birth/confirm.test.ts`

**Interfaces:**
- Consumes: `BirthDetails`, `Resolved`, `Reading`, `BirthPlace` (Task 11).
- Produces: `formatOffset(seconds: number): string`; `zoneName(timeZone: string, utcMs: number): string | null`; `clockText(hhmm: string): string`; `confirmationSentence(details: BirthDetails, resolved: Extract<Resolved, { status: 'ok' }>): string`.

**Ruling for the reviewer:** the spec's examples use short zone names ("PDT", "JST"). `Intl` gives short names in English only for a few US zones and "GMT+9" elsewhere, so the sentence uses the long names ("Japan Standard Time"), which exist for every zone, and omits a name when `Intl` only has a GMT form.

- [ ] **Step 1: Write the failing test**

`apps/web/src/lib/birth/confirm.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { clockText, confirmationSentence, formatOffset } from './confirm.ts';
import { type BirthDetails, type BirthPlace, resolveBirth, type Resolved } from './resolve.ts';

const TOKYO: BirthPlace = { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.6895, lon: 139.6917, timeZone: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) };
const LA: BirthPlace = { name: 'Los Angeles', label: 'Los Angeles, California, United States', lat: 34.0522, lon: -118.2437, timeZone: 'America/Los_Angeles', lmtUntil: Date.UTC(1883, 10, 18, 20) };
const SACRAMENTO: BirthPlace = { ...LA, name: 'Sacramento', lon: -121.4944 };
const NOW = Date.UTC(2026, 11, 18);

function sentence(details: BirthDetails): string {
  const resolved = resolveBirth(details, NOW);
  if (resolved.status !== 'ok') throw new Error(`not ok: ${JSON.stringify(resolved)}`);
  return confirmationSentence(details, resolved as Extract<Resolved, { status: 'ok' }>);
}

describe('formatOffset', () => {
  it.each([
    [0, 'UTC'],
    [32400, 'UTC+9'],
    [-25200, 'UTC−7'],
    [19800, 'UTC+5:30'],
    [-29159, 'UTC−8:05:59'],
    [1172, 'UTC+0:19:32'],
  ])('%i is %s', (seconds, text) => {
    expect(formatOffset(seconds)).toBe(text);
  });
});

describe('clockText', () => {
  it.each([
    ['00:00', '12:00 AM'],
    ['07:12', '7:12 AM'],
    ['12:00', '12:00 PM'],
    ['19:12', '7:12 PM'],
  ])('%s is %s', (hhmm, text) => {
    expect(clockText(hhmm)).toBe(text);
  });
});

describe('confirmationSentence', () => {
  it('reads an exact time with its offset and zone name', () => {
    expect(sentence({ place: TOKYO, date: '1990-12-30', time: { kind: 'exact', time: '22:49' }, fold: null })).toBe(
      '10:49 PM, read as UTC+9 (Japan Standard Time).',
    );
  });

  it("names the birthplace's local mean time", () => {
    expect(sentence({ place: SACRAMENTO, date: '1850-06-01', time: { kind: 'exact', time: '12:00' }, fold: null })).toBe(
      "12:00 PM, read as Sacramento's local mean time, UTC−8:05:59.",
    );
  });

  it('says a rough time and its width', () => {
    expect(sentence({ place: TOKYO, date: '1990-12-30', time: { kind: 'rough', time: '14:00', widthMinutes: 60 }, fold: null })).toBe(
      'Around 2:00 PM, give or take an hour, read as UTC+9 (Japan Standard Time).',
    );
  });

  it('says both offsets when a window crosses a clock change', () => {
    expect(sentence({ place: LA, date: '2021-03-14', time: { kind: 'rough', time: '02:00', widthMinutes: 60 }, fold: null })).toBe(
      'Around 2:00 AM, give or take an hour, read as UTC−8 (Pacific Standard Time) at the start and UTC−7 (Pacific Daylight Time) at the end.',
    );
  });

  it('says a part of the day and an unknown time', () => {
    expect(sentence({ place: TOKYO, date: '1990-12-30', time: { kind: 'part', part: 'morning' }, fold: null })).toBe(
      'Sometime in the morning (6 AM to noon), read as UTC+9 (Japan Standard Time).',
    );
    expect(sentence({ place: TOKYO, date: '1990-12-30', time: { kind: 'unknown' }, fold: null })).toBe(
      'Time unknown, so the whole day, read as UTC+9 (Japan Standard Time).',
    );
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/birth/confirm.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the sentence**

`apps/web/src/lib/birth/confirm.ts`:

```ts
import type { BirthDetails, BirthPlace, DayPart, Reading, Resolved } from './resolve.ts';

const PARTS: Readonly<Record<DayPart, string>> = {
  night: 'at night (midnight to 6 AM)',
  morning: 'in the morning (6 AM to noon)',
  afternoon: 'in the afternoon (noon to 6 PM)',
  evening: 'in the evening (6 PM to midnight)',
};
const WIDTHS: Readonly<Record<15 | 60 | 180, string>> = { 15: '15 minutes', 60: 'an hour', 180: '3 hours' };

export function formatOffset(seconds: number): string {
  if (seconds === 0) return 'UTC';
  const sign = seconds < 0 ? '−' : '+';
  const abs = Math.abs(seconds);
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  const mm = minutes > 0 || secs > 0 ? `:${String(minutes).padStart(2, '0')}` : '';
  const ss = secs > 0 ? `:${String(secs).padStart(2, '0')}` : '';
  return `UTC${sign}${hours}${mm}${ss}`;
}

/** The zone's long English name at that instant, or null when Intl only knows a GMT form. */
export function zoneName(timeZone: string, utcMs: number): string | null {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'long' })
    .formatToParts(new Date(utcMs))
    .find((part) => part.type === 'timeZoneName')?.value;
  return name && !name.startsWith('GMT') ? name : null;
}

export function clockText(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

function offsetText(reading: Reading, place: BirthPlace): string {
  if (reading.basis === 'local-mean-time') return `${place.name}'s local mean time, ${formatOffset(reading.offsetSeconds)}`;
  const name = zoneName(place.timeZone, reading.utcMs);
  return `${formatOffset(reading.offsetSeconds)}${name ? ` (${name})` : ''}`;
}

function readAs(resolved: Extract<Resolved, { status: 'ok' }>, place: BirthPlace): string {
  const start = offsetText(resolved.start, place);
  const end = offsetText(resolved.end, place);
  return start === end ? `read as ${start}` : `read as ${start} at the start and ${end} at the end`;
}

export function confirmationSentence(details: BirthDetails, resolved: Extract<Resolved, { status: 'ok' }>): string {
  const reading = readAs(resolved, details.place);
  const time = details.time;
  switch (time.kind) {
    case 'exact':
      return `${clockText(time.time)}, ${reading}.`;
    case 'rough':
      return `Around ${clockText(time.time)}, give or take ${WIDTHS[time.widthMinutes]}, ${reading}.`;
    case 'part':
      return `Sometime ${PARTS[time.part]}, ${reading}.`;
    case 'unknown':
      return `Time unknown, so the whole day, ${reading}.`;
  }
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/birth/confirm.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/birth
git commit -m "feat(web): the confirmation sentence for how a birth time was read" -m "The visitor sees the offset and the zone's name for the date of birth, the birthplace's mean time when that applies, and both offsets when a window crosses a clock change, before anything is saved." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 13: The home form: place search, time modes, sex, name, confirmation

**Files:**
- Modify: `apps/web/src/pages/index.astro` (the form), `apps/web/src/styles/global.css`, `apps/web/src/scripts/home.ts`, `apps/web/vitest.config.ts`
- Create: `apps/web/src/scripts/birth-form.ts`, `apps/web/src/scripts/birth-form.browser.test.ts`

**Interfaces:**
- Consumes: `loadPlaces`, `PlaceIndex`, `Place` (Task 10); `resolveBirth`, `BirthDetails`, `Resolved`, `TimeMode` (Task 11); `confirmationSentence` (Task 12).
- Produces: `attachBirthForm(form: HTMLFormElement, options: { places: () => Promise<PlaceIndex>; now?: () => number }): void`; the form dispatches `yuhd:birth` with `detail: BirthConfirmed`; `BirthConfirmed = { details: BirthDetails; resolved: Extract<Resolved, { status: 'ok' }>; sex: 'female' | 'male' | null; label: string }`; `prefillBirthForm(form: HTMLFormElement, value: { details: BirthDetails; sex: 'female' | 'male' | null; label: string }): void` (Task 19 uses it).

Read `DESIGN.md` (Sentence Form, Quiet Link, Ember Pill, the One Ember Rule) and `.claude/skills/impeccable/reference/craft-floor.md` before editing the markup and CSS.

- [ ] **Step 1: Add the browser test project**

```bash
pnpm --filter @yuhd/web add -D -E @vitest/browser-playwright@5.1.2
```

In `apps/web/vitest.config.ts`, import `import { playwright } from '@vitest/browser-playwright';` and add a second project:

```ts
      {
        test: {
          name: 'browser',
          include: ['src/**/*.browser.test.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }, { browser: 'webkit' }],
          },
        },
      },
```

Install the browsers once: `pnpm --filter @yuhd/web exec playwright install chromium webkit`.

- [ ] **Step 2: Write the failing browser test**

`apps/web/src/scripts/birth-form.browser.test.ts`:

```ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PlacesFile } from '../lib/places/places-file.ts';
import { indexPlaces } from '../lib/places/places.ts';
import { attachBirthForm, type BirthConfirmed } from './birth-form.ts';

const FILE: PlacesFile = {
  meta: { source: 't', license: 't', files: [], tz: 't' },
  countries: [
    ['United States', 'US'],
    ['Japan', 'JP'],
  ],
  regions: [
    ['California', 'CA'],
    ['Illinois', 'IL'],
  ],
  zones: [
    { id: 'America/Los_Angeles', lmtUntil: Date.UTC(1883, 10, 18, 20) },
    { id: 'America/Chicago', lmtUntil: null },
    { id: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) },
  ],
  places: [
    ['Tokyo', -1, 1, 356895, 1396917, 2, 8336599, ''],
    ['Los Angeles', 0, 0, 340522, -1182437, 0, 3971883, ''],
    ['Springfield', 1, 0, 398017, -896437, 1, 114394, ''],
  ],
};

const FORM = `
<form data-form novalidate>
  <h2 data-form-title>Now read yours.</h2>
  <p class="sentence">
    <input id="born-date" name="date" type="date" />
    <input id="born-time" name="time" type="time" />
    <input id="born-place" name="place" type="text" role="combobox" aria-expanded="false" aria-controls="place-results" aria-autocomplete="list" />
  </p>
  <ul class="place-results" id="place-results" role="listbox" data-place-results hidden></ul>
  <fieldset class="time-mode">
    <label><input type="radio" name="mode" value="exact" checked /> exact</label>
    <label><input type="radio" name="mode" value="rough" /> roughly</label>
    <label><input type="radio" name="mode" value="unknown" /> I don't know</label>
  </fieldset>
  <p class="rough" data-rough hidden><select id="born-rough" name="rough">
    <option value="15">15</option><option value="60" selected>60</option><option value="180">180</option>
    <option value="night">night</option><option value="morning">morning</option>
    <option value="afternoon">afternoon</option><option value="evening">evening</option>
  </select></p>
  <fieldset class="sex">
    <label><input type="radio" name="sex" value="female" /> female</label>
    <label><input type="radio" name="sex" value="male" /> male</label>
    <label><input type="radio" name="sex" value="" checked /> skip</label>
  </fieldset>
  <p class="label-field"><input id="born-label" name="label" type="text" /></p>
  <div class="actions" data-form-actions><button class="go" type="submit" data-go>Read my sky</button></div>
  <div class="confirm" data-confirm hidden>
    <p data-confirm-text></p>
    <p data-fold hidden>
      <button type="button" data-fold-choice="earlier">The first time</button>
      <button type="button" data-fold-choice="later">The second time</button>
    </p>
    <div class="actions"><button type="button" data-confirm-yes>Looks right</button><button type="button" data-confirm-change>Change</button></div>
  </div>
  <p class="form-error" data-error role="alert"></p>
</form>`;

let form: HTMLFormElement;
let confirmed: BirthConfirmed[];

const $ = <T extends Element>(selector: string): T => {
  const element = form.querySelector<T>(selector);
  if (!element) throw new Error(`missing ${selector}`);
  return element;
};
const set = (selector: string, value: string): void => {
  const input = $<HTMLInputElement>(selector);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

async function choosePlace(query: string): Promise<void> {
  set('#born-place', query);
  await tick();
  await tick();
  const place = $<HTMLInputElement>('#born-place');
  place.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  place.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}

beforeEach(() => {
  document.body.innerHTML = FORM;
  form = document.querySelector('form') as HTMLFormElement;
  confirmed = [];
  form.addEventListener('yuhd:birth', (event) => confirmed.push((event as CustomEvent<BirthConfirmed>).detail));
  attachBirthForm(form, { places: async () => indexPlaces(FILE), now: () => Date.UTC(2026, 11, 18) });
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the birth form', () => {
  it('searches places as you type and picks one from the keyboard', async () => {
    await choosePlace('spring');
    expect($<HTMLInputElement>('#born-place').value).toBe('Springfield, Illinois, United States');
    expect($<HTMLElement>('[data-place-results]').hidden).toBe(true);
    expect($<HTMLInputElement>('#born-place').getAttribute('aria-expanded')).toBe('false');
  });

  it('shows how the time was read, and confirms with everything the profile needs', async () => {
    set('#born-date', '1990-12-30');
    set('#born-time', '22:49');
    await choosePlace('tok');
    $<HTMLInputElement>('input[name="sex"][value="female"]').click();
    set('#born-label', 'Me');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm]').hidden).toBe(false);
    expect($<HTMLElement>('[data-form-actions]').hidden).toBe(true);
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe('10:49 PM, read as UTC+9 (Japan Standard Time).');
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0]).toMatchObject({
      sex: 'female',
      label: 'Me',
      details: { date: '1990-12-30', time: { kind: 'exact', time: '22:49' }, place: { name: 'Tokyo', timeZone: 'Asia/Tokyo' } },
      resolved: { status: 'ok', time: { known: true, utc: '1990-12-30T13:49:00Z' } },
    });
  });

  it('asks which time when clocks fell back', async () => {
    set('#born-date', '2021-11-07');
    set('#born-time', '01:30');
    await choosePlace('los');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-fold]').hidden).toBe(false);
    expect($<HTMLButtonElement>('[data-confirm-yes]').hidden).toBe(true);
    $<HTMLButtonElement>('[data-fold-choice="later"]').click();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe('1:30 AM, read as UTC−8 (Pacific Standard Time).');
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect(confirmed[0]?.details.fold).toBe('later');
  });

  it('switches off the time for "I don\'t know" and reads the whole day', async () => {
    $<HTMLInputElement>('input[name="mode"][value="unknown"]').click();
    expect($<HTMLInputElement>('#born-time').disabled).toBe(true);
    set('#born-date', '1990-12-30');
    await choosePlace('tok');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe('Time unknown, so the whole day, read as UTC+9 (Japan Standard Time).');
  });

  it('reads a part of the day without a time', async () => {
    $<HTMLInputElement>('input[name="mode"][value="rough"]').click();
    expect($<HTMLElement>('[data-rough]').hidden).toBe(false);
    const rough = $<HTMLSelectElement>('#born-rough');
    rough.value = 'evening';
    rough.dispatchEvent(new Event('change', { bubbles: true }));
    expect($<HTMLInputElement>('#born-time').disabled).toBe(true);
    set('#born-date', '1990-12-30');
    await choosePlace('tok');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe('Sometime in the evening (6 PM to midnight), read as UTC+9 (Japan Standard Time).');
  });

  it('explains what is missing or wrong', async () => {
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe('Add the date you were born.');
    set('#born-date', '1990-12-30');
    set('#born-time', '10:00');
    set('#born-place', 'Tokyo');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe('Choose your birthplace from the list. Not listed? Pick the nearest town.');
    await choosePlace('los');
    set('#born-date', '2021-03-14');
    set('#born-time', '02:30');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe('The clocks in Los Angeles jumped past 2:30 AM that night. Did you mean 3:00 AM?');
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/scripts/birth-form.browser.test.ts`
Expected: FAIL, `./birth-form.ts` not found.

- [ ] **Step 4: Write the form behavior**

`apps/web/src/scripts/birth-form.ts`:

```ts
import { clockText, confirmationSentence } from '../lib/birth/confirm';
import { type BirthDetails, type DayPart, type InvalidReason, type Resolved, resolveBirth, type TimeMode } from '../lib/birth/resolve';
import type { Place, PlaceIndex } from '../lib/places/places';

export type Sex = 'female' | 'male';
export type BirthConfirmed = {
  details: BirthDetails;
  resolved: Extract<Resolved, { status: 'ok' }>;
  sex: Sex | null;
  label: string;
};

const DAY_PARTS: readonly string[] = ['night', 'morning', 'afternoon', 'evening'];
const INVALID: Readonly<Record<Exclude<InvalidReason, 'date-skipped'>, string>> = {
  date: "That date doesn't exist. Check the day and month.",
  time: 'Add the time, or choose "roughly" or "I don\'t know".',
  'too-early': 'Choose a date from 1800 on.',
  future: 'Choose a moment that has already happened.',
};

function must<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`birth form: missing ${selector}`);
  return element;
}

export function attachBirthForm(form: HTMLFormElement, options: { places: () => Promise<PlaceIndex>; now?: () => number }): void {
  const now = options.now ?? Date.now;
  const date = must<HTMLInputElement>(form, '#born-date');
  const time = must<HTMLInputElement>(form, '#born-time');
  const placeInput = must<HTMLInputElement>(form, '#born-place');
  const results = must<HTMLUListElement>(form, '[data-place-results]');
  const rough = must<HTMLElement>(form, '[data-rough]');
  const roughSelect = must<HTMLSelectElement>(form, '#born-rough');
  const labelInput = must<HTMLInputElement>(form, '#born-label');
  const formActions = must<HTMLElement>(form, '[data-form-actions]');
  const confirm = must<HTMLElement>(form, '[data-confirm]');
  const confirmText = must<HTMLElement>(form, '[data-confirm-text]');
  const fold = must<HTMLElement>(form, '[data-fold]');
  const yes = must<HTMLButtonElement>(form, '[data-confirm-yes]');
  const change = must<HTMLButtonElement>(form, '[data-confirm-change]');
  const error = must<HTMLElement>(form, '[data-error]');

  let index: PlaceIndex | null = null;
  let loading: Promise<PlaceIndex> | null = null;
  let shown: Place[] = [];
  let active = -1;
  let chosen: Place | null = null;
  let pending: { details: BirthDetails; sex: Sex | null; label: string } | null = null;
  let ready: BirthConfirmed | null = null;

  const mode = (): string => form.querySelector<HTMLInputElement>('input[name="mode"]:checked')?.value ?? 'exact';
  const sex = (): Sex | null => {
    const value = form.querySelector<HTMLInputElement>('input[name="sex"]:checked')?.value;
    return value === 'female' || value === 'male' ? value : null;
  };

  function syncTimeMode(): void {
    const m = mode();
    rough.hidden = m !== 'rough';
    time.disabled = m === 'unknown' || (m === 'rough' && DAY_PARTS.includes(roughSelect.value));
  }

  function closeResults(): void {
    results.hidden = true;
    results.replaceChildren();
    placeInput.setAttribute('aria-expanded', 'false');
    placeInput.removeAttribute('aria-activedescendant');
    active = -1;
  }

  function showResults(found: Place[]): void {
    shown = found;
    active = -1;
    results.replaceChildren(
      ...found.map((place, i) => {
        const li = document.createElement('li');
        li.id = `place-option-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        li.textContent = place.label;
        li.addEventListener('mousedown', (event) => {
          event.preventDefault();
          choose(place);
        });
        return li;
      }),
    );
    results.hidden = found.length === 0;
    placeInput.setAttribute('aria-expanded', String(found.length > 0));
  }

  function highlight(next: number): void {
    const items = [...results.children];
    active = Math.max(0, Math.min(items.length - 1, next));
    items.forEach((item, i) => item.setAttribute('aria-selected', String(i === active)));
    const current = items[active];
    if (current) placeInput.setAttribute('aria-activedescendant', current.id);
  }

  function choose(place: Place): void {
    chosen = place;
    placeInput.value = place.label;
    closeResults();
  }

  function message(text: string): void {
    results.hidden = false;
    results.replaceChildren(Object.assign(document.createElement('li'), { textContent: text, className: 'place-note' }));
  }

  placeInput.addEventListener('input', async () => {
    chosen = null;
    const query = placeInput.value;
    if (query.trim() === '') return closeResults();
    if (!index) {
      message('Loading places…');
      try {
        loading ??= options.places();
        index = await loading;
      } catch {
        loading = null;
        return message("Places didn't load. Check your connection and type again.");
      }
    }
    if (placeInput.value !== query) return;
    const found = index.search(query);
    if (found.length === 0) return message('No match. Not listed? Pick the nearest town.');
    showResults(found);
  });

  placeInput.addEventListener('keydown', (event) => {
    if (results.hidden || shown.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      highlight(active + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      highlight(active - 1);
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      const place = shown[active];
      if (place) choose(place);
    } else if (event.key === 'Escape') {
      closeResults();
    }
  });
  placeInput.addEventListener('blur', () => setTimeout(closeResults, 120));

  form.addEventListener('change', (event) => {
    if (event.target instanceof HTMLInputElement && event.target.name === 'mode') syncTimeMode();
    if (event.target === roughSelect) syncTimeMode();
  });

  function timeMode(): TimeMode {
    const m = mode();
    if (m === 'unknown') return { kind: 'unknown' };
    if (m === 'rough') {
      const value = roughSelect.value;
      if (DAY_PARTS.includes(value)) return { kind: 'part', part: value as DayPart };
      return { kind: 'rough', time: time.value, widthMinutes: Number(value) as 15 | 60 | 180 };
    }
    return { kind: 'exact', time: time.value };
  }

  function showConfirmation(resolved: Resolved): void {
    if (!pending) return;
    error.textContent = '';
    if (resolved.status === 'ambiguous') {
      confirmText.textContent = `${clockText(time.value)} happened twice that night in ${pending.details.place.name}, when the clocks went back. Which one was it?`;
      fold.hidden = false;
      yes.hidden = true;
    } else if (resolved.status === 'ok') {
      confirmText.textContent = confirmationSentence(pending.details, resolved);
      fold.hidden = true;
      yes.hidden = false;
      ready = { ...pending, resolved };
    }
    formActions.hidden = true;
    confirm.hidden = false;
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    ready = null;
    if (date.value === '') {
      error.textContent = 'Add the date you were born.';
      return;
    }
    if (!chosen) {
      error.textContent = 'Choose your birthplace from the list. Not listed? Pick the nearest town.';
      return;
    }
    const details: BirthDetails = {
      place: { name: chosen.name, label: chosen.label, lat: chosen.lat, lon: chosen.lon, timeZone: chosen.timeZone, lmtUntil: chosen.lmtUntil },
      date: date.value,
      time: timeMode(),
      fold: null,
    };
    const resolved = resolveBirth(details, now());
    if (resolved.status === 'invalid') {
      error.textContent =
        resolved.reason === 'date-skipped'
          ? `That date was skipped on the clocks in ${details.place.name}. Check the date.`
          : INVALID[resolved.reason];
      return;
    }
    if (resolved.status === 'skipped') {
      error.textContent = `The clocks in ${details.place.name} jumped past ${clockText(time.value)} that night. Did you mean ${clockText(resolved.suggestion)}?`;
      return;
    }
    pending = { details, sex: sex(), label: labelInput.value.trim() };
    showConfirmation(resolved);
  });

  form.querySelectorAll<HTMLButtonElement>('[data-fold-choice]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!pending) return;
      const choice = button.dataset['foldChoice'] === 'later' ? 'later' : 'earlier';
      pending = { ...pending, details: { ...pending.details, fold: choice } };
      showConfirmation(resolveBirth(pending.details, now()));
    });
  });

  yes.addEventListener('click', () => {
    if (!ready) return;
    confirm.hidden = true;
    formActions.hidden = false;
    form.dispatchEvent(new CustomEvent<BirthConfirmed>('yuhd:birth', { detail: ready, bubbles: true }));
  });

  change.addEventListener('click', () => {
    confirm.hidden = true;
    formActions.hidden = false;
    ready = null;
    pending = null;
    date.focus();
  });

  syncTimeMode();
}

/** Fills the form from a saved profile's birth details (editing). */
export function prefillBirthForm(
  form: HTMLFormElement,
  value: { details: BirthDetails; sex: Sex | null; label: string },
): void {
  const { details } = value;
  must<HTMLInputElement>(form, '#born-date').value = details.date;
  const time = details.time;
  const modeValue = time.kind === 'exact' ? 'exact' : time.kind === 'unknown' ? 'unknown' : 'rough';
  must<HTMLInputElement>(form, `input[name="mode"][value="${modeValue}"]`).checked = true;
  if (time.kind === 'exact' || time.kind === 'rough') must<HTMLInputElement>(form, '#born-time').value = time.time;
  if (time.kind === 'rough') must<HTMLSelectElement>(form, '#born-rough').value = String(time.widthMinutes);
  if (time.kind === 'part') must<HTMLSelectElement>(form, '#born-rough').value = time.part;
  const place = must<HTMLInputElement>(form, '#born-place');
  place.value = details.place.label;
  place.dataset['prefilled'] = JSON.stringify(details.place);
  must<HTMLInputElement>(form, `input[name="sex"][value="${value.sex ?? ''}"]`).checked = true;
  must<HTMLInputElement>(form, '#born-label').value = value.label;
  form.dispatchEvent(new Event('change', { bubbles: true }));
}
```

Then make a prefilled place count as chosen: in `attachBirthForm`, before `syncTimeMode();` at the end, add:

```ts
  form.addEventListener('yuhd:prefilled', () => {
    const saved = placeInput.dataset['prefilled'];
    if (saved) chosen = { ...(JSON.parse(saved) as BirthDetails['place']), population: 0 };
  });
```

and at the end of `prefillBirthForm` add `form.dispatchEvent(new Event('yuhd:prefilled'));`.

- [ ] **Step 5: Run the test to see it pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/scripts/birth-form.browser.test.ts`
Expected: PASS on chromium and webkit.

- [ ] **Step 6: The markup**

In `apps/web/src/pages/index.astro`, replace the form from `<p class="sentence">` through `<p class="stays">Your chart stays in this browser.</p>` with:

```astro
        <p class="sentence">
          <label for="born-date">I was born on</label>
          <input id="born-date" name="date" type="date" min="1800-01-01" max={today} required />
          <span class="break"></span>
          <label for="born-time">at</label>
          <input id="born-time" name="time" type="time" value="" />
          <label for="born-place">in</label>
          <input
            id="born-place"
            name="place"
            type="text"
            placeholder="city"
            autocomplete="off"
            spellcheck="false"
            required
            role="combobox"
            aria-autocomplete="list"
            aria-expanded="false"
            aria-controls="place-results"
          />
        </p>
        <ul class="place-results" id="place-results" role="listbox" aria-label="Places" data-place-results hidden></ul>
        <fieldset class="time-mode">
          <legend class="visually-hidden">How sure are you of the time?</legend>
          <label><input type="radio" name="mode" value="exact" checked /> exact</label>
          <label><input type="radio" name="mode" value="rough" /> roughly</label>
          <label><input type="radio" name="mode" value="unknown" /> I don't know</label>
        </fieldset>
        <p class="rough" data-rough hidden>
          <label class="visually-hidden" for="born-rough">How rough</label>
          <select id="born-rough" name="rough">
            <option value="15">give or take 15 minutes</option>
            <option value="60" selected>give or take an hour</option>
            <option value="180">give or take 3 hours</option>
            <option value="night">sometime at night (midnight to 6 AM)</option>
            <option value="morning">in the morning (6 AM to noon)</option>
            <option value="afternoon">in the afternoon (noon to 6 PM)</option>
            <option value="evening">in the evening (6 PM to midnight)</option>
          </select>
        </p>
        <fieldset class="sex">
          <legend>For BaZi luck pillars</legend>
          <label><input type="radio" name="sex" value="female" /> female</label>
          <label><input type="radio" name="sex" value="male" /> male</label>
          <label><input type="radio" name="sex" value="" checked /> skip</label>
          <p class="why">This only sets which way your BaZi luck pillars run. Skip it and we leave them out.</p>
        </fieldset>
        <p class="label-field">
          <label for="born-label">Name this sky</label>
          <input id="born-label" name="label" type="text" maxlength="60" placeholder="optional" autocomplete="off" />
        </p>
        <div class="actions" data-form-actions>
          <button class="go" type="submit" data-go>
            <span data-go-label>Read my sky</span>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 10h13M11 4.5 16.5 10 11 15.5"></path></svg>
          </button>
          <button class="back" type="button" data-back hidden>Back to tonight</button>
        </div>
        <div class="confirm" data-confirm hidden>
          <p class="confirm-text" data-confirm-text aria-live="polite"></p>
          <p class="fold" data-fold hidden>
            <button class="back" type="button" data-fold-choice="earlier">The first time</button>
            <button class="back" type="button" data-fold-choice="later">The second time</button>
          </p>
          <div class="actions">
            <button class="go" type="button" data-confirm-yes>
              <span>Looks right</span>
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 10h13M11 4.5 16.5 10 11 15.5"></path></svg>
            </button>
            <button class="back" type="button" data-confirm-change>Change</button>
          </div>
        </div>
        <p class="keep" data-keep-row hidden>
          <button class="back" type="button" data-keep>Keep this sky on this device</button>
        </p>
        <p class="keep" data-kept-row hidden>
          Kept in this browser only. <button class="back" type="button" data-forget>Forget it</button>
        </p>
        <p class="stays">Your chart stays in this browser.</p>
```

Remove the `<datalist id="cities">` line, the `import { CITIES } ...` line in the frontmatter, and the old `unknown` checkbox label. Add a script after the existing one:

```astro
<script>
  import { attachBirthForm } from '../scripts/birth-form';
  import { loadPlaces } from '../lib/places/places';
  import placesUrl from '../data/places.json?url';

  const form = document.querySelector<HTMLFormElement>('[data-form]');
  if (form) attachBirthForm(form, { places: () => loadPlaces(placesUrl) });
</script>
```

- [ ] **Step 7: The styles**

Replace the `.unknown` and `.unknown-box` rules in `global.css`, and change `.sentence input[name="place"] { width: 6.4em; }` to `width: 9.2em;`. Add:

```css
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.place-results {
  list-style: none;
  margin: 2px 0 6px;
  padding: 0 0 0 12px;
  border-left: 1px solid var(--ink-4);
  font-size: 18px;
  font-style: italic;
  color: var(--ink-2);
}

.place-results[hidden] {
  display: none;
}

.place-results li {
  padding: 3px 0;
  cursor: pointer;
}

.place-results li[aria-selected="true"],
.place-results li:hover {
  color: var(--ink);
  text-decoration: underline;
  text-decoration-color: var(--arc);
  text-underline-offset: 0.22em;
}

.place-results .place-note {
  cursor: default;
  color: var(--ink-3);
  text-decoration: none;
}

.time-mode,
.sex {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin: 6px 0 0;
  padding: 0;
  border: 0;
  font-size: 16px;
  color: var(--ink-3);
}

.time-mode label,
.sex label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.time-mode input,
.sex input {
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--arc);
}

.sex legend {
  float: left;
  margin-right: 4px;
  padding: 0;
}

.sex .why {
  flex-basis: 100%;
  font-size: 14px;
  font-style: italic;
}

.rough select {
  font: inherit;
  font-size: 17px;
  font-style: italic;
  color: var(--ink);
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--ink-3);
  border-radius: 0;
  padding: 0 2px 1px;
}

.rough select:focus-visible {
  outline: none;
  border-bottom-color: var(--arc);
}

.rough select option {
  background: var(--night-1);
  color: var(--ink);
}

.rough[hidden],
.confirm[hidden],
.fold[hidden] {
  display: none;
}

.label-field {
  margin-top: 6px;
  font-size: 16px;
  color: var(--ink-3);
}

.label-field input {
  font: inherit;
  font-style: italic;
  color: var(--ink);
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--ink-4);
  border-radius: 0;
  padding: 0 4px 1px;
  margin-left: 6px;
  width: 10em;
  caret-color: var(--arc);
}

.label-field input:focus-visible {
  outline: none;
  border-bottom-color: var(--arc);
}

.sentence input:disabled {
  opacity: 0.4;
}

.confirm {
  margin-top: 14px;
}

.confirm-text {
  font-size: 21px;
  font-style: italic;
  line-height: 1.4;
  color: var(--ink);
}

.fold {
  display: flex;
  gap: 18px;
  margin-top: 8px;
}
```

- [ ] **Step 8: Hand the confirmed birth to the sky**

In `apps/web/src/scripts/home.ts`:

1. Delete the whole `form.addEventListener('submit', ...)` handler; `birth-form.ts` owns submit now.
2. Add, where that handler was:

```ts
  form.addEventListener('yuhd:birth', (event) => {
    if (mode === 'rewinding') return;
    const { details, resolved } = (event as CustomEvent<BirthConfirmed>).detail;
    const at = new Date(Math.round((resolved.start.utcMs + resolved.end.utcMs) / 2));
    const place: Place = { name: details.place.name, lat: details.place.lat, lon: details.place.lon, timeZone: details.place.timeZone };
    scrub.value = '0';
    offset = 0;
    rewind(at, place, details.time.kind === 'exact').catch((e: unknown) => {
      mode = 'born';
      go.disabled = false;
      hero.classList.remove('is-rewinding');
      error.textContent = 'Something went wrong while turning the sky. Please try again.';
      console.error(e);
    });
  });
```

with `import type { BirthConfirmed } from './birth-form';` at the top.
3. In the layout selector `'h2, .sentence, .unknown, .actions > :not([hidden]), .keep:not([hidden]), .stays, .form-error'`, replace `.unknown` with `.place-results:not([hidden]), .time-mode, .rough:not([hidden]), .sex, .label-field, .confirm:not([hidden])`.
4. Leave `prefillFromKept` and the keep/forget buttons as they are; Task 19 replaces them.

- [ ] **Step 9: Look at it**

Run: `pnpm --filter @yuhd/web dev`, open `http://localhost:4321/` at 390 px and 1440 px wide. Check: the sentence reads naturally; results list under the sentence without overlapping text; only one Ember pill is visible at a time; the sky's arc and threads part around every new line (no line runs through a word); keyboard alone can fill and confirm the form; with `?still` nothing animates. Fix anything that fails before committing.

- [ ] **Step 10: Lint, test, commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test`
Expected: pass.

```bash
git add apps/web pnpm-lock.yaml
git commit -m "feat(web): the home form searches every place and reads exact, rough or unknown times" -m "The birthplace is chosen from about 33,000 places as you type, the time can be exact, roughly known or unknown, and sex is asked only for the direction of BaZi luck pillars. Before anything happens the form says how the time was read, and asks which one when clocks went back." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 4 **Status** to Complete.

---

## Stage 5: Profiles and storage

**Goal:** confirmed birth details become profiles kept in IndexedDB; `/profiles` lists, renames, deletes, exports and imports them and forgets everything; the site installs and opens offline.
**Success Criteria:** spec §6 holds end to end in Playwright (save, reload, export, import, forget, offline); storage that refuses still lets the visitor continue; Lighthouse and axe budgets pass.
**Tests:** `src/lib/storage/*.test.ts` (node, fake-indexeddb), `src/components/profiles/*.browser.test.ts`, `e2e/*.spec.ts`, Lighthouse CI.
**Status:** Not Started

### Task 14: The profile store

**Files:**
- Create: `apps/web/src/lib/storage/profiles.ts`, `apps/web/src/lib/storage/profiles.test.ts`

**Interfaces:**
- Consumes: `BirthDetails`, `Resolved` (Task 11); types `BirthInput`, `ChartEnvelope`, `ConventionsOverride` from `@yuhd/engine` (type-only).
- Produces:
  - `Sex = 'female' | 'male'`
  - `Profile = { id: string; label: string; createdAt: string; updatedAt: string; details: BirthDetails; sex: Sex | null; input: BirthInput; conventions: ConventionsOverride; envelope: ChartEnvelope | null }`
  - `Settings = { activeProfile: string | null; jyotishStyle: 'south' | 'north' }`
  - `ProfileStore = { readonly persistent: boolean; list(): Promise<Profile[]>; get(id): Promise<Profile | undefined>; put(profile): Promise<void>; putMany(profiles): Promise<void>; remove(id): Promise<void>; setting<K>(key: K): Promise<Settings[K] | undefined>; setSetting<K>(key: K, value: Settings[K]): Promise<void> }`
  - `DB_NAME = 'yuhd'`; `openProfileStore(): Promise<ProfileStore>`; `memoryProfileStore(): ProfileStore`; `newProfile(input): Profile`; `needsRecompute(profile, engineVersion): boolean`; `displayName(profile): string`.

- [ ] **Step 1: Add the dependencies**

```bash
pnpm --filter @yuhd/web add -E idb@8.0.4
pnpm --filter @yuhd/web add -D -E fake-indexeddb@6.2.9
```

- [ ] **Step 2: Write the failing test**

`apps/web/src/lib/storage/profiles.test.ts`:

```ts
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { displayName, memoryProfileStore, needsRecompute, newProfile, openProfileStore, type Profile } from './profiles.ts';

const DETAILS: BirthDetails = {
  place: { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.6895, lon: 139.6917, timeZone: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) },
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  fold: null,
};
const RESOLVED: Extract<Resolved, { status: 'ok' }> = {
  status: 'ok',
  time: { known: true, utc: '1990-12-30T13:49:00Z' },
  start: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
  end: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
};
const make = (label: string, at: string): Profile =>
  newProfile({ details: DETAILS, resolved: RESOLVED, sex: 'female', label, now: new Date(at) });

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('newProfile', () => {
  it('builds the engine input from the resolved time, the place and sex, with no chart yet', () => {
    const profile = make('Me', '2026-12-18T00:00:00Z');
    expect(profile).toMatchObject({
      label: 'Me',
      createdAt: '2026-12-18T00:00:00.000Z',
      sex: 'female',
      input: { time: { known: true, utc: '1990-12-30T13:49:00Z' }, lat: 35.6895, lon: 139.6917, sex: 'female' },
      conventions: {},
      envelope: null,
    });
    expect(profile.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('names an unlabeled profile by place and year', () => {
    expect(displayName(make('', '2026-12-18T00:00:00Z'))).toBe('Tokyo, 1990');
    expect(displayName(make('Mei', '2026-12-18T00:00:00Z'))).toBe('Mei');
  });
});

describe('needsRecompute', () => {
  it('is true without a chart or with a chart from another engine version', () => {
    const profile = make('Me', '2026-12-18T00:00:00Z');
    expect(needsRecompute(profile, '0.1.1')).toBe(true);
    const charted = { ...profile, envelope: { engine: { version: '0.1.0' } } } as unknown as Profile;
    expect(needsRecompute(charted, '0.1.1')).toBe(true);
    expect(needsRecompute(charted, '0.1.0')).toBe(false);
  });
});

describe.each([
  ['IndexedDB', () => openProfileStore()],
  ['memory', async () => memoryProfileStore()],
])('the %s store', (_name, open) => {
  it('keeps profiles in the order they were made', async () => {
    const store = await open();
    const second = make('B', '2026-12-18T02:00:00Z');
    const first = make('A', '2026-12-18T01:00:00Z');
    await store.put(second);
    await store.put(first);
    expect((await store.list()).map((p) => p.label)).toEqual(['A', 'B']);
    expect(await store.get(first.id)).toEqual(first);
    await store.remove(first.id);
    expect((await store.list()).map((p) => p.label)).toEqual(['B']);
  });

  it('writes several profiles all or nothing', async () => {
    const store = await open();
    const good = make('ok', '2026-12-18T01:00:00Z');
    const broken = { ...make('broken', '2026-12-18T02:00:00Z'), id: undefined } as unknown as Profile;
    await expect(store.putMany([good, broken])).rejects.toThrow();
    expect(await store.list()).toEqual([]);
  });

  it('keeps settings', async () => {
    const store = await open();
    expect(await store.setting('activeProfile')).toBeUndefined();
    await store.setSetting('activeProfile', 'abc');
    await store.setSetting('jyotishStyle', 'north');
    expect(await store.setting('activeProfile')).toBe('abc');
    expect(await store.setting('jyotishStyle')).toBe('north');
  });
});

describe('openProfileStore when the browser refuses storage', () => {
  it('falls back to a store that keeps nothing past this page, and says so', async () => {
    globalThis.indexedDB = {
      open: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    } as unknown as IDBFactory;
    const store = await openProfileStore();
    expect(store.persistent).toBe(false);
    await store.put(make('Me', '2026-12-18T00:00:00Z'));
    expect(await store.list()).toHaveLength(1);
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/profiles.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 4: Write the store**

`apps/web/src/lib/storage/profiles.ts`:

```ts
import type { BirthInput, ChartEnvelope, ConventionsOverride } from '@yuhd/engine';
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';

export type Sex = 'female' | 'male';
export type Profile = {
  id: string;
  label: string;
  createdAt: string;
  updatedAt: string;
  details: BirthDetails;
  sex: Sex | null;
  input: BirthInput;
  conventions: ConventionsOverride;
  envelope: ChartEnvelope | null;
};
export type Settings = { activeProfile: string | null; jyotishStyle: 'south' | 'north' };
export type ProfileStore = {
  /** False when the browser refused storage: profiles then last only as long as this page. */
  readonly persistent: boolean;
  list(): Promise<Profile[]>;
  get(id: string): Promise<Profile | undefined>;
  put(profile: Profile): Promise<void>;
  /** Writes every profile, or none of them. */
  putMany(profiles: readonly Profile[]): Promise<void>;
  remove(id: string): Promise<void>;
  setting<K extends keyof Settings>(key: K): Promise<Settings[K] | undefined>;
  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>;
};

export const DB_NAME = 'yuhd';
const DB_VERSION = 1;

interface YuhdDb extends DBSchema {
  profiles: { key: string; value: Profile };
  settings: { key: string; value: unknown };
}

const byCreation = (a: Profile, b: Profile): number => a.createdAt.localeCompare(b.createdAt);

export function newProfile(input: {
  details: BirthDetails;
  resolved: Extract<Resolved, { status: 'ok' }>;
  sex: Sex | null;
  label: string;
  now?: Date;
  id?: string;
}): Profile {
  const at = (input.now ?? new Date()).toISOString();
  return {
    id: input.id ?? crypto.randomUUID(),
    label: input.label,
    createdAt: at,
    updatedAt: at,
    details: input.details,
    sex: input.sex,
    input: { time: input.resolved.time, lat: input.details.place.lat, lon: input.details.place.lon, sex: input.sex },
    conventions: {},
    envelope: null,
  };
}

export function needsRecompute(profile: Profile, engineVersion: string): boolean {
  return profile.envelope === null || profile.envelope.engine.version !== engineVersion;
}

export function displayName(profile: Profile): string {
  return profile.label || `${profile.details.place.name}, ${profile.details.date.slice(0, 4)}`;
}

export function memoryProfileStore(): ProfileStore {
  const profiles = new Map<string, Profile>();
  const settings = new Map<string, unknown>();
  return {
    persistent: false,
    list: async () => [...profiles.values()].sort(byCreation),
    get: async (id) => profiles.get(id),
    put: async (profile) => {
      if (typeof profile.id !== 'string') throw new TypeError('a profile needs an id');
      profiles.set(profile.id, profile);
    },
    putMany: async (list) => {
      if (list.some((profile) => typeof profile.id !== 'string')) throw new TypeError('a profile needs an id');
      for (const profile of list) profiles.set(profile.id, profile);
    },
    remove: async (id) => {
      profiles.delete(id);
    },
    setting: async (key) => settings.get(key) as never,
    setSetting: async (key, value) => {
      settings.set(key, value);
    },
  };
}

function idbStore(db: IDBPDatabase<YuhdDb>): ProfileStore {
  return {
    persistent: true,
    list: async () => (await db.getAll('profiles')).sort(byCreation),
    get: (id) => db.get('profiles', id),
    put: async (profile) => {
      await db.put('profiles', profile);
    },
    putMany: async (list) => {
      const tx = db.transaction('profiles', 'readwrite');
      try {
        for (const profile of list) await tx.store.put(profile);
        await tx.done;
      } catch (error) {
        if (!tx.error) tx.abort();
        throw error;
      }
    },
    remove: (id) => db.delete('profiles', id),
    setting: async (key) => (await db.get('settings', key)) as never,
    setSetting: async (key, value) => {
      await db.put('settings', value, key);
    },
  };
}

/** Opens the device's profile store; when the browser refuses IndexedDB, a store for this page only. */
export async function openProfileStore(): Promise<ProfileStore> {
  try {
    const db = await openDB<YuhdDb>(DB_NAME, DB_VERSION, {
      upgrade(database) {
        database.createObjectStore('profiles', { keyPath: 'id' });
        database.createObjectStore('settings');
      },
      blocking() {
        db.close();
      },
    });
    return idbStore(db);
  } catch {
    return memoryProfileStore();
  }
}
```

(`blocking` closes this tab's connection when another tab deletes the database during "forget everything". The `db` binding is in its temporal dead zone only until `openDB` resolves, before any `blocking` event can fire.)

- [ ] **Step 5: Run it to see it pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/profiles.test.ts`
Expected: PASS for both stores. If `tx.abort()` after a failed put throws `InvalidStateError` in fake-indexeddb because the transaction already aborted, keep the `if (!tx.error)` guard and confirm the test still sees an empty list.

- [ ] **Step 6: Lint, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/storage apps/web/package.json pnpm-lock.yaml
git commit -m "feat(web): profiles on the device in IndexedDB, with a page-only fallback" -m "A profile keeps the birth details as entered, the engine input derived from them, any changed conventions and, once computed, the chart. When the browser refuses IndexedDB the site keeps working for that page and can say so." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 15: The old kept sky becomes a profile

**Files:**
- Create: `apps/web/src/lib/storage/migrate-kept-sky.ts`, `apps/web/src/lib/storage/migrate-kept-sky.test.ts`

**Interfaces:**
- Consumes: `loadKeptSky`, `forgetSky`, `KeptSky` (`src/scripts/sky/kept-sky.ts`); `CITIES` (`src/scripts/sky/places.ts`); `resolveBirth` (Task 11); `newProfile`, `ProfileStore` (Task 14).
- Produces: `migrateKeptSky(store: ProfileStore, storage?: Storage, now?: Date): Promise<Profile | null>`.

- [ ] **Step 1: Write the failing test**

`apps/web/src/lib/storage/migrate-kept-sky.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { keepSky } from '../../scripts/sky/kept-sky.ts';
import { migrateKeptSky } from './migrate-kept-sky.ts';
import { memoryProfileStore, type ProfileStore } from './profiles.ts';

function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}
const persistent = (): ProfileStore => ({ ...memoryProfileStore(), persistent: true });
const NOW = new Date('2026-12-18T00:00:00Z');

describe('migrateKeptSky', () => {
  it('turns an exact kept sky into the active profile and removes the old key', async () => {
    const storage = fakeStorage();
    keepSky({ at: '1990-12-30T13:49:00.000Z', place: 'Tokyo', timeKnown: true }, storage);
    const store = persistent();
    const profile = await migrateKeptSky(store, storage, NOW);
    expect(profile).toMatchObject({
      label: '',
      details: { date: '1990-12-30', time: { kind: 'exact', time: '22:49' }, place: { name: 'Tokyo', timeZone: 'Asia/Tokyo' } },
      input: { time: { known: true, utc: '1990-12-30T13:49:00Z' } },
    });
    expect(await store.setting('activeProfile')).toBe(profile?.id);
    expect(storage.length).toBe(0);
    expect(await migrateKeptSky(store, storage, NOW)).toBeNull();
  });

  it('keeps an unknown time unknown', async () => {
    const storage = fakeStorage();
    keepSky({ at: '1990-12-30T03:00:00.000Z', place: 'Tokyo', timeKnown: false }, storage);
    const profile = await migrateKeptSky(persistent(), storage, NOW);
    expect(profile?.details.time).toEqual({ kind: 'unknown' });
    expect(profile?.input.time).toEqual({ known: false, windowStartUtc: '1990-12-29T15:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' });
  });

  it('leaves the old key in place when the store keeps nothing', async () => {
    const storage = fakeStorage();
    keepSky({ at: '1990-12-30T13:49:00.000Z', place: 'Tokyo', timeKnown: true }, storage);
    await migrateKeptSky(memoryProfileStore(), storage, NOW);
    expect(storage.length).toBe(1);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/migrate-kept-sky.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the migration**

`apps/web/src/lib/storage/migrate-kept-sky.ts`:

```ts
import { type BirthDetails, resolveBirth } from '../birth/resolve.ts';
import { forgetSky, loadKeptSky } from '../../scripts/sky/kept-sky.ts';
import { CITIES } from '../../scripts/sky/places.ts';
import { newProfile, type Profile, type ProfileStore } from './profiles.ts';

function localParts(iso: string, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** Moves the home page's old localStorage kept sky into a profile, once. */
export async function migrateKeptSky(
  store: ProfileStore,
  storage: Storage | undefined = globalThis.localStorage,
  now: Date = new Date(),
): Promise<Profile | null> {
  const kept = loadKeptSky(storage);
  if (!kept) return null;
  const city = CITIES.find((c) => c.name === kept.place);
  if (!city) return null;
  const { date, time } = localParts(kept.at, city.timeZone);
  const base: BirthDetails = {
    place: { name: city.name, label: city.name, lat: city.lat, lon: city.lon, timeZone: city.timeZone, lmtUntil: null },
    date,
    time: kept.timeKnown ? { kind: 'exact', time } : { kind: 'unknown' },
    fold: null,
  };
  let details = base;
  let resolved = resolveBirth(details, now.getTime());
  if (resolved.status === 'ambiguous') {
    details = { ...base, fold: resolved.later.utcMs === Date.parse(kept.at) ? 'later' : 'earlier' };
    resolved = resolveBirth(details, now.getTime());
  }
  if (resolved.status !== 'ok') return null;
  const profile = newProfile({ details, resolved, sex: null, label: '', now });
  await store.put(profile);
  if (!(await store.setting('activeProfile'))) await store.setSetting('activeProfile', profile.id);
  if (store.persistent) forgetSky(storage);
  return profile;
}
```

- [ ] **Step 4: Run it to see it pass, lint, commit**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/migrate-kept-sky.test.ts && pnpm lint && pnpm --filter @yuhd/web check`
Expected: PASS.

```bash
git add apps/web/src/lib/storage
git commit -m "feat(web): move a kept sky from localStorage into a profile, once" -m "Visitors who kept their sky on the old home page find it as their first profile. The old key is removed only once the profile is safely stored." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 16: Export and import `.yuhd` files

**Files:**
- Create: `apps/web/src/lib/storage/yuhd-file.ts`, `apps/web/src/lib/storage/yuhd-file.test.ts`

**Interfaces:**
- Consumes: `Profile`, `ProfileStore`, `newProfile`, `Sex` (Task 14); `resolveBirth`, `BirthDetails`, `Resolved` (Task 11).
- Produces: `YUHD_VERSION = 1`; `ExportedProfile = Pick<Profile, 'label' | 'createdAt' | 'updatedAt' | 'details' | 'sex' | 'conventions'>`; `exportProfiles(profiles, now?): string`; `exportFileName(now: Date): string`; `ImportReady = { exported: ExportedProfile; resolved: Extract<Resolved, { status: 'ok' }> }`; `parseYuhdFile(text: string, nowMs?: number): { ok: true; profiles: ImportReady[] } | { ok: false; reason: string }`; `ImportDecision = 'keep-both' | 'replace'`; `importProfiles(store, ready, decide, now?): Promise<{ added: number; replaced: number }>`; `findMatch(existing: readonly Profile[], incoming: ExportedProfile): Profile | undefined`.

- [ ] **Step 1: Write the failing test**

`apps/web/src/lib/storage/yuhd-file.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { BirthDetails, Resolved } from '../birth/resolve.ts';
import { memoryProfileStore, newProfile } from './profiles.ts';
import { exportFileName, exportProfiles, importProfiles, parseYuhdFile } from './yuhd-file.ts';

const DETAILS: BirthDetails = {
  place: { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.6895, lon: 139.6917, timeZone: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) },
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  fold: null,
};
const RESOLVED: Extract<Resolved, { status: 'ok' }> = {
  status: 'ok',
  time: { known: true, utc: '1990-12-30T13:49:00Z' },
  start: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
  end: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
};
const NOW = new Date('2026-12-18T00:00:00Z');
const profile = newProfile({ details: DETAILS, resolved: RESOLVED, sex: 'male', label: 'Me', now: NOW });

describe('export', () => {
  it('writes a versioned file without charts or ids', () => {
    const file = JSON.parse(exportProfiles([{ ...profile, envelope: { schema: 1 } as never }], NOW));
    expect(file).toEqual({
      format: 'yuhd',
      version: 1,
      exportedAt: '2026-12-18T00:00:00.000Z',
      profiles: [{ label: 'Me', createdAt: profile.createdAt, updatedAt: profile.updatedAt, details: DETAILS, sex: 'male', conventions: {} }],
    });
    expect(exportFileName(NOW)).toBe('yuhd-2026-12-18.yuhd');
  });
});

describe('parseYuhdFile', () => {
  it('reads back what export wrote, re-reading each birth time', () => {
    const parsed = parseYuhdFile(exportProfiles([profile], NOW), NOW.getTime());
    expect(parsed).toMatchObject({ ok: true, profiles: [{ exported: { label: 'Me' }, resolved: { time: { utc: '1990-12-30T13:49:00Z' } } }] });
  });

  it.each([
    ['not json', "This isn't a yuhd file."],
    [JSON.stringify({ format: 'other', version: 1, profiles: [] }), "This isn't a yuhd file."],
    [JSON.stringify({ format: 'yuhd', version: 2, profiles: [] }), 'This file was made by a newer yuhd. Reload the page to get the latest version, then try again.'],
    [JSON.stringify({ format: 'yuhd', version: 1, profiles: [] }), 'This file has no profiles in it.'],
    ['x'.repeat(5_000_001), 'This file is too large to be a yuhd file.'],
  ])('rejects %#', (text, reason) => {
    expect(parseYuhdFile(text, NOW.getTime())).toEqual({ ok: false, reason });
  });

  it('rejects the whole file when one profile is damaged', () => {
    const file = JSON.parse(exportProfiles([profile, profile], NOW));
    file.profiles[1].details.place.lat = 'north';
    expect(parseYuhdFile(JSON.stringify(file), NOW.getTime())).toEqual({
      ok: false,
      reason: 'Profile 2 in this file is damaged, so nothing was imported.',
    });
  });

  it('rejects a profile whose birth time cannot be read', () => {
    const file = JSON.parse(exportProfiles([profile], NOW));
    file.profiles[0].details = { ...DETAILS, place: { ...DETAILS.place, timeZone: 'America/Los_Angeles' }, date: '2021-11-07', time: { kind: 'exact', time: '01:30' } };
    expect(parseYuhdFile(JSON.stringify(file), NOW.getTime())).toEqual({
      ok: false,
      reason: "Profile 1 in this file has a birth time that can't be read, so nothing was imported.",
    });
  });

  it('rejects an unknown time zone', () => {
    const file = JSON.parse(exportProfiles([profile], NOW));
    file.profiles[0].details.place.timeZone = 'Mars/Olympus_Mons';
    expect(parseYuhdFile(JSON.stringify(file), NOW.getTime())).toMatchObject({ ok: false, reason: 'Profile 1 in this file is damaged, so nothing was imported.' });
  });
});

describe('importProfiles', () => {
  it('adds new profiles with fresh ids and no chart', async () => {
    const store = memoryProfileStore();
    const parsed = parseYuhdFile(exportProfiles([profile], NOW), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(await importProfiles(store, parsed.profiles, () => 'keep-both', NOW)).toEqual({ added: 1, replaced: 0 });
    const [imported] = await store.list();
    expect(imported?.id).not.toBe(profile.id);
    expect(imported?.envelope).toBeNull();
    expect(imported?.input.time).toEqual({ known: true, utc: '1990-12-30T13:49:00Z' });
  });

  it('replaces a matching profile in place when asked', async () => {
    const store = memoryProfileStore();
    await store.put(profile);
    const parsed = parseYuhdFile(exportProfiles([profile], NOW), NOW.getTime());
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(await importProfiles(store, parsed.profiles, () => 'replace', NOW)).toEqual({ added: 0, replaced: 1 });
    expect((await store.list()).map((p) => p.id)).toEqual([profile.id]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/yuhd-file.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the file format**

`apps/web/src/lib/storage/yuhd-file.ts`:

```ts
import { type BirthDetails, type Resolved, resolveBirth, type TimeMode } from '../birth/resolve.ts';
import { newProfile, type Profile, type ProfileStore } from './profiles.ts';

export const YUHD_VERSION = 1;
const MAX_CHARS = 5_000_000;
const NOT_YUHD = "This isn't a yuhd file.";

export type ExportedProfile = Pick<Profile, 'label' | 'createdAt' | 'updatedAt' | 'details' | 'sex' | 'conventions'>;
export type ImportReady = { exported: ExportedProfile; resolved: Extract<Resolved, { status: 'ok' }> };
export type ImportDecision = 'keep-both' | 'replace';

export function exportProfiles(profiles: readonly Profile[], now: Date = new Date()): string {
  const file = {
    format: 'yuhd',
    version: YUHD_VERSION,
    exportedAt: now.toISOString(),
    profiles: profiles.map(({ label, createdAt, updatedAt, details, sex, conventions }) => ({
      label,
      createdAt,
      updatedAt,
      details,
      sex,
      conventions,
    })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function exportFileName(now: Date): string {
  return `yuhd-${now.toISOString().slice(0, 10)}.yuhd`;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isDate = (v: unknown): boolean => isString(v) && !Number.isNaN(Date.parse(v));

function isTimeZone(v: unknown): boolean {
  if (!isString(v)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}

function isTimeMode(v: unknown): v is TimeMode {
  if (!isObject(v)) return false;
  switch (v['kind']) {
    case 'exact':
      return isString(v['time']);
    case 'rough':
      return isString(v['time']) && [15, 60, 180].includes(v['widthMinutes'] as number);
    case 'part':
      return ['night', 'morning', 'afternoon', 'evening'].includes(v['part'] as string);
    case 'unknown':
      return true;
    default:
      return false;
  }
}

function isDetails(v: unknown): v is BirthDetails {
  if (!isObject(v) || !isObject(v['place'])) return false;
  const p = v['place'];
  return (
    isString(p['name']) &&
    isString(p['label']) &&
    isNumber(p['lat']) &&
    Math.abs(p['lat']) <= 90 &&
    isNumber(p['lon']) &&
    Math.abs(p['lon']) <= 180 &&
    isTimeZone(p['timeZone']) &&
    (p['lmtUntil'] === null || isNumber(p['lmtUntil'])) &&
    isString(v['date']) &&
    isTimeMode(v['time']) &&
    (v['fold'] === null || v['fold'] === 'earlier' || v['fold'] === 'later')
  );
}

function isConventions(v: unknown): boolean {
  if (!isObject(v)) return false;
  return Object.entries(v).every(
    ([key, value]) =>
      ['jyotish', 'humanDesign', 'bazi'].includes(key) &&
      isObject(value) &&
      Object.values(value).every((x) => isString(x) || isNumber(x)),
  );
}

function isExported(v: unknown): v is ExportedProfile {
  return (
    isObject(v) &&
    isString(v['label']) &&
    v['label'].length <= 60 &&
    isDate(v['createdAt']) &&
    isDate(v['updatedAt']) &&
    (v['sex'] === null || v['sex'] === 'female' || v['sex'] === 'male') &&
    isConventions(v['conventions']) &&
    isDetails(v['details'])
  );
}

export function parseYuhdFile(
  text: string,
  nowMs: number = Date.now(),
): { ok: true; profiles: ImportReady[] } | { ok: false; reason: string } {
  if (text.length > MAX_CHARS) return { ok: false, reason: 'This file is too large to be a yuhd file.' };
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, reason: NOT_YUHD };
  }
  if (!isObject(file) || file['format'] !== 'yuhd' || !isNumber(file['version'])) return { ok: false, reason: NOT_YUHD };
  if (file['version'] > YUHD_VERSION) {
    return { ok: false, reason: 'This file was made by a newer yuhd. Reload the page to get the latest version, then try again.' };
  }
  const list = file['profiles'];
  if (!Array.isArray(list) || list.length === 0) return { ok: false, reason: 'This file has no profiles in it.' };
  const profiles: ImportReady[] = [];
  for (const [i, item] of list.entries()) {
    if (!isExported(item)) return { ok: false, reason: `Profile ${i + 1} in this file is damaged, so nothing was imported.` };
    const resolved = resolveBirth(item.details, nowMs);
    if (resolved.status !== 'ok') {
      return { ok: false, reason: `Profile ${i + 1} in this file has a birth time that can't be read, so nothing was imported.` };
    }
    profiles.push({ exported: item, resolved });
  }
  return { ok: true, profiles };
}

export function findMatch(existing: readonly Profile[], incoming: ExportedProfile): Profile | undefined {
  const key = JSON.stringify([incoming.label, incoming.sex, incoming.details]);
  return existing.find((p) => JSON.stringify([p.label, p.sex, p.details]) === key);
}

export async function importProfiles(
  store: ProfileStore,
  ready: readonly ImportReady[],
  decide: (existing: Profile, incoming: ExportedProfile) => ImportDecision | Promise<ImportDecision>,
  now: Date = new Date(),
): Promise<{ added: number; replaced: number }> {
  const existing = await store.list();
  const writes: Profile[] = [];
  let replaced = 0;
  for (const { exported, resolved } of ready) {
    const match = findMatch(existing, exported);
    const decision = match ? await decide(match, exported) : 'keep-both';
    const made = newProfile({ details: exported.details, resolved, sex: exported.sex, label: exported.label, now });
    if (match && decision === 'replace') {
      writes.push({ ...made, id: match.id, createdAt: match.createdAt, conventions: exported.conventions });
      replaced++;
    } else {
      writes.push({ ...made, createdAt: exported.createdAt, conventions: exported.conventions });
    }
  }
  await store.putMany(writes);
  return { added: writes.length - replaced, replaced };
}
```

- [ ] **Step 4: Run it to see it pass, lint, commit**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/yuhd-file.test.ts && pnpm lint && pnpm --filter @yuhd/web check`
Expected: PASS.

```bash
git add apps/web/src/lib/storage
git commit -m "feat(web): export and import profiles as .yuhd files" -m "A .yuhd file carries each profile's birth details as entered, its sex and conventions, never a chart or an id. Import checks every field and re-reads every birth time before writing anything, and writes all profiles or none, so a damaged or newer file changes nothing." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 17: Forget everything, persistence and tabs in step

**Files:**
- Create: `apps/web/src/lib/storage/device.ts`, `apps/web/src/lib/storage/device.test.ts`

**Interfaces:**
- Consumes: `DB_NAME`, `openProfileStore` (Task 14).
- Produces: `Persistence = 'persisted' | 'not-granted' | 'unsupported'`; `requestPersistence(storage?): Promise<Persistence>`; `persistenceState(storage?): Promise<Persistence>`; `ProfilesChange = { type: 'profiles-changed' } | { type: 'forgotten' }`; `announce(change: ProfilesChange): void`; `onProfilesChange(listener: (change: ProfilesChange) => void): () => void`; `forgetEverything(env?: DeviceEnv): Promise<void>` with `DeviceEnv = { indexedDB: IDBFactory; localStorage?: Storage; sessionStorage?: Storage; caches?: CacheStorage }`.

- [ ] **Step 1: Write the failing test**

`apps/web/src/lib/storage/device.test.ts`:

```ts
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announce, forgetEverything, onProfilesChange, persistenceState, requestPersistence } from './device.ts';
import { newProfile, openProfileStore } from './profiles.ts';

function fakeStorage(): Storage {
  const map = new Map<string, string>([['yuhd.kept-sky.v1', '{}']]);
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('forgetEverything', () => {
  it('deletes the database, both storages and every cache', async () => {
    const store = await openProfileStore();
    await store.put(
      newProfile({
        details: { place: { name: 'T', label: 'T', lat: 0, lon: 0, timeZone: 'Etc/UTC', lmtUntil: null }, date: '2000-01-01', time: { kind: 'unknown' }, fold: null },
        resolved: {
          status: 'ok',
          time: { known: false, windowStartUtc: '2000-01-01T00:00:00Z', windowEndUtc: '2000-01-02T00:00:00Z' },
          start: { utcMs: 0, offsetSeconds: 0, basis: 'zone' },
          end: { utcMs: 0, offsetSeconds: 0, basis: 'zone' },
        },
        sex: null,
        label: 'x',
      }),
    );
    const local = fakeStorage();
    const session = fakeStorage();
    const deleted: string[] = [];
    const caches = { keys: async () => ['yuhd-shell-abc', 'yuhd-runtime'], delete: async (key: string) => deleted.push(key) > 0 } as unknown as CacheStorage;
    await forgetEverything({ indexedDB: globalThis.indexedDB, localStorage: local, sessionStorage: session, caches });
    expect(local.length + session.length).toBe(0);
    expect(deleted).toEqual(['yuhd-shell-abc', 'yuhd-runtime']);
    expect(await (await openProfileStore()).list()).toEqual([]);
  });
});

describe('persistence', () => {
  it('reports a grant, asking only when not already persisted', async () => {
    const persist = vi.fn(async () => true);
    expect(await requestPersistence({ persisted: async () => false, persist } as unknown as StorageManager)).toBe('persisted');
    expect(persist).toHaveBeenCalledTimes(1);
    const again = vi.fn(async () => true);
    expect(await requestPersistence({ persisted: async () => true, persist: again } as unknown as StorageManager)).toBe('persisted');
    expect(again).not.toHaveBeenCalled();
  });

  it('reports a refusal and a browser without the API', async () => {
    expect(await requestPersistence({ persisted: async () => false, persist: async () => false } as unknown as StorageManager)).toBe('not-granted');
    expect(await persistenceState(undefined)).toBe('unsupported');
  });
});

describe('tabs in step', () => {
  it('tells other listeners that profiles changed', async () => {
    const heard = new Promise((resolve) => {
      const stop = onProfilesChange((change) => {
        stop();
        resolve(change);
      });
    });
    announce({ type: 'profiles-changed' });
    await expect(heard).resolves.toEqual({ type: 'profiles-changed' });
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/device.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write it**

`apps/web/src/lib/storage/device.ts`:

```ts
import { DB_NAME } from './profiles.ts';

export type Persistence = 'persisted' | 'not-granted' | 'unsupported';
export type ProfilesChange = { type: 'profiles-changed' } | { type: 'forgotten' };
export type DeviceEnv = {
  indexedDB: IDBFactory;
  localStorage?: Storage | undefined;
  sessionStorage?: Storage | undefined;
  caches?: CacheStorage | undefined;
};

const CHANNEL = 'yuhd-profiles';

export async function persistenceState(storage: StorageManager | undefined = globalThis.navigator?.storage): Promise<Persistence> {
  if (!storage?.persisted) return 'unsupported';
  return (await storage.persisted()) ? 'persisted' : 'not-granted';
}

export async function requestPersistence(storage: StorageManager | undefined = globalThis.navigator?.storage): Promise<Persistence> {
  if (!storage?.persist) return 'unsupported';
  if (await storage.persisted()) return 'persisted';
  return (await storage.persist()) ? 'persisted' : 'not-granted';
}

export function announce(change: ProfilesChange): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(change);
  channel.close();
}

export function onProfilesChange(listener: (change: ProfilesChange) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.addEventListener('message', (event: MessageEvent<ProfilesChange>) => listener(event.data));
  return () => channel.close();
}

function deleteDatabase(factory: IDBFactory): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = factory.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('the profile database could not be deleted'));
  });
}

/** Clears everything this site keeps on the device, then tells other open tabs. */
export async function forgetEverything(
  env: DeviceEnv = {
    indexedDB: globalThis.indexedDB,
    localStorage: globalThis.localStorage,
    sessionStorage: globalThis.sessionStorage,
    caches: globalThis.caches,
  },
): Promise<void> {
  await deleteDatabase(env.indexedDB);
  env.localStorage?.clear();
  env.sessionStorage?.clear();
  if (env.caches) for (const key of await env.caches.keys()) await env.caches.delete(key);
  announce({ type: 'forgotten' });
}
```

(Deleting the database fires `versionchange` in every open tab; `openProfileStore`'s `blocking` handler closes those connections, so the deletion is not held up. Only after it completes are other tabs told `forgotten`, and Tasks 18 and 19 reload on it. Announcing earlier would let this tab's own listeners navigate away mid-deletion.)

- [ ] **Step 4: Run it to see it pass, lint, commit**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/storage/device.test.ts && pnpm lint && pnpm --filter @yuhd/web check`
Expected: PASS.

```bash
git add apps/web/src/lib/storage
git commit -m "feat(web): forget everything, ask the browser to keep data, keep tabs in step" -m "Forget everything deletes the profile database, local and session storage and every cache, and tells other tabs. The site asks the browser for persistent storage and can say plainly whether it was granted." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 18: The /profiles page

**Files:**
- Modify: `apps/web/astro.config.ts`, `apps/web/vitest.config.ts`, `apps/web/package.json`
- Create: `apps/web/svelte.config.js`, `apps/web/src/pages/profiles.astro`, `apps/web/src/components/profiles/ProfilesPage.svelte`, `apps/web/src/components/profiles/ProfilesPage.browser.test.ts`

**Interfaces:**
- Consumes: Tasks 12, 14, 16, 17.
- Produces: `ProfilesPage` props `{ openStore?: () => Promise<ProfileStore>; now?: () => Date; forget?: () => Promise<void>; persistence?: () => Promise<Persistence>; download?: (name: string, text: string) => void; navigate?: (url: string) => void }`.

Read `DESIGN.md` and `.claude/skills/impeccable/reference/craft-floor.md` before writing the markup and styles. The page sits on the night ground: no cards, 1px hairlines between profiles, quiet links for actions, and no Ember, because the page has no primary action.

- [ ] **Step 1: Add Svelte**

```bash
pnpm --filter @yuhd/web add -E svelte@5.61.1 @astrojs/svelte@9.1.7
pnpm --filter @yuhd/web add -D -E @sveltejs/vite-plugin-svelte@7.3.3 svelte-check@4.8.1 vitest-browser-svelte@3.1.0
```

`apps/web/svelte.config.js`:

```js
import { vitePreprocess } from '@astrojs/svelte';

export default { preprocess: vitePreprocess() };
```

`apps/web/astro.config.ts`: import `svelte from '@astrojs/svelte'` and set `integrations: [svelte(), engine()]`.

`apps/web/package.json`: `"check": "astro check && svelte-check --tsconfig ./tsconfig.json --fail-on-warnings"`.

`apps/web/vitest.config.ts`: import `{ svelte } from '@sveltejs/vite-plugin-svelte'` and add `plugins: [svelte()],` to the browser project, next to its `test` key. Its include (`src/**/*.browser.test.ts`) already covers component tests. Vitest 5 exposes the browser page as `import { page } from 'vitest/browser'`; if the installed version names it differently, use the path its docs give.

- [ ] **Step 2: Write the failing component test**

`apps/web/src/components/profiles/ProfilesPage.browser.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import type { BirthDetails, Resolved } from '../../lib/birth/resolve';
import { memoryProfileStore, newProfile, type ProfileStore } from '../../lib/storage/profiles';
import ProfilesPage from './ProfilesPage.svelte';

const DETAILS: BirthDetails = {
  place: { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.6895, lon: 139.6917, timeZone: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) },
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  fold: null,
};
const RESOLVED: Extract<Resolved, { status: 'ok' }> = {
  status: 'ok',
  time: { known: true, utc: '1990-12-30T13:49:00Z' },
  start: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
  end: { utcMs: Date.UTC(1990, 11, 30, 13, 49), offsetSeconds: 32400, basis: 'zone' },
};

async function storeWith(labels: string[]): Promise<ProfileStore> {
  const store = { ...memoryProfileStore(), persistent: true };
  for (const [i, label] of labels.entries()) {
    await store.put(newProfile({ details: DETAILS, resolved: RESOLVED, sex: null, label, now: new Date(Date.UTC(2026, 11, 18, i)) }));
  }
  return store;
}

const base = (store: ProfileStore) => ({
  openStore: async () => store,
  now: () => new Date('2026-12-18T12:00:00Z'),
  persistence: async () => 'persisted' as const,
});

describe('the profiles page', () => {
  it('lists profiles with how each birth time was read', async () => {
    render(ProfilesPage, base(await storeWith(['Me', ''])));
    await expect.element(page.getByRole('heading', { name: 'Your profiles' })).toBeVisible();
    await expect.element(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).').first()).toBeVisible();
    await expect.element(page.getByLabelText('Name of Tokyo, 1990')).toBeVisible();
    await expect.element(page.getByText('This browser has agreed to keep your profiles.')).toBeVisible();
  });

  it('renames a profile', async () => {
    const store = await storeWith(['Me']);
    render(ProfilesPage, base(store));
    const name = page.getByLabelText('Name of Me');
    await name.fill('Mei');
    await name.element().dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(async () => expect((await store.list())[0]?.label).toBe('Mei'));
  });

  it('deletes a profile after a second click', async () => {
    const store = await storeWith(['Me']);
    render(ProfilesPage, base(store));
    await page.getByRole('button', { name: 'Delete Me' }).click();
    await page.getByRole('button', { name: 'Yes, delete Me' }).click();
    await vi.waitFor(async () => expect(await store.list()).toEqual([]));
    await expect.element(page.getByText('No profiles on this device yet.')).toBeVisible();
  });

  it('exports all profiles as one file', async () => {
    const download = vi.fn();
    render(ProfilesPage, { ...base(await storeWith(['A', 'B'])), download });
    await page.getByRole('button', { name: 'Export all' }).click();
    expect(download).toHaveBeenCalledTimes(1);
    const [name, text] = download.mock.calls[0] as [string, string];
    expect(name).toBe('yuhd-2026-12-18.yuhd');
    expect(JSON.parse(text).profiles).toHaveLength(2);
  });

  it('imports a file and reports a damaged one plainly', async () => {
    const store = await storeWith([]);
    render(ProfilesPage, base(store));
    const input = page.getByLabelText('Import a .yuhd file').element() as HTMLInputElement;
    const good = JSON.stringify({ format: 'yuhd', version: 1, exportedAt: '2026-12-18T00:00:00Z', profiles: [{ label: 'In', createdAt: '2026-12-18T00:00:00Z', updatedAt: '2026-12-18T00:00:00Z', details: DETAILS, sex: null, conventions: {} }] });
    const transfer = new DataTransfer();
    transfer.items.add(new File([good], 'a.yuhd'));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await vi.waitFor(async () => expect((await store.list()).map((p) => p.label)).toEqual(['In']));
    await expect.element(page.getByText('Imported 1 profile.')).toBeVisible();
    const bad = new DataTransfer();
    bad.items.add(new File(['nope'], 'b.yuhd'));
    input.files = bad.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await expect.element(page.getByText("This isn't a yuhd file.")).toBeVisible();
  });

  it('forgets everything after a second click, then goes home', async () => {
    const forget = vi.fn(async () => {});
    const navigate = vi.fn();
    render(ProfilesPage, { ...base(await storeWith(['Me'])), forget, navigate });
    await page.getByRole('button', { name: 'Forget everything' }).click();
    await page.getByRole('button', { name: 'Yes, forget everything on this device' }).click();
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/#forgotten'));
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it('warns when this window keeps nothing', async () => {
    render(ProfilesPage, { ...base(memoryProfileStore()), persistence: async () => 'not-granted' as const });
    await expect.element(page.getByText("This window can't keep anything. Export your profiles to keep a copy.")).toBeVisible();
  });
});
```

- [ ] **Step 3: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/profiles`
Expected: FAIL, `ProfilesPage.svelte` not found.

- [ ] **Step 4: Write the component and page**

`apps/web/src/components/profiles/ProfilesPage.svelte`:

```svelte
<script lang="ts">
  import { onMount } from 'svelte';
  import { confirmationSentence } from '../../lib/birth/confirm';
  import { resolveBirth } from '../../lib/birth/resolve';
  import { announce, forgetEverything, onProfilesChange, type Persistence, persistenceState } from '../../lib/storage/device';
  import { displayName, openProfileStore, type Profile, type ProfileStore } from '../../lib/storage/profiles';
  import { exportFileName, exportProfiles, findMatch, importProfiles, parseYuhdFile } from '../../lib/storage/yuhd-file';

  type Props = {
    openStore?: () => Promise<ProfileStore>;
    now?: () => Date;
    forget?: () => Promise<void>;
    persistence?: () => Promise<Persistence>;
    download?: (name: string, text: string) => void;
    navigate?: (url: string) => void;
  };

  function saveFile(name: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  let {
    openStore = openProfileStore,
    now = () => new Date(),
    forget = forgetEverything,
    persistence = persistenceState,
    download = saveFile,
    navigate = (url: string) => location.assign(url),
  }: Props = $props();

  let store = $state<ProfileStore | null>(null);
  let profiles = $state<Profile[]>([]);
  let persisted = $state<Persistence | null>(null);
  let notice = $state('');
  let deleting = $state<string | null>(null);
  let confirmingForget = $state(false);
  let duplicateChoice = $state<((decision: 'keep-both' | 'replace') => void) | null>(null);

  async function load(): Promise<void> {
    store ??= await openStore();
    profiles = await store.list();
    persisted = await persistence();
  }

  onMount(() => {
    void load();
    return onProfilesChange((change) => {
      if (change.type === 'forgotten') navigate('/#forgotten');
      else void load();
    });
  });

  function reading(profile: Profile): string {
    const resolved = resolveBirth(profile.details, now().getTime());
    return resolved.status === 'ok' ? confirmationSentence(profile.details, resolved) : '';
  }

  async function rename(profile: Profile, label: string): Promise<void> {
    if (!store) return;
    await store.put({ ...profile, label: label.trim().slice(0, 60), updatedAt: now().toISOString() });
    announce({ type: 'profiles-changed' });
    await load();
  }

  async function remove(profile: Profile): Promise<void> {
    if (!store) return;
    await store.remove(profile.id);
    if ((await store.setting('activeProfile')) === profile.id) await store.setSetting('activeProfile', null);
    deleting = null;
    announce({ type: 'profiles-changed' });
    await load();
  }

  function exportAll(list: readonly Profile[]): void {
    download(exportFileName(now()), exportProfiles(list, now()));
  }

  async function onImport(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !store) return;
    const parsed = parseYuhdFile(await file.text(), now().getTime());
    if (!parsed.ok) {
      notice = parsed.reason;
      return;
    }
    const existing = await store.list();
    const duplicates = parsed.profiles.filter((p) => findMatch(existing, p.exported)).length;
    let decision: 'keep-both' | 'replace' = 'keep-both';
    if (duplicates > 0) {
      decision = await new Promise((resolve) => {
        duplicateChoice = resolve;
      });
      duplicateChoice = null;
    }
    const result = await importProfiles(store, parsed.profiles, () => decision, now());
    const count = result.added + result.replaced;
    notice = `Imported ${count} ${count === 1 ? 'profile' : 'profiles'}.`;
    announce({ type: 'profiles-changed' });
    await load();
  }

  async function forgetAll(): Promise<void> {
    await forget();
    navigate('/#forgotten');
  }
</script>

<section class="profiles" aria-labelledby="profiles-title">
  <h1 id="profiles-title">Your profiles</h1>
  <p class="keeping">
    {#if store && !store.persistent}
      This window can't keep anything. Export your profiles to keep a copy.
    {:else if persisted === 'persisted'}
      This browser has agreed to keep your profiles.
    {:else if persisted}
      This browser may clear what this site keeps if you don't visit for a while (Safari does after 7 days). Export a
      copy, or add yuhd to your home screen.
    {/if}
  </p>

  {#if profiles.length === 0}
    <p class="empty">No profiles on this device yet. <a href="/#yours">Read your sky</a> to make one.</p>
  {:else}
    <ol class="list">
      {#each profiles as profile (profile.id)}
        <li class="profile">
          <label class="visually-hidden" for={`name-${profile.id}`}>Name of {displayName(profile)}</label>
          <input
            id={`name-${profile.id}`}
            class="name"
            value={profile.label}
            placeholder={displayName(profile)}
            maxlength="60"
            onchange={(event) => rename(profile, (event.currentTarget as HTMLInputElement).value)}
          />
          <p class="when">{profile.details.date} · {profile.details.place.label}</p>
          <p class="read">{reading(profile)}</p>
          <p class="actions">
            <a href={`/#edit-${profile.id}`}>Edit birth details</a>
            <button type="button" onclick={() => exportAll([profile])}>Export</button>
            {#if deleting === profile.id}
              <button type="button" onclick={() => remove(profile)}>Yes, delete {displayName(profile)}</button>
              <button type="button" onclick={() => (deleting = null)}>Keep it</button>
            {:else}
              <button type="button" onclick={() => (deleting = profile.id)}>Delete {displayName(profile)}</button>
            {/if}
          </p>
        </li>
      {/each}
    </ol>
  {/if}

  <div class="tools">
    {#if profiles.length > 0}
      <button type="button" onclick={() => exportAll(profiles)}>Export all</button>
    {/if}
    <label class="import">
      <span>Import a .yuhd file</span>
      <input type="file" accept=".yuhd,application/json" onchange={onImport} />
    </label>
  </div>

  {#if duplicateChoice}
    <p class="notice" role="status">
      Some profiles in this file match ones you already have.
      <button type="button" onclick={() => duplicateChoice?.('keep-both')}>Keep both</button>
      <button type="button" onclick={() => duplicateChoice?.('replace')}>Replace mine</button>
    </p>
  {/if}
  {#if notice}
    <p class="notice" role="status">{notice}</p>
  {/if}

  <div class="forget">
    {#if confirmingForget}
      <p>This deletes every profile and anything else this site kept in this browser. It can't be undone.</p>
      <button type="button" onclick={forgetAll}>Yes, forget everything on this device</button>
      <button type="button" onclick={() => (confirmingForget = false)}>Keep everything</button>
    {:else}
      <button type="button" onclick={() => (confirmingForget = true)}>Forget everything</button>
    {/if}
  </div>
</section>

<style>
  .profiles {
    display: grid;
    gap: 28px;
    max-width: 760px;
    padding: clamp(56px, 8vw, 120px) var(--gutter) clamp(72px, 9vw, 128px);
  }

  h1 {
    font-weight: 300;
    font-size: clamp(40px, 5vw, 72px);
    line-height: 1;
    letter-spacing: -0.015em;
  }

  .keeping,
  .empty,
  .notice,
  .forget p {
    color: var(--ink-2);
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .profile {
    display: grid;
    gap: 6px;
    padding: 18px 0;
    border-top: 1px solid var(--ink-4);
  }

  .name {
    font: inherit;
    font-size: 28px;
    font-style: italic;
    font-weight: 330;
    color: var(--ink);
    background: transparent;
    border: 0;
    border-bottom: 1px solid transparent;
    border-radius: 0;
    padding: 0 0 2px;
    caret-color: var(--arc);
  }

  .name:hover {
    border-bottom-color: var(--ink-4);
  }

  .name:focus-visible {
    outline: none;
    border-bottom-color: var(--arc);
  }

  .when {
    font-family: var(--face-caps);
    font-size: 14px;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .read {
    color: var(--ink-2);
  }

  .actions,
  .tools,
  .forget {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 22px;
  }

  button,
  a,
  .import span {
    font: inherit;
    font-size: 17px;
    color: var(--ink-2);
    background: none;
    border: 0;
    padding: 4px 0;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  button:hover,
  a:hover,
  .import:hover span,
  button:focus-visible,
  a:focus-visible {
    text-decoration-color: var(--arc);
  }

  .import input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
  }

  .import:focus-within span {
    outline: 1px solid var(--arc);
    outline-offset: 3px;
  }

  .forget {
    padding-top: 18px;
    border-top: 1px solid var(--ink-4);
  }
</style>
```

`apps/web/src/pages/profiles.astro`:

```astro
---
import Base from '../layouts/Base.astro';
import Mark from '../components/Mark.astro';
import SiteFooter from '../components/SiteFooter.astro';
import ProfilesPage from '../components/profiles/ProfilesPage.svelte';
---

<Base title="Your profiles · yuhd" description="The birth details this browser keeps for you." path="/profiles" noindex>
  <header class="page-head">
    <a class="brand" href="/" aria-label="yuhd, home"><Mark />yuhd</a>
  </header>
  <main>
    <ProfilesPage client:only="svelte" />
  </main>
  <SiteFooter />
</Base>
```

Append to `global.css`:

```css
.page-head {
  padding: 28px var(--gutter) 0;
}
```

(`.brand` already exists for the home header; check it renders the same here.)

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/profiles`
Expected: PASS on chromium and webkit.

- [ ] **Step 6: Build, look, commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web build`
Expected: pass; postbuild reports the inline hashes the island added and no problems.

Open `/profiles` with `wrangler dev` at 390 px and 1440 px: hairlines between profiles, no boxes, every action reachable by keyboard, the import control shows focus.

```bash
git add apps/web pnpm-lock.yaml
git commit -m "feat(web): the profiles page: rename, delete, export, import, forget everything" -m "The first Svelte island. Each profile shows how its birth time was read; destructive actions take a second click; import asks once whether matching profiles should be kept twice or replaced; forget everything returns home and says what happened. The page says whether this browser agreed to keep the data." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 19: The home page saves profiles

**Files:**
- Create: `apps/web/src/scripts/home-profile.ts`, `apps/web/src/scripts/home-profile.test.ts`
- Modify: `apps/web/src/scripts/home.ts`, `apps/web/src/pages/index.astro`

**Interfaces:**
- Consumes: `BirthConfirmed`, `prefillBirthForm` (Task 13); `ProfileStore`, `newProfile`, `openProfileStore`, `Profile` (Task 14); `migrateKeptSky` (Task 15); `requestPersistence`, `announce`, `onProfilesChange` (Task 17); `KeptSky` (existing).
- Produces: `homeProfiles(store: ProfileStore, options?: { now?: () => Date; persist?: () => Promise<unknown> }): HomeProfiles` with `HomeProfiles = { active(): Promise<Profile | null>; get(id: string): Promise<Profile | undefined>; save(confirmed: BirthConfirmed, editingId: string | null): Promise<Profile>; forget(id: string): Promise<void> }`; `keptSkyOf(profile: Profile): KeptSky`; `editIdFromHash(hash: string): string | null`.

- [ ] **Step 1: Write the failing test**

`apps/web/src/scripts/home-profile.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import type { BirthConfirmed } from './birth-form.ts';
import { editIdFromHash, homeProfiles, keptSkyOf } from './home-profile.ts';
import { memoryProfileStore } from '../lib/storage/profiles.ts';

const CONFIRMED: BirthConfirmed = {
  details: {
    place: { name: 'Tokyo', label: 'Tokyo, Japan', lat: 35.6895, lon: 139.6917, timeZone: 'Asia/Tokyo', lmtUntil: null },
    date: '1990-12-30',
    time: { kind: 'unknown' },
    fold: null,
  },
  resolved: {
    status: 'ok',
    time: { known: false, windowStartUtc: '1990-12-29T15:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
    start: { utcMs: Date.UTC(1990, 11, 29, 15), offsetSeconds: 32400, basis: 'zone' },
    end: { utcMs: Date.UTC(1990, 11, 30, 15), offsetSeconds: 32400, basis: 'zone' },
  },
  sex: 'male',
  label: 'Me',
};

describe('homeProfiles', () => {
  it('saves a confirmed birth as the active profile and asks to persist once', async () => {
    const persist = vi.fn(async () => 'persisted');
    const profiles = homeProfiles(memoryProfileStore(), { persist });
    const saved = await profiles.save(CONFIRMED, null);
    expect(await profiles.active()).toEqual(saved);
    expect(saved.input).toEqual({ time: CONFIRMED.resolved.time, lat: 35.6895, lon: 139.6917, sex: 'male' });
    await profiles.save(CONFIRMED, null);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('updates the profile being edited, keeping its id and dropping its old chart', async () => {
    const store = memoryProfileStore();
    const profiles = homeProfiles(store);
    const first = await profiles.save(CONFIRMED, null);
    await store.put({ ...first, envelope: { schema: 1 } as never });
    const edited = await profiles.save({ ...CONFIRMED, label: 'Me again' }, first.id);
    expect(edited.id).toBe(first.id);
    expect(edited.createdAt).toBe(first.createdAt);
    expect(edited.envelope).toBeNull();
    expect((await store.list()).map((p) => p.label)).toEqual(['Me again']);
  });

  it('forgets one profile and clears it as active', async () => {
    const profiles = homeProfiles(memoryProfileStore());
    const saved = await profiles.save(CONFIRMED, null);
    await profiles.forget(saved.id);
    expect(await profiles.active()).toBeNull();
  });
});

describe('keptSkyOf', () => {
  it('places a window at its middle, with the time marked unknown', () => {
    const profile = { details: CONFIRMED.details, input: { time: CONFIRMED.resolved.time } } as never;
    expect(keptSkyOf(profile)).toEqual({ at: '1990-12-30T03:00:00.000Z', place: 'Tokyo', timeKnown: false });
  });
});

describe('editIdFromHash', () => {
  it('reads #edit-<uuid> and nothing else', () => {
    expect(editIdFromHash('#edit-0f8fad5b-d9cb-469f-a165-70867728950e')).toBe('0f8fad5b-d9cb-469f-a165-70867728950e');
    expect(editIdFromHash('#yours')).toBeNull();
    expect(editIdFromHash('#edit-<script>')).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/scripts/home-profile.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the helper**

`apps/web/src/scripts/home-profile.ts`:

```ts
import { announce, requestPersistence } from '../lib/storage/device';
import { newProfile, type Profile, type ProfileStore } from '../lib/storage/profiles';
import type { BirthConfirmed } from './birth-form';
import type { KeptSky } from './sky/kept-sky';

export type HomeProfiles = {
  active(): Promise<Profile | null>;
  get(id: string): Promise<Profile | undefined>;
  save(confirmed: BirthConfirmed, editingId: string | null): Promise<Profile>;
  forget(id: string): Promise<void>;
};

export function homeProfiles(
  store: ProfileStore,
  options: { now?: () => Date; persist?: () => Promise<unknown> } = {},
): HomeProfiles {
  const now = options.now ?? (() => new Date());
  const persist = options.persist ?? (() => requestPersistence());
  let askedToPersist = false;
  return {
    async active() {
      const id = await store.setting('activeProfile');
      return (id && (await store.get(id))) || null;
    },
    get: (id) => store.get(id),
    async save(confirmed, editingId) {
      const made = newProfile({ ...confirmed, now: now() });
      const previous = editingId ? await store.get(editingId) : undefined;
      const profile = previous
        ? { ...made, id: previous.id, createdAt: previous.createdAt, conventions: previous.conventions }
        : made;
      await store.put(profile);
      await store.setSetting('activeProfile', profile.id);
      announce({ type: 'profiles-changed' });
      if (!askedToPersist && store.persistent) {
        askedToPersist = true;
        await persist();
      }
      return profile;
    },
    async forget(id) {
      await store.remove(id);
      if ((await store.setting('activeProfile')) === id) await store.setSetting('activeProfile', null);
      announce({ type: 'profiles-changed' });
    },
  };
}

/** The home sky's view of a profile: one instant (a window's middle) and whether the time was known. */
export function keptSkyOf(profile: Pick<Profile, 'details' | 'input'>): KeptSky {
  const time = profile.input.time;
  const at = time.known
    ? new Date(time.utc)
    : new Date((Date.parse(time.windowStartUtc) + Date.parse(time.windowEndUtc)) / 2);
  return { at: at.toISOString(), place: profile.details.place.name, timeKnown: time.known };
}

export function editIdFromHash(hash: string): string | null {
  const match = /^#edit-([0-9a-f-]{36})$/.exec(hash);
  return match?.[1] ?? null;
}
```

- [ ] **Step 4: Run it to see it pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/scripts/home-profile.test.ts`
Expected: PASS.

- [ ] **Step 5: Wire it into the home page**

In `apps/web/src/pages/index.astro`:
- Delete the `<p class="keep" data-keep-row hidden>…</p>` element.
- Replace the kept row with:

```astro
        <p class="keep" data-kept-row hidden>
          <span data-kept-text>Kept on this device.</span>
          <a class="back" href="/profiles">Your profiles</a>
          <button class="back" type="button" data-forget>Forget it</button>
        </p>
        <p class="stays" data-notice>Your chart stays in this browser.</p>
```

(replacing the old `<p class="stays">` line).

In `apps/web/src/scripts/home.ts`:
1. Imports: remove `forgetSky`, `keepSky`, `loadKeptSky` from the kept-sky import (keep `type KeptSky`); remove `findCity` from the places import if nothing else uses it; add:

```ts
import { prefillBirthForm } from './birth-form';
import { editIdFromHash, homeProfiles, type HomeProfiles, keptSkyOf } from './home-profile';
import { migrateKeptSky } from '../lib/storage/migrate-kept-sky';
import { onProfilesChange } from '../lib/storage/device';
import { openProfileStore } from '../lib/storage/profiles';
```

2. Remove `const keepRow = ...` and every `keepRow.hidden = ...` line. Add `const keptText = must<HTMLElement>(form, '[data-kept-text]');` and `const notice = must<HTMLElement>(form, '[data-notice]');`.
3. Replace `let kept: KeptSky | null = loadKeptSky();` with `let kept: KeptSky | null = null;` and `let natal: Body[] | null = kept ? bodies(new Date(kept.at)) : null;` with `let natal: Body[] | null = null;`. Add `let profiles: HomeProfiles | null = null;`, `let activeId: string | null = null;`, `let editingId: string | null = null;`, `let keeps = true;`.
4. Add near the end of `startHome` (before the final layout call):

```ts
  async function showActive(): Promise<void> {
    if (!profiles) return;
    const active = await profiles.active();
    activeId = active?.id ?? null;
    kept = active ? keptSkyOf(active) : null;
    natal = kept ? bodies(new Date(kept.at)) : null;
    if (mode === 'now') renderer.setNatal(natal);
    writeEvents();
  }

  void (async () => {
    const store = await openProfileStore();
    keeps = store.persistent;
    await migrateKeptSky(store);
    profiles = homeProfiles(store);
    await showActive();
    if (location.hash === '#forgotten') {
      notice.textContent = 'Everything this site kept on this device is gone.';
      history.replaceState(null, '', location.pathname);
    }
    const editId = editIdFromHash(location.hash);
    const editing = editId ? await profiles.get(editId) : undefined;
    if (editing) {
      editingId = editing.id;
      prefillBirthForm(form, { details: editing.details, sex: editing.sex, label: editing.label });
      form.scrollIntoView({ block: 'start' });
    }
    onProfilesChange((change) => {
      if (change.type === 'forgotten') location.reload();
      else void showActive();
    });
  })();
```

5. In the `yuhd:birth` listener (Task 13), after starting `rewind(...)`, save:

```ts
    if (profiles) {
      void profiles.save((event as CustomEvent<BirthConfirmed>).detail, editingId).then((profile) => {
        editingId = null;
        activeId = profile.id;
        kept = keptSkyOf(profile);
        natal = bodies(new Date(kept.at));
        keptText.textContent = keeps
          ? 'Kept on this device.'
          : "This window can't keep your sky. It's gone when you close it.";
        keptRow.hidden = false;
        writeEvents();
        layout();
      });
    }
```

6. Replace the `[data-forget]` click handler body with:

```ts
    if (profiles && activeId) void profiles.forget(activeId);
    kept = null;
    natal = null;
    activeId = null;
    renderer.setNatal(null);
    keptRow.hidden = true;
    writeEvents();
```

7. Delete the `[data-keep]` click handler and the `prefillFromKept` function and its call.
8. In the layout selector, `.keep:not([hidden])` stays; `.stays` stays.

- [ ] **Step 6: Check the whole flow by hand**

`pnpm --filter @yuhd/web build`, then `wrangler dev`: fill the form, confirm, see "Kept on this device. Your profiles · Forget it"; reload and see the dashed rings of the kept sky on today's arc; open `/profiles` and see the profile; click "Edit birth details", change the time, confirm, and check `/profiles` shows one profile with the new time; "Forget it" clears the rings. Repeat in a Safari private window: the kept row says the window can't keep the sky.

- [ ] **Step 7: Lint, test, commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test`
Expected: pass.

```bash
git add apps/web
git commit -m "feat(web): the home page keeps confirmed births as profiles" -m "Looks right now saves the birth as the active profile, whose sky returns as dashed rings on today's arc. Editing from the profiles page updates the same profile. An old kept sky moves into a profile on first visit, and a window that can't keep anything says so." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 20: Installable, and saved charts offline

**Files:**
- Create: `apps/web/public/manifest.webmanifest`, `apps/web/scripts/icons.ts`, `apps/web/public/icons/*.png` (generated, committed)
- Create: `apps/web/sw/sw.js`, `apps/web/scripts/precache.ts`, `apps/web/scripts/precache.test.ts`, `apps/web/src/scripts/register-sw.ts`
- Modify: `apps/web/scripts/postbuild.ts`, `apps/web/src/layouts/Base.astro`, `apps/web/vitest.config.ts`

**Interfaces:**
- Produces: `precacheList(files: readonly string[]): string[]` (paths under `dist`, as URLs); `dist/sw.js` with `self.__YUHD__ = { VERSION, PRECACHE }` prepended.

- [ ] **Step 1: Write the failing test**

`apps/web/scripts/precache.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { precacheList } from './precache.ts';

describe('precacheList', () => {
  it('takes the pages, the bundled code and styles and the icons, never the engine, fonts or place data', () => {
    const files = [
      'index.html',
      'profiles.html',
      '404.html',
      'gone.html',
      'engine-check.html',
      '_astro/index.AbC.css',
      '_astro/home.DeF.js',
      '_astro/places.GhI.json',
      '_astro/ysabeau-latin.JkL.woff2',
      'engine/worker-abc.js',
      'engine/sepl_18-x.se1',
      'icons/icon-192.png',
      'manifest.webmanifest',
      'favicon.svg',
      'og.png',
      '_headers',
      'sitemap.xml',
    ];
    expect(precacheList(files)).toEqual([
      '/',
      '/profiles',
      '/404',
      '/_astro/index.AbC.css',
      '/_astro/home.DeF.js',
      '/icons/icon-192.png',
      '/manifest.webmanifest',
      '/favicon.svg',
    ]);
  });
});
```

Add `'sw/**/*.test.ts'` is not needed; the node project already includes `scripts/**/*.test.ts`.

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/precache.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the precache list, the worker and the registration**

`apps/web/scripts/precache.ts`:

```ts
const PAGES: Readonly<Record<string, string>> = { 'index.html': '/', 'profiles.html': '/profiles', '404.html': '/404' };

/** What the service worker stores at install: the pages a visitor may open offline and the small files they need. */
export function precacheList(files: readonly string[]): string[] {
  const list: string[] = [];
  for (const file of files) {
    const page = PAGES[file];
    if (page) list.push(page);
    else if (/^_astro\/.*\.(css|js)$/.test(file)) list.push(`/${file}`);
    else if (/^icons\/.*\.png$/.test(file) || file === 'manifest.webmanifest' || file === 'favicon.svg') list.push(`/${file}`);
  }
  return list;
}
```

`apps/web/sw/sw.js`:

```js
// The build prepends self.__YUHD__ = { VERSION, PRECACHE } (scripts/postbuild.ts).
const { VERSION, PRECACHE } = self.__YUHD__ ?? { VERSION: 'dev', PRECACHE: [] };
const SHELL = `yuhd-shell-${VERSION}`;
const RUNTIME = 'yuhd-runtime';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('yuhd-shell-') && key !== SHELL).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(SHELL);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(RUNTIME);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (/^\/(_astro|engine|icons)\//.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});
```

`apps/web/src/scripts/register-sw.ts`:

```ts
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.warn('yuhd: the offline cache could not start', error);
    });
  });
}
```

In `apps/web/scripts/postbuild.ts`, after writing `_headers`, add:

```ts
import { precacheList } from './precache.ts';
import { buildCommit } from '../src/lib/build-info.ts';

const all = readdirSync(DIST, { recursive: true, encoding: 'utf8' }).map((file) => file.split('\\').join('/'));
const injected = `self.__YUHD__ = ${JSON.stringify({ VERSION: buildCommit().slice(0, 12), PRECACHE: precacheList(all) })};\n`;
writeFileSync(join(DIST, 'sw.js'), injected + readFileSync(new URL('../sw/sw.js', import.meta.url), 'utf8'));
console.log(`postbuild: wrote dist/sw.js precaching ${precacheList(all).length} files`);
```

(merge the imports with the existing ones at the top of the file).

In `apps/web/src/layouts/Base.astro`, add to `<head>`: `<link rel="manifest" href="/manifest.webmanifest" />` and `<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />`; and before `</body>`:

```astro
    <script>
      import '../scripts/register-sw';
    </script>
```

`apps/web/public/manifest.webmanifest`:

```json
{
  "name": "yuhd",
  "short_name": "yuhd",
  "description": "One sky, three readings.",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#050507",
  "theme_color": "#03050b",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

- [ ] **Step 4: Make the icons from the mark**

`apps/web/scripts/icons.ts`:

```ts
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = new URL('../public/icons/', import.meta.url).pathname;
const MARK = `<svg viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
  <line x1="15" y1="1" x2="15" y2="37" stroke="#f1ead9" stroke-width="1.4"/>
  <ellipse cx="15" cy="19" rx="13" ry="6.5" transform="rotate(-18 15 19)" stroke="#f1ead9" stroke-width="1.4"/>
  <circle cx="26.2" cy="15" r="2" fill="#f2a65a"/>
</svg>`;
const SIZES: [string, number, number][] = [
  ['icon-192.png', 192, 0.62],
  ['icon-512.png', 512, 0.62],
  ['icon-maskable-512.png', 512, 0.46],
  ['apple-touch-icon.png', 180, 0.6],
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  for (const [name, size, share] of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const markHeight = Math.round(size * share);
    await page.setContent(
      `<body style="margin:0;background:#03050b;display:grid;place-items:center;width:${size}px;height:${size}px">` +
        MARK.replace('<svg ', `<svg height="${markHeight}" `) +
        '</body>',
    );
    await page.screenshot({ path: `${OUT}${name}` });
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('wrote public/icons');
```

(This page is rendered locally by Playwright, not served, so its inline style is not subject to the site's CSP.)

Run: `node apps/web/scripts/icons.ts` and look at the four PNGs: the mark centered on night zenith, the maskable one with room to spare inside its safe circle.

- [ ] **Step 5: Run the tests and see it work**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/precache.test.ts && pnpm --filter @yuhd/web build && head -c 300 apps/web/dist/sw.js`
Expected: PASS; `dist/sw.js` begins with `self.__YUHD__ = {"VERSION":"…","PRECACHE":["/","/profiles","/404",…`.

With `wrangler dev`, load `/`, then in DevTools → Application: the service worker is activated and the manifest has no errors; go offline, reload `/` and `/profiles`: both render.

- [ ] **Step 6: Lint, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web
git commit -m "feat(web): installable, and the site and saved profiles open offline" -m "A small service worker stores the pages and their code at install, serves pages network-first so a deploy shows on the next visit, and keeps hashed files and the engine once fetched. The landing page never makes it fetch the engine. Icons are rendered from the mark." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 21: End-to-end, accessibility and Lighthouse in CI

**Files:**
- Create: `apps/web/playwright.config.ts`, `apps/web/e2e/helpers.ts`, `apps/web/e2e/home.spec.ts`, `apps/web/e2e/profiles.spec.ts`, `apps/web/e2e/offline.spec.ts`, `apps/web/e2e/a11y.spec.ts`, `apps/web/e2e/engine.spec.ts`, `apps/web/lighthouserc.json`
- Modify: `apps/web/package.json`, `.github/workflows/site.yml`

**Interfaces:**
- Consumes: everything in Stages 2–5.
- Produces: `pnpm --filter @yuhd/web e2e`, `pnpm --filter @yuhd/web lighthouse`; CI job `e2e` that `deploy` needs.

- [ ] **Step 1: Add the tools and the config**

```bash
pnpm --filter @yuhd/web add -D -E @axe-core/playwright@4.14.1 @lhci/cli@0.18.0
```

`apps/web/package.json` scripts: `"e2e": "playwright test"`, `"lighthouse": "lhci autorun"`.

`apps/web/playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

// A port of our own: a shared :3000 has been taken by a sibling app before and silently served the wrong site.
const PORT = 4417;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env['CI'] ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: {
    command: `pnpm exec wrangler dev --port ${PORT} --ip 127.0.0.1`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'phone-chromium', use: { ...devices['Pixel 7'] } },
  ],
});
```

- [ ] **Step 2: Write the end-to-end tests**

`apps/web/e2e/helpers.ts` (a helper module, so no spec file imports another and registers its tests twice):

```ts
import type { Page } from '@playwright/test';

export async function enterBirth(page: Page, options: { date: string; time: string; place: string; pick: RegExp }): Promise<void> {
  await page.goto('/');
  await page.locator('#born-date').fill(options.date);
  await page.locator('#born-time').fill(options.time);
  await page.locator('#born-place').fill(options.place);
  await page.getByRole('option', { name: options.pick }).first().click();
  await page.getByRole('button', { name: 'Read my sky' }).click();
}
```

`apps/web/e2e/home.spec.ts`:

```ts
import { expect, test } from '@playwright/test';
import { enterBirth } from './helpers';

test('the landing page never loads the engine', async ({ page }) => {
  const engine: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/engine/')) engine.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await enterBirth(page, { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.waitForLoadState('networkidle');
  expect(engine).toEqual([]);
});

test('a confirmed birth is kept and comes back after a reload', async ({ page }) => {
  await enterBirth(page, { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ });
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  await page.reload();
  const saved = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const open = indexedDB.open('yuhd');
        open.onsuccess = () => {
          const count = open.result.transaction('profiles').objectStore('profiles').count();
          count.onsuccess = () => resolve(count.result);
        };
      }),
  );
  expect(saved).toBe(1);
});

test('the keyboard alone fills and confirms the form', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'keyboard run on desktop');
  await page.goto('/');
  await page.locator('#born-date').focus();
  await page.keyboard.type('12301990');
  await page.keyboard.press('Tab');
  await page.keyboard.type('1049P');
  await page.keyboard.press('Tab');
  await page.keyboard.type('kyoto');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.getByText('read as UTC+9 (Japan Standard Time).')).toBeVisible();
});
```

`apps/web/e2e/profiles.spec.ts`:

```ts
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { enterBirth } from './helpers';

test('profiles: rename, export, delete, import, forget everything', async ({ page }) => {
  await enterBirth(page, { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.getByRole('link', { name: 'Your profiles' }).click();
  await expect(page.getByRole('heading', { name: 'Your profiles' })).toBeVisible();

  const name = page.getByLabel(/^Name of /);
  await name.fill('Kyoto test');
  await name.blur();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export all' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  const file = JSON.parse(readFileSync(path, 'utf8'));
  expect(file).toMatchObject({ format: 'yuhd', version: 1, profiles: [{ label: 'Kyoto test' }] });

  await page.getByRole('button', { name: 'Delete Kyoto test' }).click();
  await page.getByRole('button', { name: 'Yes, delete Kyoto test' }).click();
  await expect(page.getByText('No profiles on this device yet.')).toBeVisible();

  await page.getByLabel('Import a .yuhd file').setInputFiles(path);
  await expect(page.getByText('Imported 1 profile.')).toBeVisible();
  await expect(page.getByLabel('Name of Kyoto test')).toBeVisible();

  await page.getByRole('button', { name: 'Forget everything' }).click();
  await page.getByRole('button', { name: 'Yes, forget everything on this device' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Everything this site kept on this device is gone.')).toBeVisible();
});
```

`apps/web/e2e/offline.spec.ts`:

```ts
import { expect, test } from '@playwright/test';
import { enterBirth } from './helpers';

test('saved profiles open offline', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'service workers are checked in Chromium');
  await enterBirth(page, { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/ });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.goto('/profiles');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your profiles' })).toBeVisible();
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
  await context.setOffline(false);
});
```

`apps/web/e2e/a11y.spec.ts`:

```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const path of ['/', '/profiles', '/gone', '/no-such-page', '/engine-check']) {
  test(`no serious accessibility problems on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} nodes`)).toEqual([]);
  });
}
```

`apps/web/e2e/engine.spec.ts`:

```ts
import { expect, test } from '@playwright/test';

test('the engine starts under the real headers', async ({ page }) => {
  await page.goto('/engine-check');
  await expect(page.locator('[data-engine-status]')).toHaveAttribute('data-state', 'ready', { timeout: 45_000 });
  await expect(page.locator('[data-engine-status]')).toContainText('Swiss Ephemeris 2.10.04');
});
```

- [ ] **Step 3: Lighthouse**

`apps/web/lighthouserc.json`:

```json
{
  "ci": {
    "collect": {
      "startServerCommand": "pnpm exec wrangler dev --port 4419 --ip 127.0.0.1",
      "startServerReadyPattern": "Ready on",
      "url": ["http://localhost:4419/", "http://localhost:4419/profiles"],
      "numberOfRuns": 3,
      "settings": { "preset": "perf", "formFactor": "mobile", "screenEmulation": { "mobile": true, "width": 390, "height": 844, "deviceScaleFactor": 3 } }
    },
    "assert": {
      "assertMatrix": [
        { "matchingUrlPattern": "http://localhost:4419/$", "assertions": { "categories:performance": ["error", { "minScore": 0.9 }] } },
        { "matchingUrlPattern": ".*", "assertions": { "categories:accessibility": ["error", { "minScore": 0.95 }] } }
      ]
    },
    "upload": { "target": "filesystem", "outputDir": "./.lighthouseci" }
  }
}
```

Add `apps/web/.lighthouseci/` and `apps/web/test-results/` and `apps/web/playwright-report/` to `.gitignore`.

(`/chart` joins this list in part 2.)

- [ ] **Step 4: Run them**

Run: `pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web exec playwright install --with-deps chromium webkit && pnpm --filter @yuhd/web e2e && pnpm --filter @yuhd/web lighthouse`
Expected: every e2e test passes in its projects; Lighthouse passes both assertions. If performance on `/` is under 0.9, open the report in `.lighthouseci/`, fix the largest contributor (it is usually the font payload or the sky's first frame) and rerun; do not lower the threshold.

- [ ] **Step 5: Run them in CI before deploying**

In `.github/workflows/site.yml`, add after the `web` job:

```yaml
  e2e:
    needs: web
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with: { node-version: 26, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - uses: actions/download-artifact@v4
        with:
          name: web-dist
          path: apps/web/dist
      - run: pnpm --filter @yuhd/web exec playwright install --with-deps chromium webkit
      - run: pnpm --filter @yuhd/web e2e
      - run: pnpm --filter @yuhd/web lighthouse
```

and change the deploy job's `needs: web` to `needs: [web, e2e]`.

- [ ] **Step 6: Commit**

```bash
pnpm lint
git add .gitignore .github/workflows/site.yml apps/web
git commit -m "test(web): end-to-end, accessibility and Lighthouse gates before every deploy" -m "Playwright runs the birth form, profiles, export and import, forget everything, offline and the engine under the real Worker headers on a desktop and two phones. axe allows no serious problems, Lighthouse holds mobile performance at 90 on the landing page and accessibility at 95, and the landing page is checked never to fetch the engine." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

Update Stage 5 **Status** to Complete.

---

## Stage 6: Chart data and the chart design

**Goal:** everything the chart page shows, as tested data (facts with citation IDs, sensitivity sentences, window variations, the now strip, conventions, cross-tradition links, "what this is" lines, meaning slots); then approved mockups of the chart page.
**Success Criteria:** every fact's IDs are in the engine's closed ID set for that chart; window charts never show a guessed value; the maintainer approves the mockups.
**Tests:** `src/lib/chart/*.test.ts` (node, against envelopes the real engine computes).
**Status:** Not Started

### Task 22: Names, facts and sensitivity sentences

**Files:**
- Create: `apps/web/src/lib/chart/names.ts`, `apps/web/src/lib/chart/sensitivity-text.ts`, `apps/web/src/lib/chart/sensitivity-text.test.ts`, `apps/web/src/lib/chart/facts.ts`, `apps/web/src/lib/chart/facts.test.ts`
- Create: `apps/web/scripts/chart-fixtures.ts`, `apps/web/src/lib/chart/fixtures/exact.json`, `apps/web/src/lib/chart/fixtures/window.json`, `apps/web/src/lib/chart/fixtures/timing.json` (generated, committed)

**Interfaces:**
- Consumes: `ChartEnvelope`, `TimingReport`, `SensitivityEntry` types and, in tests and the fixture script, `loadRuntime`, `buildChart`, `computeSensitivity`, `withSensitivity`, `timing`, `enumerateIds` from `@yuhd/engine`.
- Produces:
  - name tables in `names.ts`: `HD_TYPE_NAMES`, `STRATEGY`, `AUTHORITY_NAMES`, `DEFINITION_NAMES`, `CENTER_NAMES`, `HD_BODY_NAMES`, `GRAHA_NAMES`, `SIGN_NAMES`, `nakshatraName(n)`, `DIGNITY_NAMES`, `STEMS`, `BRANCHES`, `TEN_GOD_NAMES`, `ELEMENT_NAMES`, `pillarName(stem, branch)`, `PILLAR_LABELS`, and the derived types `HdType`, `HdAuthority`, `HdDefinition`, `Center`, `HdBody`, `Graha`, `Sign`, `Nakshatra`, `Dignity`, `Stem`, `Branch`, `TenGod`, `Element`.
  - `holdsText(entry: Pick<SensitivityEntry, 'holdsBeforeSeconds' | 'holdsAfterSeconds'>): string`
  - `FactKind`, `Fact = { key: string; kind: FactKind; ids: string[]; label: string; value: string | null; detail: string | null; holds: string | null; variation: string | null }`, `FactGroup = { system: 'human-design' | 'jyotish' | 'jyotish-d9' | 'jyotish-d10' | 'bazi'; title: string; facts: Fact[] }`, `chartFacts(envelope: ChartEnvelope): FactGroup[]`.

- [ ] **Step 1: Generate the fixtures from the real engine**

`apps/web/scripts/chart-fixtures.ts`:

```ts
import { writeFileSync } from 'node:fs';
import { buildChart, computeSensitivity, loadRuntime, timing, withSensitivity } from '@yuhd/engine';

const OUT = new URL('../src/lib/chart/fixtures/', import.meta.url);
const runtime = await loadRuntime();
const exactInput = { time: { known: true as const, utc: '1990-12-30T13:49:32Z' }, lat: 35.68, lon: 139.69, sex: 'female' as const };
const windowInput = {
  time: { known: false as const, windowStartUtc: '1990-12-29T15:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
  lat: 35.68,
  lon: 139.69,
  sex: 'female' as const,
};
const exact = withSensitivity(buildChart(runtime, exactInput), computeSensitivity(runtime, exactInput));
const window = buildChart(runtime, windowInput);
writeFileSync(new URL('exact.json', OUT), `${JSON.stringify(exact, null, 2)}\n`);
writeFileSync(new URL('window.json', OUT), `${JSON.stringify(window, null, 2)}\n`);
writeFileSync(new URL('timing.json', OUT), `${JSON.stringify(timing(runtime, exact, '2026-12-18T00:00:00Z', 120), null, 2)}\n`);
console.log('wrote src/lib/chart/fixtures (engine', exact.engine.version, ')');
```

Run: `mkdir -p apps/web/src/lib/chart/fixtures && node apps/web/scripts/chart-fixtures.ts`
Expected: three JSON files. (They hold bare instants under no name, the same Tokyo instant the engine bench uses. Rerun this script whenever the engine version changes; the facts tests compare against the engine's own ID enumeration, so a stale fixture shows up as an ID mismatch, not a silent pass.) Add `"!**/src/lib/chart/fixtures"` to the `files.includes` list in `biome.json` so the generated JSON isn't reformatted.

- [ ] **Step 2: Write the failing tests**

`apps/web/src/lib/chart/sensitivity-text.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { holdsText } from './sensitivity-text.ts';

describe('holdsText', () => {
  it.each([
    [540, 540, 'Holds if your birth time is right within ±9 minutes.'],
    [240, 720, 'Holds if your birth time is right within ±4 minutes: 4 minutes earlier or 12 minutes later.'],
    [null, 3720, 'Holds if your birth time is right within ±1 hour 2 minutes: more than 12 hours earlier or 1 hour 2 minutes later.'],
    [30, 600, 'Holds only if your birth time is right to the minute: less than a minute earlier or 10 minutes later.'],
    [null, null, 'Holds for any birth time within 12 hours either way.'],
  ] as const)('%s s before, %s s after', (before, after, text) => {
    expect(holdsText({ holdsBeforeSeconds: before, holdsAfterSeconds: after })).toBe(text);
  });
});
```

`apps/web/src/lib/chart/facts.test.ts`:

```ts
import { type ChartEnvelope, enumerateIds } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import exactJson from './fixtures/exact.json';
import windowJson from './fixtures/window.json';
import { chartFacts } from './facts.ts';
import { HD_TYPE_NAMES } from './names.ts';

const exact = exactJson as unknown as ChartEnvelope;
const window = windowJson as unknown as ChartEnvelope;

describe('chartFacts', () => {
  it.each([
    ['exact', exact],
    ['window', window],
  ])('cites only IDs the engine enumerates for the %s chart', (_name, envelope) => {
    const allowed = new Set(enumerateIds(envelope));
    const ids = chartFacts(envelope).flatMap((group) => group.facts.flatMap((fact) => fact.ids));
    expect(ids.filter((id) => !allowed.has(id))).toEqual([]);
    expect(ids.length).toBeGreaterThan(60);
  });

  it('gives every fact a unique key', () => {
    const keys = chartFacts(exact).flatMap((group) => group.facts.map((fact) => fact.key));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('names the Human Design type and its strategy, with its sensitivity', () => {
    const type = chartFacts(exact)[0]?.facts.find((fact) => fact.key === 'hd.type');
    const raw = exact.humanDesign.type;
    expect(raw).not.toBeNull();
    expect(type).toMatchObject({ value: raw && HD_TYPE_NAMES[raw], ids: [`hd:type:${raw}`] });
    expect(type?.detail).toMatch(/^Strategy: /);
    expect(type?.holds).toMatch(/^Holds /);
  });

  it('never guesses on a window chart: missing values carry a variation or need a time', () => {
    const facts = chartFacts(window).flatMap((group) => group.facts);
    const missing = facts.filter((fact) => fact.value === null);
    expect(missing.length).toBeGreaterThan(0);
    for (const fact of missing) expect(fact.variation, fact.key).toMatch(/^(Depends on your birth time: |Needs an exact birth time\.|Not shown)/);
    expect(facts.find((fact) => fact.key === 'jy.ascendant')?.variation).toBe('Needs an exact birth time.');
    expect(facts.find((fact) => fact.key === 'bz.hour')?.variation).toBe('Needs an exact birth time.');
    expect(facts.every((fact) => fact.holds === null)).toBe(true);
  });

  it('shows varying window facts with their shares', () => {
    const facts = chartFacts(window).flatMap((group) => group.facts);
    const varying = facts.filter((fact) => fact.variation?.startsWith('Depends'));
    for (const fact of varying) expect(fact.variation).toMatch(/\(\d+%\)/);
  });

  it('lists the four pillars with Han characters', () => {
    const bazi = chartFacts(exact).find((group) => group.system === 'bazi');
    const pillars = bazi?.facts.filter((fact) => fact.kind === 'bz-pillar') ?? [];
    expect(pillars.map((fact) => fact.label)).toEqual(['Year pillar', 'Month pillar', 'Day pillar', 'Hour pillar']);
    for (const fact of pillars) expect(fact.value).toMatch(/^[一-鿿]{2} /);
  });
});
```

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart`
Expected: FAIL, modules not found. (`resolveJsonModule` comes with Astro's strictest tsconfig; if not, add it.)

- [ ] **Step 3: Write the names**

`apps/web/src/lib/chart/names.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';

type Hd = ChartEnvelope['humanDesign'];
type Jy = ChartEnvelope['jyotish'];
type Bz = ChartEnvelope['bazi'];
type Pillar = NonNullable<Bz['pillars']['day']>;
export type HdType = NonNullable<Hd['type']>;
export type HdAuthority = NonNullable<Hd['authority']>;
export type HdDefinition = NonNullable<Hd['definition']>;
export type Center = Hd['centers'][number]['center'];
export type HdBody = Hd['activations'][number]['body'];
export type Graha = Jy['grahas'][number]['graha'];
export type Sign = NonNullable<Jy['grahas'][number]['sign']>;
export type Nakshatra = NonNullable<Jy['grahas'][number]['nakshatra']>;
export type Dignity = NonNullable<Jy['grahas'][number]['dignity']>;
export type Stem = Pillar['stem'];
export type Branch = Pillar['branch'];
export type TenGod = NonNullable<Pillar['tenGod']>;
export type Element = Pillar['element'];
export type PillarName = keyof Bz['pillars'];

export const HD_TYPE_NAMES: Readonly<Record<HdType, string>> = {
  generator: 'Generator',
  'manifesting-generator': 'Manifesting Generator',
  projector: 'Projector',
  manifestor: 'Manifestor',
  reflector: 'Reflector',
};

export const STRATEGY: Readonly<Record<HdType, string>> = {
  generator: 'to respond',
  'manifesting-generator': 'to respond, then inform',
  projector: 'to wait for the invitation',
  manifestor: 'to inform before acting',
  reflector: 'to wait a full lunar cycle',
};

export const AUTHORITY_NAMES: Readonly<Record<HdAuthority, string>> = {
  emotional: 'Emotional',
  sacral: 'Sacral',
  splenic: 'Splenic',
  'ego-manifested': 'Ego, manifested',
  'ego-projected': 'Ego, projected',
  'self-projected': 'Self-projected',
  mental: 'Mental (outer authority)',
  lunar: 'Lunar',
};

export const DEFINITION_NAMES: Readonly<Record<HdDefinition, string>> = {
  none: 'No definition',
  single: 'Single definition',
  split: 'Split definition',
  'triple-split': 'Triple split',
  'quadruple-split': 'Quadruple split',
};

export const CENTER_NAMES: Readonly<Record<Center, string>> = {
  head: 'Head',
  ajna: 'Ajna',
  throat: 'Throat',
  g: 'G center',
  heart: 'Heart',
  sacral: 'Sacral',
  spleen: 'Spleen',
  'solar-plexus': 'Solar plexus',
  root: 'Root',
};

export const HD_BODY_NAMES: Readonly<Record<HdBody, string>> = {
  sun: 'Sun',
  earth: 'Earth',
  moon: 'Moon',
  'north-node': 'North Node',
  'south-node': 'South Node',
  mercury: 'Mercury',
  venus: 'Venus',
  mars: 'Mars',
  jupiter: 'Jupiter',
  saturn: 'Saturn',
  uranus: 'Uranus',
  neptune: 'Neptune',
  pluto: 'Pluto',
};

export const GRAHA_NAMES: Readonly<Record<Graha, string>> = {
  sun: 'Sun',
  moon: 'Moon',
  mars: 'Mars',
  mercury: 'Mercury',
  jupiter: 'Jupiter',
  venus: 'Venus',
  saturn: 'Saturn',
  rahu: 'Rahu',
  ketu: 'Ketu',
};

export const SIGN_NAMES: Readonly<Record<Sign, string>> = {
  aries: 'Aries',
  taurus: 'Taurus',
  gemini: 'Gemini',
  cancer: 'Cancer',
  leo: 'Leo',
  virgo: 'Virgo',
  libra: 'Libra',
  scorpio: 'Scorpio',
  sagittarius: 'Sagittarius',
  capricorn: 'Capricorn',
  aquarius: 'Aquarius',
  pisces: 'Pisces',
};

export function nakshatraName(nakshatra: Nakshatra): string {
  return nakshatra
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export const DIGNITY_NAMES: Readonly<Record<Dignity, string>> = {
  exalted: 'exalted',
  debilitated: 'debilitated',
  moolatrikona: 'in its moolatrikona',
  own: 'in its own sign',
  friend: "in a friend's sign",
  neutral: 'in a neutral sign',
  enemy: "in an enemy's sign",
};

export const ELEMENT_NAMES: Readonly<Record<Element, string>> = {
  wood: 'Wood',
  fire: 'Fire',
  earth: 'Earth',
  metal: 'Metal',
  water: 'Water',
};

export const STEMS: Readonly<Record<Stem, { han: string; pinyin: string }>> = {
  jia: { han: '甲', pinyin: 'jiǎ' },
  yi: { han: '乙', pinyin: 'yǐ' },
  bing: { han: '丙', pinyin: 'bǐng' },
  ding: { han: '丁', pinyin: 'dīng' },
  wu: { han: '戊', pinyin: 'wù' },
  ji: { han: '己', pinyin: 'jǐ' },
  geng: { han: '庚', pinyin: 'gēng' },
  xin: { han: '辛', pinyin: 'xīn' },
  ren: { han: '壬', pinyin: 'rén' },
  gui: { han: '癸', pinyin: 'guǐ' },
};

export const BRANCHES: Readonly<Record<Branch, { han: string; pinyin: string; animal: string }>> = {
  zi: { han: '子', pinyin: 'zǐ', animal: 'Rat' },
  chou: { han: '丑', pinyin: 'chǒu', animal: 'Ox' },
  yin: { han: '寅', pinyin: 'yín', animal: 'Tiger' },
  mao: { han: '卯', pinyin: 'mǎo', animal: 'Rabbit' },
  chen: { han: '辰', pinyin: 'chén', animal: 'Dragon' },
  si: { han: '巳', pinyin: 'sì', animal: 'Snake' },
  wu: { han: '午', pinyin: 'wǔ', animal: 'Horse' },
  wei: { han: '未', pinyin: 'wèi', animal: 'Goat' },
  shen: { han: '申', pinyin: 'shēn', animal: 'Monkey' },
  you: { han: '酉', pinyin: 'yǒu', animal: 'Rooster' },
  xu: { han: '戌', pinyin: 'xū', animal: 'Dog' },
  hai: { han: '亥', pinyin: 'hài', animal: 'Pig' },
};

export const TEN_GOD_NAMES: Readonly<Record<TenGod, { han: string; english: string }>> = {
  'bi-jian': { han: '比肩', english: 'Friend' },
  'jie-cai': { han: '劫财', english: 'Rob Wealth' },
  'shi-shen': { han: '食神', english: 'Eating God' },
  'shang-guan': { han: '伤官', english: 'Hurting Officer' },
  'pian-cai': { han: '偏财', english: 'Indirect Wealth' },
  'zheng-cai': { han: '正财', english: 'Direct Wealth' },
  'qi-sha': { han: '七杀', english: 'Seven Killings' },
  'zheng-guan': { han: '正官', english: 'Direct Officer' },
  'pian-yin': { han: '偏印', english: 'Indirect Resource' },
  'zheng-yin': { han: '正印', english: 'Direct Resource' },
};

export const PILLAR_LABELS: Readonly<Record<PillarName, string>> = {
  year: 'Year pillar',
  month: 'Month pillar',
  day: 'Day pillar',
  hour: 'Hour pillar',
};

export function pillarName(stem: Stem, branch: Branch): string {
  return `${STEMS[stem].han}${BRANCHES[branch].han} ${STEMS[stem].pinyin} ${BRANCHES[branch].pinyin}`;
}
```

- [ ] **Step 4: Write the sensitivity sentence**

`apps/web/src/lib/chart/sensitivity-text.ts`:

```ts
import type { SensitivityEntry } from '@yuhd/engine';

const plural = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? '' : 's'}`;

function duration(seconds: number): string {
  if (seconds < 60) return 'less than a minute';
  if (seconds < 3600) return plural(Math.floor(seconds / 60), 'minute');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return minutes > 0 ? `${plural(hours, 'hour')} ${plural(minutes, 'minute')}` : plural(hours, 'hour');
}

const side = (seconds: number | null): string => (seconds === null ? 'more than 12 hours' : duration(seconds));

/** How far the birth time can move before a conclusion changes (the engine scans 12 hours each way). */
export function holdsText(entry: Pick<SensitivityEntry, 'holdsBeforeSeconds' | 'holdsAfterSeconds'>): string {
  const { holdsBeforeSeconds: before, holdsAfterSeconds: after } = entry;
  if (before === null && after === null) return 'Holds for any birth time within 12 hours either way.';
  const least = Math.min(before ?? Number.POSITIVE_INFINITY, after ?? Number.POSITIVE_INFINITY);
  const head = least < 60 ? 'Holds only if your birth time is right to the minute' : `Holds if your birth time is right within ±${duration(least)}`;
  return before === after ? `${head}.` : `${head}: ${side(before)} earlier or ${side(after)} later.`;
}
```

- [ ] **Step 5: Write the facts**

`apps/web/src/lib/chart/facts.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import {
  AUTHORITY_NAMES,
  BRANCHES,
  CENTER_NAMES,
  DEFINITION_NAMES,
  DIGNITY_NAMES,
  ELEMENT_NAMES,
  GRAHA_NAMES,
  HD_BODY_NAMES,
  HD_TYPE_NAMES,
  type HdAuthority,
  type HdDefinition,
  type HdType,
  nakshatraName,
  PILLAR_LABELS,
  type PillarName,
  pillarName,
  SIGN_NAMES,
  type Sign,
  STEMS,
  type Stem,
  type Branch,
  STRATEGY,
  TEN_GOD_NAMES,
} from './names.ts';
import { holdsText } from './sensitivity-text.ts';

type SensitivityKey = keyof NonNullable<ChartEnvelope['sensitivity']>;

export type FactKind =
  | 'hd-type'
  | 'hd-authority'
  | 'hd-profile'
  | 'hd-definition'
  | 'hd-center'
  | 'hd-channel'
  | 'hd-cross'
  | 'hd-activation'
  | 'jy-ascendant'
  | 'jy-graha'
  | 'jy-varga'
  | 'bz-pillar'
  | 'bz-day-master'
  | 'bz-strength'
  | 'bz-balance'
  | 'bz-favorable'
  | 'bz-clash'
  | 'bz-luck';

export type Fact = {
  /** Unique within a chart and stable across recomputes. */
  key: string;
  kind: FactKind;
  /** The citation IDs this fact stands for: meaning slots and highlighting. Empty when the value depends on the time. */
  ids: string[];
  label: string;
  /** Null when it depends on the birth time or needs an exact one; then `variation` says which. */
  value: string | null;
  detail: string | null;
  /** The sensitivity sentence, for exact birth times. */
  holds: string | null;
  /** For windows: the possible values with their shares, or why there is no value. */
  variation: string | null;
};

export type FactGroup = {
  system: 'human-design' | 'jyotish' | 'jyotish-d9' | 'jyotish-d10' | 'bazi';
  title: string;
  facts: Fact[];
};

const NEEDS_TIME = 'Needs an exact birth time.';
const SIDE = { personality: 'Personality', design: 'Design' } as const;
const PILLARS: readonly PillarName[] = ['year', 'month', 'day', 'hour'];

function holds(e: ChartEnvelope, key: SensitivityKey): string | null {
  const entry = e.sensitivity?.[key];
  return entry ? holdsText(entry) : null;
}

function variation(e: ChartEnvelope, key: string, format: (value: string) => string): string | null {
  const v = e.windowVariation?.[key];
  if (!v || v.kept !== null) return null;
  const options = v.values.map((x) => `${format(x.value)} (${Math.round(x.share * 100)}%)`);
  return `Depends on your birth time: ${options.join(' or ')}.`;
}

function fact(partial: Partial<Fact> & Pick<Fact, 'key' | 'kind' | 'label' | 'value'>): Fact {
  return { ids: [], detail: null, holds: null, variation: null, ...partial };
}

const stemBranch = (id: string): string => {
  const [stem, branch] = id.split('-') as [Stem, Branch];
  return STEMS[stem] && BRANCHES[branch] ? pillarName(stem, branch) : id;
};

function humanDesign(e: ChartEnvelope): FactGroup {
  const hd = e.humanDesign;
  const facts: Fact[] = [
    fact({
      key: 'hd.type',
      kind: 'hd-type',
      label: 'Type',
      value: hd.type ? HD_TYPE_NAMES[hd.type] : null,
      ids: hd.type ? [`hd:type:${hd.type}`] : [],
      detail: hd.type ? `Strategy: ${STRATEGY[hd.type]}` : null,
      holds: holds(e, 'hd-type'),
      variation: variation(e, 'hd.type', (v) => HD_TYPE_NAMES[v as HdType] ?? v),
    }),
    fact({
      key: 'hd.authority',
      kind: 'hd-authority',
      label: 'Authority',
      value: hd.authority ? AUTHORITY_NAMES[hd.authority] : null,
      ids: hd.authority ? [`hd:authority:${hd.authority}`] : [],
      holds: holds(e, 'hd-authority'),
      variation: variation(e, 'hd.authority', (v) => AUTHORITY_NAMES[v as HdAuthority] ?? v),
    }),
    fact({
      key: 'hd.profile',
      kind: 'hd-profile',
      label: 'Profile',
      value: hd.profile ? `${hd.profile.personality}/${hd.profile.design}` : null,
      ids: hd.profile ? [`hd:profile:${hd.profile.personality}-${hd.profile.design}`] : [],
      holds: holds(e, 'hd-profile'),
      variation: variation(e, 'hd.profile', (v) => v.replace('-', '/')),
    }),
    fact({
      key: 'hd.definition',
      kind: 'hd-definition',
      label: 'Definition',
      value: hd.definition ? DEFINITION_NAMES[hd.definition] : null,
      ids: hd.definition ? [`hd:definition:${hd.definition}`] : [],
      variation: variation(e, 'hd.definition', (v) => DEFINITION_NAMES[v as HdDefinition] ?? v),
    }),
    ...hd.centers.map((c) =>
      fact({
        key: `hd.center.${c.center}`,
        kind: 'hd-center',
        label: CENTER_NAMES[c.center],
        value: c.state,
        ids: c.state ? [`hd:center:${c.center}:${c.state}`] : [],
        variation: variation(e, `hd.center.${c.center}`, (v) => v),
      }),
    ),
    ...(hd.channels ?? []).map(([lo, hi]) =>
      fact({ key: `hd.channel.${lo}-${hi}`, kind: 'hd-channel', label: 'Channel', value: `${lo}–${hi}`, ids: [`hd:channel:${lo}-${hi}`] }),
    ),
    ...Object.entries(e.windowVariation ?? {})
      .filter(([key, v]) => key.startsWith('hd.channel.') && v.kept === null)
      .map(([key]) =>
        fact({
          key,
          kind: 'hd-channel',
          label: `Channel ${key.slice('hd.channel.'.length).replace('-', '–')}`,
          value: null,
          variation: variation(e, key, (v) => v),
        }),
      ),
    fact({
      key: 'hd.cross',
      kind: 'hd-cross',
      label: 'Incarnation cross',
      value: hd.cross?.name ?? null,
      ids: hd.cross ? [`hd:cross:${hd.cross.angle}:${hd.cross.gates.join('-')}`] : [],
      variation: variation(e, 'hd.cross', (v) => v),
    }),
    ...hd.activations.map((a) => {
      const key = `hd.${a.side}.${a.body}`;
      const ids = a.gate === null ? [] : [`hd:gate:${a.gate}`, ...(a.line === null ? [] : [`hd:${a.side}:${a.body}:${a.gate}.${a.line}`])];
      return fact({
        key,
        kind: 'hd-activation',
        label: `${SIDE[a.side]} ${HD_BODY_NAMES[a.body]}`,
        value: a.gate === null ? null : a.line === null ? `gate ${a.gate}` : `${a.gate}.${a.line}`,
        ids,
        variation:
          a.gate === null
            ? variation(e, `${key}.gate`, (v) => `gate ${v}`)
            : a.line === null
              ? variation(e, `${key}.line`, (v) => `line ${v}`)
              : null,
      });
    }),
  ];
  return { system: 'human-design', title: 'Human Design', facts };
}

function jyotish(e: ChartEnvelope): FactGroup {
  const jy = e.jyotish;
  const lagna = jy.lagna;
  const facts: Fact[] = [
    fact({
      key: 'jy.ascendant',
      kind: 'jy-ascendant',
      label: 'Ascendant',
      value: lagna ? `${SIGN_NAMES[lagna.sign]} · ${nakshatraName(lagna.nakshatra)} pada ${lagna.pada}` : null,
      ids: lagna ? [`jy:lagna:sign:${lagna.sign}`, `jy:lagna:nakshatra:${lagna.nakshatra}:${lagna.pada}`] : [],
      holds: holds(e, 'ascendant-sign'),
      variation: lagna ? null : NEEDS_TIME,
    }),
    ...jy.grahas.map((g) => {
      const ids: string[] = [];
      if (g.sign) ids.push(`jy:${g.graha}:sign:${g.sign}`);
      if (g.nakshatra && g.pada !== null) ids.push(`jy:${g.graha}:nakshatra:${g.nakshatra}:${g.pada}`);
      if (g.house !== null) ids.push(`jy:${g.graha}:house:${g.house}`);
      if (g.dignity) ids.push(`jy:${g.graha}:dignity:${g.dignity}`);
      if (g.retrograde) ids.push(`jy:${g.graha}:retrograde`);
      const detail = [
        g.nakshatra ? `${nakshatraName(g.nakshatra)}${g.pada === null ? '' : ` pada ${g.pada}`}` : null,
        g.house === null ? null : `house ${g.house}`,
        g.dignity ? DIGNITY_NAMES[g.dignity] : null,
        g.retrograde ? 'retrograde' : null,
      ].filter(Boolean);
      return fact({
        key: `jy.${g.graha}`,
        kind: 'jy-graha',
        label: GRAHA_NAMES[g.graha],
        value: g.sign ? `${SIGN_NAMES[g.sign]}${g.degree === null ? '' : ` ${Math.floor(g.degree)}°`}` : null,
        ids,
        detail: detail.length > 0 ? detail.join(' · ') : null,
        holds: g.graha === 'moon' ? holds(e, 'moon-nakshatra') : null,
        variation: g.sign
          ? g.nakshatra
            ? null
            : variation(e, `jy.${g.graha}.nakshatra`, (v) => nakshatraName(v as never))
          : variation(e, `jy.${g.graha}.sign`, (v) => SIGN_NAMES[v as Sign] ?? v),
      });
    }),
  ];
  return { system: 'jyotish', title: 'Jyotish', facts };
}

function varga(e: ChartEnvelope, which: 'd9' | 'd10'): FactGroup {
  const jy = e.jyotish;
  const lagnaSign = jy.lagna?.[which] ?? null;
  const facts: Fact[] = [
    fact({
      key: `jy.${which}.ascendant`,
      kind: 'jy-varga',
      label: 'Ascendant',
      value: lagnaSign ? SIGN_NAMES[lagnaSign] : null,
      ids: lagnaSign ? [`jy:lagna:${which}:${lagnaSign}`] : [],
      variation: lagnaSign ? null : NEEDS_TIME,
    }),
    ...jy.grahas.map((g) => {
      const sign = g[which];
      return fact({
        key: `jy.${which}.${g.graha}`,
        kind: 'jy-varga',
        label: GRAHA_NAMES[g.graha],
        value: sign ? SIGN_NAMES[sign] : null,
        ids: sign ? [`jy:${g.graha}:${which}:${sign}`, ...(which === 'd9' && g.vargottama ? [`jy:${g.graha}:vargottama`] : [])] : [],
        detail: which === 'd9' && g.vargottama ? 'vargottama: the same sign as in the birth chart' : null,
        variation: sign ? null : variation(e, `jy.${g.graha}.${which}`, (v) => SIGN_NAMES[v as Sign] ?? v),
      });
    }),
  ];
  return { system: which === 'd9' ? 'jyotish-d9' : 'jyotish-d10', title: which === 'd9' ? 'D9 (navamsa)' : 'D10 (dasamsa)', facts };
}

function bazi(e: ChartEnvelope): FactGroup {
  const bz = e.bazi;
  const facts: Fact[] = PILLARS.map((name) => {
    const p = bz.pillars[name];
    if (!p) {
      return fact({
        key: `bz.${name}`,
        kind: 'bz-pillar',
        label: PILLAR_LABELS[name],
        value: null,
        variation: name === 'hour' ? NEEDS_TIME : variation(e, `bz.${name}`, stemBranch),
      });
    }
    const hidden = p.hidden.map((h) => `${STEMS[h.stem].han} ${STEMS[h.stem].pinyin}`).join(', ');
    const tenGod = p.tenGod ? TEN_GOD_NAMES[p.tenGod].english : null;
    return fact({
      key: `bz.${name}`,
      kind: 'bz-pillar',
      label: PILLAR_LABELS[name],
      value: pillarName(p.stem, p.branch),
      ids: [
        `bz:pillar:${name}:${p.stem}-${p.branch}`,
        ...(p.tenGod ? [`bz:ten-god:${name}:${p.tenGod}`] : []),
        ...p.hidden.map((h) => `bz:hidden:${name}:${h.stem}`),
      ],
      detail: [`${p.polarity} ${ELEMENT_NAMES[p.element].toLowerCase()} over the ${BRANCHES[p.branch].animal}`, tenGod, hidden ? `hidden: ${hidden}` : null]
        .filter(Boolean)
        .join(' · '),
      holds: holds(e, `bz-${name}` as SensitivityKey),
    });
  });
  const dm = bz.dayMaster;
  if (dm) {
    facts.push(
      fact({
        key: 'bz.day-master',
        kind: 'bz-day-master',
        label: 'Day master',
        value: `${STEMS[dm.stem].han} ${STEMS[dm.stem].pinyin}, ${dm.polarity} ${ELEMENT_NAMES[dm.element].toLowerCase()}`,
        ids: [`bz:day-master:${dm.stem}`],
      }),
    );
  }
  const b = bz.balance;
  if (b) {
    facts.push(
      fact({ key: 'bz.strength', kind: 'bz-strength', label: 'Day master strength', value: b.strength, ids: [`bz:strength:${b.strength}`] }),
      fact({
        key: 'bz.balance',
        kind: 'bz-balance',
        label: 'Element balance',
        value: (Object.keys(ELEMENT_NAMES) as (keyof typeof ELEMENT_NAMES)[])
          .map((el) => `${ELEMENT_NAMES[el]} ${b.weights[el]}`)
          .join(' · '),
        ids: [
          ...b.strongest.map((el) => `bz:element:strongest:${el}`),
          ...b.weakest.map((el) => `bz:element:weakest:${el}`),
          ...b.missing.map((el) => `bz:element:missing:${el}`),
        ],
      }),
      fact({ key: 'bz.favorable', kind: 'bz-favorable', label: 'Favorable element', value: ELEMENT_NAMES[b.favorable], ids: [`bz:favorable:${b.favorable}`] }),
    );
  }
  for (const [x, y] of bz.clashes) {
    facts.push(
      fact({
        key: `bz.clash.${x}-${y}`,
        kind: 'bz-clash',
        label: 'Clash',
        value: `${PILLAR_LABELS[x]} and ${PILLAR_LABELS[y].toLowerCase()}`,
        ids: [`bz:clash:${x}-${y}`],
      }),
    );
  }
  if (bz.luck) {
    const luck = bz.luck;
    facts.push(
      ...luck.pillars.map((p, i) => {
        const start = p.startRange
          ? `${p.startRange.earliestUtc.slice(0, 4)}–${p.startRange.latestUtc.slice(0, 4)}`
          : p.startUtc.slice(0, 4);
        return fact({
          key: `bz.luck.${i}`,
          kind: 'bz-luck',
          label: `Luck pillar from ${start}`,
          value: pillarName(p.stem, p.branch),
          ids: [`bz:luck:${p.stem}-${p.branch}`],
          detail: i === 0 ? `Luck pillars run ${luck.direction}.` : null,
        });
      }),
    );
  } else {
    facts.push(
      fact({
        key: 'bz.luck',
        kind: 'bz-luck',
        label: 'Luck pillars',
        value: null,
        variation:
          e.input.sex === null
            ? 'Not shown: sex was skipped, and it sets which way they run.'
            : (variation(e, 'bz.month', stemBranch) ?? NEEDS_TIME),
      }),
    );
  }
  return { system: 'bazi', title: 'BaZi', facts };
}

export function chartFacts(envelope: ChartEnvelope): FactGroup[] {
  return [humanDesign(envelope), jyotish(envelope), varga(envelope, 'd9'), varga(envelope, 'd10'), bazi(envelope)];
}
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart`
Expected: PASS. An ID-closure failure names the offending ID; fix the fact that built it, never the test.

- [ ] **Step 7: Lint, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add biome.json apps/web/scripts/chart-fixtures.ts apps/web/src/lib/chart
git commit -m "feat(web): chart facts with citation IDs, sensitivity sentences and window variations" -m "Every value the chart page shows, as data: named in plain English with Han and pinyin for BaZi, tied to the engine's closed citation IDs (a test checks every ID against the engine's own enumeration), with how far the birth time can move for exact times and the possible values with their shares for windows. Nothing time-dependent is ever guessed." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 23: The now strip, conventions, "what this is" lines and meaning slots

**Files:**
- Create: `apps/web/src/lib/chart/now.ts`, `apps/web/src/lib/chart/now.test.ts`, `apps/web/src/lib/chart/conventions.ts`, `apps/web/src/lib/chart/conventions.test.ts`, `apps/web/src/content/what-this-is.ts`, `apps/web/src/content/what-this-is.test.ts`, `apps/web/src/lib/chart/meanings.ts`, `apps/web/src/lib/chart/meanings.test.ts`, `apps/web/src/content/meanings/.gitkeep`

**Interfaces:**
- Consumes: `TimingReport`, `ChartEnvelope`, `ConventionsOverride` types; names (Task 22); `FactKind` (Task 22).
- Produces:
  - `NowLine = { key: string; kind: NowKind; ids: string[]; label: string; value: string; dates: string }`, `NowKind = 'jy-maha' | 'jy-antar' | 'jy-pratyantar' | 'bz-luck-now' | 'bz-annual' | 'sky-turning'`; `nowStrip(report: TimingReport, options?: { timeZone?: string; limit?: number }): { now: NowLine[]; ahead: NowLine[] }`.
  - `ConventionChoice = { system: 'jyotish' | 'humanDesign' | 'bazi'; field: string; label: string; options: { value: string | number; label: string }[]; current: string | number; isDefault: boolean }`; `conventionChoices(envelope): ConventionChoice[]`; `withChoice(override, system, field, value): ConventionsOverride`; `conventionsLine(envelope, override): string`; `DEFAULTS`.
  - `WHAT_THIS_IS: Readonly<Record<FactKind | NowKind, string>>`.
  - `meaningFor(id: string): string | null`; `meaningLookup(modules: Record<string, { meanings: Record<string, string> }>): (id: string) => string | null`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/chart/now.test.ts`:

```ts
import { enumerateIds, type TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import timingJson from './fixtures/timing.json';
import { nowStrip } from './now.ts';

const report = timingJson as unknown as TimingReport;

describe('nowStrip', () => {
  const strip = nowStrip(report, { timeZone: 'UTC' });

  it('shows the current dasha levels, luck pillar and year pillar with their dates', () => {
    expect(strip.now.map((line) => line.kind)).toEqual(['jy-maha', 'jy-antar', 'jy-pratyantar', 'bz-luck-now', 'bz-annual']);
    for (const line of strip.now) expect(line.dates).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4} to [A-Z][a-z]+ \d{1,2}, \d{4}$/);
  });

  it('lists at most four turning points ahead, in date order', () => {
    expect(strip.ahead.length).toBeGreaterThan(0);
    expect(strip.ahead.length).toBeLessThanOrEqual(4);
  });

  it('cites only IDs the engine enumerates for the timing report', () => {
    const allowed = new Set([...enumerateIds(report)]);
    const ids = [...strip.now, ...strip.ahead].flatMap((line) => line.ids);
    const notTiming = ids.filter((id) => !allowed.has(id) && !id.startsWith('jy:dasha:') && !id.startsWith('bz:luck:'));
    expect(notTiming).toEqual([]);
  });
});
```

(`jy:dasha:<maha>` and `bz:luck:<stem>-<branch>` belong to the chart's ID set, not the timing report's; spec: readings accept the union.)

`apps/web/src/lib/chart/conventions.test.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import exactJson from './fixtures/exact.json';
import { conventionChoices, conventionsLine, withChoice } from './conventions.ts';

const exact = exactJson as unknown as ChartEnvelope;

describe('conventions', () => {
  it('lists every switchable convention with its current value', () => {
    const choices = conventionChoices(exact);
    expect(choices.map((c) => `${c.system}.${c.field}`)).toEqual([
      'jyotish.ayanamsa',
      'jyotish.node',
      'jyotish.dashaYearDays',
      'humanDesign.node',
      'bazi.dayRollover',
      'bazi.luckStart',
    ]);
    expect(choices.every((c) => c.isDefault)).toBe(true);
  });

  it('keeps only fields that differ from the defaults', () => {
    const changed = withChoice({}, 'jyotish', 'node', 'true');
    expect(changed).toEqual({ jyotish: { node: 'true' } });
    expect(withChoice(changed, 'jyotish', 'node', 'mean')).toEqual({});
  });

  it('says the conventions in one line, and when they changed', () => {
    expect(conventionsLine(exact, {})).toBe(
      `Lahiri ayanamsa · Jyotish mean node · sidereal-year dashas · Human Design true node · BaZi day from 23:00 · engine ${exact.engine.version} (${exact.engine.commit.slice(0, 7)})`,
    );
    expect(conventionsLine(exact, { humanDesign: { node: 'mean' } })).toMatch(/· changed from default$/);
  });
});
```

`apps/web/src/content/what-this-is.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { WHAT_THIS_IS } from './what-this-is.ts';

describe('what this is', () => {
  it('has a plain line for every kind of fact, without claiming physics', () => {
    for (const [kind, line] of Object.entries(WHAT_THIS_IS)) {
      expect(line.length, kind).toBeGreaterThan(40);
      expect(line, kind).not.toMatch(/\b(energy field|vibration|influences? you|causes?)\b/i);
    }
  });
});
```

`apps/web/src/lib/chart/meanings.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { meaningLookup } from './meanings.ts';

describe('meaningLookup', () => {
  it('finds a meaning by citation ID across content files, and nothing for an unknown ID', () => {
    const lookup = meaningLookup({
      '../../content/meanings/hd.json': { meanings: { 'hd:authority:sacral': 'Your gut answers before your head does.' } },
      '../../content/meanings/bz.json': { meanings: { 'bz:day-master:jia': 'Tall timber.' } },
    });
    expect(lookup('hd:authority:sacral')).toBe('Your gut answers before your head does.');
    expect(lookup('bz:day-master:jia')).toBe('Tall timber.');
    expect(lookup('jy:moon:sign:leo')).toBeNull();
  });
});
```

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart src/content`
Expected: FAIL, modules not found.

- [ ] **Step 2: Write the now strip**

`apps/web/src/lib/chart/now.ts`:

```ts
import type { TimingReport } from '@yuhd/engine';
import { GRAHA_NAMES, pillarName } from './names.ts';

export type NowKind = 'jy-maha' | 'jy-antar' | 'jy-pratyantar' | 'bz-luck-now' | 'bz-annual' | 'sky-turning';
export type NowLine = { key: string; kind: NowKind; ids: string[]; label: string; value: string; dates: string };

function day(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone });
}

export function nowStrip(report: TimingReport, options: { timeZone?: string; limit?: number } = {}): { now: NowLine[]; ahead: NowLine[] } {
  const tz = options.timeZone;
  const span = (p: { startUtc: string; endUtc: string }): string => `${day(p.startUtc, tz)} to ${day(p.endUtc, tz)}`;
  const now: NowLine[] = [];
  const d = report.current.dasha;
  if (d) {
    now.push(
      { key: 'now.maha', kind: 'jy-maha', ids: [`jy:dasha:${d.maha}`], label: 'Maha dasha', value: GRAHA_NAMES[d.maha], dates: span(d.mahaPeriod) },
      { key: 'now.antar', kind: 'jy-antar', ids: [`jy:dasha:${d.maha}:${d.antar}`], label: 'Antar dasha', value: GRAHA_NAMES[d.antar], dates: span(d.antarPeriod) },
      {
        key: 'now.pratyantar',
        kind: 'jy-pratyantar',
        ids: [`jy:dasha:${d.maha}:${d.antar}:${d.pratyantar}`],
        label: 'Pratyantar dasha',
        value: GRAHA_NAMES[d.pratyantar],
        dates: span(d.pratyantarPeriod),
      },
    );
  }
  const luck = report.current.luck;
  if (luck) {
    now.push({ key: 'now.luck', kind: 'bz-luck-now', ids: [`bz:luck:${luck.stem}-${luck.branch}`], label: 'Luck pillar', value: pillarName(luck.stem, luck.branch), dates: span(luck) });
  }
  const year = report.current.annual;
  now.push({
    key: 'now.annual',
    kind: 'bz-annual',
    ids: [`bz:annual:${year.year}:${year.stem}-${year.branch}`],
    label: 'This year',
    value: pillarName(year.stem, year.branch),
    dates: span(year),
  });

  const asOf = Date.parse(report.asOfUtc);
  const ahead: { at: number; line: NowLine }[] = [];
  for (const p of report.turningPoints) {
    if (p.kind === 'maha' || p.kind === 'luck') {
      const at = Date.parse(p.atUtc);
      if (at <= asOf) continue;
      const line: NowLine =
        p.kind === 'maha'
          ? { key: `ahead.maha.${p.atUtc}`, kind: 'sky-turning', ids: [`jy:dasha:${p.lord}`], label: 'Next maha dasha', value: GRAHA_NAMES[p.lord], dates: day(p.atUtc, tz) }
          : { key: `ahead.luck.${p.atUtc}`, kind: 'sky-turning', ids: [`bz:luck:${p.stem}-${p.branch}`], label: 'Next luck pillar', value: pillarName(p.stem, p.branch), dates: day(p.atUtc, tz) };
      ahead.push({ at, line });
    } else {
      const hits = p.hitsUtc.filter((hit) => Date.parse(hit) > asOf);
      const first = hits[0];
      if (!first) continue;
      const id = p.kind === 'saturn-return' ? `sky:saturn-return:${p.n}` : 'sky:uranus-opposition';
      const label = p.kind === 'saturn-return' ? `Saturn return ${p.n}` : 'Uranus opposition';
      ahead.push({
        at: Date.parse(first),
        line: { key: `ahead.${id}`, kind: 'sky-turning', ids: [id], label, value: hits.length > 1 ? `${hits.length} passes` : 'one pass', dates: hits.map((hit) => day(hit, tz)).join(', ') },
      });
    }
  }
  ahead.sort((a, b) => a.at - b.at);
  return { now, ahead: ahead.slice(0, options.limit ?? 4).map((entry) => entry.line) };
}
```

- [ ] **Step 3: Write the conventions**

`apps/web/src/lib/chart/conventions.ts`:

```ts
import type { ChartEnvelope, ConventionsOverride } from '@yuhd/engine';

type System = 'jyotish' | 'humanDesign' | 'bazi';
export type ConventionChoice = {
  system: System;
  field: string;
  label: string;
  options: { value: string | number; label: string }[];
  current: string | number;
  isDefault: boolean;
};

/** The engine's defaults (packages/engine/src/envelope/conventions.ts, DEFAULT_CONVENTIONS). */
export const DEFAULTS = {
  jyotish: { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 },
  humanDesign: { node: 'true' },
  bazi: { dayRollover: '23:00', luckStart: 'default' },
} as const;

const TABLE: readonly Omit<ConventionChoice, 'current' | 'isDefault'>[] = [
  {
    system: 'jyotish',
    field: 'ayanamsa',
    label: 'Ayanamsa',
    options: [
      { value: 'lahiri', label: 'Lahiri' },
      { value: 'true-citra', label: 'True Chitra' },
      { value: 'raman', label: 'Raman' },
      { value: 'krishnamurti', label: 'Krishnamurti' },
      { value: 'true-pushya', label: 'True Pushya' },
    ],
  },
  { system: 'jyotish', field: 'node', label: 'Node (Jyotish)', options: [{ value: 'mean', label: 'Mean' }, { value: 'true', label: 'True' }] },
  {
    system: 'jyotish',
    field: 'dashaYearDays',
    label: 'Dasha year',
    options: [
      { value: 365.256364, label: 'Sidereal year (365.256364 days)' },
      { value: 365.25, label: 'Julian year (365.25 days)' },
      { value: 365.2425, label: 'Gregorian year (365.2425 days)' },
    ],
  },
  { system: 'humanDesign', field: 'node', label: 'Node (Human Design)', options: [{ value: 'true', label: 'True' }, { value: 'mean', label: 'Mean' }] },
  {
    system: 'bazi',
    field: 'dayRollover',
    label: 'Day begins',
    options: [
      { value: '23:00', label: 'At 23:00 (zi hour)' },
      { value: '00:00', label: 'At midnight' },
    ],
  },
  {
    system: 'bazi',
    field: 'luckStart',
    label: 'Luck pillar start',
    options: [
      { value: 'default', label: '3 days = 1 year' },
      { value: 'china95', label: 'China 95' },
      { value: 'lunar-sect1', label: 'Lunar, sect 1' },
      { value: 'lunar-sect2', label: 'Lunar, sect 2' },
    ],
  },
];

const defaultOf = (system: System, field: string): string | number =>
  (DEFAULTS[system] as Readonly<Record<string, string | number>>)[field] ?? '';

export function conventionChoices(envelope: ChartEnvelope): ConventionChoice[] {
  return TABLE.map((row) => {
    const current = (envelope.conventions[row.system] as Readonly<Record<string, string | number>>)[row.field] ?? '';
    return { ...row, current, isDefault: current === defaultOf(row.system, row.field) };
  });
}

export function withChoice(override: ConventionsOverride, system: System, field: string, value: string | number): ConventionsOverride {
  const next: Record<string, Record<string, string | number>> = JSON.parse(JSON.stringify(override));
  const section = { ...(next[system] ?? {}), [field]: value };
  if (value === defaultOf(system, field)) delete section[field];
  if (Object.keys(section).length > 0) next[system] = section;
  else delete next[system];
  return next as ConventionsOverride;
}

export function conventionsLine(envelope: ChartEnvelope, override: ConventionsOverride): string {
  const c = envelope.conventions;
  const ayanamsa = TABLE[0]?.options.find((o) => o.value === c.jyotish.ayanamsa)?.label ?? c.jyotish.ayanamsa;
  const years: Record<number, string> = { 365.256364: 'sidereal-year', 365.25: 'Julian-year', 365.2425: 'Gregorian-year' };
  const parts = [
    `${ayanamsa} ayanamsa`,
    `Jyotish ${c.jyotish.node} node`,
    `${years[c.jyotish.dashaYearDays] ?? `${c.jyotish.dashaYearDays}-day`} dashas`,
    `Human Design ${c.humanDesign.node} node`,
    `BaZi day from ${c.bazi.dayRollover}`,
    `engine ${envelope.engine.version} (${envelope.engine.commit.slice(0, 7)})`,
  ];
  const changed = Object.keys(override).length > 0;
  return `${parts.join(' · ')}${changed ? ' · changed from default' : ''}`;
}
```

- [ ] **Step 4: Write the lines and the meaning slots**

`apps/web/src/content/what-this-is.ts`:

```ts
import type { FactKind } from '../lib/chart/facts';
import type { NowKind } from '../lib/chart/now';

/** One plain line per kind of fact: what it is, not what it means for you (that is a meaning, part 3c). */
export const WHAT_THIS_IS: Readonly<Record<FactKind | NowKind, string>> = {
  'hd-type': 'Your type is the broad way you meet the world in Human Design. Each type comes with a strategy for making choices.',
  'hd-authority': "Authority is how you're built to decide: the inner signal Human Design says to trust when a choice is yours.",
  'hd-profile': 'Your profile pairs two lines, one from your birth and one from about three months before, describing the role you tend to play.',
  'hd-definition': 'Definition says how your defined centers connect: all in one piece, or in separate groups that other people bridge.',
  'hd-center': 'Human Design draws nine centers. A defined one works steadily in you; an open one takes in and amplifies what is around you.',
  'hd-channel': 'A channel joins two centers when both of its gates are active in your chart. It marks a steady theme you carry.',
  'hd-cross': 'Your incarnation cross comes from the gates of your Sun and Earth, at birth and about three months before. It is read as a life theme.',
  'hd-activation': 'Each body at your birth, and about three months before it, stands in one of 64 gates and one of its six lines.',
  'jy-ascendant': 'The ascendant is the sign rising in the east at the moment you were born. Jyotish counts your houses from it.',
  'jy-graha': 'Jyotish reads nine grahas: seven planets and the two lunar nodes, Rahu and Ketu. Each sits in a sign, a nakshatra and a house.',
  'jy-varga': 'Divisional charts split each sign into parts. The D9 is read for partnership and inner strength, the D10 for work.',
  'bz-pillar': "BaZi turns the year, month, day and hour of your birth into four pillars, each one heavenly stem over one earthly branch.",
  'bz-day-master': "The stem of your day pillar is your day master, BaZi's picture of you. Everything else in the chart is read against it.",
  'bz-strength': "Strength weighs how much of your chart supports your day master against how much drains or checks it.",
  'bz-balance': 'The five elements, counted across your pillars and the stems hidden in their branches.',
  'bz-favorable': 'The favorable element is the one that would bring your chart closest to balance.',
  'bz-clash': 'A clash is two branches of your chart sitting opposite each other in the cycle of twelve, read as friction between those parts of life.',
  'bz-luck': 'Luck pillars are ten-year chapters after your birth. Which way they run depends on your year stem and your sex.',
  'jy-maha': 'Vimshottari dashas divide a life into periods ruled by the nine grahas. The maha dasha is the long chapter you are in now.',
  'jy-antar': 'Each maha dasha holds nine shorter antar dashas, one for each graha, in a fixed order.',
  'jy-pratyantar': 'Each antar dasha divides again into pratyantar dashas, a few weeks to a few months long.',
  'bz-luck-now': 'The ten-year luck pillar you are in now, read against your four birth pillars.',
  'bz-annual': 'Every year has its own pillar too, read against your chart and your current luck pillar.',
  'sky-turning': 'Turning points are dates when a long period changes, or a slow planet comes back to where it was when you were born.',
};
```

`apps/web/src/lib/chart/meanings.ts`:

```ts
type MeaningFile = { meanings: Record<string, string> };

export function meaningLookup(modules: Readonly<Record<string, MeaningFile>>): (id: string) => string | null {
  const all = new Map<string, string>();
  for (const file of Object.values(modules)) for (const [id, text] of Object.entries(file.meanings)) all.set(id, text);
  return (id) => all.get(id) ?? null;
}

/** Meanings are written in phase 3c as src/content/meanings/*.json files of { "meanings": { "<citation id>": "..." } }. */
export const meaningFor = meaningLookup(
  import.meta.glob<MeaningFile>('../../content/meanings/*.json', { eager: true, import: 'default' }),
);
```

Create the empty folder marker `apps/web/src/content/meanings/.gitkeep`.

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart src/content`
Expected: PASS. If the fixture's `asOfUtc` leaves no maha change ahead within 120 years and the ahead list is short, that is fine; the test only bounds its length.

- [ ] **Step 6: Lint, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart apps/web/src/content
git commit -m "feat(web): the now strip, convention choices, what-this-is lines and meaning slots" -m "The current dasha levels, luck pillar and year pillar with their dates, the next turning points, every switchable convention with its default, one plain line for each kind of fact, and an empty slot keyed by citation ID that the 3c meanings will fill without code changes." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 24: One body, lit in every tradition

**Files:**
- Create: `apps/web/src/lib/chart/links.ts`, `apps/web/src/lib/chart/links.test.ts`

**Interfaces:**
- Consumes: `chartFacts`, `Fact` (Task 22).
- Produces: `SkyBody = 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto' | 'north-node' | 'south-node' | 'earth'`; `BodyLinks = { body: SkyBody; label: string; factKeys: { humanDesign: string[]; jyotish: string[]; bazi: string[] }; inBirthSky: boolean }`; `bodyLinks(envelope: ChartEnvelope): BodyLinks[]`.

- [ ] **Step 1: Write the failing test**

`apps/web/src/lib/chart/links.test.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import exactJson from './fixtures/exact.json';
import { chartFacts } from './facts.ts';
import { bodyLinks } from './links.ts';

const exact = exactJson as unknown as ChartEnvelope;

describe('bodyLinks', () => {
  const links = bodyLinks(exact);
  const sun = links.find((link) => link.body === 'sun');

  it('links the Sun to both HD Suns, the Jyotish Sun and the month pillar its solar term sets', () => {
    expect(sun?.factKeys).toEqual({
      humanDesign: ['hd.personality.sun', 'hd.design.sun'],
      jyotish: ['jy.sun', 'jy.d9.sun', 'jy.d10.sun'],
      bazi: ['bz.month'],
    });
  });

  it('maps the nodes to Rahu and Ketu, and leaves outer planets out of Jyotish', () => {
    expect(links.find((link) => link.body === 'north-node')?.factKeys.jyotish).toEqual(['jy.rahu', 'jy.d9.rahu', 'jy.d10.rahu']);
    expect(links.find((link) => link.body === 'uranus')?.factKeys.jyotish).toEqual([]);
  });

  it('only points at facts that exist', () => {
    const keys = new Set(chartFacts(exact).flatMap((group) => group.facts.map((fact) => fact.key)));
    const pointed = links.flatMap((link) => [...link.factKeys.humanDesign, ...link.factKeys.jyotish, ...link.factKeys.bazi]);
    expect(pointed.filter((key) => !keys.has(key))).toEqual([]);
  });

  it('draws the Sun, Moon and planets in the birth sky, not the nodes or Earth', () => {
    expect(links.filter((link) => link.inBirthSky).map((link) => link.body)).toEqual([
      'sun',
      'moon',
      'mercury',
      'venus',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
      'pluto',
    ]);
  });
});
```

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/links.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 2: Write the links**

`apps/web/src/lib/chart/links.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { chartFacts } from './facts.ts';
import { HD_BODY_NAMES } from './names.ts';

export type SkyBody =
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto'
  | 'north-node'
  | 'south-node'
  | 'earth';
export type BodyLinks = {
  body: SkyBody;
  label: string;
  factKeys: { humanDesign: string[]; jyotish: string[]; bazi: string[] };
  inBirthSky: boolean;
};

const ORDER: readonly SkyBody[] = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'north-node', 'south-node', 'earth'];
const GRAHA: Partial<Record<SkyBody, string>> = {
  sun: 'sun',
  moon: 'moon',
  mercury: 'mercury',
  venus: 'venus',
  mars: 'mars',
  jupiter: 'jupiter',
  saturn: 'saturn',
  'north-node': 'rahu',
  'south-node': 'ketu',
};
const NOT_IN_SKY: ReadonlySet<SkyBody> = new Set(['north-node', 'south-node', 'earth']);

/** For each body, the facts it lights in each tradition: selecting one lights it everywhere it appears. */
export function bodyLinks(envelope: ChartEnvelope): BodyLinks[] {
  const keys = new Set(chartFacts(envelope).flatMap((group) => group.facts.map((fact) => fact.key)));
  const present = (list: string[]): string[] => list.filter((key) => keys.has(key));
  return ORDER.map((body) => {
    const graha = GRAHA[body];
    return {
      body,
      label: HD_BODY_NAMES[body],
      factKeys: {
        humanDesign: present([`hd.personality.${body}`, `hd.design.${body}`]),
        jyotish: graha ? present([`jy.${graha}`, `jy.d9.${graha}`, `jy.d10.${graha}`]) : [],
        bazi: body === 'sun' ? present(['bz.month']) : [],
      },
      inBirthSky: !NOT_IN_SKY.has(body),
    };
  });
}
```

- [ ] **Step 3: Run it to see it pass, lint, commit**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/links.test.ts && pnpm lint && pnpm --filter @yuhd/web check`
Expected: PASS.

```bash
git add apps/web/src/lib/chart
git commit -m "feat(web): one body linked across the three traditions" -m "Selecting a body will light its two Human Design activations, its Jyotish placement in D1, D9 and D10, and for the Sun the BaZi month pillar its solar term sets. BaZi has no planets, so the Sun is its only link; the nodes map to Rahu and Ketu." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 25: Chart mockups, approved (controller task, maintainer-gated)

Not dispatched to an implementer: the controller runs the Impeccable workflow with the maintainer in the session, following spec §5.4.

**Files:**
- Create: `docs/design/3a-chart/README.md` (the approved direction, decisions and links to the comps), the approved comp files under `docs/design/3a-chart/`

- [ ] **Step 1: Run Impeccable new-work for the chart page**

Invoke the `impeccable` skill with: "new-work: the /chart page of yuhd phase 3a (spec docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md §4 and §5). Data: apps/web/src/lib/chart/fixtures/exact.json, window.json and timing.json through the view models in apps/web/src/lib/chart (facts, now, conventions, links). Must honor DESIGN.md. Deliver comps at 390 px and 1440 px for: the birth-sky header with the confirmation line and conventions line; the bodygraph; the Jyotish South Indian chart and its North Indian toggle with D1/D9/D10; the BaZi pillars, luck timeline and element balance; the facts lists with sensitivity and 'depends on your birth time'; the now strip; the conventions panel open; the state where the Sun is selected and lit in all three charts and the sky; the reduced-motion still; the engine-failure message with Try again." Follow the skill's own steps (context, playbook, craft floor).

- [ ] **Step 2 (GATE): The maintainer reviews the comps**

Show the comps to the maintainer. Iterate until they explicitly approve. Record the approval, date and any decisions (for example the two lights for personality and design, how the birth sky crops on phones, the stardust gathering) in `docs/design/3a-chart/README.md`, and commit it with the comps:

```bash
git add docs/design/3a-chart
git commit -m "docs: approved chart page mockups for phase 3a" -m "The direction part 2 of the 3a plan builds: the birth sky over three charts drawn as light, the cross-tradition lighting, the facts and now strip, at phone and desktop sizes." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 3: Write part 2 of the plan**

With the comps approved, use superpowers:writing-plans to write `docs/superpowers/plans/2026-12-18-yuhd-site-3a-part-2.md` (spec §9 milestones 6 and 7): the `/chart` page and its Svelte components drawn to the comps, built on Tasks 22–24; recompute-on-open with `needsRecompute`; the conventions panel saving overrides; the "Open my charts" links from the home page and `/profiles`; `/chart` in Lighthouse and e2e; the finish review against the comps and `DESIGN.md`.

Update Stage 6 **Status** to Complete.
