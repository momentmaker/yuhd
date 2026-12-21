# yuhd phase 3a, part 2: the /chart page and the finish — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `/chart#<profile-id>`: the real sky at the visitor's birth with one body lit in Human Design, Jyotish and BaZi at once, the three charts drawn as light with their facts lists, the now strip and the conventions panel, all computed in the browser, kept with the profile, recomputed when the engine changes, and finished against the approved mockups.

**Architecture:** `/chart` is a static Astro page with one Svelte 5 island (`ChartPage.svelte`, `client:only="svelte"`). Everything it shows comes from plain TypeScript in `apps/web/src/lib/chart/` (view models, the birth-sky model, the chart session that talks to the engine through the shared `engineHandle`), unit-tested in Vitest's node project. Each drawing is its own focused Svelte component under `apps/web/src/components/chart/`, tested in Vitest browser mode on Chromium and WebKit. Selection is one `selected` body held by the page and passed down; components mark lit things with `data-lit` and words that lines part around with `data-sky-text` / `data-sky-tag`, which the threads layer reads.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1 (runes), TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects, `vitest-browser-svelte` 3.1.0), Playwright 1.66.0 with `@axe-core/playwright` 4.14.1, `@lhci/cli` 0.18.0 with `puppeteer-core` 26.3.0, the `@yuhd/engine` worker client, Biome, Wrangler 4.176.0.

**Spec:** `docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md` (binding; this part covers §9 milestones 6 and 7, drawing on §2, §4, §5, §6.1, §6.2 and §8). **Visual contract:** `docs/design/3a-chart/README.md` (the eight approved decisions and the notes for Part 2) with `chart.html`, `chart.css` and `chart.js` next to it, the direction contract in `apps/web/.impeccable/surfaces/src-pages-chart-astro.md`, and `DESIGN.md`.

**Builds on:** Part 1 (`docs/superpowers/plans/2026-12-18-yuhd-site-3a-part-1.md`), merged to `main`: the chart view models (`lib/chart/facts.ts`, `now.ts`, `conventions.ts`, `links.ts`, `names.ts`, `sensitivity-text.ts`, `meanings.ts`, fixtures), the engine store and messages, the profile store (`needsRecompute` is in `lib/storage/profiles.ts`), `.yuhd` files, `/profiles`, the service worker, e2e and Lighthouse in CI.

**Checked before handoff:** the code of Tasks 1–20 and of Task 21's `/profiles` link was applied to a scratch copy of `main` at d94d8a3, after the pre-flight amendments (P1–P13); every node and browser test passed on Chromium and WebKit (348 node, 258 browser), the class guard caught all nineteen clashes of the unamended components, the new label-floor and parting tests failed with their behavior removed, svelte-check reported no warnings and Biome lint no findings, and `tsc` under the strictest config found no error in the plan's files. From Tasks 22–24, `seed-device.ts` (through `seedProfile` in a throwaway Playwright run and through `seed.cjs` under Node), `cpu-calibration.ts` and its test, and the reference-time command were run. Biome formatting was not applied, and Task 21's home page and the full e2e, Lighthouse and motion runs were not.

**How to read the mockup:** `chart.js` is the behavior reference (layout numbers, colors, which element lights when). Port its geometry and numbers; never port its `innerHTML`.

## Global Constraints

- Node ≥ 26, pnpm 10.18.2. Run TypeScript scripts with `node file.ts`.
- Pin every new dependency exactly (`pnpm add -E`). Part 2 adds one: `puppeteer-core` 26.3.0 (dev, `apps/web`, Task 23).
- Biome formats and lints everything: `pnpm lint` (`biome check .`) must report 0 errors and 0 warnings. The code in this plan is formatted by hand; run `pnpm exec biome check --write <paths>` on the files a task touches before `pnpm lint`, and keep whatever Biome rewrites. `pnpm --filter @yuhd/web check` (astro check, then svelte-check with `--fail-on-warnings`) must report 0 errors and 0 warnings; svelte-check counts unused CSS selectors and accessibility warnings, so every selector in a component's `<style>` must match that component's markup (use `:global(...)` only for an ancestor class the page sets).
- Style: 2 spaces, single quotes, semicolons, trailing commas, 120 columns; file names kebab-case, Svelte components PascalCase; named exports; explicit return types on exported functions; no `any`; no non-null assertions; type guards instead of casts in app code (tests may cast fixture JSON with `as unknown as`).
- In Vitest browser tests, `page.getByText('…')` matches an element's whole text (pass `{ exact: false }` for part of it, or a regular expression); Playwright e2e tests match part of the text by default. Wrap a sentence that shares an element with a button in its own `<span>` so a test can find it.
- Svelte drops whitespace at the start of an element's content and of a `{#if}` block: write a needed leading space as `{' '}` (for example inside a visually hidden span that completes a link's name).
- `.ts` files compile under Astro's `strictest` config (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature`, `verbatimModuleSyntax`). Files in `lib/` import siblings with the `.ts` extension; Svelte files import without it, as Part 1 does.
- Svelte 5 runes only: `$props`, `$state` (`$state.raw` for objects that are replaced, never mutated: profiles, envelopes, timing reports, positions, view sizes, points, holes and threads), `$derived`, `$effect`, `$bindable`, snippets. Every island is hydrated with `client:only="svelte"`.
- CSP (spec §7.2, Part 1 Task 5): no `style="..."` attribute in any app markup and no `setAttribute('style', ...)`; dynamic styles only through Svelte `style:` directives with a dynamic value (Svelte applies them through the CSSOM, which `style-src 'self'` allows) or SVG presentation attributes; no inline event handler attributes; component styles are compiled to external CSS (`build.inlineStylesheets: 'never'`).
- Text is bound, never parsed: no `{@html}`, no `innerHTML`, `outerHTML` or `insertAdjacentHTML` in app code under `apps/web/src` (the mockup's `innerHTML` is not ported). Test files (`*.test.ts`) may build fixture DOM with `createRawSnippet` or `innerHTML`. Task 25's review checks the rule with `grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'`, which must print nothing.
- The page bundle never imports a value from `@yuhd/engine` (the index pulls the whole engine): only `import type` from `@yuhd/engine`, values from `@yuhd/engine/worker` and `@yuhd/engine/version`.
- An engine outcome of `{ status: 'stale' }` means a newer request of the same type replaced this one: it is dropped quietly, never shown as an error.
- Engine errors reach the visitor only through `engineFailureMessage`; no error code or raw message is ever shown. Storage failures become one plain sentence on the page plus a `console.warn` or `console.error` with context.
- The landing page (`/`) never requests anything under `/engine/`.
- Copy: American English; plain, warm, second person, short sentences (PRODUCT.md). Copy says what a thing is, never what it means for the visitor: meanings are phase 3c, and until a content file exists a meaning slot renders nothing at all.
- `DESIGN.md` rules hold: one Ember action per screen (on `/chart` only the failure state's "Try again"); Arc Light (#ffe2b4) only for measured sky facts; Cool Starlight (#cdd8ff) only for Human Design design (pre-birth) activations; 1px hairlines; no cards, panels or scrims; text over the sky carries the Darkness Halo; the sky's lines and the threads part around words (Sky Parts); italic is voice.
- No sky label sits on the hills (DESIGN.md, Sky Tags, as changed on `main` after this plan was drafted): every body tag and star name stays above the far ridge, which in this sky's ridges rises to at most `horizonY - SKY_LABEL_FLOOR` (60px). A tag that would sit lower drops its subline, or is not drawn. The selected body's "below the hills" mark is the one exception: on a desktop it sits at the horizon with its subline; on a phone just above the ridges, without its subline, as on the home page. Task 4 exports the floor and tests the ridges against it; Task 13 applies it and tests a low body.
- Chart components never reuse a class name that `apps/web/src/styles/global.css` defines (its home-page rules would leak in: `.threads`, `.fold`, `.top`, `.tag`, `.pillar`, `.controls`, `.drag-hint`, `.hero`, `.sky`, `.now`, `.han`, `.cite`, `.f`, `.why`, `.confirm` and the rest). The three they use on purpose are `brand`, `visually-hidden` and the Ember pill `go`. Task 9's `chart-classes.test.ts` enforces this for every chart component, and every chart component test imports `global.css` so a leaked rule shows.
- Motion: `prefers-reduced-motion` and `?still` render a settled page (no stardust, no pulses, no breathing, no twinkle, no graha transitions); animation pauses while the page is hidden.
- Privacy: the profile ID (or a can't-keep window's birth details) only ever travel in the URL fragment. Umami counts page views only.
- Fixtures name only people who have died; the chart fixtures are a synthetic Tokyo birth (December 30, 1990, 10:49 PM) and test labels are not people ("Tokyo test").
- Ports: never run anything on 3000 or 4321. e2e uses 4417 (`playwright.config.ts`), Lighthouse 4419, ad-hoc previews 4420.
- Commits: one per task unless the task says otherwise; the body says why; end every message with a `Co-Authored-By:` line naming the model that wrote the commit (for Opus 5.5: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; an implementer on another model names its own). Never put backticks in `git commit -m`. Never `--no-verify`. Never push; the controller asks the maintainer.
- Never commit `research-local/`, `.superpowers/`, `.claude/`, `.impeccable/`, `apps/web/public/engine/` or `tools/places/.cache/`.

## Review Focus

1. **A birthplace south of the equator** (Sydney, Buenos Aires): the sky faces north, as the home page does, so the Sun's path is in view and the marker, tags and threads land on it. Pinned in Task 4 (`skyLayout` faces 0° for a southern latitude).
2. **A birthplace above 66° latitude in winter** (Tromsø, December): the Sun never rises, much of the ecliptic sits below the hills, and the engine warns about the ascendant; the page draws what is up, says the warning in plain words, and never throws. Pinned in Task 4 (birth sky at 69.65° N) and Task 5 (the high-latitude line).
3. **A fragment that names a profile this device no longer has** (deleted in another tab, a stale bookmark, a link from another browser): the page says so plainly and links home and to the profiles, never spins or crashes. Pinned in Task 19 and Task 20.
4. **Convention changes in quick succession** (two clicks before the first recompute returns): the earlier engine answer is dropped as stale, the panel is disabled while it works, and only the last choice is saved. Pinned in Task 7 (stale answers are never saved) and Task 16 (the panel disables itself while busy).
5. **A long or non-Latin profile label in a can't-keep window** ("祖母 in Kyoto", 60 characters): the link that carries the birth details in the fragment round-trips every character, and the heading wraps instead of running under the sky's tags. Pinned in Task 6 (Unicode round trip) and Task 17 (the heading wraps).

## File Structure

```
packages/engine/package.json                     "./version" export, so the page knows the engine version without the engine
apps/web/
  src/lib/engine/engine-store.ts                 a failing job stops only the engine it ran on (reset race)
  src/lib/chart/conventions.ts                   typed option values only; a restated default is no change; short summary
  src/lib/chart/names.ts                         isKey/nameIn guards, cross angle names, element order
  src/lib/chart/facts.ts                         Part 1's deferred minors (no casts, notes for varying parts, houses, cross)
  src/lib/chart/sensitivity-text.ts              documents why minutes round down
  src/lib/chart/links.ts                         SKY_BODIES as the one list, GRAHA_OF and bodyOfGraha exported
  src/lib/chart/birth-sky.ts            (new)    the sky at birth: stars, the Sun's path, engine positions to horizon
  src/lib/chart/sky-view.ts             (new)    layout, projection, marker, tags, ridges, Moon phase
  src/lib/chart/header-text.ts          (new)    birth line, sky label, warnings in plain words, recompute line
  src/lib/chart/chart-link.ts           (new)    /chart#<id>, and the can't-keep window's #yuhd=<payload>
  src/lib/chart/chart-session.ts        (new)    open (recompute when older), change conventions, timing, sky positions
  src/lib/chart/testing.ts              (new)    fixtures, profiles, a fake engine and stores for tests
  src/lib/chart/bodygraph-geometry.ts   (new)    centers, the 64 gates at their conventional positions, channels
  src/lib/chart/rasi-geometry.ts        (new)    South and North Indian cells, graha placement, nakshatra ring
  src/lib/chart/han.ts                  (new)    Han runs inside a string, for lang-tagged spans
  src/lib/chart/fact-folds.ts           (new)    which facts fold under "show"
  src/lib/chart/readings.ts             (new)    the three readings of the selected body; chart meta lines
  src/lib/chart/threads.ts              (new)    thread curves from a lit placement to the sky
  src/lib/chart/text-holes.ts           (new)    the padded word boxes the sky's lines and the threads part around
  src/lib/chart/fixtures/positions.json (new)    engine positions at the fixtures' sky moments
  src/scripts/sky/stardust.ts           (new)    the birth mark's stardust, shared with the chart's gathering
  src/scripts/sky/sky-renderer.ts                uses stardust.ts (no visible change)
  src/components/chart/*.svelte         (new)    ChartPage, ChartNav, ProfileSwitcher, ChartWho, BirthSky, Readings,
                                                 BodyRow, NowStrip, Bodygraph, RasiChart, BaziFigure, FactsList, FactRow,
                                                 HanText, ConventionsPanel, ThreadsLayer, SkyBand, Gather, EngineFailure
  src/components/chart/actions.ts       (new)    selectBody (tap, hover, keyboard focus) and dragSky
  src/components/chart/figure-targets.ts (new)   points along a drawn chart for stardust to settle on
  src/components/chart/chart-classes.test.ts (new) no chart class reuses one global.css defines
  src/components/profiles/ProfilesPage.svelte    "Open charts" per profile
  src/pages/chart.astro                 (new)
  src/pages/index.astro, src/scripts/home.ts     "Open my charts"; readings headings in order
  src/pages/profiles.astro, src/styles/global.css  island min-height (CLS); chart tokens and keyframes
  scripts/position-fixtures.ts          (new)    writes fixtures/positions.json from the engine
  scripts/precache.ts                            /chart joins the offline pages
  scripts/cpu-calibration.ts            (new)    the frame test's CPU throttle, calibrated to the machine (R18)
  scripts/lighthouse.ts                          also runs the seeded Lighthouse config
  e2e/chart.spec.ts, e2e/chart-motion.spec.ts (new); e2e/helpers.ts, a11y.spec.ts, home.spec.ts, home-profiles.spec.ts
  lighthouse/seed-profile.json, lighthouse/seed-device.ts (one seeding for e2e and Lighthouse), lighthouse/seed.cjs,
  lighthouserc.seeded.json (new); lighthouserc.json, package.json
.github/workflows/site.yml                       keeps the seeded Lighthouse reports on failure
.gitignore                                       apps/web/.lighthouseci-seeded/
DESIGN.md                                        Cool Starlight and the chart page's components
```

---

## Stage 1: What the page needs to know

**Goal:** every piece of data the page draws, as tested plain TypeScript, and Part 1's carried fixes.
**Success Criteria:** the reset race, typed convention values and all Task 22/24 minors are closed with tests; the birth sky, header words, links and chart session are unit-tested against the real fixtures.
**Tests:** `pnpm --filter @yuhd/web exec vitest run --project node src/lib src/scripts`.
**Status:** Complete

### Task 1: A failing job stops only the engine it ran on

Part 1's final review left this open (Task 6a): two jobs failing on the same engine both called `reset()`, so the second could stop a fresh engine started after the first failure. `/chart` runs chart, sensitivity, timing and positions together (Task 19), so this lands first.

**Files:**
- Modify: `apps/web/src/lib/engine/engine-store.ts`
- Test: `apps/web/src/lib/engine/engine-store.test.ts`

**Interfaces:**
- Consumes: `createEngine`, `createEngineWorker`, `EngineClient`, `EngineError`, `EngineErrorCode` from `@yuhd/engine/worker`.
- Produces (unchanged signatures): `EngineHandle = { run<T>(job: (engine: EngineClient) => Promise<T>): Promise<T>; reset(): void }`, `engineHandle(factory?: EngineFactory): EngineHandle`, `shippedEngine(): EngineClient`.

- [ ] **Step 1: Write the failing test**

Add to the `describe('engineHandle', ...)` block in `apps/web/src/lib/engine/engine-store.test.ts`:

```ts
  it('a late failure from a stopped engine leaves the fresh engine running', async () => {
    const dead = fakeClient();
    const fresh = fakeClient();
    const factory = vi.fn<() => EngineClient>().mockReturnValueOnce(dead).mockReturnValueOnce(fresh);
    const handle = engineHandle(factory);
    let failLate: (error: Error) => void = () => {};
    let lateStarted = false;
    const first = handle.run(async () => {
      throw new EngineError('wasm-load-failed', 'the worker died');
    });
    const late = handle.run(
      () =>
        new Promise<never>((_resolve, reject) => {
          lateStarted = true;
          failLate = reject;
        }),
    );
    await expect(first).rejects.toMatchObject({ code: 'wasm-load-failed' });
    await vi.waitFor(() => expect(lateStarted).toBe(true));
    expect(dead.terminated).toBe(true);
    await expect(handle.run(async (engine) => engine)).resolves.toBe(fresh);

    failLate(new EngineError('wasm-load-failed', 'the worker died'));
    await expect(late).rejects.toMatchObject({ code: 'wasm-load-failed' });

    expect(fresh.terminated).toBe(false);
    await expect(handle.run(async (engine) => engine)).resolves.toBe(fresh);
    expect(factory).toHaveBeenCalledTimes(2);
  });
```

- [ ] **Step 2: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/engine/engine-store.test.ts`
Expected: FAIL on `expect(fresh.terminated).toBe(false)` (the late failure resets the fresh engine).

- [ ] **Step 3: Capture the engine per job**

Replace `apps/web/src/lib/engine/engine-store.ts` with:

```ts
import { createEngine, createEngineWorker, type EngineClient, EngineError, type EngineErrorCode } from '@yuhd/engine/worker';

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
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/engine`
Expected: PASS, all five engine-store tests and the engine-messages tests.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/engine
git commit -m "fix(web): a failing engine job stops only the engine it ran on" -m "Two jobs failing on the same worker both reset the store, so the second could stop a fresh engine started after the first. Each job now remembers which start it used and resets only if that start is still current. The chart page runs four jobs at once, so this lands before it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Convention choices take typed values, and a restated default is no change

Carried from Part 1 (Task 23 review): `withChoice` must receive the option's typed value (a select's string `"365.25"` would be saved and rejected by the engine), and `conventionsLine` called a restated default a change. The panel (Task 16) passes each option's own `value`.

**Files:**
- Modify: `apps/web/src/lib/chart/conventions.ts`
- Test: `apps/web/src/lib/chart/conventions.test.ts`

**Interfaces:**
- Consumes: `ChartEnvelope`, `ConventionsOverride` (types) from `@yuhd/engine`.
- Produces: `ConventionSystem = 'jyotish' | 'humanDesign' | 'bazi'`; `ConventionChoice` (unchanged, `system: ConventionSystem`); `conventionChoices(envelope): ConventionChoice[]`; `conventionDefault(system: ConventionSystem, field: string): string | number`; `withChoice(override, system, field, value: string | number): ConventionsOverride` (throws `"<value>" is not a choice for <system>.<field>` for anything but an offered option's own typed value); `conventionsLine(envelope, override): string`; `conventionsSummary(envelope, override): string` (`"default conventions · engine 0.1.1"` or `"changed conventions · engine 0.1.1"`); `DEFAULTS`.

- [ ] **Step 1: Write the failing tests**

In `apps/web/src/lib/chart/conventions.test.ts`, change the import to `import { conventionChoices, conventionDefault, conventionsLine, conventionsSummary, DEFAULTS, withChoice } from './conventions.ts';` and add inside `describe('conventions', ...)`:

```ts
  it('takes only the typed value of an offered option', () => {
    expect(withChoice({}, 'jyotish', 'dashaYearDays', 365.25)).toEqual({ jyotish: { dashaYearDays: 365.25 } });
    expect(() => withChoice({}, 'jyotish', 'dashaYearDays', '365.25')).toThrow(
      '"365.25" is not a choice for jyotish.dashaYearDays',
    );
    expect(() => withChoice({}, 'bazi', 'luckStart', 'china-95')).toThrow('"china-95" is not a choice for bazi.luckStart');
    expect(() => withChoice({}, 'bazi', 'hourPillar', 'x')).toThrow('No convention bazi.hourPillar');
  });

  it('does not call a restated default a change', () => {
    expect(conventionsLine(exact, { jyotish: { node: 'mean', dashaYearDays: 365.256364 } })).not.toMatch(
      /changed from default/,
    );
    expect(conventionsLine(exact, { bazi: { dayRollover: '00:00' } })).toMatch(/· changed from default$/);
  });

  it('names each default', () => {
    expect(conventionDefault('jyotish', 'ayanamsa')).toBe('lahiri');
    expect(conventionDefault('bazi', 'luckStart')).toBe('default');
  });

  it('sums the conventions up in a few words for narrow screens', () => {
    expect(conventionsSummary(exact, {})).toBe(`default conventions · engine ${exact.engine.version}`);
    expect(conventionsSummary(exact, { humanDesign: { node: 'mean' } })).toBe(
      `changed conventions · engine ${exact.engine.version}`,
    );
  });
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/conventions.test.ts`
Expected: FAIL: `conventionDefault` and `conventionsSummary` are not exported; `withChoice` accepts the string.

- [ ] **Step 3: Write the conventions module**

Replace `apps/web/src/lib/chart/conventions.ts` with the file below. The six `TABLE` rows are the current ones, unchanged. It reads sections through `valueIn` and returns a merged override checked by the `isOverride` guard, so there is no cast (the Global Constraints' rule).

```ts
import type { ChartEnvelope, ConventionsOverride } from '@yuhd/engine';

export type ConventionSystem = 'jyotish' | 'humanDesign' | 'bazi';
type System = ConventionSystem;
export type ConventionChoice = {
  system: System;
  field: string;
  label: string;
  options: { value: string | number; label: string }[];
  current: string | number;
  isDefault: boolean;
};

/** A copy of the engine's DEFAULT_CONVENTIONS, kept here so the page bundle never pulls the engine index; a test pins them together. */
export const DEFAULTS = {
  jyotish: { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 },
  humanDesign: { node: 'true' },
  bazi: { dayRollover: '23:00', luckStart: 'default' },
} as const;

const SYSTEMS: readonly System[] = ['jyotish', 'humanDesign', 'bazi'];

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
  {
    system: 'jyotish',
    field: 'node',
    label: 'Node (Jyotish)',
    options: [
      { value: 'mean', label: 'Mean' },
      { value: 'true', label: 'True' },
    ],
  },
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
  {
    system: 'humanDesign',
    field: 'node',
    label: 'Node (Human Design)',
    options: [
      { value: 'true', label: 'True' },
      { value: 'mean', label: 'Mean' },
    ],
  },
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

/** A field of a conventions section, read without trusting its shape. */
function valueIn(section: object | undefined, field: string): unknown {
  return section ? Object.entries(section).find(([key]) => key === field)?.[1] : undefined;
}

function conventionValue(source: Readonly<Record<System, object>>, system: System, field: string): string | number {
  const value = valueIn(source[system], field);
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error(`Missing convention ${system}.${field}`);
  return value;
}

const isSystem = (key: string): key is System => SYSTEMS.some((system) => system === key);

/** True when every field is a convention the engine can switch and every value one of its offered options. */
function isOverride(value: unknown): value is ConventionsOverride {
  if (typeof value !== 'object' || value === null) return false;
  return Object.entries(value).every(
    ([system, section]) =>
      isSystem(system) &&
      typeof section === 'object' &&
      section !== null &&
      Object.entries(section).every(([field, chosen]) =>
        TABLE.some((row) => row.system === system && row.field === field && row.options.some((o) => o.value === chosen)),
      ),
  );
}

export function conventionDefault(system: System, field: string): string | number {
  return conventionValue(DEFAULTS, system, field);
}

export function conventionChoices(envelope: ChartEnvelope): ConventionChoice[] {
  return TABLE.map((row) => {
    const current = conventionValue(envelope.conventions, row.system, row.field);
    return { ...row, current, isDefault: current === conventionDefault(row.system, row.field) };
  });
}

/** The offered option with exactly this value, typed as the engine expects it ("365.25" is not 365.25). */
function optionValue(system: System, field: string, value: string | number): string | number {
  const row = TABLE.find((r) => r.system === system && r.field === field);
  if (!row) throw new Error(`No convention ${system}.${field}`);
  const option = row.options.find((o) => o.value === value);
  if (!option) throw new Error(`${JSON.stringify(value)} is not a choice for ${system}.${field}`);
  return option.value;
}

export function withChoice(
  override: ConventionsOverride,
  system: System,
  field: string,
  value: string | number,
): ConventionsOverride {
  const typed = optionValue(system, field, value);
  const kept = Object.entries(override[system] ?? {}).filter(([key, v]) => key !== field && v !== undefined);
  const section = Object.fromEntries(typed === conventionDefault(system, field) ? kept : [...kept, [field, typed]]);
  const others = Object.entries(override)
    .filter(([key]) => key !== system)
    .map(([key, other]) => [key, { ...other }]);
  const next = Object.fromEntries(Object.keys(section).length > 0 ? [...others, [system, section]] : others);
  if (!isOverride(next)) throw new Error(`The conventions for ${system}.${field} came out malformed`);
  return next;
}

function isChanged(override: ConventionsOverride): boolean {
  return SYSTEMS.some((system) => {
    const defaults: Readonly<Record<string, string | number>> = DEFAULTS[system];
    return Object.entries(override[system] ?? {}).some(
      ([field, value]) => value !== undefined && value !== defaults[field],
    );
  });
}

export function conventionsLine(envelope: ChartEnvelope, override: ConventionsOverride): string {
  const c = envelope.conventions;
  const ayanamsa = TABLE[0]?.options.find((o) => o.value === c.jyotish.ayanamsa)?.label ?? c.jyotish.ayanamsa;
  const years: Record<number, string> = {
    365.256364: 'sidereal-year',
    365.25: 'Julian-year',
    365.2425: 'Gregorian-year',
  };
  const parts = [
    `${ayanamsa} ayanamsa`,
    `Jyotish ${c.jyotish.node} node`,
    `${years[c.jyotish.dashaYearDays] ?? `${c.jyotish.dashaYearDays}-day`} dashas`,
    `Human Design ${c.humanDesign.node} node`,
    `BaZi day from ${c.bazi.dayRollover}`,
    `engine ${envelope.engine.version} (${envelope.engine.commit.slice(0, 7)})`,
  ];
  return `${parts.join(' · ')}${isChanged(override) ? ' · changed from default' : ''}`;
}

export function conventionsSummary(envelope: ChartEnvelope, override: ConventionsOverride): string {
  return `${isChanged(override) ? 'changed' : 'default'} conventions · engine ${envelope.engine.version}`;
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/conventions.test.ts`
Expected: PASS, including the older tests (an empty or `undefined` override is still no change).

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/conventions.ts apps/web/src/lib/chart/conventions.test.ts
git commit -m "fix(web): convention choices take the option's typed value; a restated default is no change" -m "A string like 365.25 from a form control would have been saved and then rejected by the engine, so withChoice now accepts only an offered option's own value and says plainly when it is not one. The conventions line no longer calls a restated default a change, and a short summary serves narrow screens." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Facts without casts, with notes for every part that depends on the time

Carried from Part 1 (Task 22 and Task 24 deferred minors): a graha in a window chart dropped a varying pada, dignity or retrograde silently; window charts dropped the house without a note; a varying incarnation cross would show the engine's raw `lax:58-52-48-21`; casts weakened type safety; no test proved that every valued fact cites an ID or that a value the window did not keep never renders; `bodyLinks` had no window-chart test; `links.ts` repeated the body list by hand. The `Math.floor` item is settled here too: minutes round down on purpose (see the comment and test in Step 6).

**Files:**
- Modify: `apps/web/src/lib/chart/names.ts`, `apps/web/src/lib/chart/facts.ts`, `apps/web/src/lib/chart/sensitivity-text.ts`, `apps/web/src/lib/chart/links.ts`
- Test: `apps/web/src/lib/chart/facts.test.ts`, `apps/web/src/lib/chart/sensitivity-text.test.ts`, `apps/web/src/lib/chart/links.test.ts`

**Interfaces:**
- Consumes: `ChartEnvelope` (type), `enumerateIds` (tests only) from `@yuhd/engine`; the fixtures.
- Produces:
  - `names.ts`: `isKey<K extends string>(table: Readonly<Record<K, unknown>>, value: string): value is K`; `nameIn<K extends string>(table: Readonly<Record<K, string>>, value: string): string`; `CrossAngle`; `CROSS_ANGLE_NAMES: Readonly<Record<CrossAngle, string>>`; `ELEMENTS: readonly Element[]`; `nakshatraName(nakshatra: string): string` (now takes any string).
  - `facts.ts`: `chartFacts` (unchanged signature). Values that change: the cross reads `"Left Angle Cross of Demands"`; a window graha's detail ends with `"house needs an exact birth time"`; a window luck pillar whose start years agree reads `"Luck pillar from 1998"`.
  - `links.ts`: `SKY_BODIES` (the 13 bodies, in body-row order), `SkyBody = (typeof SKY_BODIES)[number]`, `GRAHA_OF: Readonly<Partial<Record<SkyBody, Graha>>>`, `bodyOfGraha(graha: Graha): SkyBody`, `bodyLinks` (unchanged).

- [ ] **Step 1: Write the failing facts tests**

In `apps/web/src/lib/chart/facts.test.ts`, replace the `./names.ts` import with `import { DIGNITY_NAMES, HD_TYPE_NAMES, nakshatraName, nameIn } from './names.ts';`, add after the two fixture constants:

```ts
const allFacts = (envelope: ChartEnvelope) => chartFacts(envelope).flatMap((group) => group.facts);
const byKey = (envelope: ChartEnvelope) => new Map(allFacts(envelope).map((fact) => [fact.key, fact] as const));
const GRAHAS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
```

and add these tests inside `describe('chartFacts', ...)`:

```ts
  it.each([
    ['exact', exact],
    ['window', window],
  ])('gives every %s fact that has a value at least one citation ID', (_name, envelope) => {
    expect(allFacts(envelope).filter((fact) => fact.value !== null && fact.ids.length === 0).map((f) => f.key)).toEqual(
      [],
    );
  });

  it('never shows a value the birth-time window did not keep', () => {
    const facts = byKey(window);
    const shown = (key: string): string => {
      const fact = facts.get(key);
      if (!fact) throw new Error(`no fact ${key}`);
      return `${fact.value ?? ''} · ${fact.detail ?? ''}`;
    };
    const dropped = Object.entries(window.windowVariation ?? {}).filter(([, v]) => v.kept === null);
    expect(dropped.length).toBeGreaterThan(10);
    for (const [key, variation] of dropped) {
      const values = variation.values.map((v) => v.value);
      const hd = /^hd\.(personality|design)\.([a-z-]+)\.(gate|line)$/.exec(key);
      const jy = /^jy\.([a-z]+)\.(sign|nakshatra|pada|d9|d10|dignity|retrograde)$/.exec(key);
      if (hd) {
        const value = facts.get(`hd.${hd[1]}.${hd[2]}`)?.value;
        if (hd[3] === 'gate') expect(value, key).toBeNull();
        else expect(value ?? '', key).not.toMatch(/\.\d$/);
      } else if (jy) {
        const graha = jy[1];
        const part = jy[2];
        if (part === 'd9' || part === 'd10') expect(facts.get(`jy.${part}.${graha}`)?.value, key).toBeNull();
        else if (part === 'sign') expect(facts.get(`jy.${graha}`)?.value, key).toBeNull();
        else if (part === 'nakshatra') for (const n of values) expect(shown(`jy.${graha}`), key).not.toContain(nakshatraName(n));
        else if (part === 'pada') expect(shown(`jy.${graha}`), key).not.toMatch(/pada \d/);
        else if (part === 'dignity')
          for (const d of values) expect(shown(`jy.${graha}`), key).not.toContain(nameIn(DIGNITY_NAMES, d));
        else expect(shown(`jy.${graha}`), key).not.toContain('retrograde');
      } else {
        expect(facts.get(key)?.value, key).toBeNull();
      }
    }
  });

  it('notes a varying pada, dignity or motion when the sign and nakshatra hold', () => {
    const varied: ChartEnvelope = {
      ...window,
      jyotish: {
        ...window.jyotish,
        grahas: window.jyotish.grahas.map((g) =>
          g.graha === 'sun' ? { ...g, pada: null, dignity: null, retrograde: null } : g,
        ),
      },
      windowVariation: {
        ...window.windowVariation,
        'jy.sun.pada': {
          kept: null,
          share: null,
          values: [
            { value: '1', share: 0.6, ranges: [] },
            { value: '2', share: 0.4, ranges: [] },
          ],
        },
        'jy.sun.dignity': {
          kept: null,
          share: null,
          values: [
            { value: 'friend', share: 0.7, ranges: [] },
            { value: 'neutral', share: 0.3, ranges: [] },
          ],
        },
        'jy.sun.retrograde': {
          kept: null,
          share: null,
          values: [
            { value: 'false', share: 0.9, ranges: [] },
            { value: 'true', share: 0.1, ranges: [] },
          ],
        },
      },
    };
    const sun = byKey(varied).get('jy.sun');
    expect(sun?.value).toBe('Sagittarius 14°');
    expect(sun?.detail).toBe('Purva Ashadha · house needs an exact birth time');
    expect(sun?.variation).toBe(
      "Its pada depends on your birth time: 1 (60%) or 2 (40%). Its dignity depends on your birth time: in a friend's sign (70%) or in a neutral sign (30%). Whether it is retrograde depends on your birth time: direct (90%) or retrograde (10%).",
    );
  });

  it('says the houses need an exact time on a window chart, and names them on an exact one', () => {
    const facts = byKey(window);
    for (const graha of GRAHAS) expect(facts.get(`jy.${graha}`)?.detail, graha).toMatch(/house needs an exact birth time$/);
    expect(byKey(exact).get('jy.sun')?.detail).toBe("Purva Ashadha pada 1 · house 4 · in a friend's sign");
  });

  it('names the incarnation cross with its angle', () => {
    expect(byKey(exact).get('hd.cross')?.value).toBe('Left Angle Cross of Demands');
  });

  it('names a varying cross by its angle and gates, never by the raw engine value', () => {
    const varied: ChartEnvelope = {
      ...window,
      humanDesign: { ...window.humanDesign, cross: null },
      windowVariation: {
        ...window.windowVariation,
        'hd.cross': {
          kept: null,
          share: null,
          values: [
            { value: 'lax:58-52-48-21', share: 0.6, ranges: [] },
            { value: 'jx:58-52-48-21', share: 0.4, ranges: [] },
          ],
        },
      },
    };
    expect(byKey(varied).get('hd.cross')?.variation).toBe(
      'Depends on your birth time: Left Angle Cross through gates 58, 52, 48, 21 (60%) or Juxtaposition Cross through gates 58, 52, 48, 21 (40%).',
    );
  });

  it('quotes a window luck pillar by one year when both ends agree, and by a range when they do not', () => {
    expect(byKey(window).get('bz.luck.0')?.label).toBe('Luck pillar from 1998');
    const luck = window.bazi.luck;
    if (!luck) throw new Error('the window fixture has luck pillars');
    const spread: ChartEnvelope = {
      ...window,
      bazi: {
        ...window.bazi,
        luck: {
          ...luck,
          pillars: luck.pillars.map((p, i) =>
            i === 0 ? { ...p, startRange: { earliestUtc: '1997-11-02T00:00:00Z', latestUtc: '1998-03-01T00:00:00Z' } } : p,
          ),
        },
      },
    };
    expect(byKey(spread).get('bz.luck.0')?.label).toBe('Luck pillar from 1997–1998');
  });
```

Note: the synthetic varied Sun keeps its nakshatra, so the detail names it without a pada.

- [ ] **Step 2: Write the failing links tests**

In `apps/web/src/lib/chart/links.test.ts`, add `import windowJson from './fixtures/window.json';`, `const window = windowJson as unknown as ChartEnvelope;`, change the links import to `import { bodyLinks, bodyOfGraha, SKY_BODIES } from './links.ts';`, and append:

```ts
describe('bodyLinks on a birth-time window', () => {
  const links = bodyLinks(window);

  it('only points at facts the window chart has', () => {
    const keys = new Set(chartFacts(window).flatMap((group) => group.facts.map((fact) => fact.key)));
    const pointed = links.flatMap((link) => [
      ...link.factKeys.humanDesign,
      ...link.factKeys.jyotish,
      ...link.factKeys.bazi,
    ]);
    expect(pointed.filter((key) => !keys.has(key))).toEqual([]);
  });

  it('still links the Moon everywhere when its nakshatra depends on the time, and the Sun to the month pillar', () => {
    expect(links.find((link) => link.body === 'moon')?.factKeys.jyotish).toEqual(['jy.moon', 'jy.d9.moon', 'jy.d10.moon']);
    expect(links.find((link) => link.body === 'sun')?.factKeys.bazi).toEqual(['bz.month']);
  });
});

describe('the body list', () => {
  it('is the one list the links follow, and maps grahas back to bodies', () => {
    expect(bodyLinks(exact).map((link) => link.body)).toEqual([...SKY_BODIES]);
    expect(bodyOfGraha('rahu')).toBe('north-node');
    expect(bodyOfGraha('ketu')).toBe('south-node');
    expect(bodyOfGraha('venus')).toBe('venus');
  });
});
```

- [ ] **Step 3: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/facts.test.ts src/lib/chart/links.test.ts`
Expected: FAIL: missing exports (`nameIn`, `SKY_BODIES`, `bodyOfGraha`), the cross value is `Demands`, the window house note is absent, the luck label reads `1998–1998`.

- [ ] **Step 4: Add the guards and names**

In `apps/web/src/lib/chart/names.ts`:

Add after the type exports at the top:

```ts
export type CrossAngle = NonNullable<Hd['cross']>['angle'];

/** True when the value is one of the table's keys, so the table can be read without a cast. */
export function isKey<K extends string>(table: Readonly<Record<K, unknown>>, value: string): value is K {
  return Object.hasOwn(table, value);
}

/** The table's name for an engine value, or the value itself when the table does not know it. */
export function nameIn<K extends string>(table: Readonly<Record<K, string>>, value: string): string {
  return isKey(table, value) ? table[value] : value;
}

export const CROSS_ANGLE_NAMES: Readonly<Record<CrossAngle, string>> = {
  rax: 'Right Angle Cross',
  lax: 'Left Angle Cross',
  jx: 'Juxtaposition Cross',
};
```

Change `nakshatraName`'s parameter to `nakshatra: string` (the body is unchanged), and add after `ELEMENT_NAMES`:

```ts
export const ELEMENTS: readonly Element[] = ['wood', 'fire', 'earth', 'metal', 'water'];
```

- [ ] **Step 5: Rewrite the facts**

Replace `apps/web/src/lib/chart/facts.ts` with:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import {
  AUTHORITY_NAMES,
  BRANCHES,
  CENTER_NAMES,
  CROSS_ANGLE_NAMES,
  DEFINITION_NAMES,
  DIGNITY_NAMES,
  ELEMENT_NAMES,
  ELEMENTS,
  GRAHA_NAMES,
  HD_BODY_NAMES,
  HD_TYPE_NAMES,
  isKey,
  nakshatraName,
  nameIn,
  PILLAR_LABELS,
  type PillarName,
  pillarName,
  SIGN_NAMES,
  STEMS,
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
const HOUSE_NEEDS_TIME = 'house needs an exact birth time';
const SIDE = { personality: 'Personality', design: 'Design' } as const;
const PILLARS: readonly PillarName[] = ['year', 'month', 'day', 'hour'];
const PILLAR_SENSITIVITY: Readonly<Record<PillarName, SensitivityKey>> = {
  year: 'bz-year',
  month: 'bz-month',
  day: 'bz-day',
  hour: 'bz-hour',
};

function holds(e: ChartEnvelope, key: SensitivityKey): string | null {
  const entry = e.sensitivity?.[key];
  return entry ? holdsText(entry) : null;
}

/** The values a fact takes across the birth-time window, with their shares; null when the window kept one value. */
function variation(e: ChartEnvelope, key: string, format: (value: string) => string, lead = 'Depends'): string | null {
  const v = e.windowVariation?.[key];
  if (!v || v.kept !== null) return null;
  const options = v.values.map((x) => `${format(x.value)} (${Math.round(x.share * 100)}%)`);
  return `${lead} on your birth time: ${options.join(' or ')}.`;
}

function notes(list: readonly (string | null)[]): string | null {
  const kept = list.filter((note): note is string => note !== null);
  return kept.length > 0 ? kept.join(' ') : null;
}

function fact(partial: Partial<Fact> & Pick<Fact, 'key' | 'kind' | 'label' | 'value'>): Fact {
  return { ids: [], detail: null, holds: null, variation: null, ...partial };
}

function stemBranch(id: string): string {
  const [stem = '', branch = ''] = id.split('-');
  return isKey(STEMS, stem) && isKey(BRANCHES, branch) ? pillarName(stem, branch) : id;
}

/** "lax:58-52-48-21" as words: the cross's angle and its four gates. */
function crossText(value: string): string {
  const [angle = '', gates = ''] = value.split(':');
  return isKey(CROSS_ANGLE_NAMES, angle) ? `${CROSS_ANGLE_NAMES[angle]} through gates ${gates.split('-').join(', ')}` : value;
}

function startYears(range: { earliestUtc: string; latestUtc: string } | null, startUtc: string): string {
  if (!range) return startUtc.slice(0, 4);
  const from = range.earliestUtc.slice(0, 4);
  const to = range.latestUtc.slice(0, 4);
  return from === to ? from : `${from}–${to}`;
}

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
      variation: variation(e, 'hd.type', (v) => nameIn(HD_TYPE_NAMES, v)),
    }),
    fact({
      key: 'hd.authority',
      kind: 'hd-authority',
      label: 'Authority',
      value: hd.authority ? AUTHORITY_NAMES[hd.authority] : null,
      ids: hd.authority ? [`hd:authority:${hd.authority}`] : [],
      holds: holds(e, 'hd-authority'),
      variation: variation(e, 'hd.authority', (v) => nameIn(AUTHORITY_NAMES, v)),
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
      variation: variation(e, 'hd.definition', (v) => nameIn(DEFINITION_NAMES, v)),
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
      fact({
        key: `hd.channel.${lo}-${hi}`,
        kind: 'hd-channel',
        label: 'Channel',
        value: `${lo}–${hi}`,
        ids: [`hd:channel:${lo}-${hi}`],
      }),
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
      value: hd.cross ? `${CROSS_ANGLE_NAMES[hd.cross.angle]} of ${hd.cross.name}` : null,
      ids: hd.cross ? [`hd:cross:${hd.cross.angle}:${hd.cross.gates.join('-')}`] : [],
      variation: variation(e, 'hd.cross', crossText),
    }),
    ...hd.activations.map((a) => {
      const key = `hd.${a.side}.${a.body}`;
      const ids =
        a.gate === null
          ? []
          : [`hd:gate:${a.gate}`, ...(a.line === null ? [] : [`hd:${a.side}:${a.body}:${a.gate}.${a.line}`])];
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
        g.house === null ? HOUSE_NEEDS_TIME : null,
      ].filter((part): part is string => part !== null);
      const main = g.sign
        ? g.nakshatra
          ? null
          : variation(e, `jy.${g.graha}.nakshatra`, nakshatraName)
        : variation(e, `jy.${g.graha}.sign`, (v) => nameIn(SIGN_NAMES, v));
      const pada =
        g.sign && g.nakshatra && g.pada === null ? variation(e, `jy.${g.graha}.pada`, (v) => v, 'Its pada depends') : null;
      const dignity =
        g.sign && g.dignity === null
          ? variation(e, `jy.${g.graha}.dignity`, (v) => nameIn(DIGNITY_NAMES, v), 'Its dignity depends')
          : null;
      const motion =
        g.retrograde === null
          ? variation(
              e,
              `jy.${g.graha}.retrograde`,
              (v) => (v === 'true' ? 'retrograde' : 'direct'),
              'Whether it is retrograde depends',
            )
          : null;
      return fact({
        key: `jy.${g.graha}`,
        kind: 'jy-graha',
        label: GRAHA_NAMES[g.graha],
        value: g.sign ? `${SIGN_NAMES[g.sign]}${g.degree === null ? '' : ` ${Math.floor(g.degree)}°`}` : null,
        ids,
        detail: detail.length > 0 ? detail.join(' · ') : null,
        holds: g.graha === 'moon' ? holds(e, 'moon-nakshatra') : null,
        variation: notes([main, pada, dignity, motion]),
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
        ids: sign
          ? [`jy:${g.graha}:${which}:${sign}`, ...(which === 'd9' && g.vargottama ? [`jy:${g.graha}:vargottama`] : [])]
          : [],
        detail: which === 'd9' && g.vargottama ? 'vargottama: the same sign as in the birth chart' : null,
        variation: sign ? null : variation(e, `jy.${g.graha}.${which}`, (v) => nameIn(SIGN_NAMES, v)),
      });
    }),
  ];
  return {
    system: which === 'd9' ? 'jyotish-d9' : 'jyotish-d10',
    title: which === 'd9' ? 'D9 (navamsa)' : 'D10 (dasamsa)',
    facts,
  };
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
      detail: [
        `${p.polarity} ${ELEMENT_NAMES[p.element].toLowerCase()} over the ${BRANCHES[p.branch].animal}`,
        tenGod,
        hidden ? `hidden: ${hidden}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      holds: holds(e, PILLAR_SENSITIVITY[name]),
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
      fact({
        key: 'bz.strength',
        kind: 'bz-strength',
        label: 'Day master strength',
        value: b.strength,
        ids: [`bz:strength:${b.strength}`],
      }),
      fact({
        key: 'bz.balance',
        kind: 'bz-balance',
        label: 'Element balance',
        value: ELEMENTS.map((el) => `${ELEMENT_NAMES[el]} ${b.weights[el]}`).join(' · '),
        ids: [
          ...b.strongest.map((el) => `bz:element:strongest:${el}`),
          ...b.weakest.map((el) => `bz:element:weakest:${el}`),
          ...b.missing.map((el) => `bz:element:missing:${el}`),
        ],
      }),
      fact({
        key: 'bz.favorable',
        kind: 'bz-favorable',
        label: 'Favorable element',
        value: ELEMENT_NAMES[b.favorable],
        ids: [`bz:favorable:${b.favorable}`],
      }),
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
      ...luck.pillars.map((p, i) =>
        fact({
          key: `bz.luck.${i}`,
          kind: 'bz-luck',
          label: `Luck pillar from ${startYears(p.startRange, p.startUtc)}`,
          value: pillarName(p.stem, p.branch),
          ids: [`bz:luck:${p.stem}-${p.branch}`],
          detail: i === 0 ? `Luck pillars run ${luck.direction}.` : null,
        }),
      ),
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

- [ ] **Step 6: Pin why minutes round down**

In `apps/web/src/lib/chart/sensitivity-text.ts`, put this doc comment directly above `function duration`:

```ts
/**
 * Whole minutes, rounded down. Birth times are written to the minute, so a margin of 9 min 59 s means a time written
 * 10 minutes off would change the fact: "±9 minutes" is the largest whole-minute error that still holds.
 */
```

Add to `apps/web/src/lib/chart/sensitivity-text.test.ts`, inside the `describe`:

```ts
  it('names the largest whole-minute error that still holds', () => {
    expect(holdsText({ holdsBeforeSeconds: 599, holdsAfterSeconds: 599 })).toBe(
      'Holds if your birth time is right within ±9 minutes.',
    );
    expect(holdsText({ holdsBeforeSeconds: 119, holdsAfterSeconds: 7199 })).toBe(
      'Holds if your birth time is right within ±1 minute: 1 minute earlier or 1 hour 59 minutes later.',
    );
  });
```

This test passes against the existing code: it records the decision that Part 1's "Math.floor understates" note asked for. Rounding to the nearest minute would claim a margin the engine did not find.

- [ ] **Step 7: Make the body list one constant**

In `apps/web/src/lib/chart/links.ts`, change the names import to `import { type Graha, HD_BODY_NAMES } from './names.ts';` and replace the `SkyBody` type, `ORDER` and `GRAHA` with:

```ts
/** Every body the page can light, in the order the body row lists them. */
export const SKY_BODIES = [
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
  'north-node',
  'south-node',
  'earth',
] as const;
export type SkyBody = (typeof SKY_BODIES)[number];

export const GRAHA_OF: Readonly<Partial<Record<SkyBody, Graha>>> = {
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

export function bodyOfGraha(graha: Graha): SkyBody {
  const body = SKY_BODIES.find((b) => GRAHA_OF[b] === graha);
  if (!body) throw new Error(`No sky body for the graha ${graha}`);
  return body;
}
```

In `bodyLinks`, replace `ORDER.map(` with `SKY_BODIES.map(` and `const graha = GRAHA[body];` with `const graha = GRAHA_OF[body];`. Keep `BodyLinks`, `NOT_IN_SKY` and the rest unchanged.

- [ ] **Step 8: Run the chart tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart src/content`
Expected: PASS, every test in `src/lib/chart` and `src/content` (the ID-closure tests still pass: the new strings are labels, not IDs).

- [ ] **Step 9: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart
git commit -m "fix(web): chart facts note every part that depends on the time, and drop their casts" -m "Part 1 left these for the chart page: a window chart dropped a varying pada, dignity or retrograde, and the house, without a word; a varying incarnation cross would have shown the engine's raw value; window luck pillars read 1998-1998; casts hid type mistakes. Tests now prove every valued fact cites an ID and a value the window did not keep never renders. Minutes in the sensitivity sentence round down on purpose, and a test says why. The body list is one constant." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: The sky at the birth, from the engine's positions

The page opens under the real sky over the birthplace at the birth moment (spec §5.1), in the home page's sky language. Stars and the Sun's path come from the home page's model (`scripts/sky/astro.ts`, `stars.ts`); the bodies come from the engine's `positions` (spec: "drawn from the engine's positions"), so they appear once the engine answers. Daylight (the Honest Daylight Rule) is decided at once from the low-precision Sun, since it only sets the sky's color. Windows are drawn at their middle, which for an unknown time is local noon (approved decision 4). The view helpers also own the label floor (DESIGN.md, Sky Tags: no label sits on the hills): the far ridge rises at most 60px over the horizon, so a tag must end above `horizonY - 60`.

**Files:**
- Create: `apps/web/src/lib/chart/birth-sky.ts`, `apps/web/src/lib/chart/sky-view.ts`, `apps/web/src/lib/chart/testing.ts`, `apps/web/scripts/position-fixtures.ts`, `apps/web/src/lib/chart/fixtures/positions.json` (generated)
- Test: `apps/web/src/lib/chart/birth-sky.test.ts`, `apps/web/src/lib/chart/sky-view.test.ts`

**Interfaces:**
- Consumes: `BirthInput`, `Body`, `Position`, `ChartEnvelope` (types) from `@yuhd/engine`; `bodies`, `bodyNamed`, `DEG`, `eclipticToEquatorial`, `horizontal`, `localSiderealDegrees`, `obliquity`, `rev` from `scripts/sky/astro.ts`; `STARS` from `scripts/sky/stars.ts`; `SKY_BODIES`, `SkyBody`, `GRAHA_OF` (Task 3); `HD_BODY_NAMES`, `nakshatraName` (names).
- Produces:
  - `birth-sky.ts`: `Horizontal = { az: number; alt: number }`; `SkyStar = Horizontal & { name: string; mag: number; ci: number }`; `Placement = Horizontal & { lon: number }`; `EclipticPositions = Partial<Record<SkyBody, { lon: number; lat: number }>>`; `BirthSky = { at: Date; daylight: boolean; stars: SkyStar[]; ecliptic: Horizontal[]; placements: Partial<Record<SkyBody, Placement>>; moonLit: number | null }`; `skyMoment(input: BirthInput): Date`; `skyRequest(node: 'true' | 'mean'): Body[]`; `eclipticPositions(request: readonly Body[], positions: readonly Position[]): EclipticPositions`; `birthSky(input: BirthInput, positions: EclipticPositions | null): BirthSky`.
  - `sky-view.ts`: `Point = { x: number; y: number }`; `SkyLayout = { width; height; horizonY; scale; az0; facing; phone }`; `SkyMarker = { at: Point; ring: number; below: boolean; thread: Point; tag: { text: string; sub: string; right: boolean; top: number } | null }` (on a phone the horizon tag has no subline and its `top` keeps it above the ridges); `PHONE_MAX_WIDTH = 860`; `PAN_LIMIT = 150`; `SKY_LABEL_FLOOR = 60` (the far ridge's highest reach over the horizon); `TAG_NAME_HEIGHT = 24`; `TAG_SUB_HEIGHT = 18`; `labelFloor(layout): number` (`horizonY - SKY_LABEL_FLOOR`); `fitTag(layout, top: number, hasSub: boolean): 'all' | 'name' | 'none'`; `ridgeFor(layout, depth: number): string` (the four ridges, depth 0 the far one); `wrapDegrees(d)`; `facingFor(lat)`; `clampPan(pan)`; `skyLayout(view: { width: number; height: number }, options: { lat: number; selected: Horizontal | null; failed: boolean; window: boolean; pan: number }): SkyLayout`; `project(layout, p: Horizontal): Point`; `inView(layout, p: Point, margin?: number): boolean`; `theBody(body: SkyBody): string` (`"the Sun"`, `"Venus"`, `"Earth"`); `skyName(label: string, p: Horizontal): string`; `skySubline(envelope: ChartEnvelope, body: SkyBody): string`; `markerFor(layout, body: SkyBody, placement: Placement | undefined, sub: string): SkyMarker | null`; `starColor(ci: number): string`; `ridgePath(seed, base, amplitude, width, height): string`; `moonPhasePath(center: Point, r: number, lit: number): string`.
  - `testing.ts` (test support, never imported by app code): `EXACT`, `WINDOW` (`ChartEnvelope`), `TIMING` (`TimingReport`), `TOKYO` (`BirthPlace`), `EXACT_DETAILS`, `WINDOW_DETAILS` (`BirthDetails`), `positionsAt(utc: string, request: readonly Body[]): Position[]`.

- [ ] **Step 1: Generate the positions fixture**

`apps/web/scripts/position-fixtures.ts`:

```ts
import { writeFileSync } from 'node:fs';
import { type Body, loadRuntime } from '@yuhd/engine';

/** The bodies the chart page asks for, both lunar nodes, at the chart fixtures' sky moments. */
const BODIES: readonly Body[] = [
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
  'true-node',
  'mean-node',
];
const MOMENTS = { exact: '1990-12-30T13:49:32Z', window: '1990-12-30T03:00:00Z' } as const;

const runtime = await loadRuntime();

function positionsAt(utc: string): Record<string, unknown> {
  const d = new Date(utc);
  const { jdUt } = runtime.core.toJulian({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  });
  return Object.fromEntries(BODIES.map((body) => [body, runtime.core.position(jdUt, body, { kind: 'tropical' })]));
}

const fixture = Object.fromEntries(
  Object.entries(MOMENTS).map(([name, utc]) => [name, { utc, positions: positionsAt(utc) }]),
);
writeFileSync(
  new URL('../src/lib/chart/fixtures/positions.json', import.meta.url),
  `${JSON.stringify(fixture, null, 2)}\n`,
);
console.log('wrote src/lib/chart/fixtures/positions.json');
```

Run: `pnpm --filter @yuhd/engine build && node apps/web/scripts/position-fixtures.ts`
Expected: `wrote src/lib/chart/fixtures/positions.json`. The exact moment's Moon sits near longitude 81.64° with latitude 3.13°, the Sun near 278.60°.

- [ ] **Step 2: Write the test support module**

`apps/web/src/lib/chart/testing.ts`:

```ts
import type { Body, ChartEnvelope, Position, TimingReport } from '@yuhd/engine';
import type { BirthDetails } from '../birth/resolve.ts';
import exactJson from './fixtures/exact.json';
import positionsJson from './fixtures/positions.json';
import timingJson from './fixtures/timing.json';
import windowJson from './fixtures/window.json';

/** Fixtures and helpers for tests only; app code never imports this module. */
export const EXACT = exactJson as unknown as ChartEnvelope;
export const WINDOW = windowJson as unknown as ChartEnvelope;
export const TIMING = timingJson as unknown as TimingReport;

type PositionFixture = Record<'exact' | 'window', { utc: string; positions: Record<string, Position> }>;
const POSITIONS = positionsJson as unknown as PositionFixture;

export const TOKYO: BirthDetails['place'] = {
  name: 'Tokyo',
  label: 'Tokyo, Japan',
  lat: 35.68,
  lon: 139.69,
  timeZone: 'Asia/Tokyo',
  lmtUntil: Date.UTC(1887, 11, 31, 15),
};
export const EXACT_DETAILS: BirthDetails = {
  place: TOKYO,
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  fold: null,
};
export const WINDOW_DETAILS: BirthDetails = { place: TOKYO, date: '1990-12-30', time: { kind: 'unknown' }, fold: null };

/** What the engine answers for these bodies at one of the fixtures' two sky moments. */
export function positionsAt(utc: string, request: readonly Body[]): Position[] {
  const fixture = Date.parse(utc) === Date.parse(POSITIONS.exact.utc) ? POSITIONS.exact : POSITIONS.window;
  return request.map((body) => {
    const position = fixture.positions[body];
    if (!position) throw new Error(`the positions fixture has no ${body}`);
    return position;
  });
}
```

- [ ] **Step 3: Write the failing tests**

`apps/web/src/lib/chart/birth-sky.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { birthSky, eclipticPositions, skyMoment, skyRequest } from './birth-sky.ts';
import { EXACT, positionsAt, WINDOW } from './testing.ts';

function skyFor(input: typeof EXACT.input, node: 'true' | 'mean' = 'true') {
  const request = skyRequest(node);
  return birthSky(input, eclipticPositions(request, positionsAt(skyMoment(input).toISOString(), request)));
}

describe('the sky at the birth', () => {
  it('is drawn for the birth instant, or for the middle of a birth-time window', () => {
    expect(skyMoment(EXACT.input).toISOString()).toBe('1990-12-30T13:49:32.000Z');
    expect(skyMoment(WINDOW.input).toISOString()).toBe('1990-12-30T03:00:00.000Z');
  });

  it('asks the engine for the ten bodies and the lunar node Human Design uses', () => {
    expect(skyRequest('true')).toHaveLength(11);
    expect(skyRequest('true').at(-1)).toBe('true-node');
    expect(skyRequest('mean').at(-1)).toBe('mean-node');
  });

  it('puts the south node and Earth opposite the north node and the Sun', () => {
    const request = skyRequest('true');
    const positions = eclipticPositions(request, positionsAt('1990-12-30T13:49:32Z', request));
    expect(positions['south-node']?.lon).toBeCloseTo(((positions['north-node']?.lon ?? 0) + 180) % 360, 6);
    expect(positions.earth?.lon).toBeCloseTo(((positions.sun?.lon ?? 0) + 180) % 360, 6);
  });

  it('refuses an engine answer that does not match the request', () => {
    expect(() => eclipticPositions(skyRequest('true'), [])).toThrow('asked the engine for 11 positions and got 0');
  });

  it('at 10:49 PM in Tokyo has the Moon high, Mars and Jupiter up and the Sun far below', () => {
    const sky = skyFor(EXACT.input);
    expect(sky.daylight).toBe(false);
    expect(sky.placements.moon?.alt).toBeGreaterThan(75);
    expect(sky.placements.mars?.alt).toBeGreaterThan(55);
    expect(sky.placements.jupiter?.alt).toBeGreaterThan(40);
    expect(sky.placements.sun?.alt).toBeLessThan(-70);
    expect(sky.stars.filter((star) => star.alt > 0).length).toBeGreaterThan(95);
    expect(sky.stars.find((star) => star.name === 'Sirius')?.alt).toBeCloseTo(35.6, 0);
    expect(sky.moonLit).toBeGreaterThan(0.95);
  });

  it('at noon is a daytime sky with the Sun about 31° up and the Moon below the horizon', () => {
    const sky = skyFor(WINDOW.input);
    expect(sky.daylight).toBe(true);
    expect(sky.placements.sun?.alt).toBeCloseTo(31, 0);
    expect(sky.placements.moon?.alt).toBeLessThan(0);
  });

  it('puts Earth at the point of the sky opposite the Sun', () => {
    const sky = skyFor(EXACT.input);
    expect(sky.placements.earth?.alt).toBeCloseTo(-(sky.placements.sun?.alt ?? 0), 6);
  });

  it("traces the Sun's path through the Sun", () => {
    const sky = skyFor(EXACT.input);
    expect(sky.ecliptic).toHaveLength(120);
    const near = sky.ecliptic[93];
    expect(Math.abs((near?.alt ?? 0) - (sky.placements.sun?.alt ?? 0))).toBeLessThan(1);
  });

  it('draws the stars before the engine answers', () => {
    const sky = birthSky(EXACT.input, null);
    expect(sky.placements).toEqual({});
    expect(sky.moonLit).toBeNull();
    expect(sky.stars.filter((star) => star.alt > 0).length).toBeGreaterThan(95);
  });

  it('above the Arctic Circle in December keeps the Sun down and draws without throwing', () => {
    const sky = skyFor({ ...EXACT.input, lat: 69.65, lon: 18.96 });
    expect(sky.daylight).toBe(false);
    expect(sky.placements.sun?.alt).toBeLessThan(0);
    expect(sky.ecliptic).toHaveLength(120);
  });
});
```

`apps/web/src/lib/chart/sky-view.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  fitTag,
  labelFloor,
  markerFor,
  moonPhasePath,
  project,
  ridgeFor,
  ridgePath,
  SKY_LABEL_FLOOR,
  skyLayout,
  skyName,
  skySubline,
  TAG_NAME_HEIGHT,
  TAG_SUB_HEIGHT,
  theBody,
  wrapDegrees,
} from './sky-view.ts';
import { EXACT, WINDOW } from './testing.ts';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const base = { lat: 35.68, selected: null, failed: false, window: false, pan: 0 };

describe('skyLayout', () => {
  it('gives a desktop a wide view facing just west of south', () => {
    expect(skyLayout(DESKTOP, base)).toMatchObject({ height: 702, horizonY: 620, az0: 190, facing: 180, phone: false });
    expect(skyLayout(DESKTOP, base).scale).toBeCloseTo(1440 / 268, 6);
  });

  it('gives a phone about three quarters of its height, centered on the selected body when it is up', () => {
    expect(skyLayout(PHONE, base)).toMatchObject({ height: 641, horizonY: 575, scale: 4.1, az0: 215, phone: true });
    expect(skyLayout(PHONE, { ...base, selected: { az: 206.52, alt: 79.64 } }).az0).toBeCloseTo(206.52, 6);
    expect(skyLayout(PHONE, { ...base, selected: { az: 300, alt: 30 } }).az0).toBe(250);
    expect(skyLayout(PHONE, { ...base, selected: { az: 313, alt: -72 } }).az0).toBe(215);
  });

  it('shortens the sky when the engine failed, and faces due south for a window', () => {
    expect(skyLayout(DESKTOP, { ...base, failed: true }).height).toBe(505);
    expect(skyLayout(DESKTOP, { ...base, window: true }).az0).toBe(180);
  });

  it('faces north south of the equator, so the Sun’s path is in view', () => {
    const layout = skyLayout(DESKTOP, { ...base, lat: -33.87 });
    expect(layout.facing).toBe(0);
    expect(layout.az0).toBe(10);
    expect(project(layout, { az: 10, alt: 0 }).x).toBeCloseTo(720, 6);
  });

  it('lets the visitor look around by at most 150° either way', () => {
    expect(skyLayout(DESKTOP, { ...base, pan: 200 }).az0).toBe(340);
    expect(skyLayout(DESKTOP, { ...base, pan: -40 }).az0).toBe(150);
  });
});

describe('projection and markers', () => {
  const layout = skyLayout(DESKTOP, base);

  it('wraps azimuths around north', () => {
    expect(wrapDegrees(190)).toBe(-170);
    expect(wrapDegrees(-190)).toBe(170);
    expect(project(layout, { az: 190, alt: 0 })).toEqual({ x: 720, y: 620 });
  });

  it('rings a body that is up, and threads end at the foot of the ring', () => {
    const moon = markerFor(layout, 'moon', { az: 206.52, alt: 79.64, lon: 81.64 }, 'mrigashira · gate 45.5');
    expect(moon?.below).toBe(false);
    expect(moon?.ring).toBe(22);
    expect(moon?.at.x).toBeCloseTo(720 + 16.52 * (1440 / 268), 3);
    expect(moon?.thread.y).toBeCloseTo((moon?.at.y ?? 0) + 22, 6);
    expect(moon?.tag).toBeNull();
  });

  it('marks a body below the hills on the horizon under its azimuth, with a tag that says so', () => {
    const sun = markerFor(layout, 'sun', { az: 313.14, alt: -72.83, lon: 278.6 }, 'purva ashadha · gate 58.6');
    expect(sun?.below).toBe(true);
    expect(sun?.at.y).toBe(614);
    expect(sun?.tag).toEqual({ text: 'the Sun, below the hills', sub: 'purva ashadha · gate 58.6', right: true, top: 562 });
  });

  it('on a phone puts that tag just above the ridges, without its subline, as the home page does', () => {
    const phone = skyLayout(PHONE, base);
    const sun = markerFor(phone, 'sun', { az: 313.14, alt: -72.83, lon: 278.6 }, 'purva ashadha · gate 58.6');
    expect(sun?.tag?.sub).toBe('');
    expect((sun?.tag?.top ?? 0) + TAG_NAME_HEIGHT).toBeLessThanOrEqual(labelFloor(phone));
  });

  it('says when a body is up but out of view, and puts Earth under your feet', () => {
    expect(markerFor(layout, 'venus', { az: 20, alt: 30, lon: 0 }, '')?.tag?.text).toBe('Venus, out of view');
    const earth = markerFor(layout, 'earth', undefined, 'gate 52.6');
    expect(earth?.tag?.text).toBe('Earth, under your feet');
    expect(earth?.at.x).toBeCloseTo(project(layout, { az: 180, alt: 0 }).x, 6);
  });

  it('marks nothing before the engine has placed the body', () => {
    expect(markerFor(layout, 'mars', undefined, '')).toBeNull();
  });
});

describe('the label floor', () => {
  it('sits at the far ridge’s highest reach: no ridge rises above it, on a desktop or a phone', () => {
    expect(SKY_LABEL_FLOOR).toBe(60);
    for (const layout of [skyLayout(DESKTOP, base), skyLayout(PHONE, base)]) {
      for (const depth of [0, 1, 2, 3]) {
        const ys = [...ridgeFor(layout, depth).matchAll(/L\S+ (\S+)/g)].map((m) => Number(m[1]));
        expect(Math.min(...ys), `depth ${depth}`).toBeGreaterThanOrEqual(labelFloor(layout));
      }
    }
  });

  it('keeps a whole tag above it, or its name alone, or nothing', () => {
    const layout = skyLayout(DESKTOP, base);
    const floor = labelFloor(layout);
    expect(floor).toBe(560);
    expect(fitTag(layout, floor - TAG_NAME_HEIGHT - TAG_SUB_HEIGHT, true)).toBe('all');
    expect(fitTag(layout, floor - TAG_NAME_HEIGHT - 4, true)).toBe('name');
    expect(fitTag(layout, floor - TAG_NAME_HEIGHT, false)).toBe('name');
    expect(fitTag(layout, floor - 10, false)).toBe('none');
  });
});

describe('words and shapes on the sky', () => {
  it('says when a low body is rising or setting', () => {
    expect(skyName('Jupiter', { az: 99.18, alt: 43.33 })).toBe('Jupiter');
    expect(skyName('Jupiter', { az: 100, alt: 20 })).toBe('Jupiter, rising');
    expect(skyName('Mars', { az: 260, alt: 10 })).toBe('Mars, setting');
  });

  it('names a body the way a sentence does', () => {
    expect(theBody('sun')).toBe('the Sun');
    expect(theBody('north-node')).toBe('the North Node');
    expect(theBody('venus')).toBe('Venus');
    expect(theBody('earth')).toBe('Earth');
  });

  it("names each body's nakshatra and gate, and leaves out what the window did not keep", () => {
    expect(skySubline(EXACT, 'moon')).toBe('mrigashira · gate 45.5');
    expect(skySubline(EXACT, 'uranus')).toBe('gate 38.1');
    expect(skySubline(EXACT, 'north-node')).toBe('uttara ashadha · gate 60.2');
    expect(skySubline(WINDOW, 'moon')).toBe('');
  });

  it('closes a ridge to the bottom of the view, and darkens the unlit part of the Moon', () => {
    const ridge = ridgePath(0.4, 538, 26, 40, 702);
    expect(ridge.startsWith('M0 538 L0 ')).toBe(true);
    expect(ridge.endsWith(' V702 H0Z')).toBe(true);
    expect(moonPhasePath({ x: 0, y: 0 }, 10, 1)).toBe('M0 -10 A10 10 0 0 0 0 10 A10 10 0 0 1 0 -10Z');
  });
});
```

- [ ] **Step 4: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/birth-sky.test.ts src/lib/chart/sky-view.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 5: Write the birth-sky model**

`apps/web/src/lib/chart/birth-sky.ts`:

```ts
import type { BirthInput, Body, Position } from '@yuhd/engine';
import {
  bodyNamed,
  DEG,
  eclipticToEquatorial,
  horizontal,
  localSiderealDegrees,
  bodies as lowPrecisionBodies,
  obliquity,
  rev,
} from '../../scripts/sky/astro.ts';
import { STARS } from '../../scripts/sky/stars.ts';
import { SKY_BODIES, type SkyBody } from './links.ts';

export type Horizontal = { az: number; alt: number };
export type SkyStar = Horizontal & { name: string; mag: number; ci: number };
export type Placement = Horizontal & { lon: number };
export type EclipticPositions = Partial<Record<SkyBody, { lon: number; lat: number }>>;
export type BirthSky = {
  at: Date;
  /** The Sun above −6°: the sky is blue and only the Sun and the Moon are drawn. */
  daylight: boolean;
  stars: SkyStar[];
  /** The Sun's path, every 3° of longitude, in longitude order. */
  ecliptic: Horizontal[];
  placements: Partial<Record<SkyBody, Placement>>;
  /** The Moon's lit fraction, 0 at new and 1 at full; null until the engine answers. */
  moonLit: number | null;
};

const PLANETS = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'] as const;

/** The instant the sky is drawn for: the birth time, or the middle of a birth-time window. */
export function skyMoment(input: BirthInput): Date {
  const time = input.time;
  return time.known
    ? new Date(time.utc)
    : new Date((Date.parse(time.windowStartUtc) + Date.parse(time.windowEndUtc)) / 2);
}

/** What to ask the engine for: the ten bodies and the lunar node Human Design uses. */
export function skyRequest(node: 'true' | 'mean'): Body[] {
  return [...PLANETS, node === 'true' ? 'true-node' : 'mean-node'];
}

/** The engine's tropical positions by sky body; the south node and Earth are the points opposite. */
export function eclipticPositions(request: readonly Body[], positions: readonly Position[]): EclipticPositions {
  if (request.length !== positions.length) {
    throw new Error(`asked the engine for ${request.length} positions and got ${positions.length}`);
  }
  const out: EclipticPositions = {};
  request.forEach((body, i) => {
    const p = positions[i];
    if (!p) return;
    if (body === 'true-node' || body === 'mean-node') {
      out['north-node'] = { lon: p.lon, lat: p.lat };
      out['south-node'] = { lon: rev(p.lon + 180), lat: -p.lat };
    } else {
      out[body] = { lon: p.lon, lat: p.lat };
    }
  });
  if (out.sun) out.earth = { lon: rev(out.sun.lon + 180), lat: -out.sun.lat };
  return out;
}

export function birthSky(input: BirthInput, positions: EclipticPositions | null): BirthSky {
  const at = skyMoment(input);
  const lst = localSiderealDegrees(at, input.lon);
  const eps = obliquity(at);
  const toHorizon = (lon: number, lat: number): Horizontal => {
    const { ra, dec } = eclipticToEquatorial(lon, lat, eps);
    return horizontal(ra, dec, lst, input.lat);
  };
  const sun = bodyNamed(lowPrecisionBodies(at), 'Sun');
  const daylight = horizontal(sun.ra, sun.dec, lst, input.lat).alt > -6;
  const stars = STARS.map(([name, ra, dec, mag, ci]) => ({ name, mag, ci, ...horizontal(ra, dec, lst, input.lat) })).filter(
    (star) => star.alt > -1,
  );
  const ecliptic = Array.from({ length: 120 }, (_, i) => toHorizon(i * 3, 0));
  const placements: Partial<Record<SkyBody, Placement>> = {};
  for (const body of SKY_BODIES) {
    const p = positions?.[body];
    if (p) placements[body] = { lon: p.lon, ...toHorizon(p.lon, p.lat) };
  }
  const moon = positions?.moon;
  const solar = positions?.sun;
  const moonLit = moon && solar ? (1 - Math.cos((moon.lon - solar.lon) * DEG)) / 2 : null;
  return { at, daylight, stars, ecliptic, placements, moonLit };
}
```

- [ ] **Step 6: Write the view helpers**

`apps/web/src/lib/chart/sky-view.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import type { Horizontal, Placement } from './birth-sky.ts';
import { GRAHA_OF, type SkyBody } from './links.ts';
import { HD_BODY_NAMES, nakshatraName } from './names.ts';

export type Point = { x: number; y: number };
export type SkyLayout = {
  width: number;
  height: number;
  horizonY: number;
  /** Pixels per degree. */
  scale: number;
  /** The azimuth in the middle of the view. */
  az0: number;
  /** The azimuth the page faces: the equator's side of the sky, as on the home page. */
  facing: number;
  phone: boolean;
};
export type SkyMarker = {
  at: Point;
  ring: number;
  below: boolean;
  /** Where threads end: the foot of the ring, or the mark on the horizon. */
  thread: Point;
  tag: { text: string; sub: string; right: boolean; top: number } | null;
};

export const PHONE_MAX_WIDTH = 860;
export const PAN_LIMIT = 150;
/** The far ridge rises at most this far over the horizon (amplitude 26 over a base 34px up), so labels end above it. */
export const SKY_LABEL_FLOOR = 60;
/** A sky tag's italic name line (20px at 1.2) and its meta-caps subline (13px on an 18px line), as Task 13 sets them. */
export const TAG_NAME_HEIGHT = 24;
export const TAG_SUB_HEIGHT = 18;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const wrapDegrees = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;
export const facingFor = (lat: number): number => (lat >= 0 ? 180 : 0);
export const clampPan = (pan: number): number => clamp(pan, -PAN_LIMIT, PAN_LIMIT);

/** The approved crop: a wide sweep on a desktop; on a phone about three quarters of the height, centered on the selected body when it is up. */
export function skyLayout(
  view: { width: number; height: number },
  options: { lat: number; selected: Horizontal | null; failed: boolean; window: boolean; pan: number },
): SkyLayout {
  const phone = view.width < PHONE_MAX_WIDTH;
  const tall = phone ? clamp(view.height * 0.76, 560, 660) : clamp(view.height * 0.78, 600, 720);
  const height = Math.round((options.failed ? 0.72 : 1) * tall);
  const facing = facingFor(options.lat);
  const target = options.selected;
  let az0 = facing + (phone ? 35 : 10);
  if (phone && !options.failed && target && target.alt > 4) {
    az0 = facing + clamp(wrapDegrees(target.az - facing), -30, 70);
  }
  if (options.window) az0 = facing;
  return {
    width: view.width,
    height,
    horizonY: height - (phone ? 66 : 82),
    scale: phone ? 4.1 : view.width / 268,
    az0: az0 + clampPan(options.pan),
    facing,
    phone,
  };
}

export function project(layout: SkyLayout, p: Horizontal): Point {
  return {
    x: layout.width / 2 + wrapDegrees(p.az - layout.az0) * layout.scale,
    y: layout.horizonY - p.alt * layout.scale,
  };
}

export function inView(layout: SkyLayout, p: Point, margin = 8): boolean {
  return p.x > -margin && p.x < layout.width + margin;
}

/** The lowest y a sky label may reach: no label sits on the hills. */
export function labelFloor(layout: SkyLayout): number {
  return layout.horizonY - SKY_LABEL_FLOOR;
}

/** How much of a tag whose top is at `top` stays above the floor: all of it, its name alone, or none of it. */
export function fitTag(layout: SkyLayout, top: number, hasSub: boolean): 'all' | 'name' | 'none' {
  const floor = labelFloor(layout);
  if (hasSub && top + TAG_NAME_HEIGHT + TAG_SUB_HEIGHT <= floor) return 'all';
  return top + TAG_NAME_HEIGHT <= floor ? 'name' : 'none';
}

const NO_ARTICLE: ReadonlySet<SkyBody> = new Set([
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'earth',
]);

/** A body as a sentence names it: "the Sun", "the North Node", "Venus", "Earth". */
export function theBody(body: SkyBody): string {
  return NO_ARTICLE.has(body) ? HD_BODY_NAMES[body] : `the ${HD_BODY_NAMES[body]}`;
}

export function skyName(label: string, p: Horizontal): string {
  if (p.alt < 25 && p.az < 180) return `${label}, rising`;
  if (p.alt < 25 && p.az > 180) return `${label}, setting`;
  return label;
}

/** A sky tag's second line: the body's nakshatra and its Human Design gate at birth, where the chart has them. */
export function skySubline(envelope: ChartEnvelope, body: SkyBody): string {
  const graha = GRAHA_OF[body];
  const placement = graha ? envelope.jyotish.grahas.find((g) => g.graha === graha) : undefined;
  const activation = envelope.humanDesign.activations.find((a) => a.side === 'personality' && a.body === body);
  const parts: string[] = [];
  if (placement?.nakshatra) parts.push(nakshatraName(placement.nakshatra).toLowerCase());
  if (activation && activation.gate !== null) {
    parts.push(`gate ${activation.gate}${activation.line === null ? '' : `.${activation.line}`}`);
  }
  return parts.join(' · ');
}

/** Where the selected body is marked: a ring where it is, or a mark on the horizon with a tag saying why. */
export function markerFor(
  layout: SkyLayout,
  body: SkyBody,
  placement: Placement | undefined,
  sub: string,
): SkyMarker | null {
  const horizon = layout.horizonY - 6;
  const edge = (x: number): number => clamp(x, 36, layout.width - 36);
  // The one label allowed on the hills: on a desktop at the horizon with its subline; on a phone just above the ridges.
  const onHorizon = (x: number, text: string): SkyMarker => ({
    at: { x, y: horizon },
    ring: 9,
    below: true,
    thread: { x, y: horizon },
    tag: {
      text,
      sub: layout.phone ? '' : sub,
      right: x > layout.width - 260,
      top: layout.phone ? labelFloor(layout) - TAG_NAME_HEIGHT - 2 : horizon - 52,
    },
  });
  if (body === 'earth') return onHorizon(edge(project(layout, { az: layout.facing, alt: 0 }).x), 'Earth, under your feet');
  if (!placement) return null;
  const at = project(layout, placement);
  if (placement.alt > 0.5 && inView(layout, at, 0)) {
    const ring = body === 'moon' ? (layout.phone ? 18 : 22) : 9;
    return { at, ring, below: false, thread: { x: at.x, y: at.y + ring }, tag: null };
  }
  const where = placement.alt > 0.5 ? 'out of view' : 'below the hills';
  return onHorizon(edge(project(layout, { az: placement.az, alt: 0 }).x), `${theBody(body)}, ${where}`);
}

export function starColor(colorIndex: number): string {
  if (colorIndex < 0) return '#cfdcff';
  if (colorIndex < 0.4) return '#f4f1ff';
  if (colorIndex < 0.9) return '#fff4dc';
  if (colorIndex < 1.4) return '#ffe2b4';
  return '#ffc89c';
}

/** The sky's four painted ridges, far (0) to near (3), as the approved mockup draws them. */
export function ridgeFor(layout: SkyLayout, depth: number): string {
  return ridgePath(depth * 1.7 + 0.4, layout.horizonY - 34 + depth * 20, 26 - depth * 4, layout.width, layout.height);
}

/** One painted ridge: three waves summed, closed down to the bottom of the view. */
export function ridgePath(seed: number, base: number, amplitude: number, width: number, height: number): string {
  let d = `M0 ${base}`;
  for (let x = 0; x <= width + 20; x += 20) {
    const wave =
      0.55 * Math.sin(x / 210 + seed) + 0.3 * Math.sin(x / 83 + seed * 2.3) + 0.15 * Math.sin(x / 37 + seed * 5.1);
    d += ` L${x} ${(base - amplitude * wave).toFixed(1)}`;
  }
  return `${d} V${height} H0Z`;
}

/** The unlit part of the Moon's disc, for a lit fraction from 0 (new) to 1 (full). */
export function moonPhasePath(center: Point, r: number, lit: number): string {
  const k = 1 - 2 * lit;
  const { x, y } = center;
  return `M${x} ${y - r} A${r} ${r} 0 0 0 ${x} ${y + r} A${Math.abs(k) * r} ${r} 0 0 ${k > 0 ? 0 : 1} ${x} ${y - r}Z`;
}
```

- [ ] **Step 7: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/birth-sky.test.ts src/lib/chart/sky-view.test.ts`
Expected: PASS.

- [ ] **Step 8: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/scripts/position-fixtures.ts apps/web/src/lib/chart
git commit -m "feat(web): the sky at the birth, from the engine's positions" -m "The chart page opens under the real sky over the birthplace at the birth moment, so this models it: the home page's stars and Sun's path, the engine's tropical positions turned to the horizon, honest daylight, a window drawn at its middle. The view helpers carry the approved crop, the marker for a body that is up, below the hills, out of view or underfoot, and the painted ridges. A fixture of engine positions makes it testable without the worker." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: The header's words

Spec §4.1: the profile name and the confirmation sentence; one quiet line of conventions; engine warnings in plain words (Moshier ephemeris, high latitude, luck pillars omitted, unknown time); spec §6.2: "recomputed with engine <version>". Also the sky's accessible name.

**Files:**
- Create: `apps/web/src/lib/chart/header-text.ts`
- Test: `apps/web/src/lib/chart/header-text.test.ts`

**Interfaces:**
- Consumes: `confirmationSentence`, `clockText` (`lib/birth/confirm.ts`); `BirthDetails`, `Resolved`, `offsetAt` (`lib/birth/resolve.ts`); `skyMoment` (Task 4).
- Produces: `birthDate(date: string): string` (`"December 30, 1990"`); `birthLine(details, resolved): string`; `skyClock(details: BirthDetails, input: BirthInput): string` (`"10:49 PM"`, `"noon"`); `skyLabel(details, input, daylight: boolean): string`; `warningLines(envelope: ChartEnvelope, details: BirthDetails): string[]`; `recomputedLine(version: string): string`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/chart/header-text.test.ts`:

```ts
import type { BirthInput, ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { type BirthDetails, resolveBirth } from '../birth/resolve.ts';
import { birthDate, birthLine, recomputedLine, skyClock, skyLabel, warningLines } from './header-text.ts';
import { EXACT, EXACT_DETAILS, WINDOW, WINDOW_DETAILS } from './testing.ts';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const ROUGH_DETAILS: BirthDetails = { ...EXACT_DETAILS, time: { kind: 'rough', time: '14:00', widthMinutes: 60 } };
const ROUGH_INPUT: BirthInput = {
  ...WINDOW.input,
  time: { known: false, windowStartUtc: '1990-12-30T04:00:00Z', windowEndUtc: '1990-12-30T06:00:00Z' },
};

describe('the header', () => {
  it('says where and when, and how the time was read', () => {
    const resolved = resolveBirth(EXACT_DETAILS, NOW);
    if (resolved.status !== 'ok') throw new Error('the Tokyo birth resolves');
    expect(birthLine(EXACT_DETAILS, resolved)).toBe(
      'Born December 30, 1990 in Tokyo, Japan. 10:49 PM, read as UTC+9 (Japan Standard Time).',
    );
    expect(birthDate('1800-01-01')).toBe('January 1, 1800');
  });

  it("reads the sky's moment on the birthplace's own clock", () => {
    expect(skyClock(EXACT_DETAILS, EXACT.input)).toBe('10:49 PM');
    expect(skyClock(WINDOW_DETAILS, WINDOW.input)).toBe('noon');
    expect(skyClock(ROUGH_DETAILS, ROUGH_INPUT)).toBe('2:00 PM');
  });

  it('names the sky for screen readers', () => {
    expect(skyLabel(EXACT_DETAILS, EXACT.input, false)).toBe(
      'The night sky over Tokyo at 10:49 PM on December 30, 1990, facing south.',
    );
    expect(skyLabel(WINDOW_DETAILS, WINDOW.input, true)).toBe(
      'The daytime sky over Tokyo at noon on December 30, 1990, facing south.',
    );
  });

  it('says an unknown or rough time in plain words', () => {
    expect(warningLines(WINDOW, WINDOW_DETAILS)).toEqual([
      'Your birth time is unknown, so the sky is drawn at noon. Facts that change during the day show each possibility; the ascendant, the houses and the hour pillar need an exact time.',
    ]);
    const rough: ChartEnvelope = { ...WINDOW, input: ROUGH_INPUT };
    expect(warningLines(rough, ROUGH_DETAILS)).toEqual([
      'Your birth time is known roughly, so the sky is drawn at 2:00 PM, the middle of your window. Facts that change within it show each possibility; the ascendant, the houses and the hour pillar need an exact time.',
    ]);
  });

  it("says the engine's other warnings in plain words, and nothing when there are none", () => {
    const warned: ChartEnvelope = {
      ...EXACT,
      warnings: [
        { code: 'high-latitude', message: 'engine text' },
        { code: 'luck-pillars-omitted', message: 'engine text' },
        { code: 'moshier-ephemeris', message: 'engine text' },
      ],
    };
    expect(warningLines(warned, EXACT_DETAILS)).toEqual([
      'Above 66° latitude the ascendant moves erratically, so take the ascendant and the houses with care.',
      'Sex was skipped, so the BaZi luck pillars are left out. They are never assumed.',
      'Some positions for this date fall outside the years the planet tables cover, so they come from the Moshier ephemeris, a formula good to about 2 arcseconds.',
    ]);
    expect(warningLines(EXACT, EXACT_DETAILS)).toEqual([]);
  });

  it('says when a chart was recomputed by a newer engine', () => {
    expect(recomputedLine('0.2.0')).toBe('Recomputed with engine 0.2.0.');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/header-text.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the header words**

`apps/web/src/lib/chart/header-text.ts`:

```ts
import type { BirthInput, ChartEnvelope, WarningCode } from '@yuhd/engine';
import { clockText, confirmationSentence } from '../birth/confirm.ts';
import { type BirthDetails, offsetAt, type Resolved } from '../birth/resolve.ts';
import { skyMoment } from './birth-sky.ts';

const PLAIN: Readonly<Record<Exclude<WarningCode, 'time-unknown'>, string>> = {
  'moshier-ephemeris':
    'Some positions for this date fall outside the years the planet tables cover, so they come from the Moshier ephemeris, a formula good to about 2 arcseconds.',
  'high-latitude': 'Above 66° latitude the ascendant moves erratically, so take the ascendant and the houses with care.',
  'luck-pillars-omitted': 'Sex was skipped, so the BaZi luck pillars are left out. They are never assumed.',
};
const NEEDS_TIME = 'the ascendant, the houses and the hour pillar need an exact time.';

export function birthDate(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(year, month - 1, day),
  );
}

export function birthLine(details: BirthDetails, resolved: Extract<Resolved, { status: 'ok' }>): string {
  return `Born ${birthDate(details.date)} in ${details.place.label}. ${confirmationSentence(details, resolved)}`;
}

/** The birthplace's own clock at the instant the sky is drawn for: the birth time, or a window's middle. */
export function skyClock(details: BirthDetails, input: BirthInput): string {
  const at = skyMoment(input).getTime();
  const wall = new Date(at + offsetAt(details.place, at) * 1000);
  const clock = clockText(`${wall.getUTCHours()}:${wall.getUTCMinutes()}`);
  return clock === '12:00 PM' ? 'noon' : clock;
}

export function skyLabel(details: BirthDetails, input: BirthInput, daylight: boolean): string {
  const facing = details.place.lat >= 0 ? 'south' : 'north';
  return `The ${daylight ? 'daytime' : 'night'} sky over ${details.place.name} at ${skyClock(details, input)} on ${birthDate(details.date)}, facing ${facing}.`;
}

function timeLine(details: BirthDetails, input: BirthInput): string {
  const clock = skyClock(details, input);
  if (details.time.kind === 'unknown') {
    return `Your birth time is unknown, so the sky is drawn at ${clock}. Facts that change during the day show each possibility; ${NEEDS_TIME}`;
  }
  return `Your birth time is known roughly, so the sky is drawn at ${clock}, the middle of your window. Facts that change within it show each possibility; ${NEEDS_TIME}`;
}

/** The engine's warnings in plain words; its own messages are written for developers and are never shown. */
export function warningLines(envelope: ChartEnvelope, details: BirthDetails): string[] {
  return envelope.warnings.map((warning) =>
    warning.code === 'time-unknown' ? timeLine(details, envelope.input) : PLAIN[warning.code],
  );
}

export function recomputedLine(version: string): string {
  return `Recomputed with engine ${version}.`;
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/header-text.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/header-text.ts apps/web/src/lib/chart/header-text.test.ts
git commit -m "feat(web): the chart header's words: birth line, sky label, plain warnings" -m "The header names where and when the birth was and how its time was read, and says the engine's warnings in plain words instead of the engine's developer messages: an unknown or rough time and where the sky is drawn, high latitude, omitted luck pillars, the Moshier ephemeris. A recomputed chart says which engine did it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Links to a chart, kept or carried

`/chart#<profile-id>` names a kept profile (spec §2.1). A window that cannot keep anything (spec §6.1: "the chart still works for that visit, held in memory") has no ID another page can read, so its "Open my charts" link carries the birth details themselves in the fragment, as a compact `.yuhd` file in base64url: never sent to a server, validated on arrival exactly like an imported file.

**Files:**
- Create: `apps/web/src/lib/chart/chart-link.ts`
- Test: `apps/web/src/lib/chart/chart-link.test.ts`

**Interfaces:**
- Consumes: `newProfile`, `Profile` (`lib/storage/profiles.ts`); `exportProfiles`, `parseYuhdFile` (`lib/storage/yuhd-file.ts`).
- Produces: `ChartTarget = { kind: 'profile'; id: string } | { kind: 'payload'; text: string } | { kind: 'active' }`; `chartHref(profile: Profile, persistent: boolean, now?: Date): string`; `chartTarget(hash: string): ChartTarget`; `profileFromPayload(text: string, now: Date): Profile | null` (envelope null; the page computes it).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/chart/chart-link.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { resolveBirth } from '../birth/resolve.ts';
import { newProfile, type Profile } from '../storage/profiles.ts';
import { chartHref, chartTarget, profileFromPayload } from './chart-link.ts';
import { EXACT_DETAILS } from './testing.ts';

const NOW = new Date('2026-12-18T12:00:00Z');
const ID = '00000000-0000-4000-8000-00000000000a';

function profile(label: string): Profile {
  const resolved = resolveBirth(EXACT_DETAILS, NOW.getTime());
  if (resolved.status !== 'ok') throw new Error('the Tokyo birth resolves');
  return {
    ...newProfile({ details: EXACT_DETAILS, resolved, sex: 'female', label, now: NOW, id: ID }),
    conventions: { bazi: { dayRollover: '00:00' } },
  };
}

describe('links to a chart', () => {
  it('names a kept profile by its ID', () => {
    expect(chartHref(profile('Tokyo test'), true, NOW)).toBe(`/chart#${ID}`);
    expect(chartTarget(`#${ID}`)).toEqual({ kind: 'profile', id: ID });
  });

  it("carries a can't-keep window's birth details in the fragment, every character intact", () => {
    const original = profile('祖母 in Kyoto, a label long enough to reach the sixty-character limit'.slice(0, 60));
    const href = chartHref(original, false, NOW);
    expect(href).toMatch(/^\/chart#yuhd=[A-Za-z0-9_-]+$/);
    const target = chartTarget(href.slice('/chart'.length));
    if (target.kind !== 'payload') throw new Error(`expected a payload, got ${target.kind}`);
    const carried = profileFromPayload(target.text, NOW);
    expect(carried).toMatchObject({
      label: original.label,
      details: original.details,
      sex: 'female',
      conventions: { bazi: { dayRollover: '00:00' } },
      envelope: null,
    });
    expect(carried?.input).toEqual(original.input);
  });

  it('falls back to the active profile for anything else in the fragment', () => {
    expect(chartTarget('')).toEqual({ kind: 'active' });
    expect(chartTarget('#charts')).toEqual({ kind: 'active' });
    expect(chartTarget('#yuhd=%%%')).toEqual({ kind: 'active' });
  });

  it('refuses a payload that is not a yuhd file', () => {
    expect(profileFromPayload('not json', NOW)).toBeNull();
    expect(
      profileFromPayload(
        JSON.stringify({ format: 'yuhd', version: 1, exportedAt: NOW.toISOString(), profiles: [{ label: 'x' }] }),
        NOW,
      ),
    ).toBeNull();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/chart-link.test.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Write the links**

`apps/web/src/lib/chart/chart-link.ts`:

```ts
import { newProfile, type Profile } from '../storage/profiles.ts';
import { exportProfiles, parseYuhdFile } from '../storage/yuhd-file.ts';

export type ChartTarget = { kind: 'profile'; id: string } | { kind: 'payload'; text: string } | { kind: 'active' };

const PAYLOAD = 'yuhd=';
const PROFILE_ID = /^[0-9a-f-]{36}$/;

/** Where "Open my charts" goes: the profile's ID, or, from a window that can't keep anything, its birth details. */
export function chartHref(profile: Profile, persistent: boolean, now: Date = new Date()): string {
  if (persistent) return `/chart#${profile.id}`;
  const compact = JSON.stringify(JSON.parse(exportProfiles([profile], now)));
  return `/chart#${PAYLOAD}${toBase64Url(compact)}`;
}

export function chartTarget(hash: string): ChartTarget {
  const fragment = hash.startsWith('#') ? hash.slice(1) : hash;
  if (PROFILE_ID.test(fragment)) return { kind: 'profile', id: fragment };
  if (fragment.startsWith(PAYLOAD)) {
    const text = fromBase64Url(fragment.slice(PAYLOAD.length));
    if (text !== null) return { kind: 'payload', text };
  }
  return { kind: 'active' };
}

/** The profile a can't-keep window carried here, checked like an imported .yuhd file; its chart is computed afresh. */
export function profileFromPayload(text: string, now: Date): Profile | null {
  const parsed = parseYuhdFile(text, now.getTime());
  const first = parsed.ok ? parsed.profiles[0] : undefined;
  if (!first) return null;
  const { exported, resolved } = first;
  return {
    ...newProfile({ details: exported.details, resolved, sex: exported.sex, label: exported.label, now }),
    createdAt: exported.createdAt,
    conventions: exported.conventions,
  };
}

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Null when the fragment is not base64url-encoded UTF-8; the caller then treats it as no payload at all. */
function fromBase64Url(value: string): string | null {
  try {
    const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/chart-link.test.ts`
Expected: PASS.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/chart-link.ts apps/web/src/lib/chart/chart-link.test.ts
git commit -m "feat(web): links to a chart, by profile ID or carried in the fragment" -m "A kept profile is linked as /chart#<id>. A window that cannot keep anything has no ID another page can read, so its link carries the birth details themselves in the fragment, never sent to a server and checked on arrival like an imported .yuhd file; the chart page then holds it for that visit and offers an export." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: The chart session: open, recompute, change conventions, now and the sky

Spec §2.4 and §6.2: a profile whose envelope is missing (the home page never runs the engine) or came from an older engine is computed from its stored input when it opens, and saved; a convention change recomputes and saves (§4.6); timing is computed as of today on every open (§4.4) and never stored. The page needs the engine's version without loading the engine, so the engine package exports it.

**Files:**
- Modify: `packages/engine/package.json` (exports), `apps/web/src/lib/chart/testing.ts`
- Create: `apps/web/src/lib/chart/chart-session.ts`
- Test: `apps/web/src/lib/chart/chart-session.test.ts`

**Interfaces:**
- Consumes: `EngineHandle` (Task 1); `needsRecompute`, `Profile`, `ProfileStore`, `memoryProfileStore` (`lib/storage/profiles.ts`); `announce` (`lib/storage/device.ts`); `skyMoment`, `skyRequest`, `eclipticPositions`, `EclipticPositions` (Task 4); `EngineClient`, `Outcome` (`@yuhd/engine/worker`).
- Produces:
  - `@yuhd/engine/version`: `ENGINE_VERSION: string`.
  - `chart-session.ts`: `ChartProfile = Profile & { envelope: ChartEnvelope }`; `Opened = { profile: ChartProfile; recomputedWith: string | null; saved: boolean }`; `computeEnvelope(engine, input: BirthInput, conventions: ConventionsOverride): Promise<ChartEnvelope | null>` (null when stale); `openChart(profile: Profile, deps: { engine: EngineHandle; store: ProfileStore; engineVersion: string }): Promise<Opened | null>`; `changeConventions(profile: ChartProfile, conventions: ConventionsOverride, deps: { engine: EngineHandle; store: ProfileStore; now: () => Date }): Promise<{ profile: ChartProfile; saved: boolean } | null>`; `timingNow(engine, envelope, now: Date): Promise<TimingReport | null>`; `skyPositions(engine, envelope): Promise<EclipticPositions | null>`.
  - `testing.ts` additions: `EXACT_ID`, `WINDOW_ID`, `NOW`, `profileOf(envelope: ChartEnvelope, overrides?: Partial<Profile>): Profile`, `storeWith(profiles: readonly Profile[], options?: { persistent?: boolean; refuseWrites?: boolean; refuseSettings?: boolean }): Promise<ProfileStore>`, `EngineCalls`, `FakeEngine = EngineHandle & { calls: EngineCalls; resets: number; failNext(error: Error, times?: number): void }`, `fakeEngine(): FakeEngine`.

- [ ] **Step 1: Export the engine version**

In `packages/engine/package.json`, add `"./version": "./src/version.ts"` to `exports`, after `"./ids"`:

```json
  "exports": {
    ".": "./src/index.ts",
    "./ids": "./src/ids/index.ts",
    "./version": "./src/version.ts",
    "./worker": "./src/worker/client.ts"
  },
```

- [ ] **Step 2: Add profiles, stores and a fake engine to the test support**

Append to `apps/web/src/lib/chart/testing.ts` (and merge its imports into the existing import lines at the top):

```ts
import type { BirthInput, ConventionsOverride } from '@yuhd/engine';
import type { EngineClient, Outcome } from '@yuhd/engine/worker';
import type { EngineHandle } from '../engine/engine-store.ts';
import { memoryProfileStore, type Profile, type ProfileStore } from '../storage/profiles.ts';

export const EXACT_ID = '00000000-0000-4000-8000-000000000001';
export const WINDOW_ID = '00000000-0000-4000-8000-000000000002';
export const NOW = new Date('2026-12-18T12:00:00Z');

export function profileOf(envelope: ChartEnvelope, overrides: Partial<Profile> = {}): Profile {
  const exact = envelope.input.time.known;
  return {
    id: exact ? EXACT_ID : WINDOW_ID,
    label: exact ? 'Tokyo test' : 'Tokyo, time unknown',
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    details: exact ? EXACT_DETAILS : WINDOW_DETAILS,
    sex: envelope.input.sex,
    input: envelope.input,
    conventions: {},
    envelope,
    ...overrides,
  };
}

export async function storeWith(
  profiles: readonly Profile[],
  options: { persistent?: boolean; refuseWrites?: boolean; refuseSettings?: boolean } = {},
): Promise<ProfileStore> {
  const memory = memoryProfileStore();
  for (const profile of profiles) await memory.put(profile);
  const store: ProfileStore = { ...memory, persistent: options.persistent ?? true };
  if (options.refuseWrites) {
    store.put = async () => {
      throw new DOMException('The disk is full.', 'QuotaExceededError');
    };
  }
  if (options.refuseSettings) {
    store.setSetting = async () => {
      throw new DOMException('The disk is full.', 'QuotaExceededError');
    };
  }
  return store;
}

export type EngineCalls = { chart: ConventionsOverride[]; sensitivity: number; timing: string[]; positions: Body[][] };
export type FakeEngine = EngineHandle & { calls: EngineCalls; resets: number; failNext(error: Error, times?: number): void };

function envelopeFor(input: BirthInput, conventions: ConventionsOverride): ChartEnvelope {
  const base = input.time.known ? EXACT : WINDOW;
  return {
    ...base,
    sensitivity: null,
    conventions: {
      ...base.conventions,
      jyotish: { ...base.conventions.jyotish, ...conventions.jyotish },
      humanDesign: { ...base.conventions.humanDesign, ...conventions.humanDesign },
      bazi: { ...base.conventions.bazi, ...conventions.bazi },
    },
  };
}

/** Answers from the fixtures; like the real client, an answer a newer request of the same type replaced is stale. */
export function fakeEngine(): FakeEngine {
  const calls: EngineCalls = { chart: [], sensitivity: 0, timing: [], positions: [] };
  const latest = { chart: 0, sensitivity: 0, timing: 0, positions: 0 };
  const failures: Error[] = [];
  async function answer<T>(type: keyof typeof latest, value: T): Promise<Outcome<T>> {
    latest[type] += 1;
    const id = latest[type];
    await new Promise((resolve) => setTimeout(resolve, 0));
    return id === latest[type] ? { status: 'ok', value } : { status: 'stale' };
  }
  const client: EngineClient = {
    init: async () => ({ status: 'ok', value: { swiss: EXACT.engine.swiss } }),
    chart: (input, conventions = {}) => {
      calls.chart.push(conventions);
      return answer('chart', envelopeFor(input, conventions));
    },
    sensitivity: (input) => {
      calls.sensitivity += 1;
      return answer('sensitivity', input.time.known ? EXACT.sensitivity : null);
    },
    timing: (_envelope, asOfUtc) => {
      calls.timing.push(asOfUtc);
      return answer('timing', TIMING);
    },
    positions: (utc, bodies) => {
      calls.positions.push(bodies);
      return answer('positions', positionsAt(utc, bodies));
    },
    terminate: () => {},
  };
  const handle: FakeEngine = {
    calls,
    resets: 0,
    async run<T>(job: (engine: EngineClient) => Promise<T>): Promise<T> {
      const failure = failures.shift();
      if (failure) throw failure;
      return job(client);
    },
    reset() {
      handle.resets += 1;
    },
    failNext(error: Error, times = 1) {
      for (let i = 0; i < times; i += 1) failures.push(error);
    },
  };
  return handle;
}
```

- [ ] **Step 3: Write the failing tests**

`apps/web/src/lib/chart/chart-session.test.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { EngineError } from '@yuhd/engine/worker';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeConventions, openChart, skyPositions, timingNow } from './chart-session.ts';
import { EXACT, EXACT_ID, fakeEngine, NOW, profileOf, storeWith, TIMING, WINDOW } from './testing.ts';

const OLDER: ChartEnvelope = { ...EXACT, engine: { ...EXACT.engine, version: '0.0.9' } };
const VERSION = EXACT.engine.version;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('openChart', () => {
  it('opens a chart this engine saved without computing anything', async () => {
    const engine = fakeEngine();
    const profile = profileOf(EXACT);
    const opened = await openChart(profile, { engine, store: await storeWith([profile]), engineVersion: VERSION });
    expect(opened?.profile.envelope).toBe(EXACT);
    expect(opened?.recomputedWith).toBeNull();
    expect(engine.calls.chart).toEqual([]);
  });

  it('computes a chart the home page saved without one, with its sensitivity, and keeps it', async () => {
    const engine = fakeEngine();
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    const opened = await openChart(profile, { engine, store, engineVersion: VERSION });
    expect(engine.calls.chart).toEqual([{}]);
    expect(engine.calls.sensitivity).toBe(1);
    expect(opened?.recomputedWith).toBeNull();
    expect(opened?.saved).toBe(true);
    expect((await store.get(EXACT_ID))?.envelope?.sensitivity).toEqual(EXACT.sensitivity);
  });

  it('recomputes a chart an older engine made, says which engine, and leaves the birth details alone', async () => {
    const engine = fakeEngine();
    const profile = profileOf(OLDER);
    const store = await storeWith([profile]);
    const opened = await openChart(profile, { engine, store, engineVersion: VERSION });
    expect(opened?.recomputedWith).toBe(VERSION);
    const kept = await store.get(EXACT_ID);
    expect(kept?.envelope?.engine.version).toBe(VERSION);
    expect(kept?.details).toEqual(profile.details);
  });

  it('asks for no sensitivity when the birth time is a window', async () => {
    const engine = fakeEngine();
    const profile = profileOf(WINDOW, { envelope: null });
    await openChart(profile, { engine, store: await storeWith([profile]), engineVersion: VERSION });
    expect(engine.calls.sensitivity).toBe(0);
  });

  it('lets an engine failure through and keeps nothing', async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'), 2);
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    await expect(openChart(profile, { engine, store, engineVersion: VERSION })).rejects.toMatchObject({
      code: 'wasm-load-failed',
    });
    expect((await store.get(EXACT_ID))?.envelope).toBeNull();
  });

  it('still returns the chart when the browser refuses to keep it, and says it was not kept', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile], { refuseWrites: true });
    const opened = await openChart(profile, { engine: fakeEngine(), store, engineVersion: VERSION });
    expect(opened?.profile.envelope.engine.version).toBe(VERSION);
    expect(opened?.saved).toBe(false);
  });
});

describe('changeConventions', () => {
  it('recomputes with the new conventions and keeps them with the chart', async () => {
    const engine = fakeEngine();
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    const changed = await changeConventions(
      profile,
      { jyotish: { dashaYearDays: 365.25 } },
      { engine, store, now: () => NOW },
    );
    expect(engine.calls.chart).toEqual([{ jyotish: { dashaYearDays: 365.25 } }]);
    const kept = await store.get(EXACT_ID);
    expect(kept?.conventions).toEqual({ jyotish: { dashaYearDays: 365.25 } });
    expect(kept?.envelope?.conventions.jyotish.dashaYearDays).toBe(365.25);
    expect(kept?.updatedAt).toBe(NOW.toISOString());
    expect(changed?.saved).toBe(true);
  });

  it('drops an answer a newer change replaced, so only the last choice is kept', async () => {
    const engine = fakeEngine();
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    const deps = { engine, store, now: () => NOW };
    const [first, second] = await Promise.all([
      changeConventions(profile, { jyotish: { node: 'true' } }, deps),
      changeConventions(profile, { bazi: { dayRollover: '00:00' } }, deps),
    ]);
    expect(first).toBeNull();
    expect(second?.profile.conventions).toEqual({ bazi: { dayRollover: '00:00' } });
    expect((await store.get(EXACT_ID))?.conventions).toEqual({ bazi: { dayRollover: '00:00' } });
  });
});

describe('now and the sky', () => {
  it('works out the timing as of this moment', async () => {
    const engine = fakeEngine();
    const report = await timingNow(engine, EXACT, NOW);
    expect(engine.calls.timing).toEqual([NOW.toISOString()]);
    expect(report?.asOfUtc).toBe(TIMING.asOfUtc);
  });

  it('asks for the sky at the birth instant with the node Human Design uses', async () => {
    const engine = fakeEngine();
    const sky = await skyPositions(engine, EXACT);
    expect(engine.calls.positions[0]?.at(-1)).toBe('true-node');
    expect(sky?.moon?.lon).toBeCloseTo(81.64, 1);
    const mean = await skyPositions(engine, {
      ...EXACT,
      conventions: { ...EXACT.conventions, humanDesign: { node: 'mean' } },
    });
    expect(engine.calls.positions[1]?.at(-1)).toBe('mean-node');
    expect(mean?.['north-node']).toBeDefined();
  });

  it('runs against fixtures from this engine version (after an engine bump, rerun scripts/chart-fixtures.ts and scripts/position-fixtures.ts)', () => {
    expect(VERSION).toBe(ENGINE_VERSION);
  });
});
```

- [ ] **Step 4: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/chart-session.test.ts`
Expected: FAIL, `./chart-session.ts` not found.

- [ ] **Step 5: Write the session**

`apps/web/src/lib/chart/chart-session.ts`:

```ts
import type { BirthInput, ChartEnvelope, ConventionsOverride, TimingReport } from '@yuhd/engine';
import type { EngineHandle } from '../engine/engine-store.ts';
import { announce } from '../storage/device.ts';
import { needsRecompute, type Profile, type ProfileStore } from '../storage/profiles.ts';
import { type EclipticPositions, eclipticPositions, skyMoment, skyRequest } from './birth-sky.ts';

export type ChartProfile = Profile & { envelope: ChartEnvelope };
export type Opened = { profile: ChartProfile; recomputedWith: string | null; saved: boolean };

/** The chart and, for an exact time, its sensitivity; null when a newer request replaced this one. */
export async function computeEnvelope(
  engine: EngineHandle,
  input: BirthInput,
  conventions: ConventionsOverride,
): Promise<ChartEnvelope | null> {
  const [chart, sensitivity] = await Promise.all([
    engine.run((client) => client.chart(input, conventions)),
    input.time.known ? engine.run((client) => client.sensitivity(input, conventions)) : null,
  ]);
  if (chart.status === 'stale' || sensitivity?.status === 'stale') return null;
  return sensitivity ? { ...chart.value, sensitivity: sensitivity.value } : chart.value;
}

async function keep(store: ProfileStore, profile: Profile): Promise<boolean> {
  try {
    await store.put(profile);
    return true;
  } catch (error) {
    console.warn('yuhd: this browser did not keep the chart; it is computed again next time', error);
    return false;
  }
}

/** A saved chart from this engine opens as it is; a missing one, or one from an older engine, is computed and kept. */
export async function openChart(
  profile: Profile,
  deps: { engine: EngineHandle; store: ProfileStore; engineVersion: string },
): Promise<Opened | null> {
  if (profile.envelope && !needsRecompute(profile, deps.engineVersion)) {
    return { profile: { ...profile, envelope: profile.envelope }, recomputedWith: null, saved: true };
  }
  const envelope = await computeEnvelope(deps.engine, profile.input, profile.conventions);
  if (!envelope) return null;
  const next: ChartProfile = { ...profile, envelope };
  const saved = await keep(deps.store, next);
  return { profile: next, recomputedWith: profile.envelope ? envelope.engine.version : null, saved };
}

export async function changeConventions(
  profile: ChartProfile,
  conventions: ConventionsOverride,
  deps: { engine: EngineHandle; store: ProfileStore; now: () => Date },
): Promise<{ profile: ChartProfile; saved: boolean } | null> {
  const envelope = await computeEnvelope(deps.engine, profile.input, conventions);
  if (!envelope) return null;
  const next: ChartProfile = { ...profile, conventions, envelope, updatedAt: deps.now().toISOString() };
  const saved = await keep(deps.store, next);
  if (saved) announce({ type: 'profiles-changed' });
  return { profile: next, saved };
}

/** Timing as of now; never stored (spec §6.1). */
export async function timingNow(engine: EngineHandle, envelope: ChartEnvelope, now: Date): Promise<TimingReport | null> {
  const outcome = await engine.run((client) => client.timing(envelope, now.toISOString()));
  return outcome.status === 'ok' ? outcome.value : null;
}

export async function skyPositions(engine: EngineHandle, envelope: ChartEnvelope): Promise<EclipticPositions | null> {
  const request = skyRequest(envelope.conventions.humanDesign.node);
  const outcome = await engine.run((client) =>
    client.positions(skyMoment(envelope.input).toISOString(), request, { kind: 'tropical' }),
  );
  return outcome.status === 'ok' ? eclipticPositions(request, outcome.value) : null;
}
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart`
Expected: PASS, every chart test.

- [ ] **Step 7: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/engine test:node
git add packages/engine/package.json apps/web/src/lib/chart
git commit -m "feat(web): the chart session: open, recompute, change conventions, now and the sky" -m "A profile the home page saved has no chart yet, and one from an older engine must be recomputed from its stored input when it opens (spec 6.2); both are then kept. A convention change recomputes and saves, an answer a newer request replaced is dropped, timing is worked out as of now and never stored, and the sky asks for the node Human Design uses. The engine exports its version so the page can tell without loading it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

> **Controller only, after the stage's last review passes (not part of any task or its commit):** set Stage 1's **Status** to Complete in this plan.

---

## Stage 2: The drawings

**Goal:** each part of the page as its own component, drawn to the approved mockups, lit by one selected body, tested on Chromium and WebKit.
**Success Criteria:** every component renders from the fixtures, lights the selected body where it appears, honors `still`, and passes svelte-check with no warnings.
**Tests:** `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart` and the node tests of each new `lib` module.
**Status:** Complete

Before writing markup in any Stage 2 task, read `DESIGN.md`, `.claude/skills/impeccable/reference/craft-floor.md`, `docs/design/3a-chart/chart.css` and the matching function in `docs/design/3a-chart/chart.js`; open `docs/design/3a-chart/chart.html` in a browser to see the state being built.

### Task 8: Stardust shared with the birth mark, and the gathering

Spec §5.3 and approved decision 7: on first view each chart gathers from stardust, "the same stardust that forms the birth mark on the home page"; the mockup's blur fade is replaced. The home renderer's stardust math moves to its own module, unchanged in behavior, and a `Gather` wrapper uses it over any chart figure.

**Files:**
- Create: `apps/web/src/scripts/sky/stardust.ts`, `apps/web/src/components/chart/figure-targets.ts`, `apps/web/src/components/chart/Gather.svelte`
- Modify: `apps/web/src/scripts/sky/sky-renderer.ts`
- Test: `apps/web/src/scripts/sky/stardust.test.ts`, `apps/web/src/components/chart/Gather.browser.test.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces:
  - `stardust.ts`: `Point`, `Dust = { from: Point; to: Point; delay: number; twinkle: number }`, `DustFrame = Point & { alpha: number; settle: number }`, `GATHER_MS = 2600`, `seeded(seed: number): () => number`, `scatterDust(targets: readonly Point[], area: { width: number; top: number; bottom: number }, seed: number): Dust[]`, `dustAt(dust: Dust, u: number, now: number): DustFrame` (`u` is elapsed time over `GATHER_MS`), `figureAlpha(u: number): number`, `pointsAlong(segments: readonly (readonly [Point, Point])[], count: number): Point[]`.
  - `figure-targets.ts`: `figureTargets(root: Element, origin: { left: number; top: number }, count: number): Point[]` (points along every SVG shape and every `[data-gather-box]` box under `root`).
  - `Gather.svelte` props: `{ still: boolean; seed: number; duration?: number; children: Snippet }`. Its children are hidden until the figure scrolls into view, then gather from stardust; with `still`, they show at once.

- [ ] **Step 1: Write the failing stardust tests**

`apps/web/src/scripts/sky/stardust.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { dustAt, figureAlpha, GATHER_MS, pointsAlong, scatterDust } from './stardust';

/** The home page's birth mark as it was written before this module, kept as the oracle the shared code must match. */
function homeScatter(targets: { x: number; y: number }[], width: number, horizonY: number) {
  let s = 31;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return targets.map((to) => ({
    from: { x: rnd() * width, y: rnd() * horizonY * 0.95 },
    to,
    delay: rnd() * 0.35,
    twinkle: rnd() * Math.PI * 2,
  }));
}
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

describe('stardust', () => {
  const targets = [
    { x: 10, y: 20 },
    { x: 300, y: 140 },
    { x: -40, y: 75 },
  ];

  it('scatters exactly as the home page birth mark did', () => {
    const shared = scatterDust(targets, { width: 800, top: 0, bottom: 620 * 0.95 }, 31);
    const home = homeScatter(targets, 800, 620);
    shared.forEach((dust, i) => {
      const old = home[i];
      if (!old) throw new Error(`no grain ${i}`);
      expect(dust.from.x).toBeCloseTo(old.from.x, 9);
      expect(dust.from.y).toBeCloseTo(old.from.y, 9);
      expect(dust.to).toEqual(old.to);
      expect(dust.delay).toBeCloseTo(old.delay, 12);
      expect(dust.twinkle).toBeCloseTo(old.twinkle, 12);
    });
  });

  it('moves each grain as the home page did, from where it starts to where it settles', () => {
    const [dust] = scatterDust(targets, { width: 800, top: 0, bottom: 589 }, 31);
    if (!dust) throw new Error('one grain');
    for (const u of [0, 0.2, 0.5, 0.9, 1.2]) {
      const k = easeInOut((u - dust.delay) / 0.65);
      const frame = dustAt(dust, u, 1234);
      expect(frame.x).toBeCloseTo(dust.from.x + (dust.to.x - dust.from.x) * k, 9);
      expect(frame.y).toBeCloseTo(dust.from.y + (dust.to.y - dust.from.y) * k - Math.sin(k * Math.PI) * 30, 9);
      expect(frame.alpha).toBeCloseTo((0.3 + 0.5 * k) * (0.75 + 0.25 * Math.sin(1234 / 400 + dust.twinkle)), 9);
    }
    const settled = dustAt(dust, 1.4, 0);
    expect(settled.x).toBeCloseTo(10, 9);
    expect(settled.y).toBeCloseTo(20, 9);
    expect(settled.settle).toBeCloseTo(1, 9);
  });

  it('brings the figure in as the dust settles', () => {
    expect(figureAlpha(0.5)).toBe(0);
    expect(figureAlpha(1.25)).toBe(1);
    expect(GATHER_MS).toBe(2600);
  });

  it('spreads points evenly along a figure', () => {
    expect(
      pointsAlong(
        [
          [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
          ],
          [
            { x: 10, y: 0 },
            { x: 10, y: 10 },
          ],
        ],
        4,
      ),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ]);
    expect(pointsAlong([], 4)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/scripts/sky/stardust.test.ts`
Expected: FAIL, `./stardust` not found.

- [ ] **Step 3: Write the shared stardust**

`apps/web/src/scripts/sky/stardust.ts`:

```ts
export interface Point {
  x: number;
  y: number;
}
export interface Dust {
  from: Point;
  to: Point;
  delay: number;
  twinkle: number;
}
export type DustFrame = Point & { alpha: number; settle: number };

/** How long stardust takes to gather into a figure: the home page's birth mark and the chart page's charts. */
export const GATHER_MS = 2600;

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeOut = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** One grain per target, starting somewhere in the area; the same seed always scatters the same way. */
export function scatterDust(
  targets: readonly Point[],
  area: { width: number; top: number; bottom: number },
  seed: number,
): Dust[] {
  const rnd = seeded(seed);
  return targets.map((to) => ({
    from: { x: rnd() * area.width, y: area.top + rnd() * (area.bottom - area.top) },
    to: { x: to.x, y: to.y },
    delay: rnd() * 0.35,
    twinkle: rnd() * TAU,
  }));
}

/** Where a grain is at progress u (elapsed over GATHER_MS), how bright it is, and how far it has settled. */
export function dustAt(dust: Dust, u: number, now: number): DustFrame {
  const k = easeInOut((u - dust.delay) / (1 - 0.35));
  return {
    x: dust.from.x + (dust.to.x - dust.from.x) * k,
    y: dust.from.y + (dust.to.y - dust.from.y) * k - Math.sin(k * Math.PI) * 30,
    alpha: (0.3 + 0.5 * k) * (0.75 + 0.25 * Math.sin(now / 400 + dust.twinkle)),
    settle: clamp01((u - 1) / 0.4),
  };
}

/** How much of the figure itself shows: nothing until the dust is nearly in place. */
export function figureAlpha(u: number): number {
  return easeOut((u - 0.85) / 0.4);
}

export function pointsAlong(segments: readonly (readonly [Point, Point])[], count: number): Point[] {
  const lengths = segments.map(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (total === 0 || count <= 0) return [];
  const out: Point[] = [];
  let index = 0;
  let before = 0;
  for (let k = 0; k < count; k += 1) {
    const at = (k / count) * total;
    while (index < segments.length - 1 && before + (lengths[index] ?? 0) < at) {
      before += lengths[index] ?? 0;
      index += 1;
    }
    const segment = segments[index];
    if (!segment) break;
    const length = lengths[index] ?? 0;
    const f = length > 0 ? (at - before) / length : 0;
    const [a, b] = segment;
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  }
  return out;
}
```

- [ ] **Step 4: Run the stardust tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/scripts/sky/stardust.test.ts`
Expected: PASS.

- [ ] **Step 5: Point the home renderer at the shared stardust**

In `apps/web/src/scripts/sky/sky-renderer.ts`:

1. Add the import, after `import { sigilFor, sigilTargets } from './sigil';`:

```ts
import { type Dust, dustAt, figureAlpha, GATHER_MS, scatterDust, seeded } from './stardust';
```

2. Delete the local `interface Dust { ... }`, the `const SIGIL_MS = 2600;` line, the `const easeInOut = ...` arrow function and the local `function seeded(...) { ... }`. Keep `clamp`, `easeOut`, `mix`, `TAU` and everything else: they are used elsewhere in the renderer.

3. Replace the body of `formSigil` with:

```ts
    const { width, horizonY } = this.layout;
    const size = Math.min(280, width * 0.5);
    const sigil = sigilFor(longitudes, size);
    this.sigilLines = sigil;
    this.sigilStart = performance.now();
    const center = this.sigilCenter();
    const targets = sigilTargets(sigil, width < 700 ? 320 : 560).map((t) => ({ x: center.x + t.x, y: center.y + t.y }));
    this.dust = scatterDust(targets, { width, top: 0, bottom: horizonY * 0.95 }, 31);
    this.drawOnce();
```

4. Replace `sigilProgress` with:

```ts
  private sigilProgress(now: number): number {
    return this.options.reducedMotion ? 1.2 : (now - this.sigilStart) / GATHER_MS;
  }
```

5. In `drawSigilDust`, replace the `for (const d of this.dust) { ... }` loop with:

```ts
      for (const d of this.dust) {
        const grain = dustAt(d, u, now);
        const underText =
          grain.settle > 0 &&
          this.masks.some((m) => grain.x > m.left && grain.x < m.right && grain.y > m.top && grain.y < m.bottom);
        ctx.fillStyle = `rgba(255,240,214,${grain.alpha * (1 - grain.settle * (underText ? 1 : 0.6))})`;
        ctx.fillRect(grain.x - 0.7, grain.y - 0.7, 1.4, 1.4);
      }
```

and its `return` line with:

```ts
    return { ...this.sigilCenter(), size: Math.min(280, this.layout.width * 0.5), alpha: figureAlpha(u) };
```

6. In `drawSigilLines`, replace `const show = easeOut((this.sigilProgress(now) - 0.85) / 0.4);` with `const show = figureAlpha(this.sigilProgress(now));`.

Run: `pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web exec vitest run --project node src/scripts`
Expected: 0 errors, 0 warnings; every script test passes. Then build, run `pnpm --filter @yuhd/web exec wrangler dev --port 4420 --ip 127.0.0.1`, enter a birth on `/` and watch the birth mark gather: it must look as it did before (same scatter, same path, same timing).

- [ ] **Step 6: Write the failing gathering tests**

`apps/web/src/components/chart/Gather.browser.test.ts`:

```ts
import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { figureTargets } from './figure-targets';
import Gather from './Gather.svelte';

const figure = createRawSnippet(() => ({
  render: () =>
    '<svg viewBox="0 0 100 100" width="200" height="200"><line x1="0" y1="50" x2="100" y2="50" stroke="white"></line></svg>',
}));

describe('the gathering', () => {
  it('gathers a figure from stardust when it comes into view, then leaves it settled', async () => {
    const { container } = await render(Gather, { still: false, seed: 7, duration: 150, children: figure });
    const shown = (): string => container.querySelector<HTMLElement>('.figure')?.style.opacity ?? 'missing';
    await expect.poll(() => container.querySelector('canvas')).not.toBeNull();
    await expect.poll(() => container.querySelector('canvas'), { timeout: 3000 }).toBeNull();
    expect(shown()).toBe('');
  });

  it('shows a still figure at once, with no stardust', async () => {
    const { container } = await render(Gather, { still: true, seed: 7, children: figure });
    expect(container.querySelector('canvas')).toBeNull();
    expect(container.querySelector<HTMLElement>('.figure')?.style.opacity).toBe('');
  });

  it('finds points along what the figure draws, in the figure box', async () => {
    const { container } = await render(Gather, { still: true, seed: 7, children: figure });
    const box = container.querySelector('.gather');
    if (!box) throw new Error('no gather box');
    const points = figureTargets(box, box.getBoundingClientRect(), 4);
    expect(points).toHaveLength(4);
    for (const p of points) expect(p.y).toBeCloseTo(100, 0);
    expect(points[0]?.x).toBeCloseTo(0, 0);
    expect(points[2]?.x).toBeCloseTo(100, 0);
  });
});
```

- [ ] **Step 7: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/Gather.browser.test.ts`
Expected: FAIL, `./Gather.svelte` not found.

- [ ] **Step 8: Write the targets and the gathering**

`apps/web/src/components/chart/figure-targets.ts`:

```ts
import { type Point, pointsAlong } from '../../scripts/sky/stardust';

const SHAPES = 'path, line, rect, circle, ellipse, polygon, polyline';

/** Points along everything a chart figure draws, in the figure box's own coordinates, for stardust to settle on. */
export function figureTargets(root: Element, origin: { left: number; top: number }, count: number): Point[] {
  const segments: [Point, Point][] = [];
  const local = (x: number, y: number): Point => ({ x: x - origin.left, y: y - origin.top });
  for (const shape of root.querySelectorAll<SVGGeometryElement>(SHAPES)) {
    if (shape.closest('defs, mask, clipPath')) continue;
    const toScreen = shape.getScreenCTM();
    if (!toScreen) continue;
    const length = shape.getTotalLength();
    if (!(length > 0)) continue;
    const steps = Math.max(2, Math.ceil(length / 6));
    let previous: Point | null = null;
    for (let i = 0; i <= steps; i += 1) {
      const at = shape.getPointAtLength((length * i) / steps);
      const screen = new DOMPoint(at.x, at.y).matrixTransform(toScreen);
      const point = local(screen.x, screen.y);
      if (previous) segments.push([previous, point]);
      previous = point;
    }
  }
  for (const box of root.querySelectorAll('[data-gather-box]')) {
    const r = box.getBoundingClientRect();
    const corners = [local(r.left, r.top), local(r.right, r.top), local(r.right, r.bottom), local(r.left, r.bottom)];
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % 4];
      if (next) segments.push([corner, next]);
    });
  }
  return pointsAlong(segments, count);
}
```

`apps/web/src/components/chart/Gather.svelte`:

```svelte
<script lang="ts">
import { onMount, type Snippet } from 'svelte';
import { dustAt, figureAlpha, GATHER_MS, scatterDust } from '../../scripts/sky/stardust';
import { figureTargets } from './figure-targets';

type Props = { still: boolean; seed: number; duration?: number; children: Snippet };
let { still, seed, duration = GATHER_MS, children }: Props = $props();

let box = $state<HTMLDivElement | null>(null);
let figure = $state<HTMLDivElement | null>(null);
let canvas = $state<HTMLCanvasElement | null>(null);
let started = $state(false);
let gathering = $state(false);
let progress = $state(0);
let lift = $state(0);
let tall = $state(0);

const opacity = $derived(
  still || (started && !gathering) ? null : started ? Math.min(1, Math.max(0, figureAlpha(progress))) : 0,
);

onMount(() => {
  if (still || !box) return;
  const root = box;
  let frame = 0;

  function gather(rect: DOMRect): void {
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !figure) {
      gathering = false;
      return;
    }
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(tall * dpr);
    const targets = figureTargets(figure, rect, innerWidth < 700 ? 320 : 560).map((p) => ({ x: p.x, y: p.y + lift }));
    const dust = scatterDust(targets, { width: rect.width, top: 0, bottom: lift + rect.height * 0.2 }, seed);
    let elapsed = 0;
    let last = performance.now();
    const draw = (now: number): void => {
      // A hidden page stops animation frames; capping each step resumes the gathering where it paused.
      elapsed += Math.min(50, now - last);
      last = now;
      progress = elapsed / duration;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, rect.width, tall);
      context.globalCompositeOperation = 'lighter';
      for (const grain of dust) {
        const p = dustAt(grain, progress, now);
        context.fillStyle = `rgba(255,240,214,${p.alpha * (1 - p.settle * 0.6)})`;
        context.fillRect(p.x - 0.7, p.y - 0.7, 1.4, 1.4);
      }
      if (progress < 1.4) frame = requestAnimationFrame(draw);
      else gathering = false;
    };
    frame = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      const rect = root.getBoundingClientRect();
      lift = rect.height * 0.5;
      tall = rect.height + lift;
      started = true;
      gathering = true;
      frame = requestAnimationFrame(() => gather(rect));
    },
    { threshold: 0.2 },
  );
  observer.observe(root);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
});
</script>

<div class="gather" bind:this={box}>
  <div class="figure" bind:this={figure} style:opacity={opacity}>
    {@render children()}
  </div>
  {#if gathering}
    <canvas class="dust" bind:this={canvas} aria-hidden="true" style:top={`${-lift}px`} style:height={`${tall}px`}></canvas>
  {/if}
</div>

<style>
  .gather {
    position: relative;
  }

  .dust {
    position: absolute;
    left: 0;
    width: 100%;
    pointer-events: none;
  }
</style>
```

- [ ] **Step 9: Run the gathering tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/Gather.browser.test.ts`
Expected: PASS on chromium and webkit.

- [ ] **Step 10: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/scripts/sky apps/web/src/components/chart
git commit -m "feat(web): charts gather from the birth mark's stardust" -m "The approved mockups fade each chart in from a blur and ask Part 2 to gather it from the same stardust as the home page's birth mark. The renderer's stardust math moves to its own module with a test that pins it to the old code, and a Gather wrapper samples any drawn figure and settles the same dust on it once it scrolls into view; still pages show the figure at once." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: The bodygraph, gates at their conventional positions

Spec §5.2: centers as hairline shapes, a defined center glows faintly from within, defined channels are threads of light, personality in warm arc light and design in cooler starlight (approved decision 2). The mockup README asks Part 2 to draw the gates at their conventional positions instead of the mockup's directions between centers. This task also adds the page's new color tokens and keyframes, and the `selectBody` action every drawing uses: spec §5.1 selects a body by tap, hover or keyboard focus.

**Files:**
- Create: `apps/web/src/lib/chart/bodygraph-geometry.ts`, `apps/web/src/components/chart/actions.ts`, `apps/web/src/components/chart/Bodygraph.svelte`
- Modify: `apps/web/src/styles/global.css`
- Test: `apps/web/src/lib/chart/bodygraph-geometry.test.ts`, `apps/web/src/components/chart/actions.browser.test.ts`, `apps/web/src/components/chart/Bodygraph.browser.test.ts`, `apps/web/src/components/chart/chart-classes.test.ts`

**Interfaces:**
- Consumes: `Center` (names); `SkyBody` (Task 3); `Point` (Task 4).
- Produces:
  - `bodygraph-geometry.ts`: `CenterShape`; `CENTERS: Readonly<Record<Center, { x: number; y: number; r: number; shape: CenterShape }>>`; `CENTER_ORDER: readonly Center[]`; `CENTER_GATES: Readonly<Record<Center, readonly number[]>>`; `CHANNELS: readonly (readonly [number, number])[]` (the 36); `gateAnchor(gate: number): Point`; `centerOf(gate: number): Center`; `centerPath(center: Center): string`; `channelPath(a: number, b: number): string`; `channelHalves(a: number, b: number): [string, string]` (from each gate to the channel's middle); `COLUMN_ORDER: readonly SkyBody[]`.
  - `actions.ts`: `SelectOptions = { body: SkyBody; onselect: (body: SkyBody) => void }`; `selectBody: Action<Element, SelectOptions>` (click or tap, keyboard focus, and a mouse resting 150 ms all select).
  - `Bodygraph.svelte` props: `{ envelope: ChartEnvelope; selected: SkyBody; phone: boolean; still: boolean; onselect: (body: SkyBody) => void }`. Marks: `.center[data-center]` (`.defined`, `.depends`), `[data-lit="personality" | "design"]` on the selected body's gates, `[data-body]` on desktop columns, `.lit-label` on phones.
  - `global.css`: `--cool`, `--cool-soft`, `--halo`, `--day-halo`; `@keyframes chart-breathe`, `@keyframes chart-twinkle`.
  - `chart-classes.test.ts` (node): no chart component's markup uses a class `global.css` defines, except `brand`, `visually-hidden` and `go`. It reads every `components/chart/*.svelte` from disk (Vitest's node project serves CSS imports as empty strings, so it reads files with `node:fs`), so it also covers the components later tasks add.

- [ ] **Step 1: Add the tokens and keyframes**

In `apps/web/src/styles/global.css`, inside `:root`, after `--ember-hover: #f5b06a;`, add:

```css
  --cool: #cdd8ff;
  --cool-soft: rgb(205 216 255 / 0.7);
  --halo: 0 0 18px var(--night-0), 0 0 40px var(--night-0);
  --day-halo: 0 0 14px rgb(10 28 58 / 0.9), 0 0 30px rgb(10 28 58 / 0.7);
```

Append to the end of the file:

```css
/* ---- the chart page */

@keyframes chart-breathe {
  50% {
    opacity: 0.55;
  }
}

@keyframes chart-twinkle {
  50% {
    opacity: 0.45;
  }
}
```

- [ ] **Step 2: Guard the chart's class names against the site stylesheet**

`apps/web/src/styles/global.css` styles the home page through class names like `.threads`, `.tag`, `.fold`, `.top`, `.pillar` and `.controls`; a chart component that reused one would take those rules too (Global Constraints). `apps/web/src/components/chart/chart-classes.test.ts`:

```ts
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Classes chart components take from the site on purpose: the brand link, the screen-reader utility, the Ember pill. */
const SHARED: ReadonlySet<string> = new Set(['brand', 'visually-hidden', 'go']);
const HERE = new URL('.', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, HERE), 'utf8');

function siteClasses(css: string): Set<string> {
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}');
  return new Set([...selectors.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? ''));
}

function markupClasses(source: string): string[] {
  const markup = source.replace(/<script[\s\S]*?<\/script>/, '').replace(/<style[\s\S]*?<\/style>/, '');
  const attributes = [...markup.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => (m[1] ?? '').split(/\s+/));
  const directives = [...markup.matchAll(/\bclass:([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? '');
  return [...attributes, ...directives].filter((name) => name !== '');
}

describe('chart component classes', () => {
  it('never reuse a class the site-wide stylesheet defines, except the three shared on purpose', () => {
    const site = siteClasses(read('../../styles/global.css'));
    const files = readdirSync(HERE).filter((name) => name.endsWith('.svelte'));
    expect(site.has('threads')).toBe(true);
    expect(files.length).toBeGreaterThan(0);
    const clashes = files.flatMap((file) =>
      markupClasses(read(file))
        .filter((name) => site.has(name) && !SHARED.has(name))
        .map((name) => `${file}: .${name}`),
    );
    expect(clashes).toEqual([]);
  });
});
```

Every chart component test from here on starts with `import '../../styles/global.css';`, so a rule that does leak through some other name shows in the browser tests too.

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/components/chart/chart-classes.test.ts`
Expected: PASS (Task 8's `Gather.svelte` uses no site class). It stays as a guard: every later task's components must keep it passing.

- [ ] **Step 3: Write the failing geometry tests**

`apps/web/src/lib/chart/bodygraph-geometry.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  CENTER_GATES,
  CENTER_ORDER,
  CENTERS,
  CHANNELS,
  centerOf,
  channelHalves,
  gateAnchor,
} from './bodygraph-geometry.ts';
import { EXACT } from './testing.ts';

const x = (gate: number): number => gateAnchor(gate).x;
const y = (gate: number): number => gateAnchor(gate).y;
const increasing = (values: number[]): boolean => values.every((v, i) => i === 0 || v > (values[i - 1] ?? v));

describe('the bodygraph geometry', () => {
  it('places each of the 64 gates in exactly one center', () => {
    const all = CENTER_ORDER.flatMap((center) => [...CENTER_GATES[center]]);
    expect(all).toHaveLength(64);
    expect(new Set(all).size).toBe(64);
    for (let gate = 1; gate <= 64; gate += 1) expect(all).toContain(gate);
  });

  it('draws every gate inside its own center', () => {
    for (let gate = 1; gate <= 64; gate += 1) {
      const c = CENTERS[centerOf(gate)];
      expect(Math.abs(x(gate) - c.x), `gate ${gate}`).toBeLessThanOrEqual(c.r);
      expect(Math.abs(y(gate) - c.y), `gate ${gate}`).toBeLessThanOrEqual(c.r);
    }
  });

  it('keeps the conventional order along each edge', () => {
    expect(increasing([x(64), x(61), x(63)])).toBe(true);
    expect(increasing([x(47), x(24), x(4)])).toBe(true);
    expect(increasing([x(17), x(43), x(11)])).toBe(true);
    expect(increasing([x(62), x(23), x(56)])).toBe(true);
    expect(increasing([x(31), x(8), x(33)])).toBe(true);
    expect(increasing([y(16), y(20)])).toBe(true);
    expect(increasing([y(35), y(12), y(45)])).toBe(true);
    expect(increasing([x(7), x(1), x(13)])).toBe(true);
    expect(increasing([x(15), x(2), x(46)])).toBe(true);
    expect(x(10)).toBeLessThan(x(25));
    expect(increasing([x(5), x(14), x(29)])).toBe(true);
    expect(increasing([x(42), x(3), x(9)])).toBe(true);
    expect(increasing([y(34), y(27)])).toBe(true);
    expect(increasing([x(53), x(60), x(52)])).toBe(true);
    expect(increasing([y(54), y(38), y(58)])).toBe(true);
    expect(increasing([y(19), y(39), y(41)])).toBe(true);
    expect(increasing([x(48), x(57), x(44), x(50)])).toBe(true);
    expect(increasing([x(18), x(28), x(32)])).toBe(true);
    expect(increasing([x(6), x(37), x(22), x(36)])).toBe(true);
    expect(increasing([x(49), x(55), x(30)])).toBe(true);
  });

  it('joins two different centers with each of the 36 channels, the chart’s own among them', () => {
    expect(CHANNELS).toHaveLength(36);
    for (const [a, b] of CHANNELS) expect(centerOf(a), `${a}-${b}`).not.toBe(centerOf(b));
    const keys = new Set(CHANNELS.map(([a, b]) => `${a}-${b}`));
    for (const [a, b] of EXACT.humanDesign.channels ?? []) expect(keys.has(`${a}-${b}`), `${a}-${b}`).toBe(true);
  });

  it('splits a channel into two halves that meet in its middle, and bends 20–34 around the G center', () => {
    expect(channelHalves(1, 8)).toEqual(['M260 271 L260 252.5', 'M260 234 L260 252.5']);
    expect(channelHalves(20, 34)[0]).toContain('Q');
  });
});
```

- [ ] **Step 4: Write the failing action and bodygraph tests**

`apps/web/src/components/chart/actions.browser.test.ts`:

```ts
import '../../styles/global.css';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SkyBody } from '../../lib/chart/links';
import { selectBody } from './actions';

function attach(): { node: HTMLButtonElement; onselect: ReturnType<typeof vi.fn<(body: SkyBody) => void>> } {
  const node = document.createElement('button');
  node.textContent = 'Moon';
  document.body.append(node);
  const onselect = vi.fn<(body: SkyBody) => void>();
  selectBody(node, { body: 'moon', onselect });
  return { node, onselect };
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('selecting a body', () => {
  it('selects on a tap or a click', () => {
    const { node, onselect } = attach();
    node.click();
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('selects on keyboard focus', () => {
    const { node, onselect } = attach();
    node.focus();
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('selects when a mouse rests on it, not when one passes over', () => {
    vi.useFakeTimers();
    const { node, onselect } = attach();
    node.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(100);
    node.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(200);
    expect(onselect).not.toHaveBeenCalled();
    node.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(160);
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('leaves a finger to its tap', () => {
    vi.useFakeTimers();
    const { node, onselect } = attach();
    node.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }));
    vi.advanceTimersByTime(300);
    expect(onselect).not.toHaveBeenCalled();
  });
});
```

`apps/web/src/components/chart/Bodygraph.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { gateAnchor } from '../../lib/chart/bodygraph-geometry';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import Bodygraph from './Bodygraph.svelte';

const props = { envelope: EXACT, selected: 'sun' as const, phone: false, still: true, onselect: () => {} };
const centers = (root: HTMLElement, selector: string): (string | null)[] =>
  [...root.querySelectorAll(selector)].map((c) => c.getAttribute('data-center'));

describe('the bodygraph', () => {
  it('draws nine centers and lights the four this chart defines', async () => {
    const { container } = await render(Bodygraph, props);
    expect(container.querySelectorAll('.center')).toHaveLength(9);
    expect(centers(container, '.center.defined')).toEqual(['ajna', 'throat', 'g', 'heart']);
  });

  it("lights the selected body's two gates at their conventional places, in two lights", async () => {
    const { container } = await render(Bodygraph, props);
    const personality = container.querySelector('[data-lit="personality"]');
    const design = container.querySelector('[data-lit="design"]');
    expect(personality?.getAttribute('cx')).toBe(String(gateAnchor(58).x));
    expect(personality?.getAttribute('cy')).toBe(String(gateAnchor(58).y));
    expect(design?.getAttribute('cx')).toBe(String(gateAnchor(48).x));
    expect(personality?.getAttribute('fill')).toBe('#ffe2b4');
    expect(design?.getAttribute('fill')).toBe('#cdd8ff');
  });

  it('selects a body from its row of activations', async () => {
    const onselect = vi.fn();
    const { container } = await render(Bodygraph, { ...props, onselect });
    container.querySelector('[data-body="moon"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('on a phone leaves out the rows and names the lit gates beside them', async () => {
    const { container } = await render(Bodygraph, { ...props, phone: true });
    expect(container.querySelectorAll('[data-body]')).toHaveLength(0);
    expect([...container.querySelectorAll('.lit-label')].map((t) => t.textContent)).toEqual(['58.6', '48.2']);
  });

  it('draws a center whose state depends on the birth time in dashes', async () => {
    const { container } = await render(Bodygraph, { ...props, envelope: WINDOW });
    expect(centers(container, '.center.depends')).toEqual(['heart', 'spleen', 'solar-plexus']);
  });
});
```

- [ ] **Step 5: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/bodygraph-geometry.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/actions.browser.test.ts src/components/chart/Bodygraph.browser.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 6: Write the geometry**

`apps/web/src/lib/chart/bodygraph-geometry.ts`:

```ts
import type { SkyBody } from './links.ts';
import type { Center } from './names.ts';
import type { Point } from './sky-view.ts';

export type CenterShape = 'up' | 'down' | 'square' | 'diamond' | 'heart' | 'right' | 'left';

/** The nine centers in a 520 × 560 box, placed as the approved mockup places them. */
export const CENTERS: Readonly<Record<Center, { x: number; y: number; r: number; shape: CenterShape }>> = {
  head: { x: 260, y: 48, r: 30, shape: 'up' },
  ajna: { x: 260, y: 124, r: 30, shape: 'down' },
  throat: { x: 260, y: 210, r: 28, shape: 'square' },
  g: { x: 260, y: 302, r: 36, shape: 'diamond' },
  heart: { x: 334, y: 334, r: 18, shape: 'heart' },
  spleen: { x: 140, y: 404, r: 32, shape: 'right' },
  sacral: { x: 260, y: 414, r: 28, shape: 'square' },
  'solar-plexus': { x: 380, y: 404, r: 32, shape: 'left' },
  root: { x: 260, y: 508, r: 28, shape: 'square' },
};
export const CENTER_ORDER: readonly Center[] = [
  'head',
  'ajna',
  'throat',
  'g',
  'heart',
  'spleen',
  'sacral',
  'solar-plexus',
  'root',
];
export const CENTER_GATES: Readonly<Record<Center, readonly number[]>> = {
  head: [64, 61, 63],
  ajna: [47, 24, 4, 17, 43, 11],
  throat: [62, 23, 56, 16, 20, 35, 12, 45, 31, 8, 33],
  g: [1, 7, 13, 10, 25, 15, 2, 46],
  heart: [21, 51, 26, 40],
  spleen: [48, 57, 44, 50, 32, 28, 18],
  sacral: [5, 14, 29, 34, 27, 59, 42, 3, 9],
  'solar-plexus': [36, 22, 37, 6, 49, 55, 30],
  root: [53, 60, 52, 54, 38, 58, 19, 39, 41],
};

/**
 * Each gate where conventional bodygraphs draw it on its center's edge: the head's 64, 61, 63 along its base; the
 * Ajna's 47, 24, 4 on top and 17, 43, 11 below; the throat's 62, 23, 56 on top, 16 and 20 on the left, 35, 12, 45 on
 * the right and 31, 8, 33 below; the G's 1 at the top with 7 and 13, 10 and 25 at the sides, 15, 2 and 46 below; the
 * sacral's 5, 14, 29 on top, 34 and 27 on the left, 59 on the right, 42, 3, 9 below; the root's 53, 60, 52 on top,
 * 54, 38, 58 on the left and 19, 39, 41 on the right; the spleen and the solar plexus facing each other.
 */
const ANCHORS: Readonly<Record<number, Point>> = {
  64: { x: 244, y: 66 },
  61: { x: 260, y: 66 },
  63: { x: 276, y: 66 },
  47: { x: 244, y: 106 },
  24: { x: 260, y: 106 },
  4: { x: 276, y: 106 },
  17: { x: 247, y: 128 },
  43: { x: 260, y: 148 },
  11: { x: 273, y: 128 },
  62: { x: 246, y: 186 },
  23: { x: 260, y: 186 },
  56: { x: 274, y: 186 },
  16: { x: 236, y: 200 },
  20: { x: 236, y: 224 },
  35: { x: 284, y: 194 },
  12: { x: 284, y: 210 },
  45: { x: 284, y: 226 },
  31: { x: 246, y: 234 },
  8: { x: 260, y: 234 },
  33: { x: 274, y: 234 },
  1: { x: 260, y: 271 },
  7: { x: 245, y: 286 },
  13: { x: 275, y: 286 },
  10: { x: 229, y: 302 },
  25: { x: 291, y: 302 },
  15: { x: 245, y: 318 },
  2: { x: 260, y: 333 },
  46: { x: 275, y: 318 },
  21: { x: 336, y: 322 },
  51: { x: 329, y: 328 },
  26: { x: 322, y: 341 },
  40: { x: 346, y: 343 },
  48: { x: 125, y: 380 },
  57: { x: 138, y: 388 },
  44: { x: 149, y: 394 },
  50: { x: 162, y: 401 },
  32: { x: 149, y: 414 },
  28: { x: 138, y: 420 },
  18: { x: 125, y: 428 },
  5: { x: 246, y: 390 },
  14: { x: 260, y: 390 },
  29: { x: 274, y: 390 },
  34: { x: 236, y: 398 },
  27: { x: 236, y: 428 },
  59: { x: 284, y: 422 },
  42: { x: 246, y: 438 },
  3: { x: 260, y: 438 },
  9: { x: 274, y: 438 },
  36: { x: 395, y: 380 },
  22: { x: 382, y: 388 },
  37: { x: 371, y: 394 },
  6: { x: 357, y: 402 },
  49: { x: 371, y: 414 },
  55: { x: 382, y: 420 },
  30: { x: 395, y: 428 },
  53: { x: 246, y: 484 },
  60: { x: 260, y: 484 },
  52: { x: 274, y: 484 },
  54: { x: 236, y: 494 },
  38: { x: 236, y: 508 },
  58: { x: 236, y: 522 },
  19: { x: 284, y: 494 },
  39: { x: 284, y: 508 },
  41: { x: 284, y: 522 },
};

export const CHANNELS: readonly (readonly [number, number])[] = [
  [1, 8],
  [2, 14],
  [3, 60],
  [4, 63],
  [5, 15],
  [6, 59],
  [7, 31],
  [9, 52],
  [10, 20],
  [10, 34],
  [10, 57],
  [11, 56],
  [12, 22],
  [13, 33],
  [16, 48],
  [17, 62],
  [18, 58],
  [19, 49],
  [20, 34],
  [20, 57],
  [21, 45],
  [23, 43],
  [24, 61],
  [25, 51],
  [26, 44],
  [27, 50],
  [28, 38],
  [29, 46],
  [30, 41],
  [32, 54],
  [34, 57],
  [35, 36],
  [37, 40],
  [39, 55],
  [42, 53],
  [47, 64],
];

/** 20–34 runs past the G center's left point, as bodygraphs draw it, instead of under it. */
const BENDS: Readonly<Record<string, Point>> = { '20-34': { x: 196, y: 311 } };

export const COLUMN_ORDER: readonly SkyBody[] = [
  'sun',
  'earth',
  'north-node',
  'south-node',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
];

const key = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
const middle = (p: Point, q: Point): Point => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

export function gateAnchor(gate: number): Point {
  const anchor = ANCHORS[gate];
  if (!anchor) throw new Error(`No gate ${gate} in the bodygraph`);
  return anchor;
}

export function centerOf(gate: number): Center {
  const center = CENTER_ORDER.find((c) => CENTER_GATES[c].includes(gate));
  if (!center) throw new Error(`No center holds gate ${gate}`);
  return center;
}

export function centerPath(center: Center): string {
  const { x, y, r, shape } = CENTERS[center];
  switch (shape) {
    case 'up':
      return `M${x} ${y - r} L${x + r} ${y + r * 0.75} L${x - r} ${y + r * 0.75}Z`;
    case 'down':
      return `M${x - r} ${y - r * 0.75} L${x + r} ${y - r * 0.75} L${x} ${y + r}Z`;
    case 'square':
      return `M${x - r} ${y - r} H${x + r} V${y + r} H${x - r}Z`;
    case 'diamond':
      return `M${x} ${y - r} L${x + r} ${y} L${x} ${y + r} L${x - r} ${y}Z`;
    case 'heart':
      return `M${x - r} ${y + r * 0.7} L${x + r} ${y + r * 0.7} L${x + r * 0.2} ${y - r}Z`;
    case 'right':
      return `M${x - r * 0.75} ${y - r} L${x + r} ${y} L${x - r * 0.75} ${y + r}Z`;
    case 'left':
      return `M${x + r * 0.75} ${y - r} L${x - r} ${y} L${x + r * 0.75} ${y + r}Z`;
  }
}

export function channelPath(a: number, b: number): string {
  const p = gateAnchor(a);
  const q = gateAnchor(b);
  const bend = BENDS[key(a, b)];
  return bend ? `M${p.x} ${p.y} Q${bend.x} ${bend.y} ${q.x} ${q.y}` : `M${p.x} ${p.y} L${q.x} ${q.y}`;
}

/** The two halves of a channel, each from its gate to the channel's middle: an activated gate lights its own half. */
export function channelHalves(a: number, b: number): [string, string] {
  const p = gateAnchor(a);
  const q = gateAnchor(b);
  const bend = BENDS[key(a, b)];
  if (!bend) {
    const m = middle(p, q);
    return [`M${p.x} ${p.y} L${m.x} ${m.y}`, `M${q.x} ${q.y} L${m.x} ${m.y}`];
  }
  const near = middle(p, bend);
  const far = middle(bend, q);
  const m = middle(near, far);
  return [`M${p.x} ${p.y} Q${near.x} ${near.y} ${m.x} ${m.y}`, `M${q.x} ${q.y} Q${far.x} ${far.y} ${m.x} ${m.y}`];
}
```

- [ ] **Step 7: Write the select action**

`apps/web/src/components/chart/actions.ts`:

```ts
import type { Action } from 'svelte/action';
import type { SkyBody } from '../../lib/chart/links';

export type SelectOptions = { body: SkyBody; onselect: (body: SkyBody) => void };

/** A mouse resting this long selects; a pointer passing over on its way elsewhere does not. */
const HOVER_MS = 150;

/** Spec §5.1: tap, hover or keyboard focus selects a body, wherever it appears. */
export const selectBody: Action<Element, SelectOptions> = (node, initial) => {
  let options = initial;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const choose = (): void => options.onselect(options.body);
  const enter = (event: Event): void => {
    if (!(event instanceof PointerEvent) || event.pointerType !== 'mouse') return;
    clearTimeout(timer);
    timer = setTimeout(choose, HOVER_MS);
  };
  const leave = (): void => clearTimeout(timer);
  node.addEventListener('click', choose);
  node.addEventListener('focus', choose);
  node.addEventListener('pointerenter', enter);
  node.addEventListener('pointerleave', leave);
  return {
    update(next) {
      options = next;
    },
    destroy() {
      clearTimeout(timer);
      node.removeEventListener('click', choose);
      node.removeEventListener('focus', choose);
      node.removeEventListener('pointerenter', enter);
      node.removeEventListener('pointerleave', leave);
    },
  };
};
```

- [ ] **Step 8: Write the bodygraph**

`apps/web/src/components/chart/Bodygraph.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import {
  CENTER_ORDER,
  CENTERS,
  CHANNELS,
  centerOf,
  centerPath,
  channelHalves,
  channelPath,
  COLUMN_ORDER,
  gateAnchor,
} from '../../lib/chart/bodygraph-geometry';
import type { SkyBody } from '../../lib/chart/links';
import { HD_BODY_NAMES } from '../../lib/chart/names';
import { selectBody } from './actions';

type Props = {
  envelope: ChartEnvelope;
  selected: SkyBody;
  phone: boolean;
  still: boolean;
  onselect: (body: SkyBody) => void;
};
let { envelope, selected, phone, still, onselect }: Props = $props();

type Side = 'personality' | 'design';
type Activation = ChartEnvelope['humanDesign']['activations'][number];
const ARC = '#ffe2b4';
const COOL = '#cdd8ff';
const SHORT: Partial<Record<SkyBody, string>> = { 'north-node': 'N. Node', 'south-node': 'S. Node' };

const hd = $derived(envelope.humanDesign);
const gatesOf = (side: Side): Set<number> =>
  new Set(hd.activations.flatMap((a) => (a.side === side && a.gate !== null ? [a.gate] : [])));
const personality = $derived(gatesOf('personality'));
const design = $derived(gatesOf('design'));
const defined = $derived(new Set((hd.channels ?? []).map(([a, b]) => `${a}-${b}`)));
const states = $derived(new Map(hd.centers.map((c) => [c.center, c.state])));
const named = $derived(new Set((hd.channels ?? []).flat()));
const halves = $derived(
  CHANNELS.flatMap(([a, b]) => {
    const full = defined.has(`${a}-${b}`);
    const [fromA, fromB] = channelHalves(a, b);
    const ends = [
      [a, fromA],
      [b, fromB],
    ] as const;
    return ends.flatMap(([gate, d]) =>
      personality.has(gate) || design.has(gate)
        ? [{ key: `${a}-${b}-${gate}`, d, color: personality.has(gate) ? ARC : COOL, full }]
        : [],
    );
  }),
);
const gateLabels = $derived(
  [...new Set([...personality, ...design])]
    .filter((gate) => named.has(gate))
    .map((gate) => {
      const anchor = gateAnchor(gate);
      const center = CENTERS[centerOf(gate)];
      return { gate, x: center.x + (anchor.x - center.x) * 1.32, y: center.y + (anchor.y - center.y) * 1.32 + 3.5 };
    }),
);
const lit = $derived(
  hd.activations.flatMap((a) => {
    if (a.body !== selected || a.gate === null) return [];
    const at = gateAnchor(a.gate);
    const left = at.x < CENTERS[centerOf(a.gate)].x;
    return [
      {
        key: `${a.side}-${a.gate}`,
        side: a.side,
        at,
        color: a.side === 'personality' ? ARC : COOL,
        label: `${a.gate}${a.line === null ? '' : `.${a.line}`}`,
        labelX: at.x + (left ? -10 : 10),
        anchor: left ? 'end' : 'start',
      },
    ];
  }),
);
const rows = $derived(
  COLUMN_ORDER.map((body, i) => ({
    body,
    y: 92 + i * 30,
    name: SHORT[body] ?? HD_BODY_NAMES[body],
    design: hd.activations.find((a) => a.side === 'design' && a.body === body),
    personality: hd.activations.find((a) => a.side === 'personality' && a.body === body),
  })),
);
const gateLine = (a: Activation | undefined): string =>
  a && a.gate !== null ? `${a.gate}${a.line === null ? '' : `.${a.line}`}` : '–';
</script>

<figure class="fig">
  <svg
    class="bodygraph"
    viewBox={phone ? '96 8 328 548' : '0 0 520 560'}
    role="img"
    aria-label="Bodygraph. The facts list beside it says the same."
  >
    <defs>
      <radialGradient id="bodygraph-glow">
        <stop offset="0" stop-color={ARC} stop-opacity="0.26" />
        <stop offset="1" stop-color={ARC} stop-opacity="0.04" />
      </radialGradient>
      <filter id="bodygraph-soft" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="2.2" />
      </filter>
    </defs>
    <g class="channels">
      {#each CHANNELS as [a, b] (`${a}-${b}`)}<path d={channelPath(a, b)} />{/each}
    </g>
    <g class="halves">
      {#each halves as half (half.key)}
        {#if half.full}<path class="glow" d={half.d} stroke={half.color} filter="url(#bodygraph-soft)" />{/if}
        <path class="half" class:full={half.full} d={half.d} stroke={half.color} />
      {/each}
    </g>
    {#each CENTER_ORDER as center (center)}
      <path
        class="center"
        class:defined={states.get(center) === 'defined'}
        class:depends={states.get(center) === null}
        d={centerPath(center)}
        data-center={center}
      />
    {/each}
    <g class="gate-labels">
      {#each gateLabels as label (label.gate)}<text x={label.x} y={label.y}>{label.gate}</text>{/each}
    </g>
    {#each lit as mark (mark.key)}
      <circle class="halo" class:breathe={!still} cx={mark.at.x} cy={mark.at.y} r="11" fill={mark.color} />
      <circle cx={mark.at.x} cy={mark.at.y} r="4.2" fill={mark.color} data-lit={mark.side} />
      {#if phone}
        <text class="lit-label" x={mark.labelX} y={mark.at.y + 5} text-anchor={mark.anchor} fill={mark.color}>{mark.label}</text>
      {/if}
    {/each}
    {#if !phone}
      <text class="side-title design" x="6" y="66">design</text>
      <text class="side-title personality" x="514" y="66" text-anchor="end">personality</text>
      {#each rows as row (row.body)}
        <g class="row" class:on={row.body === selected} data-body={row.body} use:selectBody={{ body: row.body, onselect }}>
          <text class="value design" x="6" y={row.y}>{gateLine(row.design)}</text>
          <text class="name" x="6" y={row.y + 12}>{row.name}</text>
          <text class="value personality" x="514" y={row.y} text-anchor="end">{gateLine(row.personality)}</text>
          <text class="name" x="514" y={row.y + 12} text-anchor="end">{row.name}</text>
        </g>
      {/each}
    {/if}
  </svg>
  <figcaption class="lights">
    <span class="design">design, about three months before</span>
    <span class="personality">personality, at birth</span>
  </figcaption>
</figure>

<style>
  .fig {
    margin: 0 auto;
    width: 100%;
    max-width: 540px;
  }

  .bodygraph {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .channels path {
    fill: none;
    stroke: rgb(241 234 217 / 0.16);
    stroke-width: 1;
  }

  .half {
    fill: none;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-opacity: 0.55;
  }

  .half.full {
    stroke-opacity: 0.95;
  }

  .glow {
    fill: none;
    stroke-width: 4;
    stroke-opacity: 0.35;
  }

  .center {
    fill: var(--ground);
    stroke: rgb(241 234 217 / 0.38);
    stroke-width: 1;
  }

  .center.defined {
    fill: url(#bodygraph-glow);
    stroke: var(--arc);
    stroke-opacity: 0.85;
  }

  .center.depends {
    stroke-dasharray: 2 2.5;
  }

  .gate-labels text {
    font-family: var(--face);
    font-size: 10.5px;
    fill: var(--ink-3);
    text-anchor: middle;
  }

  .halo {
    fill-opacity: 0.12;
  }

  .breathe {
    animation: chart-breathe 4.8s ease-in-out infinite;
  }

  :global(.paused) .breathe {
    animation-play-state: paused;
  }

  .lit-label {
    font-family: var(--face);
    font-size: 17px;
  }

  .side-title {
    font-family: var(--face-caps);
    font-size: 11px;
    letter-spacing: 1.6px;
  }

  .side-title.design {
    fill: var(--cool-soft);
  }

  .side-title.personality {
    fill: var(--arc-soft);
  }

  .row {
    cursor: pointer;
  }

  .value {
    font-family: var(--face);
    font-size: 14.5px;
  }

  .value.design {
    fill: rgb(205 216 255 / 0.62);
  }

  .value.personality {
    fill: rgb(255 226 180 / 0.66);
  }

  .row.on .value {
    font-size: 16px;
  }

  .row.on .value.design {
    fill: var(--cool);
  }

  .row.on .value.personality {
    fill: var(--arc);
  }

  .name {
    font-family: var(--face);
    font-size: 10.5px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.4);
  }

  .row.on .name {
    fill: var(--ink-2);
  }

  .lights {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    margin-top: 10px;
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    letter-spacing: 0.12em;
    text-transform: lowercase;
  }

  .lights .design {
    color: var(--cool-soft);
  }

  .lights .personality {
    color: var(--arc-soft);
  }

  @media (prefers-reduced-motion: reduce) {
    .breathe {
      animation: none;
    }
  }

  @media (max-width: 860px) {
    .lights {
      flex-direction: column;
      gap: 2px;
    }
  }
</style>
```

- [ ] **Step 9: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/bodygraph-geometry.test.ts src/components/chart/chart-classes.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart`
Expected: PASS on node, chromium and webkit.

- [ ] **Step 10: Look, lint, check, commit**

Compare the bodygraph against `docs/design/3a-chart/chart.html` (Human Design section) at 1440 px and 390 px using a scratch page or Task 19's page once it exists; the gates now sit on the centers' edges, not on the lines between centers.

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/bodygraph-geometry.ts apps/web/src/lib/chart/bodygraph-geometry.test.ts apps/web/src/components/chart apps/web/src/styles/global.css
git commit -m "feat(web): the bodygraph drawn as light, gates at their conventional places" -m "Centers are hairline shapes, defined ones glow from within, defined channels are threads of light, and each activated gate lights its half of a channel in warm arc light (personality) or cool starlight (design). The mockup placed gates along the lines between centers; they now sit where bodygraphs conventionally draw them. A center that depends on the birth time is dashed. A shared action selects a body on a tap, a resting mouse or keyboard focus, as spec 5.1 asks." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: The Jyotish chart, South and North Indian, D1, D9 and D10

Spec §5.2 and §1.1 decision 5: fine sign cells, each graha a star in its true color and relative brightness, the nakshatra ring along the border, the ascendant marked by the meridian line; South Indian by default with a North Indian toggle; switching D1, D9 and D10 moves the grahas between cells, so the division is visible. Approved decision 4: the North Indian chart says it needs an exact time.

**Files:**
- Create: `apps/web/src/lib/chart/rasi-geometry.ts`, `apps/web/src/components/chart/RasiChart.svelte`
- Test: `apps/web/src/lib/chart/rasi-geometry.test.ts`, `apps/web/src/components/chart/RasiChart.browser.test.ts`

**Interfaces:**
- Consumes: `Graha`, `Sign`, `GRAHA_NAMES` (names); `GRAHA_OF`, `bodyOfGraha`, `SkyBody` (Task 3); `Point` (Task 4); `selectBody` (Task 9).
- Produces:
  - `rasi-geometry.ts`: `Varga = 'd1' | 'd9' | 'd10'`; `ChartStyle = 'south' | 'north'`; `VARGAS: readonly Varga[]`; `SIGNS: readonly Sign[]`; `VARGA_TITLES`; `GRAHA_LOOK: Readonly<Record<Graha, { color: string; size: number }>>`; `vargaSign(g, varga): Sign | null`; `lagnaSign(envelope, varga): Sign | null`; `southCell(sign): Point`; `northHouses(lagna: Sign | null): { sign: Sign; number: number; label: Point }[]`; `PlacedGraha = { graha: Graha; sign: Sign; retrograde: boolean; x: number; y: number }`; `placeGrahas(grahas, varga, style, lagna, phone): PlacedGraha[]`; `ringPoint(lon: number): Point & { nx: number; ny: number }`; `nakshatraTicks(): { x1: number; y1: number; x2: number; y2: number }[]`; `nakshatraTrace(lon: number): string`.
  - `RasiChart.svelte` props: `{ envelope: ChartEnvelope; varga: Varga; style: ChartStyle; selected: SkyBody; phone: boolean; still: boolean; onselect: (body: SkyBody) => void }`. Marks: `g.graha[data-graha][data-sign]`, `.lit-cell`, `[data-lit="jy"]` on the selected graha's star, `.house.first`, `.trace`, `.note`.

- [ ] **Step 1: Write the failing geometry tests**

`apps/web/src/lib/chart/rasi-geometry.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { lagnaSign, nakshatraTicks, northHouses, placeGrahas, ringPoint, SIGNS, southCell } from './rasi-geometry.ts';
import { EXACT } from './testing.ts';

const grahas = EXACT.jyotish.grahas;
const at = (list: ReturnType<typeof placeGrahas>, graha: string) => list.find((p) => p.graha === graha);

describe('the rasi geometry', () => {
  it('puts the twelve signs around the border of the South Indian square, Pisces at the top left', () => {
    const cells = SIGNS.map((sign) => southCell(sign));
    expect(new Set(cells.map((c) => `${c.x},${c.y}`)).size).toBe(12);
    for (const c of cells) expect(c.x === 0 || c.x === 360 || c.y === 0 || c.y === 360).toBe(true);
    expect(southCell('pisces')).toEqual({ x: 0, y: 0 });
    expect(southCell('aries')).toEqual({ x: 120, y: 0 });
  });

  it('moves the Sun from Sagittarius in the D1 to Leo in the D9 and Aries in the D10', () => {
    expect(at(placeGrahas(grahas, 'd1', 'south', 'virgo', false), 'sun')).toMatchObject({ sign: 'sagittarius', x: 14, y: 398 });
    expect(at(placeGrahas(grahas, 'd9', 'south', 'capricorn', false), 'sun')).toMatchObject({ sign: 'leo', x: 374, y: 278 });
    expect(at(placeGrahas(grahas, 'd10', 'south', 'taurus', false), 'sun')).toMatchObject({ sign: 'aries', x: 134, y: 38 });
  });

  it('stacks the grahas that share a sign, further apart on a phone', () => {
    const desktop = placeGrahas(grahas, 'd1', 'south', 'virgo', false).filter((p) => p.sign === 'sagittarius');
    expect(desktop.map((p) => [p.graha, p.y])).toEqual([
      ['sun', 398],
      ['mercury', 416],
      ['venus', 434],
    ]);
    const phone = placeGrahas(grahas, 'd1', 'south', 'virgo', true).filter((p) => p.sign === 'sagittarius');
    expect(phone.map((p) => p.y)).toEqual([398, 420, 442]);
  });

  it('counts the North Indian houses from the ascendant', () => {
    expect(lagnaSign(EXACT, 'd1')).toBe('virgo');
    expect(northHouses('virgo')[0]).toMatchObject({ sign: 'virgo', number: 6 });
    expect(northHouses(null)).toEqual([]);
    expect(at(placeGrahas(grahas, 'd1', 'north', 'virgo', false), 'sun')).toMatchObject({ x: 90, y: 226 });
  });

  it('traces the 27 nakshatras along the border, starting at the start of Aries', () => {
    expect(nakshatraTicks()).toHaveLength(27);
    expect(ringPoint(0)).toEqual({ x: 120, y: 0, nx: 0, ny: -1 });
    const end = ringPoint(359.99);
    expect(end.x).toBe(0);
    expect(end.y).toBeCloseTo(0.08, 2);
  });
});
```

- [ ] **Step 2: Write the failing component tests**

`apps/web/src/components/chart/RasiChart.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import RasiChart from './RasiChart.svelte';

const props = {
  envelope: EXACT,
  varga: 'd1' as const,
  style: 'south' as const,
  selected: 'moon' as const,
  phone: false,
  still: true,
  onselect: () => {},
};

describe('the Jyotish chart', () => {
  it('moves the grahas between cells as the divisional chart changes', async () => {
    const { container, rerender } = await render(RasiChart, props);
    const moonSign = (): string | null | undefined => container.querySelector('[data-graha="moon"]')?.getAttribute('data-sign');
    expect(moonSign()).toBe('taurus');
    await rerender({ varga: 'd9' });
    expect(moonSign()).toBe('virgo');
    await rerender({ varga: 'd10' });
    expect(moonSign()).toBe('libra');
  });

  it("lights the selected graha's cell and star", async () => {
    const { container } = await render(RasiChart, props);
    expect(container.querySelectorAll('.lit-cell')).toHaveLength(1);
    expect(container.querySelector('[data-graha="moon"] [data-lit="jy"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-lit]')).toHaveLength(1);
  });

  it('numbers the North Indian houses from the ascendant', async () => {
    const { container } = await render(RasiChart, { ...props, style: 'north' });
    expect(container.querySelector('.house.first')?.textContent).toBe('6');
  });

  it('says the North Indian chart needs an exact time, and draws the South Indian one instead', async () => {
    const { container } = await render(RasiChart, { ...props, envelope: WINDOW, style: 'north' });
    expect([...container.querySelectorAll('.note')].map((n) => n.textContent).join(' ')).toBe(
      'The North Indian chart starts from the ascendant, which needs an exact birth time.',
    );
    expect(container.querySelectorAll('.sign')).toHaveLength(12);
  });

  it('selects the north node from Rahu', async () => {
    const onselect = vi.fn();
    const { container } = await render(RasiChart, { ...props, onselect });
    container.querySelector('[data-graha="rahu"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('north-node');
  });

  it('traces the Moon’s nakshatra when the selected body is one Jyotish does not read', async () => {
    const { container } = await render(RasiChart, { ...props, selected: 'uranus' });
    expect(container.querySelector('.trace')).not.toBeNull();
    expect(container.querySelectorAll('.lit-cell')).toHaveLength(0);
  });
});
```

- [ ] **Step 3: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/rasi-geometry.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/RasiChart.browser.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 4: Write the geometry**

`apps/web/src/lib/chart/rasi-geometry.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import type { Graha, Sign } from './names.ts';
import type { Point } from './sky-view.ts';

type GrahaPlacement = ChartEnvelope['jyotish']['grahas'][number];
type Edge = readonly [number, number, number, number];
export type Varga = 'd1' | 'd9' | 'd10';
export type ChartStyle = 'south' | 'north';
export type PlacedGraha = { graha: Graha; sign: Sign; retrograde: boolean; x: number; y: number };

export const VARGAS: readonly Varga[] = ['d1', 'd9', 'd10'];
export const SIGNS: readonly Sign[] = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
];
export const VARGA_TITLES: Readonly<Record<Varga, string>> = {
  d1: 'rasi · d1',
  d9: 'navamsa · d9',
  d10: 'dasamsa · d10',
};
/** Each graha's star: its color, and a radius for its relative brightness. */
export const GRAHA_LOOK: Readonly<Record<Graha, { color: string; size: number }>> = {
  sun: { color: '#fff1cf', size: 4.2 },
  moon: { color: '#fbf6e8', size: 4 },
  mars: { color: '#ffb08a', size: 2.8 },
  mercury: { color: '#e8e2d6', size: 2.2 },
  jupiter: { color: '#fff4dc', size: 3.2 },
  venus: { color: '#fffaf0', size: 3.4 },
  saturn: { color: '#f3e2b0', size: 2.4 },
  rahu: { color: '#b9b2c8', size: 2 },
  ketu: { color: '#b9b2c8', size: 2 },
};

/** South Indian: fixed sign cells (column, row) around a 4 × 4 square, Pisces at the top left. */
const SOUTH: Readonly<Record<Sign, readonly [number, number]>> = {
  pisces: [0, 0],
  aries: [1, 0],
  taurus: [2, 0],
  gemini: [3, 0],
  cancer: [3, 1],
  leo: [3, 2],
  virgo: [3, 3],
  libra: [2, 3],
  scorpio: [1, 3],
  sagittarius: [0, 3],
  capricorn: [0, 2],
  aquarius: [0, 1],
};
/** North Indian: house 1 at the top diamond, counting counterclockwise; where grahas go and where the number sits. */
const NORTH_CENTERS: readonly Point[] = [
  { x: 240, y: 120 },
  { x: 120, y: 40 },
  { x: 40, y: 120 },
  { x: 120, y: 240 },
  { x: 40, y: 360 },
  { x: 120, y: 440 },
  { x: 240, y: 360 },
  { x: 360, y: 440 },
  { x: 440, y: 360 },
  { x: 360, y: 240 },
  { x: 440, y: 120 },
  { x: 360, y: 40 },
];
const NORTH_NUMBERS: readonly Point[] = [
  { x: 240, y: 196 },
  { x: 120, y: 92 },
  { x: 92, y: 120 },
  { x: 196, y: 240 },
  { x: 92, y: 360 },
  { x: 120, y: 388 },
  { x: 240, y: 284 },
  { x: 360, y: 388 },
  { x: 388, y: 360 },
  { x: 284, y: 240 },
  { x: 388, y: 120 },
  { x: 360, y: 92 },
];
/** The outer border each sign's 30° runs along, for the nakshatra ring. */
const EDGES: Readonly<Record<Sign, readonly Edge[]>> = {
  pisces: [
    [0, 0, 120, 0],
    [0, 120, 0, 0],
  ],
  aries: [[120, 0, 240, 0]],
  taurus: [[240, 0, 360, 0]],
  gemini: [
    [360, 0, 480, 0],
    [480, 0, 480, 120],
  ],
  cancer: [[480, 120, 480, 240]],
  leo: [[480, 240, 480, 360]],
  virgo: [
    [480, 360, 480, 480],
    [480, 480, 360, 480],
  ],
  libra: [[360, 480, 240, 480]],
  scorpio: [[240, 480, 120, 480]],
  sagittarius: [
    [120, 480, 0, 480],
    [0, 480, 0, 360],
  ],
  capricorn: [[0, 360, 0, 240]],
  aquarius: [[0, 240, 0, 120]],
};
const NAKSHATRA = 360 / 27;

export function vargaSign(g: GrahaPlacement, varga: Varga): Sign | null {
  return varga === 'd1' ? g.sign : g[varga];
}

export function lagnaSign(envelope: ChartEnvelope, varga: Varga): Sign | null {
  const lagna = envelope.jyotish.lagna;
  if (!lagna) return null;
  return varga === 'd1' ? lagna.sign : lagna[varga];
}

export function southCell(sign: Sign): Point {
  const [column, row] = SOUTH[sign];
  return { x: column * 120, y: row * 120 };
}

function houseFrom(lagna: Sign, sign: Sign): number {
  return (SIGNS.indexOf(sign) - SIGNS.indexOf(lagna) + 12) % 12;
}

export function northHouses(lagna: Sign | null): { sign: Sign; number: number; label: Point }[] {
  if (!lagna) return [];
  const first = SIGNS.indexOf(lagna);
  return NORTH_NUMBERS.map((label, house) => {
    const sign = SIGNS[(first + house) % 12];
    if (!sign) throw new Error(`No sign for house ${house + 1}`);
    return { sign, number: ((first + house) % 12) + 1, label };
  });
}

export function placeGrahas(
  grahas: readonly GrahaPlacement[],
  varga: Varga,
  style: ChartStyle,
  lagna: Sign | null,
  phone: boolean,
): PlacedGraha[] {
  const bySign = new Map<Sign, GrahaPlacement[]>();
  for (const g of grahas) {
    const sign = vargaSign(g, varga);
    if (sign) bySign.set(sign, [...(bySign.get(sign) ?? []), g]);
  }
  const step = phone ? 22 : 18;
  const placed: PlacedGraha[] = [];
  for (const [sign, list] of bySign) {
    let x: number;
    let y: number;
    if (style === 'north' && lagna) {
      const center = NORTH_CENTERS[houseFrom(lagna, sign)];
      if (!center) throw new Error(`No North Indian house for ${sign}`);
      x = center.x - 30;
      y = center.y - (list.length - 1) * 9 + 4;
    } else {
      const cell = southCell(sign);
      x = cell.x + 14;
      y = cell.y + 38;
    }
    list.forEach((g, i) => {
      placed.push({ graha: g.graha, sign, retrograde: g.retrograde === true, x, y: y + i * step });
    });
  }
  return placed;
}

/** A point on the South Indian border at a sidereal longitude, with the outward direction there. */
export function ringPoint(lon: number): Point & { nx: number; ny: number } {
  const l = ((lon % 360) + 360) % 360;
  const sign = SIGNS[Math.floor(l / 30) % 12];
  if (!sign) throw new Error(`No sign at ${lon}`);
  const edges = EDGES[sign];
  const f = (l % 30) / 30;
  const k = Math.min(edges.length - 1, Math.floor(f * edges.length));
  const edge = edges[k];
  if (!edge) throw new Error(`No border edge for ${sign}`);
  const local = f * edges.length - k;
  const [x1, y1, x2, y2] = edge;
  return {
    x: x1 + (x2 - x1) * local,
    y: y1 + (y2 - y1) * local,
    nx: y1 === y2 ? 0 : x1 === 0 ? -1 : 1,
    ny: y1 === y2 ? (y1 === 0 ? -1 : 1) : 0,
  };
}

export function nakshatraTicks(): { x1: number; y1: number; x2: number; y2: number }[] {
  return Array.from({ length: 27 }, (_, i) => {
    const p = ringPoint(i * NAKSHATRA);
    return { x1: p.x, y1: p.y, x2: p.x - p.nx * 6, y2: p.y - p.ny * 6 };
  });
}

/** The stretch of the border inside the nakshatra that holds this sidereal longitude. */
export function nakshatraTrace(lon: number): string {
  const start = Math.floor((((lon % 360) + 360) % 360) / NAKSHATRA) * NAKSHATRA;
  let d = '';
  for (let s = 0; s <= 24; s += 1) {
    const p = ringPoint(Math.min(359.99, start + (s / 24) * NAKSHATRA));
    d += `${s === 0 ? 'M' : 'L'}${(p.x - p.nx * 3).toFixed(1)} ${(p.y - p.ny * 3).toFixed(1)}`;
  }
  return d;
}
```

- [ ] **Step 5: Write the chart**

`apps/web/src/components/chart/RasiChart.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { bodyOfGraha, GRAHA_OF, type SkyBody } from '../../lib/chart/links';
import { GRAHA_NAMES } from '../../lib/chart/names';
import {
  type ChartStyle,
  GRAHA_LOOK,
  lagnaSign,
  nakshatraTicks,
  nakshatraTrace,
  northHouses,
  placeGrahas,
  SIGNS,
  southCell,
  type Varga,
  VARGA_TITLES,
} from '../../lib/chart/rasi-geometry';
import { selectBody } from './actions';

type Props = {
  envelope: ChartEnvelope;
  varga: Varga;
  style: ChartStyle;
  selected: SkyBody;
  phone: boolean;
  still: boolean;
  onselect: (body: SkyBody) => void;
};
let { envelope, varga, style, selected, phone, still, onselect }: Props = $props();

const GRID = [120, 240, 360];
const TICKS = nakshatraTicks();
const lagna = $derived(lagnaSign(envelope, varga));
const drawn = $derived<ChartStyle>(style === 'north' && lagna ? 'north' : 'south');
const placed = $derived(placeGrahas(envelope.jyotish.grahas, varga, drawn, lagna, phone));
const litGraha = $derived(GRAHA_OF[selected] ?? null);
const litCell = $derived(drawn === 'south' ? (placed.find((p) => p.graha === litGraha)?.sign ?? null) : null);
const traced = $derived(
  envelope.jyotish.grahas.find((g) => g.graha === litGraha && g.lon !== null)?.lon ??
    envelope.jyotish.grahas.find((g) => g.graha === 'moon')?.lon ??
    null,
);
const houses = $derived(drawn === 'north' ? northHouses(lagna) : []);
</script>

<figure class="fig">
  <svg
    class="rasi"
    class:still
    class:phone
    viewBox="0 0 480 480"
    role="img"
    aria-label="Jyotish chart. The facts list beside it says the same."
  >
    {#if drawn === 'south'}
      <g class="grid">
        <rect x="0.5" y="0.5" width="479" height="479" />
        {#each GRID as v (v)}
          <line x1={v} y1="0" x2={v} y2={v === 240 ? 120 : 480} />
          <line x1={v} y1={v === 240 ? 360 : 0} x2={v} y2="480" />
          <line x1="0" y1={v} x2={v === 240 ? 120 : 480} y2={v} />
          <line x1={v === 240 ? 360 : 0} y1={v} x2="480" y2={v} />
        {/each}
      </g>
      <rect class="middle" x="121" y="121" width="238" height="238" />
      {#if varga === 'd1'}
        <g class="ticks">
          {#each TICKS as t, i (i)}<line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />{/each}
        </g>
        {#if traced !== null}<path class="trace" d={nakshatraTrace(traced)} />{/if}
      {/if}
      <text class="center-title" x="240" y="234">{VARGA_TITLES[varga]}</text>
      <text class="center-style" x="240" y="256">south indian</text>
      {#each SIGNS as sign (sign)}
        {@const cell = southCell(sign)}
        {#if sign === litCell}<rect class="lit-cell" x={cell.x + 1} y={cell.y + 1} width="118" height="118" />{/if}
        <text class="sign" x={cell.x + 8} y={cell.y + 17}>{sign}</text>
        {#if sign === lagna}
          <line class="asc-line" x1={cell.x + 112} y1={cell.y + 6} x2={cell.x + 112} y2={cell.y + 114} />
          <text class="asc" x={cell.x + 106} y={cell.y + 112} text-anchor="end">asc</text>
        {/if}
      {/each}
    {:else}
      <g class="grid">
        <rect x="0.5" y="0.5" width="479" height="479" />
        <path d="M0 0 L480 480 M480 0 L0 480 M240 0 L480 240 L240 480 L0 240Z" />
      </g>
      {#each houses as house, i (house.sign)}
        <text class="house" class:first={i === 0} x={house.label.x} y={house.label.y + 4}>{house.number}</text>
      {/each}
      <text class="asc" x="240" y="70" text-anchor="middle">asc</text>
    {/if}
    {#each placed as p (p.graha)}
      {@const on = p.graha === litGraha}
      <g
        class="graha"
        class:on
        data-graha={p.graha}
        data-sign={p.sign}
        style:transform={`translate(${p.x}px, ${p.y}px)`}
        use:selectBody={{ body: bodyOfGraha(p.graha), onselect }}
      >
        {#if on}<circle class="ring" class:breathe={!still} cy="-4" r="8" />{/if}
        <circle
          cy="-4"
          r={GRAHA_LOOK[p.graha].size * (on ? 1.15 : 0.85)}
          fill={GRAHA_LOOK[p.graha].color}
          data-lit={on ? 'jy' : null}
        />
        <text class="graha-name" x="12" y="0">{GRAHA_NAMES[p.graha]}{p.retrograde ? ' (r)' : ''}</text>
      </g>
    {/each}
    {#if style === 'north' && !lagna}
      <text class="note" x="240" y="300">The North Indian chart starts from the ascendant,</text>
      <text class="note" x="240" y="320">which needs an exact birth time.</text>
    {/if}
  </svg>
</figure>

<style>
  .fig {
    margin: 0 auto;
    width: 100%;
    max-width: 540px;
  }

  .rasi {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .grid {
    fill: none;
    stroke: rgb(241 234 217 / 0.34);
  }

  .middle {
    fill: var(--ground);
  }

  .ticks line {
    stroke: rgb(241 234 217 / 0.4);
  }

  .trace {
    fill: none;
    stroke: var(--arc);
    stroke-width: 2;
  }

  .center-title,
  .center-style,
  .note {
    text-anchor: middle;
  }

  .center-title {
    font-family: var(--face-caps);
    font-size: 12px;
    letter-spacing: 1.8px;
    fill: rgb(241 234 217 / 0.5);
  }

  .center-style {
    font-family: var(--face);
    font-size: 15px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.5);
  }

  .lit-cell {
    fill: rgb(255 226 180 / 0.12);
  }

  .sign {
    font-family: var(--face-caps);
    font-size: 10.5px;
    letter-spacing: 1.2px;
    fill: rgb(241 234 217 / 0.45);
  }

  .phone .sign {
    font-size: 13px;
  }

  .asc-line {
    stroke: var(--arc);
    stroke-opacity: 0.8;
  }

  .asc {
    font-family: var(--face-caps);
    font-size: 10.5px;
    letter-spacing: 1.2px;
    fill: rgb(255 226 180 / 0.8);
  }

  .house {
    font-family: var(--face);
    font-size: 12px;
    text-anchor: middle;
    fill: rgb(241 234 217 / 0.45);
  }

  .house.first {
    fill: rgb(255 226 180 / 0.85);
  }

  .graha {
    cursor: pointer;
    transition: transform 0.6s var(--ease-out);
  }

  .still .graha {
    transition: none;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-width: 1.2;
  }

  .breathe {
    animation: chart-breathe 4.8s ease-in-out infinite;
  }

  :global(.paused) .breathe {
    animation-play-state: paused;
  }

  .graha-name {
    font-family: var(--face);
    font-size: 14.5px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.82);
  }

  .phone .graha-name {
    font-size: 18px;
  }

  .graha.on .graha-name {
    fill: var(--arc);
  }

  .note {
    font-family: var(--face);
    font-size: 14px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.7);
  }

  @media (prefers-reduced-motion: reduce) {
    .graha {
      transition: none;
    }

    .breathe {
      animation: none;
    }
  }
</style>
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/rasi-geometry.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/RasiChart.browser.test.ts`
Expected: PASS on node, chromium and webkit.

- [ ] **Step 7: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/rasi-geometry.ts apps/web/src/lib/chart/rasi-geometry.test.ts apps/web/src/components/chart/RasiChart.svelte apps/web/src/components/chart/RasiChart.browser.test.ts
git commit -m "feat(web): the Jyotish chart, South and North Indian, D1, D9 and D10" -m "Fine sign cells with each graha a star in its color and brightness, the nakshatra ring traced on the border, the ascendant marked by a meridian line. Switching the divisional chart moves each graha to its new cell, so the division shows; the North Indian chart counts houses from the ascendant and says it needs an exact time when there is none." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: The BaZi figure: pillars lit like windows, five lights, luck on a line

Spec §5.2: the four pillars as columns of Han characters lit like windows, hidden stems as fainter points inside them; the element balance as five lights of different strength; luck pillars as a timeline with now lit. The Sun's solar term sets the month pillar, so selecting the Sun lights it (spec §5.1).

**Files:**
- Create: `apps/web/src/components/chart/BaziFigure.svelte`
- Test: `apps/web/src/components/chart/BaziFigure.browser.test.ts`

**Interfaces:**
- Consumes: `STEMS`, `BRANCHES`, `ELEMENTS`, `TEN_GOD_NAMES`, `PillarName` (names); `SkyBody` (Task 3); `EXACT`, `WINDOW`, `NOW` (`lib/chart/testing.ts`, Task 7) in its test.
- Produces: `BaziFigure.svelte` props `{ envelope: ChartEnvelope; selected: SkyBody; now: Date }`. Marks: `.bz-pillar[data-pillar]` (`.master` on the day pillar), `data-lit="bz"` and `data-lit-edge="top"` on the month pillar while the Sun is selected, `data-gather-box` on each pillar, `.luck-han.on` for the current luck pillar, `.empty` for a missing element, `.favorable`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/chart/BaziFigure.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { EXACT, NOW, WINDOW } from '../../lib/chart/testing';
import BaziFigure from './BaziFigure.svelte';

const props = { envelope: EXACT, selected: 'sun' as const, now: NOW };

describe('the BaZi figure', () => {
  it('stands the four pillars in the traditional order, hour to year, with the day master marked', async () => {
    const { container } = await render(BaziFigure, props);
    expect([...container.querySelectorAll('.bz-pillar')].map((p) => p.getAttribute('data-pillar'))).toEqual([
      'hour',
      'day',
      'month',
      'year',
    ]);
    expect(container.querySelector('.bz-pillar.master')?.getAttribute('data-pillar')).toBe('day');
  });

  it('lights the month pillar for the Sun, whose solar term sets it, and nothing for another body', async () => {
    const { container, rerender } = await render(BaziFigure, props);
    expect(container.querySelector('[data-lit="bz"]')?.getAttribute('data-pillar')).toBe('month');
    await rerender({ selected: 'moon' });
    expect(container.querySelector('[data-lit]')).toBeNull();
  });

  it('says the hour pillar needs an exact time on a window chart', async () => {
    const { container } = await render(BaziFigure, { ...props, envelope: WINDOW });
    expect(container.querySelector('[data-pillar="hour"]')?.textContent).toContain('needs an exact birth time');
  });

  it('lights the luck pillar the visitor is in now', async () => {
    const { container } = await render(BaziFigure, props);
    expect(container.querySelector('.luck-han.on')?.textContent).toBe('乙酉');
  });

  it('draws the five elements as lights, a missing one as an empty ring, and marks the favorable one', async () => {
    const { container } = await render(BaziFigure, props);
    expect(container.querySelectorAll('.empty')).toHaveLength(1);
    expect(container.querySelector('.favorable')?.getAttribute('x')).toBe('220');
  });

  it('leaves out the luck timeline when there are no luck pillars', async () => {
    const { container } = await render(BaziFigure, {
      ...props,
      envelope: { ...EXACT, bazi: { ...EXACT.bazi, luck: null } },
    });
    expect(container.querySelector('.luck')).toBeNull();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/BaziFigure.browser.test.ts`
Expected: FAIL, `./BaziFigure.svelte` not found.

- [ ] **Step 3: Write the figure**

`apps/web/src/components/chart/BaziFigure.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import type { SkyBody } from '../../lib/chart/links';
import { BRANCHES, ELEMENTS, type PillarName, STEMS, TEN_GOD_NAMES } from '../../lib/chart/names';

type Props = { envelope: ChartEnvelope; selected: SkyBody; now: Date };
let { envelope, selected, now }: Props = $props();

const ORDER: readonly PillarName[] = ['hour', 'day', 'month', 'year'];
const yearOf = (iso: string): number => {
  const d = new Date(iso);
  return d.getUTCFullYear() + d.getUTCMonth() / 12;
};

const bz = $derived(envelope.bazi);
const sunLit = $derived(selected === 'sun' && bz.pillars.month !== null);
const balance = $derived(bz.balance);
const heaviest = $derived(balance ? Math.max(...ELEMENTS.map((e) => balance.weights[e])) : 0);
const elements = $derived(
  balance
    ? ELEMENTS.map((element, i) => {
        const weight = balance.weights[element];
        const k = heaviest > 0 ? weight / heaviest : 0;
        return { element, weight, k, x: 44 + i * 88, favorable: element === balance.favorable };
      })
    : [],
);
const luck = $derived.by(() => {
  const pillars = bz.luck?.pillars ?? [];
  const last = pillars.at(-1);
  if (!last) return null;
  const time = envelope.input.time;
  const born = yearOf(time.known ? time.utc : time.windowStartUtc);
  const end = yearOf(last.endUtc);
  const x = (year: number): number => 14 + ((year - born) / (end - born)) * 400;
  const today = yearOf(now.toISOString());
  return {
    from: x(born),
    to: x(end),
    now: today >= born && today <= end ? x(today) : null,
    pillars: pillars.map((p) => {
      const a = yearOf(p.startUtc);
      const b = yearOf(p.endUtc);
      return {
        key: p.startUtc,
        han: `${STEMS[p.stem].han}${BRANCHES[p.branch].han}`,
        start: x(a),
        middle: (x(a) + x(b)) / 2,
        end: x(b),
        year: Math.floor(a),
        on: today >= a && today < b,
      };
    }),
  };
});
</script>

<figure class="fig">
  <div class="bz-pillars">
    {#each ORDER as name (name)}
      {@const p = bz.pillars[name]}
      {@const lit = name === 'month' && sunLit}
      <div
        class="bz-pillar"
        class:master={name === 'day'}
        class:on={lit}
        data-pillar={name}
        data-gather-box
        data-lit={lit ? 'bz' : null}
        data-lit-edge={lit ? 'top' : null}
      >
        <div class="col">{name}</div>
        {#if p}
          <div class="god">{name === 'day' ? 'day master' : p.tenGod ? TEN_GOD_NAMES[p.tenGod].english.toLowerCase() : ''}</div>
          <div class="hz" lang="zh-Hans">{STEMS[p.stem].han}<br />{BRANCHES[p.branch].han}</div>
          <div class="gl">
            {STEMS[p.stem].pinyin} {BRANCHES[p.branch].pinyin}<br />{p.element} · {BRANCHES[p.branch].animal.toLowerCase()}
          </div>
          <div class="hidden" lang="zh-Hans">
            {#each p.hidden as h (h.stem)}<span>{STEMS[h.stem].han}</span>{/each}
          </div>
        {:else}
          <div class="hz needs">needs an exact birth time</div>
        {/if}
      </div>
    {/each}
  </div>
  {#if balance}
    <svg class="balance" viewBox="0 0 440 124" role="img" aria-label="Element balance">
      <defs>
        <radialGradient id="bazi-element">
          <stop offset="0" stop-color="#ffe2b4" stop-opacity="0.9" />
          <stop offset="0.35" stop-color="#ffe2b4" stop-opacity="0.35" />
          <stop offset="1" stop-color="#ffe2b4" stop-opacity="0" />
        </radialGradient>
      </defs>
      <text class="caption" x="0" y="12">element balance</text>
      {#each elements as e (e.element)}
        {#if e.weight === 0}
          <circle class="empty" cx={e.x} cy="58" r="6" />
        {:else}
          <circle cx={e.x} cy="58" r={10 + e.k * 22} fill="url(#bazi-element)" opacity={0.4 + e.k * 0.6} />
          <circle cx={e.x} cy="58" r={2 + e.k * 2.5} fill="#fff4dc" />
        {/if}
        <text class="weight" x={e.x} y="102">{e.element} {e.weight}</text>
        {#if e.favorable}<text class="favorable" x={e.x} y="118">favorable</text>{/if}
      {/each}
    </svg>
  {/if}
  {#if luck}
    <svg class="luck" viewBox="0 0 440 110" role="img" aria-label="Luck pillars">
      <text class="caption" x="0" y="12">luck pillars</text>
      <line class="track" x1={luck.from} y1="64" x2={luck.to} y2="64" />
      {#each luck.pillars as p (p.key)}
        <line class="tick" x1={p.start} y1="58" x2={p.start} y2="70" />
        {#if p.on}<line class="now-span" x1={p.start} y1="64" x2={p.end} y2="64" />{/if}
        <text class="luck-han" class:on={p.on} x={p.middle} y="48" lang="zh-Hans">{p.han}</text>
        <text class="year" x={p.start} y="88">{p.year}</text>
      {/each}
      {#if luck.now !== null}
        <circle cx={luck.now} cy="64" r="4" fill="#ffe2b4" />
        <text class="bz-now" x={luck.now} y="106">now</text>
      {/if}
    </svg>
  {/if}
</figure>

<style>
  .fig {
    margin: 0 auto;
    width: 100%;
    max-width: 540px;
  }

  .bz-pillars {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }

  .bz-pillar {
    border: 1px solid var(--ink-4);
    border-radius: 4px;
    padding: 16px 6px 14px;
    text-align: center;
    transition:
      border-color 0.4s var(--ease-out),
      background 0.4s var(--ease-out);
  }

  .bz-pillar.master {
    border-color: rgb(255 226 180 / 0.6);
    background: rgb(255 226 180 / 0.05);
  }

  .bz-pillar.on {
    border-color: var(--arc);
    background: rgb(255 226 180 / 0.1);
    box-shadow: 0 0 28px -8px rgb(255 226 180 / 0.45);
  }

  .col {
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    letter-spacing: 0.14em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .god {
    min-height: 1.3em;
    margin-top: 4px;
    font-size: 14px;
    color: var(--ink-3);
  }

  .hz {
    margin-top: 4px;
    font-family: var(--face-han);
    font-size: clamp(34px, 3.4vw, 46px);
    font-weight: 500;
    line-height: 1.12;
  }

  .hz.needs {
    padding: 22px 0;
    font-family: var(--face);
    font-size: 17px;
    font-style: italic;
    line-height: 1.5;
    color: var(--ink-3);
  }

  .gl {
    margin-top: 6px;
    font-size: 15px;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .hidden {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 10px;
    font-family: var(--face-han);
    font-size: 17px;
    color: var(--ink-3);
  }

  .hidden span::before {
    content: '';
    display: inline-block;
    width: 3px;
    height: 3px;
    margin-right: 3px;
    border-radius: 50%;
    background: currentColor;
    vertical-align: middle;
  }

  .balance,
  .luck {
    display: block;
    width: 100%;
    height: auto;
    margin-top: 34px;
    overflow: visible;
  }

  .caption {
    font-family: var(--face-caps);
    font-size: 12px;
    letter-spacing: 1.8px;
    fill: var(--ink-3);
  }

  .empty {
    fill: none;
    stroke: rgb(241 234 217 / 0.4);
    stroke-dasharray: 2 2.5;
  }

  .weight,
  .favorable,
  .luck-han,
  .year,
  .bz-now {
    text-anchor: middle;
  }

  .weight {
    font-family: var(--face);
    font-size: 15px;
    fill: rgb(241 234 217 / 0.82);
  }

  .favorable,
  .bz-now {
    font-family: var(--face-caps);
    font-size: 11px;
    letter-spacing: 1.4px;
    fill: rgb(255 226 180 / 0.8);
  }

  .track {
    stroke: var(--ink-4);
  }

  .tick {
    stroke: rgb(241 234 217 / 0.45);
  }

  .now-span {
    stroke: var(--arc);
    stroke-width: 2;
  }

  .luck-han {
    font-family: var(--face-han);
    font-size: 15px;
    fill: rgb(241 234 217 / 0.7);
  }

  .luck-han.on {
    fill: var(--arc);
  }

  .year {
    font-family: var(--face);
    font-size: 11.5px;
    fill: rgb(241 234 217 / 0.5);
  }
</style>
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/BaziFigure.browser.test.ts`
Expected: PASS on chromium and webkit.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/components/chart/BaziFigure.svelte apps/web/src/components/chart/BaziFigure.browser.test.ts
git commit -m "feat(web): the BaZi figure: pillars lit like windows, five lights, luck on a line" -m "The four pillars stand hour to year in Han type with their hidden stems as faint points, the day master's pillar marked; the element balance is five lights sized by weight with the missing one an empty ring; the luck pillars run on a timeline with now lit. Selecting the Sun lights the month pillar its solar term sets." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 12: The facts lists

Spec §4.2: each chart has a facts list beside it, which is also its text equivalent for screen readers and keyboard users. Approved decision 5: each list leads with the headline facts; the centers and channels, the 26 activations, the clashes and the luck pillars one by one fold under "show". Spec §4.3: a window fact that changes reads "depends on your birth time" with its possibilities. Spec §4.5: every fact has a meaning slot keyed by its citation ID, empty until phase 3c, and a "what this is" line per kind.

**Files:**
- Create: `apps/web/src/lib/chart/han.ts`, `apps/web/src/lib/chart/fact-folds.ts`, `apps/web/src/components/chart/HanText.svelte`, `apps/web/src/components/chart/FactRow.svelte`, `apps/web/src/components/chart/FactsList.svelte`
- Test: `apps/web/src/lib/chart/han.test.ts`, `apps/web/src/lib/chart/fact-folds.test.ts`, `apps/web/src/components/chart/FactsList.browser.test.ts`

**Interfaces:**
- Consumes: `Fact`, `FactGroup`, `chartFacts` (Task 3); `WHAT_THIS_IS` (`content/what-this-is.ts`); `meaningFor` (`lib/chart/meanings.ts`).
- Produces:
  - `han.ts`: `HanSegment = { text: string; han: boolean }`; `hanSegments(text: string): HanSegment[]`.
  - `fact-folds.ts`: `FactsSystem = 'human-design' | 'jyotish' | 'bazi'`; `Fold = { title: string; holds: (fact: Fact) => boolean }`; `FOLDS: Readonly<Record<FactsSystem, readonly Fold[]>>`; `splitFacts(facts, folds): { main: Fact[]; folded: { title: string; facts: Fact[] }[] }`.
  - `HanText.svelte` props `{ text: string }` (Han runs in `span.han-run[lang="zh-Hans"]`).
  - `FactRow.svelte` props `{ fact: Fact; lit: boolean }`; root `div.fact[data-fact]` with `.on` when lit and `.design` for design activations.
  - `FactsList.svelte` props `{ group: FactGroup; folds: readonly Fold[]; lit: ReadonlySet<string> }`.

- [ ] **Step 1: Write the failing node tests**

`apps/web/src/lib/chart/han.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { hanSegments } from './han.ts';

describe('hanSegments', () => {
  it('separates Han runs from the words around them', () => {
    expect(hanSegments('庚午 gēng wǔ')).toEqual([
      { text: '庚午', han: true },
      { text: ' gēng wǔ', han: false },
    ]);
    expect(hanSegments('hidden: 丁 dīng, 己 jǐ').filter((s) => s.han).map((s) => s.text)).toEqual(['丁', '己']);
    expect(hanSegments('Manifestor')).toEqual([{ text: 'Manifestor', han: false }]);
  });
});
```

`apps/web/src/lib/chart/fact-folds.test.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { FOLDS, splitFacts } from './fact-folds.ts';
import { chartFacts, type FactGroup } from './facts.ts';
import { EXACT } from './testing.ts';

const groupOf = (envelope: ChartEnvelope, system: FactGroup['system']): FactGroup => {
  const group = chartFacts(envelope).find((g) => g.system === system);
  if (!group) throw new Error(`no ${system} facts`);
  return group;
};

describe('folding facts', () => {
  it('leads Human Design with the headline facts and folds the centers, channels and 26 activations', () => {
    const split = splitFacts(groupOf(EXACT, 'human-design').facts, FOLDS['human-design']);
    expect(split.main.map((f) => f.label)).toEqual(['Type', 'Authority', 'Profile', 'Definition', 'Incarnation cross']);
    expect(split.folded.map((f) => [f.title, f.facts.length])).toEqual([
      ['centers and channels', 12],
      ['all 26 activations', 26],
    ]);
  });

  it('leads BaZi with the pillars and the balance and folds the clashes and luck pillars', () => {
    const split = splitFacts(groupOf(EXACT, 'bazi').facts, FOLDS.bazi);
    expect(split.main).toHaveLength(8);
    expect(split.folded.map((f) => [f.title, f.facts.length])).toEqual([
      ['clashes', 4],
      ['luck pillars, one by one', 10],
    ]);
  });

  it('keeps the reason luck pillars are missing in view, and folds nothing that is empty', () => {
    const noLuck: ChartEnvelope = {
      ...EXACT,
      input: { ...EXACT.input, sex: null },
      bazi: { ...EXACT.bazi, luck: null, clashes: [] },
    };
    const split = splitFacts(groupOf(noLuck, 'bazi').facts, FOLDS.bazi);
    expect(split.main.at(-1)?.key).toBe('bz.luck');
    expect(split.folded).toEqual([]);
  });
});
```

- [ ] **Step 2: Write the failing component test**

`apps/web/src/components/chart/FactsList.browser.test.ts`:

```ts
import '../../styles/global.css';
import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { FOLDS } from '../../lib/chart/fact-folds';
import { chartFacts, type FactGroup } from '../../lib/chart/facts';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import FactsList from './FactsList.svelte';

const groupOf = (envelope: ChartEnvelope, system: FactGroup['system']): FactGroup => {
  const group = chartFacts(envelope).find((g) => g.system === system);
  if (!group) throw new Error(`no ${system} facts`);
  return group;
};
const none: ReadonlySet<string> = new Set();

describe('a facts list', () => {
  it('leads with the headline facts and folds the rest under "show"', async () => {
    const { container } = await render(FactsList, {
      group: groupOf(EXACT, 'human-design'),
      folds: FOLDS['human-design'],
      lit: none,
    });
    expect([...container.querySelectorAll('.facts > dl > .fact > dt')].map((dt) => dt.textContent)).toEqual([
      'Type',
      'Authority',
      'Profile',
      'Definition',
      'Incarnation cross',
    ]);
    const folds = [...container.querySelectorAll('details')];
    expect(folds.map((d) => d.querySelector('summary')?.textContent)).toEqual(['centers and channels', 'all 26 activations']);
    expect(folds.every((d) => !d.open)).toBe(true);
  });

  it('lights the facts of the selected body, design ones in their own light', async () => {
    const { container } = await render(FactsList, {
      group: groupOf(EXACT, 'human-design'),
      folds: FOLDS['human-design'],
      lit: new Set(['hd.personality.sun', 'hd.design.sun']),
    });
    expect(container.querySelector('[data-fact="hd.personality.sun"]')?.classList.contains('on')).toBe(true);
    expect(container.querySelector('[data-fact="hd.design.sun"]')?.classList.contains('design')).toBe(true);
    expect(container.querySelector('[data-fact="hd.type"]')?.classList.contains('on')).toBe(false);
  });

  it('says what a kind of fact is when asked', async () => {
    await render(FactsList, { group: groupOf(EXACT, 'human-design'), folds: FOLDS['human-design'], lit: none });
    const ask = page.getByRole('button', { name: 'What is this?' }).first();
    await ask.click();
    await expect.element(ask).toHaveAttribute('aria-expanded', 'true');
    await expect.element(page.getByText('Your type is the broad way you meet the world in Human Design.', { exact: false })).toBeVisible();
  });

  it('shows the possibilities for a fact that depends on the birth time, and no value for it', async () => {
    const { container } = await render(FactsList, {
      group: groupOf(WINDOW, 'human-design'),
      folds: FOLDS['human-design'],
      lit: none,
    });
    const type = container.querySelector('[data-fact="hd.type"]');
    expect(type?.querySelector('.dep')?.textContent).toBe('Depends on your birth time: Manifestor (74%) or Projector (26%).');
    expect(type?.querySelector('.v')).toBeNull();
  });

  it('sets Han characters in their own face, marked as Chinese, and cites each fact', async () => {
    const { container } = await render(FactsList, { group: groupOf(EXACT, 'bazi'), folds: FOLDS.bazi, lit: none });
    expect(container.querySelector('[lang="zh-Hans"]')?.textContent).toBe('庚午');
    expect(container.querySelector('[data-fact="bz.month"] .c')?.textContent).toBe('⟦bz:pillar:month:wu-zi⟧');
  });

  it('leaves every meaning slot empty until phase 3c writes one', async () => {
    const { container } = await render(FactsList, { group: groupOf(EXACT, 'jyotish'), folds: FOLDS.jyotish, lit: none });
    expect(container.querySelectorAll('.fact').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.meaning')).toHaveLength(0);
  });
});
```

- [ ] **Step 3: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/han.test.ts src/lib/chart/fact-folds.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/FactsList.browser.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 4: Write the helpers**

`apps/web/src/lib/chart/han.ts`:

```ts
export type HanSegment = { text: string; han: boolean };

const HAN = /[㐀-鿿]+/g;

/** Han runs apart from the words around them, so each can carry its own face and language. */
export function hanSegments(text: string): HanSegment[] {
  const out: HanSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(HAN)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), han: false });
    out.push({ text: match[0], han: true });
    last = at + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), han: false });
  return out;
}
```

`apps/web/src/lib/chart/fact-folds.ts`:

```ts
import type { Fact } from './facts.ts';

export type FactsSystem = 'human-design' | 'jyotish' | 'bazi';
export type Fold = { title: string; holds: (fact: Fact) => boolean };

/** Approved decision 5: newcomers first; practitioners find every fact one "show" down. */
export const FOLDS: Readonly<Record<FactsSystem, readonly Fold[]>> = {
  'human-design': [
    { title: 'centers and channels', holds: (fact) => fact.kind === 'hd-center' || fact.kind === 'hd-channel' },
    { title: 'all 26 activations', holds: (fact) => fact.kind === 'hd-activation' },
  ],
  jyotish: [],
  bazi: [
    { title: 'clashes', holds: (fact) => fact.kind === 'bz-clash' },
    { title: 'luck pillars, one by one', holds: (fact) => fact.kind === 'bz-luck' && fact.key !== 'bz.luck' },
  ],
};

export function splitFacts(
  facts: readonly Fact[],
  folds: readonly Fold[],
): { main: Fact[]; folded: { title: string; facts: Fact[] }[] } {
  const folded = folds.map((fold) => ({ title: fold.title, facts: facts.filter(fold.holds) }));
  const inFold = new Set(folded.flatMap((fold) => fold.facts.map((fact) => fact.key)));
  return {
    main: facts.filter((fact) => !inFold.has(fact.key)),
    folded: folded.filter((fold) => fold.facts.length > 0),
  };
}
```

- [ ] **Step 5: Write the components**

`apps/web/src/components/chart/HanText.svelte`:

```svelte
<script lang="ts">
import { hanSegments } from '../../lib/chart/han';

type Props = { text: string };
let { text }: Props = $props();
const segments = $derived(hanSegments(text));
</script>

{#each segments as segment, i (i)}{#if segment.han}<span class="han-run" lang="zh-Hans">{segment.text}</span>{:else}{segment.text}{/if}{/each}

<style>
  .han-run {
    font-family: var(--face-han);
    font-weight: 500;
    letter-spacing: 0.04em;
  }
</style>
```

`apps/web/src/components/chart/FactRow.svelte`:

```svelte
<script lang="ts">
import { WHAT_THIS_IS } from '../../content/what-this-is';
import type { Fact } from '../../lib/chart/facts';
import { meaningFor } from '../../lib/chart/meanings';
import HanText from './HanText.svelte';

type Props = { fact: Fact; lit: boolean };
let { fact, lit }: Props = $props();

let open = $state(false);
const meaning = $derived(fact.ids.map((id) => meaningFor(id)).find((text) => text !== null) ?? null);
const what = $derived(WHAT_THIS_IS[fact.kind]);
</script>

<div class="fact" class:on={lit} class:design={fact.key.startsWith('hd.design.')} data-fact={fact.key}>
  <dt>{fact.label}</dt>
  <dd>
    {#if fact.value !== null}
      <div class="v"><HanText text={fact.value} /></div>
      {#if fact.detail}<div class="det"><HanText text={fact.detail} /></div>{/if}
      {#if fact.holds}<div class="holds">{fact.holds}</div>{/if}
    {/if}
    {#if fact.variation}<div class="dep">{fact.variation}</div>{/if}
    {#if meaning}<p class="meaning">{meaning}</p>{/if}
    <div class="row">
      {#if fact.ids[0]}<span class="c">⟦{fact.ids[0]}⟧</span>{/if}
      <button class="what" type="button" aria-expanded={open} onclick={() => (open = !open)}>What is this?</button>
      {#if open}<span class="what-line">{what}</span>{/if}
    </div>
  </dd>
</div>

<style>
  .fact {
    display: grid;
    grid-template-columns: 9.5em minmax(0, 1fr);
    gap: 2px 18px;
    padding: 12px 0;
    border-top: 1px solid rgb(241 234 217 / 0.12);
    transition: background 0.4s var(--ease-out);
  }

  .fact.on {
    background: linear-gradient(90deg, rgb(255 226 180 / 0.07), transparent 70%);
  }

  dt {
    padding-top: 2px;
    font-size: 16px;
    color: var(--ink-3);
  }

  dd {
    margin: 0;
  }

  .v {
    font-size: 19px;
    line-height: 1.35;
    color: var(--ink);
  }

  .fact.on dt,
  .fact.on .v {
    color: var(--arc);
  }

  .fact.design.on dt,
  .fact.design.on .v {
    color: var(--cool);
  }

  .det {
    margin-top: 2px;
    font-size: 15.5px;
    color: var(--ink-2);
  }

  .holds {
    margin-top: 4px;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
  }

  .dep {
    font-size: 17px;
    font-style: italic;
    color: var(--ink-2);
  }

  .meaning {
    margin-top: 6px;
    color: var(--ink-2);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 16px;
    margin-top: 6px;
  }

  .c {
    font-size: 14px;
    color: var(--arc-soft);
  }

  .what {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .what:hover {
    text-decoration-color: var(--arc);
  }

  .what-line {
    flex-basis: 100%;
    margin-top: 4px;
    font-size: 16px;
    color: var(--ink-2);
  }

  @media (max-width: 860px) {
    .fact {
      grid-template-columns: 1fr;
    }

    dt {
      font-size: 15px;
    }
  }
</style>
```

`apps/web/src/components/chart/FactsList.svelte`:

```svelte
<script lang="ts">
import { type Fold, splitFacts } from '../../lib/chart/fact-folds';
import type { FactGroup } from '../../lib/chart/facts';
import FactRow from './FactRow.svelte';

type Props = { group: FactGroup; folds: readonly Fold[]; lit: ReadonlySet<string> };
let { group, folds, lit }: Props = $props();

const split = $derived(splitFacts(group.facts, folds));
</script>

<div class="facts" data-system={group.system}>
  <dl class="main">
    {#each split.main as fact (fact.key)}<FactRow {fact} lit={lit.has(fact.key)} />{/each}
  </dl>
  {#each split.folded as fold (fold.title)}
    <details class="facts-fold">
      <summary>{fold.title}</summary>
      <dl>
        {#each fold.facts as fact (fact.key)}<FactRow {fact} lit={lit.has(fact.key)} />{/each}
      </dl>
    </details>
  {/each}
</div>

<style>
  .facts {
    display: flex;
    flex-direction: column;
  }

  dl {
    margin: 0;
  }

  .main {
    margin-bottom: 10px;
  }

  .facts-fold {
    margin-top: 18px;
  }

  summary {
    display: flex;
    justify-content: space-between;
    padding: 12px 0;
    border-top: 1px solid var(--ink-4);
    font-family: var(--face-caps);
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary::after {
    content: 'show';
    font-family: var(--face);
    font-size: 16px;
    font-style: italic;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
  }

  .facts-fold[open] > summary::after {
    content: 'hide';
  }
</style>
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/han.test.ts src/lib/chart/fact-folds.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/FactsList.browser.test.ts`
Expected: PASS on node, chromium and webkit.

- [ ] **Step 7: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/han.ts apps/web/src/lib/chart/han.test.ts apps/web/src/lib/chart/fact-folds.ts apps/web/src/lib/chart/fact-folds.test.ts apps/web/src/components/chart/HanText.svelte apps/web/src/components/chart/FactRow.svelte apps/web/src/components/chart/FactsList.svelte apps/web/src/components/chart/FactsList.browser.test.ts
git commit -m "feat(web): facts lists that lead with the headline and say what each thing is" -m "Each chart's facts list is also its text equivalent. It leads with the headline facts and folds centers, channels, activations, clashes and luck pillars under show; each fact carries its value, detail and sensitivity, or what it depends on in a window, its citation, a What is this line, and a meaning slot that stays empty until phase 3c. Han runs are set in the Song face and marked as Chinese." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 13: The birth sky, drawn

Spec §5.1 and the approved first viewport: the real star field over the birthplace at the birth moment, in the home page's sky language (painted ridges, one warm arc, italic names, the Darkness Halo); the selected body ringed and breathing, or marked on the horizon when it is below the hills or out of view; the arc and meridian part around words (Sky Parts); by day only the Sun and the Moon (decision 4); on failure the stars without bodies (decision 8); and, from the mockup notes, the home page's drag to look around on phones (decision 3). Port `drawSky`, `drawMoon`, `drawHills`, `drawMarker` and `partsMask` from `docs/design/3a-chart/chart.js`, as markup. No name sits on the hills (Global Constraints): star and body tags keep above Task 4's label floor, and only the selected body's horizon mark goes lower. The boxes the arc parts around are measured by one function, `textHoles`, which the threads layer (Task 18) uses too.

**Files:**
- Create: `apps/web/src/lib/chart/text-holes.ts`, `apps/web/src/components/chart/BirthSky.svelte`
- Modify: `apps/web/src/components/chart/actions.ts`
- Test: `apps/web/src/lib/chart/text-holes.browser.test.ts`, `apps/web/src/components/chart/BirthSky.browser.test.ts`

**Interfaces:**
- Consumes: `BirthSky` (type, Task 4), `markerFor`, `project`, `inView`, `skyName`, `skySubline`, `starColor`, `ridgeFor`, `fitTag`, `SKY_LABEL_FLOOR`, `moonPhasePath`, `SkyLayout`, `Point` (Task 4); `selectBody` (Task 9).
- Produces:
  - `text-holes.ts`: `Hole = { x: number; y: number; width: number; height: number }`; `textHoles(nodes: Iterable<Element>, origin?: { left: number; top: number }): Hole[]` (each line box of each node, 10px wider on each side and 4px taller above and below, relative to `origin`; the viewport when it is left out).
  - `actions.ts`: `DragOptions = { enabled: boolean; onpan: (dx: number) => void }`; `dragSky: Action<Element, DragOptions>` (reports each sideways pointer move in pixels).
  - `BirthSky.svelte` props: `{ sky: BirthSky; layout: SkyLayout; envelope: ChartEnvelope | null; selected: SkyBody; failed: boolean; still: boolean; label: string; onselect; onpan: (dx: number) => void; marker?: Point | null (bindable, hero-local point where threads end); element?: HTMLElement | null (bindable, the hero element); children?: Snippet }`. The hero is `div.sky-hero` sized by `--sky-h`; anything in `children` marked `data-sky-text`, and every sky tag (`data-sky-tag`), parts the arc. Marks: `circle[data-body]` for drawn planets, `.moon`, `[data-marker=<body>]` on the selection ring, `.sky-tag` on every tag (`.star`, `.marker` for those kinds).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/chart/text-holes.browser.test.ts`:

```ts
import { afterEach, describe, expect, it } from 'vitest';
import { textHoles } from './text-holes.ts';

afterEach(() => {
  document.body.replaceChildren();
});

describe('textHoles', () => {
  it('pads a word\'s box, measured from an origin', () => {
    const word = document.createElement('span');
    word.textContent = 'Tokyo';
    word.style.cssText = 'position:absolute;top:90px;left:40px;display:block;width:60px;height:20px';
    document.body.append(word);
    expect(textHoles([word], { left: 10, top: 20 })).toEqual([{ x: 20, y: 66, width: 80, height: 28 }]);
  });

  it('gives each line of a wrapped run of words its own hole', () => {
    const column = document.createElement('div');
    column.style.cssText = 'position:absolute;top:0;left:0;width:60px;font-size:16px;line-height:20px';
    const words = document.createElement('span');
    words.textContent = 'one two three four';
    column.append(words);
    document.body.append(column);
    expect(textHoles([words]).length).toBeGreaterThan(1);
  });
});
```

`apps/web/src/components/chart/BirthSky.browser.test.ts`:

```ts
import '../../styles/global.css';
import type { ChartEnvelope } from '@yuhd/engine';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { birthSky, eclipticPositions, skyMoment, skyRequest } from '../../lib/chart/birth-sky';
import { SKY_LABEL_FLOOR, skyLayout } from '../../lib/chart/sky-view';
import { EXACT, positionsAt, WINDOW } from '../../lib/chart/testing';
import BirthSky from './BirthSky.svelte';

function skyOf(envelope: ChartEnvelope) {
  const request = skyRequest('true');
  return birthSky(envelope.input, eclipticPositions(request, positionsAt(skyMoment(envelope.input).toISOString(), request)));
}
const layoutOf = (width: number, height: number, options: { window?: boolean; failed?: boolean } = {}) =>
  skyLayout(
    { width, height },
    { lat: 35.68, selected: null, failed: options.failed ?? false, window: options.window ?? false, pan: 0 },
  );
const base = {
  sky: skyOf(EXACT),
  layout: layoutOf(1440, 900),
  envelope: EXACT,
  selected: 'moon' as const,
  failed: false,
  still: true,
  label: 'The night sky over Tokyo at 10:49 PM on December 30, 1990, facing south.',
  onselect: () => {},
  onpan: () => {},
};
const tagNames = (root: HTMLElement): (string | null)[] =>
  [...root.querySelectorAll('.sky-tag .name')].map((n) => n.textContent);

describe('the birth sky', () => {
  it('draws the night: the stars, the Moon and the planets that are up', async () => {
    const { container } = await render(BirthSky, base);
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toBe(base.label);
    expect(container.querySelectorAll('g[mask] circle').length).toBeGreaterThan(50);
    expect(container.querySelector('circle[data-body="mars"]')).not.toBeNull();
    expect(container.querySelector('circle[data-body="jupiter"]')).not.toBeNull();
    expect(container.querySelector('circle[data-body="venus"]')).toBeNull();
    expect(container.querySelector('.moon')).not.toBeNull();
  });

  it('rings the selected body where it is', async () => {
    const { container } = await render(BirthSky, base);
    expect(container.querySelector('[data-marker="moon"]')?.getAttribute('r')).toBe('22');
  });

  it('marks a body below the hills on the horizon, with a tag that says so', async () => {
    const { container } = await render(BirthSky, { ...base, selected: 'sun' });
    expect(tagNames(container)).toContain('the Sun, below the hills');
  });

  it('keeps every name off the hills: a body low over them is drawn without a tag', async () => {
    const sky = skyOf(EXACT);
    const mars = sky.placements.mars;
    if (!mars) throw new Error('the fixture has Mars');
    const low = { ...sky, placements: { ...sky.placements, mars: { ...mars, az: 190, alt: 3 } } };
    const { container } = await render(BirthSky, { ...base, sky: low });
    expect(container.querySelector('circle[data-body="mars"]')).not.toBeNull();
    expect(tagNames(container).filter((name) => name?.startsWith('Mars'))).toEqual([]);
    const floor = base.layout.horizonY - SKY_LABEL_FLOOR;
    const tags = [...container.querySelectorAll<HTMLElement>('.sky-tag:not(.marker)')];
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) {
      expect(Number.parseFloat(tag.style.top) + tag.offsetHeight, tag.textContent ?? '').toBeLessThanOrEqual(floor);
    }
  });

  it('by day draws only the Sun and the Moon, and no stars', async () => {
    const { container } = await render(BirthSky, {
      ...base,
      sky: skyOf(WINDOW),
      envelope: WINDOW,
      layout: layoutOf(1440, 900, { window: true }),
      selected: 'sun',
    });
    expect(container.querySelectorAll('g[mask] circle')).toHaveLength(0);
    expect(container.querySelectorAll('circle[data-body]')).toHaveLength(0);
    expect(container.querySelectorAll('circle[fill="url(#sky-sun)"]')).toHaveLength(1);
  });

  it('when the engine failed keeps the stars and draws no bodies', async () => {
    const { container } = await render(BirthSky, { ...base, failed: true, layout: layoutOf(1440, 900, { failed: true }) });
    expect(container.querySelector('[data-marker]')).toBeNull();
    expect(container.querySelector('.moon')).toBeNull();
    expect(container.querySelectorAll('g[mask] circle').length).toBeGreaterThan(50);
  });

  it('selects a body from its tag in the sky', async () => {
    const onselect = vi.fn();
    const { container } = await render(BirthSky, { ...base, onselect });
    const jupiter = [...container.querySelectorAll('.sky-tag')].find((t) => t.textContent?.startsWith('Jupiter'));
    jupiter?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('jupiter');
  });

  it('on a phone turns a sideways drag into looking around', async () => {
    const onpan = vi.fn();
    const { container } = await render(BirthSky, { ...base, layout: layoutOf(390, 844), onpan });
    const sky = container.querySelector('svg');
    sky?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 200, bubbles: true }));
    sky?.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 150, bubbles: true }));
    expect(onpan).toHaveBeenCalledWith(-50);
  });

  it('parts the arc around the words over the sky, where the words are', async () => {
    const children = createRawSnippet(() => ({
      render: () => '<p data-sky-text style="position:absolute;top:90px;left:40px;margin:0">Tokyo test</p>',
    }));
    const { container } = await render(BirthSky, { ...base, children });
    const holeOverWords = (): Element | undefined =>
      [...container.querySelectorAll('#sky-parts g rect')].find(
        (hole) => Math.abs(Number(hole.getAttribute('x')) - 30) < 1 && Math.abs(Number(hole.getAttribute('y')) - 86) < 1,
      );
    await expect.poll(holeOverWords).toBeDefined();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/lib/chart/text-holes.browser.test.ts src/components/chart/BirthSky.browser.test.ts`
Expected: FAIL, `./text-holes.ts` and `./BirthSky.svelte` not found.

- [ ] **Step 3: Add the drag action**

Append to `apps/web/src/components/chart/actions.ts`:

```ts
export type DragOptions = { enabled: boolean; onpan: (dx: number) => void };

/** Drag the sky sideways to look around, as on the home page; the sky's touch-action leaves vertical drags to scrolling. */
export const dragSky: Action<Element, DragOptions> = (node, initial) => {
  let options = initial;
  let pointer: number | null = null;
  let lastX = 0;
  const down = (event: Event): void => {
    if (!options.enabled || !(event instanceof PointerEvent)) return;
    pointer = event.pointerId;
    lastX = event.clientX;
  };
  const move = (event: Event): void => {
    if (!(event instanceof PointerEvent) || event.pointerId !== pointer) return;
    const dx = event.clientX - lastX;
    lastX = event.clientX;
    if (dx !== 0) options.onpan(dx);
  };
  const up = (event: Event): void => {
    if (event instanceof PointerEvent && event.pointerId === pointer) pointer = null;
  };
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', up);
  node.addEventListener('pointercancel', up);
  return {
    update(next) {
      options = next;
    },
    destroy() {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
    },
  };
};
```

- [ ] **Step 4: Measure the words lines part around**

`apps/web/src/lib/chart/text-holes.ts`:

```ts
export type Hole = { x: number; y: number; width: number; height: number };

const PAD_X = 10;
const PAD_Y = 4;

/** The boxes the sky's lines and the threads part around (Sky Parts): each line box of each node, padded, from `origin`. */
export function textHoles(nodes: Iterable<Element>, origin: { left: number; top: number } = { left: 0, top: 0 }): Hole[] {
  return [...nodes].flatMap((node) =>
    [...node.getClientRects()].map((r) => ({
      x: r.left - origin.left - PAD_X,
      y: r.top - origin.top - PAD_Y,
      width: r.width + PAD_X * 2,
      height: r.height + PAD_Y * 2,
    })),
  );
}
```

- [ ] **Step 5: Write the sky**

`apps/web/src/components/chart/BirthSky.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import type { Snippet } from 'svelte';
import type { BirthSky } from '../../lib/chart/birth-sky';
import type { SkyBody } from '../../lib/chart/links';
import { HD_BODY_NAMES } from '../../lib/chart/names';
import {
  fitTag,
  inView,
  markerFor,
  moonPhasePath,
  type Point,
  project,
  ridgeFor,
  type SkyLayout,
  skyName,
  skySubline,
  starColor,
} from '../../lib/chart/sky-view';
import { type Hole, textHoles } from '../../lib/chart/text-holes';
import { dragSky, selectBody } from './actions';

type Props = {
  sky: BirthSky;
  layout: SkyLayout;
  envelope: ChartEnvelope | null;
  selected: SkyBody;
  failed: boolean;
  still: boolean;
  label: string;
  onselect: (body: SkyBody) => void;
  onpan: (dx: number) => void;
  marker?: Point | null;
  element?: HTMLElement | null;
  children?: Snippet;
};
let {
  sky,
  layout,
  envelope,
  selected,
  failed,
  still,
  label,
  onselect,
  onpan,
  marker = $bindable(null),
  element = $bindable(null),
  children,
}: Props = $props();

type Tag = {
  key: string;
  x: number;
  y: number;
  right: boolean;
  name: string;
  sub: string;
  body: SkyBody | null;
  kind: 'body' | 'star' | 'marker';
};

const NIGHT: readonly SkyBody[] = [
  'sun',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'moon',
];
const DAY: readonly SkyBody[] = ['sun', 'moon'];
const COLORS: Partial<Record<SkyBody, string>> = {
  mercury: '#e8e2d6',
  venus: '#fffaf0',
  mars: '#ffb08a',
  jupiter: '#fff4dc',
  saturn: '#f3e2b0',
  uranus: '#cfe9f0',
  neptune: '#b8c8ff',
  pluto: '#d9cbbd',
};
const SIZES: Partial<Record<SkyBody, number>> = {
  mercury: 2.2,
  venus: 3.6,
  mars: 3,
  jupiter: 3.6,
  saturn: 2.8,
  uranus: 1.7,
  neptune: 1.5,
  pluto: 1.2,
};
const STOPS = [0, 0.45, 0.8, 1];
const NIGHT_SKY = ['#03050b', '#070b17', 'rgb(18 22 40)', 'rgb(44 40 56)'];
const DAY_SKY = ['rgb(22 58 110)', 'rgb(34 80 138)', 'rgb(60 108 164)', 'rgb(108 140 180)'];
const NIGHT_RIDGES: readonly (readonly [string, string])[] = [
  ['rgb(50 58 86)', 'rgb(34 39 60)'],
  ['rgb(30 34 51)', 'rgb(21 23 35)'],
  ['rgb(16 17 26)', 'rgb(11 12 18)'],
  ['rgb(7 7 10)', 'rgb(5 5 7)'],
];
const DAY_RIDGES: readonly (readonly [string, string])[] = [
  ['rgb(70 92 128)', 'rgb(52 70 102)'],
  ['rgb(44 56 82)', 'rgb(32 40 60)'],
  ['rgb(22 26 38)', 'rgb(14 16 24)'],
  ['rgb(7 7 10)', 'rgb(5 5 7)'],
];
const TOWN = Array.from({ length: 9 }, (_, i) => i);
const RIDGE_DEPTHS = [0, 1, 2, 3];

let holes = $state.raw<Hole[]>([]);

const moonRadius = $derived(layout.phone ? 11 : 14);
const ridges = $derived(sky.daylight ? DAY_RIDGES : NIGHT_RIDGES);
const stops = $derived((sky.daylight ? DAY_SKY : NIGHT_SKY).map((color, i) => ({ color, offset: STOPS[i] ?? 1 })));
const stars = $derived(
  sky.daylight
    ? []
    : sky.stars
        .filter((star) => star.alt >= 0.5)
        .map((star) => ({ star, at: project(layout, star) }))
        .filter(({ at }) => inView(layout, at)),
);
const bodies = $derived(
  failed
    ? []
    : (sky.daylight ? DAY : NIGHT).flatMap((body) => {
        const placement = sky.placements[body];
        if (!placement || placement.alt < 0.5) return [];
        const at = project(layout, placement);
        return inView(layout, at, 20) ? [{ body, placement, at }] : [];
      }),
);
const arc = $derived.by(() => {
  let d = '';
  let pen = false;
  let previous: Point | null = null;
  for (const h of sky.ecliptic) {
    const p = project(layout, h);
    const ok = h.alt > -4 && (!previous || Math.abs(p.x - previous.x) < layout.width / 2);
    if (ok) d += `${pen ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    pen = ok;
    previous = p;
  }
  return d;
});
const meridian = $derived(project(layout, { az: layout.facing, alt: 0 }).x);
const mark = $derived(
  failed ? null : markerFor(layout, selected, sky.placements[selected], envelope ? skySubline(envelope, selected) : ''),
);
const tags = $derived.by((): Tag[] => {
  const out: Tag[] = [];
  if (!sky.daylight) {
    const named = stars.filter(
      ({ star, at }) =>
        star.mag < 0.6 &&
        star.alt > 6 &&
        at.x > 40 &&
        at.x < layout.width - 140 &&
        !(at.x < Math.min(640, layout.width * 0.6) && at.y < 260) &&
        fitTag(layout, at.y + 6, false) !== 'none',
    );
    for (const { star, at } of named.slice(0, layout.phone ? 2 : 5)) {
      out.push({ key: `star-${star.name}`, x: at.x + 8, y: at.y + 6, right: false, name: star.name, sub: '', body: null, kind: 'star' });
    }
  }
  for (const { body, placement, at } of bodies) {
    const top = at.y - 14;
    const subline = envelope ? skySubline(envelope, body) : '';
    const fit = fitTag(layout, top, subline !== '');
    if (fit === 'none') continue;
    const name = skyName(HD_BODY_NAMES[body], placement);
    const sub = fit === 'all' ? subline : '';
    const gap = body === 'moon' ? (layout.phone ? 20 : 24) : 14;
    const width = Math.max(name.length * 9.5, sub.length * 7.6) + 10;
    const right = at.x + gap + width > layout.width - 8;
    out.push({ key: body, x: right ? layout.width - at.x + gap : at.x + gap, y: top, right, name, sub, body, kind: 'body' });
  }
  if (mark?.tag) {
    const right = mark.tag.right;
    out.push({
      key: 'marker',
      x: right ? layout.width - mark.at.x + 16 : mark.at.x + 16,
      y: mark.tag.top,
      right,
      name: mark.tag.text,
      sub: mark.tag.sub,
      body: null,
      kind: 'marker',
    });
  }
  return out;
});

$effect(() => {
  marker = mark ? mark.thread : null;
});

$effect(() => {
  void tags;
  void layout;
  const root = element;
  if (!root) return;
  const measure = (): void => {
    holes = textHoles(root.querySelectorAll('[data-sky-text], [data-sky-tag]'), root.getBoundingClientRect());
  };
  measure();
  void document.fonts.ready.then(measure);
});
</script>

<div class="sky-hero" class:day={sky.daylight} bind:this={element} style:--sky-h={`${layout.height}px`}>
  <svg
    class="sky-svg"
    viewBox={`0 0 ${layout.width} ${layout.height}`}
    role="img"
    aria-label={label}
    use:dragSky={{ enabled: layout.phone, onpan }}
  >
    <defs>
      <linearGradient id="sky-gradient" x1="0" y1="0" x2="0" y2="1">
        {#each stops as stop (stop.offset)}<stop offset={stop.offset} stop-color={stop.color} />{/each}
      </linearGradient>
      <radialGradient id="sky-glow">
        <stop offset="0" stop-color="#ffe2b4" stop-opacity="0.5" />
        <stop offset="1" stop-color="#ffe2b4" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="sky-sun">
        <stop offset="0" stop-color="#fff6e0" stop-opacity="0.9" />
        <stop offset="0.25" stop-color="#fff1cf" stop-opacity="0.35" />
        <stop offset="1" stop-color="#fff1cf" stop-opacity="0" />
      </radialGradient>
      {#each ridges as [top, bottom], i (i)}
        <linearGradient id={`sky-ridge-${i}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={top} />
          <stop offset="1" stop-color={bottom} />
        </linearGradient>
      {/each}
      <filter id="sky-feather" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7" /></filter>
      <mask id="sky-parts" maskUnits="userSpaceOnUse" x="0" y="0" width={layout.width} height={layout.height}>
        <rect width={layout.width} height={layout.height} fill="#fff" />
        <g filter="url(#sky-feather)" fill="#000">
          {#each holes as hole, i (i)}<rect x={hole.x} y={hole.y} width={hole.width} height={hole.height} rx="6" />{/each}
        </g>
      </mask>
    </defs>
    <rect width={layout.width} height={layout.horizonY + 10} fill="url(#sky-gradient)" />
    <g mask="url(#sky-parts)">
      {#each stars as { star, at } (star.name)}
        <circle
          class:tw={!still && star.mag < 2.2}
          cx={at.x.toFixed(1)}
          cy={at.y.toFixed(1)}
          r={Math.max(0.55, 2.5 - 0.42 * star.mag).toFixed(2)}
          fill={starColor(star.ci)}
          opacity={Math.min(1, 1.15 - star.mag * 0.16).toFixed(2)}
          style:--t={`${4 + ((star.az * 7) % 5)}s`}
          style:--d={`${-(star.alt % 4)}s`}
        />
      {/each}
      <path class="arc" d={arc} stroke-opacity={sky.daylight ? 0.7 : 0.55} />
      {#if meridian > 0 && meridian < layout.width}
        <line class="meridian" x1={meridian} y1="70" x2={meridian} y2={layout.horizonY} />
      {/if}
    </g>
    {#each bodies as { body, at } (body)}
      {#if body === 'moon'}
        <g class="moon">
          <circle cx={at.x} cy={at.y} r={moonRadius * 2.6} fill="url(#sky-glow)" opacity="0.35" />
          <circle cx={at.x} cy={at.y} r={moonRadius} fill="#f4eedd" />
          <circle cx={at.x - moonRadius * 0.3} cy={at.y - moonRadius * 0.15} r={moonRadius * 0.32} fill="#c9c1ae" opacity="0.55" />
          <circle cx={at.x + moonRadius * 0.28} cy={at.y + moonRadius * 0.3} r={moonRadius * 0.22} fill="#c9c1ae" opacity="0.45" />
          <path d={moonPhasePath(at, moonRadius, sky.moonLit ?? 1)} fill="rgb(10 14 28 / 0.86)" />
        </g>
      {:else if body === 'sun'}
        <circle cx={at.x} cy={at.y} r="60" fill="url(#sky-sun)" />
        <circle cx={at.x} cy={at.y} r="7" fill="#fff8e8" />
      {:else}
        <circle cx={at.x} cy={at.y} r={SIZES[body] ?? 2} fill={COLORS[body] ?? '#fff4dc'} data-body={body} />
      {/if}
    {/each}
    {#each RIDGE_DEPTHS as i (i)}
      <path d={ridgeFor(layout, i)} fill={`url(#sky-ridge-${i})`} />
    {/each}
    <g fill="rgb(255 207 143 / 0.9)">
      {#each TOWN as i (i)}
        <rect x={layout.width * 0.71 + i * 7 + (i % 3) * 3} y={layout.horizonY + 6 + (i % 2) * 3} width="1.8" height="1.8" />
      {/each}
    </g>
    <rect y={layout.height - 2} width={layout.width} height="2" fill="#050507" />
    {#if mark}
      <circle class:breathe={!still} cx={mark.at.x} cy={mark.at.y} r="34" fill="url(#sky-glow)" />
      <circle class="ring" cx={mark.at.x} cy={mark.at.y} r={mark.ring} data-marker={selected} />
      {#if mark.below}<circle cx={mark.at.x} cy={mark.at.y} r="2.4" fill="#ffe2b4" />{/if}
    {/if}
  </svg>
  {@render children?.()}
  <div class="tags" aria-hidden="true">
    {#each tags as tag (tag.key)}
      {#if tag.body}
        <div
          class="sky-tag"
          class:right={tag.right}
          class:on={tag.body === selected}
          data-sky-tag
          style:left={tag.right ? null : `${tag.x}px`}
          style:right={tag.right ? `${tag.x}px` : null}
          style:top={`${tag.y}px`}
          use:selectBody={{ body: tag.body, onselect }}
        >
          <span class="name">{tag.name}</span>{#if tag.sub}<span class="sub">{tag.sub}</span>{/if}
        </div>
      {:else}
        <div
          class="sky-tag"
          class:right={tag.right}
          class:star={tag.kind === 'star'}
          class:marker={tag.kind === 'marker'}
          data-sky-tag
          style:left={tag.right ? null : `${tag.x}px`}
          style:right={tag.right ? `${tag.x}px` : null}
          style:top={`${tag.y}px`}
        >
          <span class="name">{tag.name}</span>{#if tag.sub}<span class="sub">{tag.sub}</span>{/if}
        </div>
      {/if}
    {/each}
  </div>
  <p class="sky-drag-hint" class:shown={layout.phone} aria-hidden="true">Drag the sky to look around</p>
</div>

<style>
  .sky-hero {
    position: relative;
    height: var(--sky-h, 660px);
    overflow: hidden;
  }

  .sky-svg {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
  }

  .arc {
    fill: none;
    stroke: var(--arc);
    stroke-width: 1.2;
  }

  .meridian {
    stroke: var(--arc);
    stroke-opacity: 0.2;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-width: 1.4;
  }

  .tw {
    animation: chart-twinkle var(--t, 5s) ease-in-out infinite;
    animation-delay: var(--d, 0s);
  }

  .breathe {
    animation: chart-breathe 4.8s ease-in-out infinite;
  }

  :global(.paused) .tw,
  :global(.paused) .breathe {
    animation-play-state: paused;
  }

  .tags {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
  }

  .sky-tag {
    position: absolute;
    white-space: nowrap;
    text-shadow:
      0 0 10px var(--night-0),
      0 0 22px var(--night-0);
    pointer-events: auto;
    cursor: pointer;
  }

  .sky-hero.day .sky-tag {
    text-shadow: var(--day-halo);
  }

  .sky-tag.right {
    text-align: right;
  }

  .sky-tag.star,
  .sky-tag.marker {
    pointer-events: none;
  }

  .name {
    display: block;
    font-size: 20px;
    font-style: italic;
    font-weight: 400;
    line-height: 1.2;
    color: var(--ink);
  }

  .sub {
    display: block;
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    line-height: 18px;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .sky-hero.day .sub {
    color: var(--ink-2);
  }

  .sky-tag.star .name {
    font-size: 15px;
    color: var(--ink-3);
  }

  .sky-tag.on .name,
  .sky-tag.marker .name {
    color: var(--arc);
  }

  .sky-tag.on .sub,
  .sky-tag.marker .sub {
    color: var(--arc-soft);
  }

  .sky-tag.marker .name {
    font-size: 17px;
  }

  .sky-drag-hint {
    display: none;
    position: absolute;
    z-index: 2;
    right: 0;
    bottom: 18px;
    left: 0;
    margin: 0;
    font-size: 15px;
    font-style: italic;
    text-align: center;
    color: var(--ink-3);
    pointer-events: none;
  }

  @media (pointer: coarse) {
    .sky-drag-hint.shown {
      display: block;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .tw,
    .breathe {
      animation: none;
    }
  }
</style>
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/lib/chart/text-holes.browser.test.ts src/components/chart/BirthSky.browser.test.ts src/components/chart/actions.browser.test.ts`
Expected: PASS on chromium and webkit.

- [ ] **Step 7: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/text-holes.ts apps/web/src/lib/chart/text-holes.browser.test.ts apps/web/src/components/chart/BirthSky.svelte apps/web/src/components/chart/BirthSky.browser.test.ts apps/web/src/components/chart/actions.ts
git commit -m "feat(web): the birth sky, drawn in the home page's sky language" -m "The page opens under the real sky at the birth: stars in their colors, the warm arc of the Sun's path and the meridian parting around every word, the bodies that are up with their italic tags, never on the hills, the Moon at its phase, painted ridges and a far town. The selected body is ringed where it is, or marked on the horizon with a tag saying it is below the hills, out of view or underfoot. Daytime shows only the Sun and the Moon, a failed engine leaves the stars, and a phone can drag the sky to look around." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 14: Three readings of the lit body, and the body row

The approved direction "One body, three readings": under the hills, three short readings of the selected body (Human Design, Jyotish, BaZi), each threaded to it; the body row "Touch a body to light it" closes the first viewport. Port `readings()` and `bodyRow()` from `chart.js`, with bound text in place of its HTML strings.

**Files:**
- Create: `apps/web/src/lib/chart/readings.ts`, `apps/web/src/components/chart/Readings.svelte`, `apps/web/src/components/chart/BodyRow.svelte`
- Test: `apps/web/src/lib/chart/readings.test.ts`, `apps/web/src/components/chart/Readings.browser.test.ts`

**Interfaces:**
- Consumes: `Fact` (Task 3), `BodyLinks`, `GRAHA_OF` (Task 3), `GRAHA_NAMES`, `nakshatraName` (names), `theBody` (Task 4), `conventionChoices` (Task 2), `SOLAR_TERMS` (`scripts/sky/traditions.ts`), `selectBody` (Task 9).
- Produces:
  - `readings.ts`: `ReadingPart = { kind: 'text' | 'strong' | 'han' | 'none'; text: string }`; `Reading = { tradition: 'Human Design' | 'Jyotish' | 'BaZi'; parts: ReadingPart[]; cites: string[]; none: boolean }`; `readingsFor(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading[]`; `readingsTitle(link: BodyLinks): string`; `monthTermOf(sunLon: number): string`; `ChartMetas = { humanDesign: string; jyotish: string; bazi: string }`; `chartMetas(envelope, facts): ChartMetas`.
  - `Readings.svelte` props `{ title: string; readings: readonly Reading[]; children?: Snippet }`; a reading with a value is a thread source (`data-thread="reading"`).
  - `BodyRow.svelte` props `{ links: readonly BodyLinks[]; selected: SkyBody; onselect: (body: SkyBody) => void }`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/chart/readings.test.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { chartFacts } from './facts.ts';
import { type BodyLinks, bodyLinks, type SkyBody } from './links.ts';
import { chartMetas, monthTermOf, type Reading, readingsFor, readingsTitle } from './readings.ts';
import { EXACT, WINDOW } from './testing.ts';

const factsOf = (envelope: ChartEnvelope) =>
  new Map(chartFacts(envelope).flatMap((group) => group.facts.map((fact) => [fact.key, fact] as const)));
const linkOf = (envelope: ChartEnvelope, body: SkyBody): BodyLinks => {
  const link = bodyLinks(envelope).find((l) => l.body === body);
  if (!link) throw new Error(`no link for ${body}`);
  return link;
};
const read = (envelope: ChartEnvelope, body: SkyBody): Reading[] =>
  readingsFor(envelope, factsOf(envelope), linkOf(envelope, body));
const text = (reading: Reading | undefined): string => reading?.parts.map((part) => part.text).join('') ?? '';

describe('three readings of one body', () => {
  it('reads the Sun three ways, each citing the sky', () => {
    const [hd, jy, bz] = read(EXACT, 'sun');
    expect(text(hd)).toBe('Gate 58, line 6 at your birth; gate 48, line 2 about three months before.');
    expect(text(jy)).toBe('Sagittarius 14°, Purva Ashadha pada 1. Leo in the D9, Aries in the D10.');
    expect(text(bz)).toBe('戊子 wù zǐ, the month pillar. Its month began when the Sun reached the solar term Major Snow.');
    expect(hd?.cites).toEqual(['hd:gate:58', 'hd:gate:48']);
    expect(jy?.cites).toEqual(['jy:sun:sign:sagittarius']);
    expect(bz?.cites).toEqual(['bz:pillar:month:wu-zi']);
    expect(bz?.parts[0]).toEqual({ kind: 'han', text: '戊子' });
  });

  it('says plainly when a tradition does not read a body', () => {
    const [, jy, bz] = read(EXACT, 'uranus');
    expect(text(jy)).toBe('Jyotish reads the Sun, the Moon, five planets and the two nodes. Uranus is not among them.');
    expect(jy?.none).toBe(true);
    expect(text(bz)).toBe('BaZi reads no planets. Its pillars come from the calendar, and only the Sun’s solar terms set one of them.');
    expect(text(read(EXACT, 'earth')[1])).toBe('Jyotish reads the sky from the Earth, so it has no Earth placement.');
    expect(text(read(EXACT, 'north-node')[1])).toMatch(/^Rahu: Capricorn 5°/);
  });

  it('says what depends on the birth time instead of guessing', () => {
    const [hd, jy] = read(WINDOW, 'moon');
    expect(text(hd)).toBe(
      'At your birth, the gate depends on your birth time; about three months before, the gate depends on your birth time.',
    );
    expect(hd?.none).toBe(true);
    expect(text(jy)).toBe('Taurus. Depends on your birth time: Rohini (65%) or Mrigashira (35%).');
    expect(text(read(WINDOW, 'mercury')[0])).toBe(
      'Gate 11 at your birth, the line depending on your birth time; gate 6 about three months before, the line depending on your birth time.',
    );
  });

  it('names the solar term that began the month', () => {
    expect(monthTermOf(278.6)).toBe('Major Snow');
    expect(monthTermOf(10)).toBe('Insects Waken');
    expect(monthTermOf(15)).toBe('Clear and Bright');
  });

  it('titles the readings by the body', () => {
    expect(readingsTitle(linkOf(EXACT, 'sun'))).toBe('The Sun, read three ways');
    expect(readingsTitle(linkOf(EXACT, 'venus'))).toBe('Venus, read three ways');
    expect(readingsTitle(linkOf(EXACT, 'earth'))).toBe('Earth, read three ways');
  });

  it('sums each chart up in one quiet line', () => {
    expect(chartMetas(EXACT, factsOf(EXACT))).toEqual({
      humanDesign: 'Manifestor · Ego, manifested · 6/2',
      jyotish: 'Virgo rising · lahiri',
      bazi: 'day master 庚 gēng, yang metal · weak',
    });
    expect(chartMetas(WINDOW, factsOf(WINDOW))).toMatchObject({
      humanDesign: 'type, authority and profile depend on your birth time',
      jyotish: 'ascendant needs an exact time · lahiri',
    });
  });
});
```

`apps/web/src/components/chart/Readings.browser.test.ts`:

```ts
import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { chartFacts } from '../../lib/chart/facts';
import { bodyLinks, type SkyBody } from '../../lib/chart/links';
import { readingsFor, readingsTitle } from '../../lib/chart/readings';
import { EXACT } from '../../lib/chart/testing';
import BodyRow from './BodyRow.svelte';
import Readings from './Readings.svelte';

const facts = new Map(chartFacts(EXACT).flatMap((group) => group.facts.map((fact) => [fact.key, fact] as const)));
const links = bodyLinks(EXACT);
function props(body: SkyBody) {
  const link = links.find((l) => l.body === body);
  if (!link) throw new Error(`no link for ${body}`);
  return { title: readingsTitle(link), readings: readingsFor(EXACT, facts, link) };
}

describe('the three readings', () => {
  it('reads the selected body in three columns, each threaded to it when it has a reading', async () => {
    const { container } = await render(Readings, props('sun'));
    await expect.element(page.getByRole('heading', { name: 'The Sun, read three ways' })).toBeInTheDocument();
    expect([...container.querySelectorAll('h3')].map((h) => h.textContent)).toEqual(['Human Design', 'Jyotish', 'BaZi']);
    expect(container.querySelectorAll('[data-thread="reading"]')).toHaveLength(3);
    expect(container.querySelector('[lang="zh-Hans"]')?.textContent).toBe('戊子');
  });

  it('threads only the traditions that read the body', async () => {
    const { container } = await render(Readings, props('uranus'));
    expect(container.querySelectorAll('[data-thread="reading"]')).toHaveLength(1);
  });

  it('closes with the body row', async () => {
    const children = createRawSnippet(() => ({ render: () => '<div class="row-slot">bodies</div>' }));
    const { container } = await render(Readings, { ...props('sun'), children });
    expect(container.querySelector('.row-slot')).not.toBeNull();
  });
});

describe('the body row', () => {
  it('offers all thirteen bodies and marks the lit one', async () => {
    const onselect = vi.fn();
    await render(BodyRow, { links, selected: 'sun', onselect });
    await expect.element(page.getByRole('group', { name: 'Touch a body to light it' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Sun', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Moon', exact: true }).click();
    expect(onselect).toHaveBeenCalledWith('moon');
    expect(document.querySelectorAll('button')).toHaveLength(13);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/readings.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/Readings.browser.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write the readings**

`apps/web/src/lib/chart/readings.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { SOLAR_TERMS } from '../../scripts/sky/traditions.ts';
import { conventionChoices } from './conventions.ts';
import type { Fact } from './facts.ts';
import { type BodyLinks, GRAHA_OF } from './links.ts';
import { GRAHA_NAMES, nakshatraName } from './names.ts';
import { theBody } from './sky-view.ts';

export type ReadingPart = { kind: 'text' | 'strong' | 'han' | 'none'; text: string };
export type Reading = { tradition: 'Human Design' | 'Jyotish' | 'BaZi'; parts: ReadingPart[]; cites: string[]; none: boolean };
export type ChartMetas = { humanDesign: string; jyotish: string; bazi: string };

const rev = (x: number): number => ((x % 360) + 360) % 360;
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const valued = (fact: Fact | undefined): fact is Fact & { value: string } => Boolean(fact && fact.value !== null);

/** The solar term whose arrival began the BaZi month: the month-opening terms fall where the Sun reaches 15° + 30°·n. */
export function monthTermOf(sunLon: number): string {
  const term = SOLAR_TERMS[1 + 2 * Math.floor(rev(sunLon - 15) / 30)];
  if (!term) throw new Error(`No solar term at ${sunLon}`);
  return term;
}

export function readingsTitle(link: BodyLinks): string {
  return `${capitalize(theBody(link.body))}, read three ways`;
}

function gateLine(value: string): string {
  const match = /^(\d+)\.(\d+)$/.exec(value);
  return match ? `gate ${match[1]}, line ${match[2]}` : value;
}

function activationParts(fact: Fact | undefined, when: string): ReadingPart[] {
  if (!valued(fact)) return [{ kind: 'none', text: `${when}, the gate depends on your birth time` }];
  return [
    { kind: 'strong', text: gateLine(fact.value) },
    { kind: 'text', text: ` ${when}${fact.variation ? ', the line depending on your birth time' : ''}` },
  ];
}

function humanDesign(facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading {
  const personality = facts.get(`hd.personality.${link.body}`);
  const design = facts.get(`hd.design.${link.body}`);
  const [first, ...rest]: ReadingPart[] = [
    ...activationParts(personality, 'at your birth'),
    { kind: 'text', text: '; ' },
    ...activationParts(design, 'about three months before'),
    { kind: 'text', text: '.' },
  ];
  return {
    tradition: 'Human Design',
    parts: first ? [{ ...first, text: capitalize(first.text) }, ...rest] : rest,
    cites: [personality?.ids[0], design?.ids[0]].filter((id): id is string => id !== undefined),
    none: !valued(personality) && !valued(design),
  };
}

function jyotish(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading {
  const graha = GRAHA_OF[link.body];
  if (!graha) {
    const text =
      link.body === 'earth'
        ? 'Jyotish reads the sky from the Earth, so it has no Earth placement.'
        : `Jyotish reads the Sun, the Moon, five planets and the two nodes. ${capitalize(theBody(link.body))} is not among them.`;
    return { tradition: 'Jyotish', parts: [{ kind: 'none', text }], cites: [], none: true };
  }
  const prefix: ReadingPart[] = graha === 'rahu' || graha === 'ketu' ? [{ kind: 'text', text: `${GRAHA_NAMES[graha]}: ` }] : [];
  const fact = facts.get(`jy.${graha}`);
  if (!valued(fact)) {
    return {
      tradition: 'Jyotish',
      parts: [...prefix, { kind: 'none', text: fact?.variation ?? 'Its sign depends on your birth time.' }],
      cites: [],
      none: true,
    };
  }
  const placement = envelope.jyotish.grahas.find((g) => g.graha === graha);
  const nakshatra = placement?.nakshatra
    ? `${nakshatraName(placement.nakshatra)}${placement.pada === null ? '' : ` pada ${placement.pada}`}`
    : null;
  const d9 = facts.get(`jy.d9.${graha}`)?.value;
  const d10 = facts.get(`jy.d10.${graha}`)?.value;
  const parts: ReadingPart[] = [
    ...prefix,
    { kind: 'strong', text: fact.value },
    { kind: 'text', text: nakshatra ? `, ${nakshatra}.` : '.' },
  ];
  if (fact.variation) parts.push({ kind: 'text', text: ' ' }, { kind: 'none', text: fact.variation });
  if (d9 && d10) parts.push({ kind: 'text', text: ` ${d9} in the D9, ${d10} in the D10.` });
  return { tradition: 'Jyotish', parts, cites: fact.ids.slice(0, 1), none: false };
}

function bazi(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading {
  if (!link.factKeys.bazi.includes('bz.month')) {
    return {
      tradition: 'BaZi',
      parts: [
        {
          kind: 'none',
          text: 'BaZi reads no planets. Its pillars come from the calendar, and only the Sun’s solar terms set one of them.',
        },
      ],
      cites: [],
      none: true,
    };
  }
  const fact = facts.get('bz.month');
  if (!valued(fact)) {
    return {
      tradition: 'BaZi',
      parts: [{ kind: 'none', text: fact?.variation ?? 'The month pillar depends on your birth time.' }],
      cites: [],
      none: true,
    };
  }
  const [han = '', ...pinyin] = fact.value.split(' ');
  const sunLon = envelope.humanDesign.activations.find((a) => a.side === 'personality' && a.body === 'sun')?.lon ?? null;
  const parts: ReadingPart[] = [
    { kind: 'han', text: han },
    { kind: 'text', text: ' ' },
    { kind: 'strong', text: pinyin.join(' ') },
    { kind: 'text', text: ', the month pillar.' },
  ];
  if (sunLon !== null) {
    parts.push({ kind: 'text', text: ` Its month began when the Sun reached the solar term ${monthTermOf(sunLon)}.` });
  }
  return { tradition: 'BaZi', parts, cites: fact.ids.slice(0, 1), none: false };
}

export function readingsFor(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading[] {
  return [humanDesign(facts, link), jyotish(envelope, facts, link), bazi(envelope, facts, link)];
}

/** The quiet line under each chart's title. */
export function chartMetas(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>): ChartMetas {
  const top = ['hd.type', 'hd.authority', 'hd.profile'].map((key) => facts.get(key)?.value ?? null);
  const humanDesign = top.every((value) => value === null)
    ? 'type, authority and profile depend on your birth time'
    : top.map((value) => value ?? 'depends on your birth time').join(' · ');
  const ayanamsa = conventionChoices(envelope).find((choice) => choice.field === 'ayanamsa');
  const ayanamsaLabel = ayanamsa ? ayanamsa.options.find((option) => option.value === ayanamsa.current)?.label : undefined;
  const ayanamsaName = (ayanamsaLabel ?? envelope.conventions.jyotish.ayanamsa).toLowerCase();
  const ascendant = facts.get('jy.ascendant')?.value;
  const jyotishLine = ascendant
    ? `${ascendant.split(' · ')[0]} rising · ${ayanamsaName}`
    : `ascendant needs an exact time · ${ayanamsaName}`;
  const dayMaster = facts.get('bz.day-master')?.value;
  const strength = facts.get('bz.strength')?.value;
  const baziLine = dayMaster ? `day master ${dayMaster}${strength ? ` · ${strength}` : ''}` : '';
  return { humanDesign, jyotish: jyotishLine, bazi: baziLine };
}
```

- [ ] **Step 4: Write the components**

`apps/web/src/components/chart/Readings.svelte`:

```svelte
<script lang="ts">
import type { Snippet } from 'svelte';
import type { Reading } from '../../lib/chart/readings';

type Props = { title: string; readings: readonly Reading[]; children?: Snippet };
let { title, readings, children }: Props = $props();
</script>

<section class="lit" aria-labelledby="lit-title">
  <h2 id="lit-title" class="visually-hidden">{title}</h2>
  <div class="three">
    {#each readings as reading (reading.tradition)}
      <div class="r" data-thread={reading.none ? null : 'reading'}>
        <h3>{reading.tradition}</h3>
        <p>{#each reading.parts as part, i (i)}{#if part.kind === 'strong'}<strong>{part.text}</strong>{:else if part.kind === 'han'}<span class="reading-han" lang="zh-Hans">{part.text}</span>{:else if part.kind === 'none'}<span class="none">{part.text}</span>{:else}{part.text}{/if}{/each}</p>
        {#if reading.cites.length > 0}
          <span class="reading-cite">{reading.cites.map((id) => `⟦${id}⟧`).join(' ')}</span>
        {/if}
      </div>
    {/each}
  </div>
  {@render children?.()}
</section>

<style>
  .lit {
    position: relative;
    z-index: 3;
    margin-top: -2px;
    padding: 0 var(--gutter);
  }

  .three {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: clamp(28px, 3.8vw, 56px);
  }

  .r {
    min-height: 150px;
    padding-top: 16px;
    border-top: 1px solid rgb(255 226 180 / 0.7);
  }

  h3 {
    margin: 0;
    font-family: var(--face-caps);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  p {
    margin: 8px 0 0;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.38;
    color: var(--ink-2);
    text-wrap: pretty;
  }

  strong {
    font-weight: 440;
    color: var(--ink);
  }

  .none {
    font-style: italic;
    color: var(--ink-3);
  }

  .reading-han {
    font-family: var(--face-han);
    font-size: 1.45em;
    font-weight: 500;
    letter-spacing: 0.06em;
    color: var(--arc);
  }

  .reading-cite {
    display: block;
    margin-top: 10px;
    font-size: 15px;
    letter-spacing: 0.01em;
    color: var(--arc-soft);
  }

  @media (max-width: 860px) {
    .three {
      grid-template-columns: 1fr;
      gap: 26px;
    }

    .r {
      min-height: 0;
    }
  }
</style>
```

`apps/web/src/components/chart/BodyRow.svelte`:

```svelte
<script lang="ts">
import type { BodyLinks, SkyBody } from '../../lib/chart/links';
import { selectBody } from './actions';

type Props = { links: readonly BodyLinks[]; selected: SkyBody; onselect: (body: SkyBody) => void };
let { links, selected, onselect }: Props = $props();
</script>

<div class="bodies" role="group" aria-labelledby="bodies-ask">
  <span class="ask" id="bodies-ask">Touch a body to light it</span>
  {#each links as link (link.body)}
    <button class="body" type="button" aria-pressed={link.body === selected} use:selectBody={{ body: link.body, onselect }}>
      {link.label}
    </button>
  {/each}
</div>

<style>
  .bodies {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    padding: 30px 0 10px;
    border-bottom: 1px solid var(--ink-4);
  }

  .ask {
    margin-right: 4px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .body {
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid transparent;
    background: none;
    font: inherit;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-3);
    cursor: pointer;
    transition:
      color 0.25s var(--ease-out),
      border-color 0.25s var(--ease-out);
  }

  .body:hover {
    border-bottom-color: var(--ink-4);
    color: var(--ink);
  }

  .body[aria-pressed='true'] {
    border-bottom-color: var(--arc);
    color: var(--arc);
  }

  @media (max-width: 860px) {
    .bodies {
      flex-wrap: nowrap;
      margin: 0 calc(-1 * var(--gutter));
      padding: 22px var(--gutter) 10px;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .ask,
    .body {
      flex: none;
    }

    .body {
      padding: 10px 0;
    }
  }
</style>
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/readings.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/Readings.browser.test.ts`
Expected: PASS on node, chromium and webkit.

- [ ] **Step 6: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/readings.ts apps/web/src/lib/chart/readings.test.ts apps/web/src/components/chart/Readings.svelte apps/web/src/components/chart/BodyRow.svelte apps/web/src/components/chart/Readings.browser.test.ts
git commit -m "feat(web): three readings of the lit body, and the row of bodies to light" -m "Under the hills the selected body is read three ways, each in plain words with its citation: its Human Design gates at birth and about three months before, its Jyotish sign, nakshatra and divisional signs, and for the Sun the month pillar its solar term began. A tradition that does not read a body says so, and a window chart says what depends on the time instead of guessing. The body row lights any of the thirteen." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 15: The now strip

Spec §4.4: the current maha, antar and pratyantar dasha with their dates, the current luck pillar and this year's pillar; below, the next turning points. All from the engine's timing as of today, computed on every open. Port `nowStrip()` from `chart.js`.

**Files:**
- Create: `apps/web/src/components/chart/NowStrip.svelte`
- Test: `apps/web/src/components/chart/NowStrip.browser.test.ts`

**Interfaces:**
- Consumes: `nowStrip`, `NowLine` (`lib/chart/now.ts`); `meaningFor`; `HanText` (Task 12).
- Produces: `NowStrip.svelte` props `{ strip: { now: NowLine[]; ahead: NowLine[] } | null; working: boolean; children?: Snippet }`. With a strip it lists the lines; while `working` it says so; otherwise it renders `children` (the page's engine-failure block).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/chart/NowStrip.browser.test.ts`:

```ts
import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { nowStrip } from '../../lib/chart/now';
import { TIMING } from '../../lib/chart/testing';
import NowStrip from './NowStrip.svelte';

const strip = nowStrip(TIMING, { timeZone: 'UTC' });

describe('the now strip', () => {
  it('lists where the visitor is now, with dates, and the turning points ahead', async () => {
    const { container } = await render(NowStrip, { strip, working: false });
    await expect.element(page.getByRole('heading', { name: 'Right now' })).toBeVisible();
    await expect.element(page.getByText('Maha dasha', { exact: true })).toBeVisible();
    await expect.element(page.getByText(strip.now[0]?.dates ?? 'missing')).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Turning points ahead' })).toBeVisible();
    expect([...container.querySelectorAll('[lang="zh-Hans"]')].map((n) => n.textContent)).toContain('乙酉');
  });

  it('says it is working while the engine computes', async () => {
    await render(NowStrip, { strip: null, working: true });
    await expect.element(page.getByRole('status')).toHaveTextContent('Working out where you are now…');
  });

  it('shows what the page gives it when the engine failed', async () => {
    const children = createRawSnippet(() => ({ render: () => '<p class="failed-slot">The engine failed.</p>' }));
    const { container } = await render(NowStrip, { strip: null, working: false, children });
    expect(container.querySelector('.failed-slot')).not.toBeNull();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/NowStrip.browser.test.ts`
Expected: FAIL, `./NowStrip.svelte` not found.

- [ ] **Step 3: Write the strip**

`apps/web/src/components/chart/NowStrip.svelte`:

```svelte
<script lang="ts">
import type { Snippet } from 'svelte';
import { meaningFor } from '../../lib/chart/meanings';
import type { NowLine } from '../../lib/chart/now';
import HanText from './HanText.svelte';

type Props = { strip: { now: NowLine[]; ahead: NowLine[] } | null; working: boolean; children?: Snippet };
let { strip, working, children }: Props = $props();

const meaningOf = (line: NowLine): string | null => line.ids.map((id) => meaningFor(id)).find((m) => m !== null) ?? null;
</script>

{#snippet lines(list: NowLine[])}
  <ol class="list">
    {#each list as line (line.key)}
      {@const meaning = meaningOf(line)}
      <li>
        <div class="dates">{line.dates}</div>
        <div class="value"><HanText text={line.value} /></div>
        <div class="label">{line.label}</div>
        {#if meaning}<p class="meaning">{meaning}</p>{/if}
      </li>
    {/each}
  </ol>
{/snippet}

<section class="now-strip" aria-labelledby="now-title">
  <h2 id="now-title" class="headline">Right now</h2>
  {#if strip}
    {@render lines(strip.now)}
    {#if strip.ahead.length > 0}
      <h3 class="ahead-title">Turning points ahead</h3>
      {@render lines(strip.ahead)}
    {/if}
  {:else if working}
    <p class="working" role="status">Working out where you are now…</p>
  {:else}
    {@render children?.()}
  {/if}
</section>

<style>
  .now-strip {
    padding: clamp(72px, 9vw, 128px) var(--gutter) 0;
  }

  .headline {
    margin: 0 0 22px;
    font-size: clamp(32px, 3.4vw, 48px);
    font-weight: 300;
    line-height: 1.02;
  }

  .list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 22px clamp(28px, 3.8vw, 56px);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding-top: 12px;
    border-top: 1px solid var(--ink-4);
  }

  .dates {
    font-family: var(--face-caps);
    font-size: 13px;
    font-weight: 520;
    line-height: 1.4;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--arc-soft);
  }

  .value {
    margin-top: 4px;
    font-size: 21px;
    line-height: 1.3;
  }

  .label {
    font-size: 16px;
    color: var(--ink-3);
  }

  .meaning {
    margin-top: 6px;
    color: var(--ink-2);
  }

  .ahead-title {
    margin: 44px 0 14px;
    font-family: var(--face-caps);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .working {
    font-style: italic;
    color: var(--ink-2);
  }
</style>
```

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/NowStrip.browser.test.ts`
Expected: PASS on chromium and webkit.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/components/chart/NowStrip.svelte apps/web/src/components/chart/NowStrip.browser.test.ts
git commit -m "feat(web): the now strip" -m "Where the visitor is now, worked out as of today on every open: the three dasha levels, the luck pillar and this year's pillar with their dates, then the next turning points. It says when it is still working, and leaves room for the page's message when the engine could not start." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 16: The conventions panel

Spec §4.6: for practitioners, collapsed by default; Jyotish ayanamsa, node and dasha year; Human Design node; BaZi day rollover and luck-pillar start. A change recomputes the chart, is saved with the profile, and marks the conventions line "changed from default". The panel passes each option's own typed value (Task 2), and disables itself while a recompute runs (Review Focus 4).

**Files:**
- Create: `apps/web/src/components/chart/ConventionsPanel.svelte`
- Test: `apps/web/src/components/chart/ConventionsPanel.browser.test.ts`

**Interfaces:**
- Consumes: `conventionChoices`, `conventionDefault`, `ConventionSystem` (Task 2).
- Produces: `ConventionsPanel.svelte` props `{ envelope: ChartEnvelope; busy: boolean; open?: boolean (bindable); onchoose: (system: ConventionSystem, field: string, value: string | number) => void }`. The `details` element has `id="conventions"`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/chart/ConventionsPanel.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT } from '../../lib/chart/testing';
import ConventionsPanel from './ConventionsPanel.svelte';

describe('the conventions panel', () => {
  it('is closed until a practitioner opens it, then lists the six conventions with the current ones chosen', async () => {
    const { container } = await render(ConventionsPanel, { envelope: EXACT, busy: false, onchoose: () => {} });
    const details = container.querySelector('details');
    expect(details?.open).toBe(false);
    await page.getByText('Conventions', { exact: true }).click();
    expect(details?.open).toBe(true);
    expect([...container.querySelectorAll('legend')].map((l) => l.textContent?.trim())).toEqual([
      'Ayanamsa Jyotish',
      'Node Jyotish',
      'Dasha year Jyotish',
      'Node Human Design',
      'Day begins BaZi',
      'Luck pillar start BaZi',
    ]);
    await expect.element(page.getByRole('radio', { name: 'Lahiri default' })).toBeChecked();
  });

  it('hands over the chosen option with its typed value', async () => {
    const onchoose = vi.fn();
    await render(ConventionsPanel, { envelope: EXACT, busy: false, open: true, onchoose });
    await page.getByText('Julian year (365.25 days)').click();
    expect(onchoose).toHaveBeenCalledWith('jyotish', 'dashaYearDays', 365.25);
    expect(typeof onchoose.mock.calls[0]?.[2]).toBe('number');
  });

  it('holds still while it recomputes', async () => {
    const { container } = await render(ConventionsPanel, { envelope: EXACT, busy: true, open: true, onchoose: () => {} });
    expect([...container.querySelectorAll('fieldset')].every((f) => f.disabled)).toBe(true);
    await expect.element(page.getByRole('status')).toHaveTextContent('Recomputing your chart…');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/ConventionsPanel.browser.test.ts`
Expected: FAIL, `./ConventionsPanel.svelte` not found.

- [ ] **Step 3: Write the panel**

`apps/web/src/components/chart/ConventionsPanel.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { type ConventionSystem, conventionChoices, conventionDefault } from '../../lib/chart/conventions';

type Props = {
  envelope: ChartEnvelope;
  busy: boolean;
  open?: boolean;
  onchoose: (system: ConventionSystem, field: string, value: string | number) => void;
};
let { envelope, busy, open = $bindable(false), onchoose }: Props = $props();

const SYSTEM_NAMES: Readonly<Record<ConventionSystem, string>> = {
  jyotish: 'Jyotish',
  humanDesign: 'Human Design',
  bazi: 'BaZi',
};
const choices = $derived(conventionChoices(envelope));
</script>

<details class="conventions" id="conventions" bind:open>
  <summary>
    <h2 class="title">Conventions</h2>
    <span class="meta">for practitioners: change how the charts are computed</span>
  </summary>
  <div class="grid">
    {#each choices as choice (`${choice.system}.${choice.field}`)}
      <fieldset disabled={busy}>
        <legend>{choice.label.replace(/ \(.*\)$/, '')} <small>{SYSTEM_NAMES[choice.system]}</small></legend>
        <div class="options">
          {#each choice.options as option (option.value)}
            <label class="option">
              <input
                class="visually-hidden"
                type="radio"
                name={`${choice.system}-${choice.field}`}
                checked={option.value === choice.current}
                onchange={() => onchoose(choice.system, choice.field, option.value)}
              />
              <span class="word">{option.label}{#if option.value === conventionDefault(choice.system, choice.field)}{' '}<span class="default">default</span>{/if}</span>
            </label>
          {/each}
        </div>
      </fieldset>
    {/each}
  </div>
  {#if busy}<p class="busy" role="status">Recomputing your chart…</p>{/if}
  <p class="note">
    A change recomputes the chart and is saved with this profile. The line under your name then says "changed from
    default".
  </p>
</details>

<style>
  .conventions {
    margin-top: clamp(80px, 11vw, 160px);
    padding-top: 18px;
    border-top: 1px solid var(--ink-4);
  }

  summary {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  .title {
    margin: 0;
    font-size: clamp(30px, 3vw, 40px);
    font-weight: 320;
    line-height: 1.05;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.18em;
  }

  .conventions[open] .title {
    text-decoration-color: var(--arc);
  }

  .meta {
    font-family: var(--face-caps);
    font-size: 14px;
    font-weight: 520;
    letter-spacing: 0.14em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .grid {
    max-width: 980px;
    margin-top: 22px;
  }

  fieldset {
    display: flow-root;
    margin: 0;
    padding: 14px 0;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.12);
  }

  legend {
    float: left;
    width: 14em;
    padding: 0;
    font-size: 17px;
    color: var(--ink-2);
  }

  small {
    display: block;
    font-family: var(--face-caps);
    font-size: 12.5px;
    font-weight: 520;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .options {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 22px;
    margin-left: 15em;
  }

  .option {
    cursor: pointer;
  }

  .word {
    padding: 2px 0;
    border-bottom: 1px solid transparent;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-3);
  }

  .option:hover .word {
    border-bottom-color: var(--ink-4);
    color: var(--ink);
  }

  .option:has(input:checked) .word {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  .option:has(input:focus-visible) .word {
    outline: 1.5px solid var(--arc);
    outline-offset: 3px;
  }

  fieldset:disabled .option {
    cursor: progress;
    opacity: 0.55;
  }

  .default {
    font-family: var(--face-caps);
    font-size: 11.5px;
    font-style: normal;
    letter-spacing: 0.12em;
    color: var(--ink-3);
  }

  .busy {
    margin-top: 14px;
    font-style: italic;
    color: var(--ink-2);
  }

  .note {
    max-width: 60ch;
    margin-top: 18px;
    font-size: 16px;
    color: var(--ink-3);
  }

  @media (max-width: 860px) {
    legend {
      float: none;
      width: auto;
      margin-bottom: 6px;
    }

    .options {
      margin-left: 0;
    }
  }
</style>
```

The radio's accessible name is its label text, including "default" where it applies ("Lahiri default"); the `{' '}` keeps the space Svelte would trim at the start of the `{#if}` block.

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/ConventionsPanel.browser.test.ts`
Expected: PASS on chromium and webkit.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/components/chart/ConventionsPanel.svelte apps/web/src/components/chart/ConventionsPanel.browser.test.ts
git commit -m "feat(web): the conventions panel for practitioners" -m "Closed by default, it offers the engine's switchable conventions as words to choose, each default marked. A choice hands over the option's own typed value, so the dasha year stays a number, and the panel holds still while the chart is recomputed." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 17: The header: navigation, profile switcher and the words under the name

Spec §4.1: the profile name and the confirmation sentence; a profile switcher and "Edit birth details"; one quiet line of conventions, engine version and commit; engine warnings in plain words. Spec §6.1: a window that cannot keep anything says "This window can't keep your chart. Export it to keep a copy." Spec §6.2: "recomputed with engine <version>". The words sit on the sky, so each carries `data-sky-text` and the Darkness Halo (or the day halo by daylight).

**Files:**
- Create: `apps/web/src/components/chart/ChartNav.svelte`, `apps/web/src/components/chart/ProfileSwitcher.svelte`, `apps/web/src/components/chart/ChartWho.svelte`
- Test: `apps/web/src/components/chart/ChartHeader.browser.test.ts`

**Interfaces:**
- Consumes: `displayName`, `Profile` (`lib/storage/profiles.ts`).
- Produces:
  - `ChartNav.svelte` props `{ profile: Profile | null; profiles: readonly Profile[]; keeps: boolean }`.
  - `ProfileSwitcher.svelte` props `{ current: Profile; profiles: readonly Profile[] }` (links to `/chart#<id>`).
  - `ChartWho.svelte` props `{ name: string; birthLine: string; conventionsLong: string; conventionsShort: string; warnings: readonly string[]; recomputed: string | null; notice: string; keeps: boolean; daylight: boolean; onexport: () => void; onconventions: () => void }`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/chart/ChartHeader.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, EXACT_ID, profileOf, WINDOW, WINDOW_ID } from '../../lib/chart/testing';
import ChartNav from './ChartNav.svelte';
import ChartWho from './ChartWho.svelte';
import ProfileSwitcher from './ProfileSwitcher.svelte';

const who = {
  name: 'Tokyo test',
  birthLine: 'Born December 30, 1990 in Tokyo, Japan. 10:49 PM, read as UTC+9 (Japan Standard Time).',
  conventionsLong: 'Lahiri ayanamsa · Jyotish mean node · engine 0.1.1 (unbuilt)',
  conventionsShort: 'default conventions · engine 0.1.1',
  warnings: ['Sex was skipped, so the BaZi luck pillars are left out. They are never assumed.'],
  recomputed: 'Recomputed with engine 0.1.1.',
  notice: '',
  keeps: true,
  daylight: false,
  onexport: () => {},
  onconventions: () => {},
};

describe('the words under the name', () => {
  it('name the profile and say how its time was read, which conventions and engine, and any warning', async () => {
    await render(ChartWho, who);
    await expect.element(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible();
    await expect.element(page.getByText(who.birthLine)).toBeVisible();
    await expect.element(page.getByText(who.warnings[0] ?? '')).toBeVisible();
    await expect.element(page.getByText('Recomputed with engine 0.1.1.')).toBeVisible();
    expect(document.querySelectorAll('[data-sky-text]').length).toBeGreaterThanOrEqual(5);
  });

  it('open the conventions without leaving the chart’s address', async () => {
    const onconventions = vi.fn();
    await render(ChartWho, { ...who, onconventions });
    const before = location.hash;
    await page.getByRole('link', { name: 'change' }).click();
    expect(onconventions).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe(before);
  });

  it("in a window that can't keep anything, say so and offer a copy", async () => {
    const onexport = vi.fn();
    await render(ChartWho, { ...who, keeps: false, onexport });
    await expect.element(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
    await page.getByRole('button', { name: 'Export' }).click();
    expect(onexport).toHaveBeenCalledTimes(1);
  });

  it('wrap a long name instead of running under the sky', async () => {
    await render(ChartWho, { ...who, name: '祖母 in Kyoto, with a label long enough to fill most of a line' });
    const heading = document.querySelector('h1');
    expect(heading ? getComputedStyle(heading).overflowWrap : '').toBe('anywhere');
  });
});

describe('the navigation', () => {
  const profiles = [profileOf(EXACT), profileOf(WINDOW)];

  it('links to editing the birth details and to the profiles, and leaves editing out where nothing is kept', async () => {
    const { container, rerender } = await render(ChartNav, { profile: profiles[0] ?? null, profiles, keeps: true });
    // Phones hide the edit link with CSS (it is in the profiles list there), so read it from the markup.
    expect(container.querySelector('a.edit')?.getAttribute('href')).toBe(`/#edit-${EXACT_ID}`);
    await expect.element(page.getByRole('link', { name: 'Your profiles' })).toHaveAttribute('href', '/profiles');
    await rerender({ keeps: false });
    expect(container.querySelector('a.edit')).toBeNull();
  });

  it('switches between profiles by link, marking the open one', async () => {
    await render(ProfileSwitcher, { current: profileOf(EXACT), profiles });
    const button = page.getByRole('button', { name: 'Profile: Tokyo test' });
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();
    await expect.element(page.getByRole('link', { name: 'Tokyo, time unknown' })).toHaveAttribute('href', `/chart#${WINDOW_ID}`);
    await expect.element(page.getByRole('link', { name: 'Tokyo test' })).toHaveAttribute('aria-current', 'page');
    await userEvent.keyboard('{Escape}');
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    await expect.element(button).toHaveFocus();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/ChartHeader.browser.test.ts`
Expected: FAIL, components not found.

- [ ] **Step 3: Write the navigation and switcher**

`apps/web/src/components/chart/ProfileSwitcher.svelte`:

```svelte
<script lang="ts">
import { displayName, type Profile } from '../../lib/storage/profiles';

type Props = { current: Profile; profiles: readonly Profile[] };
let { current, profiles }: Props = $props();

let open = $state(false);
let button = $state<HTMLButtonElement | null>(null);
let root = $state<HTMLDivElement | null>(null);

function close(returnFocus: boolean): void {
  open = false;
  if (returnFocus) button?.focus();
}

$effect(() => {
  if (!open) return;
  const outside = (event: PointerEvent): void => {
    if (root && event.target instanceof Node && !root.contains(event.target)) close(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') close(true);
  };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('pointerdown', outside);
    document.removeEventListener('keydown', onKey);
  };
});
</script>

<div class="switcher" bind:this={root}>
  <button
    bind:this={button}
    class="switch"
    type="button"
    aria-expanded={open}
    aria-controls="profile-list"
    onclick={() => (open = !open)}
  >
    <span class="visually-hidden">Profile: </span>{displayName(current)}
    <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
      <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.4" />
    </svg>
  </button>
  {#if open}
    <ul id="profile-list" class="list">
      {#each profiles as profile (profile.id)}
        <li>
          <a
            href={`/chart#${profile.id}`}
            aria-current={profile.id === current.id ? 'page' : undefined}
            onclick={() => close(false)}>{displayName(profile)}</a
          >
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .switcher {
    position: relative;
  }

  .switch {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 0 0 2px;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: none;
    font: inherit;
    font-style: italic;
    font-weight: 420;
    color: var(--ink);
    cursor: pointer;
  }

  .switch:hover {
    border-bottom-color: var(--arc);
  }

  .list {
    position: absolute;
    z-index: 6;
    top: calc(100% + 12px);
    right: 0;
    min-width: 14em;
    margin: 0;
    padding: 10px 0 0;
    border-top: 1px solid var(--ink-4);
    list-style: none;
    text-align: right;
  }

  li + li {
    margin-top: 6px;
  }

  a {
    font-style: italic;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
  }

  a:hover {
    text-decoration-color: var(--arc);
  }

  a[aria-current='page'] {
    color: var(--arc);
  }
</style>
```

`apps/web/src/components/chart/ChartNav.svelte`:

```svelte
<script lang="ts">
import type { Profile } from '../../lib/storage/profiles';
import ProfileSwitcher from './ProfileSwitcher.svelte';

type Props = { profile: Profile | null; profiles: readonly Profile[]; keeps: boolean };
let { profile, profiles, keeps }: Props = $props();
</script>

<nav class="chart-top" aria-label="Site">
  <a class="brand" href="/" aria-label="yuhd, home">
    <svg viewBox="0 0 30 38" fill="none" aria-hidden="true">
      <line x1="15" y1="1" x2="15" y2="37" stroke="currentColor" stroke-width="1.4"></line>
      <ellipse cx="15" cy="19" rx="13" ry="6.5" transform="rotate(-18 15 19)" stroke="currentColor" stroke-width="1.4"></ellipse>
      <circle cx="26.2" cy="15" r="2" fill="var(--ember)"></circle>
    </svg>yuhd
  </a>
  <span class="space"></span>
  {#if profile && keeps}<a class="quiet edit" href={`/#edit-${profile.id}`}>Edit birth details</a>{/if}
  <a class="quiet" href="/profiles">Your profiles</a>
  {#if profile}<ProfileSwitcher current={profile} {profiles} />{/if}
</nav>

<style>
  .chart-top {
    position: absolute;
    z-index: 5;
    top: 22px;
    right: var(--gutter);
    left: var(--gutter);
    display: flex;
    align-items: center;
    gap: 26px;
    font-size: 17px;
    color: var(--ink-2);
    text-shadow: var(--halo);
  }

  .brand {
    font-size: 24px;
  }

  .brand svg {
    width: 22px;
    height: 28px;
  }

  .space {
    flex: 1;
  }

  .quiet {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  @media (max-width: 860px) {
    .chart-top {
      gap: 18px;
      font-size: 16px;
    }

    .edit {
      display: none;
    }

    .quiet {
      white-space: nowrap;
    }
  }
</style>
```

- [ ] **Step 4: Write the words under the name**

`apps/web/src/components/chart/ChartWho.svelte`:

```svelte
<script lang="ts">
type Props = {
  name: string;
  birthLine: string;
  conventionsLong: string;
  conventionsShort: string;
  warnings: readonly string[];
  recomputed: string | null;
  notice: string;
  keeps: boolean;
  daylight: boolean;
  onexport: () => void;
  onconventions: () => void;
};
let {
  name,
  birthLine,
  conventionsLong,
  conventionsShort,
  warnings,
  recomputed,
  notice,
  keeps,
  daylight,
  onexport,
  onconventions,
}: Props = $props();

function openConventions(event: MouseEvent): void {
  // The fragment names the profile, so the panel is opened in place instead of following the link.
  event.preventDefault();
  onconventions();
}
</script>

<div class="who" class:day={daylight}>
  <h1 class="name" data-sky-text>{name}</h1>
  {#if birthLine}<p class="birth-line" data-sky-text>{birthLine}</p>{/if}
  {#if conventionsLong}
    <p class="conv" data-sky-text>
      <span class="long">{conventionsLong}</span><span class="short">{conventionsShort}</span> ·
      <a class="quiet" href="#conventions" onclick={openConventions}>change</a>
    </p>
  {/if}
  {#each warnings as warning (warning)}<p class="note" data-sky-text>{warning}</p>{/each}
  {#if recomputed}<p class="note" data-sky-text>{recomputed}</p>{/if}
  {#if !keeps}
    <p class="note" data-sky-text>
      <span>This window can't keep your chart. Export it to keep a copy.</span>
      <button class="quiet" type="button" onclick={onexport}>Export</button>
    </p>
  {/if}
  {#if notice}<p class="note" role="status" data-sky-text>{notice}</p>{/if}
</div>

<style>
  .who {
    position: absolute;
    z-index: 3;
    top: 88px;
    left: var(--gutter);
    max-width: 600px;
    text-shadow: var(--halo);
  }

  .who.day {
    text-shadow: var(--day-halo);
  }

  .name {
    margin: 0;
    font-size: clamp(46px, 5vw, 72px);
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }

  .birth-line {
    margin: 14px 0 0;
    font-size: clamp(18px, 1.4vw, 21px);
    font-style: italic;
    line-height: 1.4;
    color: var(--ink-2);
  }

  .conv {
    margin: 10px 0 0;
    font-family: var(--face-caps);
    font-size: 13.5px;
    font-weight: 520;
    line-height: 1.6;
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .short {
    display: none;
  }

  .note {
    max-width: 46ch;
    margin: 12px 0 0;
    font-size: 16px;
    color: var(--ink-2);
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  @media (max-width: 860px) {
    .who {
      top: 72px;
      right: var(--gutter);
    }

    .birth-line {
      margin-top: 10px;
      font-size: 17px;
    }

    .long {
      display: none;
    }

    .short {
      display: inline;
    }
  }
</style>
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/ChartHeader.browser.test.ts`
Expected: PASS on chromium and webkit.

- [ ] **Step 6: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/components/chart/ChartNav.svelte apps/web/src/components/chart/ProfileSwitcher.svelte apps/web/src/components/chart/ChartWho.svelte apps/web/src/components/chart/ChartHeader.browser.test.ts
git commit -m "feat(web): the chart header: switcher, edit link and the words under the name" -m "The name and how the birth time was read sit on the sky with its halo, then one quiet line of conventions and engine (a short one on phones), the engine's warnings in plain words, a note when a newer engine recomputed the chart, and in a window that cannot keep anything, a way to export it. The switcher moves between profiles by link and closes on Escape." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 18: Threads to the sky, and the sky band

Spec §5.1: hairline threads run from every placement up to its body in the sky. Approved decisions 6 and 7: when scrolled past the sky, a thin band (the Sun's path with every body on it) stays at the top and lit placements thread up to it; pulses travel up the threads. The mockup notes ask Part 2 to part the threads around sky labels (Sky Parts). Port `threads()` and `drawBand()` from `chart.js`.

**Files:**
- Create: `apps/web/src/lib/chart/threads.ts`, `apps/web/src/components/chart/ThreadsLayer.svelte`, `apps/web/src/components/chart/SkyBand.svelte`
- Test: `apps/web/src/lib/chart/threads.test.ts`, `apps/web/src/components/chart/Threads.browser.test.ts`

**Interfaces:**
- Consumes: `Point` (Task 4); `EclipticPositions` (Task 4); `SKY_BODIES`, `SkyBody` (Task 3); `theBody` (Task 4); `textHoles`, `Hole` (Task 13); `selectBody` (Task 9). Reads the page's marks: `[data-thread="reading"]` (Task 14), `[data-lit]` with optional `[data-lit-edge="top"]` (Tasks 9–11), `[data-sky-tag]`, `[data-sky-text]` (Tasks 13, 17).
- Produces:
  - `threads.ts`: `Thread = { from: Point; strong: boolean; d: string }`; `threadPath(from: Point, to: Point, options: { phone: boolean; strong: boolean; firstTop: number | null }): string`.
  - `ThreadsLayer.svelte` props `{ hero: HTMLElement | null; marker: Point | null; bandDot: Point | null; bandShown: boolean; phone: boolean; still: boolean; paused: boolean; redraw: unknown }`. Marks: `svg.chart-threads` over the viewport (sized from `document.documentElement`'s client box, so its `viewBox` matches what it covers), `[data-thread-path]`, `[data-pulse]`, `#thread-parts rect` holes.
  - `SkyBand.svelte` props `{ positions: EclipticPositions | null; selected: SkyBody; shown: boolean; width: number; phone: boolean; onselect: (body: SkyBody) => void; dot?: Point | null (bindable, where band threads end) }`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/chart/threads.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { threadPath } from './threads.ts';

describe('threadPath', () => {
  it('curves from a placement up to the sky', () => {
    expect(threadPath({ x: 100, y: 800 }, { x: 400, y: 300 }, { phone: false, strong: true, firstTop: 700 })).toBe(
      'M100.0 800.0 C100.0 550.0, 400.0 550.0, 400.0 300.0',
    );
  });

  it('on a phone runs a stacked reading up the left of the column first, so it does not cross the readings above', () => {
    const d = threadPath({ x: 20, y: 900 }, { x: 200, y: 300 }, { phone: true, strong: true, firstTop: 700 });
    expect(d.startsWith('M20.0 900.0 Q9.0 900.0 9.0 888.0 L9.0 714.0 Q9.0 700.0 20.0 700.0 C20.0 500.0')).toBe(true);
  });
});
```

`apps/web/src/components/chart/Threads.browser.test.ts`:

```ts
import '../../styles/global.css';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { eclipticPositions, skyRequest } from '../../lib/chart/birth-sky';
import { positionsAt } from '../../lib/chart/testing';
import SkyBand from './SkyBand.svelte';
import ThreadsLayer from './ThreadsLayer.svelte';

function place(html: string): HTMLElement {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  document.body.append(holder);
  return holder;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('the threads', () => {
  it('run from each reading and each lit placement up to the marked body, parting around the words on the sky', async () => {
    const holder = place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px">
        <span data-sky-tag style="position:absolute;top:120px;left:300px">Moon</span>
      </div>
      <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
      <div data-thread="reading" style="position:absolute;top:500px;left:300px;width:200px;height:40px"></div>
      <div data-lit="jy" style="position:absolute;top:600px;left:500px;width:8px;height:8px"></div>`);
    const hero = holder.querySelector<HTMLElement>('#hero');
    const { container } = await render(ThreadsLayer, {
      hero,
      marker: { x: 400, y: 200 },
      bandDot: null,
      bandShown: false,
      phone: false,
      still: false,
      paused: false,
      redraw: 0,
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(3);
    expect(container.querySelectorAll('[data-pulse]')).toHaveLength(2);
    expect(container.querySelectorAll('#thread-parts g rect').length).toBeGreaterThanOrEqual(1);
  });

  it('send no pulses when the page is still', async () => {
    const holder = place(
      '<div id="hero" style="position:absolute;top:0;width:800px;height:400px"></div><div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>',
    );
    const { container } = await render(ThreadsLayer, {
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
      bandDot: null,
      bandShown: false,
      phone: false,
      still: true,
      paused: false,
      redraw: 0,
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(1);
    expect(container.querySelectorAll('[data-pulse]')).toHaveLength(0);
  });
});

describe('the sky band', () => {
  const request = skyRequest('true');
  const positions = eclipticPositions(request, positionsAt('1990-12-30T13:49:32Z', request));

  it('shows every body on the Sun’s path once the sky is scrolled past, the lit one ringed', async () => {
    const onselect = vi.fn();
    const { container, rerender } = await render(SkyBand, {
      positions,
      selected: 'sun',
      shown: false,
      width: 1440,
      phone: false,
      onselect,
    });
    expect(container.querySelector('.band')?.classList.contains('show')).toBe(false);
    await rerender({ shown: true });
    expect(container.querySelector('.band')?.classList.contains('show')).toBe(true);
    expect(container.querySelectorAll('[data-band-body]')).toHaveLength(13);
    expect(container.querySelector('.band-name')?.textContent).toBe('the Sun');
    container.querySelector('[data-band-body="moon"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('moon');
  });
});
```

The test builds its fixture DOM with `innerHTML`; the no-`innerHTML` rule covers app code under `apps/web/src`, not test fixtures. If you prefer, build the same nodes with `document.createElement`.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/threads.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/Threads.browser.test.ts`
Expected: FAIL, modules not found.

- [ ] **Step 3: Write the thread curves**

`apps/web/src/lib/chart/threads.ts`:

```ts
import type { Point } from './sky-view.ts';

export type Thread = { from: Point; strong: boolean; d: string };

const f = (n: number): string => n.toFixed(1);

/** A hairline from a placement up to its body: a soft S-curve, or on a phone, up the column's left edge first. */
export function threadPath(
  from: Point,
  to: Point,
  options: { phone: boolean; strong: boolean; firstTop: number | null },
): string {
  const top = options.firstTop;
  if (options.phone && options.strong && top !== null && from.y > top + 4) {
    const x = from.x - 11;
    const k = Math.max(30, (top - to.y) * 0.5);
    return `M${f(from.x)} ${f(from.y)} Q${f(x)} ${f(from.y)} ${f(x)} ${f(from.y - 12)} L${f(x)} ${f(top + 14)} Q${f(x)} ${f(top)} ${f(from.x)} ${f(top)} C${f(from.x)} ${f(top - k)}, ${f(to.x)} ${f(to.y + k)}, ${f(to.x)} ${f(to.y)}`;
  }
  const k = Math.max(40, (from.y - to.y) * 0.5);
  return `M${f(from.x)} ${f(from.y)} C${f(from.x)} ${f(from.y - k)}, ${f(to.x)} ${f(to.y + k)}, ${f(to.x)} ${f(to.y)}`;
}
```

- [ ] **Step 4: Write the band and the threads layer**

`apps/web/src/components/chart/SkyBand.svelte`:

```svelte
<script lang="ts">
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import { SKY_BODIES, type SkyBody } from '../../lib/chart/links';
import { type Point, theBody } from '../../lib/chart/sky-view';
import { selectBody } from './actions';

type Props = {
  positions: EclipticPositions | null;
  selected: SkyBody;
  shown: boolean;
  width: number;
  phone: boolean;
  onselect: (body: SkyBody) => void;
  dot?: Point | null;
};
let { positions, selected, shown, width, phone, onselect, dot = $bindable(null) }: Props = $props();

const from = $derived(phone ? 120 : 260);
const to = $derived(width - (phone ? 20 : 64));
const dots = $derived(
  SKY_BODIES.flatMap((body) => {
    const p = positions?.[body];
    return p ? [{ body, x: from + (p.lon / 360) * (to - from) }] : [];
  }),
);
const lit = $derived(dots.find((d) => d.body === selected) ?? null);

$effect(() => {
  dot = lit ? { x: lit.x, y: 37 } : null;
});
</script>

<div class="band" class:show={shown} aria-hidden="true">
  <svg class="band-svg" viewBox={`0 0 ${width} 56`}>
    <line x1={from} y1="28" x2={to} y2="28" stroke="#ffe2b4" stroke-opacity="0.4" />
    {#each dots as d (d.body)}
      <circle
        class="dot"
        cx={d.x}
        cy="28"
        r={d.body === selected ? 4 : 2.4}
        fill={d.body === selected ? '#ffe2b4' : 'rgb(241 234 217 / 0.7)'}
        data-band-body={d.body}
        use:selectBody={{ body: d.body, onselect }}
      />
    {/each}
    {#if lit}<circle cx={lit.x} cy="28" r="9" fill="none" stroke="#ffe2b4" stroke-width="1.2" />{/if}
  </svg>
  <span class="band-name">{theBody(selected)}</span>
</div>

<style>
  .band {
    position: fixed;
    z-index: 10;
    top: 0;
    right: 0;
    left: 0;
    height: 56px;
    background: linear-gradient(var(--night-0), rgb(3 5 11 / 0.94) 70%, rgb(3 5 11 / 0));
    transform: translateY(-100%);
    transition: transform 0.5s var(--ease-out);
    pointer-events: none;
  }

  .band.show {
    transform: none;
    pointer-events: auto;
  }

  .band-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .dot {
    cursor: pointer;
  }

  .band-name {
    position: absolute;
    top: 16px;
    left: var(--gutter);
    font-size: 17px;
    font-style: italic;
    color: var(--arc);
    text-shadow: var(--halo);
  }

  @media (prefers-reduced-motion: reduce) {
    .band {
      transition: none;
    }
  }
</style>
```

`apps/web/src/components/chart/ThreadsLayer.svelte`:

```svelte
<script lang="ts">
import { onMount } from 'svelte';
import type { Point } from '../../lib/chart/sky-view';
import { type Hole, textHoles } from '../../lib/chart/text-holes';
import { type Thread, threadPath } from '../../lib/chart/threads';

type Props = {
  hero: HTMLElement | null;
  marker: Point | null;
  bandDot: Point | null;
  bandShown: boolean;
  phone: boolean;
  still: boolean;
  paused: boolean;
  redraw: unknown;
};
let { hero, marker, bandDot, bandShown, phone, still, paused, redraw }: Props = $props();

let svg = $state<SVGSVGElement | null>(null);
let threads = $state.raw<Thread[]>([]);
let holes = $state.raw<Hole[]>([]);
let view = $state.raw({ width: 0, height: 0 });
let frame = 0;

function target(): Point | null {
  const box = hero?.getBoundingClientRect();
  if (box && box.bottom > 60 && marker) return { x: box.left + marker.x, y: box.top + marker.y };
  return bandShown && bandDot ? bandDot : null;
}

function draw(): void {
  frame = 0;
  view = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
  const to = target();
  if (!to) {
    threads = [];
    holes = [];
    return;
  }
  const readings = [...document.querySelectorAll('[data-thread="reading"]')];
  const firstTop = readings[0]?.getBoundingClientRect().top ?? null;
  const sources = [
    ...readings.map((node) => {
      const r = node.getBoundingClientRect();
      return { x: r.left, y: r.top, strong: true };
    }),
    ...[...document.querySelectorAll('[data-lit]')].flatMap((node) => {
      const r = node.getBoundingClientRect();
      if (r.bottom < 60 || r.top > view.height) return [];
      return [{ x: r.left + r.width / 2, y: node.hasAttribute('data-lit-edge') ? r.top : r.top + r.height / 2, strong: false }];
    }),
  ];
  threads = sources
    .filter((s) => s.y >= to.y + 8 && s.y <= view.height + 40)
    .map((s) => ({
      from: { x: s.x, y: s.y },
      strong: s.strong,
      d: threadPath({ x: s.x, y: s.y }, to, { phone, strong: s.strong, firstTop }),
    }));
  holes = textHoles(document.querySelectorAll('[data-sky-tag], [data-sky-text]'));
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(draw);
}

onMount(() => {
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  return () => {
    removeEventListener('scroll', schedule);
    removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
  };
});

$effect(() => {
  void redraw;
  void marker;
  void bandDot;
  void bandShown;
  void hero;
  schedule();
});

$effect(() => {
  if (!svg) return;
  if (paused) svg.pauseAnimations();
  else svg.unpauseAnimations();
});
</script>

<svg bind:this={svg} class="chart-threads" viewBox={`0 0 ${view.width} ${view.height}`} aria-hidden="true">
  <defs>
    <filter id="thread-feather" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
    <mask id="thread-parts" maskUnits="userSpaceOnUse" x="0" y="0" width={view.width} height={view.height}>
      <rect width={view.width} height={view.height} fill="#fff" />
      <g filter="url(#thread-feather)" fill="#000">
        {#each holes as hole, i (i)}<rect x={hole.x} y={hole.y} width={hole.width} height={hole.height} rx="6" />{/each}
      </g>
    </mask>
  </defs>
  <g mask="url(#thread-parts)">
    {#each threads as thread, i (i)}
      <path d={thread.d} fill="none" stroke="#ffe2b4" stroke-opacity={thread.strong ? 0.8 : 0.42} stroke-width="1" data-thread-path />
      <circle cx={thread.from.x} cy={thread.from.y} r="3.2" fill="#ffe2b4" />
      <circle cx={thread.from.x} cy={thread.from.y} r="9" fill="none" stroke="#ffe2b4" stroke-opacity="0.25" />
      {#if !still && thread.strong}
        <circle r="2" fill="#ffe2b4" data-pulse><animateMotion dur="3.6s" repeatCount="indefinite" path={thread.d} /></circle>
      {/if}
    {/each}
  </g>
</svg>

<style>
  .chart-threads {
    position: fixed;
    z-index: 4;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
</style>
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/chart/threads.test.ts && pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/Threads.browser.test.ts`
Expected: PASS on node, chromium and webkit.

- [ ] **Step 6: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/lib/chart/threads.ts apps/web/src/lib/chart/threads.test.ts apps/web/src/components/chart/ThreadsLayer.svelte apps/web/src/components/chart/SkyBand.svelte apps/web/src/components/chart/Threads.browser.test.ts
git commit -m "feat(web): threads from every lit placement to the sky, and the sky band" -m "Hairline threads run from each reading and each lit placement in the charts up to the selected body, parting around the words on the sky instead of running through them, with a pulse traveling up each reading's thread. Once the sky is scrolled past, a thin band of the Sun's path with every body on it stays at the top and the threads end there; on phones a stacked reading's thread climbs its column's edge first." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

> **Controller only, after the stage's last review passes (not part of any task or its commit):** set Stage 2's **Status** to Complete in this plan.

---

## Stage 3: The page

**Goal:** `/chart#<profile-id>` assembled from Stage 2's parts: opens a profile, computes or recomputes its chart, lights one body everywhere, switches vargas and conventions, survives the engine failing, follows other tabs, works in a window that cannot keep anything, and is reachable from the home page and `/profiles`.
**Success Criteria:** the four component tests spec §8 names pass on Chromium and WebKit, with the page's open, recompute, failure, missing and can't-keep tests.
**Tests:** `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart src/components/profiles`.
**Status:** Complete

### Task 19: The /chart page: open, compute, light, fail and try again

Spec §2.3 (one engine client per page, started lazily; a plain message and "Try again" that starts a fresh client), §2.4 and §6.2 (compute on open; recompute a chart from an older engine and say so), §4 and §5 (everything lit by one selected body), §5.3 (still pages settle; animation pauses while hidden), §6.1 (a window that can't keep the chart offers an export), §6.6 (saved charts open offline). The engine's timing and positions wait for the page's `load` event, so the first paint competes with nothing (Task 23 measures it).

**Files:**
- Create: `apps/web/src/components/chart/ChartPage.svelte`, `apps/web/src/components/chart/EngineFailure.svelte`, `apps/web/src/pages/chart.astro`
- Modify: `apps/web/src/styles/global.css`, `apps/web/scripts/precache.ts`
- Test: `apps/web/src/components/chart/ChartPage.browser.test.ts`, `apps/web/scripts/precache.test.ts`

**Interfaces:**
- Consumes: everything in Stages 1 and 2.
- Produces:
  - `ChartPage.svelte` props `{ openStore?: () => Promise<ProfileStore>; engine?: EngineHandle; engineVersion?: string; now?: () => Date; still?: boolean; hash?: () => string; afterLoad?: () => Promise<void>; download?: (name: string, text: string) => void }` (defaults: the device store, the shipped engine, `ENGINE_VERSION`, the clock, `?still` or reduced motion, `location.hash`, the window `load` event, a file download).
  - `EngineFailure.svelte` props `{ title: string; message: string; keeps: boolean; onretry: () => void }` (the page's one Ember action in that state, drawn with the site's own Ember pill, `global.css`'s `.go`).
  - `/chart` in the offline precache; `.island { min-height: 100svh }` in `global.css`.

- [ ] **Step 1: Write the failing page tests**

`apps/web/src/components/chart/ChartPage.browser.test.ts`:

```ts
import '../../styles/global.css';
import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, EXACT_ID, type FakeEngine, fakeEngine, NOW, profileOf, storeWith, WINDOW } from '../../lib/chart/testing';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import ChartPage from './ChartPage.svelte';

const VERSION = EXACT.engine.version;
const chartHeading = (name: string) => page.getByRole('heading', { level: 2, name, exact: true });

async function openPage(
  profile: Profile,
  options: { store?: ProfileStore; engine?: FakeEngine; engineVersion?: string; download?: (name: string, text: string) => void } = {},
) {
  const store = options.store ?? (await storeWith([profile]));
  const engine = options.engine ?? fakeEngine();
  const rendered = await render(ChartPage, {
    openStore: async () => store,
    engine,
    engineVersion: options.engineVersion ?? VERSION,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    afterLoad: async () => {},
    download: options.download ?? (() => {}),
  });
  return { ...rendered, store, engine };
}

describe('the chart page', () => {
  it('opens a chart this engine saved without recomputing it, and works out where the visitor is now', async () => {
    const { engine } = await openPage(profileOf(EXACT));
    await expect.element(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible();
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect.element(page.getByText('Maha dasha', { exact: true })).toBeVisible();
    expect(engine.calls.chart).toEqual([]);
    expect(engine.calls.timing).toEqual([NOW.toISOString()]);
  });

  it('selecting a body lights it in all three charts and the birth sky', async () => {
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect.poll(() => container.querySelector('[data-marker="sun"]')).not.toBeNull();
    expect(container.querySelector('[data-pillar="month"]')?.getAttribute('data-lit')).toBe('bz');

    await page.getByRole('button', { name: 'Moon', exact: true }).click();

    await expect.poll(() => container.querySelector('[data-marker="moon"]')).not.toBeNull();
    expect(container.querySelectorAll('.bodygraph [data-lit]')).toHaveLength(2);
    expect(container.querySelector('[data-graha="moon"] [data-lit="jy"]')).not.toBeNull();
    expect(container.querySelector('[data-fact="jy.moon"]')?.classList.contains('on')).toBe(true);
    expect(container.querySelector('[data-pillar="month"]')?.hasAttribute('data-lit')).toBe(false);
    await expect.element(page.getByRole('heading', { name: 'The Moon, read three ways' })).toBeInTheDocument();
  });

  it('switches the Jyotish chart between D1, D9 and D10', async () => {
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Jyotish')).toBeVisible();
    const moonSign = (): string | null | undefined =>
      container.querySelector('[data-graha="moon"]')?.getAttribute('data-sign');
    expect(moonSign()).toBe('taurus');
    await page.getByRole('button', { name: 'D9' }).click();
    await expect.poll(moonSign).toBe('virgo');
    expect(container.querySelector('[data-fact="jy.d9.moon"]')).not.toBeNull();
    await page.getByRole('button', { name: 'D10' }).click();
    await expect.poll(moonSign).toBe('libra');
    await expect.element(page.getByRole('button', { name: 'D10' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('a convention change recomputes the chart and saves it with the profile', async () => {
    const { store, engine } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await page.getByText('Conventions', { exact: true }).click();
    await page.getByText('Julian year (365.25 days)').click();
    await vi.waitFor(async () =>
      expect((await store.get(EXACT_ID))?.conventions).toEqual({ jyotish: { dashaYearDays: 365.25 } }),
    );
    expect(engine.calls.chart).toEqual([{ jyotish: { dashaYearDays: 365.25 } }]);
    expect((await store.get(EXACT_ID))?.envelope?.conventions.jyotish.dashaYearDays).toBe(365.25);
    await vi.waitFor(() => expect(document.querySelector('.conv')?.textContent).toContain('changed from default'));
  });

  it('window charts show "depends on your birth time"', async () => {
    await openPage(profileOf(WINDOW));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect
      .element(page.getByText('Depends on your birth time: Manifestor (74%) or Projector (26%).'))
      .toBeVisible();
    await expect.element(page.getByText(/^Your birth time is unknown, so the sky is drawn at noon\./)).toBeVisible();
  });

  it('computes a chart the home page saved without one, and keeps it', async () => {
    const { store, engine } = await openPage(profileOf(EXACT, { envelope: null }));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    expect(engine.calls.chart).toHaveLength(1);
    expect((await store.get(EXACT_ID))?.envelope).not.toBeNull();
    expect(page.getByText(/Recomputed with engine/).elements()).toHaveLength(0);
  });

  it('recomputes a chart an older engine made, and says so', async () => {
    await openPage(profileOf({ ...EXACT, engine: { ...EXACT.engine, version: '0.0.9' } }));
    await expect.element(page.getByText(`Recomputed with engine ${VERSION}.`)).toBeVisible();
  });

  it('when the engine fails, says so plainly, keeps the birth details, and tries again with a fresh engine', async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked by the browser'), 2);
    await openPage(profileOf(EXACT, { envelope: null }), { engine });
    await expect.element(page.getByRole('heading', { name: "Your charts couldn't be worked out." })).toBeVisible();
    await expect.element(page.getByText(/^This browser couldn't start the chart engine\./)).toBeVisible();
    await expect.element(page.getByText(/Your birth details are kept on this device\./)).toBeVisible();
    await expect.element(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible();
    expect(document.body.textContent).not.toContain('blocked by the browser');
    await page.getByRole('button', { name: 'Try again' }).click();
    expect(engine.resets).toBe(1);
    await expect.element(chartHeading('Human Design')).toBeVisible();
  });

  it('says plainly when the fragment names a profile this device does not have', async () => {
    await render(ChartPage, {
      openStore: async () => storeWith([]),
      engine: fakeEngine(),
      engineVersion: VERSION,
      now: () => NOW,
      still: true,
      hash: () => '#00000000-0000-4000-8000-0000000000ff',
      afterLoad: async () => {},
    });
    await expect.element(page.getByRole('heading', { name: "We couldn't find that chart on this device." })).toBeVisible();
    await expect.element(page.getByRole('link', { name: 'Read your sky' })).toHaveAttribute('href', '/#yours');
  });

  it("says so in a plain sentence when the browser won't remember a setting, and the chart stays", async () => {
    const store = await storeWith([profileOf(EXACT)], { refuseSettings: true });
    await openPage(profileOf(EXACT), { store });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect.element(page.getByText("This browser didn't let the page remember which chart you opened.")).toBeVisible();
    await page.getByRole('button', { name: 'North Indian' }).click();
    await expect.element(page.getByRole('button', { name: 'North Indian' })).toHaveAttribute('aria-pressed', 'true');
    await expect
      .element(page.getByText("This browser didn't let the page remember that chart style. It lasts until you close the page."))
      .toBeVisible();
  });

  it("in a window that can't keep anything, says so and offers the chart as a file", async () => {
    const download = vi.fn();
    const store = await storeWith([profileOf(EXACT)], { persistent: false });
    await openPage(profileOf(EXACT), { store, download });
    await expect.element(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
    await page.getByRole('button', { name: 'Export' }).click();
    expect(download).toHaveBeenCalledWith('yuhd-2026-12-18.yuhd', expect.stringContaining('"label": "Tokyo test"'));
  });
});
```

Add to `apps/web/scripts/precache.test.ts`, in the first test: `'chart.html'` to the `files` list right after `'profiles.html'`, and `'/chart'` to the expected list right after `'/profiles'`.

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/ChartPage.browser.test.ts && pnpm --filter @yuhd/web exec vitest run --project node scripts/precache.test.ts`
Expected: FAIL: `./ChartPage.svelte` not found; the precache list has no `/chart`.

- [ ] **Step 3: Write the failure block**

`apps/web/src/components/chart/EngineFailure.svelte`:

```svelte
<script lang="ts">
type Props = { title: string; message: string; keeps: boolean; onretry: () => void };
let { title, message, keeps, onretry }: Props = $props();
</script>

<section class="failed" aria-labelledby="failed-title">
  <h2 id="failed-title" class="title">{title}</h2>
  <p class="failed-why" role="alert">
    {message}
    {keeps ? 'Your birth details are kept on this device.' : 'Your birth details are still here for this visit.'}
  </p>
  <button class="go" type="button" onclick={onretry}>
    Try again
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M11 5.5 15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.8" />
    </svg>
  </button>
</section>

<style>
  .failed {
    max-width: 760px;
    padding: 40px var(--gutter) 80px;
  }

  .title {
    margin: 0;
    font-size: clamp(32px, 3.6vw, 48px);
    font-weight: 300;
    line-height: 1.05;
  }

  .failed-why {
    max-width: 52ch;
    margin: 14px 0 26px;
    color: var(--ink-2);
  }
</style>
```

- [ ] **Step 4: Write the page component**

`apps/web/src/components/chart/ChartPage.svelte`:

```svelte
<script lang="ts">
import type { TimingReport } from '@yuhd/engine';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { onMount, tick } from 'svelte';
import { resolveBirth } from '../../lib/birth/resolve';
import { birthSky, type EclipticPositions } from '../../lib/chart/birth-sky';
import { chartTarget } from '../../lib/chart/chart-link';
import { type ChartProfile, changeConventions, openChart, skyPositions, timingNow } from '../../lib/chart/chart-session';
import { type ConventionSystem, conventionsLine, conventionsSummary, withChoice } from '../../lib/chart/conventions';
import { FOLDS } from '../../lib/chart/fact-folds';
import { chartFacts, type FactGroup } from '../../lib/chart/facts';
import { birthLine, recomputedLine, skyLabel, warningLines } from '../../lib/chart/header-text';
import { bodyLinks, type SkyBody } from '../../lib/chart/links';
import { nowStrip } from '../../lib/chart/now';
import { type ChartStyle, type Varga, VARGAS } from '../../lib/chart/rasi-geometry';
import { chartMetas, readingsFor, readingsTitle } from '../../lib/chart/readings';
import { clampPan, type Point, skyLayout } from '../../lib/chart/sky-view';
import { engineFailureMessage } from '../../lib/engine/engine-messages';
import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
import {
  displayName,
  needsRecompute,
  openProfileStore,
  type Profile,
  type ProfileStore,
} from '../../lib/storage/profiles';
import { exportFileName, exportProfiles } from '../../lib/storage/yuhd-file';
import BaziFigure from './BaziFigure.svelte';
import BirthSky from './BirthSky.svelte';
import BodyRow from './BodyRow.svelte';
import Bodygraph from './Bodygraph.svelte';
import ChartNav from './ChartNav.svelte';
import ChartWho from './ChartWho.svelte';
import ConventionsPanel from './ConventionsPanel.svelte';
import EngineFailure from './EngineFailure.svelte';
import FactsList from './FactsList.svelte';
import Gather from './Gather.svelte';
import NowStrip from './NowStrip.svelte';
import RasiChart from './RasiChart.svelte';
import Readings from './Readings.svelte';
import SkyBand from './SkyBand.svelte';
import ThreadsLayer from './ThreadsLayer.svelte';

type Props = {
  openStore?: () => Promise<ProfileStore>;
  engine?: EngineHandle;
  engineVersion?: string;
  now?: () => Date;
  still?: boolean;
  hash?: () => string;
  afterLoad?: () => Promise<void>;
  download?: (name: string, text: string) => void;
};

function saveFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The engine's downloads start after the page has loaded, so they never compete with its first paint. */
function whenLoaded(): Promise<void> {
  if (document.readyState === 'complete') return Promise.resolve();
  return new Promise((resolve) => addEventListener('load', () => resolve(), { once: true }));
}

function prefersStill(): boolean {
  return new URLSearchParams(location.search).has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let {
  openStore = openProfileStore,
  engine = engineHandle(),
  engineVersion = ENGINE_VERSION,
  now = () => new Date(),
  still = prefersStill(),
  hash = () => location.hash,
  afterLoad = whenLoaded,
  download = saveFile,
}: Props = $props();

type Status = 'loading' | 'missing' | 'computing' | 'ready' | 'failed';

let store = $state.raw<ProfileStore | null>(null);
let profiles = $state.raw<Profile[]>([]);
let profile = $state.raw<Profile | null>(null);
let status = $state<Status>('loading');
let failure = $state('');
let recomputed = $state<string | null>(null);
let notice = $state('');
let timing = $state.raw<TimingReport | null>(null);
let positions = $state.raw<EclipticPositions | null>(null);
let nowState = $state<'working' | 'ready' | 'failed'>('working');
let nowFailure = $state('');
let selected = $state<SkyBody>('sun');
let varga = $state<Varga>('d1');
let style = $state<ChartStyle>('south');
let busy = $state(false);
let conventionsOpen = $state(false);
let pan = $state(0);
let view = $state.raw({ width: document.documentElement.clientWidth, height: innerHeight });
let hidden = $state(false);
let marker = $state.raw<Point | null>(null);
let bandDot = $state.raw<Point | null>(null);
let bandShown = $state(false);
let hero = $state<HTMLElement | null>(null);

const keeps = $derived(store?.persistent ?? true);
const envelope = $derived(status === 'ready' ? (profile?.envelope ?? null) : null);
const groups = $derived(envelope ? chartFacts(envelope) : []);
const facts = $derived(new Map(groups.flatMap((group) => group.facts.map((fact) => [fact.key, fact] as const))));
const groupOf = (system: FactGroup['system']): FactGroup | null => groups.find((g) => g.system === system) ?? null;
const humanDesignFacts = $derived(groupOf('human-design'));
const jyotishFacts = $derived(groupOf(varga === 'd1' ? 'jyotish' : varga === 'd9' ? 'jyotish-d9' : 'jyotish-d10'));
const baziFacts = $derived(groupOf('bazi'));
const links = $derived(envelope ? bodyLinks(envelope) : []);
const link = $derived(links.find((l) => l.body === selected) ?? null);
const lit = $derived(new Set(link ? [...link.factKeys.humanDesign, ...link.factKeys.jyotish, ...link.factKeys.bazi] : []));
const sky = $derived(profile ? birthSky(profile.input, status === 'failed' ? null : positions) : null);
const layout = $derived(
  sky && profile
    ? skyLayout(view, {
        lat: profile.input.lat,
        selected: sky.placements[selected] ?? null,
        failed: status === 'failed',
        window: !profile.input.time.known,
        pan,
      })
    : null,
);
const resolved = $derived(profile ? resolveBirth(profile.details, now().getTime()) : null);
const line = $derived(profile && resolved?.status === 'ok' ? birthLine(profile.details, resolved) : '');
const strip = $derived(timing ? nowStrip(timing) : null);
const metas = $derived(envelope ? chartMetas(envelope, facts) : null);

function select(body: SkyBody): void {
  selected = body;
}

function panBy(dx: number): void {
  if (layout) pan = clampPan(pan - dx / layout.scale);
}

async function findProfile(source: ProfileStore): Promise<Profile | null> {
  const target = chartTarget(hash());
  if (target.kind === 'profile') return (await source.get(target.id)) ?? null;
  if (target.kind === 'payload') return null;
  const active = await source.setting('activeProfile');
  return active ? ((await source.get(active)) ?? null) : null;
}

async function remember(source: ProfileStore, found: Profile): Promise<void> {
  try {
    style = (await source.setting('jyotishStyle')) ?? 'south';
    await source.setSetting('activeProfile', found.id);
  } catch (error) {
    console.warn('yuhd: the open profile and the chart style could not be remembered', error);
    notice = "This browser didn't let the page remember which chart you opened.";
  }
}

async function open(): Promise<void> {
  status = 'loading';
  failure = '';
  recomputed = null;
  notice = '';
  timing = null;
  positions = null;
  let source: ProfileStore;
  let found: Profile | null;
  try {
    store ??= await openStore();
    source = store;
    profiles = await source.list();
    found = await findProfile(source);
  } catch (error) {
    console.error('yuhd: the profiles on this device could not be read', error);
    status = 'missing';
    return;
  }
  profile = found;
  if (!found) {
    status = 'missing';
    return;
  }
  await remember(source, found);
  await compute();
}

async function compute(): Promise<void> {
  const current = profile;
  const source = store;
  if (!current || !source) return;
  status = current.envelope && !needsRecompute(current, engineVersion) ? 'ready' : 'computing';
  try {
    const opened = await openChart(current, { engine, store: source, engineVersion });
    if (!opened || profile?.id !== current.id) return;
    profile = opened.profile;
    recomputed = opened.recomputedWith ? recomputedLine(opened.recomputedWith) : null;
    if (!opened.saved) notice = "This browser didn't let the page keep the chart, so it is worked out again next time.";
    status = 'ready';
    void refreshNow(opened.profile, true);
  } catch (error) {
    if (profile?.id !== current.id) return;
    failure = engineFailureMessage(error);
    status = 'failed';
  }
}

/** Timing as of now and the sky's bodies, both from the engine; a stale answer leaves the newer request to finish. */
async function refreshNow(current: ChartProfile, first: boolean): Promise<void> {
  nowState = 'working';
  nowFailure = '';
  if (first) await afterLoad();
  try {
    const [report, placed] = await Promise.all([
      timingNow(engine, current.envelope, now()),
      skyPositions(engine, current.envelope),
    ]);
    if (profile?.id !== current.id) return;
    if (placed) positions = placed;
    if (report) {
      timing = report;
      nowState = 'ready';
    }
  } catch (error) {
    if (profile?.id !== current.id) return;
    nowFailure = engineFailureMessage(error);
    nowState = 'failed';
  }
}

function retry(): void {
  engine.reset();
  void compute();
}

function retryNow(): void {
  const current = profile;
  engine.reset();
  if (current?.envelope) void refreshNow({ ...current, envelope: current.envelope }, false);
}

async function choose(system: ConventionSystem, field: string, value: string | number): Promise<void> {
  const current = profile;
  const source = store;
  if (!current?.envelope || !source || busy) return;
  busy = true;
  notice = '';
  try {
    const changed = await changeConventions(
      { ...current, envelope: current.envelope },
      withChoice(current.conventions, system, field, value),
      { engine, store: source, now },
    );
    if (changed && profile?.id === current.id) {
      profile = changed.profile;
      if (!changed.saved) notice = "This browser didn't let the page keep that change. It lasts until you close the page.";
      void refreshNow(changed.profile, false);
    }
  } catch (error) {
    notice = engineFailureMessage(error);
  } finally {
    busy = false;
  }
}

async function setStyle(next: ChartStyle): Promise<void> {
  style = next;
  try {
    await store?.setSetting('jyotishStyle', next);
  } catch (error) {
    console.warn('yuhd: the chart style could not be remembered', error);
    notice = "This browser didn't let the page remember that chart style. It lasts until you close the page.";
  }
}

function exportProfile(): void {
  if (profile) download(exportFileName(now()), exportProfiles([profile], now()));
}

async function openConventions(): Promise<void> {
  conventionsOpen = true;
  await tick();
  document.getElementById('conventions')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
}

function skipToCharts(event: MouseEvent): void {
  // The fragment names the profile, so the skip link moves focus instead of changing it.
  event.preventDefault();
  const charts = document.getElementById('charts');
  charts?.focus();
  charts?.scrollIntoView({ block: 'start' });
}

onMount(() => {
  hidden = document.hidden;
  let frame = 0;
  const resize = (): void => {
    // The sky is as wide as the page without its scrollbar, as the mockup's frame() measures it; a phone's toolbar
    // changes the height on scroll, so only a new width moves the sky.
    const width = document.documentElement.clientWidth;
    if (width !== view.width) view = { width, height: innerHeight };
  };
  const scroll = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      bandShown = hero ? hero.getBoundingClientRect().bottom < 40 : false;
    });
  };
  const visibility = (): void => {
    hidden = document.hidden;
  };
  addEventListener('resize', resize);
  addEventListener('scroll', scroll, { passive: true });
  document.addEventListener('visibilitychange', visibility);
  void open();
  return () => {
    removeEventListener('resize', resize);
    removeEventListener('scroll', scroll);
    document.removeEventListener('visibilitychange', visibility);
    cancelAnimationFrame(frame);
  };
});
</script>

<a class="skip" href="#charts" onclick={skipToCharts}>Skip to the charts</a>
<div class="chart-page" class:paused={hidden}>
  <ChartNav {profile} {profiles} {keeps} />
  {#if status === 'missing'}
    <main class="missing">
      <h1>We couldn't find that chart on this device.</h1>
      <p>
        It may have been deleted here, or kept in another browser. <a href="/#yours">Read your sky</a> to make one, or
        open <a href="/profiles">your profiles</a>.
      </p>
    </main>
  {:else if profile && sky && layout}
    <SkyBand
      positions={envelope ? positions : null}
      {selected}
      shown={bandShown && envelope !== null}
      width={view.width}
      phone={layout.phone}
      onselect={select}
      bind:dot={bandDot}
    />
    <main>
      <BirthSky
        {sky}
        {layout}
        {envelope}
        {selected}
        failed={status === 'failed'}
        {still}
        label={skyLabel(profile.details, profile.input, sky.daylight)}
        onselect={select}
        onpan={panBy}
        bind:marker
        bind:element={hero}
      >
        <ChartWho
          name={displayName(profile)}
          birthLine={line}
          conventionsLong={envelope ? conventionsLine(envelope, profile.conventions) : ''}
          conventionsShort={envelope ? conventionsSummary(envelope, profile.conventions) : ''}
          warnings={envelope ? warningLines(envelope, profile.details) : []}
          {recomputed}
          {notice}
          {keeps}
          daylight={sky.daylight}
          onexport={exportProfile}
          onconventions={openConventions}
        />
      </BirthSky>
      {#if status === 'failed'}
        <EngineFailure title="Your charts couldn't be worked out." message={failure} {keeps} onretry={retry} />
      {:else if !envelope || !link || !metas}
        <p class="working" role="status">Working out your charts…</p>
      {:else}
        <Readings title={readingsTitle(link)} readings={readingsFor(envelope, facts, link)}>
          <BodyRow {links} {selected} onselect={select} />
        </Readings>
        <NowStrip strip={nowState === 'ready' ? strip : null} working={nowState === 'working'}>
          <EngineFailure
            title="Where you are now couldn't be worked out."
            message={nowFailure}
            {keeps}
            onretry={retryNow}
          />
        </NowStrip>
        <div id="charts" class="charts" tabindex="-1">
          <section class="chart" aria-labelledby="hd-title">
            <div class="chart-head">
              <h2 id="hd-title" class="title">Human Design</h2>
              <p class="meta">{metas.humanDesign}</p>
            </div>
            <div class="chart-body">
              <div class="fig-col">
                <Gather {still} seed={11}>
                  <Bodygraph {envelope} {selected} phone={layout.phone} {still} onselect={select} />
                </Gather>
              </div>
              {#if humanDesignFacts}<FactsList group={humanDesignFacts} folds={FOLDS['human-design']} {lit} />{/if}
            </div>
          </section>
          <section class="chart" aria-labelledby="jy-title">
            <div class="chart-head">
              <h2 id="jy-title" class="title">Jyotish</h2>
              <p class="meta">{metas.jyotish}</p>
            </div>
            <div class="jy-controls">
              <div class="seg" role="group" aria-label="Divisional chart">
                {#each VARGAS as v (v)}
                  <button type="button" aria-pressed={varga === v} onclick={() => (varga = v)}>{v.toUpperCase()}</button>
                {/each}
              </div>
              <div class="seg" role="group" aria-label="Chart style">
                <button type="button" aria-pressed={style === 'south'} onclick={() => setStyle('south')}>South Indian</button>
                <button type="button" aria-pressed={style === 'north'} onclick={() => setStyle('north')}>North Indian</button>
              </div>
            </div>
            <div class="chart-body">
              <div class="fig-col">
                <Gather {still} seed={23}>
                  <RasiChart {envelope} {varga} {style} {selected} phone={layout.phone} {still} onselect={select} />
                </Gather>
              </div>
              {#if jyotishFacts}<FactsList group={jyotishFacts} folds={FOLDS.jyotish} {lit} />{/if}
            </div>
          </section>
          <section class="chart" aria-labelledby="bz-title">
            <div class="chart-head">
              <h2 id="bz-title" class="title">BaZi</h2>
              {#if metas.bazi}<p class="meta">{metas.bazi}</p>{/if}
            </div>
            <div class="chart-body">
              <div class="fig-col">
                <Gather {still} seed={37}>
                  <BaziFigure {envelope} {selected} now={now()} />
                </Gather>
              </div>
              {#if baziFacts}<FactsList group={baziFacts} folds={FOLDS.bazi} {lit} />{/if}
            </div>
          </section>
          <ConventionsPanel {envelope} {busy} bind:open={conventionsOpen} onchoose={choose} />
        </div>
      {/if}
    </main>
    <ThreadsLayer
      {hero}
      {marker}
      {bandDot}
      {bandShown}
      phone={layout.phone}
      {still}
      paused={hidden}
      redraw={`${selected}:${varga}:${style}:${status}:${nowState}`}
    />
  {/if}
</div>

<style>
  .skip {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .skip:focus {
    position: fixed;
    z-index: 30;
    top: 12px;
    left: 12px;
    width: auto;
    height: auto;
    clip-path: none;
    color: var(--arc);
  }

  .chart-page {
    position: relative;
  }

  .missing {
    display: grid;
    gap: 24px;
    max-width: 680px;
    padding: clamp(120px, 14vw, 200px) var(--gutter) clamp(80px, 12vw, 168px);
  }

  .missing h1 {
    font-size: clamp(40px, 5vw, 72px);
    font-weight: 300;
    line-height: 1;
    letter-spacing: -0.015em;
  }

  .missing p {
    max-width: 58ch;
    color: var(--ink-2);
  }

  .working {
    padding: 40px var(--gutter);
    font-style: italic;
    color: var(--ink-2);
  }

  .charts {
    padding: 0 var(--gutter);
  }

  .charts:focus {
    outline: none;
  }

  .chart {
    padding-top: clamp(80px, 11vw, 160px);
  }

  .chart-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 6px 22px;
    padding-top: 18px;
    border-top: 1px solid var(--ink-4);
  }

  .title {
    margin: 0;
    font-size: clamp(36px, 3.8vw, 54px);
    font-weight: 320;
    line-height: 1.02;
    letter-spacing: -0.01em;
  }

  .meta {
    margin: 0;
    font-family: var(--face-caps);
    font-size: 14px;
    font-weight: 520;
    line-height: 1.4;
    letter-spacing: 0.14em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .chart-body {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    gap: clamp(32px, 5vw, 96px);
    align-items: start;
    margin-top: 28px;
  }

  .fig-col {
    position: sticky;
    top: 76px;
  }

  .jy-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 36px;
    margin-top: 20px;
  }

  .seg {
    display: inline-flex;
    gap: 18px;
  }

  .seg button {
    padding: 4px 0;
    border: 0;
    border-bottom: 1px solid transparent;
    background: none;
    font: inherit;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-3);
    cursor: pointer;
  }

  .seg button:hover {
    color: var(--ink);
  }

  .seg button[aria-pressed='true'] {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  @media (max-width: 860px) {
    .chart-body {
      grid-template-columns: 1fr;
    }

    .fig-col {
      position: static;
    }
  }
</style>
```

`.paused` on the page root is what Stage 2's components read as `:global(.paused)` to stop breathing, twinkling and the threads' pulses while the page is hidden; svelte-check does not flag the class directive.

- [ ] **Step 5: Write the page, the island height and the offline entry**

`apps/web/src/pages/chart.astro`:

```astro
---
import ChartPage from '../components/chart/ChartPage.svelte';
import SiteFooter from '../components/SiteFooter.astro';
import Base from '../layouts/Base.astro';
---

<Base
  title="Your charts · yuhd"
  description="Your Human Design, Jyotish and BaZi charts, worked out in this browser from your birth details."
  path="/chart"
  noindex
>
  <div class="island">
    <ChartPage client:only="svelte" />
  </div>
  <SiteFooter />
</Base>
```

Append to `apps/web/src/styles/global.css`:

```css
/* A client-only island fills the first screen, so the footer never paints in view and then jumps (CLS). */
.island {
  min-height: 100svh;
}
```

In `apps/web/scripts/precache.ts`, change `PAGES` to:

```ts
const PAGES: Readonly<Record<string, string>> = {
  'index.html': '/',
  'profiles.html': '/profiles',
  'chart.html': '/chart',
  '404.html': '/404',
};
```

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart && pnpm --filter @yuhd/web exec vitest run --project node scripts/precache.test.ts src/components/chart/chart-classes.test.ts`
Expected: PASS on chromium and webkit; the precache test and the class guard pass.

- [ ] **Step 7: Build, look, lint, check, commit**

Run: `pnpm lint && pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web build`
Expected: 0 lint warnings; check 0/0 (astro check, then svelte-check with `--fail-on-warnings`); build passes; postbuild reports the island's inline hashes and no problems.

Run `pnpm --filter @yuhd/web exec wrangler dev --port 4420 --ip 127.0.0.1`, enter a birth on `/`, confirm, and open `http://localhost:4420/chart#<the id from /profiles>` at 1440 × 900 and 390 × 844 beside `docs/design/3a-chart/chart.html`: the first viewport (sky about two thirds high, name and lines top left, the switcher top right, three readings, the body row), the band and threads on scroll, the three charts with their facts, the now strip, the conventions panel. Check the browser console: no CSP report and no error. Open `?still`: nothing moves. Stop the server.

```bash
git add apps/web/src/components/chart/ChartPage.svelte apps/web/src/components/chart/ChartPage.browser.test.ts apps/web/src/components/chart/EngineFailure.svelte apps/web/src/pages/chart.astro apps/web/src/styles/global.css apps/web/scripts/precache.ts apps/web/scripts/precache.test.ts
git commit -m "feat(web): the chart page, one body lit across the sky and three charts" -m "The page opens a profile from its fragment or the active one, computes a chart the home page saved without one, recomputes one an older engine made and says so, and draws the sky, the three readings, the now strip, the three charts with their facts and the conventions panel, all lit by one selected body. When the engine cannot start it says so plainly, keeps the birth details and tries again with a fresh engine; when the browser will not remember a setting, one plain sentence says so. The engine's downloads wait for the page to load, the page is precached for offline, and the island fills the first screen so nothing jumps." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 20: Profiles on /chart: switching, tabs in step, and the can't-keep window

Spec §4.1 (the profile switcher), §6.7 (a `BroadcastChannel` keeps open tabs in step when a profile is added, renamed or deleted), §6.4 (forget everything returns home), §6.1 (in a window that cannot keep anything, the chart still works for that visit, held in memory). The switcher's links change only the fragment, so the page reopens on `hashchange`. A window that can't keep anything arrives with its birth details in the fragment (Task 6) and holds them in its memory store.

**Files:**
- Modify: `apps/web/src/components/chart/ChartPage.svelte`
- Test: `apps/web/src/components/chart/ChartPage.profiles.browser.test.ts`

**Interfaces:**
- Consumes: `chartTarget`, `profileFromPayload` (Task 6); `announce`, `onProfilesChange` (`lib/storage/device.ts`).
- Produces: `ChartPage.svelte` gains the prop `navigate?: (url: string) => void` (default `location.assign`).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/chart/ChartPage.profiles.browser.test.ts`:

```ts
import '../../styles/global.css';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { chartHref } from '../../lib/chart/chart-link';
import { EXACT, EXACT_ID, fakeEngine, NOW, profileOf, storeWith, WINDOW, WINDOW_ID } from '../../lib/chart/testing';
import { announce } from '../../lib/storage/device';
import type { ProfileStore } from '../../lib/storage/profiles';
import ChartPage from './ChartPage.svelte';

const VERSION = EXACT.engine.version;
const nameHeading = (name: string) => page.getByRole('heading', { level: 1, name });

function renderPage(store: ProfileStore, extra: { hash?: () => string; navigate?: (url: string) => void } = {}) {
  return render(ChartPage, {
    openStore: async () => store,
    engine: fakeEngine(),
    engineVersion: VERSION,
    now: () => NOW,
    still: true,
    afterLoad: async () => {},
    ...extra,
  });
}

afterEach(() => {
  history.replaceState(null, '', location.pathname + location.search);
});

describe('profiles on the chart page', () => {
  it('opens another profile when the switcher changes the fragment', async () => {
    const store = await storeWith([profileOf(EXACT), profileOf(WINDOW)]);
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store);
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    location.hash = `#${WINDOW_ID}`;
    await expect.element(nameHeading('Tokyo, time unknown')).toBeVisible();
  });

  it('follows a rename made in another tab', async () => {
    const store = await storeWith([profileOf(EXACT)]);
    await renderPage(store, { hash: () => `#${EXACT_ID}` });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    await store.put({ ...profileOf(EXACT), label: 'Grandmother', updatedAt: '2026-12-19T00:00:00.000Z' });
    announce({ type: 'profiles-changed' });
    await expect.element(nameHeading('Grandmother')).toBeVisible();
  });

  it('says plainly when another tab deleted the open profile', async () => {
    const store = await storeWith([profileOf(EXACT)]);
    await renderPage(store, { hash: () => `#${EXACT_ID}` });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    await store.remove(EXACT_ID);
    announce({ type: 'profiles-changed' });
    await expect.element(page.getByRole('heading', { name: "We couldn't find that chart on this device." })).toBeVisible();
  });

  it('goes home when another tab forgets everything', async () => {
    const navigate = vi.fn();
    await renderPage(await storeWith([profileOf(EXACT)]), { hash: () => `#${EXACT_ID}`, navigate });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    announce({ type: 'forgotten' });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/#forgotten'));
  });

  it("in a window that can't keep anything, opens the chart its link carried and holds it for the visit", async () => {
    const carried = profileOf(EXACT, { envelope: null, label: 'Carried here' });
    const fragment = chartHref(carried, false, NOW).slice('/chart'.length);
    const store = await storeWith([], { persistent: false });
    await renderPage(store, { hash: () => fragment });
    await expect.element(nameHeading('Carried here')).toBeVisible();
    await expect.element(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible();
    await expect.element(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
    expect(await store.list()).toHaveLength(1);
  });

  it('does not open a carried chart where the device keeps profiles', async () => {
    const fragment = chartHref(profileOf(EXACT, { envelope: null }), false, NOW).slice('/chart'.length);
    await renderPage(await storeWith([]), { hash: () => fragment });
    await expect.element(page.getByRole('heading', { name: "We couldn't find that chart on this device." })).toBeVisible();
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart/ChartPage.profiles.browser.test.ts`
Expected: FAIL: the page ignores `hashchange`, other tabs and carried charts; `navigate` is not a prop.

- [ ] **Step 3: Follow the fragment, other tabs and carried charts**

In `apps/web/src/components/chart/ChartPage.svelte`:

1. Change the imports: `import { chartTarget, profileFromPayload } from '../../lib/chart/chart-link';` and add `import { onProfilesChange } from '../../lib/storage/device';`.

2. Add `navigate?: (url: string) => void;` to `Props`, and `navigate = (url: string) => location.assign(url),` to the destructured props after `download = saveFile,`.

3. After `let hero = $state<HTMLElement | null>(null);`, add:

```ts
/** The profile a can't-keep window's link carried, so reopening the same link does not add it twice. */
let carried: { text: string; profile: Profile } | null = null;
```

4. Replace `findProfile` with:

```ts
async function findProfile(source: ProfileStore): Promise<Profile | null> {
  const target = chartTarget(hash());
  if (target.kind === 'profile') return (await source.get(target.id)) ?? null;
  if (target.kind === 'payload') {
    // Only a window that cannot keep anything uses carried links; elsewhere the profile ID is the way in.
    if (source.persistent) return null;
    const known = carried && carried.text === target.text ? carried.profile : null;
    const made = known ?? profileFromPayload(target.text, now());
    if (!made) return null;
    if (!known) {
      await source.put(made);
      carried = { text: target.text, profile: made };
    }
    return (await source.get(made.id)) ?? made;
  }
  const active = await source.setting('activeProfile');
  return active ? ((await source.get(active)) ?? null) : null;
}
```

5. After `retryNow`, add:

```ts
/** Another tab added, renamed, changed or deleted a profile: catch up without recomputing what is already here. */
async function refreshProfiles(): Promise<void> {
  const source = store;
  const current = profile;
  if (!source) return;
  try {
    profiles = await source.list();
    if (!current) return;
    const fresh = await source.get(current.id);
    if (!fresh) {
      profile = null;
      status = 'missing';
      return;
    }
    if (fresh.updatedAt === current.updatedAt && fresh.label === current.label) return;
    const conventionsChanged = JSON.stringify(fresh.conventions) !== JSON.stringify(current.conventions);
    profile = { ...fresh, envelope: fresh.envelope ?? current.envelope };
    if (conventionsChanged && fresh.envelope) void refreshNow({ ...fresh, envelope: fresh.envelope }, false);
  } catch (error) {
    console.warn('yuhd: another tab changed the profiles and this one could not catch up', error);
    notice = "Another tab changed your profiles, and this page couldn't catch up. Reload to see the change.";
  }
}

function reopen(): void {
  const target = chartTarget(hash());
  if (target.kind === 'active') return;
  if (target.kind === 'profile' && target.id === profile?.id) return;
  selected = 'sun';
  void open();
}
```

6. In `onMount`, after `document.addEventListener('visibilitychange', visibility);`, add:

```ts
  addEventListener('hashchange', reopen);
  const stopListening = onProfilesChange((change) => {
    if (change.type === 'forgotten') navigate('/#forgotten');
    else void refreshProfiles();
  });
```

and in its cleanup, add `removeEventListener('hashchange', reopen);` and `stopListening();`.

- [ ] **Step 4: Run the page tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/chart`
Expected: PASS on chromium and webkit, both page test files.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/components/chart/ChartPage.svelte apps/web/src/components/chart/ChartPage.profiles.browser.test.ts
git commit -m "feat(web): the chart page follows the switcher, other tabs and carried charts" -m "Switching profiles changes only the fragment, so the page reopens on hashchange. Other tabs renaming, changing or deleting the open profile are followed, and forgetting everything sends this tab home. A window that cannot keep anything arrives with its birth details in the fragment and holds them in memory for the visit, while a device that keeps profiles ignores carried links." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 21: "Open my charts" from the home page and from /profiles

Part 1 deferred these to Part 2 (ruling R22): a confirmed birth on the home page and each profile on `/profiles` link to its chart. In a window that can't keep anything, the home page's link carries the birth details (Task 6); `/profiles` in such a window has nothing to link. On `/profiles` a profile may be anyone's, so its link reads "Open charts" with the profile's name for screen readers.

**Files:**
- Modify: `apps/web/src/pages/index.astro`, `apps/web/src/scripts/home.ts`, `apps/web/src/components/profiles/ProfilesPage.svelte`, `apps/web/e2e/home-profiles.spec.ts`
- Test: `apps/web/src/components/profiles/ProfilesPage.browser.test.ts`, `apps/web/e2e/home-profiles.spec.ts`

**Interfaces:**
- Consumes: `chartHref` (Task 6); `displayName` (`lib/storage/profiles.ts`).
- Produces: `[data-charts-link]` in the home page's kept row; `[data-for-you-charts]` in its for-you line; an "Open charts for <name>" link per profile on `/profiles`.

- [ ] **Step 1: Write the failing tests**

Add to the `describe` in `apps/web/src/components/profiles/ProfilesPage.browser.test.ts`:

```ts
  it('links each profile to its charts', async () => {
    const store = await storeWith(['Me']);
    const [profile] = await store.list();
    render(ProfilesPage, base(store));
    await expect
      .element(page.getByRole('link', { name: 'Open charts for Me' }))
      .toHaveAttribute('href', `/chart#${profile?.id}`);
  });
```

In `apps/web/e2e/home-profiles.spec.ts`, change the assertion in "after a reload, the kept-sky line links to the profiles" from `toHaveText(/\. Your profiles$/)` to `toHaveText(/\. Open my charts Your profiles$/)`, and add:

```ts
test('the kept row and the for-you line open the kept profile’s charts', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  const saved = await savedOnDevice(page);
  await expect(page.locator('[data-kept-row]').getByRole('link', { name: 'Open my charts' })).toHaveAttribute(
    'href',
    `/chart#${saved.activeProfile}`,
  );
  await page.reload();
  await expect(page.locator('[data-for-you]').getByRole('link', { name: 'Open my charts' })).toHaveAttribute(
    'href',
    `/chart#${saved.activeProfile}`,
  );
});

test("a window that can't keep anything carries the birth in the chart link", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Storage is off in this window.', 'InvalidStateError');
    };
  });
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.locator('[data-kept-row]').getByRole('link', { name: 'Open my charts' })).toHaveAttribute(
    'href',
    /^\/chart#yuhd=[A-Za-z0-9_-]+$/,
  );
});
```

- [ ] **Step 2: Run the component test to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/profiles`
Expected: FAIL, no "Open charts for Me" link. (The e2e changes run in Step 5.)

- [ ] **Step 3: Link the profiles page**

In `apps/web/src/components/profiles/ProfilesPage.svelte`, in each profile's `<p class="actions">`, add before the "Edit birth details" link:

```svelte
            <a href={`/chart#${profile.id}`}>Open charts<span class="visually-hidden">{' '}for {displayName(profile)}</span></a>
```

- [ ] **Step 4: Link the home page**

In `apps/web/src/pages/index.astro`, in the kept row, add after `<span data-kept-text>Kept on this device.</span>`:

```astro
          <a class="back" href="/chart" data-charts-link>Open my charts</a>
```

and in the for-you line, add before the `data-for-you-profiles` link:

```astro
        <a href="/chart" data-for-you-charts hidden>Open my charts</a>{' '}
```

In `apps/web/src/scripts/home.ts`:

1. Add the import `import { chartHref } from '../lib/chart/chart-link';`.
2. After `const forYouProfiles = must<HTMLAnchorElement>(forYou, '[data-for-you-profiles]');`, add:

```ts
  const chartsLink = must<HTMLAnchorElement>(form, '[data-charts-link]');
  const forYouCharts = must<HTMLAnchorElement>(forYou, '[data-for-you-charts]');
```

3. After `let keptRowId: string | null = null;`, add `let activeProfile: Profile | null = null;`.
4. In `showKept(profile)`, after `keptRowId = profile.id;`, add:

```ts
    activeProfile = profile;
    chartsLink.setAttribute('href', chartHref(profile, keeps));
```

5. In `showActive()`, after `const active = await (await profilesReady).active();`, add `activeProfile = active;`.
6. In the "Forget it" handler's `.then(() => { ... })`, add `activeProfile = null;` next to `keptRowId = null;`.
7. In `writeEvents()`, inside `if (kept && natal) { ... }`, after `forYouProfiles.hidden = !keeps;`, add:

```ts
      forYouCharts.hidden = !keeps || !activeProfile;
      if (activeProfile) forYouCharts.setAttribute('href', chartHref(activeProfile, keeps));
```

The for-you line hides its links in a window that can't keep anything, as Part 1's e2e expects; there the kept row's link carries the birth instead.

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project browser src/components/profiles && pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web exec playwright test e2e/home-profiles.spec.ts e2e/home.spec.ts`
Expected: PASS; the landing page still requests nothing under `/engine/`.

- [ ] **Step 6: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/src/pages/index.astro apps/web/src/scripts/home.ts apps/web/src/components/profiles apps/web/e2e/home-profiles.spec.ts
git commit -m "feat(web): open my charts from the home page and from each profile" -m "A confirmed birth now leads straight to its charts, from the kept row and from the returning visitor's line, and each profile on /profiles links to its own. In a window that cannot keep anything the home page's link carries the birth details in the fragment, since no other page could find them." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

> **Controller only, after the stage's last review passes (not part of any task or its commit):** set Stage 3's **Status** to Complete in this plan.

---

## Stage 4: Gates

**Goal:** spec §8 for the chart page: end to end on phones and desktops, accessibility, Lighthouse with a seeded profile, and smooth motion under a 4× slower CPU; plus Part 1's carried `/profiles` and `/` fixes.
**Success Criteria:** e2e passes in all three projects; axe finds nothing serious on any page, `/profiles` and `/chart` included with a profile in them; Lighthouse holds `/` and `/chart` at performance 0.9 and every page at accessibility 0.95; the frame-time test passes.
**Tests:** `pnpm --filter @yuhd/web e2e`, `pnpm --filter @yuhd/web lighthouse`.
**Status:** Complete

### Task 22: End to end on phones and desktops

Spec §8.1: birth details, confirm, chart, reload, offline, at phone and desktop sizes, against the built site on its own port; keyboard-only runs through the chart page. Spec §8.2: the landing page never loads the engine. Part 1's deferred note: that check listened on the page, so it missed requests a service worker makes; it now listens on the browser context.

**Files:**
- Create: `apps/web/lighthouse/seed-profile.json`, `apps/web/lighthouse/seed-device.ts`, `apps/web/e2e/chart.spec.ts`
- Modify: `apps/web/e2e/helpers.ts`, `apps/web/e2e/home.spec.ts`, `apps/web/e2e/head.spec.ts`

**Interfaces:**
- Consumes: the built site (`apps/web/dist`) served by `wrangler dev` on 4417; `apps/web/src/lib/chart/fixtures/exact.json`.
- Produces:
  - `apps/web/lighthouse/seed-device.ts`, the one seeding module the e2e helpers and Task 23's Lighthouse seed share: `SEED_ID`; `SeedRecord = { id: string } & Record<string, unknown>`; `seedRecord(): SeedRecord` (one synthetic Tokyo profile with its saved chart); `putSeed(record: SeedRecord): Promise<void>` (runs in the page: keeps the record in the site's IndexedDB as the active profile; self-contained, so `evaluate` can send it).
  - `e2e/helpers.ts`: `seedProfile(page: Page): Promise<void>`, and `SEED_ID` re-exported.
  - `apps/web/lighthouse/seed-profile.json`.

- [ ] **Step 1: Write the seed profile**

`apps/web/lighthouse/seed-profile.json` (the fixture chart's birth; the envelope is added from `src/lib/chart/fixtures/exact.json` at seeding time):

```json
{
  "id": "00000000-0000-4000-8000-000000000001",
  "label": "Tokyo test",
  "createdAt": "2026-12-18T00:00:00.000Z",
  "updatedAt": "2026-12-18T00:00:00.000Z",
  "details": {
    "place": {
      "name": "Tokyo",
      "label": "Tokyo, Japan",
      "lat": 35.68,
      "lon": 139.69,
      "timeZone": "Asia/Tokyo",
      "lmtUntil": -2587712400000
    },
    "date": "1990-12-30",
    "time": { "kind": "exact", "time": "22:49" },
    "fold": null
  },
  "sex": "female",
  "input": { "time": { "known": true, "utc": "1990-12-30T13:49:32Z" }, "lat": 35.68, "lon": 139.69, "sex": "female" },
  "conventions": {}
}
```

- [ ] **Step 2: Write the seeding module and the helper**

`apps/web/lighthouse/seed-device.ts` (Playwright imports it from the e2e helpers; Task 23's `seed.cjs` imports it too, with Node stripping its types):

```ts
import { readFileSync } from 'node:fs';

/** The seed profile's ID: `/chart#<SEED_ID>` opens it. */
export const SEED_ID = '00000000-0000-4000-8000-000000000001';

export type SeedRecord = { id: string } & Record<string, unknown>;

/** The synthetic Tokyo profile in seed-profile.json, with the chart this engine computes for it (the exact fixture). */
export function seedRecord(): SeedRecord {
  const profile: unknown = JSON.parse(readFileSync(new URL('./seed-profile.json', import.meta.url), 'utf8'));
  const envelope: unknown = JSON.parse(
    readFileSync(new URL('../src/lib/chart/fixtures/exact.json', import.meta.url), 'utf8'),
  );
  if (typeof profile !== 'object' || profile === null || !('id' in profile) || profile.id !== SEED_ID) {
    throw new Error(`lighthouse/seed-profile.json should hold the profile ${SEED_ID}`);
  }
  return { ...profile, id: SEED_ID, envelope };
}

/**
 * Keeps a record in the site's IndexedDB as the active profile. It runs in the page, sent by Playwright's or
 * puppeteer's `evaluate`, so it uses nothing from this module.
 */
export function putSeed(record: SeedRecord): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('yuhd', 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('profiles', { keyPath: 'id' });
      open.result.createObjectStore('settings');
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction(['profiles', 'settings'], 'readwrite');
      transaction.objectStore('profiles').put(record);
      transaction.objectStore('settings').put(record.id, 'activeProfile');
      transaction.oncomplete = () => {
        open.result.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
```

In `apps/web/e2e/helpers.ts`, add at the top, after the `@playwright/test` import:

```ts
import { putSeed, seedRecord } from '../lighthouse/seed-device';

export { SEED_ID } from '../lighthouse/seed-device';
```

and append:

```ts
/** Keeps the seed profile in the site's IndexedDB, as the active profile, before a test opens a page. */
export async function seedProfile(page: Page): Promise<void> {
  await page.goto('/gone');
  await page.evaluate(putSeed, seedRecord());
}
```

- [ ] **Step 3: Write the chart end-to-end tests**

`apps/web/e2e/chart.spec.ts`:

```ts
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { enterBirth, SEED_ID, savedOnDevice, seedProfile } from './helpers';

const KYOTO = { date: '1990-12-30', time: '22:49', place: 'kyoto', pick: /^Kyoto/, sex: 'female' as const };
const ENGINE = { timeout: 60_000 };
const DESKTOP = 'desktop-chromium';

test('birth details, confirmation, the chart and a reload', async ({ page }) => {
  await enterBirth(page, KYOTO);
  await expect(page.getByText('10:49 PM, read as UTC+9 (Japan Standard Time).')).toBeVisible();
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.locator('[data-kept-row]').getByRole('link', { name: 'Open my charts' }).click();
  const { activeProfile } = await savedOnDevice(page);
  await expect(page).toHaveURL(new RegExp(`/chart#${activeProfile}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'Kyoto, 1990' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText(/^Born December 30, 1990 in Kyoto/)).toBeVisible();
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);

  const moon = page.getByRole('button', { name: 'Moon', exact: true });
  await moon.click();
  await expect(moon).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText(/Recomputed with engine/)).toHaveCount(0);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
});

test('a chart once opened opens again offline', async ({ page, context }, info) => {
  test.skip(info.project.name !== DESKTOP, 'service workers are checked in Chromium');
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible();
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await context.setOffline(false);
});

test("a window that can't keep anything still shows the chart, and offers it as a file", async ({ page }, info) => {
  test.skip(info.project.name !== DESKTOP, 'the storage fallback is the same in every browser');
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Storage is off in this window.', 'InvalidStateError');
    };
  });
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.locator('[data-kept-row]').getByRole('link', { name: 'Open my charts' }).click();
  await expect(page).toHaveURL(/\/chart#yuhd=/);
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await expect(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const file = JSON.parse(readFileSync(await (await downloading).path(), 'utf8'));
  expect(file).toMatchObject({ format: 'yuhd', version: 1, profiles: [{ details: { date: '1990-12-30' } }] });
});

test('the chart page draws under the real headers with no CSP violation', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible(ENGINE);
  await page.getByRole('button', { name: 'Moon', exact: true }).click();
  await page.getByRole('heading', { level: 2, name: 'BaZi', exact: true }).scrollIntoViewIfNeeded();
  await page.getByText('Conventions', { exact: true }).click();
  expect(violations).toEqual([]);
});

test('the keyboard alone lights a body, switches the divisional chart and changes a convention', async ({ page }, info) => {
  test.skip(info.project.name !== DESKTOP, 'keyboard run on desktop');
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible(ENGINE);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the charts' })).toBeFocused();

  const moon = page.getByRole('button', { name: 'Moon', exact: true });
  await moon.focus();
  await expect(moon).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Mercury', exact: true })).toHaveAttribute('aria-pressed', 'true');

  const d9 = page.getByRole('button', { name: 'D9' });
  await d9.focus();
  await page.keyboard.press('Enter');
  await expect(d9).toHaveAttribute('aria-pressed', 'true');

  await page.locator('#conventions summary').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'True Chitra' })).toBeChecked();
  await expect(page.getByText(/changed from default/)).toBeVisible(ENGINE);
});
```

- [ ] **Step 4: Check the landing page at the browser context, and /chart's head**

In `apps/web/e2e/home.spec.ts`, change "the landing page never loads the engine" to listen on the context:

```ts
test('the landing page never loads the engine', async ({ page, context }) => {
  const engine: string[] = [];
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/engine/')) engine.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await enterBirth(page, KYOTO);
  await page.getByRole('button', { name: 'Looks right' }).click();
  await page.waitForLoadState('networkidle');
  expect(engine).toEqual([]);
});
```

In `apps/web/e2e/head.spec.ts`, add `'/chart'` to the list in `for (const path of ['/profiles', '/gone', '/no-such-page', '/engine-check'])`.

- [ ] **Step 5: Run the end-to-end suite**

Run: `pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web e2e`
Expected: every test passes in its projects (desktop-chromium, phone-webkit, phone-chromium); the chart tests wait up to 60 s for the engine on a cold start. Run it three times; a test that fails once in three is a flake to fix, not to retry away. If the offline test's now strip fails while the charts show, the engine files were not cached through the service worker: check that the worker fetches pass the `cacheFirst` route in `sw/sw.js` (the worker is a client of the page's service worker) before changing the test.

- [ ] **Step 6: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/lighthouse/seed-profile.json apps/web/lighthouse/seed-device.ts apps/web/e2e
git commit -m "test(web): the chart page end to end on phones and desktops" -m "From the home form to a confirmed birth, its chart, a reload and offline; a window that cannot keep anything still shows the chart and exports it; the page runs under the real CSP without a violation; the keyboard alone lights bodies, switches the divisional chart and changes a convention. The landing page's no-engine check now listens on the browser context, so a service worker's requests count too." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 23: Lighthouse and accessibility with a seeded profile

Spec §8.1–8.2: axe on every page; Lighthouse (mobile) performance at least 0.9 on `/` and on `/chart` with a seeded profile, accessibility at least 0.95 everywhere. Carried from Part 1's final review: seed a profile before the `/profiles` axe and Lighthouse runs (they scanned an empty list); fix `/profiles` CLS 0.399 (the footer painted, then jumped under the client-only list); fix the heading order on `/` (the readings' `h3` sat directly under the `h1`). Lighthouse clears a page's storage before every run, so the seeded URLs run from their own config with `disableStorageReset` and a puppeteer script that seeds before each URL; `/` keeps its first-visit config.

**Files:**
- Create: `apps/web/lighthouse/seed.cjs`, `apps/web/lighthouserc.seeded.json`
- Modify: `apps/web/lighthouserc.json`, `apps/web/package.json`, `apps/web/scripts/lighthouse.ts`, `apps/web/e2e/a11y.spec.ts`, `apps/web/src/pages/profiles.astro`, `apps/web/src/pages/index.astro`, `apps/web/src/styles/global.css`, `.gitignore`, `.github/workflows/site.yml`, `pnpm-lock.yaml`

**Interfaces:**
- Consumes: `seedRecord`, `putSeed` (`apps/web/lighthouse/seed-device.ts`, Task 22); `SEED_ID`, `seedProfile` (Task 22); `.island` (Task 19).
- Produces: `pnpm --filter @yuhd/web lighthouse` runs both configs; reports in `apps/web/.lighthouseci/` and `apps/web/.lighthouseci-seeded/`.

- [ ] **Step 1: Seed /profiles and /chart before axe**

Replace `apps/web/e2e/a11y.spec.ts` with:

```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { SEED_ID, seedProfile } from './helpers';

async function seriousProblems(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.length} nodes`);
}

for (const path of ['/', '/gone', '/no-such-page', '/engine-check']) {
  test(`no serious accessibility problems on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await seriousProblems(page)).toEqual([]);
  });
}

test('no serious accessibility problems on /profiles with a profile in it', async ({ page }) => {
  await seedProfile(page);
  await page.goto('/profiles');
  await expect(page.getByLabel('Name of Tokyo test')).toBeVisible();
  expect(await seriousProblems(page)).toEqual([]);
});

test('no serious accessibility problems on /chart', async ({ page }) => {
  await seedProfile(page);
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 2, name: 'Human Design', exact: true })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });
  expect(await seriousProblems(page)).toEqual([]);
});
```

- [ ] **Step 2: Fix /profiles CLS and the heading order on /**

In `apps/web/src/pages/profiles.astro`, change `<main>` to `<main class="island">` (Task 19 defined `.island { min-height: 100svh; }`, so the footer starts below the first screen and never jumps in view).

In `apps/web/src/pages/index.astro`, in the hero's `<ol class="readings">`, change each of the three `<h3>…</h3>` to `<h2>…</h2>` (keep their `<span>` subtitles). In `apps/web/src/styles/global.css`, change the selectors `.reading h3` to `.reading h2` and `.reading h3 span` to `.reading h2 span`. Then confirm nothing else targets them:

Run: `grep -rn "reading h3" apps/web/src apps/web/e2e`
Expected: no output.

- [ ] **Step 3: Seed before Lighthouse**

```bash
pnpm --filter @yuhd/web add -D -E puppeteer-core@26.3.0
```

(`@lhci/cli` drives the seed script through `puppeteer-core` from the project and launches the Chrome it finds, as it already does; `puppeteer-core` downloads no browser. 26.3.0 is the version Lighthouse 13.9 already pulls in.)

`apps/web/lighthouse/seed.cjs`:

```js
/**
 * Lighthouse CI runs this before auditing each URL: it keeps one synthetic profile, with the chart this engine
 * computes for it, in the site's IndexedDB, so /profiles and /chart are measured as a returning visitor sees them.
 * The seeding is the e2e tests' own (seed-device.ts, Task 22); Node strips its types on import.
 */
module.exports = async (browser, context) => {
  const { putSeed, seedRecord } = await import('./seed-device.ts');
  const page = await browser.newPage();
  await page.goto(new URL('/gone', context.url).href);
  await page.evaluate(putSeed, seedRecord());
  await page.close();
};
```

`apps/web/lighthouserc.seeded.json`:

```json
{
  "ci": {
    "collect": {
      "startServerCommand": "pnpm exec wrangler dev --port 4419 --ip 127.0.0.1",
      "startServerReadyPattern": "Ready on",
      "url": ["http://localhost:4419/profiles", "http://localhost:4419/chart#00000000-0000-4000-8000-000000000001"],
      "numberOfRuns": 3,
      "puppeteerScript": "./lighthouse/seed.cjs",
      "settings": {
        "throttlingMethod": "devtools",
        "onlyCategories": ["performance", "accessibility"],
        "formFactor": "mobile",
        "screenEmulation": { "mobile": true, "width": 390, "height": 844, "deviceScaleFactor": 3 },
        "disableStorageReset": true
      }
    },
    "assert": {
      "assertMatrix": [
        {
          "matchingUrlPattern": ".*/chart.*",
          "assertions": { "categories:performance": ["error", { "minScore": 0.9 }] }
        },
        { "matchingUrlPattern": ".*", "assertions": { "categories:accessibility": ["error", { "minScore": 0.95 }] } }
      ]
    },
    "upload": { "target": "filesystem", "outputDir": "./.lighthouseci-seeded" }
  }
}
```

In `apps/web/lighthouserc.json`, change `"url"` to `["http://localhost:4419/"]` (`/profiles` moves to the seeded config).

Keep `apps/web/package.json`'s `lighthouse` script as it is (`node scripts/lighthouse.ts`: a one-run calibration reads Lighthouse's CPU benchmark and throttles every machine to the same reference phone, Part 1 ruling R18, added on `main` after this plan was drafted). In `apps/web/scripts/lighthouse.ts`, after the existing `lhci(['autorun', ...])` call, run the seeded config with the same slowdown:

```ts
  lhci(['autorun', '--config=./lighthouserc.seeded.json', `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`]);
```

In `.gitignore`, add `apps/web/.lighthouseci-seeded/` after `apps/web/.lighthouseci/`. In `.github/workflows/site.yml`, in the e2e job's failure upload, add `apps/web/.lighthouseci-seeded` under `apps/web/.lighthouseci`.

- [ ] **Step 4: Run accessibility and Lighthouse**

Run: `pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web exec playwright test e2e/a11y.spec.ts && pnpm --filter @yuhd/web lighthouse`
Expected: axe reports nothing serious or critical on any page; Lighthouse passes both configs: `/` performance ≥ 0.9; `/chart` performance ≥ 0.9; accessibility ≥ 0.95 on `/`, `/profiles` and `/chart`; `/profiles` CLS under 0.1 in its report.

If `/chart` performance is under 0.9, open its report in `apps/web/.lighthouseci-seeded/` and fix the largest contributor, then rerun; never lower the threshold. In this page the usual contributors are: the engine's files starting before `load` (they must wait for `afterLoad`, Task 19); the Han font's subsets requested for text not yet on screen; a long main-thread task building the sky (more than 172 stars, or layout reads inside a loop); the stardust sampling (`figureTargets`) running before the figure is in view. The calibration in `scripts/lighthouse.ts` already applies Part 1's ruling R18 on every machine; a failure that remains is the page's to fix, never the threshold's.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add .gitignore .github/workflows/site.yml apps/web/lighthouse/seed.cjs apps/web/lighthouserc.json apps/web/lighthouserc.seeded.json apps/web/package.json apps/web/scripts/lighthouse.ts apps/web/e2e/a11y.spec.ts apps/web/src/pages/profiles.astro apps/web/src/pages/index.astro apps/web/src/styles/global.css pnpm-lock.yaml
git commit -m "test(web): Lighthouse and axe measure /profiles and /chart with a profile in them" -m "Both pages were measured empty, which says little; a puppeteer script now seeds one synthetic profile with its chart before Lighthouse opens them, from a config that keeps storage between runs, while the landing page keeps its first-visit run. /chart is held to performance 0.9 like the landing page. /profiles no longer shifts its footer on load, and the landing page's headings run in order." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 24: Smooth under a 4× slower CPU

Spec §8.2: chart animation holds a smooth frame rate under 4× CPU slowdown, measured with a performance trace of `/chart`. The test throttles a phone-sized Chromium, records a trace (kept with the test results for DevTools), and measures frame intervals while the stardust gathers, the threads redraw and the page scrolls. Smooth means a median frame at 60 Hz (≤ 17.5 ms) and at most one dropped frame at the 95th percentile (≤ 34 ms).

"4× slower" is measured from the reference desktop, as Part 1's ruling R18 does for Lighthouse: GitHub's runner is already about 2.65× slower than it, so a fixed `rate: 4` there would test a phone ten times slower. The test first times a fixed piece of JavaScript in the page, unthrottled, and throttles by 4 × (reference time ÷ measured time), clamped to [1, 8]; the 17.5 and 34 ms thresholds stay as they are.

**Files:**
- Create: `apps/web/scripts/cpu-calibration.ts`, `apps/web/e2e/chart-motion.spec.ts`
- Modify: whichever chart components the trace shows are slow (Step 4)
- Test: `apps/web/scripts/cpu-calibration.test.ts`

**Interfaces:**
- Consumes: `SEED_ID`, `seedProfile` (Task 22); `PHONE_SLOWDOWN` (`apps/web/scripts/lighthouse.ts`, on `main`).
- Produces:
  - `scripts/cpu-calibration.ts`: `WORKLOAD_ROUNDS = 6_000_000`; `REFERENCE_WORKLOAD_MS` (the workload's median on the reference desktop, recorded at implementation); `timeWorkload(rounds: number): number` (self-contained, for `page.evaluate`; the median of five runs in ms); `throttleRate(measuredMs: number): number` (4 × reference ÷ measured, clamped to [1, 8], two decimals; throws on a time that is not finite and positive).
  - The trace at `apps/web/test-results/<test>/chart-trace.json` on every run.

- [ ] **Step 1: Calibrate the throttle to the machine**

`apps/web/scripts/cpu-calibration.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { REFERENCE_WORKLOAD_MS, throttleRate, timeWorkload } from './cpu-calibration.ts';
import { PHONE_SLOWDOWN } from './lighthouse.ts';

describe('throttleRate', () => {
  it('slows the reference desktop by the phone slowdown', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS)).toBe(PHONE_SLOWDOWN);
  });

  it('slows a runner 2.65 times slower than the reference by 1.51, so both run like the same phone', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS * 2.65)).toBe(1.51);
  });

  it('never speeds up a machine slower than the reference phone', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS * 8)).toBe(1);
  });

  it('caps the slowdown for a machine much faster than the reference', () => {
    expect(throttleRate(REFERENCE_WORKLOAD_MS / 4)).toBe(PHONE_SLOWDOWN * 2);
  });

  it('fails fast when the workload gave no usable time', () => {
    expect(() => throttleRate(Number.NaN)).toThrow(/no usable time/);
  });
});

describe('timeWorkload', () => {
  it('times the work in milliseconds', () => {
    expect(timeWorkload(10_000)).toBeGreaterThanOrEqual(0);
  });
});
```

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/cpu-calibration.test.ts`
Expected: FAIL, `./cpu-calibration.ts` not found.

`apps/web/scripts/cpu-calibration.ts`:

```ts
import { PHONE_SLOWDOWN } from './lighthouse.ts';

/** Rounds of the workload: about 42 ms on the reference desktop, long enough to time and short enough to repeat. */
export const WORKLOAD_ROUNDS = 6_000_000;
/** The workload's median in headless Chromium on the reference desktop (Apple M5 Pro), measured 2026-12-18. */
export const REFERENCE_WORKLOAD_MS = 42;

/**
 * A fixed piece of JavaScript work, run five times; the median time in milliseconds. It is self-contained, so
 * Playwright can send it to the page with `page.evaluate`.
 */
export function timeWorkload(rounds: number): number {
  const times: number[] = [];
  let sink = 0;
  for (let run = 0; run < 5; run += 1) {
    const start = performance.now();
    let x = 0;
    for (let i = 0; i < rounds; i += 1) x = (x + Math.sqrt(i) * Math.sin(i)) % 1000003;
    times.push(performance.now() - start);
    sink += x;
  }
  times.sort((a, b) => a - b);
  // The sum is read, so no engine can drop the loop as dead code.
  return (times[2] ?? Number.NaN) + (sink === Number.POSITIVE_INFINITY ? 1 : 0);
}

/** The CPU throttling rate that makes this machine run like the reference phone (Part 1 ruling R18, for frames). */
export function throttleRate(measuredMs: number): number {
  if (!Number.isFinite(measuredMs) || measuredMs <= 0) {
    throw new Error(`The CPU workload gave no usable time (got ${measuredMs} ms)`);
  }
  const rate = (PHONE_SLOWDOWN * REFERENCE_WORKLOAD_MS) / measuredMs;
  return Math.round(Math.min(PHONE_SLOWDOWN * 2, Math.max(1, rate)) * 100) / 100;
}
```

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/cpu-calibration.test.ts`
Expected: PASS, six tests.

Record the reference time. On the reference desktop (the Apple M5 Pro that `REFERENCE_BENCHMARK` in `scripts/lighthouse.ts` was measured on), time the workload five times in headless Chromium:

```bash
pnpm --filter @yuhd/web exec node --input-type=module -e "
import { chromium } from '@playwright/test';
import { timeWorkload, WORKLOAD_ROUNDS } from './scripts/cpu-calibration.ts';
const browser = await chromium.launch();
const page = await browser.newPage();
const runs = [];
for (let i = 0; i < 5; i += 1) runs.push(await page.evaluate(timeWorkload, WORKLOAD_ROUNDS));
console.log(runs.map((ms) => ms.toFixed(1)).join(' '));
await browser.close();
"
```

Set `REFERENCE_WORKLOAD_MS` to the middle value, rounded to a whole millisecond, and its comment's date to the day you measured. The plan's 42 was measured this way on 2026-12-18 (41.0 to 43.6 ms across runs). On any other machine, keep 42: the constant describes the reference desktop, not the machine at hand.

- [ ] **Step 2: Write the test**

`apps/web/e2e/chart-motion.spec.ts`:

```ts
import { expect, test } from '@playwright/test';
import { REFERENCE_WORKLOAD_MS, throttleRate, timeWorkload, WORKLOAD_ROUNDS } from '../scripts/cpu-calibration';
import { SEED_ID, seedProfile } from './helpers';

/** Spec 8.2: the chart's animation holds a smooth frame rate with the CPU four times slower, measured with a trace. */
test('the chart moves smoothly with the CPU four times slower', async ({ page, browser }, info) => {
  test.skip(info.project.name !== 'phone-chromium', 'CPU throttling and tracing are Chromium-only; a phone is the target');
  test.setTimeout(120_000);
  await seedProfile(page);
  // Four times slower than the reference desktop, whatever this machine is (Part 1 ruling R18).
  const measured = await page.evaluate(timeWorkload, WORKLOAD_ROUNDS);
  const rate = throttleRate(measured);
  info.annotations.push({
    type: 'cpu',
    description: `workload ${measured.toFixed(1)} ms here, ${REFERENCE_WORKLOAD_MS} ms on the reference desktop: throttled ${rate}x`,
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await page.goto(`/chart#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });

  await browser.startTracing(page, { path: info.outputPath('chart-trace.json'), screenshots: false });
  const measuring = page.evaluate(
    (ms) =>
      new Promise<number[]>((resolve) => {
        const frames: number[] = [];
        let last = performance.now();
        const end = last + ms;
        const tick = (now: number): void => {
          frames.push(now - last);
          last = now;
          if (now < end) requestAnimationFrame(tick);
          else resolve(frames);
        };
        requestAnimationFrame(tick);
      }),
    5000,
  );
  await page.getByRole('button', { name: 'Moon', exact: true }).click();
  await page.evaluate(() => {
    document.getElementById('hd-title')?.scrollIntoView({ behavior: 'smooth' });
  });
  const frames = (await measuring).slice(1).sort((a, b) => a - b);
  await browser.stopTracing();

  const at = (q: number): number => frames[Math.min(frames.length - 1, Math.floor(frames.length * q))] ?? Infinity;
  expect(frames.length).toBeGreaterThan(120);
  expect(at(0.5), `median frame ${at(0.5).toFixed(1)} ms`).toBeLessThanOrEqual(17.5);
  expect(at(0.95), `95th-percentile frame ${at(0.95).toFixed(1)} ms`).toBeLessThanOrEqual(34);
});
```

- [ ] **Step 3: Run it**

Run: `pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web exec playwright test e2e/chart-motion.spec.ts --project phone-chromium`
Expected: PASS. Run it three times. The `cpu` annotation in the report says the rate used (4 on the reference desktop).

- [ ] **Step 4: If it fails, fix what the trace shows**

Open `apps/web/test-results/<test>/chart-trace.json` in Chrome DevTools (Performance, Load profile) and fix the longest work in the dropped frames, one change at a time, rerunning the test after each (at most three attempts per cause, then stop and report what was tried). The likely costs, in this page's order of risk:

1. `ThreadsLayer.draw` reads `getBoundingClientRect` for every `[data-lit]`, tag and word on each scroll frame: read once per frame into an array before writing any state, and skip `[data-sky-*]` holes while the hero is off screen (no thread crosses them then).
2. `Gather`'s canvas clears and fills 560 grains per frame: use 320 grains below 700 px (already) and stop drawing grains whose `alpha` rounds to 0.
3. The sky's twinkling stars repaint the SVG: twinkle only stars brighter than magnitude 1.5.
4. `figureTargets` samples every 6 px of every path in one task: sample every 10 px on phones.

Keep `?still` and reduced motion unaffected. The rate is already calibrated to the machine (Step 1), so a failure on GitHub's runner is the page's to fix as well; never loosen 17.5 or 34 ms, and never change `REFERENCE_WORKLOAD_MS` to make a run pass.

- [ ] **Step 5: Lint, check, commit**

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/scripts/cpu-calibration.ts apps/web/scripts/cpu-calibration.test.ts apps/web/e2e/chart-motion.spec.ts apps/web/src/components/chart
git commit -m "test(web): the chart moves smoothly with the CPU four times slower" -m "Spec 8.2 asks for a smooth frame rate under a 4x slowdown, measured with a trace. A phone-sized Chromium is throttled to four times slower than the reference desktop, calibrated to the machine with a timed workload as the Lighthouse runs are, while the stardust gathers, the threads redraw and the page scrolls; the median frame must stay at 60 Hz and the 95th percentile within one dropped frame, and the trace is kept with the results for DevTools." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

If Step 4 changed components, say which and why in the commit body.

> **Controller only, after the stage's last review passes (not part of any task or its commit):** set Stage 4's **Status** to Complete in this plan.

---

## Stage 5: Finish

**Goal:** spec §5.4 step 3 and §9 milestone 7: the built page reviewed against the approved mockups and `DESIGN.md`, the design system updated from what shipped, and the maintainer's approval.
**Success Criteria:** the finish reviewer returns `disposition: ship`; `DESIGN.md` records Cool Starlight and the chart page's components; the sidecar is refreshed; the maintainer approves.
**Tests:** every gate of Stage 4 still passes after the finish fixes.
**Status:** Complete

### Task 25: Finish review against the mockups and DESIGN.md (controller task)

Not dispatched to an implementer as one unit: the controller runs the Impeccable finish workflow, dispatching the `impeccable-finish-reviewer` agent and, for its fixes, implementer subagents, as Part 1's Task 25 ran the mockups.

**Files:**
- Create: `apps/web/e2e/capture.spec.ts` (skipped unless `CAPTURE=1`)
- Modify: whatever the review's material fixes name

- [ ] **Step 1: Write the capture spec**

`apps/web/e2e/capture.spec.ts`:

```ts
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { SEED_ID, seedProfile } from './helpers';

const REVIEW = new URL('../../../.impeccable/review/', import.meta.url);

/** Captures for the Impeccable finish review: run with CAPTURE=1 on desktop-chromium and phone-chromium. */
test('finish-review captures of the chart page, settled', async ({ page }, info) => {
  test.skip(!process.env['CAPTURE'], 'set CAPTURE=1 to write the finish-review captures');
  test.skip(!['desktop-chromium', 'phone-chromium'].includes(info.project.name), 'one desktop and one phone');
  mkdirSync(fileURLToPath(REVIEW), { recursive: true });
  await seedProfile(page);
  await page.goto(`/chart?still#${SEED_ID}`);
  await expect(page.getByText('Maha dasha', { exact: true })).toBeVisible({ timeout: 60_000 });
  const name = info.project.name === 'desktop-chromium' ? 'desktop' : 'mobile';
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, REVIEW)), fullPage: true });
  await page.screenshot({ path: fileURLToPath(new URL(`${name}-first-viewport.png`, REVIEW)) });
});
```

Run: `pnpm --filter @yuhd/web build && CAPTURE=1 pnpm --filter @yuhd/web exec playwright test e2e/capture.spec.ts --project desktop-chromium --project phone-chromium`
Expected: `.impeccable/review/desktop.png`, `desktop-first-viewport.png`, `mobile.png`, `mobile-first-viewport.png` exist and show the settled chart page (open each and check: no blank regions, the sky at the top, the three charts below). `.impeccable/` is git-excluded; the captures are not committed.

Commit the spec:

```bash
pnpm lint && pnpm --filter @yuhd/web check
git add apps/web/e2e/capture.spec.ts
git commit -m "test(web): captures for the chart page's finish review" -m "The Impeccable finish review needs desktop and phone captures of the settled page; this writes them on demand from a seeded profile and is skipped in normal runs." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 2: Dispatch the finish reviewer**

First run the text-binding check from Global Constraints:

Run: `grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'`
Expected: no output. Anything it prints is a material fix before the review.

Then dispatch the `impeccable-finish-reviewer` agent with this packet:

- The request: "Finish review of the /chart page of yuhd phase 3a (spec `docs/superpowers/specs/2026-12-18-yuhd-site-3a-design.md` §4 and §5; plan `docs/superpowers/plans/2026-12-18-yuhd-site-3a-part-2.md`, Stages 2 and 3)."
- The confirmed user answers: the eight approved decisions in `docs/design/3a-chart/README.md`, quoted in full, and its "Notes for Part 2".
- Artifact paths: `apps/web/src/pages/chart.astro`, `apps/web/src/components/chart/*.svelte`, `apps/web/src/styles/global.css`.
- Screenshots: `.impeccable/review/desktop.png` and `.impeccable/review/mobile.png` (required), with the two `-first-viewport.png` captures as named extras.
- The direction contract: `apps/web/.impeccable/surfaces/src-pages-chart-astro.md` (THESIS, OWN-WORLD, STORY, FIRST VIEWPORT, FORM).
- `PRODUCT.md`, `DESIGN.md`, and `.claude/skills/impeccable/reference/craft-floor.md`.
- The approved comp: `docs/design/3a-chart/chart.html` (with `chart.css`, `chart.js`, `data.js`), and its captures under `.impeccable/review/comp/`. This is a code-led build from an approved HTML comp: say so, and that no image generation is available.
- Hook findings: the Impeccable hook output from this build if it ran; otherwise one line saying no detector ran.
- What changed from the comp on purpose, each with its reason: gates at conventional positions and stardust gathering (README notes for Part 2); threads parting around labels (README notes); a center that depends on the time drawn dashed (spec §4.3, "nothing is guessed"); the cross named with its angle (Task 3); the switcher as links (Task 17); the failure message inside the now strip when only timing fails (this plan's resolution, Task 19).

- [ ] **Step 3: Apply the material fixes**

Read the disposition line. `ship`: go to Task 26. `recapture`: fix the captures (Step 1) and dispatch again. `fix` or `rebuild`: turn `material_fixes` into one fix brief per component (most material first), dispatch an implementer subagent per brief (each runs the component's browser tests, `pnpm lint`, `pnpm --filter @yuhd/web check`, and commits with a body that names the review finding), then rerun `pnpm --filter @yuhd/web e2e` and `pnpm --filter @yuhd/web lighthouse`, recapture (Step 1) and dispatch the reviewer again with the new captures. After three review rounds without `ship`, stop and bring the maintainer the reviewer's last report and what each round changed.

- [ ] **Step 4: Review the motion**

Record a short screencast of the page settling and of a body being selected (Chrome DevTools MCP `screencast_start`/`screencast_stop` against `wrangler dev --port 4420`, or Playwright's `recordVideo`) into `.impeccable/review/motion/`, and dispatch the `impeccable-motion-reviewer` agent with it, the direction contract, approved decision 7, and `?still` captures. Apply its material fixes as in Step 3.

### Task 26: DESIGN.md gains Cool Starlight and the chart page

Approved decision 2 names Cool Starlight (#cdd8ff) a new token for `DESIGN.md`; the chart page adds components the design system must describe so later surfaces (3b's readings) inherit them. Write from what shipped after Task 25's fixes: where a value below differs from the built CSS, write the built value.

**Files:**
- Modify: `DESIGN.md`

- [ ] **Step 1: Add the token**

In the YAML front matter's `colors`, after `arc-light-soft`, add:

```yaml
  cool-starlight: "#cdd8ff"
  cool-starlight-soft: "rgb(205 216 255 / 0.7)"
```

In "## Colors", under "### Secondary", after the Arc Light Soft bullet, add:

```markdown
- **Cool Starlight** (#cdd8ff): Human Design's design side only, the body's place about three months before birth: its gate dots and lit half-channels in the bodygraph, its activation values, the "design" caption, and a lit design fact. **Cool Starlight Soft** (0.7 alpha) for unlit design values and the caption.
```

Under "### Named Rules", add:

```markdown
**The Two Lights Rule.** Human Design reads two moments, so it takes two lights: personality (at birth) in Arc Light, design (about three months before) in Cool Starlight. Cool Starlight marks nothing else on any page.
```

- [ ] **Step 2: Describe the chart page**

In "## Overview", after the paragraph that ends "a gold zodiac wheel on a decorative starfield promising a cosmic blueprint.", add:

```markdown
The chart page (`/chart`) opens under the sky at the visitor's birth, drawn from the engine's positions in the same language: the selected body (the Sun at first) is ringed and breathing, and three short readings of it, one per tradition, are threaded up to it from under the hills. Below, the three charts are drawn as light, each beside its facts list, and selecting any body lights it in the sky, in all three charts and in their facts at once.
```

Under "## Components", add these sections after "### Pillars":

```markdown
### Birth Sky

The home page's sky at the birth moment, as SVG: night gradient (or the daytime blue, with only the Sun and the Moon), stars by magnitude and color with the brightest twinkling, the arc of the Sun's path at 0.55 (0.7 by day) and a 0.2 meridian, both parting around every word and tag, four painted ridges and a far town. About three quarters of a phone's height (the sky centers on the selected body when it is up, and drags sideways to look around), 78% of a desktop's. The selected body takes a 1.4px Arc Light ring (22px around the Moon on a desktop, 18px on a phone; 9px otherwise) over a breathing glow; below the hills or out of view it is marked on the horizon with a sky tag saying so ("the Sun, below the hills", "Earth, under your feet"). No other name sits on the hills: a star or body whose tag would reach below the far ridge (60px over the horizon) drops its subline, then its tag. The horizon mark is the one exception: on a desktop it sits at the horizon with its subline; on a phone just above the ridges, without it. A failed engine leaves the stars and draws no bodies.

### Three Readings and the Body Row

Under the hills, three columns read the selected body: Label Caps tradition name, a Reading-type sentence in Ink 2 with its values in Starlight Ink, Han in Arc Light at 1.45em, and the citation in Arc Light Soft. Each column opens with a 0.7 Arc Light top rule; a column with a reading threads to the body, and a tradition that does not read the body says so in italic Ink 3 and has no thread. The body row, "Touch a body to light it" in italic Ink 2, lists the thirteen bodies as italic 18px words in Ink 3; the lit one turns Arc Light over a 1px Arc Light rule. On phones the row scrolls sideways.

### Sky Band

Once the sky is scrolled past, a 56px band slides down from the top: the Sun's path as a 0.4 Arc Light line with every body on it by longitude (2.4px Ink dots; the lit body a 4px Arc Light dot in a 9px ring), its name italic 17px Arc Light at the left. Lit placements thread up to it.

### Chart Threads

One 1px Arc Light curve from each reading's top-left corner (0.8) and from each lit placement in the charts (0.42) up to the selected body, or to its dot in the band; a 3.2px foot dot in a 9px 0.25 ring, and a 2px pulse traveling each reading's thread over 3.6s. Threads part around every word on the sky. On phones a stacked reading's thread climbs its column's left edge before curving up.

### Bodygraph

Nine hairline centers (0.38 ink) on the ground color; a defined center glows faintly from within (Arc Light 0.26 to 0.04) with a 0.85 Arc Light edge; a center that depends on the birth time is dashed. All 36 channels as 0.16 ink hairlines; an activated gate lights its half of a channel at 0.55, both halves of a defined channel at 0.95 with a soft 4px glow, in Arc Light for personality and Cool Starlight for design. Gates sit where bodygraphs conventionally draw them. On desktop the 13 activations run down both sides, design left and personality right; on phones only the lit gates are named, at 17px.

### Rasi Chart

The South Indian square of fine 0.34 ink sign cells with meta-caps sign names, the nakshatra ring as 27 ticks on the border with the selected graha's (or the Moon's) nakshatra traced in 2px Arc Light, and the ascendant marked by a vertical Arc Light line and "asc" in its cell; the North Indian diamond counts houses from the ascendant. Each graha is a star in its color and size with an italic name; the selected one is ringed in Arc Light and its cell washed at 0.12. Changing D1, D9 or D10 moves each graha to its new cell over 0.6s.

### BaZi Figure

The four Pillars (above), with hidden stems as faint points under each, and the month pillar lit (Arc Light border, 0.1 wash, a soft glow) while the Sun is selected. Under them, the element balance as five lights sized by weight (an empty dashed ring for a missing element, "favorable" in meta caps under one), and the luck pillars on a hairline timeline with the current one in Arc Light and a "now" dot.

### Facts List

Beside each chart, its text equivalent: rows opened by a 0.12 ink hairline, a 9.5em label column in Ink 3, the value in 19px Starlight Ink, its detail in Ink 2, the sensitivity sentence in italic Ink 3, and what depends on the birth time in italic Ink 2. Each row carries its citation in Arc Light Soft and a quiet "What is this?" that opens one plain line. A lit row takes a faint Arc Light wash from the left and its label and value turn Arc Light (Cool Starlight for design). Centers and channels, the 26 activations, clashes and the luck pillars fold under a Label Caps summary with an italic "show" / "hide".

### Now Strip

"Right now" at Headline size, then the dasha levels, the luck pillar and this year's pillar as Event-style entries: a hairline, the dates in meta caps Arc Light Soft, the value at 21px, its label in Ink 3; "Turning points ahead" in Label Caps over the next four.

### Conventions Panel

A closed `details` titled "Conventions" (underlined, Arc Light once open) with a meta-caps "for practitioners" line. Each convention is a row: its name over its tradition in meta caps, then its options as italic words, the chosen one in Starlight Ink over an Arc Light rule, the default marked "default". While the chart recomputes the options fade to 0.55 and a status line says so.

### Stardust Gathering

On first view each chart figure gathers from the birth mark's stardust: up to 560 grains (320 under 700px) fall from above along the same paths and timing as the birth sigil (2600ms) and settle on the figure's lines as it fades in. Reduced motion or `?still` show the figure at once.

### Engine Failure

When the engine cannot start: a Headline-weight title, one plain sentence of what happened and that the birth details are kept, and the page's only Ember pill (the site's own `.go`), "Try again".
```

In "## Do's and Don'ts", under "### Don't:", add:

```markdown
- **Don't** use Cool Starlight for anything but Human Design's design side.
```

- [ ] **Step 3: Check every value against the build, then commit**

For each value written above, find it in `apps/web/src/components/chart/*.svelte` or `apps/web/src/styles/global.css` and correct the text where Task 25's fixes changed it.

```bash
git add DESIGN.md
git commit -m "docs: DESIGN.md gains Cool Starlight and the chart page's components" -m "The approved mockups named Cool Starlight for Human Design's design side, and the chart page added the birth sky, the readings and body row, the sky band and threads, three charts drawn as light, facts lists, the now strip, the conventions panel, the stardust gathering and the failure state. Written from the shipped styles, so later surfaces inherit what was built." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 27: Refresh the Impeccable sidecar (controller task)

- [ ] **Step 1: Dispatch the documenter**

Dispatch the `impeccable-documenter` agent with: the project root; the artifact paths (`apps/web/src/pages/chart.astro`, `apps/web/src/components/chart/*.svelte`, `apps/web/src/styles/global.css`, and the home page's `apps/web/src/pages/index.astro` for the existing system); the direction contract (`apps/web/.impeccable/surfaces/src-pages-chart-astro.md`); `PRODUCT.md`; `.claude/skills/impeccable/reference/document.md`; the boundary (the repository root, where `DESIGN.md` lives); and the choice for the existing `DESIGN.md`: **merge** (Task 26 has just written the chart page's part; the sidecar `.impeccable/design.json` must catch up with it).

- [ ] **Step 2: Check and commit what it changed**

Run: `node -e "const d=require('./.impeccable/design.json'); console.log(JSON.stringify(d).includes('cdd8ff'))"`
Expected: `true`. `.impeccable/` is git-excluded; the sidecar is not committed. If the documenter also edited `DESIGN.md`, read the diff, keep only what the build evidences, and commit it:

```bash
git add DESIGN.md
git commit -m "docs: DESIGN.md reconciled with the chart page by the Impeccable documenter" -m "The documenter derived the system from the shipped chart page and refreshed the sidecar; these are the DESIGN.md edits it made that the build evidences." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 28: The maintainer's approval (controller task, maintainer-gated)

- [ ] **Step 1: Show the maintainer the page**

Build and serve it: `pnpm --filter @yuhd/engine build && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web exec wrangler dev --port 4420 --ip 127.0.0.1`. Give the maintainer: the URL to try their own birth (`http://localhost:4420/`, then "Open my charts"); the finish captures in `.impeccable/review/`; the finish reviewer's final disposition; what changed from the mockups and why (Task 25 Step 2's list, plus any finish fixes); the Stage 4 numbers (e2e passes, axe, Lighthouse scores for `/` and `/chart`, the motion test's median and 95th-percentile frames); and the ambiguities this plan resolved.

- [ ] **Step 2 (GATE): Wait for explicit approval**

Iterate on what the maintainer asks for (each change as an implementer task with its tests) until they explicitly approve. Record the approval and its date in `docs/design/3a-chart/README.md` under a new "## Built" section (one paragraph: approved on <date>, the commit, anything the maintainer asked to change), and commit:

```bash
git add docs/design/3a-chart/README.md
git commit -m "docs: the built chart page approved by the maintainer" -m "Phase 3a part 2 is done: the page matches the approved mockups as the finish review and the maintainer judged it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

> **Controller only (not part of any task or its commit):** set Stage 5's **Status** to Complete in this plan. Then follow superpowers:finishing-a-development-branch; never push without the maintainer's OK at that moment.
