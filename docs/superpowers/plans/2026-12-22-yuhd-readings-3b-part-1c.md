# yuhd phase 3b, part 1c: the reading page's figures and motion — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The approved comps' drawn figures and motion on `/reading` (the sky band and its threads, a figure from the chart opening each page, the braid, the constellation and the keepsake's cover, the stardust page turn and the checked tags' flight home) and the menu's "what it will read" list.

**Architecture:** As in plan 1b, pure TypeScript in `apps/web/src/lib/reading/` does the thinking, unit-tested in Vitest's node project: where bodies sit on the band (`band.ts`), a thread's path (`threads.ts`), which figure opens each page and what a page's tags light (`frontis.ts`), the figures of time (`time-figures.ts`), the braid (`braid.ts`), the constellation (`constellation.ts`), the dust (`stardust.ts`) and what a question reads (`reads.ts`). Svelte 5 components in `apps/web/src/components/reading/` draw them, tested in Vitest's browser project on Chromium and WebKit, and `ReadingPage.svelte` wires them to the engine (the birth sky, and the sky of a reading's day), the open book and the menu. Every figure is drawn from the chart and the reading's own tags; none is drawn for effect.

**Tech Stack:** Astro 7.5.2, Svelte 5.61.1, TypeScript 6.0.3, Vitest 5.1.2 (node and browser projects), Playwright 1.66.0 with `@axe-core/playwright`, `idb` 8.0.4, the `@yuhd/engine` package (`@yuhd/engine/ids` and the engine client store in the site), Biome. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-21-yuhd-readings-3b-design.md` (binding), with the approved comps in `docs/design/3b-reading/` (README decisions 1 to 9 and its notes for plan 1b, which carry over here) and the surface brief that `.claude/skills/impeccable/scripts/impeccable context --target apps/web/src/pages/reading.astro` prints. This plan covers the comps' figures and motion (decisions 2 to 7 and 9, and decision 8's cover) and the menu's "what it will read" list (decision 7), which plan 1b's rulings 1 and 3 moved here. **Plan 1d** covers the rest of Part 1: the copy path's Download (the `.zip` with `prompt.md` and three chart images), plan 1b's five remaining deferred minors, and step 8, the finish: the Reading link on `/chart`, Lighthouse budgets for `/reading`, PRODUCT.md, the overview and the README, and the design finish review with DESIGN.md. Part 1 ships when plan 1d is done.

**Builds on:** plan 1b, merged and live at `91a765f`: the working `/reading` page (`ReadingPage.svelte`, `ReadingBook.svelte`, `Prose.svelte`, `Menu.svelte`, `PasteBack.svelte`, `Keepsake.svelte`, `Mark.svelte`), `lib/reading/` (`book.ts`, `gather.ts`, `notes.ts`, `session.ts`, `then-and-now.ts`, `rebuild.ts`), and phase 3a's chart page, its geometry (`bodygraph-geometry.ts`, `rasi-geometry.ts`), its Sky Parts (`text-holes.ts`, `threads.ts`), its stardust (`Gather.svelte`, `scripts/sky/stardust.ts`) and the engine client store. The ledger `.superpowers/sdd/2026-12-22-yuhd-readings-3b-part-1b/progress.md` holds 1b's hand-off and its remaining deferred minors.

**Checked before handoff:** every task's code was built in a scratch copy of `main` at `91a765f`, one commit per task, and each task's lint, type check and own tests were run at its commit (the counts are in each task's last run step). On the final tree, which is the same as the eleventh commit's:
- `pnpm lint` clean; `pnpm --filter @yuhd/web check` 0 errors and 0 warnings (849 files);
- `pnpm --filter @yuhd/web test`: 1,721 tests and the speed test; `pnpm --filter @yuhd/engine test`: 1,471 (2 skipped);
- `pnpm --filter @yuhd/web build`, then the full Playwright suite: 204 passed, 42 skipped by project;
- both greps of Task 12 empty;
- the pages rendered at 1,440 px and on an iPhone 13, with the comps' real sample reading (Claude Opus 5.5's "The Deer Who Builds a House", 77 tags), and the printed keepsake under print media. Three things seen there are fixed in the tasks that own them: a turned page's top hidden under the band (Task 1), crowded names on the band and the year's arc (Tasks 1 and 5), and the home page's global `.sky` and `.pillar` rules catching the figures' own classes (Tasks 4 and 8). One more, found by bisecting a phone-WebKit-only failure, is pinned end to end in Task 7.

Not run: Lighthouse, and the design finish review: both are plan 1d's.

**Rulings made while writing this plan** (the maintainer reviews them with it):
1. **Part 1's remaining work is split into plan 1c (the figures, the motion and what it will read) and plan 1d (the Download, the five minors and the finish).** One plan for both would run to about seventeen tasks; plan 1b's thirteen already filled more than a session. Each half can be reviewed and merged on its own, and `/reading` stays unlinked until 1d's finish adds the Reading link.
2. **A page's figure follows the prompt's order of sections (the core, each question, the visitor's own question), not the headings' words**, which a model may reword. A reading pasted with no prompt opens with the key, then the three charts on every page.
3. **The comps drew figures for six pages only** (who you are, the gifts, this chapter, the year ahead, the question, then and now). A page for any other question gets the three charts, lit where its own tags fall: drawn from the chart, as decision 2 asks, without inventing a figure for each of the thirteen.
4. **"You are here" and the year's arc stand at the reading's own moment (`asOfUtc`), not today**: a kept reading shows when it was written, and "Then and now" says what has moved since. The year's turns are the ones the reading's own prompt gave the model (today's, for a reading pasted with no prompt, as plan 1b's ruling 4).
5. **"Then and now" lights the bodies whose moments the reading cites** (its transits, dashas and contacts). The comp lit Jupiter and Saturn by hand.
6. **The sky of a reading's day is asked for only when "Then and now" opens, after the band's birth sky**: the engine answers only the newest request of a kind, so the page queues its two sky requests.
7. **The figures' rasi is the South Indian chart, whatever style the visitor chose on `/chart`.** At this size the sign-fixed cells read at a glance; the Download (plan 1d) draws the visitor's chosen style, as the spec asks of it.
8. **A page turn never waits on its dust.** The comp held the old page for half a second before the swap; here the new page comes in at once, the old page's lines dissolve on a canvas over it, and its figure gathers with 3a's `Gather` (1.1 s).
9. **The menu's eight lines are shared among the chosen questions**, so each shows what it reads, **and child mode lists them too**: the comp left the list out of child mode, and a parent choosing for a child gains from it as much.
10. **The band's names sit centered over or under their points**, taking turns above and below the line when crowded (the comps' notes); the comp set them beside the point, which ran a name over the next body's ring on a phone.
11. **The constellation gets its own column at 1,400 px and wider**, keeping plan 1b's 92 px gap for the braid; narrower it sits under the page, and on a phone after the text.

## Global Constraints

- Node ≥ 26, pnpm 10.18.2. Run TypeScript scripts with `node file.ts` (type stripping).
- No new dependency in this plan.
- Biome formats and lints everything. `pnpm lint` (`biome check .`) must report no errors and no warnings. Run `pnpm exec biome check --write <path>` on each file a task touches (one file a call: a call with several can stop at the first that fails), and keep what Biome rewrites. `pnpm --filter @yuhd/web check` (astro check, then svelte-check with `--fail-on-warnings`) must report 0 errors and 0 warnings. It needs the engine built once (`pnpm --filter @yuhd/engine build`).
- Style: 2 spaces, single quotes, semicolons, trailing commas, 120 columns; kebab-case file names for TypeScript, PascalCase for Svelte components; named exports; explicit return types on exported functions; no `any`; no non-null assertions; type guards instead of casts in app code (tests may cast fixture JSON and DOM elements).
- `.ts` files compile under Astro's `strictest` config. Files in `lib/` import siblings with the `.ts` extension; Svelte files import without it.
- Text is bound, never parsed: no `{@html}`, `innerHTML`, `outerHTML` or `insertAdjacentHTML` in app code (tests may build fixture markup).
- `src/lib/reading/` and `src/components/reading/` import values only from `@yuhd/engine/ids`, `@yuhd/engine/version` and `src/lib`; from `@yuhd/engine` they import types only, so `/reading` never imports a value from the engine's index (spec §8.3). The engine runs through the existing engine client store.
- `PROMPT_VERSION` stays 1, and this plan changes none of the prompt's text: the snapshots in `src/lib/reading/__prompts__/` stay as they are.
- DESIGN.md's rules hold: one Ember per screen (none is added here); Arc Light only for what the sky supplies (the band's lit bodies, threads, lit parts of the figures, the constellation, knots); Cool Starlight only for Human Design's design side; no cards or panels; hairlines; Sky Parts (a line never runs through a word); Italic Is Voice.
- Never name a component's class `sky` or `pillar`: `src/styles/global.css` styles those for the home page (`.sky` is laid absolutely over its parent, `.pillar` is a bordered grid), and Svelte's scoping adds to a global rule, it doesn't replace it.
- Every figure is hidden from screen readers (`aria-hidden="true"`) except the question (shown nowhere else) and the constellation (an image named by its stars): each fact a figure shows is in its mark's note.
- Motion: a still page (`still`) and `prefers-reduced-motion` draw no canvas and no transition; a canvas exists only while its dust moves.
- Copy: American English; plain, warm, second person, short sentences (PRODUCT.md).
- Tests describe behavior in their names. Where a test has setup and an action, it marks them with `// #given`, `// #when` and `// #then` comments.
- Vitest 5's browser mode: `render` returns a promise, so await it. `toHaveTextContent` matches an element's whole text; use `toMatchTextContent` for part of it. A control hidden with `visibility: hidden` is out of the accessibility tree: count it with `locator.elements()`. Playwright won't click a control marked `aria-disabled`: a test of a tap on one passes `{ force: true }`. Svelte's `mount` has an `events` option: a component with an `events` prop is rendered with `render(C, { props: { events, … } })`.
- Ports: never run anything on 3000 or 4321. e2e uses 4417, Lighthouse 4419, ad-hoc previews 4420.
- Commits: one per task; the body says why; end every message with a `Co-Authored-By:` line naming the model that wrote the commit (for Opus 5.5: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`). Never put backticks in `git commit -m`. Never `--no-verify`. Never push; the controller asks the maintainer.
- Never commit `research-local/`, `.superpowers/`, `.claude/`, `.impeccable/`, `apps/web/public/engine/` or `apps/web/.evals/`.

## Review Focus

1. **A reading whose sections don't follow the prompt** (a chat app that adds an opening, an extra section, or answers with no prompt at all): each page still opens with a figure, the key shows once, and no question's figure lands on another's page by its heading's wording. Pinned in Task 3.
2. **A phone:** the band's names and the year's turns never overlap, the braid is one strand at the page's edge, and a turn from the foot of a long page lands at the next page's top on WebKit. Pinned in Tasks 1, 5 and 7.
3. **Reduced motion, or a still page:** no canvas at all (no dissolve, no gathering, no flight), and every figure whole at once. Pinned in Tasks 9 and 11.
4. **A chart with less to draw:** an unknown birth time (no ascendant, no hour pillar), a chart with no luck pillars (no sex given), no defined channel, a birth sky the engine couldn't place, a reading that cites no body. Each figure draws what there is and says nothing false. Pinned in Tasks 3, 4, 5 and 8.
5. **The printed keepsake:** its cover carries the constellation in ink with the title under it, and none of the screen's figures, band, threads, braid or dust print. Pinned in Tasks 8 and 11.

---

### Task 1: The sky band

The comps put the sky across the top of the page (decision 6): the Sun's path drawn one and a half times round, every body of the birth sky on it, and the bodies the page cites lit and named. `bandOf` lays it out for one screen: 300 degrees of the path across the screen's width, slid so the lit bodies' mean longitude (the short way round, `circularMean`) sits at the middle, one copy of each lit body lit (the one nearest the middle), and each name centered on its point, above the line, unless the one before it is too close, when it takes the other side. The path rises and falls gently, so a name below it still fits in the band. `homes` says where each body sits on the screen: the threads (Task 2) and the checking stardust (Task 9) end there. `citedBodies` reads a page's found tags through `bodyOfId`; "Then and now" lights `movingBodies`, the bodies of the reading's cited transits, dashas and contacts. `citationsOf` walks a page's blocks for its tags, for this task and the braid and constellation after it. `ReadingPage` asks the engine for the birth sky once the charts are ready (the same `skyPositions` `/chart` uses) and the band stays dark without it; the band glides 1.6 s to a new page, and jumps on a still page. The header moves down under the 64 px band, and a turned page's top now comes into view below the band instead of behind it (`ReadingBook`'s turn scrolls when the top is under the band; the leaf keeps an 88 px scroll margin).

**Files:**
- Create: `apps/web/src/components/reading/ReadingBand.svelte`
- Create: `apps/web/src/lib/reading/band.ts`
- Modify: `apps/web/src/components/reading/ReadingBook.svelte`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/reading/book.ts`
- Test: `apps/web/src/components/reading/ReadingBand.browser.test.ts`, `apps/web/src/components/reading/ReadingBook.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/reading/band.test.ts`, `apps/web/src/lib/reading/book.test.ts`

**Interfaces:**
- Consumes: `bodyOfId`, `SKY_BODIES` (`lib/chart/links.ts`); `skyPositions`, `EclipticPositions` (3a); `Block`, `BookPage` (plan 1b).
- Produces: `BAND_HEIGHT`, `Point`, `BandDot`, `BandLabel` (`side: 'above' | 'below'`), `Band` (`width`, `path`, `dots`, `labels`, `shift`, `homes: ReadonlyMap<SkyBody, Point>`), `circularMean(lons)`, `bandOf(positions, lit, view)`, `citedBodies(blocks)`, `movingBodies(pages)` in `lib/reading/band.ts`; `CitationNode`, `citationsOf(blocks)` in `book.ts`; `ReadingBand.svelte` (`band`, `still`); `ReadingPage`'s `positions`, `view`, `lit` and `band`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingBand.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import { bandOf } from '../../lib/reading/band';
import ReadingBand from './ReadingBand.svelte';

const SKY: EclipticPositions = {
  sun: { lon: 278, lat: 0 },
  moon: { lon: 50, lat: 0 },
  saturn: { lon: 290, lat: 0 },
};

describe('the sky band', () => {
  it("lights and names the page's bodies, and leaves the rest of the sky unnamed", async () => {
    // #given a page citing the Moon
    const { container } = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: true });
    // #then the Moon is lit and named, and the Sun and Saturn sit on the path unlit
    await expect.element(page.getByText('Moon')).toBeInTheDocument();
    const lit = [...container.querySelectorAll('[data-body].lit')].map((d) => d.getAttribute('data-body'));
    expect([lit, container.querySelector('text')?.textContent]).toEqual([['moon'], 'Moon']);
  });

  it('glides to a new page, and jumps when the page is still', async () => {
    // #given a moving band and a still one
    const moving = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: false });
    const still = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: true });
    const duration = (root: Element) => getComputedStyle(root.querySelector('svg') as Element).transitionDuration;
    // #then only the moving one takes its time
    expect([duration(moving.container), duration(still.container)]).toEqual(['1.6s', '0s']);
  });

  it('keeps out of the accessibility tree, since each mark names its own facts', async () => {
    const { container } = await render(ReadingBand, { band: bandOf(SKY, ['moon'], 1000), still: true });
    expect(container.querySelector('.band')?.getAttribute('aria-hidden')).toBe('true');
  });
});
```

`apps/web/src/components/reading/ReadingBook.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.browser.test.ts b/apps/web/src/components/reading/ReadingBook.browser.test.ts
index 5096ee5..4371af7 100644
--- a/apps/web/src/components/reading/ReadingBook.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingBook.browser.test.ts
@@ -39,6 +39,29 @@ describe('a kept reading, as a book', () => {
     expect(back().elements()).toHaveLength(0);
   });
 
+  it("brings a turned page's top into view under the sky band, never behind it", async () => {
+    // #given a book scrolled so its top sits under the 64px band across the top of the window
+    const before = document.createElement('div');
+    const after = document.createElement('div');
+    before.style.height = '3000px';
+    after.style.height = '3000px';
+    document.body.append(before);
+    try {
+      const { container } = await open();
+      document.body.append(after);
+      const leaf = container.querySelector('.leaf') as HTMLElement;
+      scrollTo({ top: leaf.getBoundingClientRect().top + scrollY - 30, behavior: 'instant' });
+      expect(Math.round(leaf.getBoundingClientRect().top)).toBe(30);
+      // #when the next page is turned to
+      await next().click();
+      // #then its top shows below the band
+      await expect.poll(() => leaf.getBoundingClientRect().top).toBeGreaterThanOrEqual(64);
+    } finally {
+      before.remove();
+      after.remove();
+    }
+  });
+
   it('turns to the next page and back, moving focus to the page heading', async () => {
     // #given the first page
     await open();
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index 6d5534b..b1ed4e3 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -134,6 +134,25 @@ describe('the reading page', () => {
     expect([record?.id, record?.state]).toEqual([waiting.id, 'kept']);
   });
 
+  it('lights the bodies of the page you are on in the sky band, and follows a turn', async () => {
+    // #given a kept reading whose first page cites the Moon and whose second cites Saturn
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      text: '# Two pages\n\n## The core\n\nYou feel things ⟦jy:moon:sign:taurus⟧.\n\n## Your gifts\n\nYou build ⟦jy:saturn:sign:capricorn⟧.',
+      ids: IDS,
+    });
+    await openPage(profile, { readings: [reading] });
+    const lit = () => [...document.querySelectorAll('.band [data-body].lit')].map((d) => d.getAttribute('data-body'));
+    await expect.poll(lit).toEqual(['moon']);
+    // #when the page is turned
+    await page.getByRole('button', { name: 'On to Your gifts' }).click();
+    // #then the band lights Saturn instead
+    await expect.poll(lit).toEqual(['saturn']);
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/lib/reading/band.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { EclipticPositions } from '../chart/birth-sky.ts';
import { BAND_HEIGHT, bandOf, circularMean, citedBodies, movingBodies } from './band.ts';
import { bookOf } from './book.ts';
import { parseReading } from './markdown.ts';

const SKY: EclipticPositions = {
  sun: { lon: 278, lat: 0 },
  moon: { lon: 50, lat: 0 },
  mercury: { lon: 262, lat: 0 },
  jupiter: { lon: 112, lat: 0 },
  saturn: { lon: 290, lat: 0 },
};
const VIEW = 1200;
const lit = (band: ReturnType<typeof bandOf>) => band.dots.filter((d) => d.lit).map((d) => d.body);

describe('circularMean', () => {
  it('averages longitudes the short way round the circle', () => {
    expect(circularMean([350, 10])).toBeCloseTo(0, 6);
  });

  it('has no mean for nothing, or for two bodies opposite each other', () => {
    expect([circularMean([]), circularMean([0, 180])]).toEqual([null, null]);
  });
});

describe('bandOf', () => {
  it('slides the band so the lit bodies sit at the middle of the screen', () => {
    // #given the Sun and Saturn lit
    const band = bandOf(SKY, ['sun', 'saturn'], VIEW);
    // #when the band is laid out
    // #then the point midway between them, by longitude, is at the screen's middle
    const sun = band.homes.get('sun');
    const saturn = band.homes.get('saturn');
    expect(((sun?.x ?? 0) + (saturn?.x ?? 0)) / 2).toBeCloseTo(VIEW / 2, 0);
  });

  it('shows three hundred degrees of the path across the screen', () => {
    // #given a band 1,200 pixels across
    const band = bandOf(SKY, ['sun'], VIEW);
    // #then 300 degrees of longitude span the screen, out of the 720 drawn
    expect([band.width, (band.homes.get('saturn')?.x ?? 0) - (band.homes.get('sun')?.x ?? 0)]).toEqual([2880, 48]);
  });

  it('lights one copy of each lit body, the one nearest the middle', () => {
    expect(lit(bandOf(SKY, ['moon', 'jupiter'], VIEW))).toEqual(['moon', 'jupiter']);
  });

  it('draws every body of the birth sky, lit or not, at each place the path passes it', () => {
    // #given five bodies and the path drawn from -180 to 540 degrees
    const band = bandOf(SKY, [], VIEW);
    // #then each body sits on it twice, the Moon and Jupiter, early in the circle, three times
    expect(band.dots.filter((d) => d.body === 'moon').length).toBe(2);
    expect(band.dots.length).toBe(10);
  });

  it('rests at the middle of the winter sky when nothing is lit', () => {
    const band = bandOf(SKY, [], VIEW);
    expect([lit(band), band.labels]).toEqual([[], []]);
    expect((band.homes.get('sun')?.x ?? 0) - VIEW / 2).toBeCloseTo(((278 - 270) / 720) * 2880, 0);
  });

  it('names each lit body above its point, and lets crowded names take turns above and below the line', () => {
    // #given the Sun, Mercury and Saturn lit, 16 and 12 degrees apart: 64 and 48 pixels on this screen
    const band = bandOf(SKY, ['sun', 'mercury', 'saturn'], VIEW);
    // #when their names are placed, from west to east, each centered on its point
    // #then the first sits above the line, the next below, the third back above
    expect(band.labels.map((l) => [l.name, l.side])).toEqual([
      ['Mercury', 'above'],
      ['Sun', 'below'],
      ['Saturn', 'above'],
    ]);
    expect(band.labels.every((l) => l.x === band.dots.find((d) => d.lit && d.body === l.body)?.x)).toBe(true);
  });

  it('keeps every name inside the band, above the line or below it', () => {
    const band = bandOf(SKY, ['sun', 'mercury', 'saturn', 'moon', 'jupiter'], VIEW);
    expect(band.labels.every((l) => l.y >= 14 && l.y <= BAND_HEIGHT - 5)).toBe(true);
  });
});

const pageOf = (text: string, ids: readonly string[]) => bookOf(parseReading(text, new Set(ids))).pages;

describe('citedBodies', () => {
  it("lists the bodies a page's found tags are about, once each, in the order it cites them", () => {
    // #given a page citing Saturn, the type, the Moon, Saturn again and a tag not in the chart
    const [page] = pageOf(
      '## The core\n\nA ⟦jy:saturn:sign:capricorn⟧ ⟦hd:type:manifestor⟧ b ⟦jy:moon:house:4⟧ c ⟦jy:saturn:house:12⟧ ⟦jy:mars:sign:aries⟧.',
      ['jy:saturn:sign:capricorn', 'hd:type:manifestor', 'jy:moon:house:4', 'jy:saturn:house:12'],
    );
    // #then Saturn and the Moon, and nothing for the type or the missing tag
    expect(citedBodies(page?.blocks ?? [])).toEqual(['saturn', 'moon']);
  });
});

describe('movingBodies', () => {
  it('lists the bodies whose moments a reading cites: its transits, dashas and contacts', () => {
    // #given a reading citing a natal Moon, a Jupiter transit and a Rahu maha dasha
    const pages = pageOf(
      '## One\n\nA ⟦jy:moon:sign:taurus⟧.\n\n## Two\n\nB ⟦jy:transit:jupiter:cancer⟧ ⟦jy:dasha:rahu⟧.',
      ['jy:moon:sign:taurus', 'jy:transit:jupiter:cancer', 'jy:dasha:rahu'],
    );
    // #then Jupiter and the north node, the Moon's natal place left out
    expect(movingBodies(pages)).toEqual(['jupiter', 'north-node']);
  });
});
```

`apps/web/src/lib/reading/book.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/book.test.ts b/apps/web/src/lib/reading/book.test.ts
index 010c6ae..0ba925e 100644
--- a/apps/web/src/lib/reading/book.test.ts
+++ b/apps/web/src/lib/reading/book.test.ts
@@ -1,5 +1,5 @@
 import { describe, expect, it } from 'vitest';
-import { bookOf, pageTitles, plainText } from './book.ts';
+import { bookOf, citationsOf, pageTitles, plainText } from './book.ts';
 import { parseReading } from './markdown.ts';
 
 const IDS = new Set(['hd:type:manifestor']);
@@ -55,3 +55,22 @@ describe('pageTitles', () => {
     expect(pageTitles(book('Before.\n\n## The core\n\nOne.').pages)).toEqual(['Opening', 'The core', 'Then and now']);
   });
 });
