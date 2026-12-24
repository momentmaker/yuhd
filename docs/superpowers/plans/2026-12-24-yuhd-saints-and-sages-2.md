# yuhd: the Saints & Sages pages, plan 2 of 2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Saints & Sages pages live on yuhd.com: `/saints-and-sages`, each master under the sky he was born under, and `/saints-and-sages/<slug>`, his kept reading in the reading book, read-only, with About this reading last; the footer link, the sitemap, a Lighthouse budget, the docs, and the design's finish and motion reviews.

**Architecture:** The tools save each master's chart beside his file (`<slug>.chart.json`: the engine's chart, the birth sky's positions, an unknown time's Moon arc), because Astro's bundled build can't load the engine's files; a data test rebuilds each one. `lib/saints-and-sages/load.ts` reads the data folder through Vite's `import.meta.glob`, so the pages need no file system and no engine. A master's page prints his reading as plain text inside `<noscript>` and mounts `MasterReading.svelte` (client only), which lays out the book as `ReadingPage.svelte` lays out a visitor's reading; the shared `ReadingBook` and `Contents` gain three small options. The index renders its words on the server (`SaintsIndex.svelte`, `client:load`) and draws the skies from pure geometry (`lib/saints-and-sages/sky.ts`) once it knows its width, with classes only, as the site's policy forbids style attributes.

**Tech Stack:** Astro 7.5.2 (static), Svelte 5.61.1, TypeScript 6.0.3, Vitest 5.1.2 (node and browser, Chromium and WebKit), Playwright 1.66.0 with axe, Lighthouse CI.

**Spec:** `docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md` (binding): §6 (the pages), §7 (design), §8 (verification), §1.2 (PRODUCT.md and the overview spec). **Design:** the approved comps in `docs/design/saints-and-sages/` and their README's twelve decisions (approved 2026-12-23); the surface brief for `apps/web/src/pages/saints-and-sages/index.astro`.

**Builds on:** plan 1, merged and live at `0e1100d`: the remembered prompt, the masters' data with their kept readings, `write:masters`.

**Checked before handoff:** Tasks 1 to 5 were built in a scratch copy of `main` at `0e1100d`, one commit per task, each commit's own tests run at it. On the final tree: Biome clean over every tracked file; `pnpm --filter @yuhd/web check` 0 errors and 0 warnings; the node project 1,193 tests; the new browser files (master page 12, index 16, book 30, contents 16, the born figure 4) on Chromium and WebKit; `pnpm --filter @yuhd/web build` (the postbuild CSP check included) and `e2e/saints-and-sages.spec.ts` 15 passed on the three projects; `pnpm --filter @yuhd/web lighthouse` with the master's page added (Task 5's numbers).

Found while building, and handled in the tasks that own them:
- Astro's bundled build can't load the engine's files (it looks for `dist/wasm/swisseph.wasm`), so the charts are saved by the tools (Task 1).
- JSON keeps no -0 (a node's latitude of zero, negated), so the chart test compares charts as saved (Task 1).
- The site's class guard rejects component classes the site stylesheet defines: `.sky` and `.caps` became `.birth-sky` and `.dates` (Task 4).
- The postbuild check rejects a style attribute in built HTML, so the index places its sign names as SVG text by `x`, and its arrival works by classes (Task 4).
- Vitest's browser frame is narrower than 860 px, so the index's desktop tests set a viewport (Task 4).
- axe: a link's name must contain its visible words ("His episode (Laozi)"), and every word must sit in a landmark (the constellation's caption is in an `aside`) (Task 4).

**Rulings made while planning** (the spec is the authority; these settle what it leaves open):
1. The tools save each master's chart (`write:masters --charts`, and `--keep`), and the pages read it, where spec §6.2 has the build compute it: the build can't load the engine. The data test fails until the charts are written again after an engine change. Cost if wrong: one data file per master.
2. `MasterReading.svelte` copies the reading screen's frame styles from `ReadingPage.svelte` rather than extracting a shared frame from its 1,600 lines, whose own tests would need reworking. Cost if wrong: two copies to keep in step.
3. The index names the nodes as the site's band does ("North Node", "South Node"), where the comps drew Rahu and Ketu. Cost if wrong: two words.
4. Each master's data gains `born.place.name`, the birthplace as his page names it ("Ghurni, now Krishnanagar"). Cost if wrong: one field.
5. The undated masters live in `apps/web/src/data/saints-and-sages-undated.json`, beside the masters' folder, so `readMasters` never reads them as masters. Cost if wrong: a file's place.
6. A master's page prints its plain text inside `<noscript>`, so a browser with script never shows both. Cost if wrong: none for a person; a crawler that runs no script reads the noscript text.

## Global Constraints

- The pages "are in the sitemap and indexed (unlike `/reading`)" (spec §6.1); the footer "links 'Saints & Sages' beside 'Your profiles'".
- "No engine worker runs on these pages... The page writes nothing to the visitor's storage" (§6.2).
- "The reading's text is in the HTML, its marks shown as their placements' short names; when JavaScript runs, the reading book takes over" (§6.2).
- A master's page is "the reading book of 3b §3.5, read-only... Not shown: the menu, follow-ups, the keepsake and its download, and the figures that read the present" (§6.3).
- DESIGN.md's rules hold; the comps' decision 11: no Ember on these pages.
- The site's policy allows no `style` attribute in built HTML and no `setAttribute('style'`; motion settles at once under `?still` or reduced motion.
- A component never reuses a class the site stylesheet defines (`component-classes.test.ts`), save `brand`, `visually-hidden` and `go`.
- American English in code, comments, copy and commit messages; no linter warnings; Biome's formatting.
- Commit messages carry no backticks, double quotes or `$`, and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Ports: e2e on 4417, Lighthouse on 4419, ad-hoc previews on 4420.

## Review Focus

1. **A visitor's own reading after the shared book changes**: `ReadingBook` takes a byline, a snippet line and a last title, `Contents` a way back. A person keeps the reading page exactly as it was. Pinned by the existing `ReadingBook`, `Contents` and `ReadingPage` browser tests staying green, with the defaults (`sub` a string, `lastTitle` "Then and now", no `back`) in Task 2.
2. **A master's page with no script** (a reader mode, a crawler, a browser with script off): a person expects the reading as text, its marks named. Pinned in Task 4 (`articleOf`, the e2e test with script off).
3. **An engine change after the readings are kept**: a person expects the tests to fail, never a page drawn from a stale chart. Pinned in Task 1 (the data test rebuilds every chart).
4. **The site's policy on built pages**: a person expects the pages to load under the CSP, with no blocked style. Pinned in Task 4 (the postbuild check passes; sign names as SVG text; the arrival by classes).
5. **The visitor's browser storage**: a person reading a master's page expects nothing kept. Pinned in Task 3 (browser test) and Task 4 (e2e).

## Files

```
apps/web/src/lib/saints-and-sages/masters.ts       MasterChart, parseChart; born.place.name (Tasks 1, 3)
apps/web/scripts/saints-and-sages/charts.ts        chartOf: a master's chart to save (Task 1)
apps/web/src/data/saints-and-sages/*.chart.json    the saved charts (Task 1)
apps/web/src/lib/reading/book.ts                   pageTitles takes the last title (Task 2)
apps/web/src/components/reading/ReadingBook.svelte byline, sub as a snippet, lastTitle (Task 2)
apps/web/src/components/reading/Contents.svelte    back (Task 2)
apps/web/src/components/reading/FrontisBorn.svelte the sky he was born under (Task 2)
apps/web/src/lib/saints-and-sages/reading.ts       masterReading, bornLine, modelWords (Task 3)
apps/web/src/components/saints/MasterReading.svelte, AboutReading.svelte   a master's page (Task 3)
apps/web/src/lib/saints-and-sages/load.ts, index-entries.ts, sky.ts, article.ts   the pages' data (Task 4)
apps/web/src/components/saints/SaintsIndex.svelte, IndexSky.svelte, LivesRuler.svelte   the index (Task 4)
apps/web/src/pages/saints-and-sages/index.astro, [slug].astro   the routes (Task 4)
apps/web/lighthouserc.json, scripts/lighthouse.ts  a master's page in Lighthouse CI (Task 5)
PRODUCT.md, README.md, the overview spec, the Saints & Sages spec §1.3   docs (Task 6)
DESIGN.md, .impeccable/design.json                 the finish (Task 7)
```

---
### Task 1: Each master's chart, saved beside his file

The pages can't compute a chart at build (ruling 1), so the tools save one: `chartOf` keeps the engine's chart, places the birth sky exactly as the reading page asks the worker for it (`skyRequest`, `eclipticPositions`, at `skyMoment`), and gives an unknown time's Moon as the longitudes at each end of its window. `write:masters --charts` writes every master's, and `--keep` writes his with his reading. `readMasters` skips `<slug>.chart.json`; Biome skips the saved charts as it skips `places.json`. The data test rebuilds every chart and compares it as saved (JSON keeps no -0), all but `computedAt`.

**Files:**
- Create: `apps/web/scripts/saints-and-sages/charts.ts`, `apps/web/src/data/saints-and-sages/<slug>.chart.json` (written by the tool, Step 3)
- Modify: `apps/web/src/lib/saints-and-sages/masters.ts`, `apps/web/scripts/saints-and-sages/read-masters.ts`, `args.ts`, `apps/web/scripts/write-masters.ts`, `biome.json`
- Test: `apps/web/scripts/saints-and-sages/charts.test.ts`, `args.test.ts`, `data.test.ts`, `apps/web/src/lib/saints-and-sages/masters.test.ts`

**Interfaces:**
- Consumes: plan 1's `Master`, `birthOf`, `readMasters`, `DATA`; `skyRequest`, `skyMoment`, `eclipticPositions`, `EclipticPositions` (`lib/chart/birth-sky.ts`).
- Produces: `MasterChart` (`{ envelope: ChartEnvelope; positions: EclipticPositions; moon: [number, number] | null }`) and `parseChart(raw, file): MasterChart` in `lib/saints-and-sages/masters.ts`; `chartOf(runtime, envelope): MasterChart` in `scripts/saints-and-sages/charts.ts`; `savedChartOf(master, dir?): MasterChart | null` in `read-masters.ts`; `WriteArgs.charts`; the three saved charts.

- [ ] **Step 1: Write the failing tests**

`apps/web/scripts/saints-and-sages/args.test.ts`:

```diff
diff --git a/apps/web/scripts/saints-and-sages/args.test.ts b/apps/web/scripts/saints-and-sages/args.test.ts
index dd1d969..b49faef 100644
--- a/apps/web/scripts/saints-and-sages/args.test.ts
+++ b/apps/web/scripts/saints-and-sages/args.test.ts
@@ -3,19 +3,39 @@ import { parseArgs } from './args.ts';
 
 describe('parseArgs', () => {
   it('reads --yes, --only=<slug> and --keep=<slug>', () => {
-    expect(parseArgs(['--yes', '--only=yogananda'])).toEqual({ yes: true, only: 'yogananda', keep: null });
-    expect(parseArgs(['--keep=sri-yukteswar'])).toEqual({ yes: false, only: null, keep: 'sri-yukteswar' });
-    expect(parseArgs([])).toEqual({ yes: false, only: null, keep: null });
+    expect(parseArgs(['--yes', '--only=yogananda'])).toEqual({
+      yes: true,
+      only: 'yogananda',
+      keep: null,
+      charts: false,
+    });
+    expect(parseArgs(['--keep=sri-yukteswar'])).toEqual({
+      yes: false,
+      only: null,
+      keep: 'sri-yukteswar',
+      charts: false,
+    });
+    expect(parseArgs([])).toEqual({ yes: false, only: null, keep: null, charts: false });
+  });
+
+  it('reads --charts, which writes every master’s chart and calls nothing', () => {
+    expect(parseArgs(['--charts'])).toEqual({ yes: false, only: null, keep: null, charts: true });
+  });
+
+  it('keeps --charts on its own', () => {
+    expect(() => parseArgs(['--charts', '--yes'])).toThrow('--charts takes no other argument.');
   });
 
   it('refuses a flag whose value stands apart, so --only yogananda never drafts all three', () => {
     expect(() => parseArgs(['--yes', '--only', 'yogananda'])).toThrow(
-      'Unknown argument "--only". Use --yes, --only=<slug> or --keep=<slug>.',
+      'Unknown argument "--only". Use --yes, --only=<slug>, --keep=<slug> or --charts.',
     );
   });
 
   it('refuses a flag it does not know', () => {
-    expect(() => parseArgs(['--yse'])).toThrow('Unknown argument "--yse". Use --yes, --only=<slug> or --keep=<slug>.');
+    expect(() => parseArgs(['--yse'])).toThrow(
+      'Unknown argument "--yse". Use --yes, --only=<slug>, --keep=<slug> or --charts.',
+    );
   });
 
   it('keeps on its own: --keep with anything else is refused', () => {
```

`apps/web/scripts/saints-and-sages/charts.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { type ChartEnvelope, loadRuntime } from '@yuhd/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { chartOf } from './charts.ts';

const fixture = (name: string): ChartEnvelope =>
  JSON.parse(readFileSync(new URL(`../../src/lib/chart/fixtures/${name}.json`, import.meta.url), 'utf8'));
let runtime: Awaited<ReturnType<typeof loadRuntime>>;
beforeAll(async () => {
  runtime = await loadRuntime();
});

describe('chartOf', () => {
  it('keeps the chart the engine built', () => {
    const envelope = fixture('exact');
    expect(chartOf(runtime, envelope).envelope).toEqual(envelope);
  });

  it('places the birth sky as the reading page’s band does: the planets and both nodes, tropical', () => {
    // #given the Tokyo test chart, born December 30, 1990 at 13:49 UTC
    // #when its sky is placed
    const { positions } = chartOf(runtime, fixture('exact'));
    // #then the Sun stands at about 8° Capricorn, and the nodes are opposite each other
    expect(positions.sun?.lon).toBeCloseTo(278.4, 0);
    const north = positions['north-node']?.lon ?? 0;
    expect(((positions['south-node']?.lon ?? 0) - north + 360) % 360).toBeCloseTo(180, 6);
  });

  it('gives an exact birth time’s Moon as a point, and no arc', () => {
    expect(chartOf(runtime, fixture('exact')).moon).toBeNull();
  });

  it('gives an unknown birth time’s Moon as the arc it crossed in the window', () => {
    // #given a birth known only to the day
    const { moon } = chartOf(runtime, fixture('window'));
    // #then the Moon's arc runs about 12 to 15 degrees, forward
    if (!moon) throw new Error('expected an arc');
    const span = (moon[1] - moon[0] + 360) % 360;
    expect(span).toBeGreaterThan(11);
    expect(span).toBeLessThan(16);
  });
});
```

`apps/web/scripts/saints-and-sages/data.test.ts`:

```diff
diff --git a/apps/web/scripts/saints-and-sages/data.test.ts b/apps/web/scripts/saints-and-sages/data.test.ts
index de9c866..ef82f15 100644
--- a/apps/web/scripts/saints-and-sages/data.test.ts
+++ b/apps/web/scripts/saints-and-sages/data.test.ts
@@ -5,7 +5,8 @@ import { indexPlaces } from '../../src/lib/places/places.ts';
 import { checkCitations, countCitations } from '../../src/lib/reading/citations.ts';
 import { rememberedIds } from '../../src/lib/reading/remembered.ts';
 import { birthOf } from '../../src/lib/saints-and-sages/masters.ts';
-import { keptOf, keptProblems, readMasters } from './read-masters.ts';
+import { chartOf } from './charts.ts';
+import { keptOf, keptProblems, readMasters, savedChartOf } from './read-masters.ts';
 
 const places = indexPlaces(JSON.parse(readFileSync(new URL('../../src/data/places.json', import.meta.url), 'utf8')));
 const NOW = Date.parse('2026-12-23T12:00:00Z');
@@ -49,4 +50,21 @@ describe('the Saints & Sages data (spec §8)', () => {
       expect({ slug: master.slug, found: count.found }).toEqual({ slug: master.slug, found: count.total });
     }
   });
+
+  it('keeps beside every kept reading his chart, as his birth computes it today', async () => {
+    // #given the engine, and every master with a kept reading
+    const runtime = await loadRuntime();
+    for (const master of readMasters()) {
+      if (!master.reading) continue;
+      // #when his chart is computed afresh and his saved chart is read
+      const fresh = chartOf(runtime, buildChart(runtime, birthOf(master, places, NOW).input));
+      const saved = savedChartOf(master);
+      // #then they agree, all but the moment each was computed: a changed engine fails here until they are written again
+      if (!saved) throw new Error(`${master.slug}: no saved chart; run write:masters --charts`);
+      // Compared as saved: JSON keeps no -0 (a node's latitude of zero, negated), so a fresh chart is read back first.
+      const asSaved = (c: typeof fresh) =>
+        JSON.parse(JSON.stringify({ ...c, envelope: { ...c.envelope, computedAt: '' } }));
+      expect(asSaved(saved), `${master.slug}: run write:masters --charts`).toEqual(asSaved(fresh));
+    }
+  });
 });
```

`apps/web/src/lib/saints-and-sages/masters.test.ts`:

```diff
diff --git a/apps/web/src/lib/saints-and-sages/masters.test.ts b/apps/web/src/lib/saints-and-sages/masters.test.ts
index 8680c97..c90192a 100644
--- a/apps/web/src/lib/saints-and-sages/masters.test.ts
+++ b/apps/web/src/lib/saints-and-sages/masters.test.ts
@@ -1,7 +1,7 @@
 import { readFileSync } from 'node:fs';
 import { describe, expect, it } from 'vitest';
 import { indexPlaces } from '../places/places.ts';
-import { birthOf, type Master, parseMaster, rememberedOf } from './masters.ts';
+import { birthOf, type Master, parseChart, parseMaster, rememberedOf } from './masters.ts';
 
 const places = indexPlaces(JSON.parse(readFileSync(new URL('../../data/places.json', import.meta.url), 'utf8')));
 const NOW = Date.parse('2026-12-23T12:00:00Z');
@@ -163,3 +163,33 @@ describe('rememberedOf', () => {
     });
   });
 });
+
+describe('parseChart', () => {
+  const envelope = JSON.parse(readFileSync(new URL('../chart/fixtures/window.json', import.meta.url), 'utf8'));
+  const chart = { envelope, positions: { sun: { lon: 278.4, lat: 0 } }, moon: [327.1, 341.2] };
+
+  it('reads a chart as the tools wrote it', () => {
+    expect(parseChart(chart, 'yogananda')).toEqual(chart);
+  });
+
+  it('reads an exact birth time’s chart, whose Moon is a point', () => {
+    expect(parseChart({ ...chart, moon: null }, 'yogananda').moon).toBeNull();
+  });
+
+  it('names the file and the field that is missing', () => {
+    const { envelope: _, ...rest } = chart;
+    expect(() => parseChart(rest, 'yogananda')).toThrow('yogananda.chart.json: envelope is not a chart');
+  });
+
+  it('refuses a Moon that is not two longitudes', () => {
+    expect(() => parseChart({ ...chart, moon: [327.1] }, 'yogananda')).toThrow(
+      'yogananda.chart.json: moon is not null or two longitudes',
+    );
+  });
+
+  it('refuses positions with no Sun', () => {
+    expect(() => parseChart({ ...chart, positions: {} }, 'yogananda')).toThrow(
+      'yogananda.chart.json: positions has no Sun',
+    );
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages src/lib/saints-and-sages`
Expected: FAIL: "Cannot find module './charts.ts'" (charts and data tests), parseChart missing, the args tests on --charts.

- [ ] **Step 3: Write the code**

`apps/web/scripts/saints-and-sages/args.ts`:

```diff
diff --git a/apps/web/scripts/saints-and-sages/args.ts b/apps/web/scripts/saints-and-sages/args.ts
index 10682c3..2a1d64f 100644
--- a/apps/web/scripts/saints-and-sages/args.ts
+++ b/apps/web/scripts/saints-and-sages/args.ts
@@ -1,20 +1,22 @@
 /** What write:masters was asked to do (spec §5). */
-export type WriteArgs = { yes: boolean; only: string | null; keep: string | null };
+export type WriteArgs = { yes: boolean; only: string | null; keep: string | null; charts: boolean };
 
-const USAGE = 'Use --yes, --only=<slug> or --keep=<slug>.';
+const USAGE = 'Use --yes, --only=<slug>, --keep=<slug> or --charts.';
 
 /**
  * Reads write:masters' arguments strictly: a flag it doesn't know, or a value standing apart from its flag, is refused
  * before anything is called, so a mistyped run never drafts more than was meant.
  */
 export function parseArgs(argv: readonly string[]): WriteArgs {
-  const args: WriteArgs = { yes: false, only: null, keep: null };
+  const args: WriteArgs = { yes: false, only: null, keep: null, charts: false };
   for (const arg of argv) {
     if (arg === '--yes') args.yes = true;
+    else if (arg === '--charts') args.charts = true;
     else if (arg.startsWith('--only=') && arg.length > '--only='.length) args.only = arg.slice('--only='.length);
     else if (arg.startsWith('--keep=') && arg.length > '--keep='.length) args.keep = arg.slice('--keep='.length);
     else throw new Error(`Unknown argument "${arg}". ${USAGE}`);
   }
-  if (args.keep && (args.yes || args.only)) throw new Error('--keep takes no other argument.');
+  if (args.keep && (args.yes || args.only || args.charts)) throw new Error('--keep takes no other argument.');
+  if (args.charts && (args.yes || args.only)) throw new Error('--charts takes no other argument.');
   return args;
 }
```

`apps/web/scripts/saints-and-sages/charts.ts`:

```ts
import type { ChartEnvelope, Runtime } from '@yuhd/engine';
import { eclipticPositions, skyMoment, skyRequest } from '../../src/lib/chart/birth-sky.ts';
import type { MasterChart } from '../../src/lib/saints-and-sages/masters.ts';

/** The Julian day of a UTC moment, as the engine's worker reads one (packages/engine/src/worker/handler.ts). */
function julian(runtime: Runtime, utc: string): number {
  const d = new Date(utc);
  const second = d.getUTCSeconds() + d.getUTCMilliseconds() / 1000;
  return runtime.core.toJulian({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second,
  }).jdUt;
}

/**
 * A master's chart to save beside his file (the Saints & Sages pages, plan 2): the engine's chart, the birth sky placed
 * exactly as the reading page asks the worker for it (the planets and the node Human Design uses, tropical, at the
 * birth or the middle of its window), and where the Moon stood at each end of an unknown birth time's window.
 */
export function chartOf(runtime: Runtime, envelope: ChartEnvelope): MasterChart {
  const request = skyRequest(envelope.conventions.humanDesign.node);
  const at = julian(runtime, skyMoment(envelope.input).toISOString());
  const positions = eclipticPositions(
    request,
    request.map((body) => runtime.core.position(at, body, { kind: 'tropical' })),
  );
  const time = envelope.input.time;
  const moonAt = (utc: string): number => runtime.core.position(julian(runtime, utc), 'moon', { kind: 'tropical' }).lon;
  return {
    envelope,
    positions,
    moon: time.known ? null : [moonAt(time.windowStartUtc), moonAt(time.windowEndUtc)],
  };
}
```

`apps/web/scripts/saints-and-sages/read-masters.ts`:

```diff
diff --git a/apps/web/scripts/saints-and-sages/read-masters.ts b/apps/web/scripts/saints-and-sages/read-masters.ts
index dcc42fc..cc73284 100644
--- a/apps/web/scripts/saints-and-sages/read-masters.ts
+++ b/apps/web/scripts/saints-and-sages/read-masters.ts
@@ -1,25 +1,31 @@
 import { existsSync, readdirSync, readFileSync } from 'node:fs';
 import { REMEMBERED_PROMPT_VERSION } from '../../src/lib/reading/prompt.ts';
-import { type Master, parseMaster } from '../../src/lib/saints-and-sages/masters.ts';
+import { type Master, type MasterChart, parseChart, parseMaster } from '../../src/lib/saints-and-sages/masters.ts';
 
-/** The Saints & Sages data folder (spec §4): `<slug>.json`, and once kept, `<slug>.reading.md` and `<slug>.prompt.md`. */
+/**
+ * The Saints & Sages data folder (spec §4): `<slug>.json`, and once kept, `<slug>.reading.md`, `<slug>.prompt.md` and
+ * `<slug>.chart.json`.
+ */
 export const DATA = new URL('../../src/data/saints-and-sages/', import.meta.url);
 
 /** Every master's data file, read and checked, oldest birth first. */
 export function readMasters(dir: URL = DATA): Master[] {
-  return readdirSync(dir)
-    .filter((name) => name.endsWith('.json'))
-    .map((name) => {
-      const slug = name.slice(0, -'.json'.length);
-      let raw: unknown;
-      try {
-        raw = JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
-      } catch (error) {
-        throw new Error(`${name}: not JSON (${error instanceof Error ? error.message : String(error)})`);
-      }
-      return parseMaster(raw, slug);
-    })
-    .sort((a, b) => a.born.date.localeCompare(b.born.date));
+  return (
+    readdirSync(dir)
+      // A master's file is <slug>.json; his saved chart, <slug>.chart.json, sits beside it.
+      .filter((name) => name.endsWith('.json') && !name.endsWith('.chart.json'))
+      .map((name) => {
+        const slug = name.slice(0, -'.json'.length);
+        let raw: unknown;
+        try {
+          raw = JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
+        } catch (error) {
+          throw new Error(`${name}: not JSON (${error instanceof Error ? error.message : String(error)})`);
+        }
+        return parseMaster(raw, slug);
+      })
+      .sort((a, b) => a.born.date.localeCompare(b.born.date))
+  );
 }
 
 /** A master's kept reading and the prompt that wrote it, or null when neither file is there. */
@@ -48,3 +54,9 @@ export function keptProblems(
     ...(kept.prompt.trim() ? [] : ['its prompt is empty']),
   ];
 }
+
+/** A master's saved chart, or null when none has been written. */
+export function savedChartOf(master: Master, dir: URL = DATA): MasterChart | null {
+  const file = new URL(`${master.slug}.chart.json`, dir);
+  return existsSync(file) ? parseChart(JSON.parse(readFileSync(file, 'utf8')), master.slug) : null;
+}
```

`apps/web/scripts/write-masters.ts`:

```diff
diff --git a/apps/web/scripts/write-masters.ts b/apps/web/scripts/write-masters.ts
index a8d1c3f..a507590 100644
--- a/apps/web/scripts/write-masters.ts
+++ b/apps/web/scripts/write-masters.ts
@@ -10,6 +10,7 @@ import { buildRememberedPrompt, REMEMBERED_PROMPT_VERSION } from '../src/lib/rea
 import { rememberedIds } from '../src/lib/reading/remembered.ts';
 import { birthOf, rememberedOf } from '../src/lib/saints-and-sages/masters.ts';
 import { parseArgs } from './saints-and-sages/args.ts';
+import { chartOf } from './saints-and-sages/charts.ts';
 import { type DraftChecks, draftChecks, draftFlags } from './saints-and-sages/checks.ts';
 import { keepDraft, runFolder } from './saints-and-sages/keep.ts';
 import { DATA, readMasters } from './saints-and-sages/read-masters.ts';
@@ -20,6 +21,7 @@ import { DATA, readMasters } from './saints-and-sages/read-masters.ts';
  *   pnpm --filter @yuhd/web write:masters [--only=<slug>]   # the estimate only
  *   pnpm --filter @yuhd/web write:masters --yes [--only=<slug>]   # a draft of each, with Claude Opus 5.5
  *   pnpm --filter @yuhd/web write:masters --keep=<slug>   # the newest draft, approved, into src/data/saints-and-sages/
+ *   pnpm --filter @yuhd/web write:masters --charts   # every master's chart, saved for the pages (after an engine change)
  *
  * The key is ANTHROPIC_API_KEY, from the environment or the repo's git-ignored .env, never printed. Drafts and their
  * report go to the git-ignored .evals/saints-and-sages/<date>/; a draft is kept only at the maintainer's word.
@@ -32,7 +34,7 @@ const PRICE = { input: 4, output: 20 };
 const ESTIMATED_OUTPUT = 3_000;
 const DRAFTS = new URL('../.evals/saints-and-sages/', import.meta.url);
 
-const { yes, only, keep } = parseArgs(process.argv.slice(2));
+const { yes, only, keep, charts } = parseArgs(process.argv.slice(2));
 
 const places = indexPlaces(JSON.parse(readFileSync(new URL('../src/data/places.json', import.meta.url), 'utf8')));
 const runtime = await loadRuntime();
@@ -40,25 +42,38 @@ const now = new Date();
 const today = localDate(now);
 const all = readMasters();
 
-const chartOf = (slug: string) => {
+const chartFor = (slug: string) => {
   const master = all.find((m) => m.slug === slug);
   if (!master) throw new Error(`No master "${slug}": the slugs are ${all.map((m) => m.slug).join(', ')}.`);
   return { master, envelope: buildChart(runtime, birthOf(master, places, now.getTime()).input) };
 };
 
+/** Saves a master's chart beside his file, for the pages to read with no engine. */
+function saveChart(slug: string): void {
+  const { envelope } = chartFor(slug);
+  writeFileSync(new URL(`${slug}.chart.json`, DATA), `${JSON.stringify(chartOf(runtime, envelope))}\n`);
+}
+
+if (charts) {
+  for (const master of all) saveChart(master.slug);
+  console.log(`Saved ${all.length} charts in ${DATA.pathname}. Commit them.`);
+  process.exit(0);
+}
+
 if (keep) {
-  const { master, envelope } = chartOf(keep);
+  const { master, envelope } = chartFor(keep);
   const kept = keepDraft(master, envelope, { data: DATA, drafts: DRAFTS });
   const { found, total } = kept.checks.marks;
   console.log(`Kept ${master.name}'s draft "${kept.title}" from ${kept.from.pathname}:`);
   console.log(`  ${kept.checks.words} words, ${found} of ${total} marks in his chart.`);
   for (const flagged of draftFlags(kept.checks)) console.log(`  ${flagged}`);
-  console.log(`It is in ${DATA.pathname}. Check it is the draft that was approved, then commit it.`);
+  saveChart(master.slug);
+  console.log(`It is in ${DATA.pathname}, with his chart. Check it is the draft that was approved, then commit it.`);
   process.exit(0);
 }
 
