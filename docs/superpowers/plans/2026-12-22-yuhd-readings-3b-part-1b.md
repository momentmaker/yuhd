# yuhd phase 3b, part 1b: the reading page — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The working `/reading` page: a profile's kept readings as a book of pages whose points of light open the facts they rest on and link to the chart, lit; a new reading's menu and child mode; the prompt taken to a chat; a pasted reading checked here and kept; imported readings rebuilt; other tabs told; and the printed keepsake.

**Architecture:** Pure TypeScript in `apps/web/src/lib/reading/` does the thinking, unit-tested in Vitest's node project: the facts behind each tag come from the reading's own prompt lines (`promptFacts`), runs of tags gather into one mark per tradition (`gather`), a reading becomes a title and pages (`bookOf`), and the records the page keeps are built and checked by pure functions (`session.ts`). Svelte 5 components in `apps/web/src/components/reading/` draw them, tested in Vitest's browser project on Chromium and WebKit; `ReadingPage.svelte` wires them to the profile store, the engine and the `BroadcastChannel`, the way `ChartPage.svelte` does. A reading is only ever drawn from the Markdown reader's tree.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1, TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects), Playwright 1.66.0 with `@axe-core/playwright`, `idb` 8.0.4, the `@yuhd/engine` package (`@yuhd/engine/ids` and the engine client store in the site), Biome. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` (binding), with the approved comps in `docs/design/3b-reading/` (README decisions 1 to 9 and its notes for plan 1b) and the surface brief that `.claude/skills/impeccable/scripts/impeccable context --target apps/web/src/pages/reading.astro` prints. This plan covers Part 1's build step 6, the page, and step 7, the keepsake, without the comps' drawn figures and motion. **Plan 1c** covers those (the sky band and its threads, the frontispieces, the braid, the constellation and the keepsake's cover, the stardust turns), the copy path's Download (the `.zip` with `prompt.md` and three chart images), the menu's "what it will read" list, and step 8, the finish: the Reading link on `/chart`, Lighthouse budgets for `/reading`, PRODUCT.md, the overview and the README, and the design finish review. Part 1 ships when plan 1c is done.

**Builds on:** plan 1a, merged and live at `e13dcf8`: `apps/web/src/lib/reading/` (`menu.ts`, `prompt.ts`, `citations.ts`, `markdown.ts`, `record.ts`, `testing.ts`), IndexedDB version 2 with its `readings` store and `.yuhd` version 2 (`apps/web/src/lib/storage/`), and phase 3a's chart page, chart view models and engine client store. The ledger `.superpowers/sdd/2026-12-21-yuhd-readings-3b-part-1a/progress.md` holds 1a's hand-off and deferred minors.

**Checked before handoff:** every task's code was built in a scratch copy of `main` at `e13dcf8`, then rebuilt as one commit per task, in order, with each task's own test command run after its commit (the counts are in each task's last run step). On the final tree, which is the same as the twelfth commit's:
- `pnpm lint` clean; `pnpm --filter @yuhd/web check` 0 errors and 0 warnings;
- `pnpm --filter @yuhd/web test`: 1,546 tests and the speed test;
- `pnpm --filter @yuhd/web build`, then the full Playwright suite: 186 passed, 40 skipped by project, as before;
- both greps of Task 13 empty.

Not run: Lighthouse (plan 1c sets `/reading`'s budgets from its first runs, spec §8.3).

**Rulings made while writing this plan** (the maintainer reviews them with it):
1. **Part 1's page is split into plan 1b (the working page) and plan 1c (the figures and motion, the Download, and the finish).** One plan for both would run to about twice plan 1a's length with no review between them; the working page can be reviewed and merged on its own, and `/reading` stays unlinked until 1c's finish adds the Reading link.
2. **The Download moves to 1c.** Its chart images need the fonts embedded in an SVG drawn to a canvas, and BaZi's figure is HTML, not SVG: the riskiest piece of Part 1, kept apart. Copy prompt, the three chat apps and the by-hand fallback cover the copy path until then.
3. **The menu's "what it will read" list moves to 1c with the sky band**: it needs each question mapped to the placements it reads, which the band lights too.
4. **A note's facts come from the reading's own prompt** (the lines the model saw, as the chart was when it was written), **then from today's chart** for any tag the prompt lacks, such as a reading pasted with no prompt.
5. **Earlier readings stay within reach on a phone,** as a row of dates. The comps hid them there, which would leave a phone no way to reopen one.
6. **Keeping or deleting a reading is announced as `profiles-changed`.** `/chart` and `/profiles` treat any other message as "forgotten" and would send their tabs home.
7. **The Worker's retired `/reading` gives way to the page with a new `'/reading/*'` form**, so the old site's paths under it stay 410.
8. **A table in a reading reads as a list of its rows**, cells joined by " · " (plan 1a's minor 11): drawing tables is left for later.
9. **`/chart`'s jump to a lit row is instant, after the fonts have loaded**, so a slow phone's late layout can't cut it short.
10. **A cited placement missing today** is "Your chart now reads this differently" when it belongs to the chart, and a passed moment of the sky, with no link and no warning, when it is a transit, a contact, a year pillar, a turning point or an antar or pratyantar dasha.
11. **Plan 1a's minor 7 stays deferred:** the page only ever puts a waiting prompt as the newest, so six can't be left waiting through it. **Minor 18 stays deferred:** the menu offers only its own questions.

## Global Constraints

- Node ≥ 26, pnpm 10.18.2. Run TypeScript scripts with `node file.ts` (type stripping).
- No new dependency in this plan.
- Biome formats and lints everything. `pnpm lint` (`biome check .`) must report no errors and no warnings. Run `pnpm exec biome check --write <paths>` on the files a task touches, and keep what Biome rewrites. `pnpm --filter @yuhd/web check` (astro check, then svelte-check with `--fail-on-warnings`) must report 0 errors and 0 warnings. It needs the engine built once (`pnpm --filter @yuhd/engine build`).
- Style: 2 spaces, single quotes, semicolons, trailing commas, 120 columns; kebab-case file names for TypeScript, PascalCase for Svelte components; named exports; explicit return types on exported functions; no `any`; no non-null assertions; type guards instead of casts in app code (tests may cast fixture JSON and DOM elements).
- `.ts` files compile under Astro's `strictest` config. Files in `lib/` import siblings with the `.ts` extension; Svelte files import without it.
- Text is bound, never parsed: no `{@html}`, `innerHTML`, `outerHTML` or `insertAdjacentHTML` in app code. A reading reaches the page only as the Markdown reader's tree.
- `src/lib/reading/` and `src/components/reading/` import values only from `@yuhd/engine/ids`, `@yuhd/engine/version` and `src/lib`; from `@yuhd/engine` they import types only, so `/reading` never imports a value from the engine's index (spec §8.3). The engine runs through the existing engine client store.
- `PROMPT_VERSION` stays 1, and this plan changes none of the prompt's text: the snapshots in `src/lib/reading/__prompts__/` stay as they are.
- One Ember per screen (DESIGN.md, the surface brief): Copy prompt on the menu, until a checked reading waits to be kept, when Keep it is the Ember; none on a reading, where the page turn leads. Arc Light only for what the sky supplies (marks, lit rows); the error color for a tag not in the chart; no cards or panels; hairlines.
- Copy: American English; plain, warm, second person, short sentences (PRODUCT.md).
- Tests describe behavior in their names. Where a test has setup and an action, it marks them with `// #given`, `// #when` and `// #then` comments.
- Vitest 5's browser mode: `render` returns a promise, so await it. `toHaveTextContent` matches an element's whole text; use `toMatchTextContent` for part of it. A control hidden with `visibility: hidden` is out of the accessibility tree: count it with `locator.elements()`. Playwright won't click a control marked `aria-disabled`: a test of a tap on one passes `{ force: true }`.
- Ports: never run anything on 3000 or 4321. e2e uses 4417, Lighthouse 4419, ad-hoc previews 4420.
- Commits: one per task; the body says why; end every message with a `Co-Authored-By:` line naming the model that wrote the commit (for Opus 5.5: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`). Never put backticks in `git commit -m`. Never `--no-verify`. Never push; the controller asks the maintainer.
- Never commit `research-local/`, `.superpowers/`, `.claude/`, `.impeccable/`, `apps/web/public/engine/` or `apps/web/.evals/`.

## Review Focus

1. **A reading citing a fact its own prompt never printed, or pasted with no prompt at all:** its note still names the fact, from today's chart, rather than a bare ID. Pinned in Task 11 (the note names "Type: Manifestor" for a reading whose prompt names nothing) and Task 12.
2. **A paste that is empty, far too long, or answers none of several waiting prompts:** refused in plain words, or checked against today's chart. Pinned in Tasks 3 and 8.
3. **An imported reading the engine can't rebuild:** its tags are drawn unchecked and say so, never flagged as wrong. Pinned in Tasks 5, 10 and 11.
4. **Another tab keeping or deleting a reading, or forgetting everything:** this tab follows, and a reading's message never sends `/chart` or `/profiles` home. Pinned in Task 11.
5. **A phone:** earlier readings stay in reach, a swipe turns the page, and the keepsake prints only itself. Pinned in Tasks 6, 9 and 12.

## File Structure

```
apps/web/
  src/content/what-this-is.ts                  five kinds only a reading cites (Task 1)
  src/lib/reading/
    notes.ts (+ test)                           a tag's prompt fact lines, what it is, where it stands now (Task 1)
    gather.ts (+ test), book.ts (+ test)        runs of tags as marks; a reading as a title and pages (Task 2)
    markdown.ts (+ test)                        tables read as lists (Task 2)
    session.ts (+ test)                         the records the page keeps; paste checks; summary and lines (Task 3)
    then-and-now.ts (+ test)                    the chapter line and the colophon (Task 6)
    rebuild.ts (+ test)                         an imported reading's IDs, rebuilt (Task 10)
  src/lib/chart/chart-link.ts, links.ts (+ tests)   /chart#<id>/<citation>; the body an ID is about (Task 4)
  src/components/chart/ChartPage.svelte, FactsList.svelte, FactRow.svelte, NowStrip.svelte (+ test)   lit rows (Task 4)
  src/components/reading/                       (new)
    Mark.svelte, Prose.svelte, FactNote.svelte (+ test)          points of light and their notes (Task 5)
    ReadingBook.svelte, Contents.svelte, BackMatter.svelte, swipe.ts (+ tests)   the book (Task 6)
    Menu.svelte (+ test)                        the menu and the copy path (Task 7)
    PasteBack.svelte (+ test)                   paste-back (Task 8)
    Keepsake.svelte (+ test)                    the printed keepsake (Task 9)
    ReadingPage.svelte (+ test)                 the page (Task 11)
  src/pages/reading.astro                       the route (Task 11)
  worker/routes.ts (+ test), scripts/precache.ts (+ test)   /reading served, precached (Task 11)
  scripts/eval/checks.ts                        the judge reads facts through promptFacts (Task 1)
  e2e/reading.spec.ts, helpers.ts, head.spec.ts, a11y.spec.ts   end to end (Task 12)
```

---

### Task 1: The facts behind a tag

A note under a sentence says what its tags rest on. The words come from the reading's own prompt: each fact line there carries its tags, so `promptFacts` reads, for every tag, the line's section, the fact before the tags and the note after them ("Holds if the birth time is right within ±13 minutes"). `whatThisIs` gives the one plain line for the kind of fact an ID names, and five new kinds join `WHAT_THIS_IS` for facts only a reading cites: house lords, transits, contacts, ten gods and hidden stems (plan 1a's parked "what this is" for `jy:contact`). `placeNow` says where a cited placement stands today: still in the chart (a link), read differently since (a convention changed), or a moment of the sky that has passed. The eval judge's own copy of the prompt parsing gives way to `promptFacts`.

**Files:**
- Create: `apps/web/src/lib/reading/notes.ts`
- Modify: `apps/web/scripts/eval/checks.ts`
- Modify: `apps/web/src/content/what-this-is.ts`
- Test: `apps/web/src/lib/reading/notes.test.ts`

**Interfaces:**
- Consumes: `extractCitations` (`@yuhd/engine/ids`); `WHAT_THIS_IS` (`src/content/what-this-is.ts`); `readingIds` (plan 1a).
- Produces: `Tradition` (`'hd' | 'jy' | 'bz' | 'sky'`), `TRADITION_NAMES`, `PromptFact` (`line`, `section`, `fact`, `detail`), `traditionOf(id)`, `promptFacts(prompt): ReadonlyMap<string, readonly PromptFact[]>`, `whatThisIs(id): string | null`, `Place` (`'link' | 'changed' | 'past'`), `placeNow(id, here)`; `WhatKind` in `src/content/what-this-is.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/notes.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import type { TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { EXACT, WINDOW } from '../chart/testing.ts';
import { readingIds } from './citations.ts';
import exactTimingJson from './fixtures/exact-timing-1y.json';
import windowTimingJson from './fixtures/window-timing-1y.json';
import { placeNow, promptFacts, traditionOf, whatThisIs } from './notes.ts';

const snapshot = (name: string): string => readFileSync(new URL(`./__prompts__/${name}.md`, import.meta.url), 'utf8');
const EXACT_PROMPT = snapshot('exact');

describe('promptFacts', () => {
  it("reads a tag's line as the prompt gave it: its section, the fact before the tags and the note after them", () => {
    // #given the prompt for the Tokyo test chart
    // #when its facts are read
    const facts = promptFacts(EXACT_PROMPT);
    // #then the type's line keeps its strategy as the fact and its time note as the detail
    expect(facts.get('hd:type:manifestor')).toEqual([
      {
        line: expect.any(Number),
        section: 'Human Design',
        fact: 'Type: Manifestor (Strategy: to inform before acting)',
        detail: expect.stringMatching(/^Holds if the birth time is right within/),
      },
    ]);
  });

  it('names one line for every tag it carries, so tags on one line are one row of the chart', () => {
    const facts = promptFacts(EXACT_PROMPT);
    const [house] = facts.get('jy:moon:house:9') ?? [];
    const [dignity] = facts.get('jy:moon:dignity:exalted') ?? [];
    expect([house?.section, house?.fact.startsWith('Moon: Taurus 27°'), house?.line]).toEqual([
      'Jyotish: the birth chart (D1)',
      true,
      dignity?.line,
    ]);
  });

  it('keeps every line a tag appears on, such as a transit now and its next ingress', () => {
    const lines = (promptFacts(EXACT_PROMPT).get('jy:transit:jupiter:leo') ?? []).map((f) => f.section);
    expect(lines).toEqual(['Now, as of December 18, 2026', 'The next 12 months']);
  });

  it('reads only fact lines: a tag in the prose about citations names no fact', () => {
    const prompt =
      '## Citations\n\nFor example ⟦hd:type:generator⟧.\n\n## The charts\n\n### BaZi\n\n- Day master: 庚 gēng ⟦bz:day-master:geng⟧';
    expect([...promptFacts(prompt).keys()]).toEqual(['bz:day-master:geng']);
  });
});

describe('traditionOf', () => {
  it("names each tag's tradition by its prefix, and the sky's for anything else", () => {
    expect(
      ['hd:type:manifestor', 'jy:moon:house:9', 'bz:luck:yi-you', 'sky:saturn-return:1', 'xx:y'].map(traditionOf),
    ).toEqual(['hd', 'jy', 'bz', 'sky', 'sky']);
  });
});

describe('whatThisIs', () => {
  it.each([
    ['exact', EXACT, exactTimingJson],
    ['window', WINDOW, windowTimingJson],
  ])('has a line for every ID the %s chart and its year can be cited by', (_name, envelope, timing) => {
    // #given every ID a reading of the chart may cite
    const ids = readingIds(envelope, timing as unknown as TimingReport);
    // #when each is looked up
    // #then none is without a "what this is" line
    expect(ids.filter((id) => whatThisIs(id) === null)).toEqual([]);
  });

  it('says what a contact, a house lord, a transit, a hidden stem and a dasha are', () => {
    expect(
      [
        'jy:contact:saturn:moon',
        'jy:house:10:lord:mercury',
        'jy:transit:saturn:aries',
        'bz:hidden:year:ding',
        'jy:dasha:jupiter:mars',
      ].map((id) => whatThisIs(id)?.split(' ').slice(0, 3).join(' ')),
    ).toEqual(['A contact is', 'Each house is', 'A transit is', 'Each earthly branch', 'Each maha dasha']);
  });

  it('has no line for an ID yuhd never writes', () => {
    expect(whatThisIs('hd:mood:sunny')).toBeNull();
  });
});

describe('placeNow', () => {
  const here = new Set(['jy:moon:house:9', 'jy:transit:saturn:pisces']);

  it('links a placement the chart still has, and says when the chart now reads one differently', () => {
    expect([placeNow('jy:moon:house:9', here), placeNow('jy:moon:house:10', here)]).toEqual(['link', 'changed']);
  });

  it('calls a moment of the sky that has passed past, not changed', () => {
    expect(
      [
        'jy:transit:jupiter:cancer',
        'jy:contact:saturn:moon',
        'bz:annual:2026:bing-wu',
        'sky:saturn-return:1',
        'jy:dasha:jupiter:mars',
      ].map((id) => placeNow(id, here)),
    ).toEqual(['past', 'past', 'past', 'past', 'past']);
  });

  it('calls a maha dasha or a luck pillar the chart no longer has changed: they belong to the chart, not the year', () => {
    expect([placeNow('jy:dasha:venus', here), placeNow('bz:luck:jia-shen', here)]).toEqual(['changed', 'changed']);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/notes.test.ts src/content scripts/eval`
Expected: FAIL: "Cannot find module './notes.ts'".

- [ ] **Step 3: Write the code**

`apps/web/scripts/eval/checks.ts` (apply this change):

```diff
diff --git a/apps/web/scripts/eval/checks.ts b/apps/web/scripts/eval/checks.ts
index fe63009..5e7f96b 100644
--- a/apps/web/scripts/eval/checks.ts
+++ b/apps/web/scripts/eval/checks.ts
@@ -1,5 +1,6 @@
 import { extractCitations } from '@yuhd/engine/ids';
 import { type CitationCount, checkCitations, countCitations } from '../../src/lib/reading/citations.ts';
+import { promptFacts } from '../../src/lib/reading/notes.ts';
 
 export type ReadingChecks = {
   citations: CitationCount;
@@ -121,24 +122,15 @@ export function checkReading(text: string, ids: ReadonlySet<string>): ReadingChe
 
 const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
 
-/** Each tag written beside a fact in the prompt's lists, with those lines, tags taken out. */
-function factLinesById(prompt: string): Map<string, string[]> {
-  const lines = new Map<string, string[]>();
-  for (const line of prompt.split('\n')) {
-    if (!line.startsWith('- ')) continue;
-    const fact = line.slice(2).replace(TAG, ' ').replace(/\s+/g, ' ').trim();
-    for (const { id } of extractCitations(line)) lines.set(id, [...new Set([...(lines.get(id) ?? []), fact])]);
-  }
-  return lines;
-}
-
-/** The tagged sentences whose tags the prompt lists, each with the facts they name. */
+/** The tagged sentences whose tags the prompt lists, each with the facts they name, as the prompt wrote them. */
 export function claimPairs(prompt: string, reading: string): ClaimPair[] {
-  const facts = factLinesById(prompt);
+  const facts = promptFacts(prompt);
+  const lineOf = ({ fact, detail }: { fact: string; detail: string | null }): string =>
+    detail ? `${fact} ${detail}` : fact;
   return sentencesOf(reading)
     .map((sentence) => ({
       sentence,
-      facts: [...new Set(extractCitations(sentence).flatMap(({ id }) => facts.get(id) ?? []))],
+      facts: [...new Set(extractCitations(sentence).flatMap(({ id }) => (facts.get(id) ?? []).map(lineOf)))],
     }))
     .filter((pair) => pair.facts.length > 0)
     .map((pair, i) => ({ n: i + 1, ...pair }));
```

`apps/web/src/content/what-this-is.ts` (apply this change):

```diff
diff --git a/apps/web/src/content/what-this-is.ts b/apps/web/src/content/what-this-is.ts
index dfe8d51..0fbc19e 100644
--- a/apps/web/src/content/what-this-is.ts
+++ b/apps/web/src/content/what-this-is.ts
@@ -1,8 +1,11 @@
 import type { FactKind } from '../lib/chart/facts.ts';
 import type { NowKind } from '../lib/chart/now.ts';
 
+/** The kinds of fact a reading can cite: the chart page's rows, its now strip, and a few only a reading names. */
+export type WhatKind = FactKind | NowKind | 'jy-lord' | 'jy-transit' | 'jy-contact' | 'bz-ten-god' | 'bz-hidden';
+
 /** One plain line per kind of fact: what it is, not what it means for you (that is a meaning, part 3c). */
-export const WHAT_THIS_IS: Readonly<Record<FactKind | NowKind, string>> = {
+export const WHAT_THIS_IS: Readonly<Record<WhatKind, string>> = {
   'hd-type':
     'Your type is the broad way you meet the world in Human Design. Each type comes with a strategy for making choices.',
   'hd-authority':
@@ -40,6 +43,16 @@ export const WHAT_THIS_IS: Readonly<Record<FactKind | NowKind, string>> = {
   'jy-pratyantar': 'Each antar dasha divides again into pratyantar dashas, a few weeks to a few months long.',
   'bz-luck-now': 'The ten-year luck pillar you are in now, read against your four birth pillars.',
   'bz-annual': 'Every year has its own pillar too, read against your chart and your current luck pillar.',
+  'jy-lord':
+    "Each house is ruled by the graha that rules its sign. That graha is the house's lord, and Jyotish reads the house through it.",
+  'jy-transit':
+    'A transit is where a graha moves through the sky now, counted from your ascendant and your Moon. Jupiter and Saturn move slowly, so theirs last months or years.',
+  'jy-contact':
+    'A contact is a day when Jupiter or Saturn reaches the exact place of a point in your birth chart, or comes back to its own: a return.',
+  'bz-ten-god':
+    'Each stem in your chart stands to your day master as one of ten gods: a peer, an output, wealth, an authority or a resource.',
+  'bz-hidden':
+    'Each earthly branch holds one to three stems inside it. BaZi reads these hidden stems beside the ones on top.',
   'sky-turning':
     'Turning points are dates when a long period changes, or when a slow planet returns to, or reaches the point opposite, where it stood at your birth.',
 };
```

`apps/web/src/lib/reading/notes.ts`:

```ts
import { extractCitations } from '@yuhd/engine/ids';
import { WHAT_THIS_IS, type WhatKind } from '../../content/what-this-is.ts';

export type Tradition = 'hd' | 'jy' | 'bz' | 'sky';

/** The name a tradition goes by on the page. */
export const TRADITION_NAMES: Readonly<Record<Tradition, string>> = {
  hd: 'Human Design',
  jy: 'Jyotish',
  bz: 'BaZi',
  sky: 'The sky',
};

/** One line of the prompt's charts that names a tag: the fact before its tags, and what the prompt adds after them. */
export type PromptFact = {
  /** The line's place in the prompt: tags on one line name one row of the chart. */
  line: number;
  /** The heading it sits under, such as "Jyotish: the birth chart (D1)". */
  section: string;
  fact: string;
  detail: string | null;
};

const HD_KINDS: Readonly<Record<string, WhatKind>> = {
  type: 'hd-type',
  authority: 'hd-authority',
  profile: 'hd-profile',
  definition: 'hd-definition',
  center: 'hd-center',
  channel: 'hd-channel',
  cross: 'hd-cross',
  gate: 'hd-activation',
  personality: 'hd-activation',
  design: 'hd-activation',
};

const BZ_KINDS: Readonly<Record<string, WhatKind>> = {
  pillar: 'bz-pillar',
  'day-master': 'bz-day-master',
  strength: 'bz-strength',
  element: 'bz-balance',
  favorable: 'bz-favorable',
  clash: 'bz-clash',
  luck: 'bz-luck',
  annual: 'bz-annual',
  'ten-god': 'bz-ten-god',
  hidden: 'bz-hidden',
};

/** The tradition a tag belongs to: Human Design, Jyotish or BaZi by its prefix; the sky's own facts otherwise. */
export function traditionOf(id: string): Tradition {
  const prefix = id.split(':')[0];
  return prefix === 'hd' || prefix === 'jy' || prefix === 'bz' ? prefix : 'sky';
}

/** Every tag on a fact line of the prompt (a line starting "- "), with the lines that carry it, in the prompt's order. */
export function promptFacts(prompt: string): ReadonlyMap<string, readonly PromptFact[]> {
  const facts = new Map<string, PromptFact[]>();
  let section = '';
  prompt.split('\n').forEach((text, line) => {
    if (text.startsWith('### ')) section = text.slice(4).trim();
    else if (text.startsWith('## ')) section = '';
    if (!text.startsWith('- ')) return;
    const tags = extractCitations(text);
    const first = tags[0];
    const last = tags.at(-1);
    if (!first || !last) return;
    const after = text.slice(last.end).trim();
    const fact: PromptFact = { line, section, fact: text.slice(2, first.start).trim(), detail: after || null };
    for (const { id } of tags) {
      const list = facts.get(id) ?? [];
      if (!list.some((f) => f.line === line)) list.push(fact);
      facts.set(id, list);
    }
  });
  return facts;
}

function kindOf(id: string): WhatKind | null {
  const parts = id.split(':');
  const [system, field = '', next = ''] = parts;
  if (system === 'hd') return HD_KINDS[field] ?? null;
  if (system === 'bz') return BZ_KINDS[field] ?? null;
  if (system === 'sky') return 'sky-turning';
  if (system !== 'jy') return null;
  if (field === 'dasha') return parts.length === 3 ? 'jy-maha' : parts.length === 4 ? 'jy-antar' : 'jy-pratyantar';
  if (field === 'house') return 'jy-lord';
  if (field === 'transit') return 'jy-transit';
  if (field === 'contact') return 'jy-contact';
  if (next === 'd9' || next === 'd10') return 'jy-varga';
  return field === 'lagna' ? 'jy-ascendant' : 'jy-graha';
}

/** What a cited fact is, in one plain line chosen by the kind its ID names; null for an ID yuhd never writes. */
export function whatThisIs(id: string): string | null {
  const kind = kindOf(id);
  return kind ? WHAT_THIS_IS[kind] : null;
}

/** Where a found tag's placement stands today: still in the chart, read differently since, or a passed moment of the sky. */
export type Place = 'link' | 'changed' | 'past';

/**
 * Where a cited placement stands in the chart as it is now (spec §3.5), given today's IDs. A transit, a contact, a year
 * pillar, a turning point and an antar or pratyantar dasha were the sky of their time, so a missing one is past; any
 * other missing placement means the chart now reads it differently, as after a convention change.
 */
export function placeNow(id: string, here: ReadonlySet<string>): Place {
  if (here.has(id)) return 'link';
  const parts = id.split(':');
  const [system, field] = parts;
  const ofTheYear =
    system === 'sky' ||
    (system === 'bz' && field === 'annual') ||
    (system === 'jy' && (field === 'transit' || field === 'contact' || (field === 'dasha' && parts.length > 3)));
  return ofTheYear ? 'past' : 'changed';
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/notes.test.ts src/content scripts/eval`
Expected: PASS: `notes.test.ts`, `what-this-is.test.ts` and the eval checks (their `claimPairs` tests unchanged). (26 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/scripts/eval/checks.ts apps/web/src/content/what-this-is.ts apps/web/src/lib/reading/notes.test.ts apps/web/src/lib/reading/notes.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/scripts/eval/checks.ts apps/web/src/content/what-this-is.ts apps/web/src/lib/reading/notes.test.ts apps/web/src/lib/reading/notes.ts
git commit -m "feat(web): a reading's tags name the facts its prompt gave them" -m "A note under a sentence shows the fact line the prompt gave the model, its caveat, and what that kind of fact is; five kinds only a reading cites get their lines. The eval judge reads facts the same way." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 2: A reading as a book

The comps draw a run of tags as one point of light per tradition (decision 3), and a reading as pages (decision 1). `gather` turns a run of tags into marks: found tags of one tradition side by side share one mark, naming each row of the chart once; a tag not in the chart, or one yuhd can't read, keeps its own. `markName` names a mark for a screen reader. `bookOf` takes the title from the first heading and starts a page at each section; `pageTitles` names the pages, ending with "Then and now". The Markdown reader also reads tables now, as a list of rows (plan 1a's deferred minor 11): every word survives, and a chat app that answers in a table still reads.

**Files:**
- Create: `apps/web/src/lib/reading/book.ts`
- Create: `apps/web/src/lib/reading/gather.ts`
- Modify: `apps/web/src/lib/reading/markdown.ts`
- Test: `apps/web/src/lib/reading/book.test.ts`, `apps/web/src/lib/reading/gather.test.ts`, `apps/web/src/lib/reading/markdown.test.ts`

**Interfaces:**
- Consumes: `Inline`, `Block`, `parseReading` (plan 1a); `PromptFact`, `TRADITION_NAMES`, `traditionOf` (Task 1).
- Produces: `Mark`, `Gathered`, `gather(nodes, rowOf)`, `markName(mark, facts)`; `BookPage`, `Book`, `plainText(nodes)`, `bookOf(blocks)`, `pageTitles(pages)`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/book.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { bookOf, pageTitles, plainText } from './book.ts';
import { parseReading } from './markdown.ts';

const IDS = new Set(['hd:type:manifestor']);
const book = (text: string) => bookOf(parseReading(text, IDS));

describe('bookOf', () => {
  it('takes the title from the first heading, and starts a page at each section', () => {
    // #given a reading with a title and two sections
    const { title, pages } = book(
      '# The one who starts\n\n## The core\n\nOne.\n\n### Aside\n\nTwo.\n\n## Your gifts\n\nThree.',
    );
    // #when it is made a book
    // #then the sections are its pages, each keeping its own blocks, a subheading included
    expect([title, pages.map((p) => [p.title, p.blocks.map((b) => b.kind)])]).toEqual([
      'The one who starts',
      [
        ['The core', ['paragraph', 'heading', 'paragraph']],
        ['Your gifts', ['paragraph']],
      ],
    ]);
  });

  it('keeps words before the first section on an untitled first page', () => {
    expect(book('# Title\n\nA few words first.\n\n## The core\n\nOne.').pages.map((p) => p.title)).toEqual([
      null,
      'The core',
    ]);
  });

  it('makes a reading with no sections one untitled page', () => {
    const { title, pages } = book('Just words, as a chat app may send them.');
    expect([title, pages.length, pages[0]?.title]).toEqual([null, 1, null]);
  });

  it('starts a page at a second title too, as a chat app may write one', () => {
    expect(book('# A\n\n## One\n\nx\n\n# B\n\ny').pages.map((p) => p.title)).toEqual(['One', 'B']);
  });

  it('gives nothing for nothing', () => {
    expect(book('')).toEqual({ title: null, pages: [] });
  });
});

describe('plainText', () => {
  it('reads the words of inline nodes, leaving out tags', () => {
    const [heading] = parseReading('## **Your** gifts ⟦hd:type:manifestor⟧', IDS);
    expect(heading?.kind === 'heading' && plainText(heading.children)).toBe('Your gifts');
  });
});

describe('pageTitles', () => {
  it('names each page by its section, an untitled first page the opening, and ends with then and now', () => {
    expect(pageTitles(book('Before.\n\n## The core\n\nOne.').pages)).toEqual(['Opening', 'The core', 'Then and now']);
  });
});
```

`apps/web/src/lib/reading/gather.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { type Gathered, gather, markName } from './gather.ts';
import type { Inline } from './markdown.ts';
import type { PromptFact } from './notes.ts';

const t = (text: string): Inline => ({ kind: 'text', text });
const found = (id: string): Inline => ({ kind: 'citation', id, raw: id, status: 'found' });
const missing = (id: string): Inline => ({ kind: 'citation', id, raw: id, status: 'not-in-chart' });
const unreadable = (raw: string): Inline => ({ kind: 'citation', id: raw, raw, status: 'malformed' });
/** The Moon's sign, house and dignity share one line of the prompt; everything else has a line of its own. */
const rowOf = (id: string): string => (id.startsWith('jy:moon:') ? 'moon' : id);

describe('gather', () => {
  it("draws a run of one tradition's found tags as one mark, naming each row of the chart once", () => {
    // #given a claim ending in the Moon's house and dignity, which share a row, and Jupiter's dignity
    const nodes = [
      t('Steady '),
      found('jy:moon:house:9'),
      t(' '),
      found('jy:moon:dignity:exalted'),
      t(' '),
      found('jy:jupiter:dignity:exalted'),
      t('.'),
    ];
    // #when the run is gathered
    // #then one Jyotish mark carries the Moon's row and Jupiter's
    expect(gather(nodes, rowOf)).toEqual<Gathered[]>([
      t('Steady ') as Gathered,
      {
        kind: 'mark',
        tradition: 'jy',
        status: 'found',
        ids: ['jy:moon:house:9', 'jy:jupiter:dignity:exalted'],
        raw: 'jy:moon:house:9',
      },
      t('.') as Gathered,
    ]);
  });

  it('gives each tradition in a run its own mark', () => {
    const marks = gather([found('hd:type:manifestor'), t(' '), found('jy:moon:house:9')], rowOf).filter(
      (n) => n.kind === 'mark',
    );
    expect(marks.map((m) => m.kind === 'mark' && m.tradition)).toEqual(['hd', 'jy']);
  });

  it("keeps a tag that isn't in the chart, and one yuhd can't read, in marks of their own", () => {
    // #given a found tag, one not in the chart and one that is no ID, side by side
    const nodes = [found('hd:type:manifestor'), t(' '), missing('hd:type:generator'), t(' '), unreadable('??')];
    // #when they are gathered
    const marks = gather(nodes, rowOf).flatMap((n) => (n.kind === 'mark' ? [[n.status, n.tradition]] : []));
    // #then each stands alone, and the unreadable one belongs to no tradition
    expect(marks).toEqual([
      ['found', 'hd'],
      ['not-in-chart', 'hd'],
      ['malformed', null],
    ]);
  });

  it('ends a run at any word between tags', () => {
    const nodes = [found('jy:moon:house:9'), t(' and '), found('jy:jupiter:dignity:exalted')];
    expect(gather(nodes, rowOf).map((n) => n.kind)).toEqual(['mark', 'text', 'mark']);
  });

  it('gathers inside bold and italics too', () => {
    const [strong] = gather(
      [{ kind: 'strong', children: [t('Bold '), found('jy:moon:house:9'), t(' '), found('jy:moon:sign:taurus')] }],
      rowOf,
    );
    expect(strong?.kind === 'strong' && strong.children.map((n) => n.kind)).toEqual(['text', 'mark']);
  });
});

describe('markName', () => {
  const facts = new Map<string, readonly PromptFact[]>([
    [
      'jy:moon:house:9',
      [
        {
          line: 1,
          section: 'Jyotish: the birth chart (D1)',
          fact: 'Moon: Taurus 27° (house 9 · exalted)',
          detail: null,
        },
      ],
    ],
    [
      'jy:jupiter:dignity:exalted',
      [{ line: 2, section: 'Jyotish: the birth chart (D1)', fact: 'Jupiter: Cancer 18° (exalted)', detail: null }],
    ],
  ]);

  it('names a mark for its tradition and the facts it rests on', () => {
    const [mark] = gather([found('jy:moon:house:9'), t(' '), found('jy:jupiter:dignity:exalted')], rowOf);
    expect(mark?.kind === 'mark' && markName(mark, facts)).toBe(
      'Jyotish: Moon: Taurus 27° (house 9 · exalted); Jupiter: Cancer 18° (exalted)',
    );
  });

  it('names a tag not in the chart, and one yuhd cannot read, as such', () => {
    const marks = gather([missing('hd:type:generator'), t(' '), unreadable('??')], rowOf).filter(
      (n) => n.kind === 'mark',
    );
    expect(marks.map((m) => m.kind === 'mark' && markName(m, facts))).toEqual([
      'A tag not in your chart: ⟦hd:type:generator⟧',
      "A tag yuhd can't read: ⟦??⟧",
    ]);
  });
});
```

`apps/web/src/lib/reading/markdown.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/markdown.test.ts b/apps/web/src/lib/reading/markdown.test.ts
index 6f6f1ff..db993a8 100644
--- a/apps/web/src/lib/reading/markdown.test.ts
+++ b/apps/web/src/lib/reading/markdown.test.ts
@@ -106,6 +106,26 @@ describe('parseReading: blocks', () => {
     ]);
   });
 
+  it("reads a table's rows as a list, each row's cells in one line, so no word is lost", () => {
+    // #given a table a chat app wrote, with a tag in a cell
+    const text = '| Tradition | Says |\n| --- | :---: |\n| Human Design | Manifestor ⟦hd:type:manifestor⟧ |';
+    // #when it is read
+    // #then the header and each row are items, the rule under the header is gone, and the tag is drawn
+    expect(read(text)).toEqual([
+      {
+        kind: 'list',
+        ordered: false,
+        items: [
+          [t('Tradition · Says')],
+          [
+            t('Human Design · Manifestor '),
+            { kind: 'citation', id: 'hd:type:manifestor', raw: 'hd:type:manifestor', status: 'found' },
+          ],
+        ],
+      },
+    ]);
+  });
+
   it('gives nothing for nothing', () => {
     expect(read('')).toEqual([]);
     expect(read('\n  \n')).toEqual([]);
@@ -210,6 +230,7 @@ describe('parseReading: hostile input', () => {
     ['deep emphasis', `${'**_'.repeat(30_000)}x${'_**'.repeat(30_000)}`],
     ['code spans around tags', '`⟦x⟧` '.repeat(30_000)],
     ['emphasis marks inside tags', '*⟦a*b⟧ '.repeat(25_000)],
+    ['one long table row', `|${' a |'.repeat(50_000)}`],
   ])('reads 200 KB of %s quickly', (_name, text) => {
     const started = performance.now();
     const blocks = read(text);
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/book.test.ts src/lib/reading/gather.test.ts src/lib/reading/markdown.test.ts`
Expected: FAIL: "Cannot find module './book.ts'" and "'./gather.ts'", and the table test (a table still reads as one paragraph).

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/book.ts`:

```ts
import type { Block, Inline } from './markdown.ts';

/** One page of a reading: a section, under its heading; the words before the first section have none. */
export type BookPage = { title: string | null; blocks: Block[] };
export type Book = { title: string | null; pages: BookPage[] };

/** The words of inline nodes, without their tags, on one line. */
export function plainText(nodes: readonly Inline[]): string {
  const words = (list: readonly Inline[]): string =>
    list.map((n) => (n.kind === 'text' ? n.text : n.kind === 'citation' ? '' : words(n.children))).join('');
  return words(nodes).replace(/\s+/g, ' ').trim();
}

/**
 * A reading as a book (the comps' decision 1): its first title, then a page for each section. A later title starts a
 * page too, as a chat app may write one; anything before the first section is an untitled first page.
 */
export function bookOf(blocks: readonly Block[]): Book {
  let title: string | null = null;
  const pages: BookPage[] = [];
  for (const block of blocks) {
    if (block.kind === 'heading' && block.level === 1 && title === null && pages.length === 0) {
      title = plainText(block.children);
    } else if (block.kind === 'heading' && block.level < 3) {
      pages.push({ title: plainText(block.children), blocks: [] });
    } else {
      const page = pages.at(-1) ?? { title: null, blocks: [] };
      if (pages.length === 0) pages.push(page);
      page.blocks.push(block);
    }
  }
  return { title, pages };
}

/** Each page's name, for the folio and the contents, with the last page, "Then and now": an untitled first page opens. */
export function pageTitles(pages: readonly BookPage[]): string[] {
  return [...pages.map((page, i) => page.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`)), 'Then and now'];
}
```

`apps/web/src/lib/reading/gather.ts`:

```ts
import type { CitationStatus } from './citations.ts';
import type { Inline } from './markdown.ts';
import { type PromptFact, TRADITION_NAMES, type Tradition, traditionOf } from './notes.ts';

/** A run of tags drawn as one point of light: found tags of one tradition side by side, or one tag yuhd can't use. */
export type Mark = {
  kind: 'mark';
  /** Null for a tag yuhd can't read: it belongs to no tradition. */
  tradition: Tradition | null;
  status: CitationStatus;
  /** Its tags' IDs, one per row of the chart they name. */
  ids: string[];
  /** The first tag as it was written, for a tag yuhd can't use. */
  raw: string;
};
export type Gathered = { kind: 'text'; text: string } | { kind: 'strong' | 'em'; children: Gathered[] } | Mark;

/**
 * A reading's inline nodes with each run of tags gathered (spec §3.5, the comps' decision 3). Found tags of one
 * tradition side by side share one mark and name each row of the chart once (`rowOf` says which row an ID names); a tag
 * not in the chart, or one yuhd can't read, keeps a mark of its own. Only spaces may stand between the tags of a run.
 */
export function gather(nodes: readonly Inline[], rowOf: (id: string) => string): Gathered[] {
  const out: Gathered[] = [];
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    i += 1;
    if (!node) continue;
    if (node.kind === 'text') {
      out.push(node);
      continue;
    }
    if (node.kind !== 'citation') {
      out.push({ kind: node.kind, children: gather(node.children, rowOf) });
      continue;
    }
    const run = [node];
    while (i < nodes.length) {
      const next = nodes[i];
      if (next?.kind === 'citation') run.push(next);
      else if (!(next?.kind === 'text' && next.text.trim() === '' && nodes[i + 1]?.kind === 'citation')) break;
      i += 1;
    }
    let last: Mark | null = null;
    for (const tag of run) {
      const tradition = tag.status === 'malformed' ? null : traditionOf(tag.id);
      if (last && tag.status === 'found' && last.status === 'found' && tradition === last.tradition) {
        if (!last.ids.some((id) => rowOf(id) === rowOf(tag.id))) last.ids.push(tag.id);
        continue;
      }
      if (last) out.push({ kind: 'text', text: ' ' });
      last = { kind: 'mark', tradition, status: tag.status, ids: [tag.id], raw: tag.raw };
      out.push(last);
    }
  }
  return out;
}

/** A mark's name for a button: its tradition and the facts it rests on, as the prompt gave them. */
export function markName(mark: Mark, facts: ReadonlyMap<string, readonly PromptFact[]>): string {
  if (mark.status === 'not-in-chart') return `A tag not in your chart: ⟦${mark.raw}⟧`;
  if (mark.status === 'malformed' || !mark.tradition) return `A tag yuhd can't read: ⟦${mark.raw}⟧`;
  const named = mark.ids.map((id) => facts.get(id)?.[0]?.fact ?? id);
  return `${TRADITION_NAMES[mark.tradition]}: ${named.join('; ')}`;
}
```

`apps/web/src/lib/reading/markdown.ts` (apply this change):

````diff
diff --git a/apps/web/src/lib/reading/markdown.ts b/apps/web/src/lib/reading/markdown.ts
index 4582d71..3bf0d69 100644
--- a/apps/web/src/lib/reading/markdown.ts
+++ b/apps/web/src/lib/reading/markdown.ts
@@ -222,6 +222,17 @@ function merged(nodes: readonly Inline[]): Inline[] {
   return out;
 }
 
+/** A table's row as its cells, empty for the rule under its header, null for any other line. */
+function tableRow(line: string): string[] | null {
+  const row = line.trim();
+  if (row.length < 2 || !row.startsWith('|') || !row.endsWith('|')) return null;
+  const cells = row
+    .slice(1, -1)
+    .split('|')
+    .map((cell) => cell.trim());
+  return cells.every((cell) => /^:?-{2,}:?$/.test(cell)) ? [] : cells.filter((cell) => cell !== '');
+}
+
 const FENCE_OPEN = /^ {0,3}```[\w-]*[ \t]*$/;
 const FENCE_CLOSE = /^ {0,3}```[ \t]*$/;
 
@@ -283,6 +294,14 @@ export function parseReading(text: string, ids: ReadonlySet<string>): Block[] {
       blocks.push({ kind: 'rule' });
       continue;
     }
+    // A table's rows become a list, each row's cells in one line: drawing tables is left to a later part.
+    const cells = tableRow(line);
+    if (cells) {
+      if (open.list?.ordered !== false) flush();
+      open.list ??= { ordered: false, start: 1, items: [], gap: false };
+      if (cells.length > 0) open.list.items.push(cells.join(' · '));
+      continue;
+    }
     const quoted = QUOTE.exec(line);
     if (quoted) {
       if (open.quote.length === 0) flush();
````

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/book.test.ts src/lib/reading/gather.test.ts src/lib/reading/markdown.test.ts`
Expected: PASS, the 200 KB table row included. (47 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/lib/reading/book.test.ts apps/web/src/lib/reading/book.ts apps/web/src/lib/reading/gather.test.ts apps/web/src/lib/reading/gather.ts apps/web/src/lib/reading/markdown.test.ts apps/web/src/lib/reading/markdown.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/book.test.ts apps/web/src/lib/reading/book.ts apps/web/src/lib/reading/gather.test.ts apps/web/src/lib/reading/gather.ts apps/web/src/lib/reading/markdown.test.ts apps/web/src/lib/reading/markdown.ts
git commit -m "feat(web): a reading's tags gather into marks, and its sections into pages" -m "A run of one tradition's tags is one point of light naming each row once; a reading is a title and pages; a table reads as a list of rows, so no word is lost." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: Readings kept by the page

What `/reading` writes and checks, as pure functions. A copied prompt is kept *waiting* with the request, the prompt, the IDs that will check its reading and the conventions in use, whole (`conventionsInUse`: plan 1a's ruling that a record keeps the full conventions, so a later engine default can't change a rebuilt ID set). A pasted reading is kept as the answer to its waiting prompt (`answeredRecord`, the same record) or, answering none, against the chart as it is now (`pastedRecord`). `checkPaste` refuses an empty paste and one over 200,000 characters in plain words; `citationSummary` and `readingLine` are the summary line and an earlier reading's line in the contents.

**Files:**
- Create: `apps/web/src/lib/reading/session.ts`
- Test: `apps/web/src/lib/reading/session.test.ts`

**Interfaces:**
- Consumes: `ReadingRecord`, `ReadingRequest`, `ticksFor`, `VOICES`, `PROMPT_VERSION`, `checkCitations`, `countCitations` (plan 1a); `PromptFact` (Task 1); `birthDate` (`lib/chart/header-text.ts`).
- Produces: `PASTE_MAX`, `PromptMade`, `PasteCheck`, `CheckedPaste`, `CitationSummary`, `conventionsInUse(envelope)`, `waitingRecord(made, request, prompt)`, `answeredRecord(waiting, text, now)`, `pastedRecord(text, made)`, `checkPaste(text, ids)`, `citationSummary(count)`, `readingLine(record)`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/session.test.ts`:

```ts
import type { TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { EXACT, NOW, profileOf } from '../chart/testing.ts';
import exactTimingJson from './fixtures/exact-timing-1y.json';
import type { ReadingRequest } from './menu.ts';
import { PROMPT_VERSION } from './prompt.ts';
import {
  answeredRecord,
  checkPaste,
  citationSummary,
  conventionsInUse,
  PASTE_MAX,
  type PromptMade,
  pastedRecord,
  readingLine,
  waitingRecord,
} from './session.ts';
import { readingOf } from './testing.ts';

const TIMING = exactTimingJson as unknown as TimingReport;
const PROFILE = profileOf(EXACT);
const MADE: PromptMade = {
  profile: PROFILE,
  envelope: EXACT,
  timing: TIMING,
  ids: ['hd:type:manifestor', 'jy:moon:house:9'],
  today: '2026-12-18',
  now: NOW,
};
const REQUEST: ReadingRequest = { ticks: ['gifts', 'chapter'], voice: 'straight', question: '', child: false };

describe('conventionsInUse', () => {
  it('names every convention the chart was computed with, so a later default cannot change it', () => {
    // #given the Tokyo test chart, computed with the defaults
    // #when its conventions are taken
    // #then all three systems are named in full, and the fixed ones are left out
    expect(conventionsInUse(EXACT)).toEqual({
      jyotish: EXACT.conventions.jyotish,
      humanDesign: EXACT.conventions.humanDesign,
      bazi: EXACT.conventions.bazi,
    });
  });
});

describe('waitingRecord', () => {
  it('keeps a copied prompt waiting, with what checks its reading later', () => {
    const record = waitingRecord(MADE, REQUEST, '# A reading of one birth moment\n');
    expect(record).toMatchObject({
      profileId: PROFILE.id,
      createdAt: NOW.toISOString(),
      state: 'waiting',
      keptAt: null,
      request: REQUEST,
      promptDate: '2026-12-18',
      asOfUtc: TIMING.asOfUtc,
      promptVersion: PROMPT_VERSION,
      engineVersion: EXACT.engine.version,
      input: PROFILE.input,
      conventions: conventionsInUse(EXACT),
      prompt: '# A reading of one birth moment\n',
      source: { path: 'copy' },
      text: '',
      ids: ['hd:type:manifestor', 'jy:moon:house:9'],
    });
  });
});

describe('answeredRecord', () => {
  it('keeps a pasted reading as the answer to its waiting prompt, under the same id', () => {
    // #given a prompt waiting since yesterday
    const waiting = waitingRecord({ ...MADE, now: new Date('2026-12-17T09:00:00Z') }, REQUEST, 'the prompt');
    // #when its reading is kept
    const kept = answeredRecord(waiting, '# For you\n\nWords.', NOW);
    // #then it is the same record, kept now, with the reading
    expect(kept).toEqual({ ...waiting, state: 'kept', keptAt: NOW.toISOString(), text: '# For you\n\nWords.' });
  });
});

describe('pastedRecord', () => {
  it('keeps a reading that answers no prompt of yuhd, checked against the chart and year as they are now', () => {
    const kept = pastedRecord('# For you\n\nWords.', MADE);
    expect(kept).toMatchObject({
      state: 'kept',
      keptAt: NOW.toISOString(),
      request: null,
      prompt: null,
      promptVersion: null,
      text: '# For you\n\nWords.',
      ids: MADE.ids,
    });
  });
});

describe('checkPaste', () => {
  const ids = new Set(['hd:type:manifestor']);

  it('counts the tags of a pasted reading', () => {
    expect(checkPaste('You begin ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧ ⟦??⟧.', ids)).toEqual({
      ok: true,
      count: { total: 3, found: 1, notInChart: 1, malformed: 1 },
    });
  });

  it('asks for words when nothing was pasted', () => {
    expect(checkPaste('  \n ', ids)).toEqual({ ok: false, problem: 'Paste the reading first.' });
  });

  it('refuses a paste longer than any reading yuhd keeps, in plain words', () => {
    expect(checkPaste('x'.repeat(PASTE_MAX + 1), ids)).toEqual({
      ok: false,
      problem: 'This is longer than any reading yuhd keeps (200,000 characters). Paste only the reading.',
    });
  });
});

describe('citationSummary', () => {
  it('says how many tags there are and how many are in the chart, naming misses only when there are some', () => {
    expect([
      citationSummary({ total: 38, found: 37, notInChart: 1, malformed: 0 }),
      citationSummary({ total: 1, found: 1, notInChart: 0, malformed: 0 }),
      citationSummary({ total: 4, found: 1, notInChart: 2, malformed: 1 }),
    ]).toEqual([
      { total: '38 citations', found: '37 in your chart', missing: '1 not found', unreadable: null },
      { total: '1 citation', found: '1 in your chart', missing: null, unreadable: null },
      { total: '4 citations', found: '1 in your chart', missing: '2 not found', unreadable: '1 not readable' },
    ]);
  });
});

describe('readingLine', () => {
  it('lists a kept reading by its date, voice and what it read, and the path that wrote it', () => {
    // #given a reading kept from a chat, and one pasted with a question of its own
    const chat = readingOf({ profileId: PROFILE.id, request: REQUEST, promptDate: '2026-11-02' });
    const asked = readingOf({
      profileId: PROFILE.id,
      request: { ticks: [], voice: 'gentle', question: 'Why?', child: false },
      source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
    });
    // #when they are listed
    // #then each says when, how and from where
    expect([readingLine(chat), readingLine(asked)]).toEqual([
      { date: 'November 2, 2026', what: 'straight talk · your gifts, this chapter', by: 'from a chat' },
      { date: 'December 18, 2026', what: 'gentle · your question', by: 'by claude-opus-5-5' },
    ]);
  });

  it('lists a reading that answered no prompt of yuhd as pasted', () => {
    expect(readingLine(readingOf({ profileId: PROFILE.id, request: null, prompt: null }))).toEqual({
      date: 'December 18, 2026',
      what: 'a reading pasted here',
      by: 'from a chat',
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/session.test.ts`
Expected: FAIL: "Cannot find module './session.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/session.ts`:

```ts
import type { ChartEnvelope, ConventionsOverride, TimingReport } from '@yuhd/engine';
import { birthDate } from '../chart/header-text.ts';
import type { Profile } from '../storage/profiles.ts';
import { type CitationCount, checkCitations, countCitations } from './citations.ts';
import type { Block } from './markdown.ts';
import { type ReadingRequest, ticksFor, VOICES } from './menu.ts';
import type { PromptFact } from './notes.ts';
import { PROMPT_VERSION } from './prompt.ts';
import type { ReadingRecord } from './record.ts';

/** The longest reading the paste box takes (spec §3.4), as `.yuhd` files hold it. */
export const PASTE_MAX = 200_000;

/** What a prompt, or a reading pasted with none, is checked against: the chart, its year as of a moment, and its IDs. */
export type PromptMade = {
  profile: Pick<Profile, 'id' | 'input'>;
  envelope: ChartEnvelope;
  timing: TimingReport;
  ids: readonly string[];
  /** The local date the prompt was made on, YYYY-MM-DD. */
  today: string;
  now: Date;
};

export type PasteCheck = { ok: true; count: CitationCount } | { ok: false; problem: string };
/** A paste, checked: drawn and counted with the facts its tags name, or what is wrong with it. */
export type CheckedPaste =
  | { ok: true; count: CitationCount; blocks: Block[]; facts: ReadonlyMap<string, readonly PromptFact[]> }
  | { ok: false; problem: string };
export type CitationSummary = { total: string; found: string; missing: string | null; unreadable: string | null };

/** The conventions a chart was computed with, whole, so a later engine default can't change it when it is rebuilt. */
export function conventionsInUse(envelope: ChartEnvelope): ConventionsOverride {
  const { jyotish, humanDesign, bazi } = envelope.conventions;
  return { jyotish: { ...jyotish }, humanDesign: { ...humanDesign }, bazi: { ...bazi } };
}

/** A copied prompt, kept waiting for its reading with what will check it (spec §2.3 step 4). */
export function waitingRecord(made: PromptMade, request: ReadingRequest, prompt: string): ReadingRecord {
  return {
    id: crypto.randomUUID(),
    profileId: made.profile.id,
    createdAt: made.now.toISOString(),
    state: 'waiting',
    keptAt: null,
    request,
    promptDate: made.today,
    asOfUtc: made.timing.asOfUtc,
    promptVersion: PROMPT_VERSION,
    engineVersion: made.envelope.engine.version,
    input: made.profile.input,
    conventions: conventionsInUse(made.envelope),
    prompt,
    source: { path: 'copy' },
    text: '',
    ids: [...made.ids],
    thread: [],
    stoppedEarly: false,
  };
}

/** A pasted reading, kept as the answer to its waiting prompt: the same record, with the prompt's checks. */
export function answeredRecord(waiting: ReadingRecord, text: string, now: Date): ReadingRecord {
  return { ...waiting, state: 'kept', keptAt: now.toISOString(), text };
}

/** A pasted reading that answers no prompt of yuhd's, kept and checked against the chart and year as they are now. */
export function pastedRecord(text: string, made: PromptMade): ReadingRecord {
  return {
    ...waitingRecord(made, { ticks: [], voice: 'gentle', question: '', child: false }, ''),
    state: 'kept',
    keptAt: made.now.toISOString(),
    request: null,
    promptVersion: null,
    prompt: null,
    text,
  };
}

/** Whether a paste can be checked, and if so its tags counted (spec §3.4). */
export function checkPaste(text: string, ids: ReadonlySet<string>): PasteCheck {
  if (text.trim() === '') return { ok: false, problem: 'Paste the reading first.' };
  if (text.length > PASTE_MAX) {
    return {
      ok: false,
      problem: `This is longer than any reading yuhd keeps (${PASTE_MAX.toLocaleString('en-US')} characters). Paste only the reading.`,
    };
  }
  return { ok: true, count: countCitations(checkCitations(text, ids)) };
}

/** The checked reading's summary, "38 citations · 37 in your chart · 1 not found", in parts the page styles apart. */
export function citationSummary(count: CitationCount): CitationSummary {
  return {
    total: `${count.total} ${count.total === 1 ? 'citation' : 'citations'}`,
    found: `${count.found} in your chart`,
    missing: count.notInChart > 0 ? `${count.notInChart} not found` : null,
    unreadable: count.malformed > 0 ? `${count.malformed} not readable` : null,
  };
}

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** A kept reading as the contents list it (spec §3.1): its date, its voice and what it read, and what wrote it. */
export function readingLine(record: ReadingRecord): { date: string; what: string; by: string } {
  const by = record.source.path === 'copy' ? 'from a chat' : `by ${record.source.model}`;
  const { request } = record;
  if (!request) return { date: birthDate(record.promptDate), what: 'a reading pasted here', by };
  const menu = ticksFor(request.child);
  const parts = [
    ...request.ticks.flatMap((id) => menu.filter((tick) => tick.id === id).map((tick) => lowerFirst(tick.label))),
    ...(request.question.trim() ? ['your question'] : []),
  ];
  const what = `${VOICES[request.voice].label.toLowerCase()} · ${parts.length > 0 ? parts.join(', ') : 'the core'}`;
  return { date: birthDate(record.promptDate), what, by };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/session.test.ts`
Expected: PASS. (10 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/lib/reading/session.test.ts apps/web/src/lib/reading/session.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/session.test.ts apps/web/src/lib/reading/session.ts
git commit -m "feat(web): the records a reading page keeps, and how it checks a paste" -m "A copied prompt waits with what will check its reading and the conventions in use, whole; a pasted reading is kept as its prompt's answer or against today's chart; a paste is refused in plain words when empty or too long." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 4: `/chart` lit from a link

"See it on the chart" opens `/chart#<profile-id>/<citation ID>` (spec §3.5, and §10's question 4: a citation ID needs no escaping in a fragment, and a payload starts `yuhd=`, so the two can't be confused). The chart page lights the rows citing the ID and the lines of right now that name it, opens a fold holding one, shows the D9 or D10 for a placement there, selects the body the ID is about (`bodyOfId`), and brings the first lit row into view once, after the fonts have loaded, with an instant jump a later layout can't cut short. Another link on the open chart moves the light.

**Files:**
- Modify: `apps/web/src/components/chart/ChartPage.svelte`
- Modify: `apps/web/src/components/chart/FactRow.svelte`
- Modify: `apps/web/src/components/chart/FactsList.svelte`
- Modify: `apps/web/src/components/chart/NowStrip.svelte`
- Modify: `apps/web/src/lib/chart/chart-link.ts`
- Modify: `apps/web/src/lib/chart/links.ts`
- Test: `apps/web/src/components/chart/ChartPage.browser.test.ts`, `apps/web/src/lib/chart/chart-link.test.ts`, `apps/web/src/lib/chart/links.test.ts`

**Interfaces:**
- Consumes: `isWellFormedId`, `normalizeId` (`@yuhd/engine/ids`); the chart page's facts, `bodyLinks`, `select`.
- Produces: `ChartTarget` with `lit: string | null` on the profile kind; `litHref(profileId, citation): string`; `bodyOfId(id): SkyBody | null`; `FactsList` and `NowStrip` take `cited`; `FactRow` takes `cited` and marks the row `data-cited`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/chart/ChartPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/ChartPage.browser.test.ts b/apps/web/src/components/chart/ChartPage.browser.test.ts
index 99d4c6e..492ab16 100644
--- a/apps/web/src/components/chart/ChartPage.browser.test.ts
+++ b/apps/web/src/components/chart/ChartPage.browser.test.ts
@@ -38,6 +38,7 @@ async function openPage(
     engineVersion?: string;
     download?: (name: string, text: string) => void;
     afterLoad?: () => Promise<void>;
+    hash?: () => string;
   } = {},
 ) {
   const store = options.store ?? (await storeWith([profile]));
@@ -48,7 +49,7 @@ async function openPage(
     engineVersion: options.engineVersion ?? VERSION,
     now: () => NOW,
     still: true,
-    hash: () => `#${profile.id}`,
+    hash: options.hash ?? (() => `#${profile.id}`),
     afterLoad: options.afterLoad ?? (async () => {}),
     download: options.download ?? (() => {}),
   });
@@ -213,6 +214,63 @@ describe('the chart page', () => {
     await expect.element(page.getByRole('heading', { name: 'The Moon, read three ways' })).toBeInTheDocument();
   });
 
+  describe("from a reading's note, with a placement to light", () => {
+    const cited = (container: HTMLElement): string[] =>
+      [...container.querySelectorAll('[data-cited]')].map((row) => row.getAttribute('data-fact') ?? row.tagName);
+
+    it('lights the rows citing it, selects the body it is about, and brings the first into view', async () => {
+      // #given a link to the Moon's house
+      const profile = profileOf(EXACT);
+      const { container } = await openPage(profile, { hash: () => `#${profile.id}/jy:moon:house:9` });
+      // #when the chart opens
+      await expect.element(chartHeading('Jyotish')).toBeVisible();
+      // #then the Moon's row is lit and in view, and the Moon is selected
+      await expect.poll(() => cited(container)).toEqual(['jy.moon']);
+      expect(container.querySelector('[data-fact="jy.moon"]')?.classList.contains('on')).toBe(true);
+      await expect
+        .element(page.getByRole('button', { name: 'Moon', exact: true }))
+        .toHaveAttribute('aria-pressed', 'true');
+      await expect.element(page.elementLocator(container.querySelector('[data-cited]') as Element)).toBeInViewport();
+    });
+
+    it('opens the fold that holds a cited row', async () => {
+      const profile = profileOf(EXACT);
+      const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:channel:1-8` });
+      await expect.poll(() => cited(container)).toEqual(['hd.channel.1-8']);
+      expect(container.querySelector('[data-cited]')?.closest('details')?.open).toBe(true);
+    });
+
+    it('shows the D9 for a D9 placement', async () => {
+      const profile = profileOf(EXACT);
+      const { container } = await openPage(profile, { hash: () => `#${profile.id}/jy:moon:d9:virgo` });
+      await expect.element(page.getByRole('button', { name: 'D9' })).toHaveAttribute('aria-pressed', 'true');
+      await expect.poll(() => cited(container)).toEqual(['jy.d9.moon']);
+    });
+
+    it('lights the line of right now that cites a period', async () => {
+      const profile = profileOf(EXACT);
+      const { container } = await openPage(profile, { hash: () => `#${profile.id}/jy:dasha:jupiter` });
+      await expect.element(page.getByText('Maha dasha', { exact: true })).toBeVisible();
+      await expect.poll(() => cited(container)).toEqual(['LI']);
+    });
+
+    it('moves the light when another note links to the open chart', async () => {
+      // #given the chart open with the Moon's house lit
+      const profile = profileOf(EXACT);
+      let hash = `#${profile.id}/jy:moon:house:9`;
+      const { container } = await openPage(profile, { hash: () => hash });
+      await expect.poll(() => cited(container)).toEqual(['jy.moon']);
+      // #when a link to the Sun's sign opens on the same chart
+      hash = `#${profile.id}/jy:sun:sign:sagittarius`;
+      window.dispatchEvent(new HashChangeEvent('hashchange'));
+      // #then the Sun's row is lit instead, and the Sun selected
+      await expect.poll(() => cited(container)).toEqual(['jy.sun']);
+      await expect
+        .element(page.getByRole('button', { name: 'Sun', exact: true }))
+        .toHaveAttribute('aria-pressed', 'true');
+    });
+  });
+
   it('switches the Jyotish chart between D1, D9 and D10', async () => {
     const { container } = await openPage(profileOf(EXACT));
     await expect.element(chartHeading('Jyotish')).toBeVisible();
```

`apps/web/src/lib/chart/chart-link.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/chart-link.test.ts b/apps/web/src/lib/chart/chart-link.test.ts
index 82f24ac..9e0412d 100644
--- a/apps/web/src/lib/chart/chart-link.test.ts
+++ b/apps/web/src/lib/chart/chart-link.test.ts
@@ -1,7 +1,7 @@
 import { describe, expect, it } from 'vitest';
 import { resolveBirth } from '../birth/resolve.ts';
 import { newProfile, type Profile } from '../storage/profiles.ts';
-import { chartHref, chartTarget, profileFromPayload } from './chart-link.ts';
+import { chartHref, chartTarget, litHref, profileFromPayload } from './chart-link.ts';
 import { EXACT_DETAILS } from './testing.ts';
 
 const NOW = new Date('2026-12-18T12:00:00Z');
@@ -19,7 +19,25 @@ function profile(label: string): Profile {
 describe('links to a chart', () => {
   it('names a kept profile by its ID', () => {
     expect(chartHref(profile('Tokyo test'), true, NOW)).toBe(`/chart#${ID}`);
-    expect(chartTarget(`#${ID}`)).toEqual({ kind: 'profile', id: ID });
+    expect(chartTarget(`#${ID}`)).toEqual({ kind: 'profile', id: ID, lit: null });
+  });
+
+  it("names a placement to light after the profile's ID, as a reading's note links to it", () => {
+    // #given a note's link to the Moon's house
+    const href = litHref(ID, 'jy:moon:house:9');
+    // #when the chart page reads it
+    // #then it opens the profile with that placement lit
+    expect([href, chartTarget(href.slice('/chart'.length))]).toEqual([
+      `/chart#${ID}/jy:moon:house:9`,
+      { kind: 'profile', id: ID, lit: 'jy:moon:house:9' },
+    ]);
+  });
+
+  it('opens the profile with nothing lit when what follows its ID is no citation', () => {
+    expect([chartTarget(`#${ID}/<script>`), chartTarget(`#${ID}/`)]).toEqual([
+      { kind: 'profile', id: ID, lit: null },
+      { kind: 'profile', id: ID, lit: null },
+    ]);
   });
 
   it("carries a can't-keep window's birth details in the fragment, every character intact", () => {
```

`apps/web/src/lib/chart/links.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/links.test.ts b/apps/web/src/lib/chart/links.test.ts
index e21730d..352baa0 100644
--- a/apps/web/src/lib/chart/links.test.ts
+++ b/apps/web/src/lib/chart/links.test.ts
@@ -3,7 +3,7 @@ import { describe, expect, it } from 'vitest';
 import { chartFacts } from './facts.ts';
 import exactJson from './fixtures/exact.json';
 import windowJson from './fixtures/window.json';
-import { bodyLinks, bodyOfGraha, SKY_BODIES } from './links.ts';
+import { bodyLinks, bodyOfGraha, bodyOfId, SKY_BODIES } from './links.ts';
 
 const exact = exactJson as unknown as ChartEnvelope;
 const window = windowJson as unknown as ChartEnvelope;
@@ -86,3 +86,31 @@ describe('the body list', () => {
     expect(bodyOfGraha('venus')).toBe('venus');
   });
 });
+
+describe('bodyOfId', () => {
+  it("names the body a citation is about: a graha, an activation, a dasha's lord, a transit's or a contact's planet", () => {
+    expect(
+      [
+        'jy:moon:house:9',
+        'jy:rahu:house:5',
+        'hd:design:saturn:54.4',
+        'hd:personality:north-node:47.2',
+        'jy:dasha:jupiter:mars',
+        'jy:transit:saturn:aries',
+        'jy:contact:jupiter:mercury',
+      ].map(bodyOfId),
+    ).toEqual(['moon', 'north-node', 'saturn', 'north-node', 'mars', 'saturn', 'jupiter']);
+  });
+
+  it('names no body for a fact that is not about one', () => {
+    expect(
+      [
+        'hd:type:manifestor',
+        'jy:lagna:sign:virgo',
+        'bz:pillar:day:geng-wu',
+        'jy:house:10:lord:mercury',
+        'sky:saturn-return:1',
+      ].map(bodyOfId),
+    ).toEqual([null, null, null, null, null]);
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart --project browser src/components/chart/ChartPage.browser.test.ts src/components/chart/NowStrip.browser.test.ts`
Expected: FAIL: "litHref is not a function", "bodyOfId is not a function", the profile target lacking `lit: null`, and the five "from a reading's note" tests in Chromium and WebKit.

- [ ] **Step 3: Write the code**

`apps/web/src/components/chart/ChartPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/ChartPage.svelte b/apps/web/src/components/chart/ChartPage.svelte
index 9ecd1f3..09b1f5e 100644
--- a/apps/web/src/components/chart/ChartPage.svelte
+++ b/apps/web/src/components/chart/ChartPage.svelte
@@ -17,7 +17,7 @@ import { type ConventionSystem, conventionsLine, conventionsSummary, withChoice
 import { FOLDS } from '../../lib/chart/fact-folds';
 import { chartFacts, type FactGroup } from '../../lib/chart/facts';
 import { birthLine, recomputedLine, skyLabel, warningLines } from '../../lib/chart/header-text';
-import { bodyLinks, type SkyBody } from '../../lib/chart/links';
+import { bodyLinks, bodyOfId, type SkyBody } from '../../lib/chart/links';
 import { nowStrip } from '../../lib/chart/now';
 import { type ChartStyle, VARGAS, type Varga } from '../../lib/chart/rasi-geometry';
 import { chartMetas, readingsFor, readingsTitle } from '../../lib/chart/readings';
@@ -118,6 +118,9 @@ let positions = $state.raw<EclipticPositions | null>(null);
 let nowState = $state<'working' | 'ready' | 'failed'>('working');
 let nowFailure = $state('');
 let selected = $state<SkyBody>('sun');
+/** The placement a reading's note links to (spec §3.5), and the one last brought into view. */
+let litId = $state<string | null>(null);
+let litShown: string | null = null;
 let varga = $state<Varga>('d1');
 let style = $state<ChartStyle>('south');
 let busy = $state(false);
@@ -177,6 +180,9 @@ const link = $derived(links.find((l) => l.body === selected) ?? null);
 const lit = $derived(
   new Set(link ? [...link.factKeys.humanDesign, ...link.factKeys.jyotish, ...link.factKeys.bazi] : []),
 );
+const cited = $derived(
+  new Set(litId ? [...facts.values()].filter((fact) => fact.ids.includes(litId ?? '')).map((fact) => fact.key) : []),
+);
 const sky = $derived(profile ? birthSky(profile.input, status === 'failed' ? null : positions) : null);
 // The path alone, known from the birth moment, so the sky does not move again when the bodies arrive.
 const peak = $derived(sky ? sky.ecliptic.reduce((high, point) => Math.max(high, point.alt), 0) : 0);
@@ -215,6 +221,15 @@ const line = $derived(profile && resolved?.status === 'ok' ? birthLine(profile.d
 const strip = $derived(timing && envelope ? nowStrip(timing, envelope) : null);
 const metas = $derived(envelope ? chartMetas(envelope, facts) : null);
 
+/** A reading's note asked for a placement: select its body, show its chart's varga, and light its rows. */
+function light(id: string | null): void {
+  litId = id;
+  litShown = null;
+  if (!id) return;
+  selected = bodyOfId(id) ?? 'sun';
+  varga = id.includes(':d9:') ? 'd9' : id.includes(':d10:') ? 'd10' : 'd1';
+}
+
 function select(body: SkyBody): void {
   selected = body;
 }
@@ -396,6 +411,8 @@ async function open({ first = false, moved = false }: { first?: boolean; moved?:
   else if (!found) status = 'missing';
   if (moved) void focusHeading();
   if (found === 'damaged' || !found) return;
+  const target = chartTarget(hash());
+  light(target.kind === 'profile' ? target.lit : null);
   await remember(source, found, holder === source);
   if (run !== chartRun) return;
   // The open's own run: an edit from another tab that arrived while the page remembered the chart may still land.
@@ -536,7 +553,10 @@ function reopen(): void {
   if (forgotten) return;
   const target = chartTarget(hash());
   if (target.kind === 'active') return;
-  if (target.kind === 'profile' && target.id === profile?.id) return;
+  if (target.kind === 'profile' && target.id === profile?.id) {
+    light(target.lit);
+    return;
+  }
   selected = 'sun';
   void open({ moved: true });
 }
@@ -638,6 +658,21 @@ $effect(() => {
   return () => observer.disconnect();
 });
 
+// A lit placement's first row comes into view once: after the charts, after right now, which may hold it, and after
+// the fonts, which move the rows as they load. A link's jump to one row is instant, so nothing can cut it short.
+$effect(() => {
+  const id = litId;
+  if (!id || status !== 'ready' || nowState === 'working' || litShown === id) return;
+  void tick()
+    .then(() => document.fonts.ready)
+    .then(() => {
+      const row = document.querySelector('[data-cited]');
+      if (!row || litShown === id) return;
+      litShown = id;
+      row.scrollIntoView({ block: 'center' });
+    });
+});
+
 onMount(() => {
   hidden = document.hidden;
   let frame = 0;
@@ -757,7 +792,7 @@ onMount(() => {
         <Readings title={readingsTitle(link)} readings={readingsFor(envelope, facts, link)}>
           <BodyRow {links} {selected} onselect={select} />
         </Readings>
-        <NowStrip strip={nowState === 'ready' ? strip : null} working={nowState === 'working'}>
+        <NowStrip strip={nowState === 'ready' ? strip : null} working={nowState === 'working'} cited={litId}>
           <EngineFailure
             title="Where you are now couldn't be worked out."
             message={nowFailure}
@@ -777,7 +812,7 @@ onMount(() => {
                   <Bodygraph {envelope} {selected} phone={layout.phone} {still} onselect={select} />
                 </Gather>
               </div>
-              {#if humanDesignFacts}<FactsList group={humanDesignFacts} folds={FOLDS['human-design']} {lit} />{/if}
+              {#if humanDesignFacts}<FactsList group={humanDesignFacts} folds={FOLDS['human-design']} {lit} {cited} />{/if}
             </div>
           </section>
           <section class="chart" aria-labelledby="{uid}-jy">
@@ -802,7 +837,7 @@ onMount(() => {
                   <RasiChart {envelope} {varga} {style} {selected} phone={layout.phone} {still} onselect={select} />
                 </Gather>
               </div>
-              {#if jyotishFacts}<FactsList group={jyotishFacts} folds={FOLDS.jyotish} {lit} />{/if}
+              {#if jyotishFacts}<FactsList group={jyotishFacts} folds={FOLDS.jyotish} {lit} {cited} />{/if}
             </div>
           </section>
           <section class="chart" aria-labelledby="{uid}-bz">
@@ -816,7 +851,7 @@ onMount(() => {
                   <BaziFigure {envelope} {selected} now={now()} />
                 </Gather>
               </div>
-              {#if baziFacts}<FactsList group={baziFacts} folds={FOLDS.bazi} {lit} />{/if}
+              {#if baziFacts}<FactsList group={baziFacts} folds={FOLDS.bazi} {lit} {cited} />{/if}
             </div>
           </section>
           <ConventionsPanel {envelope} {busy} status={conventionNote} bind:open={conventionsOpen} onchoose={choose} />
```

`apps/web/src/components/chart/FactRow.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/FactRow.svelte b/apps/web/src/components/chart/FactRow.svelte
index 698791d..cd70bd5 100644
--- a/apps/web/src/components/chart/FactRow.svelte
+++ b/apps/web/src/components/chart/FactRow.svelte
@@ -4,8 +4,9 @@ import type { Fact } from '../../lib/chart/facts';
 import { meaningFor } from '../../lib/chart/meanings';
 import HanText from './HanText.svelte';
 
-type Props = { fact: Fact; lit: boolean };
-let { fact, lit }: Props = $props();
+/** `cited`: the row a reading's note links to (spec §3.5), the one the page brings into view. */
+type Props = { fact: Fact; lit: boolean; cited?: boolean };
+let { fact, lit, cited = false }: Props = $props();
 
 const uid = $props.id();
 const labelId = `${uid}-label`;
@@ -19,7 +20,13 @@ const described = $derived(
 const what = $derived(WHAT_THIS_IS[fact.kind]);
 </script>
 
-<div class="fact" class:on={lit} class:design={fact.key.startsWith('hd.design.')} data-fact={fact.key}>
+<div
+  class="fact"
+  class:on={lit}
+  class:design={fact.key.startsWith('hd.design.')}
+  data-fact={fact.key}
+  data-cited={cited ? '' : undefined}
+>
   <dt id={labelId} data-thread-part>{fact.label}</dt>
   <dd>
     {#if fact.value !== null}
```

`apps/web/src/components/chart/FactsList.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/FactsList.svelte b/apps/web/src/components/chart/FactsList.svelte
index d451026..ce7a78c 100644
--- a/apps/web/src/components/chart/FactsList.svelte
+++ b/apps/web/src/components/chart/FactsList.svelte
@@ -3,25 +3,30 @@ import { type Fold, splitFacts } from '../../lib/chart/fact-folds';
 import type { FactGroup } from '../../lib/chart/facts';
 import FactRow from './FactRow.svelte';
 
-type Props = { group: FactGroup; folds: readonly Fold[]; lit: ReadonlySet<string> };
-let { group, folds, lit }: Props = $props();
+/** `cited`: the rows a reading's note links to; a fold holding one opens. */
+type Props = { group: FactGroup; folds: readonly Fold[]; lit: ReadonlySet<string>; cited?: ReadonlySet<string> };
+let { group, folds, lit, cited = new Set() }: Props = $props();
 
 const split = $derived(splitFacts(group.facts, folds));
 </script>
 
 <div class="facts" data-system={group.system}>
   <dl class="main">
-    {#each split.main as fact (fact.key)}<FactRow {fact} lit={lit.has(fact.key)} />{/each}
+    {#each split.main as fact (fact.key)}
+      <FactRow {fact} lit={lit.has(fact.key) || cited.has(fact.key)} cited={cited.has(fact.key)} />
+    {/each}
   </dl>
   {#each split.folded as fold (fold.title)}
-    <details class="facts-fold">
+    <details class="facts-fold" open={fold.facts.some((fact) => cited.has(fact.key))}>
       <summary>
         <span class="fold-title" data-thread-part>{fold.title}</span>
         <span class="toggle show" aria-hidden="true" data-thread-part>show</span>
         <span class="toggle hide" aria-hidden="true" data-thread-part>hide</span>
       </summary>
       <dl>
-        {#each fold.facts as fact (fact.key)}<FactRow {fact} lit={lit.has(fact.key)} />{/each}
+        {#each fold.facts as fact (fact.key)}
+          <FactRow {fact} lit={lit.has(fact.key) || cited.has(fact.key)} cited={cited.has(fact.key)} />
+        {/each}
       </dl>
     </details>
   {/each}
```

`apps/web/src/components/chart/NowStrip.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/chart/NowStrip.svelte b/apps/web/src/components/chart/NowStrip.svelte
index 17f2557..fa98bdc 100644
--- a/apps/web/src/components/chart/NowStrip.svelte
+++ b/apps/web/src/components/chart/NowStrip.svelte
@@ -4,8 +4,14 @@ import { meaningFor } from '../../lib/chart/meanings';
 import type { NowLine } from '../../lib/chart/now';
 import HanText from './HanText.svelte';
 
-type Props = { strip: { now: NowLine[]; ahead: NowLine[] } | null; working: boolean; children?: Snippet };
-let { strip, working, children }: Props = $props();
+/** `cited`: the citation ID a reading's note links to (spec §3.5); the lines naming it are lit. */
+type Props = {
+  strip: { now: NowLine[]; ahead: NowLine[] } | null;
+  working: boolean;
+  cited?: string | null;
+  children?: Snippet;
+};
+let { strip, working, cited = null, children }: Props = $props();
 const uid = $props.id();
 
 const meaningOf = (line: NowLine): string | null =>
@@ -16,7 +22,8 @@ const meaningOf = (line: NowLine): string | null =>
   <ol class="list">
     {#each list as line (line.key)}
       {@const meaning = meaningOf(line)}
-      <li>
+      {@const named = cited !== null && line.ids.includes(cited)}
+      <li class:on={named} data-cited={named ? '' : undefined}>
         <div class="label" data-thread-part>{line.label}</div>
         <div class="value" data-thread-part><HanText text={line.value} /></div>
         <div class="dates" data-thread-part>{line.dates}</div>
@@ -79,6 +86,11 @@ const meaningOf = (line: NowLine): string | null =>
     color: var(--arc-soft);
   }
 
+  .on .label,
+  .on .value {
+    color: var(--arc);
+  }
+
   .value {
     order: 2;
     margin-top: 4px;
```

`apps/web/src/lib/chart/chart-link.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/chart-link.ts b/apps/web/src/lib/chart/chart-link.ts
index 1a63fd6..d01d4c1 100644
--- a/apps/web/src/lib/chart/chart-link.ts
+++ b/apps/web/src/lib/chart/chart-link.ts
@@ -1,8 +1,13 @@
+import { isWellFormedId, normalizeId } from '@yuhd/engine/ids';
 import { newProfile, type Profile } from '../storage/profiles.ts';
 import { exportProfiles, parseYuhdFile } from '../storage/yuhd-file.ts';
 
+/** A kept profile's chart, with the citation ID of a placement to light (spec §3.5) or null. */
 export type ChartTarget =
-  { kind: 'profile'; id: string } | { kind: 'payload'; text: string } | { kind: 'damaged' } | { kind: 'active' };
+  | { kind: 'profile'; id: string; lit: string | null }
+  | { kind: 'payload'; text: string }
+  | { kind: 'damaged' }
+  | { kind: 'active' };
 
 const PAYLOAD = 'yuhd=';
 const PROFILE_ID = /^[0-9a-f-]{36}$/;
@@ -14,9 +19,23 @@ export function chartHref(profile: Profile, persistent: boolean, now: Date = new
   return `/chart#${PAYLOAD}${toBase64Url(compact)}`;
 }
 
+/**
+ * Where a reading's "See it on the chart" goes: the profile's chart with one placement lit, `/chart#<id>/<citation>`
+ * (spec §10 question 4). A citation ID needs no escaping in a fragment, and a payload, which starts `yuhd=`, has no
+ * profile ID before a slash, so the two can't be confused.
+ */
+export function litHref(profileId: string, citation: string): string {
+  return `/chart#${profileId}/${citation}`;
+}
+
 export function chartTarget(hash: string): ChartTarget {
   const fragment = hash.startsWith('#') ? hash.slice(1) : hash;
-  if (PROFILE_ID.test(fragment)) return { kind: 'profile', id: fragment };
+  const slash = fragment.indexOf('/');
+  const head = slash === -1 ? fragment : fragment.slice(0, slash);
+  if (PROFILE_ID.test(head)) {
+    const lit = slash === -1 ? '' : normalizeId(fragment.slice(slash + 1));
+    return { kind: 'profile', id: head, lit: isWellFormedId(lit) ? lit : null };
+  }
   if (fragment.startsWith(PAYLOAD)) {
     const text = fromBase64Url(fragment.slice(PAYLOAD.length));
     return text === null ? { kind: 'damaged' } : { kind: 'payload', text };
```

`apps/web/src/lib/chart/links.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/links.ts b/apps/web/src/lib/chart/links.ts
index 356296c..30d3275 100644
--- a/apps/web/src/lib/chart/links.ts
+++ b/apps/web/src/lib/chart/links.ts
@@ -39,6 +39,22 @@ export const GRAHA_OF: Readonly<Partial<Record<SkyBody, Graha>>> = {
   'south-node': 'ketu',
 };
 
+/**
+ * The body a citation ID is about, for the chart page to select (spec §3.5): a graha's placement, a Human Design
+ * activation, a dasha's lord, a transit's or a contact's planet. Null for anything else.
+ */
+export function bodyOfId(id: string): SkyBody | null {
+  const parts = id.split(':');
+  const [system, field = '', third = ''] = parts;
+  const ofGraha = (name: string): SkyBody | null => SKY_BODIES.find((b) => GRAHA_OF[b] === name) ?? null;
+  if (system === 'hd' && (field === 'personality' || field === 'design')) {
+    return SKY_BODIES.find((b) => b === third) ?? null;
+  }
+  if (system !== 'jy' || field === 'house' || field === 'lagna') return null;
+  if (field === 'dasha') return ofGraha(parts.at(-1) ?? '');
+  return ofGraha(field === 'transit' || field === 'contact' ? third : field);
+}
+
 export function bodyOfGraha(graha: Graha): SkyBody {
   const body = SKY_BODIES.find((b) => GRAHA_OF[b] === graha);
   if (!body) throw new Error(`No sky body for the graha ${graha}`);
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/chart --project browser src/components/chart/ChartPage.browser.test.ts src/components/chart/NowStrip.browser.test.ts`
Expected: PASS: the chart lib tests, and the chart page and now strip on Chromium and WebKit. (368 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/components/chart/ChartPage.browser.test.ts apps/web/src/components/chart/ChartPage.svelte apps/web/src/components/chart/FactRow.svelte apps/web/src/components/chart/FactsList.svelte apps/web/src/components/chart/NowStrip.svelte apps/web/src/lib/chart/chart-link.test.ts apps/web/src/lib/chart/chart-link.ts apps/web/src/lib/chart/links.test.ts apps/web/src/lib/chart/links.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/chart/ChartPage.browser.test.ts apps/web/src/components/chart/ChartPage.svelte apps/web/src/components/chart/FactRow.svelte apps/web/src/components/chart/FactsList.svelte apps/web/src/components/chart/NowStrip.svelte apps/web/src/lib/chart/chart-link.test.ts apps/web/src/lib/chart/chart-link.ts apps/web/src/lib/chart/links.test.ts apps/web/src/lib/chart/links.ts
git commit -m "feat(web): a reading's note opens the chart with its placement lit" -m "/chart#<id>/<citation> lights the rows and lines citing it, opens its fold, shows its varga, selects its body, and brings the first row into view once the fonts have loaded." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 5: Marks and fact notes

The page's text, drawn from the Markdown reader's tree, never as HTML. `Mark` draws a tradition's mark in SVG (the comps' geometry: a bodygraph center, the North Indian diamond, a pillar, a round point, a ring for a tag yuhd can't read), colored by custom properties its holder sets. `Prose` draws a page with each run of tags gathered into one button named for what it rests on; touching it opens `FactNote` under its sentence, one note at a time: each fact as the prompt gave it, its caveat, what that kind of fact is (said once for facts of one kind; its 3c meaning when there is one), "Your chart now reads this differently" when a convention changed, and "See it on the chart". A tag not in the chart and one yuhd can't read are flagged in place and say so in their notes; a reading this device couldn't check draws its tags as unchecked, never as wrong.

**Files:**
- Create: `apps/web/src/components/reading/FactNote.svelte`
- Create: `apps/web/src/components/reading/Mark.svelte`
- Create: `apps/web/src/components/reading/Prose.svelte`
- Test: `apps/web/src/components/reading/Prose.browser.test.ts`

**Interfaces:**
- Consumes: `gather`, `markName`, `Mark` type (Task 2); `PromptFact`, `Place`, `TRADITION_NAMES`, `whatThisIs` (Task 1); `meaningFor` (`lib/chart/meanings.ts`); `litHref` (Task 4) in the test.
- Produces: `Mark.svelte` (`tradition`, `size`), `FactNote.svelte`, `Prose.svelte` (`blocks`, `facts`, `place`, `href`, `unchecked`).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Prose.browser.test.ts`:

```ts
import '../../styles/global.css';
import type { TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { litHref } from '../../lib/chart/chart-link';
import { EXACT, EXACT_ID } from '../../lib/chart/testing';
import EXACT_PROMPT from '../../lib/reading/__prompts__/exact.md?raw';
import { readingIds } from '../../lib/reading/citations';
import exactTiming from '../../lib/reading/fixtures/exact-timing-1y.json';
import { parseReading } from '../../lib/reading/markdown';
import { type Place, promptFacts } from '../../lib/reading/notes';
import Prose from './Prose.svelte';

const IDS = new Set(readingIds(EXACT, exactTiming as unknown as TimingReport));
const FACTS = promptFacts(EXACT_PROMPT);
const TEXT = [
  'Steady and sure ⟦jy:moon:house:9⟧ ⟦jy:moon:dignity:exalted⟧ ⟦jy:jupiter:dignity:exalted⟧, and you begin things ⟦hd:type:manifestor⟧.',
  'A made-up claim ⟦hd:type:generator⟧ and a broken one ⟦??⟧.',
  '- A listed claim ⟦bz:day-master:geng⟧',
].join('\n\n');

async function draw(options: { place?: (id: string) => Place; unchecked?: boolean } = {}) {
  return await render(Prose, {
    blocks: parseReading(TEXT, IDS),
    facts: FACTS,
    place: options.place ?? (() => 'link'),
    href: (id: string) => litHref(EXACT_ID, id),
    unchecked: options.unchecked ?? false,
  });
}

const moon = () => page.getByRole('button', { name: /^Jyotish: Moon: Taurus 27°/ });

describe('a page of a reading', () => {
  it("draws each run of one tradition's tags as one point of light, named for what it rests on", async () => {
    // #given a page whose first claim rests on two Jyotish rows, then a Human Design tag
    const { container } = await draw();
    // #when it is drawn
    // #then the Moon and Jupiter share one mark, and no tag shows as code
    await expect.element(moon()).toHaveAccessibleName(/; Jupiter: Cancer 18°/);
    expect(container.querySelectorAll('.pt')).toHaveLength(5);
    expect(container.querySelector('p')?.textContent).not.toContain('⟦');
  });

  it("opens a point's facts under its sentence, says what each kind is once, links to the chart, and closes", async () => {
    // #given a drawn page
    const { container } = await draw();
    // #when the Moon's point is touched
    await moon().click();
    // #then its note follows its paragraph, with both rows, one "what this is" line and the chart link
    const note = page.getByRole('note');
    await expect.element(note).toMatchTextContent('Moon: Taurus 27° (Mrigashira pada 2 · house 9 · exalted)');
    await expect.element(note).toMatchTextContent('Jupiter: Cancer 18°');
    expect(container.querySelector('p')?.nextElementSibling?.getAttribute('role')).toBe('note');
    expect(note.element().textContent?.match(/Jyotish reads nine grahas/g)).toHaveLength(1);
    await expect
      .element(page.getByRole('link', { name: 'See it on the chart' }))
      .toHaveAttribute('href', `/chart#${EXACT_ID}/jy:moon:house:9`);
    await expect.element(moon()).toHaveAttribute('aria-expanded', 'true');
    await moon().click();
    await expect.element(note).not.toBeInTheDocument();
  });

  it('keeps one note open at a time', async () => {
    await draw();
    await moon().click();
    await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
    await expect.element(page.getByRole('note')).toMatchTextContent('Type: Manifestor');
    await expect.element(moon()).toHaveAttribute('aria-expanded', 'false');
  });

  it("marks a tag not in the chart, and one yuhd can't read, where they stand, and says what each means", async () => {
    // #given a page with both
    await draw();
    // #then each is flagged in place
    await expect.element(page.getByText('not in your chart', { exact: true })).toBeVisible();
    await expect.element(page.getByText('not a citation yuhd can read', { exact: true })).toBeVisible();
    // #when each is opened, its note says so plainly
    await page.getByRole('button', { name: 'A tag not in your chart: ⟦hd:type:generator⟧' }).click();
    await expect
      .element(page.getByRole('note'))
      .toMatchTextContent('Not in your chart. The claim before it may be wrong.');
    await page.getByRole('button', { name: "A tag yuhd can't read: ⟦??⟧" }).click();
    await expect.element(page.getByRole('note')).toMatchTextContent('Not a citation yuhd can read.');
  });

  it('says when the chart now reads a placement differently, and links only to one it still has', async () => {
    await draw({ place: (id) => (id === 'jy:moon:house:9' ? 'changed' : 'link') });
    await moon().click();
    await expect.element(page.getByRole('note')).toMatchTextContent('Your chart now reads this differently.');
    await expect
      .element(page.getByRole('link', { name: 'See it on the chart' }))
      .toHaveAttribute('href', `/chart#${EXACT_ID}/jy:jupiter:dignity:exalted`);
  });

  it("opens a listed claim's note inside its item", async () => {
    const { container } = await draw();
    await page.getByRole('button', { name: /^BaZi: Day master/ }).click();
    await expect.element(page.getByRole('note')).toBeVisible();
    expect(container.querySelector('li [role="note"]')).not.toBeNull();
  });

  it("draws the tags of a reading this device couldn't check as such, without calling them wrong", async () => {
    await draw({ unchecked: true });
    await expect.element(page.getByText('not in your chart', { exact: true })).not.toBeInTheDocument();
    await page.getByRole('button', { name: "A tag this device can't check: ⟦jy:moon:house:9⟧" }).click();
    await expect.element(page.getByRole('note')).toMatchTextContent("can't be checked");
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Prose.browser.test.ts`
Expected: FAIL: "Failed to resolve import \"./Prose.svelte\"".

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/FactNote.svelte`:

```svelte
<script lang="ts">
import { meaningFor } from '../../lib/chart/meanings';
import type { Mark as MarkNode } from '../../lib/reading/gather';
import { type Place, type PromptFact, TRADITION_NAMES, whatThisIs } from '../../lib/reading/notes';
import Mark from './Mark.svelte';

/**
 * What a point of light rests on, opened under its sentence (spec §3.5): each fact as the reading's prompt gave it, what
 * that kind of fact is (its 3c meaning when there is one), and a link to it on the chart. A tag not in the chart, one yuhd
 * can't read, and one this device couldn't check each say so instead.
 */
type Props = {
  mark: MarkNode;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  unchecked: boolean;
};
let { mark, facts, place, href, unchecked }: Props = $props();

const rows = $derived(
  mark.ids.map((id) => ({
    id,
    line: facts.get(id)?.[0] ?? null,
    what: meaningFor(id) ?? whatThisIs(id),
    place: place(id),
  })),
);
const linked = $derived(rows.find((row) => row.place === 'link')?.id ?? null);
const heading = $derived(rows[0]?.line?.section || (mark.tradition ? TRADITION_NAMES[mark.tradition] : ''));
</script>

<div class="fact-note" class:missing={unchecked || mark.status !== 'found'} role="note">
  {#if unchecked}
    <p class="sys"><Mark tradition={mark.tradition} size={12} />not checked</p>
    <b>⟦{mark.raw}⟧</b>
    <p>This device couldn't rebuild the chart this reading was written for, so this tag can't be checked.</p>
  {:else if mark.status === 'not-in-chart'}
    <p class="sys"><Mark tradition={mark.tradition} size={12} />not in your chart</p>
    <b>⟦{mark.raw}⟧</b>
    <p>Not in your chart. The claim before it may be wrong.</p>
  {:else if mark.status === 'malformed'}
    <p class="sys"><Mark tradition={null} size={12} />not a citation</p>
    <b>⟦{mark.raw}⟧</b>
    <p>Not a citation yuhd can read.</p>
  {:else}
    <p class="sys"><Mark tradition={mark.tradition} size={12} />{heading}</p>
    {#each rows as row, i (row.id)}
      <b>{row.line?.fact ?? row.id}</b>
      {#if row.line?.detail}<p class="detail">{row.line.detail}</p>{/if}
      {#if row.place === 'changed'}<p class="changed">Your chart now reads this differently.</p>{/if}
      {#if row.what && row.what !== rows[i + 1]?.what}<p>{row.what}</p>{/if}
    {/each}
    {#if linked}<a class="quiet" href={href(linked)}>See it on the chart</a>{/if}
  {/if}
</div>

<style>
  .fact-note {
    max-width: 62ch;
    margin: -8px 0 26px;
    padding: 12px 18px 14px;
    background: linear-gradient(90deg, rgb(255 226 180 / 0.06), rgb(255 226 180 / 0) 80%);
    animation: note-in 0.45s var(--ease-out);
  }

  .sys {
    display: flex;
    gap: 8px;
    align-items: center;
    margin: 0 0 4px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  b {
    display: block;
    font-size: 19px;
    font-weight: 420;
    color: var(--arc);
  }

  b ~ b {
    margin-top: 8px;
  }

  p:not(.sys) {
    margin: 4px 0 6px;
    font-size: 16px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .detail {
    font-size: 17px;
    color: var(--ink);
  }

  .changed,
  .missing b {
    color: var(--error);
  }

  .missing {
    --mark-fill: none;
    --mark-stroke: var(--error);
  }

  .quiet {
    display: inline-block;
    margin-top: 6px;
    font-size: 16px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  @keyframes note-in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fact-note {
      animation: none;
    }
  }
</style>
```

`apps/web/src/components/reading/Mark.svelte`:

```svelte
<script lang="ts">
import type { Tradition } from '../../lib/reading/notes';

/**
 * A tradition's mark, drawn from its own chart (the comps' decision 3): a bodygraph center for Human Design, the North
 * Indian diamond for Jyotish, a pillar for BaZi, a round point for the sky, and a plain ring for a tag yuhd can't read.
 * Drawn in SVG, so it is the same on every device. Its colors come from `--mark-fill`, `--mark-stroke`, `--mark-halo`
 * and `--mark-glow`, set by whatever holds it.
 */
type Props = { tradition: Tradition | null; size?: number };
let { tradition, size = 14 }: Props = $props();
</script>

<svg class="mk" viewBox="-7 -7 14 14" width={size} height={size} aria-hidden="true" data-tradition={tradition ?? 'none'}>
  <circle class="halo" r="7"></circle>
  {#if tradition === 'hd'}
    <path class="shape" d="M0 -4.5 L4.7 3.3 H-4.7Z"></path>
  {:else if tradition === 'jy'}
    <path class="shape" d="M0 -4.5 L4.5 0 L0 4.5 L-4.5 0Z"></path>
  {:else if tradition === 'bz'}
    <rect class="shape" x="-2" y="-4.6" width="4" height="9.2" rx="1.4"></rect>
  {:else if tradition === 'sky'}
    <circle class="shape" r="3"></circle>
  {:else}
    <circle class="shape" r="3.6"></circle>
  {/if}
</svg>

<style>
  .mk {
    flex: none;
    overflow: visible;
  }

  .halo {
    fill: var(--mark-halo, none);
    transition: fill 0.3s var(--ease-out);
  }

  .shape {
    fill: var(--mark-fill, var(--arc-soft));
    stroke: var(--mark-stroke, none);
    stroke-width: 1;
    filter: var(--mark-glow, none);
    transition:
      fill 0.3s var(--ease-out),
      filter 0.3s var(--ease-out);
  }
</style>
```

`apps/web/src/components/reading/Prose.svelte`:

```svelte
<script lang="ts">
import { type Gathered, gather, type Mark as MarkNode, markName } from '../../lib/reading/gather';
import type { Block, Inline } from '../../lib/reading/markdown';
import type { Place, PromptFact } from '../../lib/reading/notes';
import FactNote from './FactNote.svelte';
import Mark from './Mark.svelte';

/**
 * A page of a reading, drawn from the Markdown reader's tree, never as HTML (spec §5.2). Each run of tags is one point of
 * light, a button named for what it rests on; touching it opens its facts under its sentence, one note at a time.
 */
type Props = {
  blocks: readonly Block[];
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  /** The reading's IDs couldn't be rebuilt on this device: its tags are drawn, unchecked. */
  unchecked?: boolean;
};
let { blocks, facts, place, href, unchecked = false }: Props = $props();

type Run = { nodes: Gathered[]; marks: MarkNode[] };
type Drawn =
  | { kind: 'text'; tag: 'p' | 'blockquote' | 'h3'; run: Run }
  | { kind: 'list'; ordered: boolean; start: number; items: Run[] }
  | { kind: 'rule' };

/** Tags on one line of the prompt name one row of the chart, which a mark names once. */
const rowOf = (id: string): string => {
  const line = facts.get(id)?.[0]?.line;
  return line === undefined ? id : `line:${line}`;
};
const marksIn = (nodes: readonly Gathered[]): MarkNode[] =>
  nodes.flatMap((node) => (node.kind === 'mark' ? [node] : node.kind === 'text' ? [] : marksIn(node.children)));
const runOf = (nodes: readonly Inline[]): Run => {
  const gathered = gather(nodes, rowOf);
  return { nodes: gathered, marks: marksIn(gathered) };
};

const drawn = $derived(
  blocks.map((block): Drawn => {
    if (block.kind === 'rule') return block;
    if (block.kind === 'list') {
      return {
        kind: 'list',
        ordered: block.ordered,
        start: block.ordered ? block.start : 1,
        items: block.items.map(runOf),
      };
    }
    const tag = block.kind === 'quote' ? 'blockquote' : block.kind === 'heading' ? 'h3' : 'p';
    return { kind: 'text', tag, run: runOf(block.children) };
  }),
);

let open = $state.raw<MarkNode | null>(null);

const nameOf = (mark: MarkNode): string =>
  unchecked ? `A tag this device can't check: ⟦${mark.raw}⟧` : markName(mark, facts);
</script>

{#snippet inline(nodes: Gathered[])}{#each nodes as node, i (i)}{#if node.kind === 'text'}{node.text}{:else if node.kind === 'strong'}<strong>{@render inline(node.children)}</strong>{:else if node.kind === 'em'}<em>{@render inline(node.children)}</em>{:else}<button type="button" class="pt" class:missing={unchecked || node.status !== 'found'} aria-expanded={open === node} aria-label={nameOf(node)} onclick={() => (open = open === node ? null : node)}><Mark tradition={node.tradition} /></button>{#if !unchecked && node.status === 'not-in-chart'}<span class="flag">not in your chart</span>{:else if !unchecked && node.status === 'malformed'}<span class="flag">not a citation yuhd can read</span>{/if}{/if}{/each}{/snippet}

{#snippet note(marks: MarkNode[])}
  {#if open && marks.includes(open)}<FactNote mark={open} {facts} {place} {href} {unchecked} />{/if}
{/snippet}

<div class="prose">
  {#each drawn as part, b (b)}
    {#if part.kind === 'rule'}
      <hr />
    {:else if part.kind === 'list'}
      <svelte:element this={part.ordered ? 'ol' : 'ul'} start={part.ordered ? part.start : undefined}>
        {#each part.items as item, i (i)}<li>{@render inline(item.nodes)}{@render note(item.marks)}</li>{/each}
      </svelte:element>
    {:else}
      <svelte:element this={part.tag}>{@render inline(part.run.nodes)}</svelte:element>
      {@render note(part.run.marks)}
    {/if}
  {/each}
</div>

<style>
  .prose :is(p, li, blockquote) {
    max-width: 62ch;
    margin: 0 0 22px;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.58;
    color: rgb(241 234 217 / 0.88);
  }

  .prose :is(ul, ol) {
    margin: 0 0 22px;
    padding-left: 1.2em;
  }

  .prose li {
    margin-bottom: 10px;
  }

  .prose blockquote {
    font-style: italic;
    color: var(--ink-2);
  }

  .prose h3 {
    margin: 34px 0 14px;
    font-size: clamp(22px, 2vw, 28px);
    font-weight: 300;
    line-height: 1.15;
  }

  .prose hr {
    max-width: 62ch;
    margin: 30px 0;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .pt {
    --mark-halo: rgb(255 226 180 / 0.07);
    position: relative;
    display: inline-block;
    width: 18px;
    height: 14px;
    margin: 0 -3px 0 -1px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    vertical-align: middle;
    cursor: pointer;
  }

  /* A wider target than the mark, for a finger. */
  .pt::after {
    position: absolute;
    inset: -12px -6px;
    content: '';
  }

  .pt :global(.mk) {
    position: absolute;
    top: 0;
    left: 2px;
  }

  .pt:hover,
  .pt[aria-expanded='true'] {
    --mark-halo: rgb(255 226 180 / 0.18);
    --mark-fill: var(--arc);
    --mark-glow: drop-shadow(0 0 3px rgb(255 226 180 / 0.75));
  }

  .pt.missing {
    --mark-halo: none;
    --mark-fill: none;
    --mark-stroke: var(--error);
    --mark-glow: none;
  }

  .flag {
    margin-left: 4px;
    font-size: 15px;
    font-style: italic;
    color: var(--error);
  }
</style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Prose.browser.test.ts`
Expected: PASS: 7 tests in Chromium and WebKit. (14 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/components/reading/FactNote.svelte apps/web/src/components/reading/Mark.svelte apps/web/src/components/reading/Prose.browser.test.ts apps/web/src/components/reading/Prose.svelte && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/FactNote.svelte apps/web/src/components/reading/Mark.svelte apps/web/src/components/reading/Prose.browser.test.ts apps/web/src/components/reading/Prose.svelte
git commit -m "feat(web): a reading's points of light, and the facts they open" -m "Each run of tags is one mark in its tradition's shape, a button named for what it rests on; its note opens under the sentence with the prompt's fact lines, what they are, and a link to the chart. Tags not in the chart, unreadable or unchecked say so." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 6: The reading view

A kept reading as a book (the comps' decisions 1 and 6, without the frontispieces and motion of plan 1c). `ReadingBook` shows one page at a time and turns by the folio's buttons, the arrow keys (not while typing) or a swipe of a finger (`swipe.ts`), moving focus to the new heading. `Contents` lists "A new reading", the pages with the current one lit and read ones marked, and earlier readings, which stay within reach on a phone as a row of dates. `BackMatter` is the last page, "Then and now": how the chapter the reading was written in stands today (`chapterLine`), how it was made and checked (`colophonLine`), and Print the keepsake, Copy the text, Show the prompt and Delete, which asks first.

**Files:**
- Create: `apps/web/src/components/reading/BackMatter.svelte`
- Create: `apps/web/src/components/reading/Contents.svelte`
- Create: `apps/web/src/components/reading/ReadingBook.svelte`
- Create: `apps/web/src/components/reading/swipe.ts`
- Create: `apps/web/src/lib/reading/then-and-now.ts`
- Test: `apps/web/src/components/reading/BackMatter.browser.test.ts`, `apps/web/src/components/reading/Contents.browser.test.ts`, `apps/web/src/components/reading/ReadingBook.browser.test.ts`, `apps/web/src/lib/reading/then-and-now.test.ts`

**Interfaces:**
- Consumes: `BookPage`, `pageTitles` (Task 2); `Prose` (Task 5); `CitationCount`, `ReadingRecord` (plan 1a); `periodHolding` (`lib/chart/periods.ts`), `GRAHA_NAMES`.
- Produces: `chapterLine(envelope, writtenUtc, nowUtc, timeZone)`, `colophonLine(record, count)`; `ReadingBook.svelte` with `page` bindable and an exported `turn(page)`; `Contents.svelte`; `BackMatter.svelte`; the `swipe` action.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/BackMatter.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import BackMatter from './BackMatter.svelte';

async function open(over: { copyText?: () => Promise<boolean>; prompt?: string | null } = {}) {
  const calls = { print: vi.fn(), delete: vi.fn(async () => {}) };
  await render(BackMatter, {
    chapter: 'Its chapter still holds: Jupiter, and within it Mars, until March 14, 2027.',
    colophon: 'Written in a chat from yuhd’s prompt, version 1.',
    prompt: over.prompt === undefined ? '# A reading of one birth moment' : over.prompt,
    onprint: calls.print,
    copyText: over.copyText ?? (async () => true),
    ondelete: calls.delete,
  });
  return calls;
}

describe("a reading's last page", () => {
  it('says how its chapter stands and how it was made, and prints the keepsake', async () => {
    const calls = await open();
    await expect.element(page.getByText(/^Its chapter still holds/)).toBeVisible();
    await expect.element(page.getByText(/^Written in a chat/)).toBeVisible();
    await page.getByRole('button', { name: 'Print the keepsake' }).click();
    expect(calls.print).toHaveBeenCalledTimes(1);
  });

  it("copies the text, and says so plainly when the browser won't", async () => {
    await open({ copyText: async () => false });
    await page.getByRole('button', { name: 'Copy the text' }).click();
    await expect.element(page.getByRole('status')).toMatchTextContent("This browser didn't let the page copy.");
  });

  it('shows the prompt it answers, and hides it again', async () => {
    await open();
    const toggle = page.getByRole('button', { name: 'Show the prompt' });
    await toggle.click();
    await expect
      .element(page.getByLabelText('The prompt this reading answers'))
      .toMatchTextContent('# A reading of one birth moment');
    await page.getByRole('button', { name: 'Hide the prompt' }).click();
    await expect.element(page.getByLabelText('The prompt this reading answers')).not.toBeInTheDocument();
  });

  it('offers no prompt for a reading pasted without one', async () => {
    await open({ prompt: null });
    await expect.element(page.getByRole('button', { name: 'Show the prompt' })).not.toBeInTheDocument();
  });

  it('asks once before deleting, and keeps the reading if asked to', async () => {
    // #given the last page
    const calls = await open();
    // #when delete is pressed, then kept
    await page.getByRole('button', { name: 'Delete this reading' }).click();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await page.getByRole('button', { name: 'Keep it' }).click();
    // #then nothing is deleted until the question is answered yes
    expect(calls.delete).not.toHaveBeenCalled();
    await page.getByRole('button', { name: 'Delete this reading' }).click();
    await page.getByRole('button', { name: 'Yes, delete this reading' }).click();
    expect(calls.delete).toHaveBeenCalledTimes(1);
  });
});
```

`apps/web/src/components/reading/Contents.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Contents from './Contents.svelte';

async function open(onMenu = false) {
  const calls = { turn: vi.fn(), open: vi.fn(), new: vi.fn() };
  await render(Contents, {
    pages: ['The core', 'Your gifts', 'Then and now'],
    current: 1,
    visited: new Set([0, 1]),
    earlier: [{ id: 'r2', date: 'November 2, 2026', what: 'straight talk · the masks', by: 'from a chat' }],
    onMenu,
    onturn: calls.turn,
    onopen: calls.open,
    onnew: calls.new,
  });
  return calls;
}

describe("a reading's contents", () => {
  it('marks the page being read, and turns to another', async () => {
    const calls = await open();
    await expect.element(page.getByRole('button', { name: 'Your gifts' })).toHaveAttribute('aria-current', 'page');
    await page.getByRole('button', { name: 'Then and now' }).click();
    expect(calls.turn).toHaveBeenCalledWith(2);
  });

  it('opens an earlier reading, and a new one', async () => {
    const calls = await open();
    await page.getByRole('button', { name: /^November 2, 2026/ }).click();
    await page.getByRole('button', { name: 'A new reading' }).click();
    expect([calls.open.mock.calls, calls.new.mock.calls.length]).toEqual([[['r2']], 1]);
  });

  it('keeps earlier readings within reach on a phone, by their dates', async () => {
    await page.viewport(390, 844);
    await open();
    await expect.element(page.getByRole('button', { name: /^November 2, 2026/ })).toBeVisible();
  });

  it('marks a new reading as the place while the menu is open', async () => {
    await open(true);
    await expect.element(page.getByRole('button', { name: 'A new reading' })).toHaveAttribute('aria-current', 'page');
    await expect.element(page.getByRole('button', { name: 'Your gifts' })).not.toHaveAttribute('aria-current');
  });
});
```

`apps/web/src/components/reading/ReadingBook.browser.test.ts`:

```ts
import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { bookOf } from '../../lib/reading/book';
import { parseReading } from '../../lib/reading/markdown';
import ReadingBook from './ReadingBook.svelte';

const BOOK = bookOf(
  parseReading('# The one who starts\n\n## The core\n\nFirst words.\n\n## Your gifts\n\nSecond words.', new Set()),
);
const last = createRawSnippet(() => ({ render: () => '<p>The back matter.</p>' }));

async function open(notice: string | null = null) {
  return await render(ReadingBook, {
    title: 'The one who starts',
    sub: "A gentle reading of Tokyo test's birth moment, kept December 18, 2026.",
    notice,
    pages: BOOK.pages,
    last,
    facts: new Map(),
    place: () => 'link' as const,
    href: (id: string) => id,
    still: true,
  });
}

const next = () => page.getByRole('button', { name: /^On to / });
const back = () => page.getByRole('button', { name: /^Back to / });

describe('a kept reading, as a book', () => {
  it('opens on its first page: the title, the line under it, the section and its words', async () => {
    await open();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The one who starts' })).toBeVisible();
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
    await expect.element(page.getByText('First words.')).toBeVisible();
    await expect.element(page.getByText('1 of 3')).toBeVisible();
    expect(back().elements()).toHaveLength(0);
  });

  it('turns to the next page and back, moving focus to the page heading', async () => {
    // #given the first page
    await open();
    // #when the next page is asked for
    await next().click();
    // #then its heading has focus, and turning back returns
    await expect.element(page.getByRole('heading', { level: 2, name: 'Your gifts' })).toHaveFocus();
    await expect.element(page.getByText('Second words.')).toBeVisible();
    await back().click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The one who starts' })).toHaveFocus();
  });

  it('ends on then and now, drawn by its last page', async () => {
    await open();
    await next().click();
    await next().click();
    await expect.element(page.getByRole('heading', { level: 2, name: 'Then and now' })).toBeVisible();
    await expect.element(page.getByText('The back matter.')).toBeVisible();
    expect(next().elements()).toHaveLength(0);
  });

  it('turns with the arrow keys, but not while typing', async () => {
    // #given the first page, and a field elsewhere on the page
    await open();
    const field = document.body.appendChild(document.createElement('input'));
    // #when the right arrow is pressed in the field, then outside it
    field.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(page.getByText('1 of 3')).toBeVisible();
    field.remove();
    await userEvent.keyboard('{ArrowRight}');
    // #then only the second press turns the page
    await expect.element(page.getByText('2 of 3')).toBeVisible();
  });

  it('turns with a swipe of a finger', async () => {
    const { container } = await open();
    const leaf = container.querySelector('.leaf');
    const at = (type: string, x: number) =>
      leaf?.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: x, clientY: 200, bubbles: true }));
    at('pointerdown', 300);
    at('pointerup', 180);
    await expect.element(page.getByText('2 of 3')).toBeVisible();
  });

  it('shows a note under the first page title when there is one', async () => {
    await open('Kept on this device.');
    await expect.element(page.getByText('Kept on this device.')).toBeVisible();
  });
});
```

`apps/web/src/lib/reading/then-and-now.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EXACT, WINDOW } from '../chart/testing.ts';
import { readingOf } from './testing.ts';
import { chapterLine, colophonLine } from './then-and-now.ts';

const WRITTEN = '2026-12-18T12:00:00Z';

describe('chapterLine', () => {
  it('says the chapter a reading was written in still holds, and until when', () => {
    expect(chapterLine(EXACT, WRITTEN, '2027-01-10T12:00:00Z', 'UTC')).toBe(
      'Its chapter still holds: Jupiter, and within it Mars, until March 14, 2027.',
    );
  });

  it('says when the chapter has turned since, and since when', () => {
    expect(chapterLine(EXACT, WRITTEN, '2027-06-01T12:00:00Z', 'UTC')).toBe(
      'Its chapter has turned: it was written in Jupiter and Mars, and it is now Jupiter and Rahu, since March 14, 2027.',
    );
  });

  it('says nothing for a birth time known only as a range, whose dashas move with it', () => {
    expect(chapterLine(WINDOW, WRITTEN, '2027-06-01T12:00:00Z', 'UTC')).toBeNull();
  });
});

describe('colophonLine', () => {
  const count = { total: 38, found: 37, notInChart: 1, malformed: 0 };

  it('says how a reading was made and checked, by the path that wrote it', () => {
    // #given a reading from a chat, one from a key, and one pasted with no prompt
    const chat = readingOf({ profileId: 'p' });
    const key = readingOf({
      profileId: 'p',
      source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
    });
    const pasted = readingOf({ profileId: 'p', prompt: null, request: null, promptVersion: null });
    // #when each is described
    // #then each says what wrote it, and what the check found
    expect([colophonLine(chat, count), colophonLine(key, count), colophonLine(pasted, count)]).toEqual([
      "Written in a chat from yuhd's prompt, version 1, and checked on this device: 37 of 38 tags are in your chart. Charts by the yuhd engine 0.1.1.",
      "Written by claude-opus-5-5 from yuhd's prompt, version 1, and checked on this device: 37 of 38 tags are in your chart. Charts by the yuhd engine 0.1.1.",
      'Pasted here and checked on this device: 37 of 38 tags are in your chart. Charts by the yuhd engine 0.1.1.',
    ]);
  });

  it("says when this device couldn't check a reading's tags", () => {
    expect(colophonLine(readingOf({ profileId: 'p', ids: null }), null)).toBe(
      "Written in a chat from yuhd's prompt, version 1. This device couldn't rebuild the chart it was written for, so its tags weren't checked. Charts by the yuhd engine 0.1.1.",
    );
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/then-and-now.test.ts --project browser src/components/reading/ReadingBook.browser.test.ts src/components/reading/BackMatter.browser.test.ts src/components/reading/Contents.browser.test.ts`
Expected: FAIL: "Cannot find module './then-and-now.ts'" and the three components unresolved.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/BackMatter.svelte`:

```svelte
<script lang="ts">
import { tick } from 'svelte';

/**
 * A reading's last page (spec §3.5, the comps' "Then and now"): how its chapter stands today, how it was made and
 * checked, and what to do with it: print the keepsake, copy the text, show the prompt, or delete it after one question.
 */
type Props = {
  chapter: string | null;
  colophon: string;
  prompt: string | null;
  onprint: () => void;
  /** Copies the reading's text; false when the browser refused. */
  copyText: () => Promise<boolean>;
  ondelete: () => Promise<void>;
};
let { chapter, colophon, prompt, onprint, copyText, ondelete }: Props = $props();
const uid = $props.id();

let status = $state('');
let showing = $state(false);
let deleting = $state(false);
let keep = $state<HTMLButtonElement | null>(null);

async function copy(): Promise<void> {
  status = (await copyText())
    ? 'Copied.'
    : "This browser didn't let the page copy. Select the reading's text and copy it instead.";
}

async function ask(): Promise<void> {
  deleting = true;
  await tick();
  keep?.focus();
}
</script>

<div class="back">
  {#if chapter}<p class="chapter">{chapter}</p>{/if}
  <p class="colophon">{colophon}</p>
  <div class="actions">
    <button type="button" class="quiet" onclick={onprint}>Print the keepsake</button>
    <button type="button" class="quiet" onclick={() => void copy()}>Copy the text</button>
    {#if prompt}
      <button type="button" class="quiet" aria-expanded={showing} onclick={() => (showing = !showing)}>
        {showing ? 'Hide the prompt' : 'Show the prompt'}
      </button>
    {/if}
    <button type="button" class="quiet" onclick={() => void ask()}>Delete this reading</button>
  </div>
  <p class="status" role="status">{status}</p>
  {#if deleting}
    <div class="confirm" role="group" aria-labelledby="{uid}-question">
      <p id="{uid}-question">Delete this reading? It can't be brought back unless you exported it.</p>
      <button type="button" class="quiet" onclick={() => void ondelete()}>Yes, delete this reading</button>
      <button type="button" class="quiet" bind:this={keep} onclick={() => (deleting = false)}>Keep it</button>
    </div>
  {/if}
  {#if showing && prompt}
    <pre class="prompt" tabindex="0" aria-label="The prompt this reading answers">{prompt}</pre>
  {/if}
</div>

<style>
  .back {
    max-width: 62ch;
  }

  .chapter {
    margin: 0 0 22px;
    font-size: clamp(18px, 1.4vw, 21px);
    line-height: 1.58;
    color: rgb(241 234 217 / 0.88);
  }

  .colophon {
    margin: 0 0 26px;
    font-size: 16px;
    font-style: italic;
    line-height: 1.55;
    color: var(--ink-3);
  }

  .actions,
  .confirm {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 26px;
    align-items: baseline;
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 17px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  .status {
    min-height: 24px;
    margin: 14px 0 0;
    font-size: 16px;
    font-style: italic;
    color: var(--arc-soft);
  }

  .confirm {
    margin-top: 10px;
  }

  .confirm p {
    flex-basis: 100%;
    margin: 0;
    font-size: 17px;
    color: var(--ink);
  }

  .prompt {
    max-height: 60vh;
    margin: 24px 0 0;
    padding: 14px 0;
    overflow: auto;
    border-top: 1px solid rgb(241 234 217 / 0.1);
    font: 380 14px/1.55 var(--face);
    color: var(--ink-2);
    white-space: pre-wrap;
  }
</style>
```

`apps/web/src/components/reading/Contents.svelte`:

```svelte
<script lang="ts">
/**
 * The book's contents (the comps' decision 1): "A new reading", this reading's pages with the current one lit and the
 * read ones marked, and the profile's earlier readings, newest first. On a phone the pages wrap into a row.
 */
type Entry = { id: string; date: string; what: string; by: string };
type Props = {
  pages: readonly string[];
  current: number;
  visited: ReadonlySet<number>;
  earlier: readonly Entry[];
  /** The menu is open, so "A new reading" is where the visitor is. */
  onMenu: boolean;
  onturn: (page: number) => void;
  onopen: (id: string) => void;
  onnew: () => void;
};
let { pages, current, visited, earlier, onMenu, onturn, onopen, onnew }: Props = $props();
</script>

<nav class="contents" aria-label="This reading">
  <button type="button" class="new" aria-current={onMenu ? 'page' : undefined} onclick={onnew}>
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1v10M1 6h10" stroke="currentColor" stroke-width="1.3"></path>
    </svg>A new reading
  </button>
  {#if pages.length > 0}
    <ol class="sections">
      {#each pages as title, i (i)}
        <li>
          <button
            type="button"
            class:read={visited.has(i)}
            aria-current={!onMenu && i === current ? 'page' : undefined}
            onclick={() => onturn(i)}>{title}</button
          >
        </li>
      {/each}
    </ol>
  {/if}
  {#if earlier.length > 0}
    <p class="earlier-title">Earlier readings</p>
    <ul class="earlier">
      {#each earlier as entry (entry.id)}
        <li>
          <button type="button" onclick={() => onopen(entry.id)}>
            {entry.date}<span>{entry.what}</span><span class="by">{entry.by}</span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</nav>

<style>
  .contents {
    padding-top: 12px;
  }

  button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .new {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    margin-bottom: 28px;
    font-size: 17px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
  }

  .new[aria-current='page'] {
    color: var(--ink);
    text-decoration-color: var(--arc);
  }

  .sections {
    margin: 0 0 40px;
    padding: 0;
    list-style: none;
  }

  .sections button {
    position: relative;
    display: block;
    width: 100%;
    padding: 8px 0 8px 18px;
    font-size: 18px;
    color: var(--ink-3);
    transition: color 0.3s var(--ease-out);
  }

  .sections button:hover {
    color: var(--ink-2);
  }

  .sections button[aria-current='page'] {
    color: var(--ink);
  }

  .sections button[aria-current='page']::before,
  .sections button.read::before {
    position: absolute;
    top: 50%;
    border-radius: 50%;
    content: '';
  }

  .sections button[aria-current='page']::before {
    left: 0;
    width: 5px;
    height: 5px;
    margin-top: -2px;
    background: var(--arc);
    box-shadow: 0 0 10px rgb(255 226 180 / 0.7);
  }

  .sections button.read:not([aria-current='page'])::before {
    left: 1px;
    width: 3px;
    height: 3px;
    margin-top: -1px;
    background: var(--arc-soft);
  }

  .earlier-title {
    margin: 0 0 8px;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .earlier {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .earlier button {
    padding: 6px 0;
    font-size: 16px;
    color: var(--ink-3);
  }

  .earlier button:hover {
    color: var(--ink-2);
  }

  .earlier span {
    display: block;
    font-size: 14px;
    font-style: italic;
  }

  @media (max-width: 859.98px) {
    .contents {
      margin-bottom: 26px;
      padding: 0 0 18px;
      border-bottom: 1px solid rgb(241 234 217 / 0.1);
    }

    .new {
      margin-bottom: 12px;
    }

    .sections {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 14px;
      margin: 0;
    }

    .sections button {
      width: auto;
      padding: 4px 0 4px 12px;
      font-size: 16px;
    }

    /* Earlier readings stay within reach on a phone, as a row of their dates. */
    .earlier-title {
      margin-top: 14px;
    }

    .earlier {
      display: flex;
      flex-wrap: wrap;
      gap: 2px 18px;
    }

    .earlier span {
      display: none;
    }
  }
</style>
```

`apps/web/src/components/reading/ReadingBook.svelte`:

```svelte
<script lang="ts">
import { type Snippet, tick } from 'svelte';
import { fade } from 'svelte/transition';
import { type BookPage, pageTitles } from '../../lib/reading/book';
import type { Place, PromptFact } from '../../lib/reading/notes';
import Prose from './Prose.svelte';
import { swipe } from './swipe';

/**
 * A kept reading as a book (the comps' decisions 1 and 6): one page at a time, turned by the folio's buttons, the arrow
 * keys or a swipe; then a last page, "Then and now", that `last` draws. Turning moves focus to the new page's heading.
 */
type Props = {
  title: string;
  sub: string;
  /** A line under the first page's title, such as the note after a reading is kept. */
  notice?: string | null;
  pages: readonly BookPage[];
  last: Snippet;
  page?: number;
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  place: (id: string) => Place;
  href: (id: string) => string;
  unchecked?: boolean;
  still: boolean;
};
let {
  title,
  sub,
  notice = null,
  pages,
  last,
  page = $bindable(0),
  facts,
  place,
  href,
  unchecked = false,
  still,
}: Props = $props();

const titles = $derived(pageTitles(pages));
let heading = $state<HTMLElement | null>(null);
let leaf = $state<HTMLElement | null>(null);

/** Turns to a page, as a reader would: focus goes to its heading, and its top comes into view. */
export async function turn(to: number): Promise<void> {
  if (to < 0 || to >= titles.length || to === page) return;
  page = to;
  await tick();
  heading?.focus({ preventScroll: true });
  if (leaf && leaf.getBoundingClientRect().top < 0) {
    leaf.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  }
}

function key(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) {
    return;
  }
  if (event.key === 'ArrowRight') void turn(page + 1);
  else if (event.key === 'ArrowLeft') void turn(page - 1);
}
</script>

<svelte:window onkeydown={key} />

<article class="leaf" bind:this={leaf} use:swipe={(direction) => void turn(page + direction)}>
  {#key page}
    <div class="sheet" in:fade={{ duration: still ? 0 : 420 }}>
      {#if page === 0}
        <h1 tabindex="-1" bind:this={heading}>{title}</h1>
        <p class="sub">{sub}</p>
        {#if notice}<p class="notice">{notice}</p>{/if}
        {#if pages[0]?.title}<h2>{pages[0].title}</h2>{/if}
      {:else}
        <h2 tabindex="-1" bind:this={heading}>{titles[page]}</h2>
      {/if}
      {#if page < pages.length}
        <Prose blocks={pages[page]?.blocks ?? []} {facts} {place} {href} {unchecked} />
      {:else}
        {@render last()}
      {/if}
    </div>
  {/key}
  <footer class="folio">
    <button
      type="button"
      class="turn"
      class:gone={page === 0}
      aria-label={`Back to ${titles[page - 1] ?? ''}`}
      onclick={() => void turn(page - 1)}
    >
      <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true">
        <path d="M19 6H2M6.5 1.5 2 6l4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.5"></path>
      </svg><span>{titles[page - 1] ?? ''}</span>
    </button>
    <span class="number" aria-live="polite">{page + 1} of {titles.length}</span>
    <button
      type="button"
      class="turn"
      class:gone={page === titles.length - 1}
      aria-label={`On to ${titles[page + 1] ?? ''}`}
      onclick={() => void turn(page + 1)}
    >
      <span>{titles[page + 1] ?? ''}</span><svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true">
        <path d="M1 6h17M13.5 1.5 18 6l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.5"></path>
      </svg>
    </button>
  </footer>
</article>

<style>
  .leaf {
    min-height: 560px;
    outline: none;
  }

  h1,
  h2 {
    margin: 0;
    font-weight: 300;
    letter-spacing: -0.012em;
    line-height: 1.04;
    text-wrap: balance;
    outline: none;
  }

  h1 {
    margin-bottom: 10px;
    font-size: clamp(40px, 4.2vw, 58px);
  }

  h2 {
    margin-bottom: 24px;
    font-size: clamp(30px, 3vw, 42px);
  }

  .sub,
  .notice {
    max-width: 56ch;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .sub {
    margin: 0 0 40px;
  }

  .notice {
    margin: -24px 0 40px;
    font-size: 16px;
    color: var(--arc-soft);
  }

  .folio {
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 62ch;
    margin-top: 48px;
    padding-top: 16px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .turn {
    display: inline-flex;
    gap: 10px;
    align-items: center;
    padding: 8px 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 18px;
    color: var(--ink-2);
    cursor: pointer;
    transition: color 0.25s var(--ease-out);
  }

  .turn:hover {
    color: var(--ink);
  }

  .turn.gone {
    visibility: hidden;
  }

  .number {
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-3);
  }

  @media (max-width: 859.98px) {
    .turn span {
      display: none;
    }
  }
</style>
```

`apps/web/src/components/reading/swipe.ts`:

```ts
import type { Action } from 'svelte/action';

/** How far a finger must travel sideways, and how little up or down, for a swipe to turn a page. */
const ACROSS = 60;
const ALONG = 40;

/** Calls `onswipe` with 1 for a swipe to the left (the next page) and -1 for one to the right, for touch only. */
export const swipe: Action<HTMLElement, (direction: 1 | -1) => void> = (node, initial) => {
  let onswipe = initial;
  let down: { x: number; y: number } | null = null;
  const start = (event: PointerEvent): void => {
    down = event.pointerType === 'touch' ? { x: event.clientX, y: event.clientY } : null;
  };
  const end = (event: PointerEvent): void => {
    if (!down) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    down = null;
    if (Math.abs(dx) > ACROSS && Math.abs(dy) < ALONG) onswipe(dx < 0 ? 1 : -1);
  };
  node.addEventListener('pointerdown', start);
  node.addEventListener('pointerup', end);
  return {
    update(next) {
      onswipe = next;
    },
    destroy() {
      node.removeEventListener('pointerdown', start);
      node.removeEventListener('pointerup', end);
    },
  };
};
```

`apps/web/src/lib/reading/then-and-now.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { GRAHA_NAMES } from '../chart/names.ts';
import { periodHolding } from '../chart/periods.ts';
import type { CitationCount } from './citations.ts';
import type { ReadingRecord } from './record.ts';

type Chapter = { maha: string; antar: string; startUtc: string; endUtc: string };

function chapterAt(envelope: ChartEnvelope, ms: number): Chapter | null {
  const maha = periodHolding(envelope.jyotish.dashas ?? [], ms);
  const antar = maha ? periodHolding(maha.antars, ms) : null;
  if (!maha || !antar) return null;
  return {
    maha: GRAHA_NAMES[maha.lord],
    antar: GRAHA_NAMES[antar.lord],
    startUtc: antar.startUtc,
    endUtc: antar.endUtc,
  };
}

/**
 * How the chapter a reading was written in stands today (the comps' last page, "Then and now"): still holding, or
 * turned since. Null for a birth time known only as a range, whose dasha dates move with it.
 */
export function chapterLine(
  envelope: ChartEnvelope,
  writtenUtc: string,
  nowUtc: string,
  timeZone: string,
): string | null {
  if (!envelope.input.time.known) return null;
  const then = chapterAt(envelope, Date.parse(writtenUtc));
  const now = chapterAt(envelope, Date.parse(nowUtc));
  if (!then || !now) return null;
  const date = (iso: string): string => new Date(iso).toLocaleDateString('en-US', { dateStyle: 'long', timeZone });
  if (then.maha === now.maha && then.antar === now.antar) {
    return `Its chapter still holds: ${now.maha}, and within it ${now.antar}, until ${date(now.endUtc)}.`;
  }
  return `Its chapter has turned: it was written in ${then.maha} and ${then.antar}, and it is now ${now.maha} and ${now.antar}, since ${date(now.startUtc)}.`;
}

/** How a reading was made and checked, for its last page and its keepsake. Null `count`: its tags weren't checked. */
export function colophonLine(record: ReadingRecord, count: CitationCount | null): string {
  const made =
    record.prompt === null
      ? 'Pasted here'
      : `${record.source.path === 'copy' ? 'Written in a chat' : `Written by ${record.source.model}`} from yuhd's prompt, version ${record.promptVersion ?? 1}`;
  const checked = count
    ? `${made}${record.prompt === null ? '' : ','} and checked on this device: ${count.found} of ${count.total} tags are in your chart.`
    : `${made}. This device couldn't rebuild the chart it was written for, so its tags weren't checked.`;
  return `${checked} Charts by the yuhd engine ${record.engineVersion}.`;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/then-and-now.test.ts --project browser src/components/reading/ReadingBook.browser.test.ts src/components/reading/BackMatter.browser.test.ts src/components/reading/Contents.browser.test.ts`
Expected: PASS: 5 node tests, and 15 browser tests in Chromium and WebKit. (35 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/components/reading/BackMatter.browser.test.ts apps/web/src/components/reading/BackMatter.svelte apps/web/src/components/reading/Contents.browser.test.ts apps/web/src/components/reading/Contents.svelte apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/swipe.ts apps/web/src/lib/reading/then-and-now.test.ts apps/web/src/lib/reading/then-and-now.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/BackMatter.browser.test.ts apps/web/src/components/reading/BackMatter.svelte apps/web/src/components/reading/Contents.browser.test.ts apps/web/src/components/reading/Contents.svelte apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/swipe.ts apps/web/src/lib/reading/then-and-now.test.ts apps/web/src/lib/reading/then-and-now.ts
git commit -m "feat(web): a kept reading reads as a book of pages" -m "One page at a time, turned by button, arrow key or swipe; contents with earlier readings, which a phone keeps in reach; and a last page with how the chapter stands, how the reading was made, and print, copy, the prompt and delete." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 7: The menu and the copy path

A new reading (spec §3.2 and §3.3): the core line, or for a child the parent's line with the age; the rough-time line; up to three of the questions, holding the rest once three are chosen; one question of the visitor's own; the three voices as real radio buttons; and, once something is chosen, the returning reader's line (spec §4.1: the core is short). Then "Take it to a chat": the data note, Copy prompt as the page's one Ember until a pasted reading waits to be kept, and ChatGPT, Claude and Gemini in a new tab. When the browser won't copy, the prompt is offered to copy by hand. The Download and the "what it will read" list are plan 1c's.

**Files:**
- Create: `apps/web/src/components/reading/Menu.svelte`
- Test: `apps/web/src/components/reading/Menu.browser.test.ts`

**Interfaces:**
- Consumes: `MAX_TICKS`, `QUESTION_MAX`, `ticksFor`, `VOICES`, `ReadingRequest` (plan 1a); the global `.go` Ember pill and `.visually-hidden`.
- Produces: `Menu.svelte` (`child`, `age`, `rough`, `returning`, `ready`, `quiet`, `oncopy(request) => Promise<{ copied; prompt }>`).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Menu.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { ReadingRequest } from '../../lib/reading/menu';
import Menu from './Menu.svelte';

type Over = Partial<{
  child: boolean;
  rough: boolean;
  returning: boolean;
  ready: boolean;
  quiet: boolean;
  copied: boolean;
}>;

async function open(over: Over = {}) {
  const oncopy = vi.fn(async (_request: ReadingRequest) => ({ copied: over.copied ?? true, prompt: '# The prompt' }));
  const rendered = await render(Menu, {
    child: over.child ?? false,
    age: over.child ? 9 : 35,
    rough: over.rough ?? false,
    returning: over.returning ?? false,
    ready: over.ready ?? true,
    quiet: over.quiet ?? false,
    oncopy,
  });
  return { ...rendered, oncopy };
}

const tick = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });

describe('the menu', () => {
  it('opens with the core line and the thirteen questions, none chosen', async () => {
    const { container } = await open();
    await expect.element(page.getByText(/^Every reading begins with who you are/)).toBeVisible();
    expect(container.querySelectorAll('.tick')).toHaveLength(13);
    expect(container.querySelectorAll('.tick[aria-pressed="true"]')).toHaveLength(0);
  });

  it('takes up to three, then holds the rest until one is unchosen', async () => {
    // #given the menu
    const { container } = await open();
    // #when three are chosen and a fourth is tried
    await tick('Your gifts').click();
    await tick('This chapter').click();
    await tick('The year ahead').click();
    // A held choice is marked aria-disabled, which Playwright won't click; a tap still lands on it.
    await tick('Purpose').click({ force: true });
    // #then the fourth is not chosen, the rest are held, and the limit says why
    expect(container.querySelectorAll('.tick[aria-pressed="true"]')).toHaveLength(3);
    await expect.element(tick('Purpose')).toHaveAttribute('aria-disabled', 'true');
    await expect.element(page.getByText("That's three. Unchoose one to pick another.")).toBeVisible();
    // #when one is unchosen, the fourth can be chosen
    await tick('This chapter').click();
    await tick('Purpose').click();
    await expect.element(tick('Purpose')).toHaveAttribute('aria-pressed', 'true');
  });

  it("speaks to a parent about a child, with the child's questions", async () => {
    await open({ child: true });
    await expect.element(page.getByText(/^Written for a parent: understanding your child, who is 9\./)).toBeVisible();
    await expect.element(tick('How they learn')).toBeVisible();
    expect(tick('How you love').elements()).toHaveLength(0);
  });

  it('says a rough birth time leaves out what depends on it', async () => {
    await open({ rough: true });
    await expect.element(page.getByText(/^Your birth time is known only roughly/)).toBeVisible();
  });

  it('tells a returning reader the core will be short, once they choose something', async () => {
    await open({ returning: true });
    const note = page.getByText(/^This chart has been read here before/);
    expect(note.elements()).toHaveLength(0);
    await tick('Your gifts').click();
    await expect.element(note).toBeVisible();
  });

  it('copies the prompt for what was chosen, and says what to do next', async () => {
    // #given two questions, a question of the visitor's own and the straight voice
    const { oncopy } = await open();
    await tick('Your gifts').click();
    await tick('How you decide').click();
    await page.getByRole('textbox', { name: 'One question of your own' }).fill('  Why do I keep starting over?  ');
    await page.getByText('Straight talk', { exact: true }).click();
    // #when the prompt is copied
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    // #then the request goes as chosen, and the page says to paste it into a chat
    expect(oncopy).toHaveBeenCalledWith({
      ticks: ['gifts', 'decide'],
      voice: 'straight',
      question: 'Why do I keep starting over?',
      child: false,
    });
    await expect.element(page.getByRole('status')).toMatchTextContent('Copied. Paste it into a chat');
  });

  it("offers the prompt to copy by hand when the browser won't copy it", async () => {
    await open({ copied: false });
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    await expect
      .element(page.getByRole('textbox', { name: 'The prompt, to copy by hand' }))
      .toHaveValue('# The prompt');
  });

  it('waits for the charts before it can copy', async () => {
    await open({ ready: false });
    await expect.element(page.getByRole('button', { name: 'Copy prompt' })).toBeDisabled();
    await expect.element(page.getByRole('status')).toMatchTextContent('Working out your charts first…');
  });

  it('makes Copy prompt the Ember, and quiet once a pasted reading waits to be kept', async () => {
    const { container, rerender } = await open();
    expect(container.querySelector('button.go')?.textContent).toMatch(/Copy prompt/);
    await rerender({ quiet: true });
    expect(container.querySelector('button.go')).toBeNull();
  });

  it('opens each chat app in a new tab', async () => {
    await open();
    const claude = page.getByRole('link', { name: /^Claude/ });
    await expect.element(claude).toHaveAttribute('href', 'https://claude.ai/new');
    await expect.element(claude).toHaveAttribute('target', '_blank');
    await expect.element(claude).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('chooses a voice with the arrow keys, as radio buttons do', async () => {
    const { oncopy } = await open();
    // The radio is hidden behind its label's words, so focus goes to it as a Tab would take it there.
    (page.getByRole('radio', { name: 'Gentle' }).element() as HTMLInputElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await page.getByRole('button', { name: 'Copy prompt' }).click();
    expect(oncopy.mock.calls[0]?.[0].voice).toBe('straight');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Menu.browser.test.ts`
Expected: FAIL: "Failed to resolve import \"./Menu.svelte\"".

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Menu.svelte`:

```svelte
<script lang="ts">
import { tick } from 'svelte';
import {
  MAX_TICKS,
  QUESTION_MAX,
  type ReadingRequest,
  type TickId,
  ticksFor,
  VOICES,
  type Voice,
} from '../../lib/reading/menu';

/** Where "Take it to a chat" sends the visitor: each opens in a new tab, and the visitor pastes the prompt there. */
const CHAT_APPS = [
  { name: 'ChatGPT', href: 'https://chatgpt.com/' },
  { name: 'Claude', href: 'https://claude.ai/new' },
  { name: 'Gemini', href: 'https://gemini.google.com/app' },
] as const;

/**
 * A new reading (spec §3.2 and §3.3): the core line, up to three questions, one of the visitor's own and a voice, then
 * the copy path. Copy prompt is the page's one Ember until a pasted reading waits to be kept; then it turns quiet.
 */
type Props = {
  child: boolean;
  age: number;
  /** The birth time is a range, so the reading leaves out what depends on it. */
  rough: boolean;
  /** The profile has a kept reading, so the core is short (spec §4.1). */
  returning: boolean;
  /** The charts and the year are worked out, so the prompt can be made. */
  ready: boolean;
  quiet: boolean;
  /** Makes the prompt for the request and copies it; `copied` is false when the browser refused the clipboard. */
  oncopy: (request: ReadingRequest) => Promise<{ copied: boolean; prompt: string }>;
};
let { child, age, rough, returning, ready, quiet, oncopy }: Props = $props();
const uid = $props.id();

let ticks = $state<TickId[]>([]);
let voice = $state<Voice>('gentle');
let question = $state('');
let status = $state('');
let byHand = $state<string | null>(null);
let manual = $state<HTMLTextAreaElement | null>(null);

const menu = $derived(ticksFor(child));
const full = $derived(ticks.length >= MAX_TICKS);
const limit = $derived(
  ticks.length === 0
    ? 'Up to three, if you like. The core is always in.'
    : full
      ? "That's three. Unchoose one to pick another."
      : `${MAX_TICKS - ticks.length} more, if you like.`,
);
const chosen = $derived(ticks.length > 0 || question.trim() !== '');

function toggle(id: TickId): void {
  if (ticks.includes(id)) ticks = ticks.filter((t) => t !== id);
  else if (!full) ticks = [...ticks, id];
}

async function copy(): Promise<void> {
  const made = await oncopy({ ticks: [...ticks], voice, question: question.trim(), child });
  byHand = made.copied ? null : made.prompt;
  status = made.copied
    ? 'Copied. Paste it into a chat, then bring the reading back here.'
    : "This browser didn't let the page copy. The prompt is below: select it and copy it.";
  if (!made.copied) {
    await tick();
    manual?.select();
  }
}
</script>

<h1>A new reading</h1>
<p class="sub">
  {#if child}
    Written for a parent: understanding your child, who is {age}. Every reading begins with who they are, and where the
    three traditions agree and pull apart.
  {:else}
    Every reading begins with who you are, and where the three traditions agree and pull apart.
  {/if}
</p>
{#if rough}
  <p class="note">Your birth time is known only roughly, so the reading leaves out what depends on it.</p>
{/if}

<p class="label" id="{uid}-choose">Choose up to three</p>
<ul class="ticks" aria-labelledby="{uid}-choose">
  {#each menu as item (item.id)}
    {@const on = ticks.includes(item.id)}
    <li>
      <button
        type="button"
        class="tick"
        aria-pressed={on}
        aria-disabled={!on && full}
        onclick={() => toggle(item.id)}><b>{item.label}</b><span>{item.question}</span></button
      >
    </li>
  {/each}
</ul>
<p class="limit" aria-live="polite">{limit}</p>

<label class="field">
  <span class="label">One question of your own</span>
  <input
    class="line-input"
    type="text"
    maxlength={QUESTION_MAX}
    placeholder="Optional. For example: why do I keep starting over?"
    bind:value={question}
  />
</label>

<fieldset class="field">
  <legend class="label">In what voice</legend>
  <div class="voices">
    {#each Object.entries(VOICES) as [id, entry] (id)}
      <label class="voice"
        ><input class="visually-hidden" type="radio" name="{uid}-voice" value={id} bind:group={voice} />{entry.label}</label
      >
    {/each}
  </div>
</fieldset>

{#if returning && chosen}
  <p class="note">This chart has been read here before, so the core is short and the parts you chose get more room.</p>
{/if}

<section class="take" aria-labelledby="{uid}-take">
  <p class="label" id="{uid}-take">Take it to a chat</p>
  <p class="data-note">Nothing leaves this device until you paste it.</p>
  <div class="actions">
    <button type="button" class={quiet ? 'quiet' : 'go'} disabled={!ready} onclick={() => void copy()}>
      Copy prompt
      {#if !quiet}
        <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true">
          <path d="M1 7h16M12 2l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8"></path>
        </svg>
      {/if}
    </button>
    <span class="chats">
      {#each CHAT_APPS as app (app.name)}
        <a class="quiet" href={app.href} target="_blank" rel="noopener noreferrer"
          >{app.name}<svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
            <path d="M3 1h7v7M10 1 1 10" fill="none" stroke="currentColor" stroke-width="1.2"></path>
          </svg><span class="visually-hidden"> (opens in a new tab)</span></a
        >
      {/each}
    </span>
  </div>
  <p class="copied" role="status">{ready ? status : 'Working out your charts first…'}</p>
  {#if byHand !== null}
    <textarea class="manual" readonly aria-label="The prompt, to copy by hand" bind:this={manual}>{byHand}</textarea>
  {/if}
</section>

<style>
  h1 {
    margin: 0 0 10px;
    font-size: clamp(40px, 4.2vw, 58px);
    font-weight: 300;
    letter-spacing: -0.012em;
    line-height: 1.04;
  }

  .sub {
    max-width: 56ch;
    margin: 0 0 40px;
    font-size: 18px;
    font-style: italic;
    color: var(--ink-2);
  }

  .note {
    max-width: 58ch;
    margin: -12px 0 30px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-2);
  }

  .label {
    display: block;
    margin: 0 0 12px;
    padding: 0;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .ticks {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2px 28px;
    margin: 0 0 18px;
    padding: 0;
    list-style: none;
  }

  .tick {
    position: relative;
    display: block;
    width: 100%;
    padding: 10px 0 10px 18px;
    border: 0;
    border-top: 1px solid rgb(241 234 217 / 0.08);
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  .tick b {
    display: block;
    font-size: 18px;
    font-weight: 400;
    color: var(--ink);
  }

  .tick span {
    display: block;
    font-size: 15px;
    font-style: italic;
    line-height: 1.4;
    color: var(--ink-3);
  }

  .tick::before {
    position: absolute;
    top: 19px;
    left: 0;
    width: 7px;
    height: 7px;
    border: 1px solid var(--ink-4);
    border-radius: 50%;
    content: '';
  }

  .tick[aria-pressed='true'] b {
    color: var(--arc);
  }

  .tick[aria-pressed='true']::before {
    border-color: var(--arc);
    background: var(--arc);
    box-shadow: 0 0 10px rgb(255 226 180 / 0.6);
  }

  .tick[aria-disabled='true'] {
    opacity: 0.45;
    cursor: default;
  }

  .limit {
    min-height: 22px;
    margin: 0 0 30px;
    font-size: 15px;
    font-style: italic;
    color: var(--ink-3);
  }

  .field {
    display: block;
    min-width: 0;
    margin: 0 0 30px;
    padding: 0;
    border: 0;
  }

  .line-input {
    width: 100%;
    max-width: 62ch;
    padding: 4px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    outline: none;
    background: transparent;
    font: italic 420 21px/1.6 var(--face);
    color: var(--ink);
    caret-color: var(--arc);
    transition: border-color 0.25s var(--ease-out);
  }

  .line-input::placeholder {
    color: var(--ink-3);
  }

  .line-input:focus {
    border-color: var(--arc);
  }

  .voices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 26px;
  }

  .voice {
    padding: 4px 0;
    border-bottom: 1px solid transparent;
    font-size: 19px;
    color: var(--ink-3);
    cursor: pointer;
  }

  .voice:has(input:checked) {
    border-bottom-color: var(--arc);
    color: var(--ink);
  }

  .voice:has(input:focus-visible) {
    outline: 1px solid var(--arc);
    outline-offset: 4px;
  }

  .take {
    margin: 44px 0 0;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .data-note {
    margin: 6px 0 20px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 14px 26px;
    align-items: center;
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  button.quiet {
    font-size: 19px;
    color: var(--ink-2);
  }

  .chats {
    display: flex;
    flex-wrap: wrap;
    gap: 22px;
    font-size: 17px;
    color: var(--ink-2);
  }

  .chats a {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }

  .copied {
    min-height: 24px;
    margin: 14px 0 0;
    font-size: 16px;
    font-style: italic;
    color: var(--arc-soft);
  }

  .manual {
    width: 100%;
    max-width: 62ch;
    min-height: 160px;
    margin-top: 10px;
    padding: 8px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    background: transparent;
    font: 380 14px/1.5 var(--face);
    color: var(--ink-2);
  }

  @media (max-width: 859.98px) {
    .ticks {
      grid-template-columns: 1fr;
    }
  }
</style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Menu.browser.test.ts`
Expected: PASS: 11 tests in Chromium and WebKit. (22 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte
git commit -m "feat(web): the reading menu, and the prompt taken to a chat" -m "Up to three questions, one of the visitor's own and a voice; a parent's line in child mode, a rough time's, a returning reader's; Copy prompt as the one Ember, the prompt by hand when the browser won't copy, and the three chat apps." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 8: Paste-back

Bring the reading back (spec §3.4): a box that checks the paste here and sends nothing. With several prompts waiting it asks which one the reading answers, newest first, or none of them; with one it answers that one. Checked, it shows the summary ("38 citations · 37 in your chart · 1 not found") and the first page with its marks, then Keep it, the page's one Ember while it waits, and Paste again. A change to the paste drops the check.

**Files:**
- Create: `apps/web/src/components/reading/PasteBack.svelte`
- Test: `apps/web/src/components/reading/PasteBack.browser.test.ts`

**Interfaces:**
- Consumes: `bookOf` (Task 2); `CheckedPaste`, `citationSummary`, `readingLine` (Task 3); `Prose` (Task 5).
- Produces: `PasteBack.svelte` (`waiting`, `check`, `place`, `href`, `onkeep`, `onchecked`).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/PasteBack.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { parseReading } from '../../lib/reading/markdown';
import type { ReadingRecord } from '../../lib/reading/record';
import { type CheckedPaste, checkPaste } from '../../lib/reading/session';
import { readingOf } from '../../lib/reading/testing';
import PasteBack from './PasteBack.svelte';

const IDS = new Set(['hd:type:manifestor']);
const READING = 'You begin ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧ ⟦??⟧.';
const waitingAt = (createdAt: string, ticks: ReadingRecord['request']) =>
  readingOf({ profileId: 'p', state: 'waiting', keptAt: null, text: '', createdAt, request: ticks });

function checker(): (text: string, answering: ReadingRecord | null) => CheckedPaste {
  return (text) => {
    const result = checkPaste(text, IDS);
    return result.ok ? { ...result, blocks: parseReading(text, IDS), facts: new Map() } : result;
  };
}

async function open(waiting: ReadingRecord[] = []) {
  const calls = { check: vi.fn(checker()), keep: vi.fn(async () => {}), checked: vi.fn() };
  const rendered = await render(PasteBack, {
    waiting,
    check: calls.check,
    place: () => 'link' as const,
    href: (id: string) => id,
    onkeep: calls.keep,
    onchecked: calls.checked,
  });
  return { ...rendered, calls };
}

const paste = (text: string) => page.getByRole('textbox', { name: 'The reading, pasted' }).fill(text);
const checkIt = () => page.getByRole('button', { name: 'Check it' }).click();

describe('bringing the reading back', () => {
  it("checks a paste against today's chart when no prompt waits, and says what it found", async () => {
    // #given no waiting prompt
    const { calls } = await open();
    // #when a reading is pasted and checked
    await paste(READING);
    await checkIt();
    // #then it is checked against the chart as it is now, and the summary counts each kind of tag
    expect(calls.check).toHaveBeenCalledWith(READING, null);
    await expect
      .element(page.getByRole('status'))
      .toMatchTextContent('3 citations · 1 in your chart · 1 not found · 1 not readable');
    await expect.element(page.getByText('not in your chart', { exact: true })).toBeVisible();
    expect(calls.checked).toHaveBeenLastCalledWith(true);
  });

  it('answers the one waiting prompt without asking', async () => {
    const prompt = waitingAt('2026-12-18T09:00:00.000Z', {
      ticks: ['gifts'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    const { calls } = await open([prompt]);
    expect(page.getByRole('group', { name: 'Which prompt does it answer?' }).elements()).toHaveLength(0);
    await paste(READING);
    await checkIt();
    expect(calls.check).toHaveBeenCalledWith(READING, prompt);
  });

  it('asks which prompt it answers when several wait, newest first, or none of them', async () => {
    // #given two waiting prompts, newest first
    const newer = waitingAt('2026-12-18T09:00:00.000Z', {
      ticks: ['gifts'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    const older = waitingAt('2026-12-17T09:00:00.000Z', {
      ticks: ['love'],
      voice: 'poetic',
      question: '',
      child: false,
    });
    const { calls } = await open([newer, older]);
    // #then the newest is chosen first
    await expect.element(page.getByRole('radio', { name: /^gentle · your gifts/ })).toBeChecked();
    // #when none of them is chosen, the paste is checked against the chart as it is now
    await page.getByRole('radio', { name: 'None of these' }).click();
    await paste(READING);
    await checkIt();
    expect(calls.check).toHaveBeenLastCalledWith(READING, null);
  });

  it('asks for words when nothing was pasted, and refuses one far too long', async () => {
    await open();
    await checkIt();
    await expect.element(page.getByRole('alert')).toMatchTextContent('Paste the reading first.');
    await paste('x'.repeat(200_001));
    await checkIt();
    await expect.element(page.getByRole('alert')).toMatchTextContent(/longer than any reading yuhd keeps/);
  });

  it('keeps the checked reading, as the answer to its prompt', async () => {
    const prompt = waitingAt('2026-12-18T09:00:00.000Z', {
      ticks: ['gifts'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    const { calls } = await open([prompt]);
    await paste(READING);
    await checkIt();
    await page.getByRole('button', { name: 'Keep it' }).click();
    expect(calls.keep).toHaveBeenCalledWith(READING, prompt);
    await expect.element(page.getByRole('textbox', { name: 'The reading, pasted' })).toHaveValue('');
    expect(calls.checked).toHaveBeenLastCalledWith(false);
  });

  it('drops a check once the paste changes, until it is checked again', async () => {
    await open();
    await paste(READING);
    await checkIt();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    await paste(`${READING} More.`);
    expect(page.getByRole('button', { name: 'Keep it' }).elements()).toHaveLength(0);
  });

  it('pastes again from a clean box', async () => {
    await open();
    await paste(READING);
    await checkIt();
    await page.getByRole('button', { name: 'Paste again' }).click();
    await expect.element(page.getByRole('textbox', { name: 'The reading, pasted' })).toHaveValue('');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/PasteBack.browser.test.ts`
Expected: FAIL: "Failed to resolve import \"./PasteBack.svelte\"".

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/PasteBack.svelte`:

```svelte
<script lang="ts">
import { bookOf } from '../../lib/reading/book';
import type { Place } from '../../lib/reading/notes';
import type { ReadingRecord } from '../../lib/reading/record';
import { type CheckedPaste, citationSummary, readingLine } from '../../lib/reading/session';
import Prose from './Prose.svelte';

/**
 * Bring the reading back (spec §3.4): paste it, choose the prompt it answers when several wait, check it here, then
 * keep it. Nothing is sent anywhere. Keep it is the page's one Ember while a checked reading waits.
 */
type Props = {
  /** The profile's waiting prompts, newest first. */
  waiting: readonly ReadingRecord[];
  /** Checks a paste against what the prompt it answers was made from; null: the chart and year as they are now. */
  check: (text: string, answering: ReadingRecord | null) => CheckedPaste;
  place: (id: string) => Place;
  href: (id: string) => string;
  onkeep: (text: string, answering: ReadingRecord | null) => Promise<void>;
  /** Whether a checked reading now waits to be kept. */
  onchecked?: (waiting: boolean) => void;
};
let { waiting, check, place, href, onkeep, onchecked = () => {} }: Props = $props();
const uid = $props.id();
const NONE = 'none';

let text = $state('');
let chosen = $state<string | null>(null);
let checked = $state.raw<CheckedPaste | null>(null);
let keeping = $state(false);

/** The newest waiting prompt answers the reading unless the visitor picks another, or none. */
const answeringId = $derived(chosen ?? waiting[0]?.id ?? NONE);
const answering = $derived(waiting.find((w) => w.id === answeringId) ?? null);
const summary = $derived(checked?.ok ? citationSummary(checked.count) : null);
const preview = $derived(checked?.ok ? (bookOf(checked.blocks).pages[0]?.blocks ?? []) : []);

const copiedAt = (record: ReadingRecord): string =>
  new Date(record.createdAt).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });

function checkIt(): void {
  checked = check(text, answering);
  onchecked(checked.ok);
}

function changed(): void {
  if (!checked) return;
  checked = null;
  onchecked(false);
}

async function keep(): Promise<void> {
  keeping = true;
  try {
    await onkeep(text, answering);
    text = '';
    checked = null;
    onchecked(false);
  } finally {
    keeping = false;
  }
}

function again(): void {
  text = '';
  changed();
}
</script>

<section class="take" aria-labelledby="{uid}-back">
  <p class="label" id="{uid}-back">Bring the reading back</p>
  <p class="data-note">It is checked here, against your chart. Nothing is sent anywhere.</p>
  {#if waiting.length > 1}
    <fieldset class="which">
      <legend>Which prompt does it answer?</legend>
      {#each waiting as record (record.id)}
        {@const line = readingLine(record)}
        <label
          ><input
            type="radio"
            name="{uid}-which"
            value={record.id}
            checked={answeringId === record.id}
            onchange={() => {
              chosen = record.id;
              changed();
            }}
          />{line.what}<span>, copied {copiedAt(record)}</span></label
        >
      {/each}
      <label
        ><input
          type="radio"
          name="{uid}-which"
          value={NONE}
          checked={answeringId === NONE}
          onchange={() => {
            chosen = NONE;
            changed();
          }}
        />None of these</label
      >
    </fieldset>
  {/if}
  <textarea
    class="paste"
    aria-label="The reading, pasted"
    placeholder="Paste the reading here to check it and keep it."
    bind:value={text}
    oninput={changed}
  ></textarea>
  <p class="check"><button type="button" class="quiet" onclick={checkIt}>Check it</button></p>
  {#if checked && !checked.ok}
    <p class="problem" role="alert">{checked.problem}</p>
  {:else if checked?.ok && summary}
    <div class="checked">
      <p class="summary" role="status">
        {summary.total} · <b>{summary.found}</b>{#if summary.missing}{' · '}<em>{summary.missing}</em>{/if}{#if summary.unreadable}{' · '}<em
            >{summary.unreadable}</em
          >{/if}
      </p>
      <Prose blocks={preview} facts={checked.facts} {place} {href} />
      <div class="actions">
        <button type="button" class="go" disabled={keeping} onclick={() => void keep()}>Keep it</button>
        <button type="button" class="quiet" onclick={again}>Paste again</button>
      </div>
    </div>
  {/if}
</section>

<style>
  .take {
    margin: 44px 0 0;
    padding-top: 22px;
    border-top: 1px solid rgb(241 234 217 / 0.1);
  }

  .label,
  legend {
    margin: 0;
    padding: 0;
    font: 600 15px/1.3 var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .data-note {
    margin: 6px 0 20px;
    font-size: 16px;
    font-style: italic;
    color: var(--ink-3);
  }

  .which {
    display: grid;
    gap: 6px;
    margin: 0 0 22px;
    padding: 0;
    border: 0;
  }

  .which legend {
    margin-bottom: 8px;
  }

  .which label {
    display: flex;
    gap: 10px;
    align-items: baseline;
    font-size: 17px;
    color: var(--ink-2);
    cursor: pointer;
  }

  .which span {
    font-style: italic;
    color: var(--ink-3);
  }

  .which input {
    accent-color: var(--arc);
  }

  .paste {
    width: 100%;
    max-width: 62ch;
    min-height: 132px;
    padding: 8px 0;
    border: 0;
    border-bottom: 1px solid var(--ink-3);
    outline: none;
    background: transparent;
    font: 380 16px/1.55 var(--face);
    color: var(--ink-2);
    caret-color: var(--arc);
    resize: vertical;
  }

  .paste:focus {
    border-color: var(--arc);
  }

  .check {
    margin: 12px 0 0;
  }

  .quiet {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: 19px;
    color: var(--ink-2);
    text-decoration: underline;
    text-decoration-color: var(--ink-4);
    text-decoration-thickness: 1px;
    text-underline-offset: 0.22em;
    cursor: pointer;
  }

  .quiet:hover {
    text-decoration-color: var(--arc);
  }

  .problem {
    margin: 14px 0 0;
    font-size: 16px;
    font-style: italic;
    color: var(--error);
  }

  .checked {
    margin-top: 26px;
  }

  .summary {
    margin: 18px 0;
    font: 520 14px/1.4 var(--face-caps);
    letter-spacing: 0.12em;
    text-transform: lowercase;
    color: var(--ink-2);
  }

  .summary b {
    font-weight: 600;
    color: var(--arc);
  }

  .summary em {
    font-style: normal;
    color: var(--error);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 14px 26px;
    align-items: center;
  }
</style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/PasteBack.browser.test.ts`
Expected: PASS: 7 tests in Chromium and WebKit. (14 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/components/reading/PasteBack.browser.test.ts apps/web/src/components/reading/PasteBack.svelte && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/PasteBack.browser.test.ts apps/web/src/components/reading/PasteBack.svelte
git commit -m "feat(web): a pasted reading is checked here, then kept" -m "The prompt it answers is chosen when several wait; the summary counts found, missing and unreadable tags, the first page shows them, and Keep it is the one Ember while a checked reading waits." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 9: The keepsake

The printed keepsake (spec §3.6, the comps' decision 8): ink on white, the title, the birth and the day it was kept, every page in order with each mark a small numbered mark (marks on the same rows share a number), and "What it rests on" listing every note by tradition, tags not in the chart in rust, with the colophon. It is hidden on screen; under print it is all that prints, because the page's screen parts sit in `.reading-screen`. The cover's constellation is plan 1c's.

**Files:**
- Create: `apps/web/src/components/reading/Keepsake.svelte`
- Test: `apps/web/src/components/reading/Keepsake.browser.test.ts`

**Interfaces:**
- Consumes: `BookPage` (Task 2); `gather`, `Mark` type (Task 2); `PromptFact`, `TRADITION_NAMES` (Task 1); `Mark.svelte` (Task 5).
- Produces: `Keepsake.svelte` (`title`, `cover`, `kept`, `pages`, `facts`, `colophon`); the print rules hiding `.reading-screen`, `.foot` and `.skip`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Keepsake.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { bookOf } from '../../lib/reading/book';
import { parseReading } from '../../lib/reading/markdown';
import type { PromptFact } from '../../lib/reading/notes';
import Keepsake from './Keepsake.svelte';

const IDS = new Set(['hd:type:manifestor', 'jy:moon:house:9', 'jy:moon:dignity:exalted']);
const FACTS = new Map<string, readonly PromptFact[]>([
  ['hd:type:manifestor', [{ line: 1, section: 'Human Design', fact: 'Type: Manifestor', detail: null }]],
  ['jy:moon:house:9', [{ line: 2, section: 'Jyotish', fact: 'Moon: Taurus 27° (house 9 · exalted)', detail: null }]],
  [
    'jy:moon:dignity:exalted',
    [{ line: 2, section: 'Jyotish', fact: 'Moon: Taurus 27° (house 9 · exalted)', detail: null }],
  ],
]);
const TEXT = [
  '# The one who starts',
  '## The core',
  'You begin ⟦hd:type:manifestor⟧. Your Moon is steady ⟦jy:moon:house:9⟧.',
  '## Your gifts',
  'Still you begin ⟦hd:type:manifestor⟧, exalted ⟦jy:moon:dignity:exalted⟧, and wrong ⟦hd:type:generator⟧.',
].join('\n\n');

async function print() {
  const { title, pages } = bookOf(parseReading(TEXT, IDS));
  return await render(Keepsake, {
    title: title ?? '',
    cover: "A reading of Tokyo test's birth moment, December 30, 1990 in Tokyo, Japan",
    kept: 'Kept December 18, 2026',
    pages,
    facts: FACTS,
    colophon: "Written in a chat from yuhd's prompt, version 1.",
  });
}

describe('the printed keepsake', () => {
  it('opens with the title, the birth and the day it was kept, then every page in order', async () => {
    const { container } = await print();
    const text = (selector: string) => [...container.querySelectorAll(selector)].map((n) => n.textContent?.trim());
    expect([text('h1'), text('.cover p'), text('h2')]).toEqual([
      ['The one who starts'],
      ["A reading of Tokyo test's birth moment, December 30, 1990 in Tokyo, Japan", 'Kept December 18, 2026'],
      ['The core', 'Your gifts', 'What it rests on'],
    ]);
  });

  it('numbers each mark in reading order, and marks resting on the same rows share a number', async () => {
    // #given two marks on the type and two on the Moon's one row, and a tag not in the chart
    const { container } = await print();
    // #when it prints
    // #then the type is 1 both times, the Moon's row 2 both times, and the stray tag 3
    expect([...container.querySelectorAll('sup')].map((sup) => sup.textContent)).toEqual(['1', '2', '1', '2', '3']);
  });

  it('lists what every number rests on, by tradition, and the tags not in the chart as such', async () => {
    const { container } = await print();
    expect(
      [...container.querySelectorAll('.notes li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      'Human Design · Type: Manifestor',
      'Jyotish · Moon: Taurus 27° (house 9 · exalted)',
      '⟦hd:type:generator⟧ is not in the chart',
    ]);
  });

  it('ends with how it was made', async () => {
    const { container } = await print();
    expect(container.querySelector('.colophon')?.textContent).toBe(
      "Written in a chat from yuhd's prompt, version 1. yuhd.com",
    );
  });

  it('stays off the screen', async () => {
    const { container } = await print();
    const keepsake = container.querySelector('.keepsake');
    expect(keepsake && getComputedStyle(keepsake).display).toBe('none');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Keepsake.browser.test.ts`
Expected: FAIL: "Failed to resolve import \"./Keepsake.svelte\"".

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Keepsake.svelte`:

```svelte
<script lang="ts">
import type { BookPage } from '../../lib/reading/book';
import { type Gathered, gather, type Mark as MarkNode } from '../../lib/reading/gather';
import type { Inline } from '../../lib/reading/markdown';
import { type PromptFact, TRADITION_NAMES } from '../../lib/reading/notes';
import Mark from './Mark.svelte';

/**
 * The printed keepsake (spec §3.6, the comps' decision 8): ink on white, the title and the birth, every page in order,
 * each mark a small numbered mark, and "What it rests on" listing every note. Hidden on screen; when the page prints,
 * it is all that prints.
 */
type Props = {
  title: string;
  /** "A reading of Tokyo test's birth moment, December 30, 1990 in Tokyo, Japan". */
  cover: string;
  kept: string;
  pages: readonly BookPage[];
  facts: ReadonlyMap<string, readonly PromptFact[]>;
  colophon: string;
};
let { title, cover, kept, pages, facts, colophon }: Props = $props();

type Run = Gathered[];
type Part =
  | { kind: 'text'; tag: 'p' | 'blockquote' | 'h3'; run: Run }
  | { kind: 'list'; ordered: boolean; items: Run[] }
  | { kind: 'rule' };

const rowOf = (id: string): string => {
  const line = facts.get(id)?.[0]?.line;
  return line === undefined ? id : `line:${line}`;
};

/** Every page drawn once, with each mark numbered in reading order: marks naming the same rows share a number. */
const printed = $derived.by(() => {
  const numberOf = new Map<MarkNode, number>();
  const notes: { n: number; mark: MarkNode }[] = [];
  const byKey = new Map<string, number>();
  const visit = (nodes: readonly Gathered[]): void => {
    for (const node of nodes) {
      if (node.kind === 'text') continue;
      if (node.kind !== 'mark') {
        visit(node.children);
        continue;
      }
      const key = node.status === 'found' ? node.ids.map(rowOf).join('|') : `${node.status}:${node.raw}`;
      let n = byKey.get(key);
      if (n === undefined) {
        n = byKey.size + 1;
        byKey.set(key, n);
        notes.push({ n, mark: node });
      }
      numberOf.set(node, n);
    }
  };
  const run = (inline: readonly Inline[]): Run => {
    const gathered = gather(inline, rowOf);
    visit(gathered);
    return gathered;
  };
  const sections = pages.map((page) => ({
    title: page.title,
    parts: page.blocks.map((block): Part => {
      if (block.kind === 'rule') return block;
      if (block.kind === 'list') return { kind: 'list', ordered: block.ordered, items: block.items.map(run) };
      const tag = block.kind === 'quote' ? 'blockquote' : block.kind === 'heading' ? 'h3' : 'p';
      return { kind: 'text', tag, run: run(block.children) };
    }),
  }));
  return { sections, notes, numberOf };
});

const factsOf = (mark: MarkNode): string => mark.ids.map((id) => facts.get(id)?.[0]?.fact ?? id).join('; ');
</script>

{#snippet inline(nodes: Gathered[])}{#each nodes as node, i (i)}{#if node.kind === 'text'}{node.text}{:else if node.kind === 'strong'}<strong>{@render inline(node.children)}</strong>{:else if node.kind === 'em'}<em>{@render inline(node.children)}</em>{:else}<sup class:miss={node.status !== 'found'}><Mark tradition={node.tradition} size={7} />{printed.numberOf.get(node)}</sup>{/if}{/each}{/snippet}

<section class="keepsake" aria-label="The printed keepsake">
  <div class="cover">
    <h1>{title}</h1>
    <p>{cover}</p>
    <p>{kept}</p>
  </div>
  {#each printed.sections as section, s (s)}
    <section class="section">
      {#if section.title}<h2>{section.title}</h2>{/if}
      {#each section.parts as part, b (b)}
        {#if part.kind === 'rule'}
          <hr />
        {:else if part.kind === 'list'}
          <svelte:element this={part.ordered ? 'ol' : 'ul'}>
            {#each part.items as item, i (i)}<li>{@render inline(item)}</li>{/each}
          </svelte:element>
        {:else}
          <svelte:element this={part.tag}>{@render inline(part.run)}</svelte:element>
        {/if}
      {/each}
    </section>
  {/each}
  <section class="notes">
    <h2>What it rests on</h2>
    <ol>
      {#each printed.notes as { n, mark } (n)}
        <li class:miss={mark.status !== 'found'}>
          <Mark tradition={mark.tradition} size={9} />
          {#if mark.status === 'found' && mark.tradition}
            {TRADITION_NAMES[mark.tradition]} · {factsOf(mark)}
          {:else if mark.status === 'not-in-chart'}
            ⟦{mark.raw}⟧ is not in the chart
          {:else}
            ⟦{mark.raw}⟧ is not a citation yuhd can read
          {/if}
        </li>
      {/each}
    </ol>
    <p class="colophon">{colophon} yuhd.com</p>
  </section>
</section>

<style>
  .keepsake {
    display: none;
    --mark-fill: #8a6a3a;
  }

  @media print {
    @page {
      margin: 22mm 20mm;
    }

    :global(html),
    :global(body) {
      background: #fff;
      color: #1b1b1f;
    }

    /* Only the keepsake prints: the page around it, the menu and the notes stay on screen. */
    :global(.reading-screen),
    :global(.foot),
    :global(.skip) {
      display: none !important;
    }

    .keepsake {
      display: block;
      font: 380 11.5pt/1.55 var(--face);
      color: #1b1b1f;
    }
  }

  .cover {
    padding: 40px 0 90px;
    text-align: center;
    break-after: page;
  }

  h1 {
    margin: 0 0 12px;
    font-size: 40px;
    font-weight: 300;
    letter-spacing: -0.01em;
    line-height: 1.05;
  }

  .cover p {
    margin: 0;
    font-style: italic;
    color: #4a4740;
  }

  h2 {
    margin: 28px 0 10px;
    font: 600 11pt var(--face-caps);
    letter-spacing: 0.16em;
    text-transform: lowercase;
    color: #4a4740;
  }

  .section {
    margin: 0 0 26px;
  }

  .section :is(p, li, blockquote) {
    margin: 0 0 12px;
  }

  sup {
    margin-left: 1px;
    font-size: 0.66em;
    color: #8a6a3a;
    white-space: nowrap;
  }

  sup :global(.mk) {
    margin-right: 1px;
  }

  .miss {
    --mark-fill: none;
    --mark-stroke: #9a4a1c;
    color: #9a4a1c;
  }

  .notes {
    break-before: page;
  }

  .notes ol {
    margin: 0;
    padding-left: 22px;
    font-size: 0.92em;
    color: #2e2c28;
  }

  .notes li {
    margin: 0 0 4px;
  }

  .notes li.miss {
    font-style: italic;
  }

  .notes li :global(.mk) {
    margin-right: 6px;
  }

  .colophon {
    margin-top: 30px;
    padding-top: 12px;
    border-top: 1px solid #d8d4cb;
    font-size: 0.9em;
    font-style: italic;
    color: #5d5a52;
  }
</style>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/Keepsake.browser.test.ts`
Expected: PASS: 5 tests in Chromium and WebKit. (10 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/components/reading/Keepsake.browser.test.ts apps/web/src/components/reading/Keepsake.svelte && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/Keepsake.browser.test.ts apps/web/src/components/reading/Keepsake.svelte
git commit -m "feat(web): a reading prints as a keepsake in ink" -m "The title, the birth and the day kept, every page with numbered marks, and what each number rests on; nothing else prints." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 10: Rebuilding an imported reading's IDs

Nothing in a `.yuhd` file is trusted (spec §6.2): an imported reading arrives with no IDs, and the page rebuilds them from the reading's own birth, conventions and moment with the engine as it is now. An engine error passes to the page, which then draws the reading's tags as unchecked (plan 1a's minor 9: the rebuild must survive the engine throwing).

**Files:**
- Create: `apps/web/src/lib/reading/rebuild.ts`
- Test: `apps/web/src/lib/reading/rebuild.test.ts`

**Interfaces:**
- Consumes: `computeEnvelope` (`lib/chart/chart-session.ts`), `EngineHandle`; `readingIds` (plan 1a); `fakeEngine` in the test.
- Produces: `rebuildIds(engine, reading): Promise<string[] | null>`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/rebuild.test.ts`:

```ts
import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it } from 'vitest';
import { EXACT, fakeEngine, TIMING } from '../chart/testing.ts';
import { readingIds } from './citations.ts';
import { rebuildIds } from './rebuild.ts';
import { readingOf } from './testing.ts';

describe('rebuildIds', () => {
  it("rebuilds an imported reading's IDs from its own birth, conventions and moment", async () => {
    // #given a reading imported with its conventions and the moment its year was taken
    const engine = fakeEngine();
    const reading = readingOf({
      profileId: 'p',
      ids: null,
      conventions: { jyotish: { ayanamsa: 'raman' } },
      asOfUtc: '2026-06-01T08:00:00.000Z',
    });
    // #when its IDs are rebuilt
    const ids = await rebuildIds(engine, reading);
    // #then the engine charted it with those conventions, as of that moment, and the IDs are the chart's and year's
    expect([engine.calls.chart, engine.calls.timing, ids]).toEqual([
      [{ jyotish: { ayanamsa: 'raman' } }],
      ['2026-06-01T08:00:00.000Z'],
      readingIds(
        {
          ...EXACT,
          conventions: { ...EXACT.conventions, jyotish: { ...EXACT.conventions.jyotish, ayanamsa: 'raman' } },
        },
        TIMING,
      ),
    ]);
  });

  it("passes on an engine error, for the page to leave the reading's tags unchecked", async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('invalid-input', 'no such moment'));
    await expect(rebuildIds(engine, readingOf({ profileId: 'p', ids: null }))).rejects.toThrow(EngineError);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/rebuild.test.ts`
Expected: FAIL: "Cannot find module './rebuild.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/rebuild.ts`:

```ts
import { computeEnvelope } from '../chart/chart-session.ts';
import type { EngineHandle } from '../engine/engine-store.ts';
import { readingIds } from './citations.ts';
import type { ReadingRecord } from './record.ts';

/**
 * An imported reading's IDs, rebuilt from its own birth, conventions and moment with the engine as it is now (spec
 * §6.2): nothing in a file is trusted. Null when the engine answered for a newer request; an engine error is thrown.
 */
export async function rebuildIds(engine: EngineHandle, reading: ReadingRecord): Promise<string[] | null> {
  const envelope = await computeEnvelope(engine, reading.input, reading.conventions);
  if (!envelope) return null;
  const year = await engine.run((client) => client.timing(envelope, reading.asOfUtc));
  return year.status === 'ok' ? readingIds(envelope, year.value) : null;
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/rebuild.test.ts`
Expected: PASS: 2 tests. (2 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/src/lib/reading/rebuild.test.ts apps/web/src/lib/reading/rebuild.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/rebuild.test.ts apps/web/src/lib/reading/rebuild.ts
git commit -m "feat(web): an imported reading's IDs are rebuilt on this device" -m "From its own birth, conventions and moment, with the engine as it is now; an engine error passes to the page, which leaves the tags unchecked." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 11: The page

`/reading#<profile-id>` (spec §2.1 and §3), wiring Tasks 1 to 10. It opens the profile and works out its charts and the year with the engine; the latest kept reading leads, unless a copied prompt is newer (the visitor is back to paste) or there is none, when the menu does. Copy keeps the prompt waiting; Keep it saves the reading as its prompt's answer and opens it with the note about keeping a copy. A note's facts come from the reading's own prompt, then from today's chart for any it lacks. Imported readings get their IDs rebuilt. Keeping or deleting a reading tells other tabs as `profiles-changed`, the message `/chart` and `/profiles` already handle (they treat any other message as "forgotten"). The Worker's retired `/reading` gives way to the page, with what was under it still gone, and the service worker precaches it.

**Files:**
- Create: `apps/web/src/components/reading/ReadingPage.svelte`
- Create: `apps/web/src/pages/reading.astro`
- Modify: `apps/web/scripts/precache.ts`
- Modify: `apps/web/worker/routes.ts`
- Test: `apps/web/scripts/precache.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/worker/index.test.ts`

**Interfaces:**
- Consumes: Everything above; `openChart`, `timingNow`, `EngineFailure`, `announce`, `onProfilesChange`, `MARK_PATHS`.
- Produces: `src/pages/reading.astro`; `ReadingPage.svelte` (`openStore`, `engine`, `engineVersion`, `now`, `still`, `hash`, `afterLoad`, `copyText`, `printPage`, `navigate`, `timeZone`); the `'/reading/*'` route form; `/reading` precached.

- [ ] **Step 1: Write the failing tests**

`apps/web/scripts/precache.test.ts` (apply this change):

```diff
diff --git a/apps/web/scripts/precache.test.ts b/apps/web/scripts/precache.test.ts
index 893387d..95ee0a9 100644
--- a/apps/web/scripts/precache.test.ts
+++ b/apps/web/scripts/precache.test.ts
@@ -7,6 +7,7 @@ describe('precacheList', () => {
       'index.html',
       'profiles.html',
       'chart.html',
+      'reading.html',
       '404.html',
       'gone.html',
       'engine-check.html',
@@ -27,6 +28,7 @@ describe('precacheList', () => {
       '/',
       '/profiles',
       '/chart',
+      '/reading',
       '/404',
       '/_astro/index.AbC.css',
       '/_astro/home.DeF.js',
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts`:

```ts
import '../../styles/global.css';
import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
  EXACT,
  EXACT_DETAILS,
  type FakeEngine,
  fakeEngine,
  NOW,
  profileOf,
  storeWith,
  TIMING,
  WINDOW,
} from '../../lib/chart/testing';
import { readingIds } from '../../lib/reading/citations';
import type { ReadingRecord } from '../../lib/reading/record';
import { readingOf } from '../../lib/reading/testing';
import { announce } from '../../lib/storage/device';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import ReadingPage from './ReadingPage.svelte';

const IDS = readingIds(EXACT, TIMING);

async function openPage(
  profile: Profile,
  options: { readings?: ReadingRecord[]; engine?: FakeEngine; store?: ProfileStore; hash?: string } = {},
) {
  const store = options.store ?? (await storeWith([profile]));
  for (const reading of options.readings ?? []) await store.putReading(reading);
  const engine = options.engine ?? fakeEngine();
  const copied: string[] = [];
  const printPage = vi.fn();
  const navigate = vi.fn();
  await render(ReadingPage, {
    openStore: async () => store,
    engine,
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => options.hash ?? `#${profile.id}`,
    afterLoad: async () => {},
    copyText: async (text: string) => {
      copied.push(text);
    },
    printPage,
    navigate,
    timeZone: 'UTC',
  });
  return { store, engine, copied, printPage, navigate };
}

const kept = (profile: Profile, title: string, createdAt: string) =>
  readingOf({
    profileId: profile.id,
    createdAt,
    keptAt: createdAt,
    text: `# ${title}\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.`,
    ids: IDS,
  });
const menuHeading = () => page.getByRole('heading', { level: 1, name: 'A new reading' });
const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });

describe('the reading page', () => {
  it('opens on the menu for a profile with no reading, and keeps a copied prompt waiting for its reading', async () => {
    // #given a profile with no reading
    const profile = profileOf(EXACT);
    const { store, copied } = await openPage(profile);
    await expect.element(menuHeading()).toBeVisible();
    // #when a question is chosen and the prompt copied, once the charts are worked out
    await page.getByRole('button', { name: /^Your gifts/ }).click();
    await expect.element(copyButton()).toBeEnabled();
    await copyButton().click();
    // #then the prompt is on the clipboard and waits on the device for its reading
    await expect.element(page.getByText(/^Copied\. Paste it into a chat/)).toBeVisible();
    const [waiting] = await store.readings(profile.id);
    expect([
      copied[0]?.startsWith('# A reading of one birth moment'),
      waiting?.state,
      waiting?.request?.ticks,
      waiting?.prompt,
    ]).toEqual([true, 'waiting', ['gifts'], copied[0]]);
  });

  it('opens on the latest kept reading, and opens an earlier one from the contents', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, {
      readings: [
        kept(profile, 'The older one', '2026-11-02T10:00:00.000Z'),
        kept(profile, 'The newer one', '2026-12-10T10:00:00.000Z'),
      ],
    });
    await expect.element(page.getByRole('heading', { level: 1, name: 'The newer one' })).toBeVisible();
    await page.getByRole('button', { name: /^December 18, 2026/ }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The older one' })).toBeVisible();
  });

  it('opens on the menu when a copied prompt is newer than the latest reading: the visitor is back to paste it', async () => {
    const profile = profileOf(EXACT);
    const waiting = readingOf({
      profileId: profile.id,
      state: 'waiting',
      keptAt: null,
      text: '',
      createdAt: '2026-12-18T09:00:00.000Z',
    });
    await openPage(profile, { readings: [kept(profile, 'The older one', '2026-11-02T10:00:00.000Z'), waiting] });
    await expect.element(menuHeading()).toBeVisible();
  });

  it('keeps a pasted reading as the answer to its prompt, then opens it with a note about keeping a copy', async () => {
    // #given a prompt waiting for its reading
    const profile = profileOf(EXACT);
    const waiting = readingOf({
      profileId: profile.id,
      state: 'waiting',
      keptAt: null,
      text: '',
      ids: IDS,
      createdAt: '2026-12-18T09:00:00.000Z',
    });
    const { store } = await openPage(profile, { readings: [waiting] });
    // #when its reading is pasted, checked and kept
    await page
      .getByRole('textbox', { name: 'The reading, pasted' })
      .fill('# For you\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧.');
    await page.getByRole('button', { name: 'Check it' }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    // #then it opens as a book, says how to keep a copy, and is the waiting prompt's record, kept
    await expect.element(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
    await expect.element(page.getByText(/^Kept on this device\./)).toBeVisible();
    const [record] = await store.readings(profile.id);
    expect([record?.id, record?.state]).toEqual([waiting.id, 'kept']);
  });

  it('links a note to the chart, with its placement lit', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
    await expect.element(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
    // The reading's own prompt names no facts, so the note reads them from the chart as it is now.
    await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
    await expect
      .element(page.getByRole('link', { name: 'See it on the chart' }))
      .toHaveAttribute('href', `/chart#${profile.id}/hd:type:manifestor`);
  });

  it('speaks to a parent when the profile is a child', async () => {
    await openPage(profileOf(EXACT, { details: { ...EXACT_DETAILS, date: '2017-03-01' } }));
    await expect.element(page.getByText(/understanding your child, who is 9\./)).toBeVisible();
  });

  it('says a rough birth time leaves out what depends on it', async () => {
    await openPage(profileOf(WINDOW));
    await expect.element(page.getByText(/^Your birth time is known only roughly/)).toBeVisible();
  });

  it('deletes a reading after asking, then opens the menu', async () => {
    // #given one kept reading
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
    // #when it is deleted from its last page
    await page.getByRole('button', { name: 'Then and now' }).click();
    await page.getByRole('button', { name: 'Delete this reading' }).click();
    await page.getByRole('button', { name: 'Yes, delete this reading' }).click();
    // #then it is gone, and the menu leads
    await expect.element(menuHeading()).toBeVisible();
    expect(await store.readings(profile.id)).toEqual([]);
  });

  it('prints the keepsake from the last page', async () => {
    const profile = profileOf(EXACT);
    const { printPage } = await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
    await page.getByRole('button', { name: 'Then and now' }).click();
    await page.getByRole('button', { name: 'Print the keepsake' }).click();
    expect(printPage).toHaveBeenCalledTimes(1);
  });

  it('says so when there is no profile to read', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { hash: '#00000000-0000-4000-8000-0000000000ff' });
    await expect.element(page.getByRole('heading', { name: "There's no profile here to read." })).toBeVisible();
  });

  it("rebuilds an imported reading's IDs on this device", async () => {
    // #given a reading imported from a file, with no IDs yet
    const profile = profileOf(EXACT);
    const imported = { ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'), ids: null };
    const { store } = await openPage(profile, { readings: [imported] });
    // #when the page opens
    // #then its IDs are rebuilt and kept
    await expect.poll(async () => (await store.readings(profile.id))[0]?.ids?.length ?? 0).toBeGreaterThan(0);
  });

  it('lists a reading another tab keeps', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile);
    await expect.element(menuHeading()).toBeVisible();
    await store.putReading(kept(profile, 'From the other tab', '2026-12-10T10:00:00.000Z'));
    announce({ type: 'profiles-changed' });
    await expect.element(page.getByRole('button', { name: /^December 18, 2026/ })).toBeVisible();
  });

  it('goes home when another tab forgets everything', async () => {
    const { navigate } = await openPage(profileOf(EXACT));
    await expect.element(menuHeading()).toBeVisible();
    announce({ type: 'forgotten' });
    await expect.poll(() => navigate.mock.calls).toEqual([['/#forgotten']]);
  });

  it("says when the charts can't be worked out, and tries again", async () => {
    // #given an engine that fails to start once
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'));
    await openPage(profileOf(EXACT, { envelope: null }), { engine });
    // #then the page says so, and a retry works the charts out
    await expect.element(page.getByText(/couldn't start the chart engine/)).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.element(copyButton()).toBeEnabled();
  });
});
```

`apps/web/worker/index.test.ts` (apply this change):

```diff
diff --git a/apps/web/worker/index.test.ts b/apps/web/worker/index.test.ts
index 44cb12e..d8905e1 100644
--- a/apps/web/worker/index.test.ts
+++ b/apps/web/worker/index.test.ts
@@ -35,8 +35,9 @@ describe('routeFor', () => {
     ['/yogananda', 'gone'],
     ['/yogananda/opengraph-image', 'gone'],
     ['/intake', 'gone'],
-    ['/reading', 'gone'],
     ['/reading/print', 'gone'],
+    ['/reading', 'not-found'],
+    ['/readings', 'not-found'],
     ['/auth/read', 'gone'],
     ['/api/intake/start', 'gone'],
     ['/og-image.png', 'gone'],
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node worker scripts/precache.test.ts --project browser src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: the page unresolved, `/reading` still gone in the Worker's table, and `/reading` missing from the precache list.

- [ ] **Step 3: Write the code**

`apps/web/scripts/precache.ts` (apply this change):

```diff
diff --git a/apps/web/scripts/precache.ts b/apps/web/scripts/precache.ts
index 3b4f377..54a6feb 100644
--- a/apps/web/scripts/precache.ts
+++ b/apps/web/scripts/precache.ts
@@ -2,6 +2,7 @@ const PAGES: Readonly<Record<string, string>> = {
   'index.html': '/',
   'profiles.html': '/profiles',
   'chart.html': '/chart',
+  'reading.html': '/reading',
   '404.html': '/404',
 };
```

`apps/web/src/components/reading/ReadingPage.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { onMount } from 'svelte';
import { chartTarget, litHref } from '../../lib/chart/chart-link';
import { openChart, timingNow } from '../../lib/chart/chart-session';
import { birthDate } from '../../lib/chart/header-text';
import { engineFailureMessage } from '../../lib/engine/engine-messages';
import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
import { bookOf, pageTitles } from '../../lib/reading/book';
import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
import { parseReading } from '../../lib/reading/markdown';
import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, VOICES } from '../../lib/reading/menu';
import { type Place, type PromptFact, placeNow, promptFacts } from '../../lib/reading/notes';
import { buildPrompt } from '../../lib/reading/prompt';
import { rebuildIds } from '../../lib/reading/rebuild';
import type { ReadingRecord } from '../../lib/reading/record';
import {
  answeredRecord,
  type CheckedPaste,
  checkPaste,
  type PromptMade,
  pastedRecord,
  readingLine,
  waitingRecord,
} from '../../lib/reading/session';
import { chapterLine, colophonLine } from '../../lib/reading/then-and-now';
import { announce, onProfilesChange } from '../../lib/storage/device';
import { displayName, openProfileStore, type Profile, type ProfileStore } from '../../lib/storage/profiles';
import EngineFailure from '../chart/EngineFailure.svelte';
import BackMatter from './BackMatter.svelte';
import Contents from './Contents.svelte';
import Keepsake from './Keepsake.svelte';
import Menu from './Menu.svelte';
import PasteBack from './PasteBack.svelte';
import ReadingBook from './ReadingBook.svelte';

/**
 * `/reading#<profile-id>` (spec §3): a profile's readings as a book, a new reading's menu and copy path, and paste-back.
 * The latest kept reading leads; before there is one, or when a copied prompt still waits for its reading, the menu
 * does. Everything is kept on the device; nothing is sent anywhere.
 */
type Props = {
  openStore?: () => Promise<ProfileStore>;
  engine?: EngineHandle;
  engineVersion?: string;
  now?: () => Date;
  still?: boolean;
  hash?: () => string;
  afterLoad?: () => Promise<void>;
  copyText?: (text: string) => Promise<void>;
  printPage?: () => void;
  navigate?: (url: string) => void;
  /** The visitor's time zone: the prompt's dates and today are theirs. */
  timeZone?: string;
};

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
  copyText = (text: string) => navigator.clipboard.writeText(text),
  printPage = () => print(),
  navigate = (url: string) => location.assign(url),
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
}: Props = $props();

const KEPT_NOTE =
  "Kept on this device. This browser may clear what this site keeps if you don't visit for a while (Safari does after 7 days), so print the keepsake or export your profile to keep a copy.";
const STOPPED = 'The chart engine stopped before it worked out your charts. Try again.';

type Status = 'loading' | 'unreadable' | 'missing' | 'computing' | 'ready' | 'failed';
let store = $state.raw<ProfileStore | null>(null);
let profile = $state.raw<Profile | null>(null);
let envelope = $state.raw<ChartEnvelope | null>(null);
let timing = $state.raw<TimingReport | null>(null);
let status = $state<Status>('loading');
let failure = $state('');
let trouble = $state('');
let readings = $state.raw<ReadingRecord[]>([]);
let openId = $state<string | null>(null);
let page = $state(0);
let visited = $state.raw<ReadonlySet<number>>(new Set([0]));
let pasted = $state(false);
let notice = $state<string | null>(null);
let unchecked = $state.raw<ReadonlySet<string>>(new Set());
let book = $state<ReturnType<typeof ReadingBook> | null>(null);
let forgotten = false;

const today = $derived(localDate(now(), timeZone));
const age = $derived(profile ? ageOn(profile.details.date, today) : 0);
const child = $derived(age < CHILD_UNDER);
const ready = $derived(status === 'ready' && envelope !== null && timing !== null);
const here = $derived<ReadonlySet<string>>(envelope && timing ? new Set(readingIds(envelope, timing)) : new Set());
const kept = $derived(readings.filter((r) => r.state === 'kept'));
const waiting = $derived(readings.filter((r) => r.state === 'waiting'));
const open = $derived(kept.find((r) => r.id === openId) ?? null);
/** The chart's facts as a prompt states them, for a reading pasted with no prompt of its own. */
const chartPrompt = $derived(
  envelope && timing && profile
    ? buildPrompt({
        envelope,
        timing,
        request: { ticks: [], voice: 'gentle', question: '', child },
        age,
        today,
        timeZone,
        conventions: profile.conventions,
        returning: false,
      })
    : '',
);
const openIds = $derived(open?.ids ? new Set(open.ids) : null);
const openBook = $derived(open ? bookOf(parseReading(open.text, openIds ?? new Set())) : null);
/** The facts behind a reading's tags: as its own prompt gave them, and as the chart gives them now for any it lacks. */
function factsFor(prompt: string | null): ReadonlyMap<string, readonly PromptFact[]> {
  return new Map([...promptFacts(chartPrompt), ...promptFacts(prompt ?? '')]);
}
const openFacts = $derived(open ? factsFor(open.prompt) : new Map());
const name = $derived(profile ? displayName(profile) : '');
const keptOn = (record: ReadingRecord): string =>
  birthDate(localDate(new Date(record.keptAt ?? record.createdAt), timeZone));

function place(id: string): Place {
  return ready ? placeNow(id, here) : 'link';
}

function href(id: string): string {
  return litHref(profile?.id ?? '', id);
}

function subFor(record: ReadingRecord): string {
  const voice = record.request ? `${VOICES[record.request.voice].label.toLowerCase()} ` : '';
  return `A ${voice}reading of ${name}'s birth moment, kept ${keptOn(record)}.`;
}

function openReading(id: string, note: string | null = null): void {
  openId = id;
  page = 0;
  visited = new Set([0]);
  notice = note;
}

/** The latest kept reading leads, unless a copied prompt is newer: then the visitor is back to paste its reading. */
function startView(list: readonly ReadingRecord[]): void {
  const latest = list.find((r) => r.state === 'kept');
  if (!latest || list[0]?.state === 'waiting') openId = null;
  else openReading(latest.id);
}

async function activeProfile(source: ProfileStore): Promise<Profile | null> {
  const id = await source.setting('activeProfile');
  return id ? ((await source.get(id)) ?? null) : null;
}

async function load(): Promise<void> {
  status = 'loading';
  let source: ProfileStore;
  let found: Profile | null;
  let list: ReadingRecord[] = [];
  try {
    source = store ?? (await openStore());
    store = source;
    const target = chartTarget(hash());
    found = target.kind === 'profile' ? ((await source.get(target.id)) ?? null) : await activeProfile(source);
    if (found) list = await source.readings(found.id);
  } catch (error) {
    console.error('yuhd: the profiles on this device could not be read', error);
    status = 'unreadable';
    return;
  }
  profile = found;
  readings = list;
  if (!found) {
    status = 'missing';
    return;
  }
  startView(list);
  await compute(found, source);
}

async function compute(found: Profile, source: ProfileStore): Promise<void> {
  status = 'computing';
  failure = '';
  try {
    await afterLoad();
    const opened = await openChart(found, { engine, store: source, engineVersion });
    if (!opened) {
      failure = STOPPED;
      status = 'failed';
      return;
    }
    const year = await timingNow(engine, opened.profile.envelope, now());
    if (!year) {
      failure = STOPPED;
      status = 'failed';
      return;
    }
    profile = opened.profile;
    envelope = opened.profile.envelope;
    timing = year;
    status = 'ready';
    void rebuildImported(source, found.id);
  } catch (error) {
    failure = engineFailureMessage(error);
    status = 'failed';
  }
}

function retry(): void {
  engine.reset();
  if (profile && store) void compute(profile, store);
}

/** Readings imported from a file come with no IDs: rebuild each from its own chart and moment (spec §6.2). */
async function rebuildImported(source: ProfileStore, profileId: string): Promise<void> {
  const failed = new Set(unchecked);
  for (const reading of readings.filter((r) => r.state === 'kept' && r.ids === null)) {
    try {
      const ids = await rebuildIds(engine, reading);
      if (ids && !forgotten) await source.putReading({ ...reading, ids });
      else failed.add(reading.id);
    } catch (error) {
      console.warn('yuhd: an imported reading could not be checked', error);
      failed.add(reading.id);
    }
  }
  unchecked = failed;
  if (!forgotten) readings = await source.readings(profileId);
}

/** Keeps a record, tells other tabs, and reads the profile's readings back. */
async function save(record: ReadingRecord): Promise<void> {
  if (forgotten || !store || !profile) return;
  try {
    await store.putReading(record);
    announce({ type: 'profiles-changed' });
    readings = await store.readings(profile.id);
  } catch (error) {
    console.error('yuhd: a reading could not be kept', error);
    trouble = "This browser didn't let the page keep it, so it lasts only until you close this page.";
    readings = [record, ...readings.filter((r) => r.id !== record.id)];
  }
}

function made(): PromptMade | null {
  if (!profile || !envelope || !timing) return null;
  return { profile, envelope, timing, ids: [...here], today, now: now() };
}

async function copy(request: ReadingRequest): Promise<{ copied: boolean; prompt: string }> {
  const from = made();
  if (!from || !profile) return { copied: false, prompt: '' };
  const prompt = buildPrompt({
    envelope: from.envelope,
    timing: from.timing,
    request,
    age,
    today,
    timeZone,
    conventions: profile.conventions,
    returning: kept.length > 0,
  });
  let copied = true;
  try {
    await copyText(prompt);
  } catch {
    copied = false;
  }
  await save(waitingRecord(from, request, prompt));
  return { copied, prompt };
}

function checkFor(text: string, answering: ReadingRecord | null): CheckedPaste {
  const ids = answering?.ids ? new Set(answering.ids) : ready ? here : null;
  if (!ids) return { ok: false, problem: 'Working out your charts first. Try again in a moment.' };
  const result = checkPaste(text, ids);
  if (!result.ok) return result;
  return { ...result, blocks: parseReading(text, ids), facts: factsFor(answering?.prompt ?? null) };
}

/** Keeps a checked paste: as the answer to its prompt, or against today's charts when it answers none. */
async function keep(text: string, answering: ReadingRecord | null): Promise<void> {
  const from = made();
  const record = answering ? answeredRecord(answering, text, now()) : from ? pastedRecord(text, from) : null;
  if (!record) return;
  await save(record);
  openReading(record.id, KEPT_NOTE);
}

async function remove(record: ReadingRecord): Promise<void> {
  if (forgotten || !store || !profile) return;
  try {
    await store.removeReading(record.id);
    announce({ type: 'profiles-changed' });
    readings = await store.readings(profile.id);
  } catch (error) {
    console.error('yuhd: a reading could not be deleted', error);
    trouble = "This browser didn't let the page delete it. Try again.";
    return;
  }
  startView(readings);
}

async function copyOpen(): Promise<boolean> {
  if (!open) return false;
  try {
    await copyText(open.text);
    return true;
  } catch {
    return false;
  }
}

/** Another tab kept or deleted a reading, or changed a profile: read this profile's readings again. */
async function refresh(): Promise<void> {
  if (!store || !profile) return;
  const list = await store.readings(profile.id);
  readings = list;
  if (openId && !list.some((r) => r.id === openId && r.state === 'kept')) startView(list);
}

$effect(() => {
  const at = page;
  if (!visited.has(at)) visited = new Set([...visited, at]);
});

onMount(() => {
  const stop = onProfilesChange((change) => {
    if (forgotten) return;
    if (change.type === 'profiles-changed') {
      void refresh();
      return;
    }
    // Forgetting everything is a promise: this tab goes home, and never writes a reading it held back.
    forgotten = true;
    navigate('/#forgotten');
  });
  void load();
  return stop;
});
</script>

{#snippet back()}
  {#if open}
    <BackMatter
      chapter={envelope ? chapterLine(envelope, open.asOfUtc, now().toISOString(), timeZone) : null}
      colophon={colophonLine(open, open.ids ? countCitations(checkCitations(open.text, new Set(open.ids))) : null)}
      prompt={open.prompt}
      onprint={printPage}
      copyText={copyOpen}
      ondelete={() => remove(open)}
    />
  {/if}
{/snippet}

<a class="skip" href="#reading-page">Skip to the page</a>
<div class="reading-screen">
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
    <p class="running">{name}{name ? ' · ' : ''}{open ? (openBook?.title ?? 'Your reading') : 'a new reading'}</p>
    <nav aria-label="Site">
      {#if profile}<a class="quiet" href={`/chart#${profile.id}`}>Your chart</a>{/if}
      <a class="quiet" href="/profiles">Your profiles</a>
    </nav>
  </header>

  {#if status === 'loading'}
    <p class="working" role="status">Opening your readings…</p>
  {:else if status === 'unreadable' || status === 'missing'}
    <main class="missing" id="reading-page">
      <h1>{status === 'missing' ? "There's no profile here to read." : "This browser didn't let the page read your profiles."}</h1>
      <p>
        {#if status === 'missing'}
          Enter your birth details on <a class="quiet" href="/">the home page</a>, or open one from
          <a class="quiet" href="/profiles">your profiles</a>.
        {:else}
          Try again in a regular window, or allow this site to keep data.
        {/if}
      </p>
    </main>
  {:else}
    <div class="book">
      <Contents
        pages={openBook ? pageTitles(openBook.pages) : []}
        current={page}
        {visited}
        earlier={kept.filter((r) => r.id !== open?.id).map((r) => ({ id: r.id, ...readingLine(r) }))}
        onMenu={!open}
        onturn={(to) => void book?.turn(to)}
        onopen={(id) => openReading(id)}
        onnew={() => (openId = null)}
      />
      <main class="page" id="reading-page" tabindex="-1">
        {#if status === 'failed'}
          <EngineFailure title="Your charts couldn't be worked out." message={failure} keeps={store?.persistent ?? true} onretry={retry} />
        {/if}
        {#if trouble}<p class="trouble" role="alert">{trouble}</p>{/if}
        {#if open && openBook}
          {#key open.id}
            <ReadingBook
              bind:this={book}
              bind:page
              title={openBook.title ?? 'Your reading'}
              sub={subFor(open)}
              notice={open.ids === null && !unchecked.has(open.id) ? "Checking this reading's tags on this device…" : notice}
              pages={openBook.pages}
              last={back}
              facts={openFacts}
              {place}
              {href}
              unchecked={open.ids === null}
              {still}
            />
          {/key}
        {:else}
          <Menu {child} {age} rough={profile ? !profile.input.time.known : false} returning={kept.length > 0} {ready} quiet={pasted} oncopy={copy} />
          <PasteBack {waiting} check={checkFor} {place} {href} onkeep={keep} onchecked={(waits) => (pasted = waits)} />
        {/if}
      </main>
    </div>
  {/if}
</div>

{#if open && openBook && profile}
  <Keepsake
    title={openBook.title ?? 'Your reading'}
    cover={`A reading of ${name}'s birth moment, ${birthDate(profile.details.date)} in ${profile.details.place.label}`}
    kept={`Kept ${keptOn(open)}`}
    pages={openBook.pages}
    facts={openFacts}
    colophon={colophonLine(open, open.ids ? countCitations(checkCitations(open.text, new Set(open.ids))) : null)}
  />
{/if}

<style>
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
    padding: 30px var(--gutter) 0;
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

  .working,
  .missing {
    padding: 96px var(--gutter);
  }

  .working {
    font-style: italic;
    color: var(--ink-3);
  }

  .missing h1 {
    margin: 0 0 16px;
    font-size: clamp(32px, 3.4vw, 48px);
    font-weight: 300;
  }

  .missing p {
    max-width: 56ch;
    color: var(--ink-2);
  }

  .book {
    display: grid;
    grid-template-columns: 220px minmax(0, 660px);
    column-gap: 92px;
    justify-content: center;
    padding: 64px var(--gutter) 96px;
  }

  .page {
    min-width: 0;
    outline: none;
  }

  .trouble {
    margin: 0 0 24px;
    font-style: italic;
    color: var(--error);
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
      padding: 28px var(--gutter) 72px;
    }
  }
</style>
```

`apps/web/src/pages/reading.astro`:

```astro
---
import ReadingPage from '../components/reading/ReadingPage.svelte';
import SiteFooter from '../components/SiteFooter.astro';
import Base from '../layouts/Base.astro';
---

<Base
  title="Your reading · yuhd"
  description="A reading of your birth moment through Human Design, Jyotish and BaZi, made in the chat app you choose and checked in this browser."
  path="/reading"
  noindex
>
  <div class="island">
    <ReadingPage client:only="svelte" />
  </div>
  <SiteFooter />
</Base>
```

`apps/web/worker/routes.ts` (apply this change):

```diff
diff --git a/apps/web/worker/routes.ts b/apps/web/worker/routes.ts
index c65c552..e735843 100644
--- a/apps/web/worker/routes.ts
+++ b/apps/web/worker/routes.ts
@@ -8,8 +8,9 @@ const MOVED: Readonly<Record<string, string>> = {
 };
 
 /**
- * The old site's paths (yuhd-archive routes and its last sitemap, 2026-12-18). An entry ending in "/" covers
- * everything under it; any other entry matches exactly.
+ * The old site's paths (yuhd-archive routes and its last sitemap, 2026-12-18). An entry ending in "/" covers itself
+ * and everything under it, one ending in "/*" only what is under it, and any other entry matches exactly. The old
+ * `/reading` is the new reading page, served as a static file, so only what was under it is gone.
  */
 const GONE: readonly string[] = [
   '/lives',
@@ -20,8 +21,7 @@ const GONE: readonly string[] = [
   '/intake',
   '/confirm',
   '/chat',
-  '/reading',
-  '/reading/',
+  '/reading/*',
   '/login',
   '/privacy',
   '/auth/',
@@ -39,6 +39,9 @@ export function routeFor(pathname: string): Route {
   const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
   const moved = MOVED[path];
   if (moved) return { kind: 'moved', location: moved };
-  const gone = GONE.some((entry) => (entry.endsWith('/') ? `${path}/`.startsWith(entry) : path === entry));
+  const gone = GONE.some((entry) => {
+    if (entry.endsWith('/*')) return path.startsWith(entry.slice(0, -1));
+    return entry.endsWith('/') ? `${path}/`.startsWith(entry) : path === entry;
+  });
   return gone ? { kind: 'gone' } : { kind: 'not-found' };
 }
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node worker scripts/precache.test.ts --project browser src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS: the Worker and precache tests, and 14 page tests in Chromium and WebKit. (59 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/scripts/precache.test.ts apps/web/scripts/precache.ts apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/pages/reading.astro apps/web/worker/index.test.ts apps/web/worker/routes.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/scripts/precache.test.ts apps/web/scripts/precache.ts apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/pages/reading.astro apps/web/worker/index.test.ts apps/web/worker/routes.ts
git commit -m "feat(web): the reading page" -m "/reading opens a profile's latest reading as a book, or the menu when there is none or a copied prompt waits; it keeps prompts and readings on the device, checks notes against the reading's own prompt and today's chart, rebuilds imported readings, and tells other tabs." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 12: End to end

The built site with the real engine, on the desktop and both phones (spec §8.2): copy, then paste back a reading with a found tag, one not in the chart and one that is no ID, keep it, and reload; a note's link lighting `/chart`; a child's menu, entered on the home page; a rough time's line; the keepsake under print media; no CSP violation; axe on `/reading`; and `/reading` kept out of search. WebKit keeps the clipboard closed to a test, so the copy step accepts the by-hand offer there.

**Files:**
- Test: `apps/web/e2e/a11y.spec.ts`, `apps/web/e2e/head.spec.ts`, `apps/web/e2e/helpers.ts`, `apps/web/e2e/reading.spec.ts`

**Interfaces:**
- Consumes: `seedProfile`, `seedRoughProfile`, `enterBirth`, `savedOnDevice`, `cspTest` (`e2e/helpers.ts`); `readingOf` (plan 1a).
- Produces: `seedReading(page, reading)` in `e2e/helpers.ts`; `e2e/reading.spec.ts`.

- [ ] **Step 1: Write the tests**

`apps/web/e2e/a11y.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/a11y.spec.ts b/apps/web/e2e/a11y.spec.ts
index a12ba7f..2cbcdf7 100644
--- a/apps/web/e2e/a11y.spec.ts
+++ b/apps/web/e2e/a11y.spec.ts
@@ -1,6 +1,7 @@
 import AxeBuilder from '@axe-core/playwright';
 import { expect, type Page, test } from '@playwright/test';
-import { ROUGH_ID, SEED_ID, seedProfile, seedRoughProfile, UNCHARTED_SEED_ID } from './helpers';
+import { readingOf } from '../src/lib/reading/testing';
+import { ROUGH_ID, SEED_ID, seedProfile, seedReading, seedRoughProfile, UNCHARTED_SEED_ID } from './helpers';
 
 async function seriousProblems(page: Page): Promise<string[]> {
   const results = await new AxeBuilder({ page }).analyze();
@@ -75,3 +76,26 @@ test('no serious accessibility problems on /chart with the conventions open', as
   await expect(page.getByText('Julian year (365.25 days)')).toBeVisible();
   expect(await seriousProblems(page)).toEqual([]);
 });
+
+test('no serious accessibility problems on /reading, on its menu and on a reading with a note open', async ({
+  page,
+}) => {
+  await seedProfile(page);
+  await seedReading(
+    page,
+    readingOf({
+      profileId: SEED_ID,
+      text: '# For you\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧.',
+      ids: ['hd:type:manifestor'],
+      prompt: null,
+      request: null,
+    }),
+  );
+  await page.goto(`/reading#${SEED_ID}`);
+  await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
+  await expect(page.getByRole('note')).toBeVisible();
+  expect(await seriousProblems(page)).toEqual([]);
+  await page.getByRole('button', { name: 'A new reading' }).click();
+  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled({ timeout: 60_000 });
+  expect(await seriousProblems(page)).toEqual([]);
+});
```

`apps/web/e2e/head.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/head.spec.ts b/apps/web/e2e/head.spec.ts
index 320034a..ae1982f 100644
--- a/apps/web/e2e/head.spec.ts
+++ b/apps/web/e2e/head.spec.ts
@@ -8,7 +8,7 @@ test('the home page names its canonical URL', async ({ page }, info) => {
   await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://yuhd.com/');
 });
 
-for (const path of ['/profiles', '/chart', '/gone', '/no-such-page', '/engine-check']) {
+for (const path of ['/profiles', '/chart', '/reading', '/gone', '/no-such-page', '/engine-check']) {
   test(`${path} is kept out of search and names no canonical URL`, async ({ page }, info) => {
     test.skip(info.project.name !== 'desktop-chromium', SAME_EVERYWHERE);
     await page.goto(path);
```

`apps/web/e2e/helpers.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/helpers.ts b/apps/web/e2e/helpers.ts
index 63decfa..263ea63 100644
--- a/apps/web/e2e/helpers.ts
+++ b/apps/web/e2e/helpers.ts
@@ -76,6 +76,27 @@ export async function seedRoughProfile(page: Page): Promise<void> {
   await page.evaluate(putSeed, roughRecord());
 }
 
+/** Keeps a reading on the device beside the seeded profiles, as /reading keeps one (IndexedDB version 2). */
+export async function seedReading(page: Page, reading: Record<string, unknown>): Promise<void> {
+  await page.evaluate(
+    (record) =>
+      new Promise<void>((resolve, reject) => {
+        const open = indexedDB.open('yuhd', 2);
+        open.onerror = () => reject(open.error);
+        open.onsuccess = () => {
+          const transaction = open.result.transaction('readings', 'readwrite');
+          transaction.objectStore('readings').put(record);
+          transaction.oncomplete = () => {
+            open.result.close();
+            resolve();
+          };
+          transaction.onerror = () => reject(transaction.error);
+        };
+      }),
+    reading,
+  );
+}
+
 /** Where a test's policies send their violation reports; the watch catches them before they leave the browser. */
 const CSP_REPORT = '/__csp-report';
```

`apps/web/e2e/reading.spec.ts`:

```ts
import { expect, type Page, test } from '@playwright/test';
import { readingOf } from '../src/lib/reading/testing';
import {
  cspTest,
  enterBirth,
  ROUGH_ID,
  SEED_ID,
  savedOnDevice,
  seedProfile,
  seedReading,
  seedRoughProfile,
} from './helpers';

const ENGINE = { timeout: 60_000 };
const READING = [
  '# For you',
  '## The core',
  'You begin things ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧, nor this ⟦??⟧.',
].join('\n\n');

/** A kept reading of the seeded Tokyo test chart, checked against the one ID it cites. */
async function seedKept(page: Page): Promise<void> {
  await seedProfile(page);
  await seedReading(
    page,
    readingOf({ profileId: SEED_ID, text: READING, ids: ['hd:type:manifestor'], prompt: null, request: null }),
  );
}

test('copy a prompt, paste the reading back with its tags checked, and keep it', async ({ page, context }, info) => {
  if (info.project.name !== 'phone-webkit') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // #given the seeded profile with no reading
  await seedProfile(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'A new reading' })).toBeVisible();
  // #when a prompt is copied, once the charts are worked out
  await page.getByRole('button', { name: /^Your gifts/ }).click();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  await page.getByRole('button', { name: 'Copy prompt' }).click();
  // #then it is on the clipboard, or offered to copy by hand where the browser keeps the clipboard closed
  await expect(page.getByText(/^Copied\.|^This browser didn't let the page copy\./)).toBeVisible();
  // #when the reading comes back with a found tag, one not in the chart and one that is no ID
  await page.getByRole('textbox', { name: 'The reading, pasted' }).fill(READING);
  await page.getByRole('button', { name: 'Check it' }).click();
  // #then the summary counts each, and keeping it opens it as a book that stays after a reload
  await expect(page.getByText('3 citations · 1 in your chart · 1 not found · 1 not readable')).toBeVisible();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
  await expect(page.getByText('not in your chart', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
});

test("a note's link opens the chart with its placement lit", async ({ page }) => {
  await seedKept(page);
  await page.goto(`/reading#${SEED_ID}`);
  await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
  await page.getByRole('link', { name: 'See it on the chart' }).click();
  await expect(page).toHaveURL(new RegExp(`/chart#${SEED_ID}/hd:type:manifestor$`));
  await expect(page.locator('[data-cited]')).toHaveAttribute('data-fact', 'hd.type', ENGINE);
  await expect(page.locator('[data-cited]')).toBeInViewport();
});

test("a child's reading is written for a parent", async ({ page }) => {
  // #given a birth eight years ago, entered on the home page
  const born = new Date(Date.now() - 8 * 365.25 * 86_400_000).toISOString().slice(0, 10);
  await enterBirth(page, { date: born, time: '09:00', place: 'kyoto', pick: /^Kyoto/, sex: 'female' });
  await page.getByRole('button', { name: 'Looks right' }).click();
  await expect(page.getByText('Kept on this device.')).toBeVisible();
  const { activeProfile } = await savedOnDevice(page);
  // #when its reading page opens
  await page.goto(`/reading#${activeProfile}`);
  // #then the menu speaks to a parent, with the child's questions
  await expect(page.getByText(/understanding your child, who is \d+\./)).toBeVisible();
  await expect(page.getByRole('button', { name: /^How they learn/ })).toBeVisible();
});

test('a rough birth time is named on the menu', async ({ page }) => {
  await seedRoughProfile(page);
  await page.goto(`/reading#${ROUGH_ID}`);
  await expect(page.getByText(/^Your birth time is known only roughly/)).toBeVisible();
});

test('the keepsake is all that prints', async ({ page }) => {
  await seedKept(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.keepsake')).toBeVisible();
  await expect(page.locator('.keepsake h2').last()).toHaveText('What it rests on');
  await expect(page.locator('.reading-screen')).toBeHidden();
});

cspTest('the reading page draws under the real headers with no CSP violation', async ({ page, cspViolations }) => {
  await seedKept(page);
  await page.goto(`/reading#${SEED_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
  await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
  await page.getByRole('button', { name: 'A new reading' }).click();
  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
  expect(cspViolations).toEqual([]);
});
```

- [ ] **Step 2: Run them to see them pass on the built site**

Run: `pnpm --filter @yuhd/web build && cd apps/web && pnpm exec playwright test e2e/reading.spec.ts e2e/head.spec.ts e2e/a11y.spec.ts`
Expected: PASS on desktop-chromium, phone-webkit and phone-chromium.

- [ ] **Step 3: Format, check and commit**

```bash
pnpm exec biome check --write apps/web/e2e/a11y.spec.ts apps/web/e2e/head.spec.ts apps/web/e2e/helpers.ts apps/web/e2e/reading.spec.ts && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/a11y.spec.ts apps/web/e2e/head.spec.ts apps/web/e2e/helpers.ts apps/web/e2e/reading.spec.ts
git commit -m "test(web): the reading page end to end" -m "Copy, paste-back with each kind of tag, keep and reload; the chart lit from a note; child mode, a rough time, the keepsake under print media, the CSP and axe; and /reading kept out of search." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 13: Finish plan 1b

- [ ] **Step 1: Run every gate on the branch**

```bash
pnpm lint
pnpm --filter @yuhd/web check
pnpm --filter @yuhd/web test
pnpm --filter @yuhd/web build && cd apps/web && pnpm exec playwright test && cd ../..
grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
grep -rn "from '@yuhd/engine'" apps/web/src/lib/reading apps/web/src/components/reading | grep -v 'import type'
```

Expected: lint and check clean; every test passes (1,546 and the speed test; 186 e2e, 40 skipped by project); the two greps print nothing.

- [ ] **Step 2: Hand off to plan 1c**

Record in the ledger:
- every ruling made;
- anything parked for plan 1c.

Plan 1c is written next, from the same comps. It covers the sky band across the top and its threads from an open mark to its bodies (parted around words, as `/chart`'s are), the frontispieces (the three traditions' marks as page one's key, the channels, the dashas and luck pillars with "you are here", the year's arc of dated turns, the question, then and now), the braid in the gutter, the constellation beside the contents and on the keepsake's cover, the stardust page turn and the checking stardust with their reduced-motion path, the menu's "what it will read" list with the band lit, the Download (the `.zip` writer, `prompt.md` and the three chart images with their fonts), and the finish: the Reading link in `/chart`'s navigation, Lighthouse for `/reading` with a seeded profile and a kept reading and its CI budgets, PRODUCT.md and the overview updated (spec §1.2), the README, and the design finish review with DESIGN.md documented.