+
+describe('citationsOf', () => {
+  it('finds every tag on a page, in its paragraphs, lists and quotes, in reading order', () => {
+    // #given a page with tags in a paragraph, under emphasis, in a list and in a quote
+    const { pages } = bookOf(
+      parseReading(
+        '## The core\n\nYou begin **things ⟦hd:type:manifestor⟧**.\n\n- One ⟦jy:moon:sign:taurus⟧.\n\n> Two ⟦bad⟧.',
+        IDS,
+      ),
+    );
+    // #when its tags are read
+    // #then each is found once, in order, with its status
+    expect(citationsOf(pages[0]?.blocks ?? []).map((c) => [c.id, c.status])).toEqual([
+      ['hd:type:manifestor', 'found'],
+      ['jy:moon:sign:taurus', 'not-in-chart'],
+      ['bad', 'malformed'],
+    ]);
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/band.test.ts src/lib/reading/book.test.ts src/components/reading/ReadingBand.browser.test.ts src/components/reading/ReadingBook.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: "Cannot find module './band.ts'", "citationsOf is not a function", the band component's import, the page's band test ("expected [] to deeply equal [ 'moon' ]"), and the book's turn under the band ("expected 30 to be greater than or equal to 64").

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingBand.svelte`:

```svelte
<script lang="ts">
import { BAND_HEIGHT, type Band } from '../../lib/reading/band';

/**
 * The sky across the top of the page (the comps' decision 6): the Sun's path with every body of the birth sky on it,
 * the page's own bodies lit and named. It glides from page to page; a still page jumps.
 */
type Props = { band: Band | null; still: boolean };
let { band, still }: Props = $props();
</script>

<div class="band" class:still aria-hidden="true">
  {#if band}
    <svg
      width={band.width}
      height={BAND_HEIGHT}
      viewBox={`0 0 ${band.width} ${BAND_HEIGHT}`}
      style:transform={`translateX(${band.shift}px)`}
    >
      <path class="path" d={band.path}></path>
      {#each band.dots as dot (`${dot.body}:${dot.x}`)}
        {#if dot.lit}<circle class="ring" cx={dot.x} cy={dot.y} r="9"></circle>{/if}
        <circle class="dot" class:lit={dot.lit} cx={dot.x} cy={dot.y} r={dot.lit ? 3.8 : 2.2} data-body={dot.body}></circle>
      {/each}
      {#each band.labels as label (label.body)}
        <text x={label.x} y={label.y} text-anchor="middle">{label.name}</text>
      {/each}
    </svg>
  {/if}
</div>

<style>
  .band {
    position: fixed;
    z-index: 4;
    inset: 0 0 auto;
    height: 64px;
    overflow: hidden;
    /* The night ground hides what scrolls under the band, then fades out at its lower edge. */
    background: linear-gradient(var(--night-0) 82%, rgb(3 5 11 / 0));
    pointer-events: none;
  }

  svg {
    position: absolute;
    top: 0;
    left: 0;
    overflow: visible;
    transition: transform 1.6s var(--ease-out);
  }

  .still svg {
    transition: none;
  }

  .path {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.32;
  }

  .dot {
    fill: var(--ink);
    fill-opacity: 0.55;
  }

  .dot.lit {
    fill: var(--arc);
    fill-opacity: 1;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.5;
  }

  text {
    fill: var(--arc);
    font-size: 15px;
    font-style: italic;
  }

  @media (prefers-reduced-motion: reduce) {
    svg {
      transition: none;
    }
  }

  @media print {
    .band {
      display: none;
    }
  }
</style>
```

`apps/web/src/components/reading/ReadingBook.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.svelte b/apps/web/src/components/reading/ReadingBook.svelte
index 1d1b120..80591e2 100644
--- a/apps/web/src/components/reading/ReadingBook.svelte
+++ b/apps/web/src/components/reading/ReadingBook.svelte
@@ -1,6 +1,7 @@
 <script lang="ts">
 import { type Snippet, tick } from 'svelte';
 import { fade } from 'svelte/transition';
+import { BAND_HEIGHT } from '../../lib/reading/band';
 import { type BookPage, pageTitles } from '../../lib/reading/book';
 import type { Place, PromptFact } from '../../lib/reading/notes';
 import Prose from './Prose.svelte';
@@ -42,13 +43,13 @@ const titles = $derived(pageTitles(pages));
 let heading = $state<HTMLElement | null>(null);
 let leaf = $state<HTMLElement | null>(null);
 
-/** Turns to a page, as a reader would: focus goes to its heading, and its top comes into view. */
+/** Turns to a page, as a reader would: focus goes to its heading, and its top comes into view under the sky band. */
 export async function turn(to: number): Promise<void> {
   if (to < 0 || to >= titles.length || to === page) return;
   page = to;
   await tick();
   heading?.focus({ preventScroll: true });
-  if (leaf && leaf.getBoundingClientRect().top < 0) {
+  if (leaf && leaf.getBoundingClientRect().top < BAND_HEIGHT) {
     leaf.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
   }
 }
@@ -112,6 +113,8 @@ function key(event: KeyboardEvent): void {
 
 <style>
   .leaf {
+    /* A turned page's top comes into view below the sky band, which is fixed across the top of the window. */
+    scroll-margin-top: 88px;
     min-height: 560px;
     outline: none;
     /* A sideways drag turns the page: left to the browser, it would claim the drag and the swipe would never end. */
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index e05a738..5591974 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -2,12 +2,14 @@
 import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
 import { ENGINE_VERSION } from '@yuhd/engine/version';
 import { onMount, tick } from 'svelte';
+import type { EclipticPositions } from '../../lib/chart/birth-sky';
 import { chartLights, chartTarget, litHref } from '../../lib/chart/chart-link';
-import { openChart, timingNow } from '../../lib/chart/chart-session';
+import { openChart, skyPositions, timingNow } from '../../lib/chart/chart-session';
 import { birthDate } from '../../lib/chart/header-text';
 import { engineFailureMessage } from '../../lib/engine/engine-messages';
 import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
 import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
+import { bandOf, citedBodies, movingBodies } from '../../lib/reading/band';
 import { bookOf, pageTitles } from '../../lib/reading/book';
 import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
 import { parseReading } from '../../lib/reading/markdown';
@@ -34,6 +36,7 @@ import Contents from './Contents.svelte';
 import Keepsake from './Keepsake.svelte';
 import Menu from './Menu.svelte';
 import PasteBack from './PasteBack.svelte';
+import ReadingBand from './ReadingBand.svelte';
 import ReadingBook from './ReadingBook.svelte';
 
 /**
@@ -93,6 +96,9 @@ let store = $state.raw<ProfileStore | null>(null);
 let profile = $state.raw<Profile | null>(null);
 let envelope = $state.raw<ChartEnvelope | null>(null);
 let timing = $state.raw<TimingReport | null>(null);
+/** The birth sky's bodies on the Sun's path, for the band; the page works without them. */
+let positions = $state.raw<EclipticPositions | null>(null);
+let view = $state(0);
 let status = $state<Status>('loading');
 let failure = $state('');
 let trouble = $state('');
@@ -137,6 +143,15 @@ const openIds = $derived(open?.ids ? new Set(open.ids) : null);
 const openBook = $derived(open ? bookOf(parseReading(open.text, openIds ?? new Set())) : null);
 const factsFor = (prompt: string | null) => readingFacts(prompt, chartPrompt);
 const openFacts = $derived(open ? factsFor(open.prompt) : new Map());
+/** The page's bodies; "Then and now" lights those whose moments the reading cites. */
+const lit = $derived(
+  openBook
+    ? page < openBook.pages.length
+      ? citedBodies(openBook.pages[page]?.blocks ?? [])
+      : movingBodies(openBook.pages)
+    : [],
+);
+const band = $derived(positions && view > 0 ? bandOf(positions, lit, view) : null);
 const name = $derived(profile ? displayName(profile) : '');
 const keptOn = (record: ReadingRecord): string =>
   birthDate(localDate(new Date(record.keptAt ?? record.createdAt), timeZone));
@@ -232,6 +247,7 @@ async function compute(found: Profile, source: ProfileStore): Promise<void> {
     envelope = opened.profile.envelope;
     timing = year;
     status = 'ready';
+    void showSky(opened.profile.envelope);
     void rebuildImported(source, found.id);
   } catch (error) {
     failure = engineFailureMessage(error);
@@ -239,6 +255,16 @@ async function compute(found: Profile, source: ProfileStore): Promise<void> {
   }
 }
 
+/** The band waits for the birth sky; without it the band stays dark and the page reads on. */
+async function showSky(chart: ChartEnvelope): Promise<void> {
+  try {
+    const placed = await skyPositions(engine, chart);
+    if (placed && envelope === chart) positions = placed;
+  } catch (error) {
+    console.warn('yuhd: the birth sky could not be placed on the band', error);
+  }
+}
+
 function retry(): void {
   engine.reset();
   if (profile && store) void compute(profile, store);
@@ -425,8 +451,11 @@ onMount(() => {
   {/if}
 {/snippet}
 
+<svelte:window bind:innerWidth={view} />
+
 <a class="skip" href="#reading-page">Skip to the page</a>
 <div class="reading-screen">
+  <ReadingBand {band} {still} />
   <header class="head">
     <a class="brand" href="/" aria-label="yuhd, home">
       <svg viewBox={MARK_VIEW_BOX} fill="none" aria-hidden="true">
@@ -557,7 +586,7 @@ onMount(() => {
     display: flex;
     gap: 24px;
     align-items: baseline;
-    padding: 30px var(--gutter) 0;
+    padding: 86px var(--gutter) 0;
   }
 
   .brand {
```

`apps/web/src/lib/reading/band.ts`:

```ts
import type { EclipticPositions } from '../chart/birth-sky.ts';
import { bodyOfId, SKY_BODIES, type SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';
import { type BookPage, citationsOf } from './book.ts';
import type { Block } from './markdown.ts';

/** The sky band across the top of the page (the comps' decision 6), in CSS pixels. */
export const BAND_HEIGHT = 64;
/** The Sun's path is drawn one and a half times round, so the bodies a page cites always sit together on it. */
const FROM = -180;
const TO = 540;
/** How many degrees of the path one screen's width shows. */
const SHOWN = 300;
/** A lit body's name this close to the one before it takes the other side of the line. */
const CROWDED = 70;
/** Where the band rests when nothing is lit: the longitudes of the winter sky. */
const REST = 270;

export type Point = { x: number; y: number };
export type BandDot = Point & { body: SkyBody; lit: boolean };
/** A lit body's name, centered on its point, above the line or below it. */
export type BandLabel = Point & { body: SkyBody; name: string; side: 'above' | 'below' };
export type Band = {
  width: number;
  path: string;
  dots: BandDot[];
  labels: BandLabel[];
  /** How far the band slides so the lit bodies sit at the middle of the screen. */
  shift: number;
  /** Where each body sits on the screen, at its copy nearest the middle: the end of its threads and its stardust. */
  homes: ReadonlyMap<SkyBody, Point>;
};

const round = (n: number): number => Math.round(n * 10) / 10;
const bandX = (lon: number, width: number): number => ((lon - FROM) / (TO - FROM)) * width;
/** The path rises and falls gently, so a name above it or below it stays inside the band. */
const bandY = (lon: number): number => 32 - 8 * Math.sin(((lon + 40) / 360) * Math.PI * 2);
const ABOVE = 10;
const BELOW = 19;

/** The mean of some longitudes, the short way round; none for nothing, or for bodies that pull opposite ways. */
export function circularMean(lons: readonly number[]): number | null {
  const x = lons.reduce((sum, lon) => sum + Math.cos((lon * Math.PI) / 180), 0);
  const y = lons.reduce((sum, lon) => sum + Math.sin((lon * Math.PI) / 180), 0);
  if (Math.hypot(x, y) < 1e-9) return null;
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function pathOf(width: number): string {
  const points: string[] = [];
  for (let lon = FROM; lon <= TO; lon += 4) points.push(`${round(bandX(lon, width))} ${round(bandY(lon))}`);
  return `M${points.join(' L')}`;
}

/**
 * The band for one screen: every body of the birth sky on the Sun's path, the lit ones named, and the band slid so
 * they sit at the middle. `view` is the screen's width; the band is wider, so it can glide from page to page.
 */
export function bandOf(positions: EclipticPositions, lit: readonly SkyBody[], view: number): Band {
  const width = (view * (TO - FROM)) / SHOWN;
  const placed = SKY_BODIES.flatMap((body) => {
    const at = positions[body];
    return at ? [{ body, lon: at.lon }] : [];
  }).sort((a, b) => a.lon - b.lon);
  const center = circularMean(placed.filter((p) => lit.includes(p.body)).map((p) => p.lon)) ?? REST;
  const shift = view / 2 - bandX(center, width);
  const dots: BandDot[] = [];
  const homes = new Map<SkyBody, Point>();
  for (const { body, lon } of placed) {
    const copies = [lon - 360, lon, lon + 360].filter((l) => l >= FROM && l <= TO);
    const nearest = copies.reduce((a, b) => (Math.abs(b - center) < Math.abs(a - center) ? b : a));
    homes.set(body, { x: round(bandX(nearest, width) + shift), y: round(bandY(nearest)) });
    for (const copy of copies) {
      dots.push({
        body,
        x: round(bandX(copy, width)),
        y: round(bandY(copy)),
        lit: copy === nearest && lit.includes(body),
      });
    }
  }
  return { width: round(width), path: pathOf(width), dots, labels: labelsOf(dots), shift: round(shift), homes };
}

/** The lit bodies' names, west to east: a name too close to the one before it takes the other side of the line. */
function labelsOf(dots: readonly BandDot[]): BandLabel[] {
  const labels: BandLabel[] = [];
  for (const dot of dots.filter((d) => d.lit).sort((a, b) => a.x - b.x)) {
    const before = labels.at(-1);
    const side = before && dot.x - before.x < CROWDED && before.side === 'above' ? 'below' : 'above';
    const y = side === 'above' ? dot.y - ABOVE : dot.y + BELOW;
    labels.push({ body: dot.body, name: HD_BODY_NAMES[dot.body], x: dot.x, y: round(y), side });
  }
  return labels;
}

/** The bodies some found tags are about, once each, in the order they are first cited. */
function bodiesOf(ids: readonly string[]): SkyBody[] {
  const out: SkyBody[] = [];
  for (const id of ids) {
    const body = bodyOfId(id);
    if (body && !out.includes(body)) out.push(body);
  }
  return out;
}

/** What a page lights on the band: the bodies its found tags are about. */
export function citedBodies(blocks: readonly Block[]): SkyBody[] {
  return bodiesOf(citationsOf(blocks).flatMap((c) => (c.status === 'found' ? [c.id] : [])));
}

const MOVES = /^jy:(transit|dasha|contact):/;

/** What "Then and now" lights: the bodies whose moments the reading cites, its transits, dashas and contacts. */
export function movingBodies(pages: readonly BookPage[]): SkyBody[] {
  const found = pages.flatMap((page) => citationsOf(page.blocks)).filter((c) => c.status === 'found');
  return bodiesOf(found.map((c) => c.id).filter((id) => MOVES.test(id)));
}
```

`apps/web/src/lib/reading/book.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/book.ts b/apps/web/src/lib/reading/book.ts
index ad32b27..bbf65fa 100644
--- a/apps/web/src/lib/reading/book.ts
+++ b/apps/web/src/lib/reading/book.ts
@@ -4,6 +4,24 @@ import type { Block, Inline } from './markdown.ts';
 export type BookPage = { title: string | null; blocks: Block[] };
 export type Book = { title: string | null; pages: BookPage[] };
 
+export type CitationNode = Extract<Inline, { kind: 'citation' }>;
+
+/** Every tag in some blocks, in reading order: in paragraphs, headings, lists and quotes, under emphasis too. */
+export function citationsOf(blocks: readonly Block[]): CitationNode[] {
+  const out: CitationNode[] = [];
+  const walk = (nodes: readonly Inline[]): void => {
+    for (const node of nodes) {
+      if (node.kind === 'citation') out.push(node);
+      else if (node.kind === 'strong' || node.kind === 'em') walk(node.children);
+    }
+  };
+  for (const block of blocks) {
+    if (block.kind === 'list') for (const item of block.items) walk(item);
+    else if (block.kind !== 'rule') walk(block.children);
+  }
+  return out;
+}
+
 /** The words of inline nodes, without their tags, on one line. */
 export function plainText(nodes: readonly Inline[]): string {
   const words = (list: readonly Inline[]): string =>
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/band.test.ts src/lib/reading/book.test.ts src/components/reading/ReadingBand.browser.test.ts src/components/reading/ReadingBook.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (87 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/ReadingBand.browser.test.ts apps/web/src/components/reading/ReadingBand.svelte apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/band.test.ts apps/web/src/lib/reading/band.ts apps/web/src/lib/reading/book.test.ts apps/web/src/lib/reading/book.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/ReadingBand.browser.test.ts apps/web/src/components/reading/ReadingBand.svelte apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/band.test.ts apps/web/src/lib/reading/band.ts apps/web/src/lib/reading/book.test.ts apps/web/src/lib/reading/book.ts
git commit -m "feat(web): the sky band across the reading page, lit by the page's bodies" -m "A reading's page lights the bodies its found tags are about on the Sun's path across the top of the screen, and the band glides to the next page's bodies on a turn (the comps' decision 6). Then and now lights the bodies whose moments the reading cites. The band waits for the birth sky from the engine and stays dark without it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 2: Threads from a mark to the sky

Touching a point of light opens its facts under the sentence and "draws a thread from the mark to each of its bodies on the sky band" (the comps' decision 3). `markThread` is the comps' path, kept pure: it drops from the mark into the gap under its line, runs out past the page, climbs beside it and bends up to end just under the body; a mark near the top bends straight up, never climbing down. `ReadingThreads` finds the open mark (Prose's mark buttons now carry `data-ids` and `data-status`), draws a thread to the `homes` of its bodies, and parts it around every word it crosses, as `/chart`'s threads do with 3a's `textHoles` and `nodesMeeting` (Sky Parts), except the mark's own paragraph, whose gap it runs in. It redraws on scroll, resize, a click or a key (a mark opens or closes) and a page turn, and draws nothing for a closed mark, a tag not in the chart or a mark scrolled under the band.

**Files:**
- Create: `apps/web/src/components/reading/ReadingThreads.svelte`
- Create: `apps/web/src/lib/reading/threads.ts`
- Modify: `apps/web/src/components/reading/Prose.svelte`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/components/reading/ReadingThreads.browser.test.ts`, `apps/web/src/lib/reading/threads.test.ts`

**Interfaces:**
- Consumes: `Band['homes']`, `BAND_HEIGHT`, `Point` (Task 1); `threadReach` (`lib/chart/threads.ts`), `textHoles`, `nodesMeeting`, `wordBox` (`lib/chart/text-holes.ts`); `bodyOfId`.
- Produces: `ThreadRoom`, `markThread(mark, body, room): string` in `lib/reading/threads.ts`; `ReadingThreads.svelte` (`homes`, `redraw`); `data-ids` and `data-status` on Prose's `.pt` buttons.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index b1ed4e3..e439658 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -153,6 +153,28 @@ describe('the reading page', () => {
     await expect.poll(lit).toEqual(['saturn']);
   });
 
+  it('draws a thread from an open mark up to its body on the band, and takes it away when the mark closes', async () => {
+    // #given a kept reading citing Saturn
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      text: '# One page\n\n## The core\n\nYou build slowly and well ⟦jy:saturn:sign:capricorn⟧.',
+      ids: IDS,
+    });
+    await openPage(profile, { readings: [reading] });
+    await expect.poll(() => document.querySelectorAll('.band [data-body].lit').length).toBe(1);
+    const threads = () => document.querySelectorAll('[data-reading-thread]').length;
+    // #when its mark is opened, then closed
+    const mark = page.getByRole('button', { name: /^Jyotish/ });
+    await mark.click();
+    await expect.poll(threads).toBe(1);
+    await mark.click();
+    // #then the thread comes and goes with it
+    await expect.poll(threads).toBe(0);
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/components/reading/ReadingThreads.browser.test.ts`:

```ts
import '../../styles/global.css';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { SkyBody } from '../../lib/chart/links';
import type { Point } from '../../lib/reading/band';
import ReadingThreads from './ReadingThreads.svelte';

const HOMES: ReadonlyMap<SkyBody, Point> = new Map([
  ['moon', { x: 300, y: 30 }],
  ['saturn', { x: 520, y: 40 }],
]);

/** A reading screen with one paragraph holding one mark, and a word in the header where threads bend to the band. */
function screen(mark: { status: string; ids: string; open: boolean }): void {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="reading-screen" data-test-screen>
      <p style="position:absolute;top:70px;left:200px;margin:0">Your chart</p>
      <article class="leaf" style="position:absolute;top:300px;left:40px;width:600px">
        <p style="line-height:32px;margin:0">You build slowly <button type="button" class="pt" aria-expanded="${mark.open}" data-status="${mark.status}" data-ids="${mark.ids}">·</button> and well.</p>
      </article>
    </div>`,
  );
}

const paths = () => [...document.querySelectorAll('[data-reading-thread]')].map((p) => p.getAttribute('d') ?? '');

afterEach(() => {
  for (const node of document.querySelectorAll('[data-test-screen]')) node.remove();
});

describe("an open mark's threads", () => {
  it('runs a thread from the open mark to each of its bodies on the band', async () => {
    // #given an open mark whose tags name the Moon and Saturn
    screen({ status: 'found', ids: 'jy:moon:sign:taurus jy:saturn:sign:capricorn', open: true });
    // #when the threads are drawn
    await render(ReadingThreads, { homes: HOMES, redraw: 0 });
    // #then one thread ends under each body
    await expect.poll(() => paths().map((d) => d.split(', ').at(-1))).toEqual(['300.0 39.0', '520.0 49.0']);
  });

  it('parts around the words a thread crosses on its way up, but not the words of its own line', async () => {
    screen({ status: 'found', ids: 'jy:moon:sign:taurus', open: true });
    const { container } = await render(ReadingThreads, { homes: HOMES, redraw: 0 });
    await expect.poll(paths).toHaveLength(1);
    const holes = [...container.querySelectorAll('[data-mask] g rect')].map((r) => Number(r.getAttribute('y')));
    // #then the header's word is parted around, and the mark's own paragraph, at 300px, is not
    expect(holes.length).toBeGreaterThan(0);
    expect(holes.every((y) => y < 200)).toBe(true);
  });

  it('draws nothing for a closed mark, or for a tag not in the chart', async () => {
    screen({ status: 'found', ids: 'jy:moon:sign:taurus', open: false });
    screen({ status: 'not-in-chart', ids: 'jy:mars:sign:aries', open: true });
    await render(ReadingThreads, { homes: HOMES, redraw: 0 });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(paths()).toEqual([]);
  });
});
```

`apps/web/src/lib/reading/threads.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { markThread } from './threads.ts';

/** The points a path passes through, in order: every number pair after a command letter or comma. */
const ends = (d: string) => d.split(/(?=[MVHC])/).map((part) => part.slice(1).split(',').at(-1)?.trim() ?? '');

describe('markThread', () => {
  const mark = { x: 400, y: 600 };
  const body = { x: 700, y: 30 };
  const thread = markThread(mark, body, { line: 32, pageRight: 1060 });

  it('drops from the mark into the gap under its line, then runs out past the page', () => {
    expect(ends(thread).slice(0, 3)).toEqual(['400.0 606.0', '616.6', '1050.0']);
  });

  it('climbs beside the page, then bends to end just under its body on the band', () => {
    expect(ends(thread).slice(-2)).toEqual(['120.0', '700.0 39.0']);
  });

  it('never climbs down: a mark near the top bends straight to the band', () => {
    // #given a mark only 90 pixels under the band's body
    const near = markThread({ x: 400, y: 120 }, body, { line: 32, pageRight: 1060 });
    // #then it has no straight climb, only its drop under the line, and still ends under its body
    expect(near.match(/V/g)?.length).toBe(1);
    expect(ends(near).at(-1)).toBe('700.0 39.0');
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/threads.test.ts src/components/reading/ReadingThreads.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: "Cannot find module './threads.ts'", the overlay's import, and the page's thread test ("expected +0 to be 1").

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Prose.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Prose.svelte b/apps/web/src/components/reading/Prose.svelte
index 7532014..8695f32 100644
--- a/apps/web/src/components/reading/Prose.svelte
+++ b/apps/web/src/components/reading/Prose.svelte
@@ -59,7 +59,7 @@ const nameOf = (mark: MarkNode): string =>
   unchecked ? `A tag this device can't check: ⟦${mark.raw}⟧` : markName(mark, facts);
 </script>
 
-{#snippet inline(nodes: Gathered[])}{#each nodes as node, i (i)}{#if node.kind === 'text'}{node.text}{:else if node.kind === 'strong'}<strong>{@render inline(node.children)}</strong>{:else if node.kind === 'em'}<em>{@render inline(node.children)}</em>{:else}<button type="button" class="pt" class:missing={!unchecked && node.status !== 'found'} class:unchecked aria-expanded={open === node} aria-label={nameOf(node)} onclick={() => (open = open === node ? null : node)}><Mark tradition={node.tradition} /></button>{#if !unchecked && node.status === 'not-in-chart'}<span class="flag">not in your chart</span>{:else if !unchecked && node.status === 'malformed'}<span class="flag">not a citation yuhd can read</span>{/if}{/if}{/each}{/snippet}
+{#snippet inline(nodes: Gathered[])}{#each nodes as node, i (i)}{#if node.kind === 'text'}{node.text}{:else if node.kind === 'strong'}<strong>{@render inline(node.children)}</strong>{:else if node.kind === 'em'}<em>{@render inline(node.children)}</em>{:else}<button type="button" class="pt" class:missing={!unchecked && node.status !== 'found'} class:unchecked aria-expanded={open === node} aria-label={nameOf(node)} data-ids={node.ids.join(' ')} data-status={node.status} onclick={() => (open = open === node ? null : node)}><Mark tradition={node.tradition} /></button>{#if !unchecked && node.status === 'not-in-chart'}<span class="flag">not in your chart</span>{:else if !unchecked && node.status === 'malformed'}<span class="flag">not a citation yuhd can read</span>{/if}{/if}{/each}{/snippet}
 
 {#snippet note(marks: MarkNode[])}
   {#if open && marks.includes(open)}<FactNote mark={open} {facts} {place} {href} {unchecked} />{/if}
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 5591974..dda9d50 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -38,6 +38,7 @@ import Menu from './Menu.svelte';
 import PasteBack from './PasteBack.svelte';
 import ReadingBand from './ReadingBand.svelte';
 import ReadingBook from './ReadingBook.svelte';
+import ReadingThreads from './ReadingThreads.svelte';
 
 /**
  * `/reading#<profile-id>` (spec §3): a profile's readings as a book, a new reading's menu and copy path, and paste-back.
@@ -456,6 +457,7 @@ onMount(() => {
 <a class="skip" href="#reading-page">Skip to the page</a>
 <div class="reading-screen">
   <ReadingBand {band} {still} />
+  {#if open}<ReadingThreads homes={band?.homes ?? null} redraw={page} />{/if}
   <header class="head">
     <a class="brand" href="/" aria-label="yuhd, home">
       <svg viewBox={MARK_VIEW_BOX} fill="none" aria-hidden="true">
```

`apps/web/src/components/reading/ReadingThreads.svelte`:

```svelte
<script lang="ts">
import { onMount } from 'svelte';
import { bodyOfId, type SkyBody } from '../../lib/chart/links';
import { type Hole, nodesMeeting, textHoles, wordBox } from '../../lib/chart/text-holes';
import { threadReach } from '../../lib/chart/threads';
import { BAND_HEIGHT, type Point } from '../../lib/reading/band';
import { markThread } from '../../lib/reading/threads';

/**
 * The threads from an open mark to its bodies on the band (the comps' decision 3), parted around the words they cross
 * (Sky Parts). A thread runs in the gap under its own line, so its own paragraph is never parted around. `redraw`
 * changes when the page does, so a thread from a mark that has gone goes with it.
 */
type Props = { homes: ReadonlyMap<SkyBody, Point> | null; redraw: unknown };
let { homes, redraw }: Props = $props();

/** The words a thread may cross on its way up: the running head and nav, the contents, the page's text. */
const WORDS = '.reading-screen :is(p, li, h1, h2, h3, blockquote, a, button)';
const OPEN = '.leaf .pt[aria-expanded="true"][data-status="found"]';

let threads = $state.raw<string[]>([]);
let start = $state.raw<Point | null>(null);
let holes = $state.raw<Hole[]>([]);
let view = $state.raw({ width: 0, height: 0 });
let frame = 0;
const uid = $props.id();

function bodiesOf(mark: Element): SkyBody[] {
  const ids = mark.getAttribute('data-ids')?.split(' ') ?? [];
  return [...new Set(ids.map(bodyOfId).filter((body) => body !== null))];
}

type Drawn = { threads: string[]; start: Point; holes: Hole[] };

/** The open mark's threads and the words they part around; none while no found mark below the band is open. */
function measure(): Drawn | null {
  const mark = document.querySelector(OPEN);
  const block = mark?.closest('p, li, blockquote');
  const leaf = mark?.closest('.leaf');
  if (!homes || !mark || !block || !leaf) return null;
  const box = mark.getBoundingClientRect();
  if (box.bottom < BAND_HEIGHT) return null;
  const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const room = {
    line: Number.parseFloat(getComputedStyle(block).lineHeight) || 32,
    pageRight: leaf.getBoundingClientRect().right,
  };
  const ends = bodiesOf(mark).flatMap((body) => homes?.get(body) ?? []);
  if (ends.length === 0) return null;
  const reach = threadReach([from, ...ends, { x: room.pageRight + 14, y: from.y }], view);
  const crossed = nodesMeeting(document.querySelectorAll(WORDS), reach).filter(
    (node) => !node.contains(block) && !block.contains(node),
  );
  return { threads: ends.map((to) => markThread(from, to, room)), start: from, holes: textHoles(crossed) };
}

function draw(): void {
  frame = 0;
  view = { width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
  const drawn = measure();
  threads = drawn?.threads ?? [];
  start = drawn?.start ?? null;
  holes = drawn?.holes ?? [];
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(draw);
}

onMount(() => {
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule);
  // A mark opens or closes on a click or a key: the page has changed by the next frame.
  addEventListener('click', schedule);
  addEventListener('keyup', schedule);
  return () => {
    removeEventListener('scroll', schedule);
    removeEventListener('resize', schedule);
    removeEventListener('click', schedule);
    removeEventListener('keyup', schedule);
    cancelAnimationFrame(frame);
  };
});

$effect(() => {
  void homes;
  void redraw;
  schedule();
});
</script>

<svg class="reading-threads" viewBox={`0 0 ${view.width} ${view.height}`} aria-hidden="true">
  <defs>
    <filter id="{uid}-feather" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="6" /></filter>
    <mask id="{uid}-parts" data-mask maskUnits="userSpaceOnUse" x="0" y="0" width={view.width} height={view.height}>
      <rect width={view.width} height={view.height} fill="#fff" />
      <g filter="url(#{uid}-feather)" fill="#000">
        {#each holes as hole, i (i)}<rect x={hole.x} y={hole.y} width={hole.width} height={hole.height} rx="6" />{/each}
      </g>
      <!-- Feathered alone, a small word's hole is never fully dark at its middle, and the thread shows through faintly. -->
      <g fill="#000">
        {#each holes as hole, i (i)}
          {@const word = wordBox(hole)}
          <rect x={word.x} y={word.y} width={word.width} height={word.height} />
        {/each}
      </g>
    </mask>
  </defs>
  <g mask="url(#{uid}-parts)">
    {#each threads as d, i (i)}<path class="thread" {d} data-reading-thread />{/each}
  </g>
  {#if start}<circle class="ring" cx={start.x} cy={start.y} r="9" />{/if}
</svg>

<style>
  .reading-threads {
    position: fixed;
    z-index: 5;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .thread {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.62;
    stroke-width: 1;
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.25;
  }

  @media print {
    .reading-threads {
      display: none;
    }
  }
</style>
```

`apps/web/src/lib/reading/threads.ts`:

```ts
import type { Point } from './band.ts';

const f = (n: number): string => n.toFixed(1);
/** How far under the middle of its mark a thread runs, as a share of the line: in the gap between two lines. */
const UNDER_LINE = 0.52;
/** How far past the page's edge a thread climbs, clear of the measure. */
const PAST_PAGE = 14;
/** A thread climbs straight until this far under its body, then bends to it. */
const BEND = 90;
/** It ends this far under its body's point, outside the ring the band draws around a lit body. */
const UNDER_BODY = 9;

/** The line height of the mark's paragraph, and the right edge of the page, in the window's pixels. */
export type ThreadRoom = { line: number; pageRight: number };

/**
 * A thread from an open mark to one of its bodies on the band (the comps' decision 3): it drops into the gap under the
 * mark's line, runs out past the page, climbs beside it and bends up to the body. A mark near the top never climbs down.
 */
export function markThread(mark: Point, body: Point, room: ThreadRoom): string {
  const below = mark.y + room.line * UNDER_LINE;
  const gap = room.pageRight + PAST_PAGE;
  const turned = below - 34;
  const bend = body.y + BEND;
  const climb = turned > bend ? ` V${f(bend)}` : '';
  return (
    `M${f(mark.x)} ${f(mark.y + 6)} V${f(below)} H${f(gap - 24)} ` +
    `C${f(gap)} ${f(below)}, ${f(gap)} ${f(below - 10)}, ${f(gap)} ${f(turned)}${climb} ` +
    `C${f(gap)} ${f(body.y + 30)}, ${f(body.x)} ${f(body.y + 40)}, ${f(body.x)} ${f(body.y + UNDER_BODY)}`
  );
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/threads.test.ts src/components/reading/ReadingThreads.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (57 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/Prose.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/components/reading/ReadingThreads.browser.test.ts apps/web/src/components/reading/ReadingThreads.svelte apps/web/src/lib/reading/threads.test.ts apps/web/src/lib/reading/threads.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/Prose.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/components/reading/ReadingThreads.browser.test.ts apps/web/src/components/reading/ReadingThreads.svelte apps/web/src/lib/reading/threads.test.ts apps/web/src/lib/reading/threads.ts
git commit -m "feat(web): an open mark threads up to its bodies on the sky band" -m "Opening a point of light draws a hairline from it, through the gap under its line and out past the page, up to each body its tags are about on the band (the comps' decision 3). The thread parts around the words it crosses on its way, as the chart page's threads do, and goes when the mark closes or the page turns." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 3: Which figure opens each page

"A frontispiece opens each page, drawn from the chart" (the comps' decision 2): the three traditions' charts on page one (the reading's key), the defined channels for the gifts, the dashas and luck pillars for this chapter, the year's arc for the year ahead, the question itself, and then and now. A reading's sections answer the prompt's parts in the order `prompt.ts` asks for them (the core, each question, their own question), so `frontispieces` gives the nth titled page the nth part's figure. The comps drew figures for those six only; a page for any other question, a section the prompt didn't ask for, a reading pasted with no prompt, or the gifts of a chart with no defined channel gets `charts`, the three charts lit where its tags fall. Words before the first section open the book with the key, which is never shown twice. `chartLight` reads where found tags fall: a center, a channel (and both its centers), a gate or activation's center, an authority's center; a graha's, the ascendant's or a house's sign; a pillar, its ten gods and hidden stems, the day master's pillar, both of a clash's.

**Files:**
- Create: `apps/web/src/lib/reading/frontis.ts`
- Test: `apps/web/src/lib/reading/frontis.test.ts`

**Interfaces:**
- Consumes: `BookPage` (plan 1b); `ReadingRequest`, `TickId` (plan 1a); `centerOf` (`bodygraph-geometry.ts`); `CENTER_NAMES`, `AUTHORITY_NAMES`, `SIGN_ORDER`, `isKey`, `Center`, `Sign`, `PillarName`, `HdAuthority` (`names.ts`).
- Produces: `Frontis` (`charts` with `key`, `channels`, `chapter`, `year`, `question` with `text`, `then`), `frontispieces(pages, request, envelope): Frontis[]` (one per page, then "Then and now"'s), `ChartLight` (`centers`, `channels` as `lo-hi`, `signs`, `pillars`), `chartLight(ids, envelope)` in `lib/reading/frontis.ts`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/frontis.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EXACT } from '../chart/testing.ts';
import { bookOf } from './book.ts';
import { chartLight, frontispieces } from './frontis.ts';
import { parseReading } from './markdown.ts';
import type { ReadingRequest } from './menu.ts';

const pagesOf = (titles: readonly (string | null)[]) =>
  bookOf(
    parseReading(titles.map((t) => (t === null ? 'A few words first.' : `## ${t}\n\nWords.`)).join('\n\n'), new Set()),
  ).pages;
const asked = (ticks: ReadingRequest['ticks'], question = ''): ReadingRequest => ({
  ticks,
  voice: 'gentle',
  question,
  child: false,
});
const kinds = (list: ReturnType<typeof frontispieces>) =>
  list.map((f) => (f.kind === 'charts' && f.key ? 'key' : f.kind));

describe('frontispieces', () => {
  it("opens page one with the reading's key, then each question's own figure, in the prompt's order", () => {
    // #given a reading of the core, three questions and the visitor's own question
    const pages = pagesOf(['The core', 'Your gifts', 'This chapter', 'The year ahead', 'Your question']);
    const list = frontispieces(pages, asked(['gifts', 'chapter', 'year'], 'Why do I keep starting over?'), EXACT);
    // #then each page has its figure, and "Then and now" ends the book
    expect(kinds(list)).toEqual(['key', 'channels', 'chapter', 'year', 'question', 'then']);
    expect(list[4]).toEqual({ kind: 'question', text: 'Why do I keep starting over?' });
  });

  it('draws the three charts for a question the comps gave no figure of its own', () => {
    const list = frontispieces(pagesOf(['The core', 'The shadow']), asked(['shadow']), EXACT);
    expect(kinds(list)).toEqual(['key', 'charts', 'then']);
  });

  it('reads a reading pasted with no prompt as the key, then the three charts on every page', () => {
    expect(kinds(frontispieces(pagesOf(['One', 'Two', 'Three']), null, EXACT))).toEqual([
      'key',
      'charts',
      'charts',
      'then',
    ]);
  });

  it('gives an untitled opening the key, and never shows the key twice', () => {
    const list = frontispieces(pagesOf([null, 'The core', 'Your gifts']), asked(['gifts']), EXACT);
    expect(kinds(list)).toEqual(['key', 'charts', 'channels', 'then']);
  });

  it('draws the three charts on the gifts page of a chart with no defined channel', () => {
    // #given a chart with no channel defined, as a Reflector's
    const open = { ...EXACT, humanDesign: { ...EXACT.humanDesign, channels: [] } };
    // #then its gifts page keeps a figure, the three charts
    expect(kinds(frontispieces(pagesOf(['The core', 'Your gifts']), asked(['gifts']), open))).toEqual([
      'key',
      'charts',
      'then',
    ]);
  });

  it('gives sections beyond the ones the prompt asked for the three charts', () => {
    expect(kinds(frontispieces(pagesOf(['The core', 'Your gifts', 'A word more']), asked(['gifts']), EXACT))).toEqual([
      'key',
      'channels',
      'charts',
      'then',
    ]);
  });
});

describe('chartLight', () => {
  it('lights a cited center, and a cited channel with both its centers', () => {
    const light = chartLight(['hd:center:ajna:defined', 'hd:channel:1-8'], EXACT);
    expect([[...light.centers].sort(), [...light.channels]]).toEqual([['ajna', 'g', 'throat'], ['1-8']]);
  });

  it("lights the center a cited gate or activation sits in, and an authority's center", () => {
    const light = chartLight(['hd:gate:58', 'hd:personality:sun:58.6', 'hd:authority:emotional'], EXACT);
    expect([...light.centers].sort()).toEqual(['root', 'solar-plexus']);
  });

  it("lights the sign a cited graha, the ascendant or a house's lord stands in", () => {
    // #given the Moon's sign, Saturn's house, and the lord of the house Saturn stands in
    const light = chartLight(['jy:moon:sign:taurus', 'jy:saturn:house:5', 'jy:house:5:lord:saturn'], EXACT);
    // #then the Moon's sign and Saturn's sign are lit, the fifth house being Saturn's
    expect([...light.signs].sort()).toEqual(['capricorn', 'taurus']);
  });

  it("lights a cited pillar, its ten gods and hidden stems, the day master's pillar and both of a clash's", () => {
    const light = chartLight(['bz:ten-god:hour:zheng-cai', 'bz:day-master:geng', 'bz:clash:year-month'], EXACT);
    expect([...light.pillars].sort()).toEqual(['day', 'hour', 'month', 'year']);
  });

  it("lights nothing for a reading's other tags", () => {
    const light = chartLight(['hd:type:manifestor', 'jy:dasha:jupiter', 'jy:moon:d9:virgo', 'bz:luck:yi-you'], EXACT);
    expect([light.centers.size, light.channels.size, light.signs.size, light.pillars.size]).toEqual([0, 0, 0, 0]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/frontis.test.ts`
Expected: FAIL: "Cannot find module './frontis.ts'".

- [ ] **Step 3: Write the code**

`apps/web/src/lib/reading/frontis.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { centerOf } from '../chart/bodygraph-geometry.ts';
import {
  AUTHORITY_NAMES,
  CENTER_NAMES,
  type Center,
  type HdAuthority,
  isKey,
  type PillarName,
  SIGN_ORDER,
  type Sign,
} from '../chart/names.ts';
import type { BookPage } from './book.ts';
import type { ReadingRequest, TickId } from './menu.ts';

/**
 * The figure drawn from the chart that opens a page (the comps' decision 2). `charts` is the three traditions' own
 * charts, lit where the page's tags fall; on page one they are the reading's key, their names led by their marks.
 */
export type Frontis =
  | { kind: 'charts'; key: boolean }
  | { kind: 'channels' }
  | { kind: 'chapter' }
  | { kind: 'year' }
  | { kind: 'question'; text: string }
  | { kind: 'then' };

/** What the prompt asked to be written, section by section: the core, each question in turn, then their own question. */
type Part = 'core' | TickId | 'question';

function figureFor(part: Part | undefined, request: ReadingRequest | null, envelope: ChartEnvelope): Frontis {
  if (part === 'gifts' && (envelope.humanDesign.channels ?? []).length > 0) return { kind: 'channels' };
  if (part === 'chapter' || part === 'year') return { kind: part };
  if (part === 'question' && request) return { kind: 'question', text: request.question.trim() };
  return { kind: 'charts', key: false };
}

/**
 * One figure for each page and one for "Then and now". The sections answer the prompt's parts in its order (`prompt.ts`
 * asks for them so), so the nth titled page is the nth part. Words before the first section open the book with the
 * key; a section the prompt didn't ask for, or a reading pasted with no prompt, gets the three charts.
 */
export function frontispieces(
  pages: readonly BookPage[],
  request: ReadingRequest | null,
  envelope: ChartEnvelope,
): Frontis[] {
  const parts: Part[] = request
    ? ['core', ...request.ticks, ...(request.question.trim() ? ['question' as const] : [])]
    : [];
  let titled = 0;
  const nextPart = (): Part | undefined => {
    const part = request ? parts[titled] : titled === 0 ? 'core' : undefined;
    titled += 1;
    return part;
  };
  let keyed = false;
  const figures = pages.map((page): Frontis => {
    const part = page.title === null ? 'core' : nextPart();
    if (part === 'core' && !keyed) {
      keyed = true;
      return { kind: 'charts', key: true };
    }
    return figureFor(part === 'core' ? undefined : part, request, envelope);
  });
  return [...figures, { kind: 'then' }];
}

/** The parts of the three charts a page's tags fall on: the bodygraph's centers and channels, signs, pillars. */
export type ChartLight = {
  centers: ReadonlySet<Center>;
  /** As `lo-hi`, the way the IDs name them. */
  channels: ReadonlySet<string>;
  signs: ReadonlySet<Sign>;
  pillars: ReadonlySet<PillarName>;
};

/** Where an authority is felt, for the authorities that have a center of their own. */
const AUTHORITY_CENTERS: Readonly<Partial<Record<HdAuthority, Center>>> = {
  emotional: 'solar-plexus',
  sacral: 'sacral',
  splenic: 'spleen',
  'ego-manifested': 'heart',
  'ego-projected': 'heart',
  'self-projected': 'g',
};
const PILLAR_NAMES: readonly PillarName[] = ['year', 'month', 'day', 'hour'];
const isPillar = (name: string): name is PillarName => PILLAR_NAMES.some((p) => p === name);
/** The center a gate sits in; none for a number that is no gate. */
function centerAt(text: string): Center | null {
  const gate = Number.parseInt(text, 10);
  return gate >= 1 && gate <= 64 ? centerOf(gate) : null;
}

/** The parts of the charts some found tags fall on (the comps' decision 2: a figure "drawn from the chart"). */
export function chartLight(ids: readonly string[], envelope: ChartEnvelope): ChartLight {
  const centers = new Set<Center>();
  const channels = new Set<string>();
  const signs = new Set<Sign>();
  const pillars = new Set<PillarName>();
  const signOf = (graha: string): Sign | null => envelope.jyotish.grahas.find((g) => g.graha === graha)?.sign ?? null;
  const lagna = envelope.jyotish.lagna?.sign ?? null;
  const houseSign = (house: number): Sign | null =>
    lagna === null ? null : (SIGN_ORDER[(SIGN_ORDER.indexOf(lagna) + house - 1) % 12] ?? null);
  const light = <T>(set: Set<T>, value: T | null | undefined): void => {
    if (value !== null && value !== undefined) set.add(value);
  };
  for (const id of ids) {
    const [system, field = '', third = '', fourth = ''] = id.split(':');
    if (system === 'hd') {
      if (field === 'center' && isKey(CENTER_NAMES, third)) light(centers, third);
      else if (field === 'channel') {
        const [lo = '', hi = ''] = third.split('-');
        channels.add(third);
        light(centers, centerAt(lo));
        light(centers, centerAt(hi));
      } else if (field === 'gate') light(centers, centerAt(third));
      else if (field === 'personality' || field === 'design') light(centers, centerAt(fourth));
      else if (field === 'authority' && isKey(AUTHORITY_NAMES, third)) light(centers, AUTHORITY_CENTERS[third]);
    } else if (system === 'jy') {
      if (field === 'lagna' && (third === 'sign' || third === 'nakshatra')) light(signs, lagna);
      else if (field === 'house') light(signs, houseSign(Number.parseInt(third, 10)));
      else if (['sign', 'house', 'dignity', 'nakshatra', 'retrograde', 'vargottama'].includes(third)) {
        light(signs, signOf(field));
      }
    } else if (system === 'bz') {
      if ((field === 'pillar' || field === 'ten-god' || field === 'hidden') && isPillar(third)) pillars.add(third);
      else if (field === 'day-master') pillars.add('day');
      else if (field === 'clash') for (const name of third.split('-')) if (isPillar(name)) pillars.add(name);
    }
  }
  return { centers, channels, signs, pillars };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node src/lib/reading/frontis.test.ts`
Expected: PASS. (11 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/lib/reading/frontis.test.ts apps/web/src/lib/reading/frontis.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/lib/reading/frontis.test.ts apps/web/src/lib/reading/frontis.ts
git commit -m "feat(web): each page of a reading knows the figure that opens it" -m "A reading's sections answer the prompt's parts in order, so the nth section is the core, a question or the visitor's own question; each gets its figure from the comps (decision 2), and a page's found tags light the parts of the three charts they fall on. A reading pasted with no prompt opens with the key and then draws the three charts." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 4: The figures of the chart

Task 3 said which figure opens each page; this task draws the two drawn from the charts themselves, on 3a's geometry as the comps' notes ask ("the build reuses 3a's `bodygraph-geometry.ts`, `rasi-geometry.ts` and the BaZi figure, scaled down"). `FrontisCharts` draws the three charts small, side by side: the bodygraph with every channel faint, the defined channels and centers in soft light, and the cited ones lit; the South Indian chart with a point for each graha in its sign, the ascendant's cell marked, and the cited signs lit with their grahas named; the four pillars with their characters, an unknown hour left empty and dashed, the cited pillars lit (their group's class is `bz-pillar`: the home page's global `.pillar` is a bordered grid). On page one each name is led by its tradition's mark (decision 4: the reading's key). `FrontisChannels` draws the gifts page's figure: the bodygraph with its defined channels lit and each named beside it, counted in words. `ReadingBook` takes a `figure` snippet and renders it above each page's heading; `ReadingPage` gives it the figure Task 3 chose, lit by the page's found tags through `chartLight`. Both figures are hidden from screen readers: every fact they show is in the marks' notes.

**Files:**
- Create: `apps/web/src/components/reading/FrontisChannels.svelte`
- Create: `apps/web/src/components/reading/FrontisCharts.svelte`
- Modify: `apps/web/src/components/reading/ReadingBook.svelte`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/FrontisChannels.browser.test.ts`, `apps/web/src/components/reading/FrontisCharts.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`

**Interfaces:**
- Consumes: `Frontis`, `frontispieces`, `ChartLight`, `chartLight` (Task 3); `citationsOf` (Task 1); `CENTER_ORDER`, `CHANNELS`, `centerPath`, `channelPath` (`bodygraph-geometry.ts`); `SIGNS`, `southCell` (`rasi-geometry.ts`); `GRAHA_SHORT`, `STEMS`, `BRANCHES` (`names.ts`); `Mark.svelte` (plan 1b).
- Produces: `FrontisCharts.svelte` (`envelope`, `light`, `key`), `FrontisChannels.svelte` (`envelope`); `ReadingBook`'s `figure?: Snippet<[number]>`; `ReadingPage`'s `frontis`, `foundOn(at)` and `figure` snippet.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/FrontisChannels.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT } from '../../lib/chart/testing';
import FrontisChannels from './FrontisChannels.svelte';

describe('the gifts page’s figure', () => {
  it('lights every defined channel in the bodygraph, and names each beside it', async () => {
    // #given a chart with channels 1–8, 11–56 and 21–45 defined
    const { container } = await render(FrontisChannels, { envelope: EXACT });
    // #then the three are lit and named, and the caption counts them
    expect(container.querySelectorAll('.channel.lit').length).toBe(3);
    for (const name of ['channel 1–8', 'channel 11–56', 'channel 21–45']) {
      await expect.element(page.getByText(name)).toBeInTheDocument();
    }
    await expect.element(page.getByText('three channels')).toBeInTheDocument();
  });

  it('says one channel in the singular', async () => {
    await render(FrontisChannels, {
      envelope: { ...EXACT, humanDesign: { ...EXACT.humanDesign, channels: [[1, 8]] } },
    });
    await expect.element(page.getByText('one channel', { exact: true })).toBeInTheDocument();
  });
});
```

`apps/web/src/components/reading/FrontisCharts.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import { chartLight } from '../../lib/reading/frontis';
import FrontisCharts from './FrontisCharts.svelte';

const lit = (root: Element, part: string) =>
  [...root.querySelectorAll(`[data-${part}].lit`)].map((n) => n.getAttribute(`data-${part}`));

describe('the three charts that open a page', () => {
  it("lights the parts of each chart the page's tags fall on", async () => {
    // #given a page citing the G center, the Moon's sign and the day pillar
    const light = chartLight(['hd:center:g:defined', 'jy:moon:sign:taurus', 'bz:pillar:day:geng-wu'], EXACT);
    const { container } = await render(FrontisCharts, { envelope: EXACT, light, key: false });
    // #then each is lit in its chart, and nothing else is
    expect([lit(container, 'center'), lit(container, 'sign'), lit(container, 'pillar')]).toEqual([
      ['g'],
      ['taurus'],
      ['day'],
    ]);
    // #and the lit sign names its grahas
    expect(container.querySelector('.grahas')?.textContent).toContain('Mo');
  });

  it("draws each chart as it is: the defined centers, a point for each graha, the four pillars' characters", async () => {
    const { container } = await render(FrontisCharts, { envelope: EXACT, light: chartLight([], EXACT), key: false });
    const defined = EXACT.humanDesign.centers.filter((c) => c.state === 'defined').map((c) => c.center);
    const drawn = [...container.querySelectorAll('[data-center].defined')].map((n) => n.getAttribute('data-center'));
    expect(drawn.sort()).toEqual(defined.sort());
    expect(container.querySelectorAll('.graha').length).toBe(EXACT.jyotish.grahas.filter((g) => g.sign).length);
    expect(container.querySelector('[data-pillar="day"]')?.textContent).toContain('庚');
  });

  it("leads each chart's name with its tradition's mark on page one, the reading's key", async () => {
    const key = await render(FrontisCharts, { envelope: EXACT, light: chartLight([], EXACT), key: true });
    const plain = await render(FrontisCharts, { envelope: EXACT, light: chartLight([], EXACT), key: false });
    const marks = (root: Element) =>
      [...root.querySelectorAll('figcaption [data-tradition]')].map((n) => n.getAttribute('data-tradition'));
    expect([marks(key.container), marks(plain.container)]).toEqual([['hd', 'jy', 'bz'], []]);
  });

  it('leaves the hour pillar empty, and marks no ascendant, for an unknown birth time', async () => {
    const { container } = await render(FrontisCharts, { envelope: WINDOW, light: chartLight([], WINDOW), key: false });
    expect([
      container.querySelector('[data-pillar="hour"]')?.textContent?.trim(),
      container.querySelector('[data-lagna]'),
    ]).toEqual(['', null]);
  });
});
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index e439658..ad9f084 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -175,6 +175,26 @@ describe('the reading page', () => {
     await expect.poll(threads).toBe(0);
   });
 
+  it("opens page one with the three charts as the reading's key, and the gifts page with its channels", async () => {
+    // #given a kept reading of the core and the gifts, as its prompt asked
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
+      text: '# Two pages\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧.\n\n## Your gifts\n\nYou go first ⟦hd:channel:1-8⟧.',
+      ids: IDS,
+    });
+    await openPage(profile, { readings: [reading] });
+    // #then page one draws the three charts, their names led by their marks
+    await expect.poll(() => document.querySelectorAll('.leaf figcaption [data-tradition]').length).toBe(3);
+    // #when the page is turned to the gifts
+    await page.getByRole('button', { name: 'On to Your gifts' }).click();
+    // #then the gifts page draws its channels
+    await expect.element(page.getByText('channel 1–8')).toBeInTheDocument();
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/FrontisCharts.browser.test.ts src/components/reading/FrontisChannels.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: the two figures' imports, and the page's figure test ("expected +0 to be 3").

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/FrontisChannels.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { CENTER_ORDER, CHANNELS, centerPath, channelPath } from '../../lib/chart/bodygraph-geometry';

/** The gifts page's figure (the comps' decision 2): the bodygraph with its defined channels lit, each named beside it. */
type Props = { envelope: ChartEnvelope };
let { envelope }: Props = $props();

const COUNTS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const channels = $derived(envelope.humanDesign.channels ?? []);
const lit = $derived(new Set(channels.map(([lo, hi]) => `${lo}-${hi}`)));
const defined = $derived(
  new Set(envelope.humanDesign.centers.filter((c) => c.state === 'defined').map((c) => c.center)),
);
const counted = $derived(
  `${COUNTS[channels.length - 1] ?? channels.length} channel${channels.length === 1 ? '' : 's'}`,
);
</script>

<figure class="channels" aria-hidden="true">
  <svg viewBox="96 8 328 548">
    {#each CHANNELS as [lo, hi] (`${lo}-${hi}`)}
      <path class="channel" class:lit={lit.has(`${lo}-${hi}`)} d={channelPath(lo, hi)}></path>
    {/each}
    {#each CENTER_ORDER as center (center)}
      <path class="center" class:defined={defined.has(center)} d={centerPath(center)}></path>
    {/each}
  </svg>
  <ul>
    {#each channels as [lo, hi] (`${lo}-${hi}`)}<li>channel {lo}–{hi}</li>{/each}
  </ul>
  <figcaption>{counted}</figcaption>
</figure>

<style>
  .channels {
    display: grid;
    grid-template-columns: auto 1fr;
    column-gap: 36px;
    align-items: center;
    margin: 0 0 30px;
  }

  svg {
    display: block;
    width: 150px;
    height: auto;
    overflow: visible;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    font-size: 17px;
    font-style: italic;
    line-height: 1.7;
    color: var(--arc);
  }

  figcaption {
    grid-column: 1 / -1;
    margin-top: 12px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }

  .center {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .center.defined {
    fill: var(--arc);
    fill-opacity: 0.12;
    stroke: var(--arc-soft);
  }

  .channel {
    fill: none;
    stroke: var(--ink-4);
    stroke-opacity: 0.5;
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .channel.lit {
    stroke: var(--arc);
    stroke-opacity: 0.9;
    stroke-width: 1.8px;
  }

  @media (max-width: 859.98px) {
    .channels {
      column-gap: 24px;
    }

    svg {
      width: 112px;
    }
  }
</style>
```

`apps/web/src/components/reading/FrontisCharts.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { CENTER_ORDER, CHANNELS, centerPath, channelPath } from '../../lib/chart/bodygraph-geometry';
import { BRANCHES, GRAHA_SHORT, type PillarName, STEMS } from '../../lib/chart/names';
import { SIGNS, southCell } from '../../lib/chart/rasi-geometry';
import type { ChartLight } from '../../lib/reading/frontis';
import Mark from './Mark.svelte';

/**
 * The three traditions' charts, small, opening a page (the comps' decision 2): the bodygraph with its defined centers
 * and channels, the South Indian chart with its grahas, and the four pillars, each lit where the page's tags fall. On
 * page one they are the reading's key, each name led by its tradition's mark.
 */
type Props = { envelope: ChartEnvelope; light: ChartLight; key: boolean };
let { envelope, light, key }: Props = $props();

const PILLARS: readonly PillarName[] = ['hour', 'day', 'month', 'year'];
const hd = $derived(envelope.humanDesign);
const defined = $derived(new Set(hd.centers.filter((c) => c.state === 'defined').map((c) => c.center)));
const definedChannels = $derived(new Set((hd.channels ?? []).map(([lo, hi]) => `${lo}-${hi}`)));
const lagna = $derived(envelope.jyotish.lagna?.sign ?? null);
const grahasIn = $derived(
  new Map(SIGNS.map((sign) => [sign, envelope.jyotish.grahas.filter((g) => g.sign === sign).map((g) => g.graha)])),
);
</script>

<div class="charts" aria-hidden="true">
  <figure>
    <svg viewBox="96 8 328 548">
      {#each CHANNELS as [lo, hi] (`${lo}-${hi}`)}
        <path
          class="channel"
          class:defined={definedChannels.has(`${lo}-${hi}`)}
          class:lit={light.channels.has(`${lo}-${hi}`)}
          d={channelPath(lo, hi)}
        ></path>
      {/each}
      {#each CENTER_ORDER as center (center)}
        <path
          class="center"
          class:defined={defined.has(center)}
          class:lit={light.centers.has(center)}
          d={centerPath(center)}
          data-center={center}
        ></path>
      {/each}
    </svg>
    <figcaption>{#if key}<Mark tradition="hd" />{/if}human design</figcaption>
  </figure>
  <figure>
    <svg viewBox="-4 -4 488 488">
      <rect class="frame" x="0" y="0" width="480" height="480"></rect>
      {#each SIGNS as sign (sign)}
        {@const cell = southCell(sign)}
        {@const grahas = grahasIn.get(sign) ?? []}
        <rect class="cell" class:lit={light.signs.has(sign)} x={cell.x} y={cell.y} width="120" height="120" data-sign={sign}></rect>
        {#if sign === lagna}
          <path class="lagna" d={`M${cell.x} ${cell.y + 36} L${cell.x + 36} ${cell.y}`} data-lagna></path>
        {/if}
        {#if light.signs.has(sign)}
          <text class="grahas" x={cell.x + 60} y={cell.y + 72}>{grahas.map((g) => GRAHA_SHORT[g]).join(' ')}</text>
        {:else}
          {#each grahas as graha, i (graha)}
            <circle class="graha" cx={cell.x + 60 + (i - (grahas.length - 1) / 2) * 18} cy={cell.y + 60} r="5"></circle>
          {/each}
        {/if}
      {/each}
    </svg>
    <figcaption>{#if key}<Mark tradition="jy" />{/if}jyotish</figcaption>
  </figure>
  <figure>
    <svg viewBox="-2 -2 166 104">
      {#each PILLARS as name, i (name)}
        {@const p = envelope.bazi.pillars[name]}
        <g class="bz-pillar" class:lit={light.pillars.has(name)} class:unknown={!p} data-pillar={name}>
          <rect x={i * 42} y="0" width="36" height="100" rx="4"></rect>
          {#if p}
            <text x={i * 42 + 18} y="40" lang="zh-Hans">{STEMS[p.stem].han}</text>
            <text x={i * 42 + 18} y="82" lang="zh-Hans">{BRANCHES[p.branch].han}</text>
          {/if}
        </g>
      {/each}
    </svg>
    <figcaption>{#if key}<Mark tradition="bz" />{/if}bazi</figcaption>
  </figure>
</div>

<style>
  .charts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px;
    align-items: end;
    margin: 0 0 30px;
    --mark-fill: var(--arc-soft);
  }

  figure {
    display: grid;
    justify-items: center;
    gap: 10px;
    margin: 0;
  }

  svg {
    display: block;
    width: 100%;
    max-width: 132px;
    height: auto;
    max-height: 132px;
    overflow: visible;
  }

  figcaption {
    display: inline-flex;
    white-space: nowrap;
    gap: 7px;
    align-items: center;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }

  .center,
  .cell,
  .frame,
  .bz-pillar rect {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .center.defined {
    fill: var(--arc);
    fill-opacity: 0.12;
    stroke: var(--arc-soft);
  }

  .center.lit,
  .cell.lit,
  .bz-pillar.lit rect {
    fill: var(--arc);
    fill-opacity: 0.22;
    stroke: var(--arc);
  }

  .channel {
    fill: none;
    stroke: var(--ink-4);
    stroke-width: 1.4px;
    vector-effect: non-scaling-stroke;
  }

  .channel {
    stroke-opacity: 0.5;
  }

  .channel.defined {
    stroke: var(--arc-soft);
    stroke-opacity: 0.6;
  }

  .channel.lit {
    stroke: var(--arc);
    stroke-opacity: 0.9;
  }

  .lagna {
    stroke: var(--ink-3);
    stroke-width: 1px;
    vector-effect: non-scaling-stroke;
  }

  .graha {
    fill: var(--ink-3);
  }

  .grahas {
    font-size: 34px;
    font-style: italic;
    fill: var(--arc);
    text-anchor: middle;
  }

  .bz-pillar text {
    font-family: var(--face-han);
    font-size: 26px;
    fill: var(--ink-2);
    text-anchor: middle;
  }

  .bz-pillar.lit text {
    fill: var(--arc);
  }

  .bz-pillar.unknown rect {
    stroke-dasharray: 3 4;
  }

  @media (max-width: 859.98px) {
    .charts {
      gap: 14px;
    }

    figcaption {
      gap: 5px;
      font-size: 11px;
      letter-spacing: 0.08em;
    }
  }
</style>
```

`apps/web/src/components/reading/ReadingBook.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.svelte b/apps/web/src/components/reading/ReadingBook.svelte
index 80591e2..2ec9d3b 100644
--- a/apps/web/src/components/reading/ReadingBook.svelte
+++ b/apps/web/src/components/reading/ReadingBook.svelte
@@ -18,6 +18,8 @@ type Props = {
   notice?: string | null;
   pages: readonly BookPage[];
   last: Snippet;
+  /** The figure that opens a page, by its number ("Then and now" is the last). */
+  figure?: Snippet<[number]>;
   page?: number;
   facts: ReadonlyMap<string, readonly PromptFact[]>;
   place: (id: string) => Place;
@@ -31,6 +33,7 @@ let {
   notice = null,
   pages,
   last,
+  figure,
   page = $bindable(0),
   facts,
   place,
@@ -69,6 +72,7 @@ function key(event: KeyboardEvent): void {
 <article class="leaf" bind:this={leaf} use:swipe={(direction) => void turn(page + direction)}>
   {#key page}
     <div class="sheet" in:fade={{ duration: still ? 0 : 420 }}>
+      {@render figure?.(page)}
       {#if page === 0}
         <h1 tabindex="-1" bind:this={heading}>{title}</h1>
         <p class="sub">{sub}</p>
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index dda9d50..b619bb8 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -10,8 +10,9 @@ import { engineFailureMessage } from '../../lib/engine/engine-messages';
 import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
 import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
 import { bandOf, citedBodies, movingBodies } from '../../lib/reading/band';
-import { bookOf, pageTitles } from '../../lib/reading/book';
+import { bookOf, citationsOf, pageTitles } from '../../lib/reading/book';
 import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
+import { chartLight, frontispieces } from '../../lib/reading/frontis';
 import { parseReading } from '../../lib/reading/markdown';
 import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, VOICES } from '../../lib/reading/menu';
 import { type Place, placeNow, readingFacts } from '../../lib/reading/notes';
@@ -33,6 +34,8 @@ import { displayName, openProfileStore, type Profile, type ProfileStore } from '
 import EngineFailure from '../chart/EngineFailure.svelte';
 import BackMatter from './BackMatter.svelte';
 import Contents from './Contents.svelte';
+import FrontisChannels from './FrontisChannels.svelte';
+import FrontisCharts from './FrontisCharts.svelte';
 import Keepsake from './Keepsake.svelte';
 import Menu from './Menu.svelte';
 import PasteBack from './PasteBack.svelte';
@@ -153,6 +156,10 @@ const lit = $derived(
     : [],
 );
 const band = $derived(positions && view > 0 ? bandOf(positions, lit, view) : null);
+const frontis = $derived(openBook && envelope ? frontispieces(openBook.pages, open?.request ?? null, envelope) : []);
+/** The found tags of a page, for the parts of its figure they light. */
+const foundOn = (at: number): string[] =>
+  citationsOf(openBook?.pages[at]?.blocks ?? []).flatMap((c) => (c.status === 'found' ? [c.id] : []));
 const name = $derived(profile ? displayName(profile) : '');
 const keptOn = (record: ReadingRecord): string =>
   birthDate(localDate(new Date(record.keptAt ?? record.createdAt), timeZone));
@@ -439,6 +446,17 @@ onMount(() => {
 });
 </script>
 
+{#snippet figure(at: number)}
+  {@const shown = frontis[at]}
+  {#if shown && envelope}
+    {#if shown.kind === 'charts'}
+      <FrontisCharts {envelope} light={chartLight(foundOn(at), envelope)} key={shown.key} />
+    {:else if shown.kind === 'channels'}
+      <FrontisChannels {envelope} />
+    {/if}
+  {/if}
+{/snippet}
+
 {#snippet back()}
   {#if open}
     <BackMatter
@@ -525,6 +543,7 @@ onMount(() => {
               notice={open.ids === null ? (unchecked.has(open.id) || status === 'failed' ? CANT_CHECK : CHECKING) : notice}
               pages={openBook.pages}
               last={back}
+              {figure}
               facts={openFacts}
               {place}
               {href}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project browser src/components/reading/FrontisCharts.browser.test.ts src/components/reading/FrontisChannels.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (62 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/FrontisChannels.browser.test.ts apps/web/src/components/reading/FrontisChannels.svelte apps/web/src/components/reading/FrontisCharts.browser.test.ts apps/web/src/components/reading/FrontisCharts.svelte apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/FrontisChannels.browser.test.ts apps/web/src/components/reading/FrontisChannels.svelte apps/web/src/components/reading/FrontisCharts.browser.test.ts apps/web/src/components/reading/FrontisCharts.svelte apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte
git commit -m "feat(web): each page of a reading opens with a figure drawn from the chart" -m "Page one opens with the three traditions' charts, small and lit where its tags fall, each name led by its tradition's mark: the reading's key (the comps' decisions 2 and 4). The gifts page draws the bodygraph with its defined channels lit and named; any other question's page draws the three charts lit by its own tags." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 5: The figures of time

Three of the comps' frontispieces are drawn from time (decision 2). This chapter: `chapterOf` lays the maha dashas and the luck pillars along sixty years (from the birth, or from 45 years before the reading for an older reader), lights the dasha and the pillar the reading was written in, and sets "you are here" at the reading's `asOfUtc`, not today: a kept reading shows its own moment, and "Then and now" says what has moved since. The year ahead: `yearEvents` reads the dated turns the model was given from the reading's own prompt (`prompt.ts`'s "The next 12 months", `- Month D, YYYY: … ⟦id⟧`), each named short by its tag ("Jupiter into Cancer", "Rahu begins", 丁未); a reading pasted with no prompt reads today's (ruling 4 of plan 1b). `yearArc` places them along an arc of twelve months, lights the ones the page cites, shows a weeks-long pratyantar dasha only when cited, and names the turns above and below the arc, a name taking the other side when its own is taken and none when neither has room; a narrow page names only the cited turns. A chart with no luck pillars (no sex was given) draws the dashas alone. The question: the question itself, as it was asked, left in the accessibility tree since the page shows it nowhere else. The chapter and the year are laid out at the page's own width, so their names keep their size on a phone.

**Files:**
- Create: `apps/web/src/components/reading/FrontisChapter.svelte`
- Create: `apps/web/src/components/reading/FrontisQuestion.svelte`
- Create: `apps/web/src/components/reading/FrontisYear.svelte`
- Create: `apps/web/src/lib/reading/time-figures.ts`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/FrontisTime.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/reading/time-figures.test.ts`

**Interfaces:**
- Consumes: `Frontis` (Task 3); `ReadingPage`'s `figure` snippet and `foundOn` (Task 4); `skyMoment` (`birth-sky.ts`); `GRAHA_NAMES`, `SIGN_NAMES`, `STEMS`, `BRANCHES`, `isKey` (`names.ts`); `hanSegments` (`han.ts`).
- Produces: `YearEvent`, `yearEvents(prompt)`, `ArcTurn`, `YearArc`, `yearArc(events, asOfUtc, width, cited)`, `ChapterSpan`, `ChapterPillar`, `Chapter`, `chapterOf(envelope, asOfUtc, width)` in `lib/reading/time-figures.ts`; `FrontisChapter.svelte` (`envelope`, `asOfUtc`), `FrontisYear.svelte` (`events`, `asOfUtc`, `cited`), `FrontisQuestion.svelte` (`text`); `ReadingPage`'s `year`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/FrontisTime.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT } from '../../lib/chart/testing';
import type { YearEvent } from '../../lib/reading/time-figures';
import FrontisChapter from './FrontisChapter.svelte';
import FrontisQuestion from './FrontisQuestion.svelte';
import FrontisYear from './FrontisYear.svelte';

const EVENTS: YearEvent[] = [
  { date: '2027-01-24', id: 'jy:transit:jupiter:cancer', label: 'Jupiter into Cancer' },
  { date: '2027-02-04', id: 'bz:annual:2027:ding-wei', label: '丁未' },
];

describe('the figures of time', () => {
  it('draws this chapter: the dashas and luck pillars, the current ones lit, and where the reading stands', async () => {
    const { container } = await render(FrontisChapter, { envelope: EXACT, asOfUtc: '2026-12-18T00:00:00Z' });
    await expect.element(page.getByText('you are here')).toBeInTheDocument();
    expect([...container.querySelectorAll('text.lit')].map((t) => t.textContent)).toEqual([
      'Jupiter',
      '乙酉',
      'you are here',
    ]);
    await expect.element(page.getByText('maha dashas, then luck pillars')).toBeInTheDocument();
  });

  it('names only the dashas for a chart with no luck pillars', async () => {
    const noLuck = { ...EXACT, bazi: { ...EXACT.bazi, luck: null } };
    const { container } = await render(FrontisChapter, { envelope: noLuck, asOfUtc: '2026-12-18T00:00:00Z' });
    await expect.element(page.getByText('maha dashas', { exact: true })).toBeInTheDocument();
    expect(container.querySelectorAll('text[lang="zh-Hans"]').length).toBe(0);
  });

  it('draws the year ahead as an arc of its dated turns, the cited ones lit, every one named on a wide page', async () => {
    // #given a page 660 pixels wide
    const target = document.body.appendChild(document.createElement('div'));
    target.style.width = '660px';
    // #when the year is drawn (`events` is also one of Svelte's mount options, so the props are passed as props)
    const { container } = await render(FrontisYear, {
      target,
      props: { events: EVENTS, asOfUtc: '2026-12-18T00:00:00Z', cited: new Set(['jy:transit:jupiter:cancer']) },
    });
    // #then the cited turn is lit, and the year pillar is named too, in its own characters
    await expect.element(page.getByText('Jupiter into Cancer')).toBeInTheDocument();
    expect([...container.querySelectorAll('circle.lit')].length).toBe(1);
    await expect.poll(() => container.querySelector('text[lang="zh-Hans"]')?.textContent).toBe('丁未');
    target.remove();
  });

  it('sets the question in the words it was asked, for every reader', async () => {
    const { container } = await render(FrontisQuestion, { text: 'Why do I keep starting over?' });
    await expect.element(page.getByText('Why do I keep starting over?')).toBeVisible();
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index ad9f084..448369f 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -195,6 +195,28 @@ describe('the reading page', () => {
     await expect.element(page.getByText('channel 1–8')).toBeInTheDocument();
   });
 
+  it('opens the chapter page with its dashas and luck pillars, and the question page with the question asked', async () => {
+    // #given a kept reading of the core, this chapter and a question of their own
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      request: { ticks: ['chapter'], voice: 'gentle', question: 'Why do I keep starting over?', child: false },
+      text: '# Three pages\n\n## The core\n\nYou begin.\n\n## This chapter\n\nJupiter ⟦jy:dasha:jupiter⟧.\n\n## The question\n\nBecause.',
+      ids: IDS,
+    });
+    await openPage(profile, { readings: [reading] });
+    // #when the chapter page is turned to
+    await page.getByRole('button', { name: 'On to This chapter' }).click();
+    // #then it shows where the reading stands
+    await expect.element(page.getByText('you are here')).toBeInTheDocument();
+    // #when the question page is turned to
+    await page.getByRole('button', { name: 'On to The question' }).click();
+    // #then it opens with the question
+    await expect.element(page.getByText('Why do I keep starting over?')).toBeVisible();
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/lib/reading/time-figures.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { EXACT } from '../chart/testing.ts';
import { chapterOf, yearArc, yearEvents } from './time-figures.ts';

const PROMPT = [
  '## The charts',
  '',
  '### The next 12 months',
  '',
  '- January 24, 2027: Jupiter enters Cancer, the 11th house from the ascendant ⟦jy:transit:jupiter:cancer⟧',
  '- January 28, 2027: the pratyantar dasha of Sun begins (Jupiter – Mars – Sun) ⟦jy:dasha:jupiter:mars:sun⟧',
  '- February 4, 2027: the year pillar turns to 丁未 dīng wèi ⟦bz:annual:2027:ding-wei⟧',
  '- March 14, 2027: the antar dasha of Rahu begins (Jupiter – Rahu) ⟦jy:dasha:jupiter:rahu⟧',
  '- September 22, 2027: the luck pillar 乙酉 yǐ yǒu begins ⟦bz:luck:yi-you⟧',
  '- a line with no date',
  '',
  '### Turning points in the sky',
  '',
  '- May 1, 2027: something else ⟦jy:transit:saturn:aries⟧',
].join('\n');

describe('yearEvents', () => {
  it("reads the year's dated turns from the prompt the reading answered, each named by its tag", () => {
    expect(yearEvents(PROMPT)).toEqual([
      { date: '2027-01-24', id: 'jy:transit:jupiter:cancer', label: 'Jupiter into Cancer' },
      { date: '2027-01-28', id: 'jy:dasha:jupiter:mars:sun', label: 'Sun begins' },
      { date: '2027-02-04', id: 'bz:annual:2027:ding-wei', label: '丁未' },
      { date: '2027-03-14', id: 'jy:dasha:jupiter:rahu', label: 'Rahu begins' },
      { date: '2027-09-22', id: 'bz:luck:yi-you', label: '乙酉' },
    ]);
  });

  it('finds nothing in a prompt with no year section', () => {
    expect(yearEvents('## The charts\n\nNothing dated.')).toEqual([]);
  });
});

describe('yearArc', () => {
  const events = yearEvents(PROMPT);
  const cited = new Set(['jy:transit:jupiter:cancer', 'jy:dasha:jupiter:rahu']);

  it('places the turns along the arc by date, the cited ones lit, a pratyantar only when cited', () => {
    // #given the year from December 18, 2026, 660 pixels wide
    const arc = yearArc(events, '2026-12-18T00:00:00Z', 660, cited);
    // #then the uncited pratyantar is left out, the rest run west to east, and the cited two are lit
    expect(arc.turns.map((t) => [t.label, t.lit])).toEqual([
      ['Jupiter into Cancer', true],
      ['丁未', false],
      ['Rahu begins', true],
      ['乙酉', false],
    ]);
    expect(arc.turns.map((t) => t.x)).toEqual([...arc.turns.map((t) => t.x)].sort((a, b) => a - b));
  });

  it('names every turn on a wide page, taking turns above and below the arc, and another side when one is taken', () => {
    // #given Rahu's name, whose turn above would run into Jupiter's
    const arc = yearArc(events, '2026-12-18T00:00:00Z', 660, cited);
    // #then it goes below instead, and the next name goes back above
    expect(arc.turns.map((t) => t.name?.above)).toEqual([true, false, false, true]);
  });

  it('never lets two names overlap on one side, and leaves off a name with no room on either', () => {
    // #given five cited turns a few days apart on a narrow page
    const crowded = ['2027-03-01', '2027-03-03', '2027-03-05', '2027-03-07', '2027-03-09'].map((date, i) => ({
      date,
      id: `jy:transit:jupiter:sign-${i}`,
      label: 'Jupiter into Cancer',
    }));
    const arc = yearArc(crowded, '2026-12-18T00:00:00Z', 340, new Set(crowded.map((e) => e.id)));
    // #then one sits above, one below, and the rest are dots only
    expect(arc.turns.map((t) => t.name?.above)).toEqual([true, false, undefined, undefined, undefined]);
  });

  it('names only the cited turns on a narrow page', () => {
    const arc = yearArc(events, '2026-12-18T00:00:00Z', 340, cited);
    expect(arc.turns.filter((t) => t.name).map((t) => t.label)).toEqual(['Jupiter into Cancer', 'Rahu begins']);
  });

  it("marks the year's months under it: every other month wide, every fourth narrow", () => {
    expect(yearArc(events, '2026-12-18T00:00:00Z', 660, cited).months.map((m) => m.name)).toEqual([
      'dec',
      'feb',
      'apr',
      'jun',
      'aug',
      'oct',
      'dec',
    ]);
    expect(yearArc(events, '2026-12-18T00:00:00Z', 340, cited).months.map((m) => m.name)).toEqual([
      'dec',
      'apr',
      'aug',
      'dec',
    ]);
  });
});

describe('chapterOf', () => {
  const chapter = chapterOf(EXACT, '2026-12-18T00:00:00Z', 660);

  it('lights the maha dasha and the luck pillar the reading was written in', () => {
    expect([
      chapter.mahas.filter((m) => m.lit).map((m) => m.name),
      chapter.lucks.filter((l) => l.lit).map((l) => l.han),
    ]).toEqual([['Jupiter'], ['乙酉']]);
  });

  it('puts "you are here" inside the lit dasha', () => {
    const lit = chapter.mahas.find((m) => m.lit);
    expect(chapter.here).toBeGreaterThan(lit?.from ?? Number.POSITIVE_INFINITY);
    expect(chapter.here).toBeLessThan(lit?.to ?? 0);
  });

  it('draws only the dashas for a chart with no luck pillars, as one whose sex was not given', () => {
    const noLuck = chapterOf({ ...EXACT, bazi: { ...EXACT.bazi, luck: null } }, '2026-12-18T00:00:00Z', 660);
    expect([noLuck.lucks, noLuck.mahas.some((m) => m.lit)]).toEqual([[], true]);
  });

  it('keeps its sixty years inside the page', () => {
    const xs = [...chapter.mahas.flatMap((m) => [m.from, m.to]), ...chapter.lucks.map((l) => l.x), chapter.here];
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(24);
    expect(Math.max(...xs)).toBeLessThanOrEqual(636);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/time-figures.test.ts src/components/reading/FrontisTime.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: "Cannot find module './time-figures.ts'", the three figures' imports, and the page's chapter test ("Cannot find element with locator: getByText('you are here')").

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/FrontisChapter.svelte`:

```svelte
<script lang="ts">
import type { ChartEnvelope } from '@yuhd/engine';
import { chapterOf } from '../../lib/reading/time-figures';

/**
 * This chapter's figure (the comps' decision 2): the maha dashas, then the luck pillars, with the ones the reading was
 * written in lit and "you are here" at its moment. Laid out at the page's own width, so its names keep their size.
 */
type Props = { envelope: ChartEnvelope; asOfUtc: string };
let { envelope, asOfUtc }: Props = $props();

let width = $state(660);
const chapter = $derived(chapterOf(envelope, asOfUtc, width));
const lucky = $derived(chapter.lucks.length > 0);
</script>

<figure class="chapter" aria-hidden="true" bind:clientWidth={width}>
  <svg {width} height="168" viewBox={`0 0 ${width} 168`}>
    <line class="line" x1="24" y1="58" x2={width - 24} y2="58"></line>
    {#each chapter.mahas as maha (maha.from)}
      <line class="tick" x1={maha.from} y1="54" x2={maha.from} y2="62"></line>
      {#if maha.lit}<line class="span" x1={maha.from} y1="58" x2={maha.to} y2="58"></line>{/if}
      {#if maha.named}
        <text class="name" class:lit={maha.lit} x={(maha.from + maha.to) / 2} y="46">{maha.name}</text>
      {/if}
    {/each}
    {#if lucky}
      <line class="line" x1={chapter.lucks[0]?.x ?? 24} y1="116" x2={width - 24} y2="116"></line>
      {#each chapter.lucks as luck (luck.x)}
        <line class="tick" x1={luck.x} y1="112" x2={luck.x} y2="120"></line>
        {#if luck.lit}<line class="span" x1={luck.x} y1="116" x2={luck.to} y2="116"></line>{/if}
        <text class="han" class:lit={luck.lit} x={luck.x + 6} y="142" lang="zh-Hans">{luck.han}</text>
      {/each}
    {/if}
    <line class="here" x1={chapter.here} y1="22" x2={chapter.here} y2={lucky ? 126 : 68}></line>
    <circle class="dot" cx={chapter.here} cy="58" r="3.4"></circle>
    {#if lucky}<circle class="dot" cx={chapter.here} cy="116" r="3.4"></circle>{/if}
    <text class="name lit" x={chapter.here} y="14">you are here</text>
  </svg>
  <figcaption>{lucky ? 'maha dashas, then luck pillars' : 'maha dashas'}</figcaption>
</figure>

<style>
  .chapter {
    margin: 0 0 30px;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .line,
  .tick {
    stroke: var(--ink-4);
  }

  .span {
    stroke: var(--arc);
    stroke-opacity: 0.85;
    stroke-width: 1.6;
  }

  .here {
    stroke: var(--arc);
    stroke-opacity: 0.5;
    stroke-dasharray: 2 4;
  }

  .dot {
    fill: var(--arc);
  }

  .name {
    font-size: 13px;
    font-style: italic;
    fill: var(--ink-2);
    text-anchor: middle;
  }

  .han {
    font-family: var(--face-han);
    font-size: 15px;
    fill: var(--ink-3);
  }

  .lit {
    fill: var(--arc);
  }

  figcaption {
    padding-left: 24px;
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }
</style>
```

`apps/web/src/components/reading/FrontisQuestion.svelte`:

```svelte
<script lang="ts">
/** The question page's figure (the comps' decision 2): the question itself, in the words it was asked. */
type Props = { text: string };
let { text }: Props = $props();
</script>

<figure class="question">
  <blockquote>{text}</blockquote>
  <figcaption>you asked, in your own words</figcaption>
</figure>

<style>
  .question {
    margin: 0 0 30px;
  }

  blockquote {
    margin: 0 0 14px;
    font: italic 300 clamp(30px, 3.4vw, 46px) / 1.15 var(--face);
    color: var(--ink);
    text-wrap: balance;
    overflow-wrap: anywhere;
  }

  figcaption {
    font: 520 13px/1.3 var(--face-caps);
    letter-spacing: 0.12em;
    color: var(--ink-3);
    text-transform: lowercase;
  }
</style>
```

`apps/web/src/components/reading/FrontisYear.svelte`:

```svelte
<script lang="ts">
import { hanSegments } from '../../lib/chart/han';
import { type YearEvent, yearArc } from '../../lib/reading/time-figures';

/**
 * The year ahead's figure (the comps' decision 2): its dated turns along an arc of twelve months, the ones the page
 * cites lit. Laid out at the page's own width, so a phone names only the cited turns and keeps them at their size.
 */
type Props = { events: readonly YearEvent[]; asOfUtc: string; cited: ReadonlySet<string> };
let { events, asOfUtc, cited }: Props = $props();

let width = $state(660);
const arc = $derived(yearArc(events, asOfUtc, width, cited));
const isHan = (text: string): boolean => hanSegments(text).some((segment) => segment.han);
</script>

<figure class="year" aria-hidden="true" bind:clientWidth={width}>
  <svg {width} height="168" viewBox={`0 0 ${width} 168`}>
    <path class="arc" d={arc.path}></path>
    {#each arc.turns as turn, i (i)}
      <circle class:lit={turn.lit} cx={turn.x} cy={turn.y} r={turn.lit ? 3.4 : 2.2}></circle>
      {#if turn.name}
        <text
          class:lit={turn.lit}
          class:han={isHan(turn.label)}
          lang={isHan(turn.label) ? 'zh-Hans' : undefined}
          x={turn.x}
          y={turn.name.above ? turn.y - 14 : turn.y + 24}>{turn.label}</text
        >
      {/if}
    {/each}
    {#each arc.months as month, i (i)}<text class="month" x={month.x} y="160">{month.name}</text>{/each}
  </svg>
</figure>

<style>
  .year {
    margin: 0 0 30px;
  }

  svg {
    display: block;
    overflow: visible;
  }

  .arc {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.42;
  }

  circle {
    fill: var(--ink);
    fill-opacity: 0.55;
  }

  circle.lit {
    fill: var(--arc);
    fill-opacity: 1;
  }

  text {
    font-size: 13px;
    font-style: italic;
    fill: var(--ink-2);
    text-anchor: middle;
  }

  text.han {
    font-family: var(--face-han);
    font-style: normal;
  }

  text.lit {
    fill: var(--arc);
  }

  .month {
    font: 520 11px var(--face-caps);
    letter-spacing: 0.12em;
    fill: var(--ink-3);
  }
</style>
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index b619bb8..ff38f41 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -29,13 +29,17 @@ import {
   waitingRecord,
 } from '../../lib/reading/session';
 import { chapterLine, colophonLine } from '../../lib/reading/then-and-now';
+import { yearEvents } from '../../lib/reading/time-figures';
 import { announce, onProfilesChange } from '../../lib/storage/device';
 import { displayName, openProfileStore, type Profile, type ProfileStore } from '../../lib/storage/profiles';
 import EngineFailure from '../chart/EngineFailure.svelte';
 import BackMatter from './BackMatter.svelte';
 import Contents from './Contents.svelte';
 import FrontisChannels from './FrontisChannels.svelte';
+import FrontisChapter from './FrontisChapter.svelte';
 import FrontisCharts from './FrontisCharts.svelte';
+import FrontisQuestion from './FrontisQuestion.svelte';
+import FrontisYear from './FrontisYear.svelte';
 import Keepsake from './Keepsake.svelte';
 import Menu from './Menu.svelte';
 import PasteBack from './PasteBack.svelte';
@@ -158,6 +162,12 @@ const lit = $derived(
 const band = $derived(positions && view > 0 ? bandOf(positions, lit, view) : null);
 const frontis = $derived(openBook && envelope ? frontispieces(openBook.pages, open?.request ?? null, envelope) : []);
 /** The found tags of a page, for the parts of its figure they light. */
+/** The year a reading was written for, as its prompt gave it; a reading pasted with no prompt, today's year. */
+const year = $derived(
+  open?.prompt
+    ? { events: yearEvents(open.prompt), asOfUtc: open.asOfUtc }
+    : { events: yearEvents(chartPrompt), asOfUtc: timing?.asOfUtc ?? open?.asOfUtc ?? '' },
+);
 const foundOn = (at: number): string[] =>
   citationsOf(openBook?.pages[at]?.blocks ?? []).flatMap((c) => (c.status === 'found' ? [c.id] : []));
 const name = $derived(profile ? displayName(profile) : '');
@@ -453,6 +463,12 @@ onMount(() => {
       <FrontisCharts {envelope} light={chartLight(foundOn(at), envelope)} key={shown.key} />
     {:else if shown.kind === 'channels'}
       <FrontisChannels {envelope} />
+    {:else if shown.kind === 'chapter' && open}
+      <FrontisChapter {envelope} asOfUtc={open.asOfUtc} />
+    {:else if shown.kind === 'year'}
+      <FrontisYear events={year.events} asOfUtc={year.asOfUtc} cited={new Set(foundOn(at))} />
+    {:else if shown.kind === 'question'}
+      <FrontisQuestion text={shown.text} />
     {/if}
   {/if}
 {/snippet}
```

`apps/web/src/lib/reading/time-figures.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { skyMoment } from '../chart/birth-sky.ts';
import { BRANCHES, GRAHA_NAMES, isKey, SIGN_NAMES, STEMS } from '../chart/names.ts';

/** One dated turn of the year a reading was written for, as its prompt gave it, named short by its tag. */
export type YearEvent = { date: string; id: string; label: string };

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
/** A line of the prompt's "The next 12 months": its local date, then what turns, ending in its tag. */
const EVENT = /^- ([A-Z][a-z]+) (\d{1,2}), (\d{4}): .*⟦([^⟧]+)⟧\s*$/;
const pad = (n: number): string => String(n).padStart(2, '0');

function pillarHan(pillar: string): string | null {
  const [stem = '', branch = ''] = pillar.split('-');
  return isKey(STEMS, stem) && isKey(BRANCHES, branch) ? `${STEMS[stem].han}${BRANCHES[branch].han}` : null;
}

/** "Jupiter into Cancer", "Rahu begins", 丁未: a turn's name from its tag, short enough to sit on the arc. */
function labelOf(id: string): string | null {
  const [system, field = '', ...rest] = id.split(':');
  if (system === 'jy' && field === 'transit') {
    const [body = '', sign = ''] = rest;
    return isKey(GRAHA_NAMES, body) && isKey(SIGN_NAMES, sign) ? `${GRAHA_NAMES[body]} into ${SIGN_NAMES[sign]}` : null;
  }
  if (system === 'jy' && field === 'dasha') {
    const lord = rest.at(-1) ?? '';
    return isKey(GRAHA_NAMES, lord) ? `${GRAHA_NAMES[lord]} begins` : null;
  }
  if (system === 'bz' && (field === 'annual' || field === 'luck')) return pillarHan(rest.at(-1) ?? '');
  return null;
}

/** The year's dated turns as the prompt gave them (`prompt.ts`'s "The next 12 months"); none without that section. */
export function yearEvents(prompt: string): YearEvent[] {
  const lines = prompt.split('\n');
  const start = lines.indexOf('### The next 12 months');
  if (start < 0) return [];
  const events: YearEvent[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#')) break;
    const [, month = '', day = '', year = '', id = ''] = EVENT.exec(line) ?? [];
    const label = labelOf(id);
    if (!label || !MONTHS.includes(month)) continue;
    events.push({ date: `${year}-${pad(MONTHS.indexOf(month) + 1)}-${pad(Number(day))}`, id, label });
  }
  return events;
}

const PAD = 24;
const DAY_MS = 86_400_000;
/** Narrower than this, a figure names only what the reading cites, so its names stay at their size. */
const NARROW = 500;
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const round = (n: number): number => Math.round(n * 10) / 10;

type Side = 'above' | 'below';
export type ArcTurn = { label: string; lit: boolean; x: number; y: number; name: { above: boolean } | null };
export type YearArc = { path: string; turns: ArcTurn[]; months: { name: string; x: number }[] };

/** The room a turn's name takes at 13px: Han characters are square, the italic Latin about half as wide. */
function nameWidth(label: string): number {
  return [...label].reduce((sum, char) => sum + (/\p{Script=Han}/u.test(char) ? 13 : 6.4), 0);
}
/** The space kept between two names on one side of the arc. */
const NAME_GAP = 8;

/** A pratyantar dasha lasts weeks: the arc shows one only when the reading cites it. */
const isPratyantar = (id: string): boolean => id.startsWith('jy:dasha:') && id.split(':').length === 5;

/**
 * The year ahead as an arc of dated turns (the comps' decision 2), `width` pixels wide: the twelve months from the
 * reading's moment along a rising and falling line, the turns its page cites lit, and the names taking turns above and
 * below it, or the other side when theirs is taken, or none when neither has room. A narrow page names only the cited
 * turns.
 */
export function yearArc(
  events: readonly YearEvent[],
  asOfUtc: string,
  width: number,
  cited: ReadonlySet<string>,
): YearArc {
  const t0 = Date.parse(asOfUtc);
  const t1 = t0 + 365 * DAY_MS;
  const span = width - PAD * 2;
  const narrow = width < NARROW;
  const xAt = (t: number): number => PAD + ((t - t0) / (t1 - t0)) * span;
  const yAt = (x: number): number => 120 - 70 * Math.sin(((x - PAD) / span) * Math.PI);
  const points: string[] = [];
  for (let x = PAD; x <= width - PAD; x += 6) points.push(`${round(x)} ${round(yAt(x))}`);
  const taken = { above: Number.NEGATIVE_INFINITY, below: Number.NEGATIVE_INFINITY };
  let last: Side = 'below';
  const turns = events
    .filter((e) => !isPratyantar(e.id) || cited.has(e.id))
    .map((e) => ({ e, t: Date.parse(`${e.date}T12:00:00Z`) }))
    .filter(({ t }) => t > t0 && t < t1)
    .map(({ e, t }): ArcTurn => {
      const x = round(xAt(t));
      const lit = cited.has(e.id);
      const half = nameWidth(e.label) / 2;
      const preferred: Side = last === 'above' ? 'below' : 'above';
      const fallback: Side = preferred === 'above' ? 'below' : 'above';
      const side = [preferred, fallback].find((s) => x - half > taken[s] + NAME_GAP);
      const name = (!narrow || lit) && side ? { above: side === 'above' } : null;
      if (name && side) {
        taken[side] = x + half;
        last = side;
      }
      return { label: e.label, lit, x, y: round(yAt(x)), name };
    });
  const step = narrow ? 4 : 2;
  const count = 12 / step + 1;
  const first = new Date(t0).getUTCMonth();
  const months = Array.from({ length: count }, (_, i) => ({
    name: MONTH_NAMES[(first + i * step) % 12] ?? '',
    x: round(PAD + (i * span) / (count - 1)),
  }));
  return { path: `M${points.join(' L')}`, turns, months };
}

export type ChapterSpan = { name: string; from: number; to: number; lit: boolean; named: boolean };
export type ChapterPillar = { han: string; x: number; to: number; lit: boolean };
export type Chapter = { mahas: ChapterSpan[]; lucks: ChapterPillar[]; here: number };

/** How many years the chapter figure shows: sixty, from the birth or from 45 years before the reading. */
const YEARS = 60;
const yearOf = (iso: string): number => {
  const d = new Date(iso);
  return d.getUTCFullYear() + (Date.parse(iso) - Date.UTC(d.getUTCFullYear(), 0, 1)) / (365.25 * DAY_MS);
};

/**
 * This chapter (the comps' decision 2): the maha dashas, then the luck pillars, along sixty years, with the ones the
 * reading was written in lit and "you are here" at its moment.
 */
export function chapterOf(envelope: ChartEnvelope, asOfUtc: string, width: number): Chapter {
  const now = yearOf(asOfUtc);
  const start = Math.max(yearOf(skyMoment(envelope.input).toISOString()), now - 45);
  const end = start + YEARS;
  const xAt = (year: number): number =>
    round(PAD + ((Math.min(end, Math.max(start, year)) - start) / YEARS) * (width - PAD * 2));
  const mahas = (envelope.jyotish.dashas ?? []).flatMap((maha): ChapterSpan[] => {
    const [s, e] = [yearOf(maha.startUtc), yearOf(maha.endUtc)];
    if (e <= start || s >= end) return [];
    const [from, to] = [xAt(s), xAt(e)];
    return [{ name: GRAHA_NAMES[maha.lord], from, to, lit: s <= now && now < e, named: to - from >= 40 }];
  });
  const lucks = (envelope.bazi.luck?.pillars ?? []).flatMap((pillar): ChapterPillar[] => {
    const [s, e] = [yearOf(pillar.startUtc), yearOf(pillar.endUtc)];
    if (s < start || s >= end) return [];
    return [
      { han: pillarHan(`${pillar.stem}-${pillar.branch}`) ?? '', x: xAt(s), to: xAt(e), lit: s <= now && now < e },
    ];
  });
  return { mahas, lucks, here: xAt(now) };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/time-figures.test.ts src/components/reading/FrontisTime.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (71 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/FrontisChapter.svelte apps/web/src/components/reading/FrontisQuestion.svelte apps/web/src/components/reading/FrontisTime.browser.test.ts apps/web/src/components/reading/FrontisYear.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/time-figures.test.ts apps/web/src/lib/reading/time-figures.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/FrontisChapter.svelte apps/web/src/components/reading/FrontisQuestion.svelte apps/web/src/components/reading/FrontisTime.browser.test.ts apps/web/src/components/reading/FrontisYear.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/time-figures.test.ts apps/web/src/lib/reading/time-figures.ts
git commit -m "feat(web): the chapter, the year ahead and the question each open their page" -m "This chapter draws the maha dashas and luck pillars along sixty years with the ones the reading was written in lit and you are here at its moment; the year ahead draws the dated turns its prompt gave the model along an arc, the cited ones lit, their names never overlapping; the question page opens with the question as it was asked (the comps' decision 2)." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 6: Then and now

The last page's frontispiece is "the sky at birth beside the sky on the reading's day" (the comps' decision 2). `skyRing` sets one sky around a ring by longitude (the comps' orientation), leaving out Earth and the south node, the points opposite, and lights and names outside the ring the bodies whose moments the reading cites (`movingBodies`, as the band lights on that page). `positionsAt` asks the engine for the sky at any moment; `skyPositions` becomes its birth case. The engine answers only the newest request of a kind, so `ReadingPage` puts its two sky requests in one queue (`inTurn`): the band's birth sky first, then the reading's day, asked for only when "Then and now" opens, once per reading. Until it comes the second ring is drawn empty. The positions fixture gains the reading fixtures' day, 2026-12-18 00:00 UTC, so the fake engine can answer it.

**Files:**
- Create: `apps/web/src/components/reading/FrontisThen.svelte`
- Modify: `apps/web/scripts/position-fixtures.ts`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/chart/chart-session.ts`
- Modify: `apps/web/src/lib/chart/testing.ts`
- Modify: `apps/web/src/lib/reading/time-figures.ts`
- Regenerate: `apps/web/src/lib/chart/fixtures/positions.json`
- Test: `apps/web/src/components/reading/FrontisThen.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/chart/chart-session.test.ts`, `apps/web/src/lib/reading/time-figures.test.ts`

**Interfaces:**
- Consumes: `movingBodies` (Task 1); `ReadingPage`'s `figure` snippet and `lit` (Tasks 1 and 4); `skyRequest`, `eclipticPositions`, `skyMoment` (`birth-sky.ts`); `SKY_BODIES`, `HD_BODY_NAMES`.
- Produces: `RingBody`, `skyRing(positions, lit, ring)` in `lib/reading/time-figures.ts`; `positionsAt(engine, envelope, utc)` in `lib/chart/chart-session.ts`; `FrontisThen.svelte` (`birth`, `day`, `lit`); `ReadingPage`'s `daySky`, `inTurn` and `showDay`; the positions fixture's `reading` moment (`positionsAt` in `lib/chart/testing.ts` finds any fixture moment).

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/FrontisThen.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import FrontisThen from './FrontisThen.svelte';

const BIRTH: EclipticPositions = { sun: { lon: 278, lat: 0 }, jupiter: { lon: 112, lat: 0 } };
const DAY: EclipticPositions = { sun: { lon: 266, lat: 0 }, jupiter: { lon: 147, lat: 0 } };
const bodies = (root: Element, ring: string) => root.querySelectorAll(`[data-ring="${ring}"] circle.body`).length;

describe('then and now', () => {
  it('sets the sky at birth beside the sky the day the reading was written, the moving bodies named in both', async () => {
    const { container } = await render(FrontisThen, { birth: BIRTH, day: DAY, lit: ['jupiter'] });
    expect([bodies(container, 'birth'), bodies(container, 'day')]).toEqual([2, 2]);
    expect([...container.querySelectorAll('text.name')].map((t) => t.textContent)).toEqual(['Jupiter', 'Jupiter']);
  });

  it("leaves the second ring empty until that day's sky has been worked out", async () => {
    const { container } = await render(FrontisThen, { birth: BIRTH, day: null, lit: ['jupiter'] });
    expect([bodies(container, 'birth'), bodies(container, 'day')]).toEqual([2, 0]);
  });
});
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index 448369f..1a46ba6 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -217,6 +217,28 @@ describe('the reading page', () => {
     await expect.element(page.getByText('Why do I keep starting over?')).toBeVisible();
   });
 
+  it('sets the sky at birth beside the sky the day the reading was written on its last page, and asks for it only there', async () => {
+    // #given a kept reading citing Jupiter's transit
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      text: '# One page\n\n## The core\n\nJupiter moves on ⟦jy:transit:jupiter:cancer⟧.',
+      ids: IDS,
+    });
+    const { engine } = await openPage(profile, { readings: [reading] });
+    await expect.poll(() => document.querySelectorAll('.band [data-body]').length).toBeGreaterThan(0);
+    const asked = engine.calls.positions.length;
+    // #when the last page is turned to
+    await page.getByRole('button', { name: 'On to Then and now' }).click();
+    // #then the engine is asked once more, and both skies are drawn, Jupiter named in each
+    const day = () => document.querySelectorAll('[data-ring="day"] circle.body').length;
+    await expect.poll(day).toBeGreaterThan(0);
+    expect(engine.calls.positions.length).toBe(asked + 1);
+    expect([...document.querySelectorAll('.then text.name')].map((t) => t.textContent)).toEqual(['Jupiter', 'Jupiter']);
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/lib/chart/chart-session.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/chart-session.test.ts b/apps/web/src/lib/chart/chart-session.test.ts
index 68097bb..5ed1282 100644
--- a/apps/web/src/lib/chart/chart-session.test.ts
+++ b/apps/web/src/lib/chart/chart-session.test.ts
@@ -2,7 +2,7 @@ import type { ChartEnvelope } from '@yuhd/engine';
 import { ENGINE_VERSION } from '@yuhd/engine/version';
 import { EngineError } from '@yuhd/engine/worker';
 import { afterEach, describe, expect, it, vi } from 'vitest';
-import { changeConventions, openChart, skyPositions, timingNow } from './chart-session.ts';
+import { changeConventions, openChart, positionsAt, skyPositions, timingNow } from './chart-session.ts';
 import { EXACT, EXACT_ID, fakeEngine, NOW, profileOf, storeWith, TIMING, WINDOW } from './testing.ts';
 
 const OLDER: ChartEnvelope = { ...EXACT, engine: { ...EXACT.engine, version: '0.0.9' } };
@@ -286,6 +286,12 @@ describe('now and the sky', () => {
     expect(mean?.['north-node']).toBeDefined();
   });
 
+  it('asks for the sky at any other moment, as a reading\'s "Then and now" does', async () => {
+    const engine = fakeEngine();
+    const sky = await positionsAt(engine, EXACT, '2026-12-18T00:00:00Z');
+    expect(sky?.jupiter?.lon).toBeCloseTo(146.98, 1);
+  });
+
   it('runs against fixtures from this engine version (after an engine bump, rerun scripts/chart-fixtures.ts and scripts/position-fixtures.ts)', () => {
     expect(VERSION).toBe(ENGINE_VERSION);
   });
```

`apps/web/src/lib/reading/time-figures.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/time-figures.test.ts b/apps/web/src/lib/reading/time-figures.test.ts
index 45ebdce..d75e589 100644
--- a/apps/web/src/lib/reading/time-figures.test.ts
+++ b/apps/web/src/lib/reading/time-figures.test.ts
@@ -1,6 +1,6 @@
 import { describe, expect, it } from 'vitest';
 import { EXACT } from '../chart/testing.ts';
-import { chapterOf, yearArc, yearEvents } from './time-figures.ts';
+import { chapterOf, skyRing, yearArc, yearEvents } from './time-figures.ts';
 
 const PROMPT = [
   '## The charts',
@@ -122,3 +122,34 @@ describe('chapterOf', () => {
     expect(Math.max(...xs)).toBeLessThanOrEqual(636);
   });
 });
+
+describe('skyRing', () => {
+  const SKY = {
+    sun: { lon: 278, lat: 0 },
+    moon: { lon: 50, lat: 0 },
+    jupiter: { lon: 112, lat: 0 },
+    'north-node': { lon: 300, lat: 0 },
+    'south-node': { lon: 120, lat: 0 },
+    earth: { lon: 98, lat: 0 },
+  };
+
+  it('places the bodies around a ring by longitude, the moving ones lit and named', () => {
+    // #given Jupiter and the north node moving since the birth
+    const ring = skyRing(SKY, ['jupiter', 'north-node'], { x: 100, y: 76, r: 62 });
+    // #then every body but Earth and the south node, the points opposite, sits on the ring
+    expect(ring.map((b) => b.body)).toEqual(['sun', 'moon', 'jupiter', 'north-node']);
+    expect(ring.every((b) => Math.abs(Math.hypot(b.x - 100, b.y - 76) - 62) < 0.1)).toBe(true);
+    expect(ring.filter((b) => b.name).map((b) => b.name?.text)).toEqual(['Jupiter', 'North Node']);
+  });
+
+  it('names a lit body outside the ring, on its own side', () => {
+    const ring = skyRing(SKY, ['jupiter', 'north-node'], { x: 100, y: 76, r: 62 });
+    const name = (body: string) => ring.find((b) => b.body === body)?.name;
+    // #then Jupiter, on the right of the ring, is named to its right; the north node, on the left, to its left
+    expect([name('jupiter')?.anchor, name('north-node')?.anchor]).toEqual(['start', 'end']);
+  });
+
+  it('is empty while its sky is still being worked out', () => {
+    expect(skyRing(null, ['jupiter'], { x: 100, y: 76, r: 62 })).toEqual([]);
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/time-figures.test.ts src/lib/chart/chart-session.test.ts src/components/reading/FrontisThen.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: "skyRing is not a function", "positionsAt is not a function", the figure's import, and the page's test ("expected 0 to be greater than 0").

- [ ] **Step 3: Write the code**

`apps/web/scripts/position-fixtures.ts` (apply this change):

```diff
diff --git a/apps/web/scripts/position-fixtures.ts b/apps/web/scripts/position-fixtures.ts
index 2716f8b..f5f5eba 100644
--- a/apps/web/scripts/position-fixtures.ts
+++ b/apps/web/scripts/position-fixtures.ts
@@ -1,7 +1,7 @@
 import { writeFileSync } from 'node:fs';
 import { type Body, loadRuntime } from '@yuhd/engine';
 
-/** The bodies the chart page asks for, both lunar nodes, at the chart fixtures' sky moments. */
+/** The bodies the chart page asks for, both lunar nodes, at the fixtures' sky moments. */
 const BODIES: readonly Body[] = [
   'sun',
   'moon',
@@ -16,7 +16,12 @@ const BODIES: readonly Body[] = [
   'true-node',
   'mean-node',
 ];
-const MOMENTS = { exact: '1990-12-30T13:49:32Z', window: '1990-12-30T03:00:00Z' } as const;
+/** The two charts' birth skies, and the sky on the day the reading fixtures were written ("Then and now"). */
+const MOMENTS = {
+  exact: '1990-12-30T13:49:32Z',
+  window: '1990-12-30T03:00:00Z',
+  reading: '2026-12-18T00:00:00Z',
+} as const;
 
 const runtime = await loadRuntime();
```

`apps/web/src/components/reading/FrontisThen.svelte`:

```svelte
<script lang="ts">
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import type { SkyBody } from '../../lib/chart/links';
import { skyRing } from '../../lib/reading/time-figures';

/**
 * "Then and now"'s figure (the comps' decision 2): the sky at the birth beside the sky the day the reading was written,
 * the bodies whose moments it cites lit and named in both. The second sky comes from the engine when the page opens.
 */
type Props = { birth: EclipticPositions | null; day: EclipticPositions | null; lit: readonly SkyBody[] };
let { birth, day, lit }: Props = $props();

let width = $state(660);
const narrow = $derived(width < 500);
const r = $derived(Math.min(62, width / 5.2));
const rings = $derived([
  { key: 'birth', x: width * 0.27, sky: birth, caption: narrow ? 'at your birth' : 'the sky at your birth' },
  {
    key: 'day',
    x: width * 0.73,
    sky: day,
    caption: narrow ? 'the day it was written' : 'the sky the day it was written',
  },
]);
</script>

<figure class="then" aria-hidden="true" bind:clientWidth={width}>
  <svg {width} height="172" viewBox={`0 0 ${width} 172`}>
    {#each rings as ring (ring.key)}
      <g data-ring={ring.key}>
        <circle class="ring" cx={ring.x} cy="76" {r}></circle>
        {#each skyRing(ring.sky, lit, { x: ring.x, y: 76, r }) as body (body.body)}
          <circle class="body" class:lit={body.lit} cx={body.x} cy={body.y} r={body.lit ? 3.6 : 2}></circle>
          {#if body.name}
            <text class="name" x={body.name.x} y={body.name.y} text-anchor={body.name.anchor}>{body.name.text}</text>
          {/if}
        {/each}
        <text class="caption" x={ring.x} y="168">{ring.caption}</text>
      </g>
    {/each}
  </svg>
</figure>

<style>
  .then {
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

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index ff38f41..c459846 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -4,7 +4,7 @@ import { ENGINE_VERSION } from '@yuhd/engine/version';
 import { onMount, tick } from 'svelte';
 import type { EclipticPositions } from '../../lib/chart/birth-sky';
 import { chartLights, chartTarget, litHref } from '../../lib/chart/chart-link';
-import { openChart, skyPositions, timingNow } from '../../lib/chart/chart-session';
+import { openChart, positionsAt, skyPositions, timingNow } from '../../lib/chart/chart-session';
 import { birthDate } from '../../lib/chart/header-text';
 import { engineFailureMessage } from '../../lib/engine/engine-messages';
 import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
@@ -39,6 +39,7 @@ import FrontisChannels from './FrontisChannels.svelte';
 import FrontisChapter from './FrontisChapter.svelte';
 import FrontisCharts from './FrontisCharts.svelte';
 import FrontisQuestion from './FrontisQuestion.svelte';
+import FrontisThen from './FrontisThen.svelte';
 import FrontisYear from './FrontisYear.svelte';
 import Keepsake from './Keepsake.svelte';
 import Menu from './Menu.svelte';
@@ -106,6 +107,11 @@ let envelope = $state.raw<ChartEnvelope | null>(null);
 let timing = $state.raw<TimingReport | null>(null);
 /** The birth sky's bodies on the Sun's path, for the band; the page works without them. */
 let positions = $state.raw<EclipticPositions | null>(null);
+/** The sky the day the open reading was written, for "Then and now": asked for when that page opens. */
+let daySky = $state.raw<{ utc: string; positions: EclipticPositions } | null>(null);
+let dayAsked: string | null = null;
+/** The engine answers only the newest request of a kind, so the band's sky and a reading's day each wait their turn. */
+let skyTurn: Promise<unknown> = Promise.resolve();
 let view = $state(0);
 let status = $state<Status>('loading');
 let failure = $state('');
@@ -273,16 +279,40 @@ async function compute(found: Profile, source: ProfileStore): Promise<void> {
   }
 }
 
+function inTurn<T>(job: () => Promise<T>): Promise<T> {
+  const turn = skyTurn.then(job, job);
+  skyTurn = turn.catch(() => undefined);
+  return turn;
+}
+
 /** The band waits for the birth sky; without it the band stays dark and the page reads on. */
 async function showSky(chart: ChartEnvelope): Promise<void> {
   try {
-    const placed = await skyPositions(engine, chart);
+    const placed = await inTurn(() => skyPositions(engine, chart));
     if (placed && envelope === chart) positions = placed;
   } catch (error) {
     console.warn('yuhd: the birth sky could not be placed on the band', error);
   }
 }
 
+/** "Then and now" waits for its day's sky; without it the second ring stays empty. */
+async function showDay(chart: ChartEnvelope, utc: string): Promise<void> {
+  try {
+    const placed = await inTurn(() => positionsAt(engine, chart, utc));
+    if (placed && envelope === chart) daySky = { utc, positions: placed };
+  } catch (error) {
+    console.warn("yuhd: the sky on the reading's day could not be placed", error);
+  }
+}
+
+$effect(() => {
+  const utc = open?.asOfUtc;
+  const chart = envelope;
+  if (!utc || !chart || !openBook || page < openBook.pages.length || dayAsked === utc) return;
+  dayAsked = utc;
+  void showDay(chart, utc);
+});
+
 function retry(): void {
   engine.reset();
   if (profile && store) void compute(profile, store);
@@ -469,6 +499,8 @@ onMount(() => {
       <FrontisYear events={year.events} asOfUtc={year.asOfUtc} cited={new Set(foundOn(at))} />
     {:else if shown.kind === 'question'}
       <FrontisQuestion text={shown.text} />
+    {:else if shown.kind === 'then'}
+      <FrontisThen birth={positions} day={daySky?.utc === open?.asOfUtc ? (daySky?.positions ?? null) : null} {lit} />
     {/if}
   {/if}
 {/snippet}
```

`apps/web/src/lib/chart/chart-session.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/chart-session.ts b/apps/web/src/lib/chart/chart-session.ts
index 659de6f..bc97576 100644
--- a/apps/web/src/lib/chart/chart-session.ts
+++ b/apps/web/src/lib/chart/chart-session.ts
@@ -105,9 +105,16 @@ export async function timingNow(
 }
 
 export async function skyPositions(engine: EngineHandle, envelope: ChartEnvelope): Promise<EclipticPositions | null> {
+  return positionsAt(engine, envelope, skyMoment(envelope.input).toISOString());
+}
+
+/** The sky's bodies at any moment, with the node Human Design uses: a reading's "Then and now" asks for its own day. */
+export async function positionsAt(
+  engine: EngineHandle,
+  envelope: ChartEnvelope,
+  utc: string,
+): Promise<EclipticPositions | null> {
   const request = skyRequest(envelope.conventions.humanDesign.node);
-  const outcome = await engine.run((client) =>
-    client.positions(skyMoment(envelope.input).toISOString(), request, { kind: 'tropical' }),
-  );
+  const outcome = await engine.run((client) => client.positions(utc, request, { kind: 'tropical' }));
   return outcome.status === 'ok' ? eclipticPositions(request, outcome.value) : null;
 }
```

`apps/web/src/lib/chart/testing.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/chart/testing.ts b/apps/web/src/lib/chart/testing.ts
index 19a51f6..4f1918f 100644
--- a/apps/web/src/lib/chart/testing.ts
+++ b/apps/web/src/lib/chart/testing.ts
@@ -13,7 +13,7 @@ export const EXACT = exactJson as unknown as ChartEnvelope;
 export const WINDOW = windowJson as unknown as ChartEnvelope;
 export const TIMING = timingJson as unknown as TimingReport;
 
-type PositionFixture = Record<'exact' | 'window', { utc: string; positions: Record<string, Position> }>;
+type PositionFixture = Record<'exact' | 'window' | 'reading', { utc: string; positions: Record<string, Position> }>;
 const POSITIONS = positionsJson as unknown as PositionFixture;
 
 export const TOKYO: BirthDetails['place'] = {
@@ -32,9 +32,9 @@ export const EXACT_DETAILS: BirthDetails = {
 };
 export const WINDOW_DETAILS: BirthDetails = { place: TOKYO, date: '1990-12-30', time: { kind: 'unknown' }, fold: null };
 
-/** What the engine answers for these bodies at one of the fixtures' two sky moments. */
+/** What the engine answers for these bodies at one of the fixtures' sky moments. */
 export function positionsAt(utc: string, request: readonly Body[]): Position[] {
-  const fixture = [POSITIONS.exact, POSITIONS.window].find((moment) => Date.parse(moment.utc) === Date.parse(utc));
+  const fixture = Object.values(POSITIONS).find((moment) => Date.parse(moment.utc) === Date.parse(utc));
   if (!fixture) throw new Error(`the positions fixture has no moment ${utc}`);
   return request.map((body) => {
     const position = fixture.positions[body];
```

`apps/web/src/lib/reading/time-figures.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/time-figures.ts b/apps/web/src/lib/reading/time-figures.ts
index 7f17f22..97c0c6a 100644
--- a/apps/web/src/lib/reading/time-figures.ts
+++ b/apps/web/src/lib/reading/time-figures.ts
@@ -1,6 +1,7 @@
 import type { ChartEnvelope } from '@yuhd/engine';
-import { skyMoment } from '../chart/birth-sky.ts';
-import { BRANCHES, GRAHA_NAMES, isKey, SIGN_NAMES, STEMS } from '../chart/names.ts';
+import { type EclipticPositions, skyMoment } from '../chart/birth-sky.ts';
+import { SKY_BODIES, type SkyBody } from '../chart/links.ts';
+import { BRANCHES, GRAHA_NAMES, HD_BODY_NAMES, isKey, SIGN_NAMES, STEMS } from '../chart/names.ts';
 
 /** One dated turn of the year a reading was written for, as its prompt gave it, named short by its tag. */
 export type YearEvent = { date: string; id: string; label: string };
@@ -166,3 +167,43 @@ export function chapterOf(envelope: ChartEnvelope, asOfUtc: string, width: numbe
   });
   return { mahas, lucks, here: xAt(now) };
 }
+
+export type RingBody = {
+  body: SkyBody;
+  x: number;
+  y: number;
+  lit: boolean;
+  name: { x: number; y: number; anchor: 'start' | 'end'; text: string } | null;
+};
+/** Earth and the south node are the points opposite the Sun and the north node: a ring of the sky leaves them out. */
+const RING_BODIES = SKY_BODIES.filter((body) => body !== 'earth' && body !== 'south-node');
+
+/**
+ * One sky of "Then and now" (the comps' decision 2): its bodies around a ring by longitude, the ones whose moments the
+ * reading cites lit and named outside the ring, on their own side. Empty while the sky is still being worked out.
+ */
+export function skyRing(
+  positions: EclipticPositions | null,
+  lit: readonly SkyBody[],
+  ring: { x: number; y: number; r: number },
+): RingBody[] {
+  if (!positions) return [];
+  return RING_BODIES.flatMap((body): RingBody[] => {
+    const at = positions[body];
+    if (!at) return [];
+    const t = ((at.lon - 90) * Math.PI) / 180;
+    const x = round(ring.x + ring.r * Math.cos(t));
+    const y = round(ring.y - ring.r * Math.sin(t));
+    const right = x > ring.x;
+    const on = lit.includes(body);
+    const name = on
+      ? {
+          x: right ? x + 9 : x - 9,
+          y: y + 4,
+          anchor: right ? ('start' as const) : ('end' as const),
+          text: HD_BODY_NAMES[body],
+        }
+      : null;
+    return [{ body, x, y, lit: on, name }];
+  });
+}
```

`apps/web/src/lib/chart/fixtures/positions.json`: regenerate it with its script, never by hand:

```bash
cd apps/web && node scripts/position-fixtures.ts
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/time-figures.test.ts src/lib/chart/chart-session.test.ts src/components/reading/FrontisThen.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (95 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/scripts/position-fixtures.ts apps/web/src/components/reading/FrontisThen.browser.test.ts apps/web/src/components/reading/FrontisThen.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/chart/chart-session.test.ts apps/web/src/lib/chart/chart-session.ts apps/web/src/lib/chart/fixtures/positions.json apps/web/src/lib/chart/testing.ts apps/web/src/lib/reading/time-figures.test.ts apps/web/src/lib/reading/time-figures.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/scripts/position-fixtures.ts apps/web/src/components/reading/FrontisThen.browser.test.ts apps/web/src/components/reading/FrontisThen.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/chart/chart-session.test.ts apps/web/src/lib/chart/chart-session.ts apps/web/src/lib/chart/fixtures/positions.json apps/web/src/lib/chart/testing.ts apps/web/src/lib/reading/time-figures.test.ts apps/web/src/lib/reading/time-figures.ts
git commit -m "feat(web): then and now sets the sky at birth beside the sky of the reading's day" -m "The last page of a reading opens with two rings: the sky at the birth and the sky the day the reading was written, the bodies whose moments it cites lit and named in both (the comps' decision 2). The engine is asked for that day's sky only when the page opens, after the band's, since it answers only the newest request of a kind." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 7: The braid

"Three strands, Human Design, Jyotish and BaZi, each headed by its mark, run beside the page and knot at each paragraph whose tags draw on more than one tradition. It is computed from the tags, never drawn for effect" (the comps' decision 4); on a phone it is "a narrow strand at the page's left edge (its strands without head marks)" (decision 9). `braidOf` is the comps' geometry, kept pure: each strand runs down its lane, leaves it 46 px above a knot it is part of, meets the middle at the knot and comes back; knots grow with the number of traditions; a strand never runs back up the page, however close two knots are. `ReadingBraid` measures the page's paragraphs, list items and quotes, and the found marks in each (`isTradition` reads a mark's `data-tradition`), and redraws on a turn, on the page's resize (a note opening) and when the fonts load. The gutter sits in the gap between the contents and the page (inside the page's `main`, so the constellation's column in Task 8 can join the grid). It is as tall as the page and the braid fills it in CSS: a braid sized from the old page's height made the document change height in the middle of a turn's smooth scroll, and WebKit answered by stopping short of the new page's top. The end-to-end test pins that.

**Files:**
- Create: `apps/web/src/components/reading/ReadingBraid.svelte`
- Create: `apps/web/src/lib/reading/braid.ts`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Modify: `apps/web/src/lib/reading/notes.ts`
- Test: `apps/web/e2e/reading.spec.ts`, `apps/web/src/components/reading/ReadingBraid.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/reading/braid.test.ts`, `apps/web/src/lib/reading/notes.test.ts`

**Interfaces:**
- Consumes: `Tradition`, `TRADITION_NAMES` (plan 1b); `Mark.svelte`; `PHONE_MAX_WIDTH` (`sky-view.ts`); `ReadingPage`'s `view` and `page` (Task 1); Prose's `.pt` `data-status` (Task 2).
- Produces: `Strand`, `STRANDS`, `BraidBlock`, `Braid`, `braidOf(blocks, height, phone)` in `lib/reading/braid.ts`; `isTradition(name)` in `notes.ts`; `ReadingBraid.svelte` (`redraw`, `phone`); `ReadingPage`'s `.gutter`.

- [ ] **Step 1: Write the failing tests**

`apps/web/e2e/reading.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/reading.spec.ts b/apps/web/e2e/reading.spec.ts
index 344b15f..ab4f6fd 100644
--- a/apps/web/e2e/reading.spec.ts
+++ b/apps/web/e2e/reading.spec.ts
@@ -108,3 +108,29 @@ cspTest('the reading page draws under the real headers with no CSP violation', a
   await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
   expect(cspViolations).toEqual([]);
 });
+
+test("turning from the foot of a long page brings the next page's top into view", async ({ page }) => {
+  // #given a kept reading whose first page runs far below the window, and whose second is short
+  const long = Array.from({ length: 14 }, () => 'You begin things, and you say so first ⟦hd:type:manifestor⟧.').join(
+    '\n\n',
+  );
+  await seedProfile(page);
+  await seedReading(
+    page,
+    readingOf({
+      profileId: SEED_ID,
+      text: `# For you\n\n## The core\n\n${long}\n\n## Your gifts\n\nYou go first ⟦hd:type:manifestor⟧.`,
+      ids: ['hd:type:manifestor'],
+    }),
+  );
+  await page.goto(`/reading#${SEED_ID}`);
+  const next = page.getByRole('button', { name: 'On to Your gifts' });
+  await expect(next).toBeVisible(ENGINE);
+  // #when the page is turned from its foot
+  await next.scrollIntoViewIfNeeded();
+  await next.click();
+  // #then the next page's top comes into view under the sky band, and stays
+  const top = () => page.evaluate(() => document.querySelector('.leaf')?.getBoundingClientRect().top ?? -1);
+  await expect.poll(top).toBeGreaterThanOrEqual(64);
+  expect(await top()).toBeLessThan(200);
+});
```

`apps/web/src/components/reading/ReadingBraid.browser.test.ts`:

```ts
import '../../styles/global.css';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReadingBraid from './ReadingBraid.svelte';

const mark = (tradition: string, status = 'found') =>
  `<button type="button" class="pt" data-status="${status}"><svg data-tradition="${tradition}"></svg></button>`;

/** A gutter beside a page of three paragraphs: one tradition, then two, then a tag not in the chart beside one. */
function book(): HTMLElement {
  const row = document.body.appendChild(document.createElement('div'));
  row.dataset.testBook = '';
  row.style.cssText = 'display:grid;grid-template-columns:64px 600px;align-items:start';
  const gutter = row.appendChild(document.createElement('div'));
  row.insertAdjacentHTML(
    'beforeend',
    `<article class="leaf"><div class="prose">
      <p style="margin:0 0 200px">One ${mark('hd')}.</p>
      <p style="margin:0 0 200px">Two ${mark('hd')} ${mark('jy')}.</p>
      <p style="margin:0">Three ${mark('bz')} ${mark('jy', 'not-in-chart')}.</p>
    </div></article>`,
  );
  return gutter;
}

afterEach(() => {
  for (const node of document.querySelectorAll('[data-test-book]')) node.remove();
});

describe('the braid in the gutter', () => {
  it('knots at the paragraph whose found tags draw on two traditions, level with it', async () => {
    const target = book();
    const { container } = await render(ReadingBraid, { target, props: { redraw: 0, phone: false } });
    await expect.poll(() => container.querySelectorAll('[data-knot]').length).toBe(1);
    const knot = container.querySelector('[data-knot]')?.getBoundingClientRect();
    const second = document.querySelectorAll('.leaf p')[1]?.getBoundingClientRect();
    expect(
      Math.abs((knot?.top ?? 0) + (knot?.height ?? 0) / 2 - ((second?.top ?? 0) + (second?.height ?? 0) / 2)),
    ).toBeLessThan(2);
  });

  it('heads each strand with its tradition’s mark on a desktop, and leaves the marks off on a phone', async () => {
    const desktop = await render(ReadingBraid, { target: book(), props: { redraw: 0, phone: false } });
    await expect.poll(() => desktop.container.querySelectorAll('[data-strand]').length).toBe(3);
    expect(desktop.container.querySelectorAll('[data-tradition]').length).toBe(3);
    const phone = await render(ReadingBraid, { target: book(), props: { redraw: 0, phone: true } });
    await expect.poll(() => phone.container.querySelectorAll('[data-strand]').length).toBe(3);
    expect(phone.container.querySelectorAll('[data-tradition]').length).toBe(0);
  });
});
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index 1a46ba6..0319bd8 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -239,6 +239,22 @@ describe('the reading page', () => {
     expect([...document.querySelectorAll('.then text.name')].map((t) => t.textContent)).toEqual(['Jupiter', 'Jupiter']);
   });
 
+  it('knots the braid beside a paragraph that draws on two traditions', async () => {
+    // #given a kept reading with one paragraph citing Human Design and Jyotish, and one citing Human Design alone
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      text: '# One page\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧, and you feel ⟦jy:moon:sign:taurus⟧.\n\nYou say so ⟦hd:center:throat:defined⟧.',
+      ids: IDS,
+    });
+    await openPage(profile, { readings: [reading] });
+    // #then the braid knots once, beside the first paragraph
+    await expect.poll(() => document.querySelectorAll('[data-knot]').length).toBe(1);
+    expect(document.querySelectorAll('[data-strand]').length).toBe(3);
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/lib/reading/braid.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { braidOf } from './braid.ts';

const BLOCKS = [
  { y: 100, traditions: ['hd' as const] },
  { y: 300, traditions: ['hd' as const, 'jy' as const] },
  { y: 600, traditions: ['jy' as const, 'bz' as const, 'hd' as const, 'sky' as const] },
];
/** Every point a path passes through, as [x, y]. */
const points = (d: string) =>
  [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[ ,]*(?:C|$))/g)].map((m): [number, number] => [Number(m[1]), Number(m[2])]);

describe('braidOf', () => {
  it('knots at each paragraph that draws on more than one tradition, larger for more', () => {
    const braid = braidOf(BLOCKS, 800, false);
    expect(braid.knots.map((k) => [k.y, k.size])).toEqual([
      [300, 2],
      [600, 3],
    ]);
  });

  it("runs each tradition's strand down its own lane, and into the middle at the knots it is part of", () => {
    // #given the braid of a page 800 pixels tall, in a desktop's gutter
    const braid = braidOf(BLOCKS, 800, false);
    const strand = (t: string) => points(braid.strands.find((s) => s.tradition === t)?.d ?? '');
    // #then Human Design's strand meets the middle at both knots, BaZi's only at the last
    expect(
      strand('hd')
        .filter(([x]) => x === 32)
        .map(([, y]) => y),
    ).toEqual([300, 600]);
    expect(
      strand('bz')
        .filter(([x]) => x === 32)
        .map(([, y]) => y),
    ).toEqual([600]);
    expect([strand('hd')[0], strand('hd').at(-1)]).toEqual([
      [14, 0],
      [14, 800],
    ]);
  });

  it('never runs a strand back up the page, however close two knots are', () => {
    const braid = braidOf(
      [
        { y: 200, traditions: ['hd', 'jy'] },
        { y: 240, traditions: ['hd', 'jy'] },
      ],
      500,
      false,
    );
    for (const strand of braid.strands) {
      const ys = points(strand.d).map(([, y]) => y);
      expect(ys).toEqual([...ys].sort((a, b) => a - b));
    }
  });

  it('draws one narrow braid at the page edge on a phone', () => {
    const braid = braidOf(BLOCKS, 800, true);
    expect([braid.width, points(braid.strands[0]?.d ?? '')[0]]).toEqual([22, [4, 0]]);
  });
});
```

`apps/web/src/lib/reading/notes.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/notes.test.ts b/apps/web/src/lib/reading/notes.test.ts
index 3625c2c..493688c 100644
--- a/apps/web/src/lib/reading/notes.test.ts
+++ b/apps/web/src/lib/reading/notes.test.ts
@@ -5,7 +5,7 @@ import { EXACT, WINDOW } from '../chart/testing.ts';
 import { readingIds } from './citations.ts';
 import exactTimingJson from './fixtures/exact-timing-1y.json';
 import windowTimingJson from './fixtures/window-timing-1y.json';
-import { placeNow, promptFacts, readingFacts, traditionOf, whatThisIs } from './notes.ts';
+import { isTradition, placeNow, promptFacts, readingFacts, traditionOf, whatThisIs } from './notes.ts';
 
 const snapshot = (name: string): string => readFileSync(new URL(`./__prompts__/${name}.md`, import.meta.url), 'utf8');
 const EXACT_PROMPT = snapshot('exact');
@@ -144,3 +144,9 @@ describe('readingFacts', () => {
     );
   });
 });
+
+describe('isTradition', () => {
+  it("tells a tradition's short name from any other word", () => {
+    expect(['hd', 'jy', 'bz', 'sky', 'none', ''].map(isTradition)).toEqual([true, true, true, true, false, false]);
+  });
+});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/braid.test.ts src/lib/reading/notes.test.ts src/components/reading/ReadingBraid.browser.test.ts src/components/reading/ReadingPage.browser.test.ts && pnpm --filter @yuhd/web build && pnpm exec playwright test e2e/reading.spec.ts`
Expected: FAIL: "Cannot find module './braid.ts'", "undefined is not a function" (`isTradition`), the braid's import, and the page's braid test; on the built site, phone WebKit's turn test ("Received: -239.98") until the gutter is as tall as the page.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/ReadingBraid.svelte`:

```svelte
<script lang="ts">
import { onMount } from 'svelte';
import { type Braid, type BraidBlock, braidOf } from '../../lib/reading/braid';
import { isTradition, type Tradition } from '../../lib/reading/notes';
import Mark from './Mark.svelte';

/**
 * The braid in the gutter beside the open page (the comps' decision 4), measured from the page's own paragraphs: it
 * redraws when the page turns (`redraw`), when the page's height changes (a note opens), and when the fonts load.
 */
type Props = { redraw: unknown; phone: boolean };
let { redraw, phone }: Props = $props();

const BLOCKS = '.leaf .prose :is(p, li, blockquote)';
let svg = $state<SVGSVGElement | null>(null);
let braid = $state.raw<Braid | null>(null);
let frame = 0;

function traditionsIn(block: Element): Tradition[] {
  const named = [...block.querySelectorAll('.pt[data-status="found"] [data-tradition]')].map((mark) =>
    mark.getAttribute('data-tradition'),
  );
  return named.filter((name): name is Tradition => name !== null && isTradition(name));
}

function draw(): void {
  frame = 0;
  const leaf = document.querySelector('.leaf');
  if (!svg || !leaf) {
    braid = null;
    return;
  }
  const top = svg.getBoundingClientRect().top;
  const height = Math.max(0, leaf.getBoundingClientRect().bottom - top);
  const blocks: BraidBlock[] = [...document.querySelectorAll(BLOCKS)].map((block) => {
    const box = block.getBoundingClientRect();
    return { y: box.top - top + box.height / 2, traditions: traditionsIn(block) };
  });
  braid = braidOf(blocks, height, phone);
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(draw);
}

onMount(() => {
  const leaf = document.querySelector('.leaf');
  const observer = new ResizeObserver(schedule);
  if (leaf) observer.observe(leaf);
  addEventListener('resize', schedule);
  void document.fonts.ready.then(schedule);
  return () => {
    observer.disconnect();
    removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
  };
});

$effect(() => {
  void redraw;
  void phone;
  schedule();
});
</script>

<!-- The braid fills its gutter, which is as tall as the page: drawn past it, it never makes the document taller, so a
     page turn's smooth scroll never sees the page's height change under it, which WebKit answers by stopping short. -->
<svg bind:this={svg} class="braid" class:phone width={braid?.width ?? 64} aria-hidden="true">
  {#if braid}
    {#each braid.strands as strand (strand.tradition)}
      <path class="strand" d={strand.d} data-strand={strand.tradition}></path>
      {#if !phone}
        <g transform={`translate(${strand.x - 7} -21)`}><Mark tradition={strand.tradition} /></g>
      {/if}
    {/each}
    {#each braid.knots as knot (knot.y)}
      <circle class="knot" cx={braid.middle} cy={knot.y} r={2 + knot.size * 0.8} data-knot></circle>
      <circle class="ring" cx={braid.middle} cy={knot.y} r={8 + knot.size}></circle>
    {/each}
  {/if}
</svg>

<style>
  .braid {
    display: block;
    height: 100%;
    overflow: visible;
    --mark-fill: var(--arc);
  }

  .strand {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.26;
  }

  .knot {
    fill: var(--arc);
  }

  .ring {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.22;
  }

  @media print {
    .braid {
      display: none;
    }
  }
</style>
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index c459846..54fda94 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -6,6 +6,7 @@ import type { EclipticPositions } from '../../lib/chart/birth-sky';
 import { chartLights, chartTarget, litHref } from '../../lib/chart/chart-link';
 import { openChart, positionsAt, skyPositions, timingNow } from '../../lib/chart/chart-session';
 import { birthDate } from '../../lib/chart/header-text';
+import { PHONE_MAX_WIDTH } from '../../lib/chart/sky-view';
 import { engineFailureMessage } from '../../lib/engine/engine-messages';
 import { type EngineHandle, engineHandle } from '../../lib/engine/engine-store';
 import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
@@ -46,6 +47,7 @@ import Menu from './Menu.svelte';
 import PasteBack from './PasteBack.svelte';
 import ReadingBand from './ReadingBand.svelte';
 import ReadingBook from './ReadingBook.svelte';
+import ReadingBraid from './ReadingBraid.svelte';
 import ReadingThreads from './ReadingThreads.svelte';
 
 /**
@@ -583,6 +585,7 @@ onMount(() => {
         {#if trouble}<p class="trouble" role="alert">{trouble}</p>{/if}
         {#if open && openBook}
           {#key open.id}
+            <div class="gutter"><ReadingBraid redraw={page} phone={view < PHONE_MAX_WIDTH} /></div>
             <ReadingBook
               bind:this={book}
               bind:page
@@ -730,10 +733,20 @@ onMount(() => {
   }
 
   .page {
+    position: relative;
     min-width: 0;
     outline: none;
   }
 
+  /* The braid runs in the gap between the contents and the page (the comps' decision 4). */
+  .gutter {
+    position: absolute;
+    top: 0;
+    bottom: 0;
+    left: -78px;
+    width: 64px;
+  }
+
   .trouble {
     margin: 0 0 24px;
     font-style: italic;
@@ -756,7 +769,13 @@ onMount(() => {
 
     .book {
       display: block;
-      padding: 28px var(--gutter) 72px;
+      padding: 28px var(--gutter) 72px 34px;
+    }
+
+    /* On a phone the braid is one narrow strand at the page's left edge. */
+    .gutter {
+      left: -28px;
+      width: 22px;
     }
   }
 </style>
```

`apps/web/src/lib/reading/braid.ts`:

```ts
import type { Tradition } from './notes.ts';

/** The three traditions that braid; the sky's own facts belong to none of them. */
export type Strand = Exclude<Tradition, 'sky'>;
export const STRANDS: readonly Strand[] = ['hd', 'jy', 'bz'];

/** A paragraph of the page: the middle of its box, from the braid's top, and the traditions its found tags draw on. */
export type BraidBlock = { y: number; traditions: readonly Tradition[] };
export type Braid = {
  width: number;
  strands: { tradition: Strand; x: number; d: string }[];
  knots: { y: number; size: number }[];
  middle: number;
};

const LANES: Readonly<Record<'desktop' | 'phone', { width: number; middle: number; x: Record<Strand, number> }>> = {
  desktop: { width: 64, middle: 32, x: { hd: 14, jy: 32, bz: 50 } },
  phone: { width: 22, middle: 11, x: { hd: 4, jy: 11, bz: 18 } },
};
/** How far above and below a knot a strand leaves its lane and comes back to it. */
const REACH = 46;
const round = (n: number): number => Math.round(n * 10) / 10;

function pathOf(points: readonly (readonly [number, number])[]): string {
  const [first, ...rest] = points;
  if (!first) return '';
  let d = `M${first[0]} ${first[1]}`;
  let [x0, y0] = first;
  for (const [x1, y1] of rest) {
    const c = round((y1 - y0) / 2);
    d += ` C${x0} ${round(y0 + c)}, ${x1} ${round(y1 - c)}, ${x1} ${y1}`;
    [x0, y0] = [x1, y1];
  }
  return d;
}

/**
 * The braid in the gutter (the comps' decision 4): Human Design, Jyotish and BaZi each run down a lane beside the page
 * and come together at each paragraph whose found tags draw on more than one of them. It is computed from the tags,
 * never drawn for effect. A strand never runs back up the page, however close two knots are.
 */
export function braidOf(blocks: readonly BraidBlock[], height: number, phone: boolean): Braid {
  const lanes = LANES[phone ? 'phone' : 'desktop'];
  const knotted = blocks
    .map((block) => ({ y: block.y, traditions: STRANDS.filter((t) => block.traditions.includes(t)) }))
    .filter((block) => block.traditions.length > 1);
  const strands = STRANDS.map((tradition) => {
    const x = lanes.x[tradition];
    const points: [number, number][] = [[x, 0]];
    for (const knot of knotted.filter((k) => k.traditions.includes(tradition))) {
      for (const point of [
        [x, knot.y - REACH],
        [lanes.middle, knot.y],
        [x, knot.y + REACH],
      ] as const) {
        const last = points.at(-1);
        if (last && point[1] > last[1]) points.push([point[0], round(point[1])]);
      }
    }
    if ((points.at(-1)?.[1] ?? 0) < height) points.push([x, round(height)]);
    return { tradition, x, d: pathOf(points) };
  });
  return {
    width: lanes.width,
    strands,
    knots: knotted.map((knot) => ({ y: round(knot.y), size: knot.traditions.length })),
    middle: lanes.middle,
  };
}
```

`apps/web/src/lib/reading/notes.ts` (apply this change):

```diff
diff --git a/apps/web/src/lib/reading/notes.ts b/apps/web/src/lib/reading/notes.ts
index 5c02fbb..a90aaea 100644
--- a/apps/web/src/lib/reading/notes.ts
+++ b/apps/web/src/lib/reading/notes.ts
@@ -47,6 +47,11 @@ const BZ_KINDS: Readonly<Record<string, WhatKind>> = {
   hidden: 'bz-hidden',
 };
 
+/** Whether a word is a tradition's short name, as a mark's `data-tradition` carries it. */
+export function isTradition(name: string): name is Tradition {
+  return Object.hasOwn(TRADITION_NAMES, name);
+}
+
 /** The tradition a tag belongs to: Human Design, Jyotish or BaZi by its prefix; the sky's own facts otherwise. */
 export function traditionOf(id: string): Tradition {
   const prefix = id.split(':')[0];
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/braid.test.ts src/lib/reading/notes.test.ts src/components/reading/ReadingBraid.browser.test.ts src/components/reading/ReadingPage.browser.test.ts && pnpm --filter @yuhd/web build && pnpm exec playwright test e2e/reading.spec.ts`
Expected: PASS on Chromium and WebKit (80 tests in this run), then the end-to-end file on all three projects (24).

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/e2e/reading.spec.ts apps/web/src/components/reading/ReadingBraid.browser.test.ts apps/web/src/components/reading/ReadingBraid.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/braid.test.ts apps/web/src/lib/reading/braid.ts apps/web/src/lib/reading/notes.test.ts apps/web/src/lib/reading/notes.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/reading.spec.ts apps/web/src/components/reading/ReadingBraid.browser.test.ts apps/web/src/components/reading/ReadingBraid.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/braid.test.ts apps/web/src/lib/reading/braid.ts apps/web/src/lib/reading/notes.test.ts apps/web/src/lib/reading/notes.ts
git commit -m "feat(web): three strands braid in the gutter beside a reading's page" -m "Human Design, Jyotish and BaZi each run down a lane beside the page, headed by their marks, and knot at each paragraph whose found tags draw on more than one of them (the comps' decision 4); on a phone they run as one narrow strand at the page's edge. The braid is measured from the page's own paragraphs, so it follows a turn and a note opening." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 8: The constellation and the keepsake's cover

"The constellation grows as you read. The bodies the reading cites, where they stood at birth, joined in the order the reading first cites them; each page adds its stars; it completes on the last page and becomes the keepsake's cover" (the comps' decision 5, and 8 for the cover). `constellationOf` places the cited bodies on an ellipse by their birth longitudes (the band's birth sky), joins them in first-cited order up to the page being read, sizes each by how often it is cited, rings the page's own, and shows the stars still to come faintly; "Then and now" completes it. In ink, for the cover, it keeps only the cited stars and no ring. It names its stars for a screen reader. Beside the page sits a caption, "Its constellation: 2 of 3 stars so far", then "Its constellation, complete"; the menu shows the empty sky and "A reading grows its constellation as you read it". No constellation is shown until the band's birth sky is placed: without it the caption would count stars it can't draw. The grid gains a third column at 1,400 px and wider; narrower, the constellation sits under the page, and on a phone after the text. A reading that cites no body has none. Its classes are `orbit` and `cover-sky`, never `sky`: the home page's global `.sky` is laid absolutely over its parent, which drew the cover's title across the constellation.

**Files:**
- Create: `apps/web/src/components/reading/ReadingConstellation.svelte`
- Create: `apps/web/src/lib/reading/constellation.ts`
- Modify: `apps/web/src/components/reading/Keepsake.svelte`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/Keepsake.browser.test.ts`, `apps/web/src/components/reading/ReadingConstellation.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/reading/constellation.test.ts`

**Interfaces:**
- Consumes: `citationsOf` (Task 1); `ReadingPage`'s `positions` and `page` (Task 1); `bodyOfId`, `SKY_BODIES`, `HD_BODY_NAMES`; `Keepsake.svelte` (plan 1b).
- Produces: `Star`, `Constellation`, `constellationOf(pages, upTo, positions, { ink })` in `lib/reading/constellation.ts`; `ReadingConstellation.svelte` (`constellation`, `ink`); `Keepsake`'s `constellation` prop; `ReadingPage`'s `constellation`, `starsLine` and `.aside`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Keepsake.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Keepsake.browser.test.ts b/apps/web/src/components/reading/Keepsake.browser.test.ts
index 5945d74..f384809 100644
--- a/apps/web/src/components/reading/Keepsake.browser.test.ts
+++ b/apps/web/src/components/reading/Keepsake.browser.test.ts
@@ -2,6 +2,7 @@ import '../../styles/global.css';
 import { describe, expect, it } from 'vitest';
 import { render } from 'vitest-browser-svelte';
 import { bookOf } from '../../lib/reading/book';
+import { constellationOf } from '../../lib/reading/constellation';
 import { parseReading } from '../../lib/reading/markdown';
 import type { PromptFact } from '../../lib/reading/notes';
 import Keepsake from './Keepsake.svelte';
@@ -27,6 +28,7 @@ async function print(unchecked = false) {
   const { title, pages } = bookOf(parseReading(TEXT, unchecked ? new Set() : IDS));
   return await render(Keepsake, {
     unchecked,
+    constellation: constellationOf(pages, pages.length, { moon: { lon: 50, lat: 0 } }, { ink: true }),
     title: title ?? '',
     cover: "A reading of Tokyo test's birth moment, December 30, 1990 in Tokyo, Japan",
     kept: 'Kept December 18, 2026',
@@ -37,6 +39,18 @@ async function print(unchecked = false) {
 }
 
 describe('the printed keepsake', () => {
+  it("draws the reading's constellation, complete and in ink, on its cover, with the title under it", async () => {
+    const { container } = await print();
+    const cover = container.querySelector('.cover svg[role="img"]');
+    expect([cover?.getAttribute('aria-label'), cover?.classList.contains('ink')]).toEqual([
+      "This reading's constellation: Moon",
+      true,
+    ]);
+    // The keepsake is hidden on screen, so its boxes can't be measured here: the constellation takes room in the cover's
+    // flow, never laid over the title, as the site's own `.sky` would lay it.
+    expect(cover?.parentElement ? getComputedStyle(cover.parentElement).position : null).toBe('static');
+  });
+
   it('opens with the title, the birth and the day it was kept, then every page in order', async () => {
     const { container } = await print();
     const text = (selector: string) => [...container.querySelectorAll(selector)].map((n) => n.textContent?.trim());
```

`apps/web/src/components/reading/ReadingConstellation.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { bookOf } from '../../lib/reading/book';
import { constellationOf } from '../../lib/reading/constellation';
import { parseReading } from '../../lib/reading/markdown';
import ReadingConstellation from './ReadingConstellation.svelte';

const SKY = { moon: { lon: 50, lat: 0 }, saturn: { lon: 290, lat: 0 }, jupiter: { lon: 112, lat: 0 } };
const IDS = new Set(['jy:moon:sign:taurus', 'jy:saturn:sign:capricorn', 'jy:jupiter:sign:cancer']);
const { pages } = bookOf(
  parseReading(
    '## One\n\nSaturn ⟦jy:saturn:sign:capricorn⟧, Moon ⟦jy:moon:sign:taurus⟧.\n\n## Two\n\nJupiter ⟦jy:jupiter:sign:cancer⟧.',
    IDS,
  ),
);

describe("a reading's constellation", () => {
  it('is an image named by its stars, the ones read so far bright and the page’s own ringed', async () => {
    const { container } = await render(ReadingConstellation, { constellation: constellationOf(pages, 1, SKY) });
    await expect
      .element(page.getByRole('img', { name: "This reading's constellation: Saturn, Moon and Jupiter" }))
      .toBeInTheDocument();
    expect([container.querySelectorAll('.star.seen').length, container.querySelectorAll('.here').length]).toEqual([
      3, 1,
    ]);
  });

  it('prints in ink on the keepsake’s cover, with no ring', async () => {
    const { container } = await render(ReadingConstellation, {
      constellation: constellationOf(pages, pages.length, SKY, { ink: true }),
      ink: true,
    });
    expect(container.querySelector('svg.ink')).not.toBeNull();
    expect(container.querySelectorAll('.here').length).toBe(0);
  });
});
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index 0319bd8..b20d666 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -255,6 +255,56 @@ describe('the reading page', () => {
     expect(document.querySelectorAll('[data-strand]').length).toBe(3);
   });
 
+  it('grows the constellation beside the page as the reading is read, and completes it on the last page', async () => {
+    // #given a kept reading whose first page cites Saturn and the Moon, and whose second cites Jupiter
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      text: '# Two pages\n\n## The core\n\nSaturn ⟦jy:saturn:sign:capricorn⟧ and the Moon ⟦jy:moon:sign:taurus⟧.\n\n## Your gifts\n\nJupiter ⟦jy:jupiter:sign:cancer⟧.',
+      ids: IDS,
+    });
+    await openPage(profile, { readings: [reading] });
+    // #then it starts with two of its three stars
+    await expect.element(page.getByText('Its constellation: 2 of 3 stars so far')).toBeInTheDocument();
+    // #when the pages are turned, #then it grows, and completes on the last
+    await page.getByRole('button', { name: 'On to Your gifts' }).click();
+    await expect.element(page.getByText('Its constellation: 3 of 3 stars so far')).toBeInTheDocument();
+    await page.getByRole('button', { name: 'On to Then and now' }).click();
+    await expect.element(page.getByText('Its constellation, complete')).toBeInTheDocument();
+  });
+
+  it("leaves the sky dark and the constellation out when the engine can't place the birth sky, and the reading reads on", async () => {
+    // #given an engine that works out the charts but can't place the sky's bodies
+    const engine = fakeEngine();
+    const run = engine.run.bind(engine);
+    engine.run = (job) =>
+      run((client) =>
+        job({
+          ...client,
+          positions: async () => {
+            throw new EngineError('wasm-load-failed', 'the sky could not be placed');
+          },
+        }),
+      );
+    const profile = profileOf(EXACT);
+    const reading = readingOf({
+      profileId: profile.id,
+      createdAt: '2026-12-18T10:00:00.000Z',
+      keptAt: '2026-12-18T10:00:00.000Z',
+      text: '# One page\n\n## The core\n\nYou feel things deeply ⟦jy:moon:sign:taurus⟧.',
+      ids: IDS,
+    });
+    await openPage(profile, { readings: [reading], engine });
+    // #then the reading reads, with no band and no constellation claiming stars it can't draw
+    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
+    await expect.poll(() => engine.calls.timing.length).toBeGreaterThan(0);
+    await new Promise((resolve) => setTimeout(resolve, 200));
+    expect(document.querySelectorAll('.band [data-body]').length).toBe(0);
+    expect(document.querySelector('.aside')).toBeNull();
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/lib/reading/constellation.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { EclipticPositions } from '../chart/birth-sky.ts';
import { bookOf } from './book.ts';
import { constellationOf } from './constellation.ts';
import { parseReading } from './markdown.ts';

const SKY: EclipticPositions = {
  moon: { lon: 50, lat: 0 },
  jupiter: { lon: 112, lat: 0 },
  saturn: { lon: 290, lat: 0 },
};
const IDS = ['jy:moon:sign:taurus', 'jy:saturn:sign:capricorn', 'jy:jupiter:sign:cancer', 'jy:moon:house:9'];
const { pages } = bookOf(
  parseReading(
    [
      '## One',
      'Saturn ⟦jy:saturn:sign:capricorn⟧, the Moon ⟦jy:moon:sign:taurus⟧ and the Moon again ⟦jy:moon:house:9⟧.',
      '## Two',
      'Jupiter ⟦jy:jupiter:sign:cancer⟧ and a tag not in the chart ⟦jy:mars:sign:aries⟧.',
    ].join('\n\n'),
    new Set(IDS),
  ),
);
const named = (c: ReturnType<typeof constellationOf>) => c.stars.filter((s) => s.seen).map((s) => s.body);

describe('constellationOf', () => {
  it('joins the bodies the reading has cited so far, in the order it first cites them', () => {
    // #given the first page read
    const first = constellationOf(pages, 0, SKY);
    // #then Saturn and the Moon are its stars, joined by one line, with Jupiter still to come
    expect([named(first), first.lines.length, first.seen, first.all]).toEqual([['moon', 'saturn'], 1, 2, 3]);
  });

  it('adds each page’s stars, and completes on "Then and now"', () => {
    const last = constellationOf(pages, pages.length, SKY);
    expect([named(last), last.lines.length, last.seen, last.all]).toEqual([['moon', 'jupiter', 'saturn'], 2, 3, 3]);
  });

  it('sets each star where its body stood at birth, larger the more it is cited', () => {
    const c = constellationOf(pages, pages.length, SKY);
    const star = (body: string) => c.stars.find((s) => s.body === body);
    expect((star('moon')?.r ?? 0) > (star('jupiter')?.r ?? 0)).toBe(true);
    expect(c.stars.every((s) => Math.abs(((s.x - 110) / 92) ** 2 + ((s.y - 90) / 72) ** 2 - 1) < 0.01)).toBe(true);
  });

  it("rings the stars of the page being read, but not on the keepsake's cover, where the stars yet to come are left out", () => {
    const reading = constellationOf(pages, 1, SKY);
    const cover = constellationOf(pages.slice(0, 1), 1, SKY, { ink: true });
    expect([reading.stars.filter((s) => s.here).map((s) => s.body), cover.stars.filter((s) => s.here)]).toEqual([
      ['jupiter'],
      [],
    ]);
    expect(cover.stars.every((s) => s.seen)).toBe(true);
  });

  it('names the stars it has, for a screen reader, in the order they were cited', () => {
    expect(constellationOf(pages, pages.length, SKY).label).toBe(
      "This reading's constellation: Saturn, Moon and Jupiter",
    );
  });

  it('has no stars until the birth sky is placed', () => {
    expect(constellationOf(pages, 0, null).stars).toEqual([]);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/constellation.test.ts src/components/reading/ReadingConstellation.browser.test.ts src/components/reading/Keepsake.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: "Cannot find module './constellation.ts'", the figure's import, the cover test, and the page's caption test.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Keepsake.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Keepsake.svelte b/apps/web/src/components/reading/Keepsake.svelte
index 9493b43..c3f08ea 100644
--- a/apps/web/src/components/reading/Keepsake.svelte
+++ b/apps/web/src/components/reading/Keepsake.svelte
@@ -1,9 +1,11 @@
 <script lang="ts">
 import type { BookPage } from '../../lib/reading/book';
+import type { Constellation } from '../../lib/reading/constellation';
 import { type Gathered, gather, type Mark as MarkNode } from '../../lib/reading/gather';
 import type { Inline } from '../../lib/reading/markdown';
 import { type PromptFact, TRADITION_NAMES } from '../../lib/reading/notes';
 import Mark from './Mark.svelte';
+import ReadingConstellation from './ReadingConstellation.svelte';
 
 /**
  * The printed keepsake (spec §3.6, the comps' decision 8): ink on white, the title and the birth, every page in order,
@@ -20,8 +22,10 @@ type Props = {
   colophon: string;
   /** This device couldn't rebuild the reading's chart, so its tags print as unchecked, never as wrong. */
   unchecked?: boolean;
+  /** The reading's constellation, complete and in ink, for the cover (the comps' decision 8). */
+  constellation?: Constellation | null;
 };
-let { title, cover, kept, pages, facts, colophon, unchecked = false }: Props = $props();
+let { title, cover, kept, pages, facts, colophon, unchecked = false, constellation = null }: Props = $props();
 
 type Run = Gathered[];
 type Part =
@@ -80,6 +84,9 @@ const factsOf = (mark: MarkNode): string => mark.ids.map((id) => facts.get(id)?.
 
 <section class="keepsake" aria-label="The printed keepsake">
   <div class="cover">
+    {#if constellation && constellation.stars.length > 0}
+      <div class="cover-sky"><ReadingConstellation {constellation} ink /></div>
+    {/if}
     <h1>{title}</h1>
     <p>{cover}</p>
     <p>{kept}</p>
@@ -167,6 +174,11 @@ const factsOf = (mark: MarkNode): string => mark.ids.map((id) => facts.get(id)?.
     line-height: 1.05;
   }
 
+  .cover-sky {
+    width: 220px;
+    margin: 0 auto 28px;
+  }
+
   .cover p {
     margin: 0;
     font-style: italic;
```

`apps/web/src/components/reading/ReadingConstellation.svelte`:

```svelte
<script lang="ts">
import type { Constellation } from '../../lib/reading/constellation';

/** A reading's constellation (the comps' decision 5), on the screen in light, or on the keepsake's cover in ink. */
type Props = { constellation: Constellation; ink?: boolean };
let { constellation, ink = false }: Props = $props();
</script>

<svg class="constellation" class:ink viewBox="0 0 220 180" role="img" aria-label={constellation.label}>
  <ellipse class="orbit" cx="110" cy="90" rx="92" ry="72"></ellipse>
  {#each constellation.lines as line, i (i)}<line class="line" {...line}></line>{/each}
  {#each constellation.stars as star (star.body)}
    <circle class="star" class:seen={star.seen} cx={star.x} cy={star.y} r={star.r} data-star={star.body}></circle>
    {#if star.here}<circle class="here" cx={star.x} cy={star.y} r={star.r + 6}></circle>{/if}
    {#if star.name}
      <text x={star.name.x} y={star.name.y} text-anchor={star.name.anchor}>{star.name.text}</text>
    {/if}
  {/each}
</svg>

<style>
  .constellation {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }

  .orbit {
    fill: none;
    stroke: var(--ink);
    stroke-opacity: 0.08;
  }

  .line {
    stroke: var(--arc);
    stroke-opacity: 0.42;
  }

  .star {
    fill: var(--ink);
    fill-opacity: 0.18;
  }

  .star.seen {
    fill: var(--arc);
    fill-opacity: 1;
  }

  .here {
    fill: none;
    stroke: var(--arc);
    stroke-opacity: 0.35;
  }

  text {
    font-size: 12px;
    font-style: italic;
    fill: rgb(241 234 217 / 0.6);
  }

  .ink .orbit {
    stroke: #d8d4cb;
    stroke-opacity: 1;
  }

  .ink .line {
    stroke: #8a6a3a;
    stroke-opacity: 0.9;
    stroke-width: 0.8;
  }

  .ink .star.seen {
    fill: #1b1b1f;
  }

  .ink text {
    fill: #4a4740;
  }
</style>
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 54fda94..8fd03dc 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -13,6 +13,7 @@ import { MARK_PATHS, MARK_SUN, MARK_VIEW_BOX } from '../../lib/mark';
 import { bandOf, citedBodies, movingBodies } from '../../lib/reading/band';
 import { bookOf, citationsOf, pageTitles } from '../../lib/reading/book';
 import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
+import { constellationOf } from '../../lib/reading/constellation';
 import { chartLight, frontispieces } from '../../lib/reading/frontis';
 import { parseReading } from '../../lib/reading/markdown';
 import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, VOICES } from '../../lib/reading/menu';
@@ -48,6 +49,7 @@ import PasteBack from './PasteBack.svelte';
 import ReadingBand from './ReadingBand.svelte';
 import ReadingBook from './ReadingBook.svelte';
 import ReadingBraid from './ReadingBraid.svelte';
+import ReadingConstellation from './ReadingConstellation.svelte';
 import ReadingThreads from './ReadingThreads.svelte';
 
 /**
@@ -168,6 +170,15 @@ const lit = $derived(
     : [],
 );
 const band = $derived(positions && view > 0 ? bandOf(positions, lit, view) : null);
+/** The constellation beside the page, grown to the page being read (the comps' decision 5). */
+const constellation = $derived(constellationOf(openBook?.pages ?? [], openBook ? page : -1, positions));
+const starsLine = $derived(
+  !openBook
+    ? 'A reading grows its constellation as you read it'
+    : page >= openBook.pages.length
+      ? 'Its constellation, complete'
+      : `Its constellation: ${constellation.seen} of ${constellation.all} star${constellation.all === 1 ? '' : 's'} so far`,
+);
 const frontis = $derived(openBook && envelope ? frontispieces(openBook.pages, open?.request ?? null, envelope) : []);
 /** The found tags of a page, for the parts of its figure they light. */
 /** The year a reading was written for, as its prompt gave it; a reading pasted with no prompt, today's year. */
@@ -607,12 +618,20 @@ onMount(() => {
           <PasteBack {waiting} check={checkFor} {place} {href} onkeep={keep} onchecked={(waits) => (pasted = waits)} />
         {/if}
       </main>
+      <!-- No constellation until the birth sky is placed: its caption would count stars it can't draw. -->
+      {#if positions && (!openBook || constellation.all > 0)}
+        <div class="aside">
+          <ReadingConstellation {constellation} />
+          <p class="caption">{starsLine}</p>
+        </div>
+      {/if}
     </div>
   {/if}
 </div>
 
 {#if open && openBook && profile}
   <Keepsake
+    constellation={constellationOf(openBook.pages, openBook.pages.length, positions, { ink: true })}
     unchecked={open.ids === null}
     title={openBook.title ?? 'Your reading'}
     cover={`A reading of ${name}'s birth moment, ${birthDate(profile.details.date)} in ${profile.details.place.label}`}
@@ -738,6 +757,35 @@ onMount(() => {
     outline: none;
   }
 
+  /* The constellation sits under the page, and beside it where the screen has room (the comps' decision 5). */
+  .aside {
+    grid-column: 2;
+    max-width: 280px;
+    margin-top: 32px;
+  }
+
+  .caption {
+    margin: 8px 0 0;
+    font-size: 15px;
+    font-style: italic;
+    color: var(--ink-3);
+    text-align: center;
+  }
+
+  @media (min-width: 1400px) {
+    .book {
+      grid-template-columns: 220px minmax(0, 660px) 220px;
+    }
+
+    .aside {
+      grid-row: 1;
+      grid-column: 3;
+      max-width: none;
+      margin-top: 0;
+      padding-top: 12px;
+    }
+  }
+
   /* The braid runs in the gap between the contents and the page (the comps' decision 4). */
   .gutter {
     position: absolute;
@@ -772,6 +820,11 @@ onMount(() => {
       padding: 28px var(--gutter) 72px 34px;
     }
 
+    .aside {
+      max-width: 240px;
+      margin: 40px auto 0;
+    }
+
     /* On a phone the braid is one narrow strand at the page's left edge. */
     .gutter {
       left: -28px;
```

`apps/web/src/lib/reading/constellation.ts`:

```ts
import type { EclipticPositions } from '../chart/birth-sky.ts';
import { bodyOfId, SKY_BODIES, type SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';
import { type BookPage, citationsOf } from './book.ts';

export type Star = {
  body: SkyBody;
  x: number;
  y: number;
  r: number;
  /** Cited on a page read so far. */
  seen: boolean;
  /** Cited on the page being read. */
  here: boolean;
  name: { x: number; y: number; anchor: 'start' | 'end'; text: string } | null;
};
export type Constellation = {
  stars: Star[];
  lines: { x1: number; y1: number; x2: number; y2: number }[];
  seen: number;
  all: number;
  /** What a screen reader hears for the figure. */
  label: string;
};

/** The figure's own box is 220 by 180: the sky at birth drawn as an ellipse around its middle. */
const CENTER = { x: 110, y: 90 };
const RADIUS = { x: 92, y: 72 };
const NAME_STEP = 13;
const round = (n: number): number => Math.round(n * 10) / 10;

/** The bodies a page's found tags are about, a body once for each tag. */
function bodiesOn(page: BookPage | undefined): SkyBody[] {
  return citationsOf(page?.blocks ?? []).flatMap((c) => {
    const body = c.status === 'found' ? bodyOfId(c.id) : null;
    return body ? [body] : [];
  });
}

const once = <T>(list: readonly T[]): T[] => [...new Set(list)];

/** "A", "A and B", "A, B and C". */
function listed(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * A reading's constellation (the comps' decision 5): the bodies it cites, where they stood at birth, joined in the
 * order it first cites them, larger the more it cites them. It grows with each page read up to `upTo`, the page being
 * read, whose stars are ringed; "Then and now" (`upTo` past the last page) completes it. In ink, for the keepsake's
 * cover, it has only the stars the reading cites, unringed.
 */
export function constellationOf(
  pages: readonly BookPage[],
  upTo: number,
  positions: EclipticPositions | null,
  options: { ink?: boolean } = {},
): Constellation {
  const cited = pages.slice(0, upTo + 1).flatMap(bodiesOn);
  const firsts = once(cited);
  const everything = once(pages.flatMap(bodiesOn));
  const here = new Set(options.ink || upTo >= pages.length ? [] : bodiesOn(pages[upTo]));
  const label = firsts.length
    ? `This reading's constellation: ${listed(firsts.map((body) => HD_BODY_NAMES[body]))}`
    : "This reading's constellation, with no stars yet";
  const summary = { seen: firsts.length, all: everything.length, label };
  if (!positions) return { stars: [], lines: [], ...summary };
  const at = (body: SkyBody): { x: number; y: number } | null => {
    const placed = positions[body];
    if (!placed) return null;
    const t = ((placed.lon - 90) * Math.PI) / 180;
    return { x: round(CENTER.x + RADIUS.x * Math.cos(t)), y: round(CENTER.y - RADIUS.y * Math.sin(t)) };
  };
  const taken: { x: number; y: number }[] = [];
  const stars = SKY_BODIES.filter(
    (body) => everything.includes(body) && (!options.ink || firsts.includes(body)),
  ).flatMap((body): Star[] => {
    const point = at(body);
    if (!point) return [];
    const seen = firsts.includes(body);
    const count = cited.filter((b) => b === body).length;
    let y = point.y + 14;
    while (taken.some((t) => Math.abs(t.x - point.x) < 40 && Math.abs(t.y - y) < NAME_STEP)) y += NAME_STEP;
    if (seen) taken.push({ x: point.x, y });
    const right = point.x > CENTER.x;
    return [
      {
        body,
        ...point,
        r: round(seen ? 1.8 + Math.min(4, count * 0.6) : 1.2),
        seen,
        here: here.has(body),
        name: seen
          ? { x: right ? point.x + 8 : point.x - 8, y, anchor: right ? 'start' : 'end', text: HD_BODY_NAMES[body] }
          : null,
      },
    ];
  });
  const points = firsts.flatMap((body) => at(body) ?? []);
  const lines = points.slice(1).map((p, i) => ({ x1: points[i]?.x ?? p.x, y1: points[i]?.y ?? p.y, x2: p.x, y2: p.y }));
  return { stars, lines, ...summary };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/constellation.test.ts src/components/reading/ReadingConstellation.browser.test.ts src/components/reading/Keepsake.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (84 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/Keepsake.browser.test.ts apps/web/src/components/reading/Keepsake.svelte apps/web/src/components/reading/ReadingConstellation.browser.test.ts apps/web/src/components/reading/ReadingConstellation.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/constellation.test.ts apps/web/src/lib/reading/constellation.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/Keepsake.browser.test.ts apps/web/src/components/reading/Keepsake.svelte apps/web/src/components/reading/ReadingConstellation.browser.test.ts apps/web/src/components/reading/ReadingConstellation.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/constellation.test.ts apps/web/src/lib/reading/constellation.ts
git commit -m "feat(web): a reading's constellation grows beside its pages and covers its keepsake" -m "The bodies a reading cites, where they stood at birth, are joined in the order it first cites them and grow with each page read, the page's own ringed, until Then and now completes them (the comps' decision 5); the keepsake prints them in ink on its cover (decision 8). A reading that cites no body has no constellation." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 9: Stardust

"The old page dissolves into stardust and the new one gathers into its frontispiece. Under reduced motion, pages simply change" (the comps' decision 6); a pasted reading's tags "fly home" (the surface brief's story); "the page-turn dust is a canvas that exists only during a turn, so a resting page costs nothing" (the comps' notes). `grainsFrom` scatters grains over the old page's lines (more for a longer line, at most 40 a line, one seed always scattering one way, with 3a's `seeded`); `grainAt` drifts them up as they fade, gone by `DISSOLVE_MS`. `motesFrom` and `moteAt` fly a checked mark's motes along an arc to its bodies' `homes` on the band, settling as light, or let a tag not in the chart drift near its mark and fade. `Stardust` draws any of them on a fixed canvas for its duration and then removes itself. `ReadingBook` dissolves the old page as it turns (the new page still comes in at once, so nothing waits on the dust); each page's figure gathers with 3a's `Gather`, shortened to 1.1 s for a page (the question marks its words `data-gather-box` to be gathered into); `PasteBack` flies a checked reading's tags home once the band's sky is placed. A still page, or reduced motion, has none of it.

**Files:**
- Create: `apps/web/src/components/reading/Stardust.svelte`
- Create: `apps/web/src/lib/reading/stardust.ts`
- Modify: `apps/web/src/components/reading/FrontisQuestion.svelte`
- Modify: `apps/web/src/components/reading/PasteBack.svelte`
- Modify: `apps/web/src/components/reading/ReadingBook.svelte`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/PasteBack.browser.test.ts`, `apps/web/src/components/reading/ReadingBook.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/components/reading/Stardust.browser.test.ts`, `apps/web/src/lib/reading/stardust.test.ts`

**Interfaces:**
- Consumes: `Band['homes']`, `Point` (Task 1); Prose's `.pt` `data-ids` and `data-status` (Task 2); `ReadingPage`'s `figure` snippet (Task 4); 3a's `Gather.svelte` and `seeded` (`scripts/sky/stardust.ts`); `bodyOfId`.
- Produces: `DISSOLVE_MS`, `FLIGHT_MS`, `Box`, `Grain`, `Mote`, `Speck`, `grainsFrom(lines, seed)`, `grainAt(grain, t)`, `motesFrom(from, homes, found, seed)`, `moteAt(mote, u)` in `lib/reading/stardust.ts`; `Stardust.svelte` (`frame`, `duration`, `onend`); `PasteBack`'s `homes` and `still` props; `ReadingPage`'s `drawn` snippet inside `Gather`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/PasteBack.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/PasteBack.browser.test.ts b/apps/web/src/components/reading/PasteBack.browser.test.ts
index 8ce0a7a..5005af5 100644
--- a/apps/web/src/components/reading/PasteBack.browser.test.ts
+++ b/apps/web/src/components/reading/PasteBack.browser.test.ts
@@ -2,6 +2,8 @@ import '../../styles/global.css';
 import { describe, expect, it, vi } from 'vitest';
 import { page } from 'vitest/browser';
 import { render } from 'vitest-browser-svelte';
+import type { SkyBody } from '../../lib/chart/links';
+import type { Point } from '../../lib/reading/band';
 import { parseReading } from '../../lib/reading/markdown';
 import type { ReadingRecord } from '../../lib/reading/record';
 import { type CheckedPaste, checkPaste } from '../../lib/reading/session';
@@ -9,6 +11,7 @@ import { readingOf } from '../../lib/reading/testing';
 import PasteBack from './PasteBack.svelte';
 
 const IDS = new Set(['hd:type:manifestor']);
+const MOON_HOME: ReadonlyMap<SkyBody, Point> = new Map([['moon', { x: 300, y: 30 }]]);
 const READING = 'You begin ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧ ⟦??⟧.';
 const waitingAt = (createdAt: string, ticks: ReadingRecord['request']) =>
   readingOf({ profileId: 'p', state: 'waiting', keptAt: null, text: '', createdAt, request: ticks });
@@ -156,4 +159,44 @@ describe('bringing the reading back', () => {
     await page.getByRole('button', { name: 'Paste again' }).click();
     await expect.element(page.getByRole('textbox', { name: 'The reading, pasted' })).toHaveValue('');
   });
+
+  it("sends a checked reading's tags flying home to their bodies on the band, then clears the sky", async () => {
+    // #given the Moon's place on the band, and motion allowed
+    const moon = new Set(['jy:moon:sign:taurus']);
+    await render(PasteBack, {
+      waiting: [],
+      check: (text: string) => {
+        const result = checkPaste(text, moon);
+        return result.ok ? { ...result, blocks: parseReading(text, moon), facts: new Map() } : result;
+      },
+      place: () => 'link' as const,
+      href: (id: string) => id,
+      onkeep: async () => {},
+      homes: MOON_HOME,
+      still: false,
+    });
+    // #when a reading citing the Moon is checked
+    await paste('You feel things deeply ⟦jy:moon:sign:taurus⟧.');
+    await checkIt();
+    // #then its dust flies, and is gone once it has landed
+    const dust = () => document.querySelectorAll('canvas.stardust').length;
+    await expect.poll(dust).toBe(1);
+    await expect.poll(dust, { timeout: 4000 }).toBe(0);
+  });
+
+  it('keeps still when motion is reduced', async () => {
+    await render(PasteBack, {
+      waiting: [],
+      check: checker(),
+      place: () => 'link' as const,
+      href: (id: string) => id,
+      onkeep: async () => {},
+      homes: MOON_HOME,
+      still: true,
+    });
+    await paste(READING);
+    await checkIt();
+    await expect.element(page.getByRole('status')).toBeVisible();
+    expect(document.querySelectorAll('canvas.stardust').length).toBe(0);
+  });
 });
```

`apps/web/src/components/reading/ReadingBook.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.browser.test.ts b/apps/web/src/components/reading/ReadingBook.browser.test.ts
index 4371af7..3f1541b 100644
--- a/apps/web/src/components/reading/ReadingBook.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingBook.browser.test.ts
@@ -12,7 +12,7 @@ const BOOK = bookOf(
 );
 const last = createRawSnippet(() => ({ render: () => '<p>The back matter.</p>' }));
 
-async function open(notice: string | null = null) {
+async function open(notice: string | null = null, still = true) {
   return await render(ReadingBook, {
     title: 'The one who starts',
     sub: "A gentle reading of Tokyo test's birth moment, kept December 18, 2026.",
@@ -22,7 +22,7 @@ async function open(notice: string | null = null) {
     facts: new Map(),
     place: () => 'link' as const,
     href: (id: string) => id,
-    still: true,
+    still,
   });
 }
 
@@ -62,6 +62,23 @@ describe('a kept reading, as a book', () => {
     }
   });
 
+  it('dissolves the old page into dust as it turns, and keeps still when motion is reduced', async () => {
+    const dust = () => document.querySelectorAll('canvas.stardust').length;
+    // #given a book that moves
+    const moving = await open(null, false);
+    // #when it turns
+    await next().click();
+    // #then dust drifts up from the old page, and is gone in well under a second
+    await expect.poll(dust).toBe(1);
+    await expect.poll(dust, { timeout: 2000 }).toBe(0);
+    moving.unmount();
+    // #and a still book turns with no dust at all
+    await open(null, true);
+    await next().click();
+    await expect.element(page.getByText('Second words.')).toBeVisible();
+    expect(dust()).toBe(0);
+  });
+
   it('turns to the next page and back, moving focus to the page heading', async () => {
     // #given the first page
     await open();
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index b20d666..02944ff 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -25,7 +25,13 @@ const IDS = readingIds(EXACT, TIMING);
 
 async function openPage(
   profile: Profile,
-  options: { readings?: ReadingRecord[]; engine?: FakeEngine; store?: ProfileStore; hash?: string } = {},
+  options: {
+    readings?: ReadingRecord[];
+    engine?: FakeEngine;
+    store?: ProfileStore;
+    hash?: string;
+    still?: boolean;
+  } = {},
 ) {
   const store = options.store ?? (await storeWith([profile]));
   for (const reading of options.readings ?? []) await store.putReading(reading);
@@ -38,7 +44,7 @@ async function openPage(
     engine,
     engineVersion: EXACT.engine.version,
     now: () => NOW,
-    still: true,
+    still: options.still ?? true,
     hash: () => options.hash ?? `#${profile.id}`,
     afterLoad: async () => {},
     copyText: async (text: string) => {
@@ -305,6 +311,15 @@ describe('the reading page', () => {
     expect(document.querySelector('.aside')).toBeNull();
   });
 
+  it("gathers each page's figure from stardust when the page moves", async () => {
+    // #given a kept reading, on a page that moves
+    const profile = profileOf(EXACT);
+    await openPage(profile, { readings: [kept(profile, 'One page', '2026-12-18T10:00:00.000Z')], still: false });
+    // #then its figure gathers, and is whole once it has
+    await expect.poll(() => document.querySelectorAll('.leaf [data-gather]').length).toBe(1);
+    await expect.poll(() => document.querySelectorAll('.leaf [data-gathered]').length, { timeout: 5000 }).toBe(1);
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/components/reading/Stardust.browser.test.ts`:

```ts
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Stardust from './Stardust.svelte';

describe('stardust', () => {
  it('draws its dust over the page for its time, then says it is done', async () => {
    // #given dust that lasts 120 ms
    const onend = vi.fn();
    const frame = vi.fn(() => [{ x: 10, y: 10, alpha: 0.5, found: true }]);
    const { container } = await render(Stardust, { frame, duration: 120, onend });
    // #then a canvas covers the window, out of the accessibility tree, and the dust is drawn until it ends
    const canvas = container.querySelector('canvas');
    expect([canvas?.getAttribute('aria-hidden'), canvas ? getComputedStyle(canvas).position : null]).toEqual([
      'true',
      'fixed',
    ]);
    await expect.poll(() => onend.mock.calls.length).toBe(1);
    expect(frame.mock.calls.length).toBeGreaterThan(1);
  });
});
```

`apps/web/src/lib/reading/stardust.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { DISSOLVE_MS, grainAt, grainsFrom, moteAt, motesFrom } from './stardust.ts';

describe("a turned page's dust", () => {
  const lines = [
    { left: 100, top: 200, width: 560, height: 30 },
    { left: 100, top: 240, width: 70, height: 30 },
  ];

  it('scatters grains over each line of the old page, more for longer lines, at most 40 a line', () => {
    const grains = grainsFrom(lines, 7);
    expect(grains.length).toBe(40 + 5);
    expect(grains.every((g) => g.x >= 100 && g.x <= 660 && g.y >= 200 && g.y <= 270)).toBe(true);
  });

  it('drifts each grain upward and fades it out by the end of the turn', () => {
    const [grain] = grainsFrom(lines, 7);
    const start = grain ? grainAt(grain, 0) : null;
    const end = grain ? grainAt(grain, DISSOLVE_MS) : null;
    expect([(end?.y ?? 0) < (start?.y ?? 0), start?.alpha, end?.alpha]).toEqual([true, 0.75, 0]);
  });

  it('scatters the same dust for the same seed', () => {
    expect(grainsFrom(lines, 3)).toEqual(grainsFrom(lines, 3));
  });
});

describe("a checked tag's flight home", () => {
  it('sends a found mark’s motes to its bodies on the band, settling as light', () => {
    // #given a mark citing two bodies
    const motes = motesFrom(
      { x: 300, y: 600 },
      [
        { x: 500, y: 30 },
        { x: 700, y: 40 },
      ],
      true,
      1,
    );
    // #then fourteen motes fly, half to each body, and land within a few pixels of it, still lit
    const landed = motes.map((m) => moteAt(m, 1));
    expect(motes.length).toBe(14);
    expect(landed.filter((p) => Math.abs(p.x - 500) < 4 && Math.abs(p.y - 30) < 4).length).toBe(7);
    expect(landed.every((p) => p.alpha > 0)).toBe(true);
  });

  it('lets a tag not in the chart drift near its mark and fade out', () => {
    const motes = motesFrom({ x: 300, y: 600 }, [], false, 1);
    const landed = motes.map((m) => moteAt(m, 1));
    expect(landed.every((p) => Math.abs(p.x - 300) < 64 && p.alpha === 0)).toBe(true);
  });

  it('arcs up on its way, highest midway', () => {
    const [mote] = motesFrom({ x: 300, y: 600 }, [{ x: 300, y: 30 }], true, 1);
    const straight = mote ? mote.y + (mote.ty - mote.y) * (1 - (1 - 0.5) ** 3) : 0;
    expect(mote ? moteAt(mote, 0.5).y : 0).toBeLessThan(straight);
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/stardust.test.ts src/components/reading/Stardust.browser.test.ts src/components/reading/ReadingBook.browser.test.ts src/components/reading/PasteBack.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: "Cannot find module './stardust.ts'", the overlay's import, the book's dissolve test, the paste-back flight test, and the page's gathering test.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/FrontisQuestion.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/FrontisQuestion.svelte b/apps/web/src/components/reading/FrontisQuestion.svelte
index b5e783b..c2c26a7 100644
--- a/apps/web/src/components/reading/FrontisQuestion.svelte
+++ b/apps/web/src/components/reading/FrontisQuestion.svelte
@@ -5,7 +5,7 @@ let { text }: Props = $props();
 </script>
 
 <figure class="question">
-  <blockquote>{text}</blockquote>
+  <blockquote data-gather-box>{text}</blockquote>
   <figcaption>you asked, in your own words</figcaption>
 </figure>
```

`apps/web/src/components/reading/PasteBack.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/PasteBack.svelte b/apps/web/src/components/reading/PasteBack.svelte
index fdeb1f9..cb74c2c 100644
--- a/apps/web/src/components/reading/PasteBack.svelte
+++ b/apps/web/src/components/reading/PasteBack.svelte
@@ -1,10 +1,14 @@
 <script lang="ts">
-import { untrack } from 'svelte';
+import { tick, untrack } from 'svelte';
+import { bodyOfId, type SkyBody } from '../../lib/chart/links';
+import type { Point } from '../../lib/reading/band';
 import { bookOf } from '../../lib/reading/book';
 import type { Place } from '../../lib/reading/notes';
 import type { ReadingRecord } from '../../lib/reading/record';
 import { type CheckedPaste, citationSummary, readingLine } from '../../lib/reading/session';
+import { FLIGHT_MS, type Mote, moteAt, motesFrom } from '../../lib/reading/stardust';
 import Prose from './Prose.svelte';
+import Stardust from './Stardust.svelte';
 
 /**
  * Bring the reading back (spec §3.4): paste it, choose the prompt it answers when several wait, check it here, then
@@ -20,8 +24,11 @@ type Props = {
   onkeep: (text: string, answering: ReadingRecord | null) => Promise<void>;
   /** Whether a checked reading now waits to be kept. */
   onchecked?: (waiting: boolean) => void;
+  /** Where each body sits on the sky band, for a checked reading's tags to fly home to; none until the sky is placed. */
+  homes?: ReadonlyMap<SkyBody, Point> | null;
+  still?: boolean;
 };
-let { waiting, check, place, href, onkeep, onchecked = () => {} }: Props = $props();
+let { waiting, check, place, href, onkeep, onchecked = () => {}, homes = null, still = false }: Props = $props();
 const uid = $props.id();
 const NONE = 'none';
 
@@ -29,6 +36,8 @@ let text = $state('');
 let chosen = $state<string | null>(null);
 let checked = $state.raw<CheckedPaste | null>(null);
 let keeping = $state(false);
+let checkedBox = $state<HTMLElement | null>(null);
+let flight = $state.raw<Mote[] | null>(null);
 
 /** The newest waiting prompt answers the reading unless the visitor picks another, or none. */
 const answeringId = $derived(chosen ?? waiting[0]?.id ?? NONE);
@@ -48,6 +57,20 @@ $effect(() => {
 function checkIt(): void {
   checked = check(text, answering);
   onchecked(checked.ok);
+  if (checked.ok && homes && !still) void flyHome(homes);
+}
+
+/** Each checked tag flies home as dust: a found one to its bodies on the band, the rest drifting near its mark. */
+async function flyHome(to: ReadonlyMap<SkyBody, Point>): Promise<void> {
+  await tick();
+  const marks = [...(checkedBox?.querySelectorAll('.pt') ?? [])];
+  flight = marks.flatMap((mark, i) => {
+    const box = mark.getBoundingClientRect();
+    const found = mark.getAttribute('data-status') === 'found';
+    const bodies = found ? (mark.getAttribute('data-ids')?.split(' ') ?? []).map(bodyOfId) : [];
+    const ends = [...new Set(bodies)].flatMap((body) => (body ? (to.get(body) ?? []) : []));
+    return motesFrom({ x: box.left + box.width / 2, y: box.top + box.height / 2 }, ends, found, i + 1);
+  });
 }
 
 function changed(): void {
@@ -120,7 +143,7 @@ function again(): void {
   {#if checked && !checked.ok}
     <p class="problem" role="alert">{checked.problem}</p>
   {:else if checked?.ok && summary}
-    <div class="checked">
+    <div class="checked" bind:this={checkedBox}>
       <p class="summary" role="status">
         {summary.total} · <b>{summary.found}</b>{#if summary.missing}{' · '}<em>{summary.missing}</em>{/if}{#if summary.unreadable}{' · '}<em
             >{summary.unreadable}</em
@@ -135,6 +158,11 @@ function again(): void {
   {/if}
 </section>
 
+{#if flight}
+  {@const motes = flight}
+  <Stardust frame={(t) => motes.map((mote) => moteAt(mote, t / FLIGHT_MS))} duration={FLIGHT_MS} onend={() => (flight = null)} />
+{/if}
+
 <style>
   .take {
     margin: 44px 0 0;
```

`apps/web/src/components/reading/ReadingBook.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingBook.svelte b/apps/web/src/components/reading/ReadingBook.svelte
index 2ec9d3b..a0d6e9e 100644
--- a/apps/web/src/components/reading/ReadingBook.svelte
+++ b/apps/web/src/components/reading/ReadingBook.svelte
@@ -4,7 +4,9 @@ import { fade } from 'svelte/transition';
 import { BAND_HEIGHT } from '../../lib/reading/band';
 import { type BookPage, pageTitles } from '../../lib/reading/book';
 import type { Place, PromptFact } from '../../lib/reading/notes';
+import { type Box, DISSOLVE_MS, type Grain, grainAt, grainsFrom } from '../../lib/reading/stardust';
 import Prose from './Prose.svelte';
+import Stardust from './Stardust.svelte';
 import { swipe } from './swipe';
 
 /**
@@ -45,10 +47,29 @@ let {
 const titles = $derived(pageTitles(pages));
 let heading = $state<HTMLElement | null>(null);
 let leaf = $state<HTMLElement | null>(null);
+let sheet = $state<HTMLElement | null>(null);
+let dust = $state.raw<Grain[] | null>(null);
+let turns = 0;
+
+/** The lines of the page as it is, where the window shows them, for its dust. */
+function linesOf(root: HTMLElement): Box[] {
+  return [...root.querySelectorAll('p, li, h1, h2, h3, blockquote')].flatMap((node) => {
+    const range = document.createRange();
+    range.selectNodeContents(node);
+    return [...range.getClientRects()]
+      .filter((r) => r.width > 0 && r.bottom > 0 && r.top < innerHeight)
+      .map((r) => ({ left: r.left, top: r.top, width: r.width, height: r.height }));
+  });
+}
 
 /** Turns to a page, as a reader would: focus goes to its heading, and its top comes into view under the sky band. */
 export async function turn(to: number): Promise<void> {
   if (to < 0 || to >= titles.length || to === page) return;
+  // The old page dissolves into stardust as the new one comes in (the comps' decision 6); a still page just changes.
+  if (!still && sheet) {
+    turns += 1;
+    dust = grainsFrom(linesOf(sheet), turns);
+  }
   page = to;
   await tick();
   heading?.focus({ preventScroll: true });
@@ -71,7 +92,7 @@ function key(event: KeyboardEvent): void {
 
 <article class="leaf" bind:this={leaf} use:swipe={(direction) => void turn(page + direction)}>
   {#key page}
-    <div class="sheet" in:fade={{ duration: still ? 0 : 420 }}>
+    <div class="sheet" bind:this={sheet} in:fade={{ duration: still ? 0 : 420 }}>
       {@render figure?.(page)}
       {#if page === 0}
         <h1 tabindex="-1" bind:this={heading}>{title}</h1>
@@ -115,6 +136,11 @@ function key(event: KeyboardEvent): void {
   </footer>
 </article>
 
+{#if dust}
+  {@const grains = dust}
+  <Stardust frame={(t) => grains.map((grain) => grainAt(grain, t))} duration={DISSOLVE_MS} onend={() => (dust = null)} />
+{/if}
+
 <style>
   .leaf {
     /* A turned page's top comes into view below the sky band, which is fixed across the top of the window. */
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index 8fd03dc..c15f48c 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -14,7 +14,7 @@ import { bandOf, citedBodies, movingBodies } from '../../lib/reading/band';
 import { bookOf, citationsOf, pageTitles } from '../../lib/reading/book';
 import { checkCitations, countCitations, readingIds } from '../../lib/reading/citations';
 import { constellationOf } from '../../lib/reading/constellation';
-import { chartLight, frontispieces } from '../../lib/reading/frontis';
+import { chartLight, type Frontis, frontispieces } from '../../lib/reading/frontis';
 import { parseReading } from '../../lib/reading/markdown';
 import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, VOICES } from '../../lib/reading/menu';
 import { type Place, placeNow, readingFacts } from '../../lib/reading/notes';
@@ -35,6 +35,7 @@ import { yearEvents } from '../../lib/reading/time-figures';
 import { announce, onProfilesChange } from '../../lib/storage/device';
 import { displayName, openProfileStore, type Profile, type ProfileStore } from '../../lib/storage/profiles';
 import EngineFailure from '../chart/EngineFailure.svelte';
+import Gather from '../chart/Gather.svelte';
 import BackMatter from './BackMatter.svelte';
 import Contents from './Contents.svelte';
 import FrontisChannels from './FrontisChannels.svelte';
@@ -103,6 +104,8 @@ const WAITING_LEADS_MS = 86_400_000;
 const KEPT_NOTE =
   "Kept on this device. This browser may clear what this site keeps if you don't visit for a while (Safari does after 7 days), so print the keepsake or export your profile to keep a copy.";
 const STOPPED = 'The chart engine stopped before it worked out your charts. Try again.';
+/** A page's figure gathers faster than the chart page's: a turn should feel like a page, not a wait. */
+const FIGURE_GATHER_MS = 1100;
 
 type Status = 'loading' | 'unreadable' | 'missing' | 'computing' | 'ready' | 'failed';
 let store = $state.raw<ProfileStore | null>(null);
@@ -502,6 +505,13 @@ onMount(() => {
 {#snippet figure(at: number)}
   {@const shown = frontis[at]}
   {#if shown && envelope}
+    <!-- Each page's figure gathers from stardust as the page comes in (the comps' decision 6). -->
+    <Gather {still} seed={at + 1} duration={FIGURE_GATHER_MS}>{@render drawn(shown, at)}</Gather>
+  {/if}
+{/snippet}
+
+{#snippet drawn(shown: Frontis, at: number)}
+  {#if envelope}
     {#if shown.kind === 'charts'}
       <FrontisCharts {envelope} light={chartLight(foundOn(at), envelope)} key={shown.key} />
     {:else if shown.kind === 'channels'}
@@ -615,7 +625,16 @@ onMount(() => {
           {/key}
         {:else}
           <Menu {child} {age} rough={profile ? !profile.input.time.known : false} returning={kept.length > 0} {ready} quiet={pasted} oncopy={copy} />
-          <PasteBack {waiting} check={checkFor} {place} {href} onkeep={keep} onchecked={(waits) => (pasted = waits)} />
+          <PasteBack
+            {waiting}
+            check={checkFor}
+            {place}
+            {href}
+            onkeep={keep}
+            onchecked={(waits) => (pasted = waits)}
+            homes={band?.homes ?? null}
+            {still}
+          />
         {/if}
       </main>
       <!-- No constellation until the birth sky is placed: its caption would count stars it can't draw. -->
```

`apps/web/src/components/reading/Stardust.svelte`:

```svelte
<script lang="ts">
import { onMount } from 'svelte';
import type { Speck } from '../../lib/reading/stardust';

/**
 * Dust over the page for a moment (the comps' decision 6): a canvas that exists only while its dust moves, so a resting
 * page costs nothing. `frame` says where the dust is `t` ms in; `onend` is called when `duration` has passed.
 */
type Props = { frame: (t: number) => readonly Speck[]; duration: number; onend: () => void };
let { frame, duration, onend }: Props = $props();

let canvas = $state<HTMLCanvasElement | null>(null);

onMount(() => {
  const context = canvas?.getContext('2d');
  if (!canvas || !context) {
    onend();
    return;
  }
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  const start = performance.now();
  let raf = 0;
  const draw = (now: number): void => {
    const t = now - start;
    context.clearRect(0, 0, innerWidth, innerHeight);
    context.globalCompositeOperation = 'lighter';
    for (const speck of frame(Math.min(t, duration))) {
      context.fillStyle = speck.found ? `rgba(255,232,196,${speck.alpha})` : `rgba(255,201,160,${speck.alpha})`;
      context.fillRect(speck.x - 0.7, speck.y - 0.7, 1.4, 1.4);
    }
    if (t < duration) raf = requestAnimationFrame(draw);
    else onend();
  };
  raf = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(raf);
});
</script>

<canvas class="stardust" bind:this={canvas} aria-hidden="true"></canvas>

<style>
  .stardust {
    position: fixed;
    z-index: 6;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  @media print {
    .stardust {
      display: none;
    }
  }
</style>
```

`apps/web/src/lib/reading/stardust.ts`:

```ts
import { seeded } from '../../scripts/sky/stardust.ts';
import type { Point } from './band.ts';

/** How long a turned page's dust drifts before it is gone. */
export const DISSOLVE_MS = 620;
/** How long a checked tag's motes take to fly home to the band. */
export const FLIGHT_MS = 1500;
const MOTES_A_MARK = 14;
const GRAINS_A_LINE = 40;

export type Box = { left: number; top: number; width: number; height: number };
export type Grain = Point & { vx: number; vy: number };
export type Mote = Point & { tx: number; ty: number; found: boolean };
/** One point of dust in one frame; `found` dust is warm light, the rest the error color. */
export type Speck = Point & { alpha: number; found: boolean };

/** The old page's lines as dust (the comps' decision 6): grains over each line, more for a longer one. */
export function grainsFrom(lines: readonly Box[], seed: number): Grain[] {
  const random = seeded(seed);
  return lines.flatMap((line) =>
    Array.from({ length: Math.min(GRAINS_A_LINE, Math.floor(line.width / 14)) }, () => ({
      x: line.left + random() * line.width,
      y: line.top + random() * line.height,
      vx: (random() - 0.5) * 0.4,
      vy: -0.3 - random() * 0.6,
    })),
  );
}

/** A grain `t` ms into the turn: drifting up as it fades, gone by `DISSOLVE_MS`. */
export function grainAt(grain: Grain, t: number): Speck {
  const steps = t / 16;
  return {
    x: grain.x + grain.vx * steps,
    y: grain.y + grain.vy * steps,
    alpha: Math.max(0, 0.75 * (1 - t / DISSOLVE_MS)),
    found: true,
  };
}

/**
 * A checked tag's motes (the surface brief's "watch its tags fly home"): a found mark's fly to its bodies on the band,
 * shared out among them; a tag not in the chart, or one with no body, drifts down near its mark instead.
 */
export function motesFrom(from: Point, homes: readonly Point[], found: boolean, seed: number): Mote[] {
  const random = seeded(seed);
  const ends = homes.length > 0 ? homes : [{ x: from.x + (random() - 0.5) * 120, y: from.y + 60 }];
  return Array.from({ length: MOTES_A_MARK }, (_, i) => {
    const to = ends[i % ends.length] ?? from;
    return {
      x: from.x,
      y: from.y,
      tx: to.x + (random() - 0.5) * 6,
      ty: to.y + (random() - 0.5) * 6,
      found,
    };
  });
}

/** A mote `u` of the way home (0 to 1): easing out along an arc that rises highest midway; a stray one fades out. */
export function moteAt(mote: Mote, u: number): Speck {
  const done = Math.min(1, Math.max(0, u));
  const e = 1 - (1 - done) ** 3;
  return {
    x: mote.x + (mote.tx - mote.x) * e,
    y: mote.y + (mote.ty - mote.y) * e - Math.sin(e * Math.PI) * 60,
    alpha: mote.found ? 0.8 * (1 - done * 0.6) : 0.6 * (1 - done),
    found: mote.found,
  };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/stardust.test.ts src/components/reading/Stardust.browser.test.ts src/components/reading/ReadingBook.browser.test.ts src/components/reading/PasteBack.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (108 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/FrontisQuestion.svelte apps/web/src/components/reading/PasteBack.browser.test.ts apps/web/src/components/reading/PasteBack.svelte apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/components/reading/Stardust.browser.test.ts apps/web/src/components/reading/Stardust.svelte apps/web/src/lib/reading/stardust.test.ts apps/web/src/lib/reading/stardust.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/FrontisQuestion.svelte apps/web/src/components/reading/PasteBack.browser.test.ts apps/web/src/components/reading/PasteBack.svelte apps/web/src/components/reading/ReadingBook.browser.test.ts apps/web/src/components/reading/ReadingBook.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/components/reading/Stardust.browser.test.ts apps/web/src/components/reading/Stardust.svelte apps/web/src/lib/reading/stardust.test.ts apps/web/src/lib/reading/stardust.ts
git commit -m "feat(web): pages turn through stardust, and a checked reading's tags fly home" -m "A turned page dissolves into dust as the next one comes in, and each page's figure gathers from stardust (the comps' decision 6); a pasted reading's tags fly to their bodies on the sky band once it is checked, the found ones settling as light. The dust's canvas lives only while it moves, and a still page or reduced motion turns with none." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 10: What it will read

The menu shows "up to three of the thirteen questions, with the band lighting what they will read and a short list of those placements, each led by its tradition's mark" (the comps' decision 7; plan 1b's ruling 3 moved it here, with the band). Each question's `reads` in `menu.ts` is prose for the model; `READS` turns it into the tags it means (a house is its lord and the grahas in it; this chapter reads the current dashas and pillars from the prompt's "Now" section; the year ahead reads its two dated sections). `whatItReads` takes today's chart prompt through `promptFacts`, so the list words each line as the model will see it (house lords included, which only the prompt carries), shows a line once however many of its tags are read, and keeps to eight lines shared among the chosen questions so each shows what it reads. The menu's `ticks` become bindable, and the page lights their bodies on the band. Child mode lists them too: the comp left the list out there, but a parent choosing for a child gains from it as much.

**Files:**
- Create: `apps/web/src/lib/reading/reads.ts`
- Modify: `apps/web/src/components/reading/Menu.svelte`
- Modify: `apps/web/src/components/reading/ReadingPage.svelte`
- Test: `apps/web/src/components/reading/Menu.browser.test.ts`, `apps/web/src/components/reading/ReadingPage.browser.test.ts`, `apps/web/src/lib/reading/reads.test.ts`

**Interfaces:**
- Consumes: `TickId` (plan 1a); `promptFacts`, `PromptFact`, `traditionOf` (plan 1b); `bodyOfId`; `ReadingPage`'s `chartPrompt` and `lit` (Task 1); `Mark.svelte`, 3a's `HanText.svelte`.
- Produces: `ReadLine`, `WhatItReads`, `whatItReads(ticks, facts)` in `lib/reading/reads.ts`; `Menu`'s `facts` prop and bindable `ticks`; `ReadingPage`'s `chartFacts` and `menuTicks`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/components/reading/Menu.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Menu.browser.test.ts b/apps/web/src/components/reading/Menu.browser.test.ts
index 6e34652..d70385a 100644
--- a/apps/web/src/components/reading/Menu.browser.test.ts
+++ b/apps/web/src/components/reading/Menu.browser.test.ts
@@ -3,6 +3,7 @@ import { describe, expect, it, vi } from 'vitest';
 import { page, userEvent } from 'vitest/browser';
 import { render } from 'vitest-browser-svelte';
 import type { ReadingRequest } from '../../lib/reading/menu';
+import { promptFacts } from '../../lib/reading/notes';
 import Menu from './Menu.svelte';
 
 type Over = Partial<{
@@ -133,4 +134,33 @@ describe('the menu', () => {
     await page.getByRole('button', { name: 'Copy prompt' }).click();
     expect(oncopy.mock.calls[0]?.[0].voice).toBe('straight');
   });
+
+  it('lists what the chosen questions will read, each line led by its tradition’s mark, and nothing until one is chosen', async () => {
+    // #given today's chart, as the prompt words two of its lines
+    const facts = promptFacts(
+      '## The charts\n\n### Human Design\n\n- Channel 1–8 ⟦hd:channel:1-8⟧\n\n### Jyotish\n\n- Moon: Taurus 27° ⟦jy:moon:dignity:exalted⟧',
+    );
+    await render(Menu, {
+      child: false,
+      age: 35,
+      rough: false,
+      returning: false,
+      ready: true,
+      quiet: false,
+      oncopy: vi.fn(),
+      facts,
+    });
+    const reads = () => page.getByRole('list', { name: 'What it will read' });
+    expect(reads().elements()).toHaveLength(0);
+    // #when the gifts are chosen
+    await tick('Your gifts').click();
+    // #then both lines are listed, each led by its mark
+    const items = [...reads().element().querySelectorAll('li')];
+    expect(
+      items.map((li) => [li.querySelector('[data-tradition]')?.getAttribute('data-tradition'), li.textContent?.trim()]),
+    ).toEqual([
+      ['hd', 'Channel 1–8'],
+      ['jy', 'Moon: Taurus 27°'],
+    ]);
+  });
 });
```

`apps/web/src/components/reading/ReadingPage.browser.test.ts` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.browser.test.ts b/apps/web/src/components/reading/ReadingPage.browser.test.ts
index 02944ff..f332652 100644
--- a/apps/web/src/components/reading/ReadingPage.browser.test.ts
+++ b/apps/web/src/components/reading/ReadingPage.browser.test.ts
@@ -320,6 +320,20 @@ describe('the reading page', () => {
     await expect.poll(() => document.querySelectorAll('.leaf [data-gathered]').length, { timeout: 5000 }).toBe(1);
   });
 
+  it('lights on the sky band what the chosen questions will read, and lists it', async () => {
+    // #given the menu, for a profile with no reading
+    await openPage(profileOf(EXACT));
+    await expect.element(menuHeading()).toBeVisible();
+    const lit = () =>
+      [...document.querySelectorAll('.band [data-body].lit')].map((d) => d.getAttribute('data-body')).sort();
+    // #when the gifts are chosen, once the charts are worked out
+    await expect.element(copyButton()).toBeEnabled();
+    await page.getByRole('button', { name: /^Your gifts/ }).click();
+    // #then the band lights the exalted Moon and Jupiter and Saturn in its own sign, and the menu lists the lines
+    await expect.poll(lit).toEqual(['jupiter', 'moon', 'saturn']);
+    await expect.element(page.getByRole('list', { name: 'What it will read' })).toBeVisible();
+  });
+
   it('links a note to the chart, with its placement lit', async () => {
     const profile = profileOf(EXACT);
     await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
```

`apps/web/src/lib/reading/reads.test.ts`:

```ts
import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import exactJson from '../chart/fixtures/exact.json';
import exactTimingJson from './fixtures/exact-timing-1y.json';
import { promptFacts } from './notes.ts';
import { buildPrompt } from './prompt.ts';
import { whatItReads } from './reads.ts';

const FACTS = promptFacts(
  buildPrompt({
    envelope: exactJson as unknown as ChartEnvelope,
    timing: exactTimingJson as unknown as TimingReport,
    request: { ticks: [], voice: 'gentle', question: '', child: false },
    age: 35,
    today: '2026-12-18',
    timeZone: 'UTC',
    conventions: {},
    returning: false,
  }),
);

describe('whatItReads', () => {
  it("lists the chart's lines a question reads, each led by its tradition, as the prompt words them", () => {
    // #given the gifts
    const { lines } = whatItReads(['gifts'], FACTS);
    // #then the defined channels lead, in Human Design, and Jyotish and BaZi follow
    expect(lines[0]?.tradition).toBe('hd');
    expect(lines.some((l) => l.tradition === 'hd' && l.text.includes('1–8'))).toBe(true);
    expect(new Set(lines.map((l) => l.tradition))).toEqual(new Set(['hd', 'jy', 'bz']));
  });

  it('lights the bodies those lines are about', () => {
    expect(whatItReads(['gifts'], FACTS).bodies.sort()).toEqual(['jupiter', 'moon', 'saturn']);
  });

  it("reads this chapter's current dashas and pillars from now, not the whole of the chart's time", () => {
    const { lines } = whatItReads(['chapter'], FACTS);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => l.tradition === 'jy' || l.tradition === 'bz')).toBe(true);
    expect(whatItReads(['chapter'], FACTS).bodies).toContain('jupiter');
  });

  it('shows a line of the chart once, however many of its tags a question reads', () => {
    // #given the Moon's line, which carries its sign, house and dignity, read by the masks and by how you decide
    const { lines } = whatItReads(['masks', 'decide'], FACTS);
    const moon = lines.filter((l) => l.text.startsWith('Moon'));
    expect(moon.length).toBe(1);
  });

  it('keeps to eight lines, shared among the chosen questions so each shows what it reads', () => {
    // #given the gifts, which alone read more than eight lines, and this chapter
    const both = whatItReads(['gifts', 'chapter'], FACTS).lines;
    const chapter = whatItReads(['chapter'], FACTS).lines;
    // #then four lines are the gifts', the first of them first, and the chapter's own follow
    expect(both.length).toBe(Math.min(8, 4 + chapter.length));
    expect(both.slice(0, 4)).toEqual(whatItReads(['gifts'], FACTS).lines.slice(0, 4));
    expect(both.slice(4)).toEqual(chapter.slice(0, 4));
  });

  it('reads nothing when nothing is chosen', () => {
    expect(whatItReads([], FACTS)).toEqual({ lines: [], bodies: [] });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/reads.test.ts src/components/reading/Menu.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: FAIL: "Cannot find module './reads.ts'", the menu's list test, and the page's band test.

- [ ] **Step 3: Write the code**

`apps/web/src/components/reading/Menu.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/Menu.svelte b/apps/web/src/components/reading/Menu.svelte
index a9904ef..5ac02c8 100644
--- a/apps/web/src/components/reading/Menu.svelte
+++ b/apps/web/src/components/reading/Menu.svelte
@@ -9,6 +9,10 @@ import {
   VOICES,
   type Voice,
 } from '../../lib/reading/menu';
+import type { PromptFact } from '../../lib/reading/notes';
+import { whatItReads } from '../../lib/reading/reads';
+import HanText from '../chart/HanText.svelte';
+import Mark from './Mark.svelte';
 
 /** Where "Take it to a chat" sends the visitor: each opens in a new tab, and the visitor pastes the prompt there. */
 const CHAT_APPS = [
@@ -33,11 +37,14 @@ type Props = {
   quiet: boolean;
   /** Makes the prompt for the request and copies it; `copied` is false when the browser refused the clipboard. */
   oncopy: (request: ReadingRequest) => Promise<{ copied: boolean; prompt: string }>;
+  /** Today's chart as the prompt words it, for what the chosen questions will read. */
+  facts?: ReadonlyMap<string, readonly PromptFact[]>;
+  /** The chosen questions, bound so the page's sky band can light what they read. */
+  ticks?: TickId[];
 };
-let { child, age, rough, returning, ready, quiet, oncopy }: Props = $props();
+let { child, age, rough, returning, ready, quiet, oncopy, facts = new Map(), ticks = $bindable([]) }: Props = $props();
 const uid = $props.id();
 
-let ticks = $state<TickId[]>([]);
 let voice = $state<Voice>('gentle');
 let question = $state('');
 let status = $state('');
@@ -45,6 +52,7 @@ let byHand = $state<string | null>(null);
 let manual = $state<HTMLTextAreaElement | null>(null);
 
 const menu = $derived(ticksFor(child));
+const reads = $derived(whatItReads(ticks, facts));
 const full = $derived(ticks.length >= MAX_TICKS);
 const limit = $derived(
   ticks.length === 0
@@ -102,6 +110,12 @@ async function copy(): Promise<void> {
   {/each}
 </ul>
 <p class="limit" aria-live="polite">{limit}</p>
+{#if reads.lines.length > 0}
+  <p class="lights">the sky above lights what it will read</p>
+  <ul class="reads" aria-label="What it will read">
+    {#each reads.lines as line, i (i)}<li><Mark tradition={line.tradition} size={10} /><HanText text={line.text} /></li>{/each}
+  </ul>
+{/if}
 
 <label class="field">
   <span class="label">One question of your own</span>
@@ -265,6 +279,30 @@ async function copy(): Promise<void> {
     color: var(--ink-3);
   }
 
+  .lights {
+    margin: -14px 0 8px;
+    font: 520 13px/1.3 var(--face-caps);
+    letter-spacing: 0.12em;
+    color: var(--ink-3);
+    text-transform: lowercase;
+  }
+
+  .reads {
+    margin: 0 0 34px;
+    padding: 0;
+    list-style: none;
+    --mark-fill: var(--arc-soft);
+  }
+
+  .reads li {
+    display: flex;
+    gap: 8px;
+    align-items: center;
+    padding: 3px 0;
+    font-size: 16px;
+    color: var(--ink-2);
+  }
+
   .field {
     display: block;
     min-width: 0;
```

`apps/web/src/components/reading/ReadingPage.svelte` (apply this change):

```diff
diff --git a/apps/web/src/components/reading/ReadingPage.svelte b/apps/web/src/components/reading/ReadingPage.svelte
index c15f48c..11119f4 100644
--- a/apps/web/src/components/reading/ReadingPage.svelte
+++ b/apps/web/src/components/reading/ReadingPage.svelte
@@ -16,9 +16,10 @@ import { checkCitations, countCitations, readingIds } from '../../lib/reading/ci
 import { constellationOf } from '../../lib/reading/constellation';
 import { chartLight, type Frontis, frontispieces } from '../../lib/reading/frontis';
 import { parseReading } from '../../lib/reading/markdown';
-import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, VOICES } from '../../lib/reading/menu';
-import { type Place, placeNow, readingFacts } from '../../lib/reading/notes';
+import { ageOn, CHILD_UNDER, localDate, type ReadingRequest, type TickId, VOICES } from '../../lib/reading/menu';
+import { type Place, placeNow, promptFacts, readingFacts } from '../../lib/reading/notes';
 import { buildPrompt } from '../../lib/reading/prompt';
+import { whatItReads } from '../../lib/reading/reads';
 import { rebuildIds } from '../../lib/reading/rebuild';
 import { newestFirst, type ReadingRecord } from '../../lib/reading/record';
 import {
@@ -120,6 +121,8 @@ let dayAsked: string | null = null;
 /** The engine answers only the newest request of a kind, so the band's sky and a reading's day each wait their turn. */
 let skyTurn: Promise<unknown> = Promise.resolve();
 let view = $state(0);
+/** The questions chosen on the menu, for the band to light what they will read. */
+let menuTicks = $state<TickId[]>([]);
 let status = $state<Status>('loading');
 let failure = $state('');
 let trouble = $state('');
@@ -164,13 +167,15 @@ const openIds = $derived(open?.ids ? new Set(open.ids) : null);
 const openBook = $derived(open ? bookOf(parseReading(open.text, openIds ?? new Set())) : null);
 const factsFor = (prompt: string | null) => readingFacts(prompt, chartPrompt);
 const openFacts = $derived(open ? factsFor(open.prompt) : new Map());
-/** The page's bodies; "Then and now" lights those whose moments the reading cites. */
+/** Today's chart as the prompt words it, for what the menu's questions will read. */
+const chartFacts = $derived(promptFacts(chartPrompt));
+/** The page's bodies; "Then and now" lights those whose moments the reading cites; the menu, what its choices read. */
 const lit = $derived(
   openBook
     ? page < openBook.pages.length
       ? citedBodies(openBook.pages[page]?.blocks ?? [])
       : movingBodies(openBook.pages)
-    : [],
+    : whatItReads(menuTicks, chartFacts).bodies,
 );
 const band = $derived(positions && view > 0 ? bandOf(positions, lit, view) : null);
 /** The constellation beside the page, grown to the page being read (the comps' decision 5). */
@@ -624,7 +629,17 @@ onMount(() => {
             />
           {/key}
         {:else}
-          <Menu {child} {age} rough={profile ? !profile.input.time.known : false} returning={kept.length > 0} {ready} quiet={pasted} oncopy={copy} />
+          <Menu
+            {child}
+            {age}
+            rough={profile ? !profile.input.time.known : false}
+            returning={kept.length > 0}
+            {ready}
+            quiet={pasted}
+            oncopy={copy}
+            facts={chartFacts}
+            bind:ticks={menuTicks}
+          />
           <PasteBack
             {waiting}
             check={checkFor}
```

`apps/web/src/lib/reading/reads.ts`:

```ts
import { bodyOfId, type SkyBody } from '../chart/links.ts';
import type { TickId } from './menu.ts';
import { type PromptFact, type Tradition, traditionOf } from './notes.ts';

/** One line of the chart a chosen question will read, as the prompt words it, led by its tradition's mark. */
export type ReadLine = { tradition: Tradition; text: string };
export type WhatItReads = { lines: ReadLine[]; bodies: SkyBody[] };

/** The tags a question reads (`menu.ts`'s `reads`, which the prompt sends), and the section they must sit in, if any. */
type Reads = { ids: readonly RegExp[]; section?: RegExp };

/** A house: its lord, and the grahas in it. */
const house = (n: number): RegExp[] => [new RegExp(`^jy:house:${n}:lord:`), new RegExp(`^jy:[a-z]+:house:${n}$`)];
const tenGods = (...gods: string[]): RegExp => new RegExp(`^bz:ten-god:[a-z]+:(hidden:)?(${gods.join('|')})$`);

const READS: Readonly<Record<TickId, Reads>> = {
  gifts: {
    ids: [
      /^hd:channel:/,
      /^jy:[a-z]+:dignity:(exalted|moolatrikona|own)$/,
      /^jy:house:1:lord:/,
      /^bz:day-master:/,
      /^bz:element:strongest:/,
    ],
  },
  shadow: { ids: [/^hd:type:/, /^jy:(rahu|ketu):sign:/, ...house(8), ...house(12), /^bz:clash:/] },
  masks: { ids: [/^hd:center:[a-z-]+:open$/, /^jy:moon:sign:/, ...house(7), tenGods('bi-jian', 'jie-cai')] },
  lineage: { ids: [/^bz:pillar:(year|month):/, ...house(4), ...house(9)] },
  love: {
    ids: [/^jy:venus:sign:/, ...house(7), /^jy:[a-z]+:d9:/, /^bz:pillar:day:/, /^hd:center:solar-plexus:defined$/],
  },
  calling: {
    ids: [/^hd:type:/, ...house(10), /^jy:[a-z]+:d10:/, tenGods('shi-shen', 'shang-guan', 'qi-sha', 'zheng-guan')],
  },
  money: { ids: [...house(2), ...house(11), tenGods('pian-cai', 'zheng-cai'), /^hd:center:heart:/] },
  energy: { ids: [/^hd:center:sacral:/, /^hd:definition:/, /^bz:element:/] },
  decide: { ids: [/^hd:authority:/, /^jy:(moon|mercury):sign:/, /^bz:strength:/] },
  chapter: { ids: [/^jy:dasha:/, /^bz:luck:/, /^bz:annual:/], section: /^Now\b/ },
  year: { ids: [/./], section: /^(The next 12 months|This chart's own moments)/ },
  turning: { ids: [/^jy:dasha:[a-z]+$/, /^bz:luck:/, /^sky:/] },
  purpose: { ids: [/^hd:cross:/, /^jy:(rahu|ketu):sign:/, /^bz:favorable:/] },
  learn: {
    ids: [
      /^hd:profile:/,
      /^hd:center:(ajna|head):/,
      /^jy:mercury:sign:/,
      ...house(4),
      ...house(5),
      tenGods('pian-yin', 'zheng-yin'),
    ],
  },
  need: {
    ids: [
      /^hd:authority:/,
      /^hd:center:[a-z-]+:open$/,
      /^jy:moon:sign:/,
      ...house(4),
      /^bz:pillar:month:/,
      /^bz:favorable:/,
    ],
  },
  rest: { ids: [/^hd:center:sacral:/, /^hd:definition:/, /^bz:element:/] },
};

/** The menu shows this many lines at most: enough to see what a choice reads, not the chart again. */
const MAX_LINES = 8;

/**
 * What the chosen questions will read (the comps' decision 7): the chart's lines their tags sit on, in the prompt's
 * words, eight at most, shared among the questions so each shows what it reads; a line shows once, however many of its
 * tags are read. `facts` is today's chart prompt read by `promptFacts`. The bodies are for the sky band to light.
 */
export function whatItReads(ticks: readonly TickId[], facts: ReadonlyMap<string, readonly PromptFact[]>): WhatItReads {
  const entries = [...facts].flatMap(([id, lines]) => lines.map((fact) => ({ id, fact })));
  entries.sort((a, b) => a.fact.line - b.fact.line);
  const share = Math.ceil(MAX_LINES / Math.max(1, ticks.length));
  const shown = new Set<number>();
  const lines: ReadLine[] = [];
  const read: string[] = [];
  for (const tick of ticks) {
    const { ids, section } = READS[tick];
    let own = 0;
    for (const { id, fact } of entries) {
      if (!ids.some((pattern) => pattern.test(id)) || (section && !section.test(fact.section))) continue;
      read.push(id);
      if (shown.has(fact.line) || own >= share || lines.length >= MAX_LINES) continue;
      shown.add(fact.line);
      own += 1;
      lines.push({ tradition: traditionOf(id), text: fact.fact });
    }
  }
  const bodies = [...new Set(read.map(bodyOfId).filter((body) => body !== null))];
  return { lines, bodies };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `cd apps/web && pnpm exec vitest run --project node --project browser src/lib/reading/reads.test.ts src/components/reading/Menu.browser.test.ts src/components/reading/ReadingPage.browser.test.ts`
Expected: PASS on Chromium and WebKit. (94 tests in this run.)

- [ ] **Step 5: Format, check and commit**

```bash
for f in apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/reads.test.ts apps/web/src/lib/reading/reads.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/src/components/reading/Menu.browser.test.ts apps/web/src/components/reading/Menu.svelte apps/web/src/components/reading/ReadingPage.browser.test.ts apps/web/src/components/reading/ReadingPage.svelte apps/web/src/lib/reading/reads.test.ts apps/web/src/lib/reading/reads.ts
git commit -m "feat(web): the menu lists what its chosen questions will read, and the sky lights it" -m "Choosing a question lists the chart's lines it will read, in the prompt's own words and each led by its tradition's mark, eight at most shared among the questions chosen, and the sky band lights their bodies (the comps' decision 7). Child mode lists them too." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 11: End to end

The figures and motion, on the built site, on a desktop and both phones: a kept reading lights its page's bodies on the band, opens with the reading's key (three charts, each named with its mark) and threads an open mark up to its body; with reduced motion a page turns with no canvas at all and its figure stands whole at once; the menu lists and lights what the gifts read (the exalted Moon and Jupiter, Saturn in its own sign); and the printed keepsake carries the constellation on its cover. Task 7's turn from the foot of a long page runs beside them, and the existing CSP and axe checks of `/reading` cover the new figures.

**Files:**
- Test: `apps/web/e2e/reading.spec.ts`

**Interfaces:**
- Consumes: Tasks 1 to 10; `seedProfile`, `seedReading`, `SEED_ID` (`e2e/helpers.ts`); `readingOf` (plan 1a).
- Produces: `seedSky(page)` in `e2e/reading.spec.ts` and four end-to-end tests.

- [ ] **Step 1: Write the tests**

`apps/web/e2e/reading.spec.ts` (apply this change):

```diff
diff --git a/apps/web/e2e/reading.spec.ts b/apps/web/e2e/reading.spec.ts
index ab4f6fd..bc3dc03 100644
--- a/apps/web/e2e/reading.spec.ts
+++ b/apps/web/e2e/reading.spec.ts
@@ -134,3 +134,76 @@ test("turning from the foot of a long page brings the next page's top into view"
   await expect.poll(top).toBeGreaterThanOrEqual(64);
   expect(await top()).toBeLessThan(200);
 });
+
+/** A kept reading of the seeded Tokyo chart whose pages cite bodies, as the core and the gifts its prompt asked for. */
+async function seedSky(page: Page): Promise<void> {
+  await seedProfile(page);
+  await seedReading(
+    page,
+    readingOf({
+      profileId: SEED_ID,
+      text: [
+        '# For you',
+        '## The core',
+        'You begin things ⟦hd:type:manifestor⟧, and you feel them deeply ⟦jy:moon:sign:taurus⟧.',
+        '## Your gifts',
+        'You build slowly and well ⟦jy:saturn:sign:capricorn⟧, and you show the way ⟦hd:channel:1-8⟧.',
+      ].join('\n\n'),
+      ids: ['hd:type:manifestor', 'jy:moon:sign:taurus', 'jy:saturn:sign:capricorn', 'hd:channel:1-8'],
+      request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
+    }),
+  );
+}
+
+test("a kept reading lights its page's bodies, opens with its key, and threads an open mark up to the sky", async ({
+  page,
+}) => {
+  // #given a kept reading whose first page cites the Moon
+  await seedSky(page);
+  await page.goto(`/reading#${SEED_ID}`);
+  // #then the sky band lights the Moon, and the three charts open the page, each named with its mark
+  await expect(page.locator('.band [data-body="moon"].lit')).toHaveCount(1, ENGINE);
+  await expect(page.locator('.leaf figcaption [data-tradition]')).toHaveCount(3);
+  // #when the Moon's mark is opened
+  await page.getByRole('button', { name: /^Jyotish/ }).click();
+  // #then a thread runs from it up to the Moon
+  await expect(page.locator('[data-reading-thread]')).toHaveCount(1);
+});
+
+test('with reduced motion, pages turn with no stardust', async ({ page }) => {
+  // #given a reader who asks for less motion
+  await page.emulateMedia({ reducedMotion: 'reduce' });
+  await seedSky(page);
+  await page.goto(`/reading#${SEED_ID}`);
+  await expect(page.locator('.band [data-body].lit')).toHaveCount(1, ENGINE);
+  // #when the page is turned
+  await page.getByRole('button', { name: 'On to Your gifts' }).click();
+  await expect(page.getByRole('heading', { level: 2, name: 'Your gifts' })).toBeFocused();
+  // #then no dust is drawn, and the figure stands whole at once
+  await expect(page.locator('canvas')).toHaveCount(0);
+  await expect(page.getByText('channel 1–8')).toBeVisible();
+});
+
+test('the menu lists what the chosen questions will read, and the sky lights it', async ({ page }) => {
+  // #given the seeded profile with no reading
+  await seedProfile(page);
+  await page.goto(`/reading#${SEED_ID}`);
+  await expect(page.getByRole('button', { name: 'Copy prompt' })).toBeEnabled(ENGINE);
+  // #when the gifts are chosen
+  await page.getByRole('button', { name: /^Your gifts/ }).click();
+  // #then their lines are listed and their bodies lit: the exalted Moon and Jupiter, and Saturn in its own sign
+  await expect(page.getByRole('list', { name: 'What it will read' })).toBeVisible();
+  await expect(page.locator('.band [data-body].lit')).toHaveCount(3);
+});
+
+test("the keepsake prints the reading's constellation on its cover", async ({ page }) => {
+  await seedSky(page);
+  await page.goto(`/reading#${SEED_ID}`);
+  await expect(page.locator('.band [data-body].lit')).toHaveCount(1, ENGINE);
+  await page.emulateMedia({ media: 'print' });
+  await expect(page.locator('.keepsake .cover svg[role="img"]')).toHaveAttribute(
+    'aria-label',
+    "This reading's constellation: Moon and Saturn",
+  );
+  await expect(page.locator('.keepsake .cover svg[role="img"]')).toBeVisible();
+});
```

- [ ] **Step 2: Run them to see them pass on the built site**

Run: `pnpm --filter @yuhd/web build && cd apps/web && pnpm exec playwright test e2e/reading.spec.ts`
Expected: PASS: 36 (twelve tests on three projects).

- [ ] **Step 3: Format, check and commit**

```bash
for f in apps/web/e2e/reading.spec.ts; do pnpm exec biome check --write "$f"; done && pnpm lint
pnpm --filter @yuhd/web check
git add apps/web/e2e/reading.spec.ts
git commit -m "test(web): the reading page's sky, figures, motion and keepsake cover, end to end" -m "On a desktop and both phones: a kept reading lights its page's bodies, opens with its key and threads an open mark to the sky; reduced motion turns pages with no stardust; the menu lists and lights what its questions read; the printed keepsake carries the constellation on its cover." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 12: Finish plan 1c

- [ ] **Step 1: Run every gate on the branch**

```bash
pnpm lint
pnpm --filter @yuhd/web check
pnpm --filter @yuhd/web test
pnpm --filter @yuhd/engine test
pnpm --filter @yuhd/web build && cd apps/web && pnpm exec playwright test && cd ../..
grep -rn '{@html\|innerHTML\|outerHTML\|insertAdjacentHTML' apps/web/src --include='*.svelte' --include='*.ts' --exclude='*.test.ts'
grep -rn "from '@yuhd/engine'" apps/web/src/lib/reading apps/web/src/components/reading | grep -v 'import type'
```

Expected: lint and check clean; every test passes (1,721 and the speed test; engine 1,471 with 2 skipped; 204 e2e, 42 skipped by project); the two greps print nothing.

- [ ] **Step 2: Look at it**

Build the site, seed a profile and a kept reading of several pages (the comps' sample reading in `docs/design/3b-reading/data.js` is the real one), and look at every page at 1,440 px and on a phone, the menu with two questions chosen, a mark opened, and the keepsake under print media. Record what you see that the tests can't (a name crowding another, a figure out of proportion) in the ledger as a ruling or a fix.

- [ ] **Step 3: Hand off to plan 1d**

Record in the ledger:
- every ruling made;
- anything parked for plan 1d.

Plan 1d is written next. It covers the copy path's Download (the `.zip` writer, `prompt.md` and the three chart images with their fonts, from the same SVG components the chart page shows, in the visitor's chosen Jyotish style), plan 1b's five remaining deferred minors (notes for an imported reading's placements its prompt never printed, built from the chart as of the reading's moment; not trusting an imported file's own labels; `/reading` following a change to the address after the `#`; the rebuild's unneeded work; the two table edges), and the finish: the Reading link in `/chart`'s navigation, Lighthouse for `/reading` with a seeded profile and a kept reading and its CI budgets, PRODUCT.md and the overview updated (spec §1.2), the README, and the design finish review (with the motion review of the page turn and the checked tags' flight) and DESIGN.md documented.