-const masters = (only ? [chartOf(only).master] : all).map((master) => {
-  const { envelope } = chartOf(master.slug);
+const masters = (only ? [chartFor(only).master] : all).map((master) => {
+  const { envelope } = chartFor(master.slug);
   const prompt = buildRememberedPrompt({
     envelope,
     remembered: rememberedOf(master),
```

`apps/web/src/lib/saints-and-sages/masters.ts`:

```diff
diff --git a/apps/web/src/lib/saints-and-sages/masters.ts b/apps/web/src/lib/saints-and-sages/masters.ts
index 175328d..b02b146 100644
--- a/apps/web/src/lib/saints-and-sages/masters.ts
+++ b/apps/web/src/lib/saints-and-sages/masters.ts
@@ -1,5 +1,6 @@
-import type { BirthInput } from '@yuhd/engine';
+import type { BirthInput, ChartEnvelope } from '@yuhd/engine';
 import { resolveBirth, type TimeMode } from '../birth/resolve.ts';
+import type { EclipticPositions } from '../chart/birth-sky.ts';
 import type { Place, PlaceIndex } from '../places/places.ts';
 import type { Pronoun, Remembered } from '../reading/remembered.ts';
 
@@ -34,6 +35,13 @@ export type Master = {
 
 export type MasterBirth = { place: Place; input: BirthInput };
 
+/**
+ * A master's chart as the tools computed it from his birth and saved beside his file (`<slug>.chart.json`): the
+ * engine's chart, the birth sky's tropical positions the reading page's band draws, and the Moon's arc across the birth
+ * window (null for an exact time). The site's pages read it, so no engine runs at build or on the page.
+ */
+export type MasterChart = { envelope: ChartEnvelope; positions: EclipticPositions; moon: [number, number] | null };
+
 const GRADES: readonly Grade[] = ['record', 'reported'];
 const WIDTHS: readonly number[] = [15, 60, 180];
 const PARTS: readonly string[] = ['night', 'morning', 'afternoon', 'evening'];
@@ -148,3 +156,27 @@ export function birthOf(master: Master, places: PlaceIndex, nowMs: number): Mast
 export function rememberedOf(master: Master): Remembered {
   return { born: master.born.date, died: master.died.date, pronoun: master.pronoun };
 }
+
+/** Reads a master's saved chart (`file` is his slug), failing with the file and field named. */
+export function parseChart(raw: unknown, file: string): MasterChart {
+  const fail = (message: string): never => {
+    throw new Error(`${file}.chart.json: ${message}`);
+  };
+  if (!isFields(raw)) return fail('is not an object');
+  const envelope = raw['envelope'];
+  if (
+    !isFields(envelope) ||
+    !isFields(envelope['humanDesign']) ||
+    !isFields(envelope['jyotish']) ||
+    !isFields(envelope['bazi'])
+  )
+    fail('envelope is not a chart');
+  const positions = raw['positions'];
+  if (!isFields(positions)) return fail('positions is not an object');
+  const sun = positions['sun'];
+  if (!isFields(sun) || typeof sun['lon'] !== 'number') fail('positions has no Sun');
+  const moon = raw['moon'];
+  const arc = Array.isArray(moon) && moon.length === 2 && moon.every((lon) => typeof lon === 'number');
+  if (moon !== null && !arc) fail('moon is not null or two longitudes');
+  return raw as MasterChart;
+}
```

`biome.json`:

```diff
diff --git a/biome.json b/biome.json
index 1535cc1..481a5c6 100644
--- a/biome.json
+++ b/biome.json
@@ -18,6 +18,7 @@
       "!**/test/fixtures",
       "!**/src/lib/chart/fixtures",
       "!**/src/data/places.json",
+      "!**/src/data/saints-and-sages/*.chart.json",
       "!**/wasm/swisseph.mjs",
       "!**/*.md"
     ]
```

Then write the three charts: `pnpm --filter @yuhd/web write:masters --charts`. Expected: "Saved 3 charts in …/src/data/saints-and-sages/. Commit them." and three files of 25 to 30 KB.

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages src/lib/saints-and-sages`
Expected: PASS, 68 tests. Then make one saved chart wrong by hand (add 1 to a Sun longitude) and run the data test: 1 failed ("run write:masters --charts"); put it back.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web biome.json
git commit -m "feat(web): each master's chart saved beside his file, for the pages to read" -m "write:masters --charts, and --keep, save the engine's chart, the birth sky's tropical positions as the reading page asks for them, and an unknown birth time's Moon arc as <slug>.chart.json; the data test rebuilds each one and fails until they are written again when the engine changes. Astro's bundled build can't load the engine's files, so the pages read these." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 2: The reading book takes a master's page

Three small options on shared parts, each defaulting to what a visitor's reading has today (Review Focus 1): `ReadingBook` takes a `byline` above the title, a `sub` that may be a snippet (his dates carry a link), and a `lastTitle` ("About this reading"); `pageTitles` takes the last title; `Contents` takes `back`, a way back in place of "A new reading". `FrontisBorn` draws the one sky he was born under, as Then and now draws its birth sky, the reading's bodies lit. Run browser test files one at a time: three at once overload the runner and time out.

**Files:**
- Create: `apps/web/src/components/reading/FrontisBorn.svelte`
- Modify: `apps/web/src/lib/reading/book.ts`, `apps/web/src/components/reading/ReadingBook.svelte`, `Contents.svelte`
- Test: `apps/web/src/lib/reading/book.test.ts`, `ReadingBook.browser.test.ts`, `Contents.browser.test.ts`, `FrontisBorn.browser.test.ts`

**Interfaces:**
- Consumes: `skyRing` (`lib/reading/time-figures.ts`), `LAST_PAGE` (`lib/reading/book.ts`).
- Produces: `pageTitles(pages, last = LAST_PAGE)`; `ReadingBook` props `byline?: Snippet`, `sub: string | Snippet`, `lastTitle?: string`; `Contents` prop `back?: { href: string; label: string }`; `FrontisBorn` props `{ positions: EclipticPositions | null; lit: readonly SkyBody[]; caption: string }`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Contents.browser.test.ts`:

```diff
diff --git a/apps/web/src/components/reading/Contents.browser.test.ts b/apps/web/src/components/reading/Contents.browser.test.ts
index 9e06458..1bdf00e 100644
--- a/apps/web/src/components/reading/Contents.browser.test.ts
+++ b/apps/web/src/components/reading/Contents.browser.test.ts
@@ -105,4 +105,24 @@ describe("a reading's contents", () => {
       document.querySelector('.unwritten')?.textContent,
     ]).toEqual([0, 'Your gifts, still to be written']);
   });
+
+  it('leads with a way back, in place of A new reading, for a reading no one can add to', async () => {
+    // #given a master's reading: no new reading, no earlier ones, the way back to the index
+    await render(Contents, {
+      pages: ['The core', 'His gifts', 'About this reading'],
+      current: 0,
+      visited: new Set([0]),
+      earlier: [],
+      onMenu: false,
+      onturn: () => {},
+      onopen: () => {},
+      onnew: () => {},
+      back: { href: '/saints-and-sages', label: 'Saints & Sages' },
+    });
+    // #then the way back leads, and there is no new reading to make
+    await expect
+      .element(page.getByRole('link', { name: 'Saints & Sages' }))
+      .toHaveAttribute('href', '/saints-and-sages');
+    expect(page.getByRole('button', { name: 'A new reading' }).elements()).toHaveLength(0);
+  });
 });
```

`apps/web/src/components/reading/FrontisBorn.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import FrontisBorn from './FrontisBorn.svelte';

const SKY = {
  sun: { lon: 187, lat: 0 },
  moon: { lon: 89, lat: 0 },
  mercury: { lon: 204, lat: 0 },
  mars: { lon: 291, lat: 0 },
  jupiter: { lon: 225, lat: 0 },
};

describe('the sky he was born under, for About this reading', () => {
  it('draws one ring with every body, the ones the reading leans on lit and named', async () => {
    // #given a birth sky and the bodies its reading cites
    const { container } = await render(FrontisBorn, {
      positions: SKY,
      lit: ['sun', 'mercury'],
      caption: 'the sky he was born under',
    });
    // #then one ring, five bodies, two of them lit and named
    expect(container.querySelectorAll('.ring')).toHaveLength(1);
    expect(container.querySelectorAll('.body')).toHaveLength(5);
    expect([...container.querySelectorAll('.body.lit')]).toHaveLength(2);
    expect([...container.querySelectorAll('.name')].map((n) => n.textContent)).toEqual(['Sun', 'Mercury']);
    await expect.element(page.getByText('the sky he was born under')).toBeInTheDocument();
  });

  it('draws nothing while there is no sky to draw', async () => {
    const { container } = await render(FrontisBorn, { positions: null, lit: [], caption: 'the sky he was born under' });
    expect(container.querySelector('svg')).toBeNull();
  });
});
```

`apps/web/src/components/reading/ReadingBook.browser.test.ts`:

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.browser.test.ts b/apps/web/src/components/reading/ReadingBook.browser.test.ts
index 54957ff..f5e04a7 100644
--- a/apps/web/src/components/reading/ReadingBook.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingBook.browser.test.ts
@@ -219,4 +219,48 @@ describe('a kept reading, as a book', () => {
     await expect.element(page.getByText('The questions page.')).toBeVisible();
     await expect.element(page.getByText('4 of 4')).toBeVisible();
   });
+
+  it('names its last page as it is given, as a remembered reading names About this reading', async () => {
+    // #given a book whose last page is About this reading
+    await render(ReadingBook, {
+      title: 'The quiet clerk',
+      sub: 'A reading of his birth moment.',
+      pages: BOOK.pages,
+      last,
+      lastTitle: 'About this reading',
+      facts: new Map(),
+      place: () => 'here' as const,
+      href: (id: string) => id,
+      still: true,
+    });
+    // #when it is turned to its end
+    await next().click();
+    await expect.element(next()).toHaveAccessibleName('On to About this reading');
+    await next().click();
+    // #then the last page carries that title
+    await expect.element(page.getByRole('heading', { level: 2, name: 'About this reading' })).toBeVisible();
+  });
+
+  it('puts a byline above the title and its own line under it, links and all', async () => {
+    // #given a byline and a line under the title that carries a link
+    const byline = createRawSnippet(() => ({ render: () => '<p class="byline">Lahiri Mahasaya</p>' }));
+    const sub = createRawSnippet(() => ({
+      render: () => '<p class="born">Born 1828 <a href="#date-note">reported</a></p>',
+    }));
+    const { container } = await render(ReadingBook, {
+      title: 'The quiet clerk',
+      byline,
+      sub,
+      pages: BOOK.pages,
+      last,
+      facts: new Map(),
+      place: () => 'here' as const,
+      href: (id: string) => id,
+      still: true,
+    });
+    // #then the first page reads byline, title, line, in that order
+    const order = [...container.querySelectorAll('.sheet > *')].map((n) => (n.tagName === 'H1' ? 'H1' : n.className));
+    expect(order.slice(0, 3)).toEqual(['byline', 'H1', 'born']);
+    await expect.element(page.getByRole('link', { name: 'reported' })).toHaveAttribute('href', '#date-note');
+  });
 });
```

`apps/web/src/lib/reading/book.test.ts`:

```diff
diff --git a/apps/web/src/lib/reading/book.test.ts b/apps/web/src/lib/reading/book.test.ts
index 0ba925e..646dc12 100644
--- a/apps/web/src/lib/reading/book.test.ts
+++ b/apps/web/src/lib/reading/book.test.ts
@@ -74,3 +74,11 @@ describe('citationsOf', () => {
     ]);
   });
 });
+
+describe('pageTitles, with the last page named', () => {
+  it('ends with the title it is given, and with Then and now when given none', () => {
+    const pages = [{ title: 'The core', blocks: [] }];
+    expect(pageTitles(pages, 'About this reading')).toEqual(['The core', 'About this reading']);
+    expect(pageTitles(pages)).toEqual(['The core', 'Then and now']);
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/reading/book.test.ts` then, one file at a time, `pnpm --filter @yuhd/web exec vitest run --project browser src/components/reading/ReadingBook.browser.test.ts` (and `Contents`, `FrontisBorn`)
Expected: FAIL: the new pageTitles case; ReadingBook's two new tests (4 failed, 26 passed across both browsers); Contents' way back; FrontisBorn can't be imported.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Contents.svelte`:

```diff
diff --git a/apps/web/src/components/reading/Contents.svelte b/apps/web/src/components/reading/Contents.svelte
index 0e030b7..9a2c6fd 100644
--- a/apps/web/src/components/reading/Contents.svelte
+++ b/apps/web/src/components/reading/Contents.svelte
@@ -1,7 +1,8 @@
 <script lang="ts">
 /**
  * The book's contents (the comps' decision 1): "A new reading", this reading's pages with the current one lit and the
- * read ones marked, and the profile's earlier readings, newest first. On a phone the pages wrap into a row.
+ * read ones marked, and the profile's earlier readings, newest first. On a phone the pages wrap into a row. A master's
+ * reading leads back to the Saints & Sages index instead, with no earlier readings.
  */
 type Entry = { id: string; date: string; what: string; by: string };
 type Props = {
@@ -18,11 +19,32 @@ type Props = {
   coming?: readonly string[];
   /** A reading is being written: A new reading and the earlier readings wait, and Stop is the way out. */
   writing?: boolean;
+  /** A way back in place of "A new reading", for a reading no one adds to, as a master's page leads back to the index. */
+  back?: { href: string; label: string };
 };
-let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew, coming = [], writing = false }: Props = $props();
+let {
+  pages,
+  current,
+  visited,
+  earlier,
+  onMenu,
+  onturn,
+  onopen,
+  onnew,
+  coming = [],
+  writing = false,
+  back,
+}: Props = $props();
 </script>
 
 <nav class="contents" aria-label="This reading">
+  {#if back}
+    <a class="new" href={back.href}>
+      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
+        <path d="M15 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.3"></path>
+      </svg>{back.label}
+    </a>
+  {:else}
   <button
     type="button"
     class="new"
@@ -34,6 +56,7 @@ let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew, coming =
       <path d="M6 1v10M1 6h10" stroke="currentColor" stroke-width="1.3"></path>
     </svg>A new reading
   </button>
+  {/if}
   {#if pages.length + coming.length > 0}
     <ol class="sections">
       {#each pages as title, i (i)}
@@ -93,6 +116,10 @@ let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew, coming =
     text-underline-offset: 0.22em;
   }
 
+  a.new:hover {
+    text-decoration-color: var(--arc);
+  }
+
   .new[aria-current='page'] {
     color: var(--ink);
     text-decoration-color: var(--arc);
```

`apps/web/src/components/reading/FrontisBorn.svelte`:

```svelte
<script lang="ts">
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import type { SkyBody } from '../../lib/chart/links';
import { skyRing } from '../../lib/reading/time-figures';

/**
 * About this reading's figure (the Saints & Sages comps' decision 10): the sky he was born under, one ring with every
 * body by longitude, those the reading leans on lit and named. Drawn as "Then and now" draws its birth sky.
 */
type Props = { positions: EclipticPositions | null; lit: readonly SkyBody[]; caption: string };
let { positions, lit, caption }: Props = $props();

let width = $state(660);
const r = $derived(Math.min(62, width / 5.2));
const ring = $derived({ x: width / 2, y: 76, r });
const bodies = $derived(skyRing(positions, lit, ring, { left: 0, right: width }));
</script>

{#if positions}
  <figure class="born" aria-hidden="true" bind:clientWidth={width}>
    <svg {width} height="172" viewBox={`0 0 ${width} 172`}>
      <circle class="ring" cx={ring.x} cy={ring.y} {r}></circle>
      {#each bodies as body (body.body)}
        <circle class="body" class:lit={body.lit} cx={body.x} cy={body.y} r={body.lit ? 3.6 : 2}></circle>
        {#if body.name}
          <text class="name" x={body.name.x} y={body.name.y} text-anchor={body.name.anchor}>{body.name.text}</text>
        {/if}
      {/each}
      <text class="caption" x={ring.x} y="168">{caption}</text>
    </svg>
  </figure>
{/if}

<style>
  .born {
    margin: 0 0 30px;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .ring {
    fill: none;
    stroke: var(--ink-4);
  }

  .body {
    fill: var(--ink);
    fill-opacity: 0.5;
  }

  .body.lit {
    fill: var(--arc);
    fill-opacity: 1;
  }

  .name {
    font-size: 13px;
    font-style: italic;
    fill: var(--arc);
  }

  .caption {
    font: 520 11px var(--face-caps);
    letter-spacing: 0.12em;
    fill: var(--ink-3);
    text-anchor: middle;
  }
</style>
```

`apps/web/src/components/reading/ReadingBook.svelte`:

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.svelte b/apps/web/src/components/reading/ReadingBook.svelte
index 573e6d3..34e2806 100644
--- a/apps/web/src/components/reading/ReadingBook.svelte
+++ b/apps/web/src/components/reading/ReadingBook.svelte
@@ -1,7 +1,7 @@
 <script lang="ts">
 import { type Snippet, tick } from 'svelte';
 import { BAND_HEIGHT } from '../../lib/reading/band';
-import { type BookPage, pageTitles } from '../../lib/reading/book';
+import { type BookPage, LAST_PAGE, pageTitles } from '../../lib/reading/book';
 import type { Place, PromptFact } from '../../lib/reading/notes';
 import { type Box, DISSOLVE_MS, type Grain, grainAt, grainsFrom } from '../../lib/reading/stardust';
 import Prose from './Prose.svelte';
@@ -14,11 +14,16 @@ import { swipe } from './swipe';
  */
 type Props = {
   title: string;
-  sub: string;
+  /** A line above the title, as a master's name sits over his reading's (the Saints & Sages comps' decision 8). */
+  byline?: Snippet;
+  /** The line under the title: words, or a snippet when it carries links. */
+  sub: string | Snippet;
   /** A line under the first page's title, such as the note after a reading is kept. */
   notice?: string | null;
   pages: readonly BookPage[];
   last: Snippet;
+  /** The last page's title: "Then and now" for a visitor's reading, "About this reading" for a master's. */
+  lastTitle?: string;
   /** One more page after the back matter, as the reading's questions are (own-key comps decision 11). */
   after?: { title: string; render: Snippet };
   /** The figure that opens a page, by its number ("Then and now" is the last). */
@@ -32,10 +37,12 @@ type Props = {
 };
 let {
   title,
+  byline,
   sub,
   notice = null,
   pages,
   last,
+  lastTitle = LAST_PAGE,
   after,
   figure,
   page = $bindable(0),
@@ -46,7 +53,7 @@ let {
   still,
 }: Props = $props();
 
-const titles = $derived([...pageTitles(pages), ...(after ? [after.title] : [])]);
+const titles = $derived([...pageTitles(pages, lastTitle), ...(after ? [after.title] : [])]);
 let heading = $state<HTMLElement | null>(null);
 let leaf = $state<HTMLElement | null>(null);
 let sheet = $state<HTMLElement | null>(null);
@@ -99,8 +106,9 @@ function key(event: KeyboardEvent): void {
   {#key page}
     <div class="sheet" bind:this={sheet}>
       {#if page === 0}
+        {@render byline?.()}
         <h1 tabindex="-1" bind:this={heading}>{title}</h1>
-        <p class="sub">{sub}</p>
+        {#if typeof sub === 'string'}<p class="sub">{sub}</p>{:else}{@render sub()}{/if}
         {#if notice}<p class="notice">{notice}</p>{/if}
         {#if pages[0]?.title}<h2>{pages[0].title}</h2>{/if}
       {:else}
```

`apps/web/src/lib/reading/book.ts`:

```diff
diff --git a/apps/web/src/lib/reading/book.ts b/apps/web/src/lib/reading/book.ts
index b70ac5e..5000769 100644
--- a/apps/web/src/lib/reading/book.ts
+++ b/apps/web/src/lib/reading/book.ts
@@ -53,7 +53,10 @@ export function bookOf(blocks: readonly Block[]): Book {
 /** The book's last page, after the reading's own (the comps' "Then and now"). */
 export const LAST_PAGE = 'Then and now';
 
-/** Each page's name, for the folio and the contents, with the last page, "Then and now": an untitled first page opens. */
-export function pageTitles(pages: readonly BookPage[]): string[] {
-  return [...pages.map((page, i) => page.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`)), LAST_PAGE];
+/**
+ * Each page's name, for the folio and the contents, with the last page (a visitor's "Then and now", a master's "About
+ * this reading"): an untitled first page opens.
+ */
+export function pageTitles(pages: readonly BookPage[], last: string = LAST_PAGE): string[] {
+  return [...pages.map((page, i) => page.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`)), last];
 }
```

- [ ] **Step 4: Run them to see them pass**

Run: the same, one file at a time
Expected: PASS: book 9; ReadingBook 30; Contents 16; FrontisBorn 4 (both browsers).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web biome.json
git commit -m "feat(web): the reading book takes a master's page: a byline, a linked line, its last page named" -m "ReadingBook takes a byline above the title, a snippet for the line under it, and the last page's title; Contents can lead back to an index in place of A new reading; FrontisBorn draws the one sky he was born under, its cited bodies lit, for About this reading." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: A master's page, his reading in the book

`masterReading` turns his kept reading into what the page shows: the book (parsed against `rememberedIds`, so every mark is checked against his life), the facts from the prompt that wrote it, the tally, the figures a remembered reading gets (`frontispieces` with `REMEMBERED_REQUEST`), the opening sentence and the bodies it leans on in order (for the index). `bornLine` gives his two lines of dates; `modelWords` a model's name. `MasterReading.svelte` lays the book out as `ReadingPage.svelte` lays out a visitor's (ruling 2), from his saved chart: his name over the title, his dates with the grade linking to the date note on About this reading (focus moves there), the figures gathering as on a visitor's reading, every note placed `'here'` (no "See it on the chart"), the contents leading back to the index. `AboutReading.svelte` is the last page (comps' decision 10). The data gains `born.place.name` (ruling 4).

**Files:**
- Create: `apps/web/src/lib/saints-and-sages/reading.ts`, `apps/web/src/components/saints/MasterReading.svelte`, `AboutReading.svelte`
- Modify: `apps/web/src/lib/saints-and-sages/masters.ts`, the three `apps/web/src/data/saints-and-sages/<slug>.json`
- Test: `apps/web/src/lib/saints-and-sages/reading.test.ts`, `masters.test.ts`, `apps/web/src/components/saints/MasterReading.browser.test.ts`

**Interfaces:**
- Consumes: `MasterChart`, `parseChart` (Task 1); `byline`, `sub`, `lastTitle`, `back`, `FrontisBorn` (Task 2); `rememberedIds` (plan 1); `bookOf`, `citationsOf`, `plainText`, `parseReading`, `promptFacts`, `frontispieces`, `chartLight`, `citedBodies`, `bandOf`, `constellationOf`, `bodyOfId`, `PRESETS`.
- Produces: in `lib/saints-and-sages/reading.ts`, `REMEMBERED_REQUEST`, `MasterReading` (`title`, `book`, `ids`, `facts`, `count`, `frontis`, `opening`, `cited: { body: SkyBody; n: number }[]`), `masterReading(master, kept, chart)`, `bornLine(master): { born: string; died: string }`, `modelWords(id): string`; `MasterReading.svelte` props `{ master; text; prompt; chart; still? }`; `Master['born']['place']['name']`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/saints/MasterReading.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import chartJson from '../../data/saints-and-sages/yogananda.chart.json';
import masterJson from '../../data/saints-and-sages/yogananda.json';
import prompt from '../../data/saints-and-sages/yogananda.prompt.md?raw';
import text from '../../data/saints-and-sages/yogananda.reading.md?raw';
import { parseChart, parseMaster } from '../../lib/saints-and-sages/masters';
import MasterReading from './MasterReading.svelte';

const master = parseMaster(masterJson, 'yogananda');
const chart = parseChart(chartJson, 'yogananda');
const open = () => render(MasterReading, { master, text, prompt, chart, still: true });

describe("a master's page: his reading, read-only (the Saints & Sages comps' decisions 8 to 10)", () => {
  it('opens on the reading: his name above its title, his dates and their grade, and what it is', async () => {
    await open();
    await expect.element(page.getByText('Paramahansa Yogananda', { exact: true })).toBeVisible();
    await expect
      .element(page.getByRole('heading', { level: 1, name: 'The Water That Learned Its Shape' }))
      .toBeVisible();
    await expect.element(page.getByText(/^Born January 5, 1893, in Gorakhpur/)).toBeVisible();
    await expect.element(page.getByText(/^Died March 7, 1952 · birth time not recorded$/)).toBeVisible();
    await expect
      .element(page.getByText(/written by Claude Opus 5\.5 from his charts, without his\s+name/))
      .toBeVisible();
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
  });

  it('turns from the grade to About this reading, to where his dates come from', async () => {
    // #given his first page
    await open();
    // #when the grade is followed
    await page.getByRole('link', { name: 'The birth date is reported: where it comes from' }).click();
    // #then the last page opens on the date note, which takes focus
    await expect.element(page.getByRole('heading', { level: 2, name: 'About this reading' })).toBeVisible();
    await expect.poll(() => document.activeElement?.id).toBe('date-note');
    await expect.element(page.getByText(/The day usually printed, 5 January/)).toBeVisible();
  });

  it('says on its last page what the model was told, and leads to his episode and to a reading of your own', async () => {
    await open();
    await page.getByRole('link', { name: 'About this reading' }).click();
    await expect.element(page.getByText(/It was not told his name, or where he was born\./)).toBeVisible();
    await expect
      .element(page.getByText('Every claim that rests on the charts ends in a mark: 62 of them, all in his chart.'))
      .toBeVisible();
    await expect.element(page.getByText('The prompt it was given')).toBeVisible();
    await expect
      .element(page.getByRole('link', { name: 'watch it on Saints & Sages' }))
      .toHaveAttribute('href', master.episode.url);
    await expect
      .element(page.getByRole('link', { name: 'on YouTube' }))
      .toHaveAttribute('href', `https://www.youtube.com/watch?v=${master.episode.youtubeId}`);
    await expect.element(page.getByRole('link', { name: 'Read your own birth moment' })).toHaveAttribute('href', '/');
  });

  it('opens a mark’s facts under its sentence, with no way to a chart page he has none of', async () => {
    const { container } = await open();
    (container.querySelector('.pt[data-status="found"]') as HTMLButtonElement).click();
    await expect.element(page.getByRole('note')).toBeVisible();
    expect(page.getByRole('link', { name: 'See it on the chart' }).elements()).toHaveLength(0);
  });

  it('leads back to the index from its contents, with no reading to start and none earlier', async () => {
    await open();
    const contents = page.getByRole('navigation', { name: 'This reading' });
    await expect
      .element(contents.getByRole('link', { name: 'Saints & Sages' }))
      .toHaveAttribute('href', '/saints-and-sages');
    expect(page.getByRole('button', { name: 'A new reading' }).elements()).toHaveLength(0);
    await expect.element(contents.getByRole('button', { name: 'About this reading' })).toBeVisible();
  });

  it('writes nothing to the visitor’s browser storage', async () => {
    // #given an empty browser
    localStorage.clear();
    const before = (await indexedDB.databases()).map((d) => d.name);
    // #when his page opens and a page turns
    await open();
    await page.getByRole('button', { name: /^On to / }).click();
    // #then nothing was kept
    expect(localStorage.length).toBe(0);
    expect((await indexedDB.databases()).map((d) => d.name)).toEqual(before);
  });
});
```

`apps/web/src/lib/saints-and-sages/masters.test.ts`:

```diff
diff --git a/apps/web/src/lib/saints-and-sages/masters.test.ts b/apps/web/src/lib/saints-and-sages/masters.test.ts
index c90192a..a221198 100644
--- a/apps/web/src/lib/saints-and-sages/masters.test.ts
+++ b/apps/web/src/lib/saints-and-sages/masters.test.ts
@@ -18,7 +18,12 @@ function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
       date: '1828-09-30',
       time: { kind: 'rough', time: '09:00', widthMinutes: 60 },
       timeWords: 'about 9 in the morning',
-      place: { query: 'Krishnanagar', state: 'West Bengal', note: 'Born in Ghurni, now part of Krishnanagar.' },
+      place: {
+        query: 'Krishnanagar',
+        state: 'West Bengal',
+        name: 'Ghurni, now Krishnanagar',
+        note: 'Born in Ghurni, now part of Krishnanagar.',
+      },
       grade: 'reported',
       note: 'His own letter of 7 May 1891 gives "May 1826".',
     },
@@ -85,6 +90,13 @@ describe('parseMaster', () => {
     );
   });
 
+  it('names the file when the birthplace has no name for the page to give', () => {
+    const place = { query: 'Krishnanagar', state: 'West Bengal', note: null };
+    expect(() => parseMaster(raw(born({ place })), 'lahiri-mahasaya')).toThrow(
+      'lahiri-mahasaya.json: born.place.name is missing',
+    );
+  });
+
   it('refuses a death before the birth', () => {
     expect(() => parseMaster(raw({ died: { date: '1820-01-01', place: 'Benares' } }), 'lahiri-mahasaya')).toThrow(
       'lahiri-mahasaya.json: died.date comes before born.date',
```

`apps/web/src/lib/saints-and-sages/reading.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChart, parseMaster } from './masters.ts';
import { bornLine, masterReading, modelWords } from './reading.ts';

const read = (name: string): string =>
  readFileSync(new URL(`../../data/saints-and-sages/${name}`, import.meta.url), 'utf8');
const load = (slug: string) => ({
  master: parseMaster(JSON.parse(read(`${slug}.json`)), slug),
  kept: { text: read(`${slug}.reading.md`), prompt: read(`${slug}.prompt.md`) },
  chart: parseChart(JSON.parse(read(`${slug}.chart.json`)), slug),
});
const yogananda = load('yogananda');
const model = masterReading(yogananda.master, yogananda.kept, yogananda.chart);

describe("a master's reading, as his page shows it", () => {
  it('reads his kept reading as a book: its own title and its four sections', () => {
    expect(model.title).toBe('The Water That Learned Its Shape');
    expect(model.book.pages.map((p) => p.title)).toEqual(['The core', 'His gifts', 'Calling', 'Purpose']);
  });

  it('checks every mark against what a remembered reading of him may cite', () => {
    expect(model.count).toMatchObject({ found: 62, total: 62 });
    expect(model.book.pages.flatMap((p) => p.blocks).length).toBeGreaterThan(10);
  });

  it('gives each page the figure the book gives a remembered reading: the key, his channels, the charts', () => {
    expect(model.frontis.map((f) => f.kind)).toEqual(['charts', 'channels', 'charts', 'charts', 'then']);
    expect(model.frontis[0]).toEqual({ kind: 'charts', key: true });
  });

  it('names the facts his marks rest on from the prompt that wrote the reading', () => {
    expect(model.facts.get('bz:day-master:ren')?.[0]?.section).toBe('BaZi');
  });

  it('gives the reading’s opening sentence, tags and all left out', () => {
    expect(model.opening).toBe('He was a man of depth before he was a man of display.');
  });

  it('lists the bodies the reading leans on, in the order it first cites them, each with how often', () => {
    expect(model.cited[0]).toEqual({ body: 'jupiter', n: expect.any(Number) });
    expect(new Set(model.cited.map((c) => c.body)).size).toBe(model.cited.length);
    expect(model.cited.every((c) => c.n > 0)).toBe(true);
  });
});

describe('bornLine', () => {
  it('gives an unknown birth time as not recorded, on the line with his death', () => {
    expect(bornLine(yogananda.master)).toEqual({
      born: 'Born January 5, 1893, in Gorakhpur',
      died: 'Died March 7, 1952 · birth time not recorded',
    });
  });

  it('gives a recorded hour in the source’s own words, on the line with his birth', () => {
    expect(bornLine(load('lahiri-mahasaya').master)).toEqual({
      born: 'Born September 30, 1828, about 9 in the morning, in Ghurni, now Krishnanagar',
      died: 'Died September 26, 1895',
    });
  });
});

describe('modelWords', () => {
  it('names a model as its provider does, and keeps an ID it doesn’t know', () => {
    expect(modelWords('claude-opus-5-5')).toBe('Claude Opus 5.5');
    expect(modelWords('some-new-model')).toBe('some-new-model');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/saints-and-sages` and `pnpm --filter @yuhd/web exec vitest run --project browser src/components/saints/MasterReading.browser.test.ts`
Expected: FAIL: born.place.name missing (2 failed in masters), "Cannot find module './reading.ts'", MasterReading can't be imported.

- [ ] **Step 3: Write the code**

`apps/web/src/components/saints/AboutReading.svelte`:

```svelte
<script lang="ts">
import type { CitationCount } from '../../lib/reading/citations';
import type { Master } from '../../lib/saints-and-sages/masters';
import { modelWords } from '../../lib/saints-and-sages/reading';

/**
 * About this reading, in place of Then and now (the Saints & Sages comps' decision 10): what the model was told and what
 * wrote it, the tally, where his dates come from, the prompt itself folded, his episode, and a reading of your own.
 */
type Props = { master: Master; count: CitationCount; prompt: string };
let { master, count, prompt }: Props = $props();

const reading = $derived(master.reading);
const written = $derived(
  reading
    ? new Date(`${reading.written}T12:00:00Z`).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      })
    : '',
);
</script>

<div class="about">
  {#if reading}
    <p>
      {modelWords(reading.model)} wrote this reading on {written}, from yuhd's remembered prompt, version
      {reading.promptVersion}. It was given his three charts, computed from the sky at his birth, his sex and the dates
      of his birth and death. It was not told his name, or where he was born.
    </p>
  {/if}
  <p>
    Every claim that rests on the charts ends in a mark: {count.total} of them, {count.found === count.total
      ? 'all'
      : count.found} in his chart.
  </p>
  <h3>Where his dates come from</h3>
  <p class="date-note" id="date-note" tabindex="-1"><span class="grade">{master.born.grade}</span> · {master.born.note}</p>
  {#if master.born.place.note}<p class="date-note">{master.born.place.note}</p>{/if}
  <details class="prompt">
    <summary>The prompt it was given</summary>
    <pre>{prompt}</pre>
  </details>
  <p class="onward">
    His episode, “{master.episode.title}”:
    <a class="quiet" href={master.episode.url}>watch it on Saints &amp; Sages</a> or
    <a class="quiet" href={`https://www.youtube.com/watch?v=${master.episode.youtubeId}`}>on YouTube</a>.
  </p>
  <p class="onward"><a class="quiet" href="/">Read your own birth moment</a></p>
</div>

<style>
  .about p {
    max-width: 62ch;
    margin: 0 0 22px;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.58;
    color: rgb(241 234 217 / 0.88);
  }

  h3 {
    margin: 34px 0 10px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .about .date-note {
    font-size: 18px;
    line-height: 1.55;
    color: var(--ink-2);
    outline: none;
  }

  /* Reached from the grade on his first page, the note shows where focus landed, as a fact note opens (DESIGN.md). */
  .date-note:focus-visible,
  .date-note:focus {
    background: linear-gradient(90deg, rgb(255 226 180 / 0.06), transparent 80%);
  }

  .grade {
    font: 520 13px var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .prompt {
    max-width: 62ch;
    margin: 30px 0 28px;
    border-top: 1px solid var(--ink-4);
    border-bottom: 1px solid var(--ink-4);
  }

  summary {
    display: flex;
    gap: 12px;
    align-items: center;
    padding: 14px 0;
    font-size: 18px;
    color: var(--ink-2);
    cursor: pointer;
    list-style: none;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary::before {
    content: '';
    width: 7px;
    height: 7px;
    border-right: 1px solid currentcolor;
    border-bottom: 1px solid currentcolor;
    transform: rotate(-45deg);
    transition: transform 0.3s var(--ease-out);
  }

  .prompt[open] summary::before {
    transform: rotate(45deg);
  }

  pre {
    max-height: 420px;
    margin: 0 0 18px;
    overflow: auto;
    font: 380 15px/1.6 var(--face);
    white-space: pre-wrap;
    color: var(--ink-3);
  }

  .about .onward {
    margin: 0 0 12px;
    font-size: 19px;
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
</style>
```

`apps/web/src/components/saints/MasterReading.svelte`:

```svelte
<script lang="ts">
import { tick } from 'svelte';
import type { SkyBody } from '../../lib/chart/links';
import { PHONE_MAX_WIDTH } from '../../lib/chart/sky-view';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
import { bandOf, citedBodies } from '../../lib/reading/band';
import { citationsOf, pageTitles } from '../../lib/reading/book';
import { constellationOf } from '../../lib/reading/constellation';
import { chartLight } from '../../lib/reading/frontis';
import type { Master, MasterChart } from '../../lib/saints-and-sages/masters';
import { bornLine, masterReading, modelWords } from '../../lib/saints-and-sages/reading';
import Gather from '../chart/Gather.svelte';
import Contents from '../reading/Contents.svelte';
import FrontisBorn from '../reading/FrontisBorn.svelte';
import FrontisChannels from '../reading/FrontisChannels.svelte';
import FrontisCharts from '../reading/FrontisCharts.svelte';
import ReadingBand from '../reading/ReadingBand.svelte';
import ReadingBook from '../reading/ReadingBook.svelte';
import ReadingBraid from '../reading/ReadingBraid.svelte';
import ReadingConstellation from '../reading/ReadingConstellation.svelte';
import ReadingThreads from '../reading/ReadingThreads.svelte';
import AboutReading from './AboutReading.svelte';

/**
 * A master's page (the Saints & Sages comps' decisions 8 to 10): his kept reading in the reading book, read-only, laid
 * out as the reading page lays out a visitor's (the band, the threads, the contents, the braid, the constellation),
 * with his name and dates on the first page and About this reading last. Everything it draws comes from his saved
 * chart and kept reading, so no engine runs; it keeps nothing in the visitor's browser.
 */
type Props = { master: Master; text: string; prompt: string; chart: MasterChart; still?: boolean };
let { master, text, prompt, chart, still = prefersStill() }: Props = $props();

const ABOUT = 'About this reading';
const FIGURE_GATHER_MS = 1100;

function prefersStill(): boolean {
  return new URLSearchParams(location.search).has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const model = $derived(masterReading(master, { text, prompt }, chart));
const lines = $derived(bornLine(master));
const pages = $derived(model.book.pages);
const leanedOn = $derived<SkyBody[]>(model.cited.map((c) => c.body));
let page = $state(0);
let view = $state(0);
let visited = $state.raw<ReadonlySet<number>>(new Set([0]));
let book = $state<ReadingBook | null>(null);

$effect(() => {
  if (!visited.has(page)) visited = new Set([...visited, page]);
});

/** The page's bodies; About this reading lights every body the reading leans on. */
const lit = $derived(page < pages.length ? citedBodies(pages[page]?.blocks ?? []) : leanedOn);
const band = $derived(view > 0 ? bandOf(chart.positions, lit, view) : null);
const constellation = $derived(constellationOf(pages, page, chart.positions));
const starsLine = $derived(
  page >= pages.length
    ? 'Its constellation, complete'
    : `Its constellation: ${constellation.seen} of ${constellation.all} star${constellation.all === 1 ? '' : 's'} so far`,
);
const foundOn = (at: number): string[] =>
  citationsOf(pages[at]?.blocks ?? []).flatMap((c) => (c.status === 'found' ? [c.id] : []));

/** The grade's link: to About this reading, where his dates' sources are, with focus on them. */
async function toDateNote(): Promise<void> {
  await book?.turn(pages.length);
  await tick();
  const note = document.getElementById('date-note');
  note?.scrollIntoView({ block: 'center', behavior: 'instant' });
  note?.focus({ preventScroll: true });
}
</script>

{#snippet byline()}<p class="byline">{master.name}</p>{/snippet}

{#snippet sub()}
  <p class="born">
    <span
      >{lines.born}
      <a
        class="quiet grade"
        href="#date-note"
        aria-label={`The birth date is ${master.born.grade}: where it comes from`}
        onclick={(event) => {
          event.preventDefault();
          void toDateNote();
        }}>{master.born.grade}</a
      ></span
    >
    <span>{lines.died}</span>
  </p>
  <p class="what">
    A reading of his birth moment, written by {modelWords(master.reading?.model ?? '')} from his charts, without his
    name.
    <a
      class="quiet"
      href="#about"
      onclick={(event) => {
        event.preventDefault();
        void book?.turn(pages.length);
      }}>{ABOUT}</a
    >
  </p>
{/snippet}

{#snippet last()}<AboutReading {master} count={model.count} {prompt} />{/snippet}

{#snippet figure(at: number)}
  {@const shown = model.frontis[at]}
  <!-- Each page's figure gathers from stardust as the page comes in, as on a visitor's reading. -->
  {#if at === pages.length}
    <Gather {still} seed={at + 1} duration={FIGURE_GATHER_MS}>
      <FrontisBorn
        positions={chart.positions}
        lit={leanedOn}
        caption={view < 500 ? 'the sky he was born under' : 'the sky he was born under, as the reading drew on it'}
      />
    </Gather>
  {:else if shown}
    <Gather {still} seed={at + 1} duration={FIGURE_GATHER_MS}>
      {#if shown.kind === 'channels'}
        <FrontisChannels envelope={chart.envelope} />
      {:else}
        <FrontisCharts
          envelope={chart.envelope}
          light={chartLight(foundOn(at), chart.envelope)}
          key={shown.kind === 'charts' && shown.key}
        />
      {/if}
    </Gather>
  {/if}
{/snippet}

<svelte:window bind:innerWidth={view} />

<a class="skip" href="#master-page">Skip to the page</a>
<div class="reading-screen">
  <ReadingBand {band} {still} />
  <ReadingThreads homes={band?.homes ?? null} redraw={page} />
  <header class="head">
    <a class="brand" href="/" aria-label="yuhd, home">
      <svg viewBox={MARK_VIEW_BOX} fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
          <path d={MARK_PATHS.loop}></path>
          <path d={MARK_PATHS.meridian}></path>
        </g>
        <circle cx={MARK_SUN.cx} cy={MARK_SUN.cy} r="6.5" fill="var(--ember)"></circle>
      </svg>yuhd
    </a>
    <p class="running">{master.name} · {model.title}</p>
    <nav aria-label="Site">
      <a class="quiet" href="/saints-and-sages">Saints &amp; Sages</a>
      <a class="quiet" href="/profiles">Your profiles</a>
    </nav>
  </header>
  <div class="book">
    <Contents
      pages={pageTitles(pages, ABOUT)}
      current={page}
      {visited}
      earlier={[]}
      onMenu={false}
      onturn={(to) => void book?.turn(to)}
      onopen={() => {}}
      onnew={() => {}}
      back={{ href: '/saints-and-sages', label: 'Saints & Sages' }}
    />
    <main class="page" id="master-page" tabindex="-1">
      <div class="gutter"><ReadingBraid redraw={page} phone={view < PHONE_MAX_WIDTH} /></div>
      <ReadingBook
        bind:this={book}
        bind:page
        title={model.title}
        {byline}
        {sub}
        {pages}
        {last}
        lastTitle={ABOUT}
        {figure}
        facts={model.facts}
        place={() => 'here'}
        href={() => ''}
        {still}
      />
    </main>
    {#if constellation.all > 0}
      <div class="aside">
        <ReadingConstellation {constellation} />
        <p class="caption">{starsLine}</p>
      </div>
    {/if}
  </div>
</div>

<style>
  /* The reading screen's frame, as the reading page lays out a visitor's reading (ReadingPage.svelte). */
  .skip {
    position: absolute;
    left: -9999px;
  }

  .skip:focus {
    top: 24px;
    left: var(--gutter);
    z-index: 9;
    color: var(--ink);
  }

  .head {
    position: relative;
    z-index: 3;
    display: flex;
    gap: 24px;
    align-items: baseline;
    padding: 86px var(--gutter) 0;
  }

  .brand {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    font-size: 24px;
    color: var(--ink);
    text-decoration: none;
  }

  .brand svg {
    width: 24px;
    height: 28px;
  }

  .running {
    flex: 1;
    margin: 0;
    font-size: 16px;
    font-style: italic;
    text-align: center;
    color: var(--ink-3);
  }

  nav {
    display: flex;
    gap: 26px;
    font-size: 17px;
    color: var(--ink-2);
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

  .book {
    display: grid;
    grid-template-columns: 220px minmax(0, 660px);
    column-gap: 92px;
    justify-content: center;
    padding: 64px var(--gutter) 96px;
  }

  .page {
    position: relative;
    min-width: 0;
    outline: none;
  }

  .aside {
    grid-column: 2;
    max-width: 280px;
    margin-top: 32px;
  }

  .caption {
    margin: 8px 0 0;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
    text-align: center;
  }

  .gutter {
    position: absolute;
    top: 0;
    bottom: 0;
    left: -78px;
    width: 64px;
  }

  @media (min-width: 1400px) {
    .book {
      grid-template-columns: 220px minmax(0, 660px) 220px;
    }

    .aside {
      grid-row: 1;
      grid-column: 3;
      max-width: none;
      margin-top: 0;
      padding-top: 12px;
    }
  }

  @media (max-width: 859.98px) {
    .running {
      display: none;
    }

    .head {
      justify-content: space-between;
    }

    nav {
      gap: 18px;
      font-size: 16px;
    }

    .book {
      display: block;
      padding: 28px var(--gutter) 72px 34px;
    }

    .aside {
      max-width: 240px;
      margin: 40px auto 0;
    }

    .gutter {
      left: -28px;
      width: 22px;
    }
  }

  /* His page's first lines (the comps' decision 8): his name over the title, his dates and their grade, what it is. */
  .byline {
    order: -1;
    margin: 0 0 10px;
    font-size: 24px;
    font-weight: 330;
    line-height: 1.3;
    color: var(--ink-2);
  }

  .born {
    margin: 6px 0 8px;
    font-size: 18px;
    line-height: 1.5;
    color: var(--ink-2);
    font-feature-settings: 'lnum', 'tnum';
  }

  .born span {
    display: block;
    text-wrap: pretty;
  }

  .grade {
    margin-left: 4px;
    font: 520 13px var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
  }

  .what {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .what .quiet {
    font-style: normal;
  }
</style>
```

`apps/web/src/data/saints-and-sages/lahiri-mahasaya.json`:

```diff
diff --git a/apps/web/src/data/saints-and-sages/lahiri-mahasaya.json b/apps/web/src/data/saints-and-sages/lahiri-mahasaya.json
index f44248f..a4abad0 100644
--- a/apps/web/src/data/saints-and-sages/lahiri-mahasaya.json
+++ b/apps/web/src/data/saints-and-sages/lahiri-mahasaya.json
@@ -15,6 +15,7 @@
     "place": {
       "query": "Krishnanagar",
       "state": "West Bengal",
+      "name": "Ghurni, now Krishnanagar",
       "note": "He was born in Ghurni, now part of Krishnanagar. Ghurni isn't in the place list, so the chart is cast for Krishnanagar."
     },
     "grade": "reported",
```

`apps/web/src/data/saints-and-sages/sri-yukteswar.json`:

```diff
diff --git a/apps/web/src/data/saints-and-sages/sri-yukteswar.json b/apps/web/src/data/saints-and-sages/sri-yukteswar.json
index 16f63b9..972af72 100644
--- a/apps/web/src/data/saints-and-sages/sri-yukteswar.json
+++ b/apps/web/src/data/saints-and-sages/sri-yukteswar.json
@@ -13,6 +13,7 @@
     "place": {
       "query": "Serampore",
       "state": "West Bengal",
+      "name": "Serampore",
       "note": null
     },
     "grade": "reported",
```

`apps/web/src/data/saints-and-sages/yogananda.json`:

```diff
diff --git a/apps/web/src/data/saints-and-sages/yogananda.json b/apps/web/src/data/saints-and-sages/yogananda.json
index 2fa98ea..26e76b4 100644
--- a/apps/web/src/data/saints-and-sages/yogananda.json
+++ b/apps/web/src/data/saints-and-sages/yogananda.json
@@ -13,6 +13,7 @@
     "place": {
       "query": "Gorakhpur",
       "state": "Uttar Pradesh",
+      "name": "Gorakhpur",
       "note": null
     },
     "grade": "reported",
```

`apps/web/src/lib/saints-and-sages/masters.ts`:

```diff
diff --git a/apps/web/src/lib/saints-and-sages/masters.ts b/apps/web/src/lib/saints-and-sages/masters.ts
index b02b146..8a4e67f 100644
--- a/apps/web/src/lib/saints-and-sages/masters.ts
+++ b/apps/web/src/lib/saints-and-sages/masters.ts
@@ -21,8 +21,11 @@ export type Master = {
     time: TimeMode;
     /** The birth time in the source's own words, when it gives one ("about 9 in the morning"). */
     timeWords: string | null;
-    /** What to search the place list for, the state its label must name, and a note when the chart's place differs. */
-    place: { query: string; state: string; note: string | null };
+    /**
+     * What to search the place list for, the state its label must name, the birthplace as his page names it ("Ghurni,
+     * now Krishnanagar"), and a note when the chart's place differs.
+     */
+    place: { query: string; state: string; name: string; note: string | null };
     grade: Grade;
     /** Where the date comes from and what disputes it, as the episode's ledger gives them. */
     note: string;
@@ -103,7 +106,12 @@ export function parseMaster(raw: unknown, file: string): Master {
       date: bornDate,
       time: timeMode(at('born.time')) ?? fail('born.time is not a birth time the site reads'),
       timeWords: textOrNull('born.timeWords'),
-      place: { query: text('born.place.query'), state: text('born.place.state'), note: textOrNull('born.place.note') },
+      place: {
+        query: text('born.place.query'),
+        state: text('born.place.state'),
+        name: text('born.place.name'),
+        note: textOrNull('born.place.note'),
+      },
       grade: oneOf('born.grade', GRADES),
       note: text('born.note'),
     },
```

`apps/web/src/lib/saints-and-sages/reading.ts`:

```ts
import { bodyOfId, type SkyBody } from '../chart/links.ts';
import { type Book, bookOf, citationsOf, plainText } from '../reading/book.ts';
import { type CitationCount, checkCitations, countCitations } from '../reading/citations.ts';
import { type Frontis, frontispieces } from '../reading/frontis.ts';
import { parseReading } from '../reading/markdown.ts';
import type { ReadingRequest } from '../reading/menu.ts';
import { type PromptFact, promptFacts } from '../reading/notes.ts';
import { PRESETS } from '../reading/own-key/presets.ts';
import { rememberedIds } from '../reading/remembered.ts';
import type { Master, MasterChart } from './masters.ts';

/** What write:masters asks every remembered reading for (spec §3), so the book gives each section its question's figure. */
export const REMEMBERED_REQUEST: ReadingRequest = {
  ticks: ['gifts', 'calling', 'purpose'],
  voice: 'gentle',
  question: '',
  child: false,
};

export type MasterReading = {
  title: string;
  book: Book;
  /** Every fact a remembered reading of him may cite. */
  ids: ReadonlySet<string>;
  /** The facts his marks rest on, as the prompt that wrote the reading gave them. */
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  count: CitationCount;
  /** A figure for each page, then one for the last; his page draws About this reading's own. */
  frontis: Frontis[];
  /** The reading's first sentence, for the index. */
  opening: string;
  /** The bodies the reading leans on, in the order it first cites them, each with how often (the index's constellation). */
  cited: { body: SkyBody; n: number }[];
};

/** A master's kept reading as his page and the index show it, checked against the facts of his life. */
export function masterReading(
  master: Master,
  kept: { text: string; prompt: string },
  chart: MasterChart,
): MasterReading {
  const ids = new Set(rememberedIds(chart.envelope, master.died.date));
  const blocks = parseReading(kept.text, ids);
  const book = bookOf(blocks);
  const cited: { body: SkyBody; n: number }[] = [];
  for (const c of citationsOf(blocks)) {
    const body = c.status === 'found' ? bodyOfId(c.id) : null;
    if (!body) continue;
    const seen = cited.find((x) => x.body === body);
    if (seen) seen.n += 1;
    else cited.push({ body, n: 1 });
  }
  const first = book.pages[0]?.blocks.find((b) => b.kind === 'paragraph');
  const words = first && first.kind === 'paragraph' ? plainText(first.children).replace(/\s+/g, ' ').trim() : '';
  return {
    title: book.title ?? master.name,
    book,
    ids,
    facts: promptFacts(kept.prompt),
    count: countCitations(checkCitations(kept.text, ids)),
    frontis: frontispieces(book.pages, REMEMBERED_REQUEST, chart.envelope),
    opening: words.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? words,
    cited,
  };
}

const longDate = (iso: string): string =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

/** His page's two lines of dates (the comps' decision 8): his birth, with a recorded hour; his death, or the time unknown. */
export function bornLine(master: Master): { born: string; died: string } {
  const hour = master.born.timeWords ? `, ${master.born.timeWords}` : '';
  return {
    born: `Born ${longDate(master.born.date)}${hour}, in ${master.born.place.name}`,
    died: `Died ${longDate(master.died.date)}${master.born.timeWords ? '' : ' · birth time not recorded'}`,
  };
}

/** A model as its provider names it ("Claude Opus 5.5"), or its ID when no preset names it. */
export function modelWords(id: string): string {
  for (const preset of PRESETS) {
    const name = preset.names?.[id];
    if (name) return name;
  }
  return id;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: the same
Expected: PASS: src/lib/saints-and-sages 69 node tests with reading.test 9; MasterReading 12 (both browsers).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web biome.json
git commit -m "feat(web): a master's page, his reading in the book, read-only" -m "MasterReading lays out his kept reading as the reading page lays out a visitor's, from his saved chart and kept prompt: his name over the title, his dates with their grade linking to where they come from, the book's figures for a remembered reading, About this reading last, the way back to the index. It writes nothing to the visitor's browser. The master's data gains the birthplace as his page names it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 4: The index and the masters' pages, on the site

`load.ts` reads the data folder through `import.meta.glob` (a master's page needs his kept reading, its prompt and his saved chart) and the undated masters' file (ruling 5); `indexEntries` keeps what the index shows and draws, nothing of the book; `sky.ts` is the index's geometry from the comp, pure: one zodiac with Aries at the left, the nine bodies, the Sun lit and named, an unknown time's Moon as the arc of its day (labeled when long enough, kept on the page at the edges), the reading's constellation woven over and under the path, the signs once, the lives on a ruler of years; `articleOf` is a reading as plain text, each run of tags one note of the placements it names. `SaintsIndex.svelte` renders its words on the server and draws the skies once it knows its width; hovering or focusing an entry lights its constellation and its life, a screen with no hover lights the entry nearest its middle, and the skies arrive oldest first unless motion is reduced. The routes: `/saints-and-sages` and `/saints-and-sages/<slug>` (his reading as plain text in `noscript`, then the book). The footer links the index; the sitemap lists the pages. Classes the site stylesheet owns (`.sky`, `.caps`) are not reused; the signs are SVG text placed by `x` (no style attribute).

**Files:**
- Create: `apps/web/src/lib/saints-and-sages/load.ts`, `index-entries.ts`, `sky.ts`, `article.ts`; `apps/web/src/components/saints/SaintsIndex.svelte`, `IndexSky.svelte`, `LivesRuler.svelte`; `apps/web/src/pages/saints-and-sages/index.astro`, `[slug].astro`; `apps/web/src/data/saints-and-sages-undated.json`
- Modify: `apps/web/src/components/SiteFooter.astro`, `apps/web/src/pages/sitemap.xml.ts`, `apps/web/src/components/saints/MasterReading.svelte` (the constellation in an `aside`)
- Test: `apps/web/src/lib/saints-and-sages/load.test.ts`, `index-entries.test.ts`, `sky.test.ts`, `article.test.ts`, `apps/web/src/components/saints/SaintsIndex.browser.test.ts`, `apps/web/e2e/saints-and-sages.spec.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3; `HD_BODY_NAMES`, `MARK_PATHS`, `MARK_SUN`, `MARK_VIEW_BOX`.
- Produces: `MasterPage`, `Undated`, `masterPages()`, `parseUndated(raw)`, `undatedMasters()` in `load.ts`; `IndexEntry`, `indexEntries(pages)`; `IndexSky`, `indexSky(positions, moon, cited, { width, phone })`, `signLabels(width, phone)`, `livesRuler(lives, width, phone)`, `skyX(lon, width)`, `SKY_HEIGHT`, `PHONE_SKY_HEIGHT` in `sky.ts`; `Run`, `ArticleBlock`, `ArticlePage`, `articleOf(model)` in `article.ts`; the two routes.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/saints-and-sages.spec.ts`:

```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// The Saints & Sages pages (spec §8): the index, a master's page with and without script, and what neither may do.

test('the index lists the masters oldest first, each opening his reading, and closes on the undated', async ({
  page,
}) => {
  await page.goto('/saints-and-sages?still');
  const links = page.locator('.entry a');
  await expect(links).toHaveCount(3);
  expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')))).toEqual([
    '/saints-and-sages/lahiri-mahasaya',
    '/saints-and-sages/sri-yukteswar',
    '/saints-and-sages/yogananda',
  ]);
  await expect(page.locator('.entry .birth-sky')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Also in the series' })).toBeVisible();
});

test('a master’s reading is in the page itself, for a browser that runs no script', async ({ browser, baseURL }) => {
  // #given a browser with script turned off
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  // #when Yogananda's page opens
  await page.goto(`${baseURL}/saints-and-sages/yogananda`);
  // #then his reading reads as text, its marks named
  await expect(page.getByRole('heading', { level: 1, name: 'The Water That Learned Its Shape' })).toBeVisible();
  await expect(page.getByText(/He was a man of depth before he was a man of display\./)).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Purpose' })).toBeVisible();
  await context.close();
});

test('a master’s page turns as a book and keeps nothing in the visitor’s browser', async ({ page }) => {
  await page.goto('/saints-and-sages/sri-yukteswar?still');
  await expect(page.getByRole('heading', { level: 1, name: "A Steady Flame in a Ram's Season" })).toBeVisible();
  await page.getByRole('button', { name: /^On to / }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'His gifts' })).toBeVisible();
  const kept = await page.evaluate(async () => ({
    local: localStorage.length,
    databases: (await indexedDB.databases()).map((d) => d.name),
  }));
  expect(kept).toEqual({ local: 0, databases: [] });
});

test('the index and a master’s page pass axe', async ({ page }) => {
  await page.goto('/saints-and-sages?still');
  await expect(page.locator('.entry .birth-sky')).toHaveCount(3);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/saints-and-sages/lahiri-mahasaya?still');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('every page’s footer leads to the index, and the sitemap lists it and each master', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('footer').getByRole('link', { name: 'Saints & Sages' })).toHaveAttribute(
    'href',
    '/saints-and-sages',
  );
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of [
    'saints-and-sages',
    'saints-and-sages/lahiri-mahasaya',
    'saints-and-sages/sri-yukteswar',
    'saints-and-sages/yogananda',
  ]) {
    expect(sitemap).toContain(`<loc>https://yuhd.com/${path}</loc>`);
  }
});
```

`apps/web/src/components/saints/SaintsIndex.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { indexEntries } from '../../lib/saints-and-sages/index-entries';
import { masterPages, undatedMasters } from '../../lib/saints-and-sages/load';
import SaintsIndex from './SaintsIndex.svelte';

async function open(still = true, width = 1280) {
  await page.viewport(width, 900);
  return render(SaintsIndex, { entries: indexEntries(masterPages()), undated: undatedMasters(), still });
}

describe('the Saints & Sages index (the comps’ decisions 1 to 7)', () => {
  it('lists every master oldest first, each entry opening his reading', async () => {
    await open();
    const links = page.getByRole('link', { name: /Lahiri Mahasaya|Sri Yukteswar|Paramahansa Yogananda/ });
    expect(links.elements().map((a) => a.getAttribute('href'))).toEqual([
      '/saints-and-sages/lahiri-mahasaya',
      '/saints-and-sages/sri-yukteswar',
      '/saints-and-sages/yogananda',
    ]);
    await expect.element(page.getByText('The Water That Learned Its Shape')).toBeVisible();
    await expect.element(page.getByText('He was a man of depth before he was a man of display.')).toBeVisible();
    await expect.element(page.getByText('1893 – 1952 · 62 marks, all in his chart')).toBeVisible();
  });

  it('draws every sky on one zodiac once it has its width: twelve ticks each, the Sun named in each', async () => {
    const { container } = await open();
    await expect.poll(() => container.querySelectorAll('.birth-sky .tick').length).toBe(36);
    expect(container.querySelectorAll('.birth-sky .sun-word')).toHaveLength(3);
    expect([...container.querySelectorAll('.signs text')].map((s) => s.textContent)[0]).toBe('aries');
  });

  it('draws an unknown birth time’s Moon as the arc of its day', async () => {
    const { container } = await open();
    await expect.poll(() => container.querySelectorAll('.birth-sky .moon').length).toBe(3);
    expect([...container.querySelectorAll('.birth-sky .moon-word')].map((w) => w.textContent)).toEqual([
      'the Moon, somewhere that day',
      'the Moon, somewhere that day',
    ]);
  });

  it('draws an entry’s constellation when it is hovered or focused, and lights its life on the ruler', async () => {
    const { container } = await open();
    const entry = () => container.querySelector('[data-slug="yogananda"]');
    await userEvent.hover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    await expect.poll(() => entry()?.classList.contains('lit')).toBe(true);
    expect(entry()?.querySelectorAll('.arc').length).toBeGreaterThan(2);
    expect(container.querySelector('.lives [data-life="yogananda"]')?.classList.contains('lit')).toBe(true);
    await userEvent.unhover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    (container.querySelector('[data-slug="sri-yukteswar"] a') as HTMLAnchorElement).focus();
    await expect
      .poll(() => container.querySelector('[data-slug="sri-yukteswar"]')?.classList.contains('lit'))
      .toBe(true);
  });

  it('closes on the masters the series has no dated birth for, a sky that can’t be drawn', async () => {
    await open();
    await expect.element(page.getByRole('heading', { name: 'Also in the series' })).toBeVisible();
    expect(page.getByText(/No dated birth, so there is no sky to read\./).elements()).toHaveLength(2);
    await expect
      .element(page.getByRole('link', { name: 'His episode (Laozi)' }))
      .toHaveAttribute('href', 'https://walktalkmeditate.com/saints-and-sages/laozi');
  });

  it('shows every sky at once, with nothing arriving, when motion is reduced', async () => {
    const { container } = await open(true);
    expect(container.querySelector('.arriving')).toBeNull();
  });

  it('lets the skies arrive one after another, oldest first, when motion is allowed', async () => {
    const { container } = await open(false);
    await expect.poll(() => container.querySelectorAll('.entry.arrived').length, { timeout: 4000 }).toBe(3);
  });

  it('names the signs in three letters and the Moon’s day shortly on a phone', async () => {
    const { container } = await open(true, 390);
    await expect.poll(() => [...container.querySelectorAll('.signs text')].map((s) => s.textContent)[0]).toBe('ari');
    expect([...container.querySelectorAll('.birth-sky .moon-word')].map((w) => w.textContent)[0]).toBe(
      'the Moon, that day',
    );
  });
});
```

`apps/web/src/lib/saints-and-sages/article.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { articleOf } from './article.ts';
import { masterPages } from './load.ts';

const yogananda = masterPages().find((p) => p.master.slug === 'yogananda');
if (!yogananda) throw new Error('no Yogananda page');
const article = articleOf(yogananda.model);

describe('a master’s reading as plain text, for a visitor with no JavaScript (spec §6.2)', () => {
  it('keeps every page, under its title', () => {
    expect(article.map((p) => p.title)).toEqual(['The core', 'His gifts', 'Calling', 'Purpose']);
  });

  it('shows each mark as the placement it names, in place of its tag', () => {
    const runs = article.flatMap((p) => p.blocks).flatMap((b) => (b.kind === 'list' ? b.items.flat() : b.runs));
    expect(runs.some((r) => r.cite && r.text.includes('壬 rén'))).toBe(true);
    expect(runs.every((r) => !r.text.includes('⟦'))).toBe(true);
  });

  it('gathers a run of tags into one note of the placements, as the book gathers them into one mark', () => {
    const first = article.flatMap((p) => p.blocks).find((b) => b.kind !== 'list' && b.runs.some((r) => r.cite));
    if (!first || first.kind === 'list') throw new Error('expected a paragraph with marks');
    const cites = first.runs.filter((r) => r.cite);
    expect(cites.length).toBeGreaterThan(0);
    expect(cites.every((r) => r.text.startsWith(' (') && r.text.endsWith(')'))).toBe(true);
  });

  it('keeps the reading’s emphasis', () => {
    expect(
      articleOf({
        ...yogananda.model,
        book: {
          title: 'T',
          pages: [
            {
              title: 'P',
              blocks: [
                { kind: 'paragraph', children: [{ kind: 'em', children: [{ kind: 'text', text: 'quietly' }] }] },
              ],
            },
          ],
        },
      })[0]?.blocks[0],
    ).toEqual({ kind: 'p', runs: [{ text: 'quietly', em: true, strong: false, cite: false }] });
  });
});
```

`apps/web/src/lib/saints-and-sages/index-entries.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { indexEntries } from './index-entries.ts';
import { masterPages } from './load.ts';

describe('indexEntries', () => {
  it('gives the index what each entry shows and draws, and nothing of the book', () => {
    const [first] = indexEntries(masterPages());
    expect(first).toMatchObject({
      slug: 'lahiri-mahasaya',
      name: 'Lahiri Mahasaya',
      born: 1828,
      died: 1895,
      title: 'The Corrector Who Waited to Be Asked',
      opening: 'These charts describe a man whose mind leaned toward diagnosis.',
      count: { found: 69, total: 69 },
    });
    expect(first?.moon).toHaveLength(2);
    expect(Object.keys(first ?? {})).not.toContain('envelope');
  });
});
```

`apps/web/src/lib/saints-and-sages/load.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { masterPages, parseUndated, undatedMasters } from './load.ts';

describe('masterPages', () => {
  it('gives a page to every master with a kept reading, oldest birth first', () => {
    expect(masterPages().map((p) => p.master.slug)).toEqual(['lahiri-mahasaya', 'sri-yukteswar', 'yogananda']);
  });

  it('carries each page’s kept reading, its prompt, its saved chart and its reading checked', () => {
    for (const p of masterPages()) {
      expect(p.text.startsWith('# '), p.master.slug).toBe(true);
      expect(p.prompt.startsWith('# A reading of one birth moment'), p.master.slug).toBe(true);
      expect(p.chart.positions.sun, p.master.slug).toBeDefined();
      expect(p.model.count.found, p.master.slug).toBe(p.model.count.total);
    }
  });
});

describe('the undated masters', () => {
  it('names the series’ masters with no dated birth, with their eras as the series gives them', () => {
    expect(undatedMasters().map((u) => u.name)).toEqual(['Laozi', 'The Buddha']);
  });

  it('refuses an entry whose episode is not a Saints & Sages page', () => {
    expect(() => parseUndated([{ name: 'Laozi', era: 'x', episode: 'https://example.com/laozi' }])).toThrow(
      'saints-and-sages-undated.json: entry 1 has no episode under https://walktalkmeditate.com/saints-and-sages/',
    );
  });
});
```

`apps/web/src/lib/saints-and-sages/sky.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { indexSky, livesRuler, signLabels, skyX } from './sky.ts';

const SKY = {
  sun: { lon: 187, lat: 0 },
  moon: { lon: 89, lat: 0 },
  mercury: { lon: 204, lat: 0 },
  venus: { lon: 141, lat: 0 },
  mars: { lon: 291, lat: 0 },
  jupiter: { lon: 225, lat: 0 },
  saturn: { lon: 122, lat: 0 },
  uranus: { lon: 298, lat: 0 },
  'north-node': { lon: 197, lat: 0 },
  'south-node': { lon: 17, lat: 0 },
  earth: { lon: 7, lat: 0 },
};
const WIDE = { width: 1200, phone: false };

describe('one zodiac for every sky (the comps’ decision 2)', () => {
  it('puts 0° Aries at the left edge and runs the longitudes across the width', () => {
    expect([skyX(0, 1200), skyX(90, 1200), skyX(359.9, 1200), skyX(-10, 1200)].map(Math.round)).toEqual([
      0, 300, 1200, 1167,
    ]);
  });

  it('ticks each sign’s start, twelve of them', () => {
    expect(indexSky(SKY, null, [], WIDE).ticks).toHaveLength(12);
  });

  it('names the signs once, at the middle of each, in three letters on a phone', () => {
    expect(
      signLabels(1200, false)
        .map((s) => s.text)
        .slice(0, 2),
    ).toEqual(['aries', 'taurus']);
    expect(
      signLabels(360, true)
        .map((s) => s.text)
        .slice(0, 2),
    ).toEqual(['ari', 'tau']);
    expect(Math.round(signLabels(1200, false)[0]?.x ?? 0)).toBe(50);
  });
});

describe('a birth sky on the index (the comps’ decisions 1, 3 and 4)', () => {
  it('draws the nine bodies of the comps, the Sun lit and named apart from the rest', () => {
    const sky = indexSky(SKY, null, [], WIDE);
    expect(sky.bodies.map((b) => b.body).sort()).toEqual(
      ['jupiter', 'mars', 'mercury', 'moon', 'north-node', 'saturn', 'south-node', 'venus'].sort(),
    );
    expect(sky.sun.label.text).toBe('the Sun');
  });

  it('draws an exact time’s Moon as a point, and an unknown time’s as the arc of the day, labeled', () => {
    expect(indexSky(SKY, null, [], WIDE).moon).toBeNull();
    const arc = indexSky(SKY, [327, 341], [], WIDE).moon;
    expect(arc?.word?.text).toBe('the Moon, somewhere that day');
    expect(indexSky(SKY, [327, 341], [], { width: 360, phone: true }).moon?.word?.text).toBe('the Moon, that day');
  });

  it('leaves a tiny arc, two hours of the Moon, unlabeled', () => {
    expect(indexSky(SKY, [88.05, 89.08], [], WIDE).moon?.word).toBeNull();
  });

  it('keeps the Moon’s word on the page at the right edge', () => {
    const word = indexSky(SKY, [348, 359], [], WIDE).moon?.word;
    expect(word).toMatchObject({ x: 1200, anchor: 'end' });
  });

  it('joins the bodies the reading leans on, in the order it cites them, woven over and under the path', () => {
    // #given a reading that cites Mercury, then Jupiter, then Mars
    const cited = [
      { body: 'mercury' as const, n: 3 },
      { body: 'jupiter' as const, n: 1 },
      { body: 'mars' as const, n: 2 },
    ];
    const sky = indexSky(SKY, null, cited, WIDE);
    // #then two arcs, the first over the path and the second under it, and the three named
    expect(sky.arcs).toHaveLength(2);
    const lifts = sky.arcs.map((d) => Number(d.split(' Q ')[1]?.split(' ')[1]));
    expect(lifts[0]).toBeLessThan(lifts[1] ?? 0);
    expect(sky.names.map((n) => n.text)).toEqual(['Mercury', 'Jupiter', 'Mars']);
    expect(sky.bodies.find((b) => b.body === 'mercury')).toMatchObject({ cited: true });
  });
});

describe('their lives on a ruler of years (the comps’ decision 5)', () => {
  const lives = [
    { slug: 'a', name: 'Lahiri Mahasaya', born: 1828, died: 1895 },
    { slug: 'b', name: 'Paramahansa Yogananda', born: 1893, died: 1952 },
  ];

  it('runs from 1820 to 1960, marked every twenty years', () => {
    expect(livesRuler(lives, 700, false).ticks.map((t) => t.label)).toEqual([
      '1820',
      '1840',
      '1860',
      '1880',
      '1900',
      '1920',
      '1940',
      '1960',
    ]);
  });

  it('draws each life as a span from birth to death, its name before it, or over it on a phone', () => {
    const wide = livesRuler(lives, 700, false).spans[0];
    expect(wide?.x2).toBeGreaterThan(wide?.x1 ?? 0);
    expect(wide?.label.anchor).toBe('end');
    expect(livesRuler(lives, 360, true).spans[0]?.label.anchor).toBe('start');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/saints-and-sages` and `pnpm --filter @yuhd/web exec vitest run --project browser src/components/saints/SaintsIndex.browser.test.ts`
Expected: FAIL: the four modules can't be found; SaintsIndex can't be imported.

- [ ] **Step 3: Write the code**

`apps/web/src/components/SiteFooter.astro`:

```diff
diff --git a/apps/web/src/components/SiteFooter.astro b/apps/web/src/components/SiteFooter.astro
index 438cd97..88c2bc7 100644
--- a/apps/web/src/components/SiteFooter.astro
+++ b/apps/web/src/components/SiteFooter.astro
@@ -7,7 +7,7 @@ const known = commit !== 'unknown';
 
 <footer class="foot">
   <p>yuhd · one sky, three readings</p>
-  <p><a href="/profiles">Your profiles</a></p>
+  <p><a href="/profiles">Your profiles</a> · <a href="/saints-and-sages">Saints &amp; Sages</a></p>
   <slot />
   <p>We count page visits with Umami, without cookies. Your birth details are never sent.</p>
   <p>Place data from <a href="https://www.geonames.org/">GeoNames</a> (CC BY 4.0).</p>
```

`apps/web/src/components/saints/IndexSky.svelte`:

```svelte
<script lang="ts">
import type { IndexSky } from '../../lib/saints-and-sages/sky';

/** One master's birth sky on the index, drawn from its geometry (lib/saints-and-sages/sky.ts); the entry lights it. */
type Props = { sky: IndexSky; label: string };
let { sky, label }: Props = $props();
</script>

<svg class="birth-sky" viewBox={`0 0 ${sky.width} ${sky.height}`} role="img" aria-label={label}>
  {#each sky.ticks as tick (tick.x)}<line class="tick" x1={tick.x} x2={tick.x} y1={tick.y1} y2={tick.y2}></line>{/each}
  <polyline class="path" points={sky.path}></polyline>
  {#each sky.arcs as d, i (i)}<path class="arc" {d}></path>{/each}
  {#if sky.moon}
    <polyline class="moon" points={sky.moon.points}></polyline>
    {#if sky.moon.word}
      <text class="moon-word" x={sky.moon.word.x} y={sky.moon.word.y} text-anchor={sky.moon.word.anchor}>{sky.moon.word.text}</text>
    {/if}
  {/if}
  {#each sky.bodies as body (body.body)}
    <circle class="body" class:cited={body.cited} cx={body.x} cy={body.y} r={body.r}></circle>
  {/each}
  {#each sky.names as name (name.text)}
    <text class="name" x={name.x} y={name.y} text-anchor="middle">{name.text}</text>
  {/each}
  <circle class="sun-ring" cx={sky.sun.x} cy={sky.sun.y} r="9"></circle>
  <circle class="sun" cx={sky.sun.x} cy={sky.sun.y} r="4"></circle>
  <text class="sun-word" x={sky.sun.label.x} y={sky.sun.label.y} text-anchor={sky.sun.label.anchor}>{sky.sun.label.text}</text>
</svg>

<style>
  .birth-sky {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .tick {
    stroke: rgb(241 234 217 / 0.16);
  }

  .path {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.42;
  }

  .body {
    fill: var(--ink);
    fill-opacity: 0.6;
    transition:
      fill 0.6s var(--ease-out),
      fill-opacity 0.6s var(--ease-out);
  }

  .moon {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.6;
    stroke-width: 4.8;
    stroke-linecap: round;
  }

  .moon-word {
    font-size: 13px;
    font-style: italic;
    fill: var(--ink-3);
  }

  .sun {
    fill: var(--arc);
  }

  .sun-ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.5;
  }

  .sun-word {
    font-size: 15px;
    font-style: italic;
    fill: var(--arc);
  }

  /* The reading's constellation: hidden until its entry lights, then drawn along its arcs and named. */
  .arc {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.55;
    opacity: 0;
    transition: opacity 0.5s var(--ease-out);
  }

  .name {
    font-size: 13px;
    font-style: italic;
    fill: var(--arc);
    fill-opacity: 0;
    transition: fill-opacity 0.5s var(--ease-out) 0.2s;
  }

  :global(.entry.lit) .arc {
    opacity: 1;
  }

  :global(.entry.lit) .name {
    fill-opacity: 0.85;
  }

  :global(.entry.lit) .body.cited {
    fill: var(--arc);
    fill-opacity: 1;
  }

  @media (prefers-reduced-motion: reduce) {
    .arc,
    .name,
    .body {
      transition: none;
    }
  }
</style>
```

`apps/web/src/components/saints/LivesRuler.svelte`:

```svelte
<script lang="ts">
import { livesRuler } from '../../lib/saints-and-sages/sky';

/** Their lives on a ruler of years (the comps' decision 5): hairline spans that overlap, the lit entry's brighter. */
type Props = {
  lives: { slug: string; name: string; born: number; died: number }[];
  lit: string | null;
  phone: boolean;
};
let { lives, lit, phone }: Props = $props();

let width = $state(0);
const ruler = $derived(width > 0 ? livesRuler(lives, width, phone) : null);
</script>

<figure class="lives" bind:clientWidth={width}>
  {#if ruler}
    <svg viewBox={`0 0 ${width} ${ruler.height}`} role="img" aria-label={lives.map((l) => `${l.name}, ${l.born} to ${l.died}`).join('; ')}>
      <line class="base" x1={ruler.from} x2={ruler.to} y1={ruler.base} y2={ruler.base}></line>
      {#each ruler.ticks as tick (tick.label)}
        <line class="tick" x1={tick.x} x2={tick.x} y1={ruler.base - 3} y2={ruler.base + 3}></line>
        <text class="year" x={tick.x} y={ruler.base + 18}>{tick.label}</text>
      {/each}
      {#each ruler.spans as span (span.slug)}
        <g class="life" class:lit={lit === span.slug} data-life={span.slug}>
          <line x1={span.x1} x2={span.x2} y1={span.y} y2={span.y}></line>
          <circle class="born" cx={span.x1} cy={span.y} r="2.2"></circle>
          <circle class="died" cx={span.x2} cy={span.y} r="2.2"></circle>
          <text x={span.label.x} y={span.label.y} text-anchor={span.label.anchor}>{span.label.text}</text>
        </g>
      {/each}
    </svg>
  {/if}
</figure>

<style>
  .lives {
    min-height: 92px;
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .base {
    stroke: rgb(241 234 217 / 0.22);
  }

  .tick {
    stroke: var(--ink-4);
  }

  .year {
    font-size: 12px;
    font-feature-settings: 'lnum', 'tnum';
    text-anchor: middle;
    fill: rgb(241 234 217 / 0.5);
  }

  .life line {
    stroke: var(--ink);
    stroke-opacity: 0.47;
    transition: stroke-opacity 0.4s var(--ease-out);
  }

  .life .born {
    fill: var(--ink);
    fill-opacity: 0.55;
  }

  .life .died {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.55;
  }

  .life text {
    font-size: 13px;
    fill: rgb(241 234 217 / 0.62);
  }

  .life.lit line {
    stroke-opacity: 0.85;
    stroke-width: 1.6;
  }

  .life.lit text {
    fill: var(--ink);
  }

  @media (max-width: 859.98px) {
    .lives {
      min-height: 104px;
    }
  }
</style>
```

`apps/web/src/components/saints/MasterReading.svelte`:

```diff
diff --git a/apps/web/src/components/saints/MasterReading.svelte b/apps/web/src/components/saints/MasterReading.svelte
index 1d65f28..549cb16 100644
--- a/apps/web/src/components/saints/MasterReading.svelte
+++ b/apps/web/src/components/saints/MasterReading.svelte
@@ -185,10 +185,10 @@ async function toDateNote(): Promise<void> {
       />
     </main>
     {#if constellation.all > 0}
-      <div class="aside">
+      <aside class="aside" aria-label="The reading's constellation">
         <ReadingConstellation {constellation} />
         <p class="caption">{starsLine}</p>
-      </div>
+      </aside>
     {/if}
   </div>
 </div>
```

`apps/web/src/components/saints/SaintsIndex.svelte`:

```svelte
<script lang="ts">
import { onMount } from 'svelte';
import { HD_BODY_NAMES } from '../../lib/chart/names';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
import type { IndexEntry } from '../../lib/saints-and-sages/index-entries';
import type { Undated } from '../../lib/saints-and-sages/load';
import { indexSky, signLabels } from '../../lib/saints-and-sages/sky';
import IndexSky from './IndexSky.svelte';
import LivesRuler from './LivesRuler.svelte';

/**
 * The Saints & Sages index (the comps' decisions 1 to 7): each master under the sky he was born under, oldest first, on
 * one zodiac; hovering or focusing an entry draws its reading's constellation and lights its life on the ruler; the
 * masters with no dated birth close the page. The words are in the page's HTML; the skies draw once their width is known.
 */
type Props = { entries: IndexEntry[]; undated: Undated[]; still?: boolean };
let { entries, undated, still = prefersStill() }: Props = $props();

/** How long each sky takes to arrive after the one before it. */
const ARRIVE_STEP_MS = 650;

/** Rendered on the server, where there is no motion to reduce; the browser asks again as the page hydrates. */
function prefersStill(): boolean {
  if (typeof window === 'undefined') return true;
  return new URLSearchParams(location.search).has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let view = $state(0);
let skyWidth = $state(0);
let signsWidth = $state(0);
let lit = $state<string | null>(null);
let arriving = $state(false);
let arrived = $state.raw<ReadonlySet<string>>(new Set());
let list = $state<HTMLOListElement | null>(null);
const phone = $derived(view > 0 && view < 860);
const skies = $derived(
  skyWidth > 0
    ? new Map(entries.map((e) => [e.slug, indexSky(e.positions, e.moon, e.cited, { width: skyWidth, phone })]))
    : null,
);
const signs = $derived(signsWidth > 0 ? signLabels(signsWidth, phone) : []);

function skyLabel(entry: IndexEntry): string {
  const most = [...entry.cited].sort((a, b) => b.n - a.n).slice(0, 3);
  return `The sky at ${entry.name}'s birth, the Sun lit; his reading leans most on ${most.map((c) => HD_BODY_NAMES[c.body as keyof typeof HD_BODY_NAMES]).join(', ')}.`;
}

onMount(() => {
  const timers: ReturnType<typeof setTimeout>[] = [];
  // The skies arrive oldest first: each path draws across, then its bodies come to their places.
  if (!still) {
    arriving = true;
    for (const [i, entry] of entries.entries()) {
      timers.push(setTimeout(() => (arrived = new Set([...arrived, entry.slug])), 250 + i * ARRIVE_STEP_MS));
    }
    timers.push(setTimeout(() => (arriving = false), 250 + entries.length * ARRIVE_STEP_MS + 1800));
  } else {
    arrived = new Set(entries.map((e) => e.slug));
  }
  // A screen with no hover lights the entry nearest its middle as the visitor scrolls.
  let seen: IntersectionObserver | null = null;
  if (!matchMedia('(hover: hover)').matches && list) {
    seen = new IntersectionObserver(
      (items) => {
        for (const item of items) if (item.isIntersecting) lit = (item.target as HTMLElement).dataset['slug'] ?? null;
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    for (const li of list.querySelectorAll('.entry')) seen.observe(li);
  }
  return () => {
    for (const t of timers) clearTimeout(t);
    seen?.disconnect();
  };
});
</script>

<svelte:window bind:innerWidth={view} />

<header class="head">
  <a class="brand" href="/" aria-label="yuhd, home">
    <svg viewBox={MARK_VIEW_BOX} fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <path d={MARK_PATHS.loop}></path>
        <path d={MARK_PATHS.meridian}></path>
      </g>
      <circle cx={MARK_SUN.cx} cy={MARK_SUN.cy} r="6.5" fill="var(--ember)"></circle>
    </svg>yuhd
  </a>
  <nav aria-label="Site"><a class="quiet" href="/profiles">Your profiles</a></nav>
</header>

<main class="index" id="saints" class:arriving>
  <div class="intro">
    <div>
      <h1>Saints &amp; Sages</h1>
      <p class="lede">
        Readings of masters from the <a class="quiet" href="https://walktalkmeditate.com/saints-and-sages">Saints &amp; Sages</a>
        series, each written blind from the sky he was born under. The model was given his charts and his dates, never his name.
      </p>
    </div>
    <LivesRuler lives={entries.map((e) => ({ slug: e.slug, name: e.name, born: e.born, died: e.died }))} {lit} {phone} />
  </div>

  <div class="signs" aria-hidden="true" bind:clientWidth={signsWidth}>
    {#if signsWidth > 0}
      <!-- Drawn as SVG text, placed by its x: the site's policy allows no style attribute to place a word. -->
      <svg viewBox={`0 0 ${signsWidth} 22`}>
        {#each signs as sign (sign.text)}<text x={sign.x} y="14">{sign.text}</text>{/each}
      </svg>
    {/if}
  </div>

  <ol class="entries" bind:this={list}>
    {#each entries as entry, i (entry.slug)}
      {@const sky = skies?.get(entry.slug)}
      <li class="entry" class:lit={lit === entry.slug} class:arrived={arrived.has(entry.slug)} data-slug={entry.slug}>
        <a
          href={`/saints-and-sages/${entry.slug}`}
          onmouseenter={() => (lit = entry.slug)}
          onmouseleave={() => (lit = null)}
          onfocus={() => (lit = entry.slug)}
          onblur={() => (lit = null)}
        >
          {#if i === 0}<span class="measure" bind:clientWidth={skyWidth}></span>{/if}
          {#if sky}<IndexSky {sky} label={skyLabel(entry)} />{:else}<span class="sky-room"></span>{/if}
          <span class="text">
            <span class="who">
              <b>{entry.name}</b>
              <span class="dates">{entry.born} – {entry.died} · {entry.count.total} marks, {entry.count.found === entry.count.total
                  ? 'all'
                  : entry.count.found} in his chart</span>
            </span>
            <span class="what">
              <span class="title">{entry.title}</span>
              <span class="opening">{entry.opening}</span>
            </span>
          </span>
        </a>
      </li>
    {/each}
  </ol>

  <section class="undated" aria-labelledby="undated-title">
    <h2 id="undated-title">Also in the series</h2>
    <ul>
      {#each undated as master (master.name)}
        <li>
          <svg class="no-sky" viewBox="0 0 1000 22" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 14 C 250 4, 500 4, 750 12 S 1000 16, 1000 14"></path>
          </svg>
          <b>{master.name}</b>
          <p>
            {master.era}. No dated birth, so there is no sky to read.
            <a class="quiet" href={master.episode}>His episode<span class="visually-hidden"> ({master.name})</span></a>
          </p>
        </li>
      {/each}
    </ul>
  </section>
</main>

<style>
  .head {
    display: flex;
    gap: 24px;
    align-items: baseline;
    justify-content: space-between;
    padding: 40px var(--gutter) 0;
  }

  .brand {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    font-size: 24px;
    color: var(--ink);
    text-decoration: none;
  }

  .brand svg {
    width: 24px;
    height: 28px;
  }

  nav {
    font-size: 17px;
    color: var(--ink-2);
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

  .index {
    max-width: 1440px;
    margin: 0 auto;
    padding: 28px var(--gutter) 40px;
  }

  .intro {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: var(--column-gap, 56px);
    align-items: end;
  }

  h1 {
    margin: 0;
    font-size: clamp(40px, 4.2vw, 58px);
    font-weight: 300;
    line-height: 1.04;
    letter-spacing: -0.012em;
  }

  .lede {
    max-width: 46ch;
    margin: 16px 0 0;
    font-size: 19px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  /* One zodiac under all three skies: the signs once, along the top of the stack. */
  .signs {
    height: 22px;
    margin: 22px 0 0;
  }

  .signs svg {
    display: block;
    width: 100%;
    height: 22px;
    overflow: visible;
  }

  .signs text {
    font: 520 12px/1 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    text-anchor: middle;
    fill: rgb(241 234 217 / 0.42);
  }

  .entries {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .entry {
    border-top: 1px solid rgb(241 234 217 / 0.14);
  }

  .entry a {
    display: block;
    padding: 4px 0 20px;
    color: inherit;
    text-decoration: none;
    outline-offset: 6px;
  }

  .measure {
    display: block;
    width: 100%;
    height: 0;
  }

  .sky-room {
    display: block;
    height: 72px;
  }

  .text {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: var(--column-gap, 56px);
    align-items: baseline;
    margin-top: 2px;
  }

  .who,
  .what {
    display: grid;
    gap: 6px;
  }

  .who b {
    font-size: clamp(30px, 2.6vw, 38px);
    font-weight: 300;
    line-height: 1.1;
    letter-spacing: -0.01em;
  }

  .dates {
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .title {
    font-size: 24px;
    font-weight: 330;
    line-height: 1.3;
  }

  .entry a:hover .title,
  .entry a:focus-visible .title {
    text-decoration: underline;
    text-decoration-color: var(--arc);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
  }

  .opening {
    font-size: 18px;
    font-style: italic;
    line-height: 1.45;
    color: var(--ink-2);
  }

  /* The masters with no dated birth: a sky that can't be drawn. */
  .undated {
    margin-top: 56px;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.14);
  }

  .undated h2 {
    margin: 0 0 6px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  .undated ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .undated li {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 4px var(--column-gap, 56px);
    align-items: baseline;
    padding: 10px 0;
  }

  .no-sky {
    display: block;
    grid-column: 1 / -1;
    width: 100%;
    height: 22px;
    overflow: visible;
  }

  .no-sky path {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.22;
    stroke-dasharray: 2 7;
  }

  .undated b {
    font-size: 26px;
    font-weight: 300;
  }

  .undated p {
    margin: 0;
    font-size: 17px;
    color: var(--ink-2);
  }

  /* The skies arriving: an entry not yet arrived is a dark line; then its path draws and its bodies come in. */
  .arriving .entry :global(.birth-sky) :global(:is(.path, .body, .sun, .sun-ring, .sun-word, .moon, .moon-word)) {
    transition:
      opacity 0.9s var(--ease-out),
      transform 1.2s var(--ease-out);
  }

  .arriving .entry:not(.arrived) :global(.birth-sky) :global(:is(.path, .body, .sun, .sun-ring, .sun-word, .moon, .moon-word)) {
    opacity: 0;
    transform: translateY(6px);
  }

  @media (max-width: 859.98px) {
    .index {
      padding-top: 32px;
    }

    .intro,
    .text,
    .undated li {
      grid-template-columns: 1fr;
      gap: 14px;
    }

    .sky-room {
      height: 64px;
    }

    .title {
      font-size: 21px;
    }

    .opening {
      font-size: 17px;
    }
  }
</style>
```

`apps/web/src/data/saints-and-sages-undated.json`:

```json
[
  {
    "name": "Laozi",
    "era": "6th century BCE, by the old telling",
    "episode": "https://walktalkmeditate.com/saints-and-sages/laozi"
  },
  {
    "name": "The Buddha",
    "era": "c. 480 BCE",
    "episode": "https://walktalkmeditate.com/saints-and-sages/the-buddha"
  }
]
```

`apps/web/src/lib/saints-and-sages/article.ts`:

```ts
import type { Inline } from '../reading/markdown.ts';
import type { MasterReading } from './reading.ts';

/** A stretch of words, as plain text reads them; `cite` marks the placements a run of tags names. */
export type Run = { text: string; em: boolean; strong: boolean; cite: boolean };
export type ArticleBlock =
  { kind: 'p' | 'quote' | 'h3'; runs: Run[] } | { kind: 'list'; ordered: boolean; items: Run[][] };
export type ArticlePage = { title: string; blocks: ArticleBlock[] };

/**
 * A master's reading as plain text, for a visitor whose browser runs no script (spec §6.2): the book's pages, each mark
 * shown as the placements it names, a run of tags gathered into one note as the book gathers them into one mark.
 */
export function articleOf(model: Pick<MasterReading, 'book' | 'facts'>): ArticlePage[] {
  const factOf = (id: string): string => model.facts.get(id)?.[0]?.fact ?? id;
  const runsOf = (nodes: readonly Inline[], em = false, strong = false): Run[] => {
    const runs: Run[] = [];
    let cites: string[] = [];
    const flush = (): void => {
      if (cites.length > 0)
        runs.push({ text: ` (${[...new Set(cites)].join('; ')})`, em: false, strong: false, cite: true });
      cites = [];
    };
    for (const node of nodes) {
      if (node.kind === 'citation') {
        cites.push(node.status === 'found' ? factOf(node.id) : node.raw);
        continue;
      }
      if (node.kind === 'text' && node.text.trim() === '' && cites.length > 0) continue;
      flush();
      if (node.kind === 'text') runs.push({ text: node.text, em, strong, cite: false });
      else runs.push(...runsOf(node.children, em || node.kind === 'em', strong || node.kind === 'strong'));
    }
    flush();
    return runs;
  };
  return model.book.pages.map((page, i) => ({
    title: page.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`),
    blocks: page.blocks.flatMap((block): ArticleBlock[] => {
      if (block.kind === 'paragraph') return [{ kind: 'p', runs: runsOf(block.children) }];
      if (block.kind === 'quote') return [{ kind: 'quote', runs: runsOf(block.children) }];
      if (block.kind === 'heading') return [{ kind: 'h3', runs: runsOf(block.children) }];
      if (block.kind === 'list')
        return [{ kind: 'list', ordered: block.ordered, items: block.items.map((item) => runsOf(item)) }];
      return [];
    }),
  }));
}
```

`apps/web/src/lib/saints-and-sages/index-entries.ts`:

```ts
import type { EclipticPositions } from '../chart/birth-sky.ts';
import type { SkyBody } from '../chart/links.ts';
import type { MasterPage } from './load.ts';

/** One entry of the index: what it shows and what its sky draws, and nothing of the book (the comps' decision 1). */
export type IndexEntry = {
  slug: string;
  name: string;
  born: number;
  died: number;
  title: string;
  opening: string;
  count: { found: number; total: number };
  positions: EclipticPositions;
  moon: [number, number] | null;
  cited: { body: SkyBody; n: number }[];
};

export function indexEntries(pages: readonly MasterPage[]): IndexEntry[] {
  return pages.map(({ master, chart, model }) => ({
    slug: master.slug,
    name: master.name,
    born: Number(master.born.date.slice(0, 4)),
    died: Number(master.died.date.slice(0, 4)),
    title: model.title,
    opening: model.opening,
    count: { found: model.count.found, total: model.count.total },
    positions: chart.positions,
    moon: chart.moon,
    cited: model.cited,
  }));
}
```

`apps/web/src/lib/saints-and-sages/load.ts`:

```ts
import undatedJson from '../../data/saints-and-sages-undated.json';
import { type Master, type MasterChart, parseChart, parseMaster } from './masters.ts';
import { type MasterReading, masterReading } from './reading.ts';

/** A master's page, as the site builds it: his data, his kept reading and its prompt, his saved chart, his reading checked. */
export type MasterPage = { master: Master; text: string; prompt: string; chart: MasterChart; model: MasterReading };
/** A master of the series with no dated birth: the index names him under a sky that can't be drawn. */
export type Undated = { name: string; era: string; episode: string };

const SERIES = 'https://walktalkmeditate.com/saints-and-sages/';
// Vite reads the data folder at build: the pages need no file system and no engine (spec §6.2).
const JSON_FILES = import.meta.glob<unknown>('../../data/saints-and-sages/*.json', { eager: true, import: 'default' });
const TEXTS = import.meta.glob<string>('../../data/saints-and-sages/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

const slugOf = (path: string, suffix: string): string => path.slice(path.lastIndexOf('/') + 1, -suffix.length);

/** Every master with a kept reading, oldest birth first; a master's file without one gets no page (spec §4). */
export function masterPages(): MasterPage[] {
  const pages: MasterPage[] = [];
  for (const [path, raw] of Object.entries(JSON_FILES)) {
    if (path.endsWith('.chart.json')) continue;
    const slug = slugOf(path, '.json');
    const master = parseMaster(raw, slug);
    const text = TEXTS[`../../data/saints-and-sages/${slug}.reading.md`];
    const prompt = TEXTS[`../../data/saints-and-sages/${slug}.prompt.md`];
    const savedChart = JSON_FILES[`../../data/saints-and-sages/${slug}.chart.json`];
    if (!master.reading || text === undefined || prompt === undefined) continue;
    if (savedChart === undefined)
      throw new Error(`${slug}: a kept reading has no saved chart; run write:masters --charts`);
    const chart = parseChart(savedChart, slug);
    pages.push({ master, text, prompt, chart, model: masterReading(master, { text, prompt }, chart) });
  }
  return pages.sort((a, b) => a.master.born.date.localeCompare(b.master.born.date));
}

/** Reads the undated masters' file, failing with the entry named. */
export function parseUndated(raw: unknown): Undated[] {
  if (!Array.isArray(raw)) throw new Error('saints-and-sages-undated.json: is not a list');
  return raw.map((entry, i) => {
    const fail = (what: string): never => {
      throw new Error(`saints-and-sages-undated.json: entry ${i + 1} ${what}`);
    };
    const e = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>;
    const text = (key: string): string =>
      typeof e[key] === 'string' && (e[key] as string).trim() ? (e[key] as string) : fail(`has no ${key}`);
    const episode = text('episode');
    if (!episode.startsWith(SERIES)) fail(`has no episode under ${SERIES}`);
    return { name: text('name'), era: text('era'), episode };
  });
}

/** The series' masters with no dated birth, as the index closes on them (the comps' decision 6). */
export function undatedMasters(): Undated[] {
  return parseUndated(undatedJson);
}
```

`apps/web/src/lib/saints-and-sages/sky.ts`:

```ts
import type { EclipticPositions } from '../chart/birth-sky.ts';
import type { SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';

/** The sky's height on the index, as its stylesheet sets it: the drawing's units are the screen's pixels. */
export const SKY_HEIGHT = 72;
export const PHONE_SKY_HEIGHT = 64;
/** The comps' nine bodies: the planets to Saturn and the nodes; the Sun is drawn on its own, lit. */
const BODIES: readonly SkyBody[] = [
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'north-node',
  'south-node',
];
const SIGNS = [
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

type Box = { width: number; phone: boolean };
type Label = { x: number; y: number; anchor: 'start' | 'middle' | 'end'; text: string };
export type IndexSky = {
  width: number;
  height: number;
  /** The Sun's path, rising and falling gently across the width. */
  path: string;
  /** A short tick across the path at each sign's start. */
  ticks: { x: number; y1: number; y2: number }[];
  bodies: { body: SkyBody; x: number; y: number; r: number; cited: boolean }[];
  sun: { x: number; y: number; label: Label };
  /** An unknown time's Moon: the arc it crossed that day, labeled when it is long enough to read. Null for a point. */
  moon: { points: string; word: Label | null } | null;
  /** The reading's constellation: arcs joining the bodies in the order it first cites them, woven over and under. */
  arcs: string[];
  names: Label[];
};

const round = (n: number): number => Math.round(n * 10) / 10;
const norm = (lon: number): number => ((lon % 360) + 360) % 360;

/** 0° Aries at the left edge: one zodiac under every sky (the comps' decision 2). */
export function skyX(lon: number, width: number): number {
  return (norm(lon) / 360) * width;
}

function skyY(lon: number, phone: boolean): number {
  const height = phone ? PHONE_SKY_HEIGHT : SKY_HEIGHT;
  return height / 2 + 4 - (phone ? 9 : 12) * Math.sin(((lon + 40) / 360) * Math.PI * 2);
}

const pointsFrom = (from: number, to: number, step: number, box: Box): string => {
  const points: string[] = [];
  for (let lon = from; lon <= to + 1e-9; lon += step)
    points.push(`${round(skyX(lon, box.width))},${round(skyY(lon, box.phone))}`);
  return points.join(' ');
};

/** The middle of a Moon arc running forward from its first longitude to its second. */
const arcMid = ([a, b]: readonly [number, number]): number => norm(a + ((b - a + 360) % 360) / 2);

/**
 * One master's birth sky on the index (the comps' decisions 1 to 4): his bodies on the Sun's path by longitude, the Sun
 * lit and named, an unknown time's Moon as an arc, and his reading's constellation for when the entry lights.
 */
export function indexSky(
  positions: EclipticPositions,
  moon: readonly [number, number] | null,
  cited: readonly { body: SkyBody; n: number }[],
  box: Box,
): IndexSky {
  const height = box.phone ? PHONE_SKY_HEIGHT : SKY_HEIGHT;
  const lonOf = (body: SkyBody): number | null =>
    body === 'moon' && moon ? arcMid(moon) : (positions[body]?.lon ?? null);
  const counts = new Map(cited.map((c) => [c.body, c.n]));
  const at = (body: SkyBody) => {
    const lon = lonOf(body);
    return lon === null ? null : { x: round(skyX(lon, box.width)), y: round(skyY(lon, box.phone)) };
  };

  const bodies = BODIES.flatMap((body) => {
    if (body === 'moon' && moon) return [];
    const p = at(body);
    if (!p) return [];
    const n = counts.get(body) ?? 0;
    return [{ body, ...p, r: n > 0 ? round(1.8 + Math.min(3.2, n * 0.45)) : 2.2, cited: n > 0 }];
  });

  const sunAt = at('sun') ?? { x: 0, y: height / 2 };
  const right = sunAt.x < box.width - 90;
  const sun = {
    ...sunAt,
    label: {
      x: round(sunAt.x + (right ? 15 : -15)),
      y: round(sunAt.y - 11),
      anchor: right ? ('start' as const) : ('end' as const),
      text: 'the Sun',
    },
  };

  let drawnMoon: IndexSky['moon'] = null;
  if (moon) {
    const [a, b] = moon;
    const span = (b - a + 360) % 360;
    const mid = arcMid(moon);
    const mx = skyX(mid, box.width);
    // Only an arc long enough to read gets its word; one at the edge comes back in, so it never runs off the page.
    const [lx, anchor] =
      mx > box.width - 110
        ? [box.width, 'end' as const]
        : mx < 110
          ? [0, 'start' as const]
          : [round(mx), 'middle' as const];
    drawnMoon = {
      points: pointsFrom(a, a + Math.max(span, 0.6), 0.5, box),
      word:
        span > 4
          ? {
              x: lx,
              y: round(skyY(mid, box.phone) + 22),
              anchor,
              text: box.phone ? 'the Moon, that day' : 'the Moon, somewhere that day',
            }
          : null,
    };
  }

  const order = cited.map((c) => c.body).filter((body) => lonOf(body) !== null);
  const arcs: string[] = [];
  for (let i = 1; i < order.length; i++) {
    const p0 = at(order[i - 1] as SkyBody);
    const p1 = at(order[i] as SkyBody);
    if (!p0 || !p1) continue;
    // Woven like the book's braid: one arc over the path, the next under it, low enough to keep the sky calm.
    const lift = Math.min(height * 0.42, 7 + Math.abs(p1.x - p0.x) * 0.07) * (i % 2 ? 1 : -1);
    arcs.push(`M${p0.x} ${p0.y} Q ${round((p0.x + p1.x) / 2)} ${round((p0.y + p1.y) / 2 - lift * 2)} ${p1.x} ${p1.y}`);
  }

  const names: Label[] = [];
  for (const body of order) {
    if (body === 'sun') continue;
    const p = at(body);
    if (!p) continue;
    let y = p.y + 20;
    while (names.some((n) => Math.abs(n.x - p.x) < 54 && Math.abs(n.y - y) < 13)) y += 13;
    names.push({ x: p.x, y: round(y), anchor: 'middle', text: HD_BODY_NAMES[body as keyof typeof HD_BODY_NAMES] });
  }

  return {
    width: box.width,
    height,
    path: pointsFrom(0, 360, 2, box),
    ticks: Array.from({ length: 12 }, (_, i) => {
      const lon = i * 30;
      const y = skyY(lon, box.phone);
      return { x: round(skyX(lon, box.width)), y1: round(y - 5), y2: round(y + 5) };
    }),
    bodies,
    sun,
    moon: drawnMoon,
    arcs,
    names,
  };
}

/** The signs named once along the top of the stack, at each one's middle; three letters each on a phone. */
export function signLabels(width: number, phone: boolean): { x: number; text: string }[] {
  return SIGNS.map((sign, i) => ({ x: round(skyX(i * 30 + 15, width)), text: phone ? sign.slice(0, 3) : sign }));
}

type Life = { slug: string; name: string; born: number; died: number };

/** Their lives as overlapping spans on a ruler of years, 1820 to 1960 (the comps' decision 5). */
export function livesRuler(lives: readonly Life[], width: number, phone: boolean) {
  const from = 1820;
  const to = 1960;
  const x = (year: number): number => round(8 + ((year - from) / (to - from)) * (width - 16));
  const gap = phone ? 24 : 18;
  const rowY = (i: number): number => (phone ? 20 : 16) + i * gap;
  const base = rowY(Math.max(0, lives.length - 1)) + 22;
  return {
    height: phone ? 104 : 92,
    base,
    from: x(from),
    to: x(to),
    ticks: Array.from({ length: 8 }, (_, i) => ({ x: x(from + i * 20), label: String(from + i * 20) })),
    spans: lives.map((life, i) => {
      const x1 = x(life.born);
      const y = rowY(i);
      // On a phone the names sit over their spans; on a wide screen, before them.
      const label = phone
        ? { x: x1, y: y - 6, anchor: 'start' as const, text: life.name }
        : { x: x1 - 8, y: y + 4, anchor: 'end' as const, text: life.name };
      return { slug: life.slug, x1, x2: x(life.died), y, label };
    }),
  };
}
```

`apps/web/src/pages/saints-and-sages/[slug].astro`:

```astro
---
import SiteFooter from '../../components/SiteFooter.astro';
import MasterReading from '../../components/saints/MasterReading.svelte';
import Base from '../../layouts/Base.astro';
import { articleOf, type Run } from '../../lib/saints-and-sages/article';
import { type MasterPage, masterPages } from '../../lib/saints-and-sages/load';
import { bornLine } from '../../lib/saints-and-sages/reading';

export function getStaticPaths() {
  return masterPages().map((page) => ({ params: { slug: page.master.slug }, props: { page } }));
}

const { page } = Astro.props as { page: MasterPage };
const { master, text, prompt, chart, model } = page;
const lines = bornLine(master);
const article = articleOf(model);
const kind = (run: Run): 'cite' | 'em' | 'strong' | 'plain' =>
  run.cite ? 'cite' : run.em ? 'em' : run.strong ? 'strong' : 'plain';
---

<Base
  title={`${master.name}: ${model.title} · Saints & Sages · yuhd`}
  description={`${model.opening} A reading of ${master.name}'s birth moment, written blind from his charts.`}
  path={`/saints-and-sages/${master.slug}`}
>
  <noscript>
    <!-- His reading as plain text, for a browser that runs no script: the book takes its place when one does. -->
    <article class="plain">
      <p><a href="/saints-and-sages">Saints &amp; Sages</a></p>
      <p class="byline">{master.name}</p>
      <h1>{model.title}</h1>
      <p class="born">{lines.born} ({master.born.grade})<br />{lines.died}</p>
      {
        article.map((section) => (
          <section>
            <h2>{section.title}</h2>
            {section.blocks.map((block) =>
              block.kind === 'list' ? (
                <ul>
                  {block.items.map((item) => (
                    <li>
                      {item.map((run) =>
                        kind(run) === 'cite' ? (
                          <small>{run.text}</small>
                        ) : kind(run) === 'em' ? (
                          <em>{run.text}</em>
                        ) : kind(run) === 'strong' ? (
                          <strong>{run.text}</strong>
                        ) : (
                          run.text
                        ),
                      )}
                    </li>
                  ))}
                </ul>
              ) : block.kind === 'h3' ? (
                <h3>{block.runs.map((run) => run.text)}</h3>
              ) : (
                <p class={block.kind === 'quote' ? 'quote' : undefined}>
                  {block.runs.map((run) =>
                    kind(run) === 'cite' ? (
                      <small>{run.text}</small>
                    ) : kind(run) === 'em' ? (
                      <em>{run.text}</em>
                    ) : kind(run) === 'strong' ? (
                      <strong>{run.text}</strong>
                    ) : (
                      run.text
                    ),
                  )}
                </p>
              ),
            )}
          </section>
        ))
      }
      <section>
        <h2>About this reading</h2>
        <p>
          Written blind from his charts and the dates of his birth and death, never his name. {master.born.note}
        </p>
        <p>
          <a href={master.episode.url}>His episode, “{master.episode.title}”</a> ·
          <a href="/">Read your own birth moment</a>
        </p>
      </section>
    </article>
  </noscript>
  <div class="island">
    <MasterReading client:only="svelte" {master} {text} {prompt} {chart} />
  </div>
  <SiteFooter />
</Base>

<style>
  .plain {
    max-width: 660px;
    margin: 0 auto;
    padding: 64px var(--gutter) 96px;
  }

  .plain h1 {
    font-size: clamp(40px, 4.2vw, 58px);
    font-weight: 300;
    line-height: 1.04;
  }

  .plain h2 {
    margin-top: 48px;
    font-size: clamp(30px, 3vw, 42px);
    font-weight: 300;
  }

  .plain p,
  .plain li {
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.58;
    color: rgb(241 234 217 / 0.88);
  }

  .plain .quote {
    font-style: italic;
  }

  .plain small {
    font-size: 15px;
    color: var(--ink-3);
  }

  .plain .byline,
  .plain .born {
    color: var(--ink-2);
  }

  .plain a {
    color: inherit;
  }
</style>
```

`apps/web/src/pages/saints-and-sages/index.astro`:

```astro
---
import SiteFooter from '../../components/SiteFooter.astro';
import SaintsIndex from '../../components/saints/SaintsIndex.svelte';
import Base from '../../layouts/Base.astro';
import { indexEntries } from '../../lib/saints-and-sages/index-entries';
import { masterPages, undatedMasters } from '../../lib/saints-and-sages/load';
---

<Base
  title="Saints & Sages · yuhd"
  description="Readings of masters from the Saints & Sages series, each written blind from the sky he was born under."
  path="/saints-and-sages"
>
  <SaintsIndex client:load entries={indexEntries(masterPages())} undated={undatedMasters()} />
  <SiteFooter />
</Base>
```

`apps/web/src/pages/sitemap.xml.ts`:

```diff
diff --git a/apps/web/src/pages/sitemap.xml.ts b/apps/web/src/pages/sitemap.xml.ts
index 19bce6c..cadf98b 100644
--- a/apps/web/src/pages/sitemap.xml.ts
+++ b/apps/web/src/pages/sitemap.xml.ts
@@ -1,6 +1,12 @@
 import type { APIRoute } from 'astro';
+import { masterPages } from '../lib/saints-and-sages/load';
 
-const PAGES: readonly string[] = ['https://yuhd.com/'];
+/** The pages search engines may index: the home page, and the Saints & Sages index and its masters' pages. */
+const PAGES: readonly string[] = [
+  'https://yuhd.com/',
+  'https://yuhd.com/saints-and-sages',
+  ...masterPages().map((page) => `https://yuhd.com/saints-and-sages/${page.master.slug}`),
+];
 
 export const GET: APIRoute = () =>
   new Response(
```

- [ ] **Step 4: Run them to see them pass**

Run: the same; then `pnpm --filter @yuhd/web build` and `pnpm --filter @yuhd/web exec playwright test e2e/saints-and-sages.spec.ts`
Expected: PASS: load 4, index-entries 1, sky 10, article 4, the node project 1,193 (the class guard included); SaintsIndex 16 (both browsers); the build writes `saints-and-sages.html` and the three masters' pages with no postbuild problem ("wrote dist/_headers for 11 pages"); e2e 15 passed.

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web biome.json
git commit -m "feat(web): the Saints & Sages index and each master's page, live on the site" -m "/saints-and-sages draws each master under his birth sky on one zodiac, with an honest Moon, his reading's constellation on hover or focus, its opening line, the lives on a ruler of years and the undated masters closing the page, its words in the HTML; /saints-and-sages/<slug> prints his reading as plain text for a browser with no script and opens the book with one. The footer links the index; the sitemap lists the pages." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 5: A master's page renders its book on the server, and joins Lighthouse CI

Spec §8: "one master page joins Lighthouse CI, its budgets set from local medians as /reading's were." Measured first, mounted only in the browser, a master's page scored 0.89 on the reference machine from a cold cache (the home run's way, as a visitor from an episode arrives): its largest paint, the reading's title, waited 2.7 s for the book's script (first paint 1.7 s, largest 3.3 s, speed index 2.5 s). Rendered on the server (`client:load`) and hydrated, it scored 0.97 to 0.98: first and largest paint 1.84 s, speed index 2.03 s, layout shift 0.045. The shared book renders on the server with no style attribute (the postbuild check passes), and `prefersStill` answers on the server as still. With no script, a small `noscript` style hides the book, which can't turn, so the plain text stands alone. The page runs with the home page in `lighthouserc.json`, held to 0.9 here; on CI to budgets from its medians with the home page's room (2.4 s, 2.5 s, 2.8 s, 0.1).

**Files:**
- Modify: `apps/web/src/pages/saints-and-sages/[slug].astro`, `apps/web/src/components/saints/MasterReading.svelte`, `apps/web/lighthouserc.json`, `apps/web/scripts/lighthouse.ts`
- Test: `apps/web/scripts/lighthouse.test.ts`, `apps/web/e2e/saints-and-sages.spec.ts`

**Interfaces:**
- Consumes: Task 4's routes; `CI_HOME`, `ciConfigFor`, `LhciConfig` (`scripts/lighthouse.ts`).
- Produces: `CI_MASTER_BUDGETS`; `CI_HOME` scoring `.*/saints-and-sages/.*`.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/saints-and-sages.spec.ts`:

```diff
diff --git a/apps/web/e2e/saints-and-sages.spec.ts b/apps/web/e2e/saints-and-sages.spec.ts
index 8f24eb5..639b4ff 100644
--- a/apps/web/e2e/saints-and-sages.spec.ts
+++ b/apps/web/e2e/saints-and-sages.spec.ts
@@ -24,10 +24,12 @@ test('a master’s reading is in the page itself, for a browser that runs no scr
   const page = await context.newPage();
   // #when Yogananda's page opens
   await page.goto(`${baseURL}/saints-and-sages/yogananda`);
-  // #then his reading reads as text, its marks named
-  await expect(page.getByRole('heading', { level: 1, name: 'The Water That Learned Its Shape' })).toBeVisible();
-  await expect(page.getByText(/He was a man of depth before he was a man of display\./)).toBeVisible();
-  await expect(page.getByRole('heading', { level: 2, name: 'Purpose' })).toBeVisible();
+  // #then the book, which can't turn, gives way to his reading as plain text
+  const plain = page.locator('article.plain');
+  await expect(page.locator('.island')).toBeHidden();
+  await expect(plain.getByRole('heading', { level: 1, name: 'The Water That Learned Its Shape' })).toBeVisible();
+  await expect(plain.getByText(/He was a man of depth before he was a man of display\./)).toBeVisible();
+  await expect(plain.getByRole('heading', { level: 2, name: 'Purpose' })).toBeVisible();
   await context.close();
 });
```

`apps/web/scripts/lighthouse.test.ts`:

```diff
diff --git a/apps/web/scripts/lighthouse.test.ts b/apps/web/scripts/lighthouse.test.ts
index 67cef8d..009c05b 100644
--- a/apps/web/scripts/lighthouse.test.ts
+++ b/apps/web/scripts/lighthouse.test.ts
@@ -73,6 +73,38 @@ describe('the home run on CI', () => {
   });
 });
 
+describe('a master’s page in the home run (the Saints & Sages pages, spec §8)', () => {
+  const config = JSON.parse(readFileSync(new URL('../lighthouserc.json', import.meta.url), 'utf8')) as LhciConfig;
+  const master = (c: LhciConfig) =>
+    c.ci.assert.assertMatrix.find((entry) => entry.matchingUrlPattern === '.*/saints-and-sages/.*')?.assertions;
+
+  it('is scored with the home page, from a cold cache, as a visitor from an episode arrives', () => {
+    expect(config.ci.collect.url).toContain('http://localhost:4419/saints-and-sages/yogananda');
+  });
+
+  it('keeps the 0.9 floor and the layout budget on the reference machine', () => {
+    expect(master(ciConfigFor(config, false, CI_HOME))).toEqual({
+      'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median' }],
+      'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
+    });
+  });
+
+  it('holds it to its own paint and layout budgets on a runner, set from its medians with the home page’s room', () => {
+    // #given its medians on the reference machine (1.84 s, 1.84 s, 2.03 s, 0.045)
+    const errors = Object.fromEntries(
+      Object.entries(master(ciConfigFor(config, true, CI_HOME)) ?? {})
+        .filter(([, [level]]) => level === 'error')
+        .map(([audit, [, options]]) => [audit, options['maxNumericValue']]),
+    );
+    expect(errors).toEqual({
+      'first-contentful-paint': 2400,
+      'largest-contentful-paint': 2500,
+      'speed-index': 2800,
+      'cumulative-layout-shift': 0.1,
+    });
+  });
+});
+
 describe('the seeded run on CI', () => {
   const config = JSON.parse(
     readFileSync(new URL('../lighthouserc.seeded.json', import.meta.url), 'utf8'),
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/lighthouse.test.ts`
Expected: FAIL: the master's page isn't in the home run's URLs, and has no assertions or budgets.

- [ ] **Step 3: Write the code**

`apps/web/lighthouserc.json`:

```diff
diff --git a/apps/web/lighthouserc.json b/apps/web/lighthouserc.json
index d51fc5d..2173069 100644
--- a/apps/web/lighthouserc.json
+++ b/apps/web/lighthouserc.json
@@ -3,7 +3,7 @@
     "collect": {
       "startServerCommand": "pnpm exec wrangler dev --port 4419 --ip 127.0.0.1",
       "startServerReadyPattern": "Ready on",
-      "url": ["http://localhost:4419/"],
+      "url": ["http://localhost:4419/", "http://localhost:4419/saints-and-sages/yogananda"],
       "numberOfRuns": 3,
       "settings": {
         "throttlingMethod": "devtools",
@@ -18,6 +18,13 @@
           "matchingUrlPattern": "http://localhost:4419/$",
           "assertions": { "categories:performance": ["error", { "minScore": 0.9 }] }
         },
+        {
+          "matchingUrlPattern": ".*/saints-and-sages/.*",
+          "assertions": {
+            "categories:performance": ["error", { "minScore": 0.9, "aggregationMethod": "median" }],
+            "cumulative-layout-shift": ["error", { "maxNumericValue": 0.1, "aggregationMethod": "median" }]
+          }
+        },
         { "matchingUrlPattern": ".*", "assertions": { "categories:accessibility": ["error", { "minScore": 0.95 }] } }
       ]
     },
```

`apps/web/scripts/lighthouse.ts`:

```diff
diff --git a/apps/web/scripts/lighthouse.ts b/apps/web/scripts/lighthouse.ts
index 7ed9643..3001bec 100644
--- a/apps/web/scripts/lighthouse.ts
+++ b/apps/web/scripts/lighthouse.ts
@@ -73,7 +73,25 @@ export const CI_READING_BUDGETS: Record<string, Assertion> = {
 
 /** Each scored page's CI budgets, by the URL pattern its assertions match in its run's config. */
 export type CiBudgets = Readonly<Record<string, Record<string, Assertion>>>;
-export const CI_HOME: CiBudgets = { 'http://localhost:4419/$': CI_HOME_BUDGETS };
+/**
+ * What CI holds a master's page to in place of its performance score (the Saints & Sages pages, spec §8: "budgets set
+ * from local medians as /reading's were"). It runs with the home page, from a cold cache, as a visitor from an episode
+ * arrives. Its medians on the reference machine, its book rendered on the server, were a 1.84 s first paint, a 1.84 s
+ * largest paint, a 2.03 s speed index and a 0.045 layout shift (score 0.98); these leave it the home page's room.
+ */
+export const CI_MASTER_BUDGETS: Record<string, Assertion> = {
+  'categories:performance': ['warn', { minScore: 0.9, aggregationMethod: 'median' }],
+  'total-blocking-time': ['warn', { maxNumericValue: 200, aggregationMethod: 'median' }],
+  'first-contentful-paint': ['error', { maxNumericValue: 2400, aggregationMethod: 'median' }],
+  'largest-contentful-paint': ['error', { maxNumericValue: 2500, aggregationMethod: 'median' }],
+  'speed-index': ['error', { maxNumericValue: 2800, aggregationMethod: 'median' }],
+  'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median' }],
+};
+
+export const CI_HOME: CiBudgets = {
+  'http://localhost:4419/$': CI_HOME_BUDGETS,
+  '.*/saints-and-sages/.*': CI_MASTER_BUDGETS,
+};
 export const CI_SEEDED: CiBudgets = { '.*/chart.*': CI_CHART_BUDGETS, '.*/reading.*': CI_READING_BUDGETS };
 
 /**
@@ -127,7 +145,7 @@ if (import.meta.main) {
   const onCi = Boolean(process.env['CI']);
   if (onCi) {
     console.log(
-      'On CI, without a GPU: holding /, /chart and /reading to paint and layout budgets, and warning on their scores and blocking time.',
+      'On CI, without a GPU: holding /, a master’s page, /chart and /reading to paint and layout budgets, and warning on their scores and blocking time.',
     );
   }
   const throttle = `--collect.settings.throttling.cpuSlowdownMultiplier=${slowdown}`;
```

`apps/web/src/components/saints/MasterReading.svelte`:

```diff
diff --git a/apps/web/src/components/saints/MasterReading.svelte b/apps/web/src/components/saints/MasterReading.svelte
index 549cb16..5a089f5 100644
--- a/apps/web/src/components/saints/MasterReading.svelte
+++ b/apps/web/src/components/saints/MasterReading.svelte
@@ -33,7 +33,9 @@ let { master, text, prompt, chart, still = prefersStill() }: Props = $props();
 const ABOUT = 'About this reading';
 const FIGURE_GATHER_MS = 1100;
 
+/** Rendered on the server, where nothing moves; the browser asks again as the page hydrates. */
 function prefersStill(): boolean {
+  if (typeof window === 'undefined') return true;
   return new URLSearchParams(location.search).has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
 }
```

`apps/web/src/pages/saints-and-sages/[slug].astro`:

```diff
diff --git a/apps/web/src/pages/saints-and-sages/[slug].astro b/apps/web/src/pages/saints-and-sages/[slug].astro
index 6b0dad8..ed5b0e8 100644
--- a/apps/web/src/pages/saints-and-sages/[slug].astro
+++ b/apps/web/src/pages/saints-and-sages/[slug].astro
@@ -23,6 +23,14 @@ const kind = (run: Run): 'cite' | 'em' | 'strong' | 'plain' =>
   description={`${model.opening} A reading of ${master.name}'s birth moment, written blind from his charts.`}
   path={`/saints-and-sages/${master.slug}`}
 >
+  <noscript>
+    <!-- With no script the book can't turn: it gives way to his reading as plain text. -->
+    <style is:inline>
+      .island {
+        display: none;
+      }
+    </style>
+  </noscript>
   <noscript>
     <!-- His reading as plain text, for a browser that runs no script: the book takes its place when one does. -->
     <article class="plain">
@@ -87,7 +95,7 @@ const kind = (run: Run): 'cite' | 'em' | 'strong' | 'plain' =>
     </article>
   </noscript>
   <div class="island">
-    <MasterReading client:only="svelte" {master} {text} {prompt} {chart} />
+    <MasterReading client:load {master} {text} {prompt} {chart} />
   </div>
   <SiteFooter />
 </Base>
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/lighthouse.test.ts`, then `pnpm --filter @yuhd/web build`, the e2e spec, and `pnpm --filter @yuhd/web lighthouse`
Expected: PASS: lighthouse.test 21; e2e 15; Lighthouse passes, the master's page at about 0.98 (if its medians differ much from 1.84 s, 1.84 s, 2.03 s, 0.045 on the executor's machine, set the budgets from them with the home page's room and say so in CI_MASTER_BUDGETS' comment).

- [ ] **Step 5: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add -A apps/web biome.json
git commit -m "perf(web): a master's page renders its book on the server, and joins Lighthouse CI" -m "Mounted only in the browser, his reading's title painted at 3.3 s on a cold cache and the page scored 0.89; rendered on the server and hydrated, it paints at 1.8 s and scores 0.98. With no script, the book gives way to the plain text. It runs with the home page in Lighthouse, held to 0.9 here and to budgets from its medians on CI." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 6: The docs

Spec §1.2's sentence goes into PRODUCT.md and the overview spec verbatim; README names the pages and both tools; the Saints & Sages spec records what changed since its approval (§1.3).

**Files:**
- Modify: `PRODUCT.md`, `README.md`, `docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`, `docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md`

- [ ] **Step 1: Make the changes**

`PRODUCT.md`:

```diff
diff --git a/PRODUCT.md b/PRODUCT.md
index bdfcddf..d1e4dba 100644
--- a/PRODUCT.md
+++ b/PRODUCT.md
@@ -47,7 +47,7 @@ Success means:
 
 **v1.1:** astrocartography; the public reference library (one page per gate, nakshatra, day master and channel).
 
-**Not doing:** accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages.
+**Not doing:** accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages. Saints & Sages pages, readings of masters from the series who have died, written about them rather than to a visitor, are not celebrity pages; they are the one exception to readings framed as about another adult, and a visitor's own reading is still always written to "you".
 
 **Constraints:**
```

`README.md`:

```diff
diff --git a/README.md b/README.md
index 6c12433..42bf90f 100644
--- a/README.md
+++ b/README.md
@@ -7,6 +7,7 @@ Your birth moment, read through three traditions at once: Jyotish, Human Design
 - **Your sky** ([yuhd.com](https://yuhd.com)): enter a birth date, time and place, confirm how the time zone is read, and the three charts are worked out on your device.
 - **Your charts** (`/chart`): the Human Design bodygraph, the Jyotish chart (D1, D9 and D10, South or North Indian) and the four pillars, with how far the birth time could be off before each fact changes, and the conventions each is computed with.
 - **A reading** (`/reading`): choose up to three questions, ask one of your own and pick a voice. yuhd writes the prompt; you take it to ChatGPT, Claude or Gemini, or download it with the charts' images, and paste the reading back. Or write it with your own key: Anthropic, OpenAI, OpenRouter (signed in with no key to copy), DeepSeek, Gemini, Mistral, Groq or xAI, or Ollama or LM Studio on your computer; the reading streams into the book as it is written, and its last page takes your follow-up questions. Every citation in it is checked against your chart on your device, and the reading is kept as a book you can print as a keepsake.
+- **Saints & Sages** (`/saints-and-sages`): readings of masters from the [Saints & Sages](https://walktalkmeditate.com/saints-and-sages) series who have died, each written blind by Claude Opus 5.5 from the sky he was born under and approved by the maintainer, shown in the same book; the index draws each master's birth sky.
 - **Profiles** (`/profiles`): kept in this browser only, exported and imported as `.yuhd` files, or forgotten all at once.
 
 Your charts, profiles and readings stay on your device. With your own key, your browser sends the prompt straight to the provider you chose; yuhd's server never sees your key or your chart. The site counts page views, without cookies, and nothing else.
@@ -24,6 +25,8 @@ pnpm build
 pnpm --filter @yuhd/web e2e             # Playwright on the built site
 pnpm --filter @yuhd/web lighthouse      # the pages' performance and accessibility budgets
 pnpm --filter @yuhd/web eval:readings   # reading evals: calls a paid AI API with the key in .env
+pnpm --filter @yuhd/web write:masters   # Saints & Sages readings: drafts with a paid AI API, keeps the approved one
+pnpm --filter @yuhd/web checklist:own-key  # the own-key checklist's terminal half, with the keys in .env
 ```
 
 The design starts with the [v1 overview](docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md); each phase has its own spec in [`docs/superpowers/specs`](docs/superpowers/specs).
```

`docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`:

```diff
diff --git a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
index 924dc10..5b3717c 100644
--- a/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
+++ b/docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md
@@ -38,7 +38,7 @@ yuhd reads a person's birth moment through three traditions at once: **Jyotish**
 | **v1** | Sky engine for the three systems, birth-time sensitivity, stated conventions; birth details with time-zone confirmation; chart pages with plain-language meanings; profiles on the device with export, import and "forget everything"; the reading menu, voice options and child mode; the shared prompt builder; three AI paths (copy, your own key with many providers, free Opus); every sentence linked to the sky, with fact-checking and paste-back; print keepsake; live-sky design |
 | **v1.1** | Astrocartography with three-tradition geography; the reference library (one public page per gate, nakshatra, day master and channel) |
 | **Later** | Gallery of notable people who have passed away, read through the exact public pipeline; Pairs (two charts across three systems); your sigil share card; chart as sound; turning-points calendar export; "Ask the three"; engine on npm plus an MCP server; donations (sliding-scale); translations |
-| **Not doing** | Accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages |
+| **Not doing** | Accounts; storing charts or readings on our servers; readings framed as about another adult (profiles may hold anyone's birth details, and a reading for another adult's profile is written to that person as "you"); payments in v1; celebrity pages. Saints & Sages pages, readings of masters from the series who have died, written about them rather than to a visitor, are not celebrity pages; they are the one exception to readings framed as about another adult, and a visitor's own reading is still always written to "you". |
 
 ## 4. Architecture
```

`docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md`:

```diff
diff --git a/docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md b/docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md
index b347547..8171f2d 100644
--- a/docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md
+++ b/docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md
@@ -30,6 +30,17 @@ The first three are Lahiri Mahasaya, Sri Yukteswar and Paramahansa Yogananda. La
 
 The "Not doing" line keeps "celebrity pages" and gains a sentence: "Saints & Sages pages, readings of masters from the series who have died, written about them rather than to a visitor, are not celebrity pages." The same sentence is the one exception to "readings framed as about another adult": a visitor's own reading is still always written to "you".
 
+### 1.3 Changes since approval
+
+Decided while building, each recorded in its plan's ledger:
+
+- **The core asks for "the person these charts describe"**, not "who he was" (§3), and the prompt says the model isn't told who he was and should set aside dates it recognizes (plan 1's final review): the blind decision (§1.1, 4) outranks §3's wording.
+- **Each master's data names the other names he went by** (`aliases`) for write:masters' "names him" check, and **his birthplace as his page names it** (`born.place.name`, "Ghurni, now Krishnanagar").
+- **Drafts go to one folder per run**, `.evals/saints-and-sages/<date>-<time>/`, so no run overwrites another's (§5).
+- **Each master's chart is saved beside his file** (`<slug>.chart.json`, written by `write:masters --charts` and `--keep`), and the pages read it (§6.2): Astro's bundled build can't load the engine's files. The data test rebuilds every chart and fails until they are written again after an engine change.
+- **Laozi and the Buddha close the index**, as skies that can't be drawn ("No dated birth, so there is no sky to read"), from `src/data/saints-and-sages-undated.json`: chosen by the maintainer with the comps (docs/design/saints-and-sages/, decision 6), where §1 named only the three.
+- **The index names the nodes as the site's band does** ("North Node", "South Node"), where the comps drew Rahu and Ketu.
+
 ## 2. The masters
 
 Dates are checked against each episode's ledger. Every exact birth date is graded reported there; none rests on a document the series has seen.
```

- [ ] **Step 2: Check and commit**

Run: `grep -c 'are not celebrity pages' PRODUCT.md docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md`
Expected: 1 in each.

```bash
git add PRODUCT.md README.md docs/superpowers/specs
git commit -m "docs: the Saints & Sages pages in PRODUCT.md, the overview, README and the spec's changes" -m "PRODUCT.md and the overview keep no celebrity pages and name the Saints & Sages pages as not those, the one exception to readings about another adult. README names the pages and both tools. The spec records what changed since approval: the core's wording, aliases and the birthplace's name, folders per run, the saved charts, the undated masters closing the index, the nodes' names." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: The finish: design review, motion review, DESIGN.md (controller task)

Not dispatched to an implementer: the controller runs the Impeccable finish with the built pages, as plan 2c's Task 10 did. Spec §7: "The build ends with the design finish review and the motion review, and `DESIGN.md` and its sidecar are updated from what shipped."

- [ ] **Step 1: Capture**

Serve the build (`pnpm exec wrangler dev --port 4420` in `apps/web`) and capture at 1440 and 390, settled (`?still`) and in motion: the index (and with an entry hovered: `/saints-and-sages?still`, then hover Yogananda's entry), a master's first page, a turned page, About this reading (`/saints-and-sages/lahiri-mahasaya`, turned to its end), a mark opened, and the plain text with script off. Run `.claude/skills/impeccable/scripts/impeccable detect --json` on the changed components.

- [ ] **Step 2: The finish review**

Spawn `impeccable-finish-reviewer` with the request (spec §6 and §7), the approved comps (`docs/design/saints-and-sages/`, their README's twelve decisions), the surface brief (`apps/web/src/pages/saints-and-sages/index.astro`), the captures, the detector's findings and `craft-floor.md`. Act on its disposition word; fix rounds as the Impeccable playbook says (at most two rounds; then the maintainer chooses between shipping and another round). Each visual fix is recaptured.

- [ ] **Step 3: The motion review**

Spawn `impeccable-motion-reviewer` with captures of the skies arriving, an entry's constellation drawing on hover, a page turn, and the figure gathering, each also under reduced motion. Act on its findings as Step 2.

- [ ] **Step 4: DESIGN.md and its sidecar**

Spawn `impeccable-documenter` with the project root, the shipped pages, the direction contract and PRODUCT.md: an extension of an established world, so it adds the Saints & Sages components (the index's birth skies, the lives ruler, About this reading, the born line) to DESIGN.md and checks the rest against the incumbent system. Then restamp the sidecar: `.claude/skills/impeccable/scripts/impeccable design-sidecar stamp`.

- [ ] **Step 5: Gates and commit**

Run: `pnpm lint && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web test && pnpm --filter @yuhd/web build && pnpm --filter @yuhd/web e2e`
Expected: all green (the full e2e suite on the three projects).

```bash
git add -A apps/web DESIGN.md
git commit -m "docs: DESIGN.md follows the Saints & Sages pages" -m "The finish and motion reviews' fixes, and DESIGN.md with the index's birth skies, the lives ruler, About this reading and the born line." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After the last task

Run the final review as the executing skill says (the whole branch, on the most capable model), then fix and merge into local `main`. The push is the maintainer's call; once pushed, watch CI to the deploy, read the first CI Lighthouse run's numbers for the master's page against its budgets, and check `https://yuhd.com/saints-and-sages` and one master's page live.

Outside this repository, at the maintainer's word: each episode's page on walktalkmeditate.com links to its master's page (`https://yuhd.com/saints-and-sages/<slug>`), and the episode descriptions on YouTube may too.
