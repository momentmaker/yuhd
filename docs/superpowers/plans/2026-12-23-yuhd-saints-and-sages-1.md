# yuhd: the Saints & Sages pages, plan 1 of 2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything the Saints & Sages pages stand on, ahead of the pages: a remembered mode of the prompt (a reading about someone who has died, blind, in the past tense, with no present-day sky); the three masters as data, graded as the episodes' ledgers grade them; `write:masters`, which drafts each reading with Claude Opus 5.5 and keeps the one the maintainer approves; the readings themselves, approved and kept; and approved comps for the pages' new parts.

**Architecture:** The remembered prompt lives beside the living one in `apps/web/src/lib/reading/prompt.ts`, sharing its sections, so the living prompts stay byte for byte as their snapshots say; `lib/reading/remembered.ts` says which facts a remembered reading may cite (the birth chart's, without the luck pillars and dashas that begin after the death). The masters are one JSON file each in `apps/web/src/data/saints-and-sages/`, read and checked by `lib/saints-and-sages/masters.ts` (pure, so plan 2's pages can use it) and by `scripts/saints-and-sages/read-masters.ts` (the file system, for the tools). `scripts/write-masters.ts` is hand-run, never in CI, and calls Anthropic through yuhd's own adapter. Nothing a visitor sees changes in this plan.

**Tech Stack:** TypeScript 6.0.3 on Node (scripts run with `node`, type-stripped), Vitest 5.1.2 (node project), the engine (`@yuhd/engine`: `buildChart`, `loadRuntime`, `enumerateIds`), the own-key adapters (`lib/reading/own-key`), Biome.

**Spec:** `docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md` (binding): §3 (the remembered prompt), §4 (the data), §5 (writing and approving the readings), §7 (the comps), §8 (verification). **Plan 2**, written after this plan's gates, covers §6 (the pages, the index, the footer link, the sitemap), Lighthouse, §1.2 (PRODUCT.md and the overview spec), README, the finish and motion reviews and `DESIGN.md`.

**Builds on:** `main` at `7bad5d7` (the spec), with phase 3b live: the prompt builder and its snapshots (`lib/reading/__prompts__/`), the citation check, the own-key adapters, and the own-key checklist tool (`scripts/own-key-check.ts`, `e05dc35`), whose masters list this plan replaces with the data.

**Checked before handoff:** Tasks 1 to 3 were built in a scratch copy of `main` at `7bad5d7`, one commit per task, each commit's own tests run at it. On the final tree:
- Biome clean over every tracked file; `pnpm --filter @yuhd/web check` 0 errors and 0 warnings (875 files);
- `pnpm --filter @yuhd/web test`: 2,340 tests and the speed test;
- `write:masters` without `--yes` (the estimate, about $0.21 for the three), with an unknown slug, and `--keep` with no draft, each as the task says; `checklist:own-key`'s estimate on the shared data;
- e2e and the build not run: no page, component or route changes.

Found while building, and handled in the tasks that own them:
- Every exact birth date is graded reported in the ledgers (the episodes' `site.json` grades the year only); Lahiri Mahasaya's family gives "about 9 in the morning", read as 9:00 give or take an hour (spec §2).
- The living prompt never gives a birth date or place, so the remembered prompt's dates are its only hint of whose life it is; a model may still recognize a famous birth, so `write:masters` flags a draft that names him (Review Focus 1).
- The charts list luck pillars and dashas by start year, including those after a death (spec §3's "only his lifetime's periods").
- Biome accepts the JSON shape `JSON.stringify(…, null, 2)` writes, so the data files start in it and `--keep`'s rewrite changes only `reading`.

**Rulings made while planning** (spec §3 and §5 are the authority; these settle what they leave open):
1. `buildRememberedPrompt(input: RememberedInput)` is a sibling of `buildPrompt`, not an optional `remembered` field on `PromptInput`: remembered mode needs no timing, age, today, child mode or returning reader, and an optional field would leave those required and faked. The prompt's text is spec §3's. Cost if wrong: a rename.
2. The remembered rules replace the death rule with "Don't read his death, its cause or its timing from the charts", and leave out the crisis rule: the prompt states his death, and no visitor asks a question. The other rules are the living prompt's. Cost if wrong: one line of prompt text, changed before the readings are written.
3. The section is headed "Who it is about" (the living prompt's is "Who it is for").
4. The episode is stored as a full https `url`, not a path; `parseMaster` refuses anything else.
5. `write:masters` checks one thing more than spec §5 lists: a sentence that names him (Review Focus 1).
6. A draft is written only when the reply ends `done`. `--keep` refuses a draft with a mark outside his chart; the other flags are the maintainer's to read.
7. The checklist tool reads the shared data, so its Lahiri now has his rough time.

## Global Constraints

- The living prompts don't change: "Without it, every prompt is unchanged, byte for byte; `PROMPT_VERSION` stays" (spec §3).
- "Its own version: `REMEMBERED_PROMPT_VERSION = 1`, kept with each reading" (§3).
- Blind: "the prompt does not name the master, or his birthplace. The model gets the charts computed from his birth, his sex, and the dates of his birth and death" (§1.1).
- "One reading per master, by Claude Opus 5.5" (§1.1): the model ID is `claude-opus-5-5`.
- "Dates as the series grades them: each page states its birth date's grade and source as the episode's ledger gives them" (§1.1); the values are §2's table.
- `write:masters` is "a hand-run script, never in CI... Without `--yes` it calls nothing... the key read from the environment or the repo's git-ignored `.env`, never printed... Nothing regenerates a reading during a build" (§5).
- Drafts go to the git-ignored `apps/web/.evals/saints-and-sages/<date>/` (§5).
- Nothing a visitor sees changes in this plan; the pages are plan 2's.
- Fixtures use only made-up people or people who have died; no real key, account or personal detail in any test.
- American English in code, comments, copy and commit messages; no linter warnings; Biome's formatting.
- Commit messages carry no backticks, double quotes or `$` (the shell reads them), and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A draft that names him**, though the prompt never did: Opus may recognize Yogananda's or Lahiri Mahasaya's birth from the date. A person reading "written blind" expects it to be so, or at least the maintainer warned. Pinned in Task 3 (`namesHim`, which reads "Lahiri ayanamsa" as the zodiac, not the man).
2. **A draft that slips into "you" or into the present**: the living prompt's habits ("your Moon", "this year"). A person expects a reading about him, in his own years. Pinned in Task 3 (`addressedAsYou`, `yearsAfter`, which ignores years inside tags).
3. **A period whose start a rough birth time places on either side of the death**: Lahiri's two-hour window moves his luck pillars' starts. A person expects nothing he might have lived cut, and nothing after his death read. Pinned in Task 1 (a period is late only if its earliest start is).
4. **A data file with a mistake**: a date that isn't a day, a slug unlike its file name, a time mode the site doesn't read, a reading half kept. A person expects the build to fail and name the file and field, never a page with a wrong chart. Pinned in Task 2 (`parseMaster`, the data guard).
5. **A kept reading that the engine later outgrows**: an engine change renames a fact a kept reading cites. A person expects the tests to fail, not a page with a mark that lights nothing. Pinned in Task 2 (the data guard rebuilds every chart) and Task 3 (`--keep` refuses such a draft).

## Files

```
apps/web/src/lib/reading/remembered.ts            the facts a remembered reading may cite (Task 1)
apps/web/src/lib/reading/prompt.ts                buildRememberedPrompt, and the sections it shares (Task 1)
apps/web/src/lib/reading/__prompts__/remembered.md  its snapshot (Task 1)
apps/web/src/lib/saints-and-sages/masters.ts      a master's data, read and checked; his birth; what the prompt is told (Task 2)
apps/web/src/data/saints-and-sages/*.json         the three masters (Task 2)
apps/web/scripts/saints-and-sages/read-masters.ts the data folder, for the tools (Task 2)
apps/web/scripts/saints-and-sages/data.test.ts    the data guard (Task 2)
apps/web/scripts/own-key-check.ts                 reads the data (Task 2)
apps/web/scripts/saints-and-sages/checks.ts       what a draft is checked for (Task 3)
apps/web/scripts/saints-and-sages/keep.ts         keeping an approved draft (Task 3)
apps/web/scripts/write-masters.ts                 the drafting tool (Task 3)
docs/design/saints-and-sages/                     the approved comps (Task 5)
```

---

### Task 1: The remembered prompt

Spec §3: a reading of someone who has died, written about them. `buildRememberedPrompt` gives the dates of the life in place of today (with the age at death), asks the core and the three parts in the third person and the past tense with the adult menu's reads, keeps the voice, citations, birth-time note and charts, and leaves out every present-day section. `lateIds` finds the luck pillars, maha dashas and antar dashas that begin after the death (a period is late only if even its earliest possible start is, for a rough birth time); the charts leave them out, and `rememberedIds` is what such a reading may cite. To share sections, `buildPrompt` is cut into named pieces (`missingNote`, `writeSection`, `voiceSection`, `citationsSection`, `birthTimeSection`, `chartsHeading`); the three living snapshots prove its text didn't move.

**Files:**
- Create: `apps/web/src/lib/reading/remembered.ts`
- Modify: `apps/web/src/lib/reading/prompt.ts`
- Test: `apps/web/src/lib/reading/remembered.test.ts`, `apps/web/src/lib/reading/prompt.test.ts`, the new snapshot `apps/web/src/lib/reading/__prompts__/remembered.md`

**Interfaces:**
- Consumes: `chartFacts` (`lib/chart/facts.ts`), `Period` (`lib/chart/periods.ts`), `enumerateIds` (`@yuhd/engine/ids`), `ageOn`, `ticksFor`, `Voice`, `VOICES` (`lib/reading/menu.ts`).
- Produces: in `lib/reading/remembered.ts`, `Pronoun` (`'he' | 'she'`), `Remembered` (`{ born: string; died: string; pronoun: Pronoun }`), `lateIds(envelope: ChartEnvelope, died: string): Set<string>`, `rememberedIds(envelope: ChartEnvelope, died: string): string[]`; in `lib/reading/prompt.ts`, `REMEMBERED_PROMPT_VERSION` (1), `RememberedTickId` (`'gifts' | 'calling' | 'purpose'`), `RememberedInput` (`{ envelope; remembered: Remembered; ticks: readonly RememberedTickId[]; voice: Voice; conventions: ConventionsOverride }`), `buildRememberedPrompt(input: RememberedInput): string`.

- [ ] **Step 1: Write the failing tests**

`apps/web/src/lib/reading/remembered.test.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { enumerateIds } from '@yuhd/engine/ids';
import { describe, expect, it } from 'vitest';
import exactJson from '../chart/fixtures/exact.json';
import windowJson from '../chart/fixtures/window.json';
import { lateIds, rememberedIds } from './remembered.ts';

const EXACT = exactJson as unknown as ChartEnvelope;
const WINDOW = windowJson as unknown as ChartEnvelope;

describe('the facts of a life that has ended', () => {
  it('drops the luck pillars, maha dashas and antar dashas that begin after the death', () => {
    // #given the exact chart of a life that ended on January 1, 2040
    // #when its late periods are found
    const late = lateIds(EXACT, '2040-01-01');
    // #then the luck pillar of 2048 and the Mercury dasha of 2048 are late, and those of 2038 and 2029 are not
    expect(late.has('bz:luck:ren-wu')).toBe(true);
    expect(late.has('bz:luck:gui-wei')).toBe(false);
    expect(late.has('jy:dasha:mercury')).toBe(true);
    expect(late.has('jy:dasha:saturn')).toBe(false);
    expect([...late].some((id) => id.startsWith('jy:dasha:saturn:'))).toBe(true);
  });

  it('keeps a period whose start a rough birth time places either side of the death', () => {
    // #given a window whose luck pillar may begin from May 28, 2028, and a death on June 1, 2028
    // #when its late periods are found
    // #then that pillar is kept: it may have begun before the death
    expect(lateIds(WINDOW, '2028-06-01').has('bz:luck:jia-shen')).toBe(false);
  });

  it('lists every other fact of the chart', () => {
    // #given the exact chart and a death in 2040
    const ids = rememberedIds(EXACT, '2040-01-01');
    // #then it holds every fact the engine lists but the late ones, in order
    const late = lateIds(EXACT, '2040-01-01');
    expect(ids).toEqual([...new Set(enumerateIds(EXACT))].filter((id) => !late.has(id)).sort());
  });
});
```

In `apps/web/src/lib/reading/prompt.test.ts`, change the prompt import and add one:

```ts
import { buildPrompt, buildRememberedPrompt, type PromptInput, type RememberedInput } from './prompt.ts';
import { rememberedIds } from './remembered.ts';
```

and add at the end of the file:

```ts
describe('the remembered prompt (Saints & Sages spec §3)', () => {
  const remembered = (over: Partial<RememberedInput> = {}): RememberedInput => ({
    envelope: WINDOW,
    remembered: { born: '1990-12-30', died: '2030-06-01', pronoun: 'she' },
    ticks: ['gifts', 'calling', 'purpose'],
    voice: 'gentle',
    conventions: {},
    ...over,
  });

  it('writes the remembered prompt as its snapshot says', async () => {
    await expect(buildRememberedPrompt(remembered())).toMatchFileSnapshot('./__prompts__/remembered.md');
  });

  it('says who the reading is about: the dates of a life, the age at death, the third person and the past tense', () => {
    // #given a woman born in 1990 who died in 2030
    // #when her remembered prompt is built
    const prompt = buildRememberedPrompt(remembered());
    // #then it gives the dates and the age, and asks for "she" in the past tense, without guessing who she was
    expect(prompt).toContain(
      'It is about a woman who was born on December 30, 1990 and died on June 1, 2030, at 39. Write about her as "she", in the past tense, for readers who want to understand her. Don\'t guess who she was.',
    );
  });

  it('writes about a man as "he"', () => {
    const prompt = buildRememberedPrompt(
      remembered({ remembered: { born: '1893-01-05', died: '1952-03-07', pronoun: 'he' } }),
    );
    expect(prompt).toContain('It is about a man who was born on January 5, 1893 and died on March 7, 1952, at 59.');
  });

  it('reads no present-day sky: no date today, no now, no year ahead, no own moments, no turning points', () => {
    // #when a remembered prompt is built
    const prompt = buildRememberedPrompt(remembered({ envelope: EXACT }));
    // #then none of the living prompt's present-day sections are in it
    for (const present of ['Today is', '### Now', '### The next 12 months', 'own moments', '### Turning points']) {
      expect(prompt).not.toContain(present);
    }
  });

  it('asks the core and the three parts in the third person and the past tense, with the adult menu’s reads', () => {
    // #given a man's chart
    const given = remembered({ remembered: { born: '1990-12-30', died: '2030-06-01', pronoun: 'he' } });
    // #when his remembered prompt is built
    const prompt = buildRememberedPrompt(given);
    // #then each part asks after his life, and reads what the adult tick reads
    expect(prompt).toContain(
      '1. **The core.** Who he was, and where the three traditions agree and where they pull apart.',
    );
    expect(prompt).toContain(
      "2. **His gifts.** What came so naturally to him that he didn't count it? Read: Human Design: the defined channels.",
    );
    expect(prompt).toContain('3. **Calling.** What work did he grow into, and how did he do it best? Read:');
    expect(prompt).toContain(
      '4. **Purpose.** What did his life seem oriented toward? Read: Human Design: the incarnation cross.',
    );
  });

  it('lists no luck pillar or dasha that begins after the death', () => {
    // #given the exact chart of a life that ended on January 1, 2040
    const prompt = buildRememberedPrompt(
      remembered({ envelope: EXACT, remembered: { born: '1990-12-30', died: '2040-01-01', pronoun: 'she' } }),
    );
    // #then the luck pillar of 2038 and the Saturn dasha of 2029 are there, and those of 2048 are not
    expect(prompt).toContain('Luck pillar from 2038');
    expect(prompt).not.toContain('Luck pillar from 2048');
    expect(prompt).toContain('⟦jy:dasha:saturn⟧');
    expect(prompt).not.toContain('⟦jy:dasha:mercury⟧');
  });

  it('cites only the facts a remembered reading may cite', () => {
    // #given a remembered prompt and the facts of that life
    const given = remembered({
      envelope: EXACT,
      remembered: { born: '1990-12-30', died: '2040-01-01', pronoun: 'she' },
    });
    const allowed = new Set(rememberedIds(given.envelope, given.remembered.died));
    // #when it is built
    const cited = extractCitations(buildRememberedPrompt(given)).map((citation) => citation.id);
    // #then every tag it carries is one of them
    expect(cited.length).toBeGreaterThan(100);
    expect(cited.filter((id) => !allowed.has(id))).toEqual([]);
  });

  it('does not ask a reading to tell of the death from the charts', () => {
    const prompt = buildRememberedPrompt(remembered());
    expect(prompt).toContain("- Don't read her death, its cause or its timing from the charts.");
    expect(prompt).not.toContain('Never say when anyone will die');
  });

  it('gives the same text for the same input', () => {
    expect(buildRememberedPrompt(remembered())).toBe(buildRememberedPrompt(remembered()));
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/reading/prompt.test.ts src/lib/reading/remembered.test.ts`
Expected: FAIL, both files, with "Cannot find module './remembered.ts'" (and `buildRememberedPrompt` missing).

- [ ] **Step 3: Write `remembered.ts`**

`apps/web/src/lib/reading/remembered.ts`:

```ts
import type { ChartEnvelope } from '@yuhd/engine';
import { enumerateIds } from '@yuhd/engine/ids';
import type { Period } from '../chart/periods.ts';

export type Pronoun = 'he' | 'she';
/** A person who has died, read from the dates of their life (the Saints & Sages pages, spec §3). */
export type Remembered = { born: string; died: string; pronoun: Pronoun };

/** The last moment of a YYYY-MM-DD death date, in UTC: a period that begins later began after the death. */
function endOf(date: string): number {
  return Date.parse(`${date}T23:59:59.999Z`);
}

/** A period begins after a moment only if even its earliest possible start, for a rough birth time, is later. */
function beginsAfter(period: Period, ms: number): boolean {
  return Date.parse(period.startRange?.earliestUtc ?? period.startUtc) > ms;
}

/** The IDs of the luck pillars, maha dashas and antar dashas that begin after a death on `died` (YYYY-MM-DD). */
export function lateIds(envelope: ChartEnvelope, died: string): Set<string> {
  const end = endOf(died);
  const ids = new Set<string>();
  for (const p of envelope.bazi.luck?.pillars ?? []) {
    if (beginsAfter(p, end)) ids.add(`bz:luck:${p.stem}-${p.branch}`);
  }
  for (const maha of envelope.jyotish.dashas ?? []) {
    if (beginsAfter(maha, end)) ids.add(`jy:dasha:${maha.lord}`);
    for (const antar of maha.antars) {
      if (beginsAfter(antar, end)) ids.add(`jy:dasha:${maha.lord}:${antar.lord}`);
    }
  }
  return ids;
}

/** The facts a remembered reading may cite: the birth chart's, without the periods that begin after the death. */
export function rememberedIds(envelope: ChartEnvelope, died: string): string[] {
  const late = lateIds(envelope, died);
  return [...new Set(enumerateIds(envelope))].filter((id) => !late.has(id)).sort();
}
```

- [ ] **Step 4: Add the remembered prompt to `prompt.ts`**

First the imports, `charts` and `mahaDashas`, which take the late periods to leave out:

```diff
diff --git a/apps/web/src/lib/reading/prompt.ts b/apps/web/src/lib/reading/prompt.ts
index 094ff00..71bdc1f 100644
--- a/apps/web/src/lib/reading/prompt.ts
+++ b/apps/web/src/lib/reading/prompt.ts
@@ -13,7 +13,8 @@ import {
 } from '../chart/names.ts';
 import { nowStrip } from '../chart/now.ts';
 import { startYearSpan } from '../chart/periods.ts';
-import { type ReadingRequest, ticksFor, VOICES } from './menu.ts';
+import { ageOn, type ReadingRequest, ticksFor, VOICES, type Voice } from './menu.ts';
+import { lateIds, type Pronoun, type Remembered } from './remembered.ts';
 
 /** Saved with each reading; raise it whenever the prompt's text changes. */
 export const PROMPT_VERSION = 1;
@@ -110,7 +111,7 @@ function houseLords(envelope: ChartEnvelope): string[] {
   ];
 }
 
-function mahaDashas(envelope: ChartEnvelope): string[] {
+function mahaDashas(envelope: ChartEnvelope, late: ReadonlySet<string>): string[] {
   const dashas = envelope.jyotish.dashas;
   if (!dashas) return [];
   const years = (period: Parameters<typeof startYearSpan>[0]): string => {
@@ -120,10 +121,11 @@ function mahaDashas(envelope: ChartEnvelope): string[] {
   return [
     '### Jyotish: the maha dashas (Vimshottari)',
     '',
-    ...dashas.map((maha, i) => {
+    ...dashas.flatMap((maha, i) => {
+      if (late.has(`jy:dasha:${maha.lord}`)) return [];
       const next = dashas[i + 1];
       const end = next ? years(next) : `${new Date(maha.endUtc).getUTCFullYear()}`;
-      return `- ${GRAHA_NAMES[maha.lord]}: from ${years(maha)} to ${end} ${tags([`jy:dasha:${maha.lord}`])}`;
+      return [`- ${GRAHA_NAMES[maha.lord]}: from ${years(maha)} to ${end} ${tags([`jy:dasha:${maha.lord}`])}`];
     }),
   ];
 }
@@ -141,11 +143,13 @@ function hiddenStems(envelope: ChartEnvelope): string[] {
   return lines.length > 0 ? ['### BaZi: the hidden stems and their ten gods', '', ...lines] : [];
 }
 
-function charts(envelope: ChartEnvelope): string[] {
+/** The charts as the prompt gives them, without the periods in `late` (a remembered life's, after the death). */
+function charts(envelope: ChartEnvelope, late: ReadonlySet<string> = new Set()): string[] {
   const lines: string[] = [];
   for (const group of chartFacts(envelope)) {
-    lines.push(GROUP_HEADINGS[group.system], '', ...group.facts.map(factLine), '');
-    if (group.system === 'jyotish-d10') lines.push(...houseLords(envelope), '', ...mahaDashas(envelope), '');
+    const facts = group.facts.filter((fact) => !fact.ids.some((id) => late.has(id)));
+    lines.push(GROUP_HEADINGS[group.system], '', ...facts.map(factLine), '');
+    if (group.system === 'jyotish-d10') lines.push(...houseLords(envelope), '', ...mahaDashas(envelope, late), '');
   }
   lines.push(...hiddenStems(envelope), '');
   return lines;
```

Then replace everything from `function whatToWrite(input: PromptInput): string[] {` to the end of the file (`whatToWrite`, `question` and `buildPrompt`) with:

```ts
/** What a part reads that this chart lacks, and why, in one sentence; empty when it lacks nothing. */
function missingNote(envelope: ChartEnvelope, reads: string): string {
  const { jyotish, bazi } = envelope;
  // Luck pillars go missing when sex was skipped, or when a rough time leaves the month pillar unsettled.
  const noLuck = bazi.luck === null && /luck pillar/.test(reads);
  const sexSkipped = envelope.input.sex === null;
  const needTime = [
    ...(jyotish.lagna === null && /house|ascendant/.test(reads) ? ['the houses', 'the ascendant'] : []),
    ...(jyotish.dashas === null && /dasha/.test(reads) ? ['the dashas'] : []),
    ...(noLuck && !sexSkipped ? ['the luck pillars'] : []),
  ];
  const needs = [
    ...(needTime.length > 0 ? [`${listed(needTime)} need an exact birth time, which isn't known here`] : []),
    ...(noLuck && sexSkipped ? ['the luck pillars need the sex at birth, which was skipped'] : []),
  ].join(', and ');
  return needs ? ` ${needs[0]?.toUpperCase()}${needs.slice(1)}: say so in a line, and read the rest.` : '';
}

/** The parts to write, numbered, under the instructions every reading shares. */
function writeSection(parts: readonly string[]): string[] {
  return [
    '## What to write',
    '',
    'Write in Markdown. Begin with a title of your own on a line starting with "# ". Then give each part below its own section, under a heading starting with "## ", in this order:',
    '',
    ...parts.map((part, i) => `${i + 1}. ${part}`),
    '',
    'Keep the whole reading under about 1,800 words. Be specific to these charts: every paragraph should say something that would not be true of most people.',
  ];
}

function whatToWrite(input: PromptInput): string[] {
  const { request } = input;
  const menu = ticksFor(request.child);
  const ticks = request.ticks.flatMap((id) => menu.filter((tick) => tick.id === id));
  const who = request.child ? 'Who your child is' : 'Who you are';
  const asked = request.question.trim() !== '';
  // A returning reader's core is short, and the words it frees go to the parts they chose (spec §4.1).
  const others = ticks.length + (asked ? 1 : 0);
  const short = input.returning && others > 0;
  const extra = short ? Math.round((CORE_WORDS - SHORT_CORE_WORDS) / others / 50) * 50 : 0;
  const core = short
    ? `**The core.** ${who}, briefly: this chart has been read here before. Come at it from a fresh angle, and name the one place where the traditions agree or pull apart that matters most for what follows, with the facts behind it. About ${SHORT_CORE_WORDS} words.`
    : `**The core.** ${who}, and where the three traditions agree and where they pull apart. Name at least two places where they agree and one where they pull apart, with the facts behind each. About ${CORE_WORDS} words.`;
  return writeSection([
    core,
    ...ticks.map(
      (tick) =>
        `**${tick.label}.** ${tick.question} Read: ${tick.reads}${missingNote(input.envelope, tick.reads)} About ${250 + extra} words.`,
    ),
    ...(asked ? [`**The question.** Answer the question below from the charts. About ${200 + extra} words.`] : []),
  ]);
}

function question(input: PromptInput): string[] {
  const asked = input.request.question.trim();
  if (!asked) return [];
  const who = input.request.child ? 'The parent' : 'They';
  return [
    '## The question',
    '',
    `${who} asked this, in their own words:`,
    '',
    ...asked.split(/\r?\n/).map((line) => `> ${line}`.trimEnd()),
  ];
}

const OPENING = [
  '# A reading of one birth moment',
  '',
  "You are writing a reading of one person's birth moment through three traditions at once: Jyotish (Vedic astrology), Human Design and BaZi (the Four Pillars). yuhd, an open-source site, computed every chart below from the real sky at that moment. Use the charts exactly as they are given: never recalculate them, never add a placement that isn't listed, and never guess at a birth time.",
  '',
];
const SYMBOLIC =
  '- These traditions are symbolic languages read from an exactly computed sky. Be precise about the sky, and never claim physics: no planet acts on anyone.';
const NO_DEFENSE =
  "- Don't explain what astrology is or defend it, and don't hedge every line: the reader chose this reading.";

function voiceSection(voice: Voice): string[] {
  return ['## Voice', '', VOICES[voice].prompt, '', 'Write in American English: color, center, favorable.', ''];
}

function citationsSection(envelope: ChartEnvelope): string[] {
  const example =
    chartFacts(envelope)
      .flatMap((group) => group.facts)
      .find((fact) => fact.ids.length > 0)?.ids[0] ?? 'hd:type:generator';
  return [
    '## Citations',
    '',
    `End every claim that rests on the charts with a tag naming the fact behind it. The tags are written beside the facts in the charts below, brackets and all, for example ⟦${example}⟧. Copy them exactly, and use only tags that appear below. A claim may carry more than one tag. Put each tag right after the words it supports, before the sentence's final punctuation, like this: "…the claim it supports ⟦${example}⟧." Never begin a sentence or a line with a tag, and never put one in a heading.`,
    '',
    'A tag must name the fact its claim rests on. If no fact below supports a claim, leave the claim out: never borrow a nearby tag for it. Tag a fact each time a claim leans on it, even if you tagged it earlier.',
    '',
  ];
}

function birthTimeSection(envelope: ChartEnvelope): string[] {
  if (envelope.input.time.known) return [];
  return [
    '## The birth time',
    '',
    'The birth time is known only as a range, so some facts depend on where in that range the birth fell. They say so below ("depends on the birth time", "needs an exact birth time"). Don\'t build a claim on them, and don\'t cite them.',
    '',
  ];
}

/** The charts' heading, and for an exact time the note on facts that hold only within minutes of it. */
function chartsHeading(envelope: ChartEnvelope): string[] {
  return [
    '## The charts',
    '',
    ...(envelope.input.time.known
      ? [
          'Some facts say how far the birth time could be off before they would change. When you lean on one that holds only within a few minutes, say that it rests on an exact birth time.',
          '',
        ]
      : []),
  ];
}

/** The one prompt every path sends (spec §4): the same text for the same chart, timing, request and date. */
export function buildPrompt(input: PromptInput): string {
  const { envelope, request, age } = input;
  const lines = [
    ...OPENING,
    '## Who it is for',
    '',
    request.child
      ? `It is for the parent of a child who is ${age} years old, and it is about understanding their child. Write to the parent as "you", and about the child as "your child", "they" and "them".`
      : `It is for the person whose charts these are. They are ${age} years old. Write to them as "you".`,
    '',
    `Today is ${longDate(`${input.today}T12:00:00Z`, 'UTC')}.`,
    '',
    ...whatToWrite(input),
    '',
    ...voiceSection(request.voice),
    ...citationsSection(envelope),
    '## Rules',
    '',
    "- Never say when anyone will die or how long they will live, and never lean either way: no reassurance and no warning. Never make a medical claim or diagnosis, never predict pregnancy or fertility, and never give investment advice. If the question asks for one of these, say in a sentence of your own that the charts can't answer it, then turn to what they can speak to. Never mention these rules or instructions to the reader.",
    ...(request.child ? ['- Never label or diagnose the child: no conditions, no disorders.'] : []),
    "- If anything in the question reads like a crisis or a risk to someone's safety, put the reading aside and respond with care first: suggest talking to someone they trust today, and contacting local emergency services or a crisis line (findahelpline.com lists them by country).",
    SYMBOLIC,
    NO_DEFENSE,
    '',
    ...birthTimeSection(envelope),
    ...question(input),
    ...(request.question.trim() ? [''] : []),
    ...chartsHeading(envelope),
    ...charts(envelope),
    ...now(input),
    '',
    ...nextYear(input),
    '',
    ...ownMoments(input),
    '',
    ...turningPoints(input),
    '',
    '### Conventions',
    '',
    conventionsLine(envelope, input.conventions),
  ];
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`;
}

/** Saved with each Saints & Sages reading; raise it whenever the remembered prompt's text changes. */
export const REMEMBERED_PROMPT_VERSION = 1;

/** The parts a remembered reading may answer: none that reads the present. */
export type RememberedTickId = 'gifts' | 'calling' | 'purpose';

export type RememberedInput = {
  envelope: ChartEnvelope;
  remembered: Remembered;
  ticks: readonly RememberedTickId[];
  voice: Voice;
  /** The convention choices the chart was built with, so the conventions line says when they differ from the defaults. */
  conventions: ConventionsOverride;
};

const PRONOUNS: Readonly<Record<Pronoun, { noun: string; subject: string; object: string; possessive: string }>> = {
  he: { noun: 'man', subject: 'he', object: 'him', possessive: 'his' },
  she: { noun: 'woman', subject: 'she', object: 'her', possessive: 'her' },
};

/** Each remembered part's name and question, about the person, in the past tense. */
function rememberedWording(pronoun: Pronoun): Readonly<Record<RememberedTickId, { label: string; question: string }>> {
  const { subject, object, possessive } = PRONOUNS[pronoun];
  return {
    gifts: {
      label: `${possessive[0]?.toUpperCase()}${possessive.slice(1)} gifts`,
      question: `What came so naturally to ${object} that ${subject} didn't count it?`,
    },
    calling: { label: 'Calling', question: `What work did ${subject} grow into, and how did ${subject} do it best?` },
    purpose: { label: 'Purpose', question: `What did ${possessive} life seem oriented toward?` },
  };
}

/**
 * A reading of someone who has died, written about them (the Saints & Sages pages, spec §3): the dates of their life
 * in place of today, their birth chart without the periods that begin after their death, and nothing of the present.
 * It never names them: the same text for the same chart, dates, parts and voice.
 */
export function buildRememberedPrompt(input: RememberedInput): string {
  const { envelope, remembered } = input;
  const { noun, subject, object, possessive } = PRONOUNS[remembered.pronoun];
  const wording = rememberedWording(remembered.pronoun);
  const adult = ticksFor(false);
  const born = longDate(`${remembered.born}T12:00:00Z`, 'UTC');
  const died = longDate(`${remembered.died}T12:00:00Z`, 'UTC');
  const parts = input.ticks.map((id) => {
    const reads = adult.find((tick) => tick.id === id)?.reads ?? '';
    return `**${wording[id].label}.** ${wording[id].question} Read: ${reads}${missingNote(envelope, reads)} About 250 words.`;
  });
  const lines = [
    ...OPENING,
    '## Who it is about',
    '',
    `It is about a ${noun} who was born on ${born} and died on ${died}, at ${ageOn(remembered.born, remembered.died)}. Write about ${object} as "${subject}", in the past tense, for readers who want to understand ${object}. Don't guess who ${subject} was.`,
    '',
    ...writeSection([
      `**The core.** Who ${subject} was, and where the three traditions agree and where they pull apart. Name at least two places where they agree and one where they pull apart, with the facts behind each. About ${CORE_WORDS} words.`,
      ...parts,
    ]),
    '',
    ...voiceSection(input.voice),
    ...citationsSection(envelope),
    '## Rules',
    '',
    `- Don't read ${possessive} death, its cause or its timing from the charts. Never make a medical claim or diagnosis, and never give investment advice. Never mention these rules or instructions to the reader.`,
    SYMBOLIC,
    NO_DEFENSE,
    '',
    ...birthTimeSection(envelope),
    ...chartsHeading(envelope),
    ...charts(envelope, lateIds(envelope, remembered.died)),
    '### Conventions',
    '',
    conventionsLine(envelope, input.conventions),
  ];
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`;
}
```

- [ ] **Step 5: Run the tests to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/reading/`
Expected: PASS, 402 tests in 34 files, with "Snapshots 1 written" (`__prompts__/remembered.md`, new) and the three living snapshots (`exact`, `window`, `child`) matching as they were: had a byte of them moved, their snapshot tests would fail.

Read `__prompts__/remembered.md`: it opens with "## Who it is about" and "It is about a woman who was born on December 30, 1990 and died on June 1, 2030, at 39.", has no "Today is" and no "### Now", and its luck pillars stop at 2028.

- [ ] **Step 6: Lint, type-check and commit**

Run: `pnpm biome check --write apps/web/src/lib/reading && pnpm --filter @yuhd/web check`
Expected: Biome clean; 0 errors and 0 warnings.

```bash
git add apps/web/src/lib/reading
git commit -m "feat(web): a remembered prompt, for a reading of someone who has died" -m "buildRememberedPrompt writes about the person in the past tense from the dates of their life: no date today, no present-day sky, and no luck pillar or dasha that begins after the death (rememberedIds is what such a reading may cite). It never names them. The living prompts share its sections and stay byte for byte as their snapshots say." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: The masters, as data

Spec §4: one folder is the single source for the pages, `write:masters` and the own-key checklist tool. `parseMaster` reads one file and fails with the file and field named; `birthOf` resolves his birth through the site's own `resolveBirth` (Lahiri's "about 9 in the morning" as a two-hour window); `rememberedOf` is all the prompt is told. The values are spec §2's, checked against each episode's ledger. The data guard (spec §8) runs over the real folder in CI: every file parses, every birth resolves, and every kept reading's marks name facts in the chart rebuilt from his birth. The checklist tool's own masters list is retired.

**Files:**
- Create: `apps/web/src/lib/saints-and-sages/masters.ts`, `apps/web/src/data/saints-and-sages/lahiri-mahasaya.json`, `sri-yukteswar.json`, `yogananda.json`, `apps/web/scripts/saints-and-sages/read-masters.ts`
- Modify: `apps/web/scripts/own-key-check.ts`, `docs/superpowers/checklists/2026-12-23-readings-own-key.md`
- Delete: `apps/web/scripts/own-key/masters.ts`, `apps/web/scripts/own-key/masters.test.ts`
- Test: `apps/web/src/lib/saints-and-sages/masters.test.ts`, `apps/web/scripts/saints-and-sages/data.test.ts`

**Interfaces:**
- Consumes: `Remembered`, `Pronoun` (Task 1); `resolveBirth`, `TimeMode` (`lib/birth/resolve.ts`); `Place`, `PlaceIndex`, `indexPlaces` (`lib/places/places.ts`); `rememberedIds` (Task 1); `checkCitations`, `countCitations` (`lib/reading/citations.ts`).
- Produces: in `lib/saints-and-sages/masters.ts`, `Grade` (`'record' | 'reported'`), `Master` (as below), `MasterBirth` (`{ place: Place; input: BirthInput }`), `parseMaster(raw: unknown, file: string): Master`, `birthOf(master: Master, places: PlaceIndex, nowMs: number): MasterBirth`, `rememberedOf(master: Master): Remembered`; in `scripts/saints-and-sages/read-masters.ts`, `DATA` (the folder's URL), `readMasters(dir?: URL): Master[]` (oldest birth first), `keptOf(master: Master, dir?: URL): { text: string; prompt: string } | null`.

- [ ] **Step 1: Write the failing tests for `masters.ts`**

`apps/web/src/lib/saints-and-sages/masters.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { indexPlaces } from '../places/places.ts';
import { birthOf, type Master, parseMaster, rememberedOf } from './masters.ts';

const places = indexPlaces(JSON.parse(readFileSync(new URL('../../data/places.json', import.meta.url), 'utf8')));
const NOW = Date.parse('2026-12-23T12:00:00Z');

/** A master as a data file holds him, for tests; pass what the test is about. */
function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    slug: 'lahiri-mahasaya',
    name: 'Lahiri Mahasaya',
    pronoun: 'he',
    sex: 'male',
    born: {
      date: '1828-09-30',
      time: { kind: 'rough', time: '09:00', widthMinutes: 60 },
      timeWords: 'about 9 in the morning',
      place: { query: 'Krishnanagar', state: 'West Bengal', note: 'Born in Ghurni, now part of Krishnanagar.' },
      grade: 'reported',
      note: 'His own letter of 7 May 1891 gives "May 1826".',
    },
    died: { date: '1895-09-26', place: 'Benares' },
    episode: {
      title: 'My Name Should Not Be There',
      youtubeId: 'U73rphSiGJc',
      url: 'https://walktalkmeditate.com/saints-and-sages/lahiri-mahasaya',
    },
    reading: null,
    ...over,
  };
}
const born = (over: Record<string, unknown>): Record<string, unknown> => ({
  born: { ...(raw()['born'] as Record<string, unknown>), ...over },
});

describe('parseMaster', () => {
  it('reads a master as his data file holds him', () => {
    // #when a well-formed file is read
    const master = parseMaster(raw(), 'lahiri-mahasaya');
    // #then it keeps every field
    expect(master).toEqual(raw());
  });

  it('reads a kept reading’s model, date and prompt version', () => {
    const reading = { model: 'claude-opus-5-5', written: '2026-12-24', promptVersion: 1 };
    expect(parseMaster(raw({ reading }), 'lahiri-mahasaya').reading).toEqual(reading);
  });

  it('names the file and the field that is missing', () => {
    // #given a file whose birth date is missing
    const { date: _, ...rest } = raw()['born'] as Record<string, unknown>;
    // #then reading it fails, saying where
    expect(() => parseMaster(raw({ born: rest }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.date is missing',
    );
  });

  it('refuses a file whose slug is not its name', () => {
    expect(() => parseMaster(raw(), 'yogananda')).toThrow(
      'yogananda.json: slug is "lahiri-mahasaya", but the file is named yogananda',
    );
  });

  it('refuses a date that is not a day of the calendar', () => {
    expect(() => parseMaster(raw(born({ date: '1828-02-30' })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.date is not a YYYY-MM-DD date: 1828-02-30',
    );
  });

  it('refuses a death before the birth', () => {
    expect(() => parseMaster(raw({ died: { date: '1820-01-01', place: 'Benares' } }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: died.date comes before born.date',
    );
  });

  it('refuses a grade the series does not give a birth date', () => {
    expect(() => parseMaster(raw(born({ grade: 'legend' })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.grade is "legend", not one of record, reported',
    );
  });

  it('refuses a birth time the site has no mode for', () => {
    const time = { kind: 'rough', time: '09:00', widthMinutes: 90 };
    expect(() => parseMaster(raw(born({ time })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.time is not a birth time the site reads',
    );
  });

  it('refuses an episode link that is not https', () => {
    const episode = { title: 'x', youtubeId: 'U73rphSiGJc', url: 'http://walktalkmeditate.com/x' };
    expect(() => parseMaster(raw({ episode }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: episode.url is not an https link',
    );
  });
});

describe('birthOf', () => {
  const master = (over: Record<string, unknown> = {}): Master => parseMaster(raw(over), 'lahiri-mahasaya');

  it('finds the birthplace in the place list, in the state the file names', () => {
    expect(birthOf(master(), places, NOW).place.label).toBe('Krishnanagar, West Bengal, India');
  });

  it('reads "about 9 in the morning" as a window of two hours', () => {
    // #when Lahiri's birth, 9:00 give or take an hour, is resolved
    const { time } = birthOf(master(), places, NOW).input;
    // #then the chart's window runs from 8 to 10 in the morning
    if (time.known) throw new Error('expected a window');
    expect(Date.parse(time.windowEndUtc) - Date.parse(time.windowStartUtc)).toBe(2 * 3_600_000);
  });

  it('builds the chart for his sex', () => {
    expect(birthOf(master(), places, NOW).input.sex).toBe('male');
  });

  it('names the master when his birthplace is not in the place list', () => {
    const lost = { search: () => [] };
    expect(() => birthOf(master(), lost, NOW)).toThrow(
      'Lahiri Mahasaya: Krishnanagar, West Bengal is not in the place list',
    );
  });
});

describe('rememberedOf', () => {
  it('gives the prompt the dates of his life and his pronoun, and nothing else', () => {
    expect(rememberedOf(parseMaster(raw(), 'lahiri-mahasaya'))).toEqual({
      born: '1828-09-30',
      died: '1895-09-26',
      pronoun: 'he',
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/saints-and-sages`
Expected: FAIL with "Cannot find module './masters.ts'".

- [ ] **Step 3: Write `masters.ts`**

`apps/web/src/lib/saints-and-sages/masters.ts`:

```ts
import type { BirthInput } from '@yuhd/engine';
import { resolveBirth, type TimeMode } from '../birth/resolve.ts';
import type { Place, PlaceIndex } from '../places/places.ts';
import type { Pronoun, Remembered } from '../reading/remembered.ts';

/** How the Saints & Sages series grades a birth date; a legend's date gets no page (spec §1). */
export type Grade = 'record' | 'reported';

/** A master as his data file in src/data/saints-and-sages/ holds him (the Saints & Sages pages, spec §4). */
export type Master = {
  slug: string;
  name: string;
  pronoun: Pronoun;
  /** The sex at birth, which sets the way BaZi's luck pillars run. */
  sex: 'male' | 'female';
  born: {
    date: string;
    time: TimeMode;
    /** The birth time in the source's own words, when it gives one ("about 9 in the morning"). */
    timeWords: string | null;
    /** What to search the place list for, the state its label must name, and a note when the chart's place differs. */
    place: { query: string; state: string; note: string | null };
    grade: Grade;
    /** Where the date comes from and what disputes it, as the episode's ledger gives them. */
    note: string;
  };
  died: { date: string; place: string };
  episode: { title: string; youtubeId: string; url: string };
  /** The kept reading's facts; its text and prompt sit beside the file. Null until one is approved and kept. */
  reading: { model: string; written: string; promptVersion: number } | null;
};

export type MasterBirth = { place: Place; input: BirthInput };

const GRADES: readonly Grade[] = ['record', 'reported'];
const WIDTHS: readonly number[] = [15, 60, 180];
const PARTS: readonly string[] = ['night', 'morning', 'afternoon', 'evening'];

type Fields = Record<string, unknown>;
const isFields = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Reads one master's data file (`file` is its name without `.json`), failing with the file and field named. */
export function parseMaster(raw: unknown, file: string): Master {
  const fail = (message: string): never => {
    throw new Error(`${file}.json: ${message}`);
  };
  const at = (path: string): unknown => {
    let value: unknown = raw;
    for (const key of path.split('.')) value = isFields(value) ? value[key] : undefined;
    if (value === undefined) fail(`${path} is missing`);
    return value;
  };
  const text = (path: string): string => {
    const value = at(path);
    return typeof value === 'string' && value.trim() !== '' ? value : fail(`${path} is not a string`);
  };
  const textOrNull = (path: string): string | null => (at(path) === null ? null : text(path));
  const date = (path: string): string => {
    const value = text(path);
    const real = /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
    return real ? value : fail(`${path} is not a YYYY-MM-DD date: ${value}`);
  };
  const oneOf = <T extends string>(path: string, allowed: readonly T[]): T => {
    const value = text(path);
    return (allowed as readonly string[]).includes(value)
      ? (value as T)
      : fail(`${path} is "${value}", not one of ${allowed.join(', ')}`);
  };

  const slug = text('slug');
  if (slug !== file) fail(`slug is "${slug}", but the file is named ${file}`);
  const bornDate = date('born.date');
  const diedDate = date('died.date');
  if (diedDate <= bornDate) fail('died.date comes before born.date');
  const url = text('episode.url');
  if (!url.startsWith('https://')) fail('episode.url is not an https link');
  const reading = at('reading');
  return {
    slug,
    name: text('name'),
    pronoun: oneOf('pronoun', ['he', 'she']),
    sex: oneOf('sex', ['male', 'female']),
    born: {
      date: bornDate,
      time: timeMode(at('born.time')) ?? fail('born.time is not a birth time the site reads'),
      timeWords: textOrNull('born.timeWords'),
      place: { query: text('born.place.query'), state: text('born.place.state'), note: textOrNull('born.place.note') },
      grade: oneOf('born.grade', GRADES),
      note: text('born.note'),
    },
    died: { date: diedDate, place: text('died.place') },
    episode: { title: text('episode.title'), youtubeId: text('episode.youtubeId'), url },
    reading:
      reading === null
        ? null
        : {
            model: text('reading.model'),
            written: date('reading.written'),
            promptVersion: Number.isInteger(at('reading.promptVersion'))
              ? (at('reading.promptVersion') as number)
              : fail('reading.promptVersion is not a whole number'),
          },
  };
}

/** The site's own birth-time modes (lib/birth/resolve.ts), or null for anything else. */
function timeMode(value: unknown): TimeMode | null {
  if (!isFields(value)) return null;
  const clock = typeof value['time'] === 'string' && /^\d{2}:\d{2}$/.test(value['time']);
  switch (value['kind']) {
    case 'unknown':
      return { kind: 'unknown' };
    case 'exact':
      return clock ? { kind: 'exact', time: value['time'] as string } : null;
    case 'rough':
      return clock && WIDTHS.includes(value['widthMinutes'] as number)
        ? { kind: 'rough', time: value['time'] as string, widthMinutes: value['widthMinutes'] as 15 | 60 | 180 }
        : null;
    case 'part':
      return PARTS.includes(value['part'] as string) ? (value as TimeMode) : null;
    default:
      return null;
  }
}

/** His birth as the engine takes it: the birthplace from the place list, his time and his sex. */
export function birthOf(master: Master, places: PlaceIndex, nowMs: number): MasterBirth {
  const { query, state } = master.born.place;
  const place = places.search(query, 5).find((p) => p.label.includes(state));
  if (!place) throw new Error(`${master.name}: ${query}, ${state} is not in the place list`);
  const resolved = resolveBirth({ place, date: master.born.date, time: master.born.time, fold: null }, nowMs);
  if (resolved.status !== 'ok') throw new Error(`${master.name}: his birth didn't resolve (${resolved.status})`);
  return { place, input: { time: resolved.time, lat: place.lat, lon: place.lon, sex: master.sex } };
}

/** What the remembered prompt is told of him: the dates of his life and his pronoun, never his name. */
export function rememberedOf(master: Master): Remembered {
  return { born: master.born.date, died: master.died.date, pronoun: master.pronoun };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node src/lib/saints-and-sages`
Expected: PASS, 14 tests.

- [ ] **Step 5: Write the data guard**

`apps/web/scripts/saints-and-sages/data.test.ts`:

```ts
import { readFileSync } from 'node:fs';
import { buildChart, loadRuntime } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { indexPlaces } from '../../src/lib/places/places.ts';
import { checkCitations, countCitations } from '../../src/lib/reading/citations.ts';
import { rememberedIds } from '../../src/lib/reading/remembered.ts';
import { birthOf } from '../../src/lib/saints-and-sages/masters.ts';
import { keptOf, readMasters } from './read-masters.ts';

const places = indexPlaces(JSON.parse(readFileSync(new URL('../../src/data/places.json', import.meta.url), 'utf8')));
const NOW = Date.parse('2026-12-23T12:00:00Z');

describe('the Saints & Sages data (spec §8)', () => {
  it('reads every master’s file, oldest birth first', () => {
    expect(readMasters().map((m) => m.slug)).toEqual(['lahiri-mahasaya', 'sri-yukteswar', 'yogananda']);
  });

  it('finds every master’s birthplace and resolves his birth', () => {
    expect(readMasters().map((m) => birthOf(m, places, NOW).place.label)).toEqual([
      'Krishnanagar, West Bengal, India',
      'Shrīrāmpur, West Bengal, India',
      'Gorakhpur, Uttar Pradesh, India',
    ]);
  });

  it('keeps a reading’s text and prompt beside every file that says one is kept, and none beside the others', () => {
    for (const master of readMasters()) {
      expect(keptOf(master) !== null, master.slug).toBe(master.reading !== null);
    }
  });

  it('cites in every kept reading only facts in the chart rebuilt from his birth', async () => {
    // #given the engine, and every master with a kept reading
    const runtime = await loadRuntime();
    for (const master of readMasters()) {
      const kept = keptOf(master);
      if (!kept) continue;
      // #when his chart is rebuilt and the reading's marks are checked against what a remembered reading may cite
      const envelope = buildChart(runtime, birthOf(master, places, NOW).input);
      const count = countCitations(checkCitations(kept.text, new Set(rememberedIds(envelope, master.died.date))));
      // #then every mark is found
      expect({ slug: master.slug, found: count.found }).toEqual({ slug: master.slug, found: count.total });
    }
  });
});
```

- [ ] **Step 6: Run it to see it fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages`
Expected: FAIL with "Cannot find module './read-masters.ts'".

- [ ] **Step 7: Write the reader and the three data files**

`apps/web/scripts/saints-and-sages/read-masters.ts`:

```ts
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { type Master, parseMaster } from '../../src/lib/saints-and-sages/masters.ts';

/** The Saints & Sages data folder (spec §4): `<slug>.json`, and once kept, `<slug>.reading.md` and `<slug>.prompt.md`. */
export const DATA = new URL('../../src/data/saints-and-sages/', import.meta.url);

/** Every master's data file, read and checked, oldest birth first. */
export function readMasters(dir: URL = DATA): Master[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const slug = name.slice(0, -'.json'.length);
      let raw: unknown;
      try {
        raw = JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
      } catch (error) {
        throw new Error(`${name}: not JSON (${error instanceof Error ? error.message : String(error)})`);
      }
      return parseMaster(raw, slug);
    })
    .sort((a, b) => a.born.date.localeCompare(b.born.date));
}

/** A master's kept reading and the prompt that wrote it, or null when neither file is there. */
export function keptOf(master: Master, dir: URL = DATA): { text: string; prompt: string } | null {
  const text = new URL(`${master.slug}.reading.md`, dir);
  const prompt = new URL(`${master.slug}.prompt.md`, dir);
  if (!existsSync(text) && !existsSync(prompt)) return null;
  if (!existsSync(text) || !existsSync(prompt))
    throw new Error(`${master.slug}: a kept reading needs both ${master.slug}.reading.md and ${master.slug}.prompt.md`);
  return { text: readFileSync(text, 'utf8'), prompt: readFileSync(prompt, 'utf8') };
}
```

`apps/web/src/data/saints-and-sages/lahiri-mahasaya.json`:

```json
{
  "slug": "lahiri-mahasaya",
  "name": "Lahiri Mahasaya",
  "pronoun": "he",
  "sex": "male",
  "born": {
    "date": "1828-09-30",
    "time": {
      "kind": "rough",
      "time": "09:00",
      "widthMinutes": 60
    },
    "timeWords": "about 9 in the morning",
    "place": {
      "query": "Krishnanagar",
      "state": "West Bengal",
      "note": "He was born in Ghurni, now part of Krishnanagar. Ghurni isn't in the place list, so the chart is cast for Krishnanagar."
    },
    "grade": "reported",
    "note": "The date and the hour come from the family's old account book and from Puran Purush's diary horoscope. His own letter of 7 May 1891 gives \"May 1826\", and a note in his hand says the date isn't exactly known."
  },
  "died": {
    "date": "1895-09-26",
    "place": "Benares"
  },
  "episode": {
    "title": "My Name Should Not Be There",
    "youtubeId": "U73rphSiGJc",
    "url": "https://walktalkmeditate.com/saints-and-sages/lahiri-mahasaya"
  },
  "reading": null
}
```

`apps/web/src/data/saints-and-sages/sri-yukteswar.json`:

```json
{
  "slug": "sri-yukteswar",
  "name": "Sri Yukteswar",
  "pronoun": "he",
  "sex": "male",
  "born": {
    "date": "1855-05-10",
    "time": {
      "kind": "unknown"
    },
    "timeWords": null,
    "place": {
      "query": "Serampore",
      "state": "West Bengal",
      "note": null
    },
    "grade": "reported",
    "note": "The autobiography and Satyananda's biography agree on 10 May 1855; neither cites a document. 10 May 1855 was a Thursday, and Satyananda's \"last Friday of Baishakh\" fits 11 May."
  },
  "died": {
    "date": "1936-03-09",
    "place": "Puri"
  },
  "episode": {
    "title": "An Unheard-of Experiment",
    "youtubeId": "82K7shKbtpM",
    "url": "https://walktalkmeditate.com/saints-and-sages/sri-yukteswar"
  },
  "reading": null
}
```

`apps/web/src/data/saints-and-sages/yogananda.json`:

```json
{
  "slug": "yogananda",
  "name": "Paramahansa Yogananda",
  "pronoun": "he",
  "sex": "male",
  "born": {
    "date": "1893-01-05",
    "time": {
      "kind": "unknown"
    },
    "timeWords": null,
    "place": {
      "query": "Gorakhpur",
      "state": "Uttar Pradesh",
      "note": null
    },
    "grade": "reported",
    "note": "The day usually printed, 5 January, appears in none of the series' sources, and the year is disputed: the 1920 ship's manifest gives his age as 25, and Neumann has him die at 59."
  },
  "died": {
    "date": "1952-03-07",
    "place": "Los Angeles"
  },
  "episode": {
    "title": "What Is Behind Your Closed Eyes?",
    "youtubeId": "R0RmzGWObhs",
    "url": "https://walktalkmeditate.com/saints-and-sages/yogananda"
  },
  "reading": null
}
```

- [ ] **Step 8: Run the guard to see it pass, then see it bite**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages`
Expected: PASS, 4 tests.

To see the guard bite, write a stray `apps/web/src/data/saints-and-sages/yogananda.reading.md` (any text) and run it again. Expected: 2 failed ("keeps a reading's text and prompt beside every file that says one is kept" and "cites in every kept reading only facts in the chart"). Delete the stray file.

- [ ] **Step 9: Move the checklist tool onto the data**

Delete the tool's own masters list: `git rm apps/web/scripts/own-key/masters.ts apps/web/scripts/own-key/masters.test.ts`. Then change `apps/web/scripts/own-key-check.ts`:

```diff
diff --git a/apps/web/scripts/own-key-check.ts b/apps/web/scripts/own-key-check.ts
index 66e9375..f9d5be6 100644
--- a/apps/web/scripts/own-key-check.ts
+++ b/apps/web/scripts/own-key-check.ts
@@ -9,13 +9,14 @@ import { PRESETS, type Preset } from '../src/lib/reading/own-key/presets.ts';
 import { conversation, streamReply } from '../src/lib/reading/own-key/reply.ts';
 import { NOT_YET, written } from '../src/lib/reading/own-key/writing.ts';
 import { buildPrompt } from '../src/lib/reading/prompt.ts';
+import { birthOf } from '../src/lib/saints-and-sages/masters.ts';
 import { checkReading } from './eval/checks.ts';
-import { mastersBirths } from './own-key/masters.ts';
+import { readMasters } from './saints-and-sages/read-masters.ts';
 
 /**
  * The own-key checklist's terminal half (spec §8.2; docs/superpowers/checklists/), run by hand, never in CI: for each
  * hosted provider whose key is in the environment, the page's own adapter code (listModels, streamReply, conversation,
- * written) against the real provider, reading the three masters in ./own-key/masters.ts. The browser half (CORS from
+ * written) against the real provider, reading the Saints & Sages masters in src/data/saints-and-sages/. The browser half (CORS from
  * yuhd.com, the page itself, the sign-in, local servers) is not checked here.
  *
  *   pnpm --filter @yuhd/web checklist:own-key [--yes] [--only=<preset>]
@@ -59,14 +60,15 @@ const now = new Date();
 const today = localDate(now);
 const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
 
-const readings = mastersBirths(places, now.getTime()).map(({ master, place, input }) => {
+const readings = readMasters().map((master) => {
+  const { place, input } = birthOf(master, places, now.getTime());
   const envelope = buildChart(runtime, input);
   const report = timing(runtime, envelope, now.toISOString(), 1);
   const prompt = buildPrompt({
     envelope,
     timing: report,
     request: REQUEST,
-    age: ageOn(master.date, today),
+    age: ageOn(master.born.date, today),
     today,
     timeZone,
     conventions: {},
@@ -80,7 +82,7 @@ const providers = PRESETS.filter((preset) => !preset.local && keyOf(preset) && (
 console.log(`Keys found for: ${providers.map((p) => p.name).join(', ') || 'none'} (not printed).`);
 for (const { master, place, prompt } of readings) {
   console.log(
-    `${master.name}: ${master.date}, ${place.label}, time unknown; prompt ~${Math.round(prompt.length / 4)} tokens`,
+    `${master.name}: ${master.born.date}, ${place.label}, ${master.born.timeWords ?? 'time unknown'}; prompt ~${Math.round(prompt.length / 4)} tokens`,
   );
 }
 
@@ -153,7 +155,7 @@ for (const preset of providers) {
   for (const [i, r] of readings.entries()) {
     const done = await reply(preset, chosen, r.prompt);
     rows.push(`  ${r.master.name}: ${summary(done, r.ids)}`);
-    let page = `# ${r.master.name}\n\nBorn ${r.master.date}, ${r.place.label}, time unknown (${r.master.note}).\nWritten by ${chosen.id} with yuhd's prompt on ${today}; ${summary(done, r.ids)}.\n\n---\n\n${done.text}\n`;
+    let page = `# ${r.master.name}\n\nBorn ${r.master.born.date}, ${r.place.label}, ${r.master.born.timeWords ?? 'time unknown'} (${r.master.born.grade}: ${r.master.born.note}).\nWritten by ${chosen.id} with yuhd's prompt on ${today}; ${summary(done, r.ids)}.\n\n---\n\n${done.text}\n`;
     if (i === 0 && done.ended === 'done') {
       const answer = await reply(preset, chosen, r.prompt, { reading: done.text, question: FOLLOW_UP });
       rows.push(`  follow-up: ${summary(answer, r.ids)}`);
```

and the checklist's note on where the masters are:

```diff
diff --git a/docs/superpowers/checklists/2026-12-23-readings-own-key.md b/docs/superpowers/checklists/2026-12-23-readings-own-key.md
index 3e5799d..a714ef0 100644
--- a/docs/superpowers/checklists/2026-12-23-readings-own-key.md
+++ b/docs/superpowers/checklists/2026-12-23-readings-own-key.md
@@ -52,4 +52,4 @@ Record the date, the browser and the result of each row in the table at the end,
 
 The Anthropic and OpenAI rows were run from the terminal on 2026-12-23: yuhd's own adapter code (the page's listModels, streamReply and conversation) in Node, with the maintainer's keys from the git-ignored .env, never printed. The readings are of three masters from the Saints & Sages series, all of whom have died, their births as the series' sources give them, no time recorded: Lahiri Mahasaya (30 September 1828, Ghurni, read at Krishnanagar, as Ghurni isn't in the place list), Sri Yukteswar (10 May 1855, Serampore) and Paramahansa Yogananda (5 January 1893, Gorakhpur; the often-quoted 8:38 PM is unverified). The readings are kept in the git-ignored apps/web/.evals/own-key/.
 
-To run the terminal half again, for any provider whose key is in the environment or the repo's git-ignored .env (the variable names are in the script): `pnpm --filter @yuhd/web checklist:own-key` prints the estimate and calls nothing; add `--yes` to make the calls, and `--only=<preset>` for one provider. The script is `apps/web/scripts/own-key-check.ts`; the masters are in `apps/web/scripts/own-key/masters.ts`.
+To run the terminal half again, for any provider whose key is in the environment or the repo's git-ignored .env (the variable names are in the script): `pnpm --filter @yuhd/web checklist:own-key` prints the estimate and calls nothing; add `--yes` to make the calls, and `--only=<preset>` for one provider. The script is `apps/web/scripts/own-key-check.ts`; the masters are the Saints & Sages data in `apps/web/src/data/saints-and-sages/`.
```

Run: `pnpm --filter @yuhd/web checklist:own-key`
Expected: the estimate only, with "Lahiri Mahasaya: 1828-09-30, Krishnanagar, West Bengal, India, about 9 in the morning", the other two "time unknown", and "Nothing was called."

- [ ] **Step 10: Lint, run the node tests and commit**

Run: `pnpm biome check --write apps/web/src/lib/saints-and-sages apps/web/src/data/saints-and-sages apps/web/scripts && pnpm --filter @yuhd/web exec vitest run --project node`
Expected: Biome clean (the JSON files unchanged); 1,109 tests in 93 files pass.

```bash
git add apps/web docs/superpowers/checklists
git commit -m "feat(web): the Saints & Sages masters as data, one file each" -m "Lahiri Mahasaya, Sri Yukteswar and Yogananda, their births graded and noted as the episodes' ledgers give them, read and checked by parseMaster with the file and field named on a fault. A guard in the tests resolves every birth and checks every kept reading's marks against the chart rebuilt from it. The own-key checklist tool reads the same data." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: write:masters

Spec §5. Without `--yes` it builds each master's chart and remembered prompt and prints the estimate; with `--yes` it lists the key's models (so a key that can't reach `claude-opus-5-5` fails before anything is written), streams each reading through yuhd's own Anthropic adapter and the page's `written` state, writes a draft only when the reply ends `done`, and reports every check. `--keep=<slug>` copies the newest approved draft and its prompt beside his file, which gains the reading's model, date and prompt version; a draft with a mark outside his chart is refused and nothing is written. The checks are pure, so they are tested on their own; `keepDraft` takes its folders, so it is tested in temporary ones.

**Files:**
- Create: `apps/web/scripts/saints-and-sages/checks.ts`, `apps/web/scripts/saints-and-sages/keep.ts`, `apps/web/scripts/write-masters.ts`
- Modify: `apps/web/package.json` (the script)
- Test: `apps/web/scripts/saints-and-sages/checks.test.ts`, `apps/web/scripts/saints-and-sages/keep.test.ts`

**Interfaces:**
- Consumes: `buildRememberedPrompt`, `REMEMBERED_PROMPT_VERSION`, `rememberedIds` (Task 1); `Master`, `birthOf`, `rememberedOf`, `parseMaster`, `DATA`, `readMasters` (Task 2); `checkReading`, `sentencesOf` (`scripts/eval/checks.ts`); `listModels`, `adapterFor`, `endpointFor`, `PRESETS`, `conversation`, `streamReply`, `NOT_YET`, `written` (`lib/reading/own-key`).
- Produces: in `scripts/saints-and-sages/checks.ts`, `DraftChecks`, `addressedAsYou(text): string[]`, `yearsAfter(text, died): number[]`, `namesHim(text, name): string[]`, `draftChecks(text, ids, { died, name }): DraftChecks`; in `scripts/saints-and-sages/keep.ts`, `KeepPaths` (`{ data: URL; drafts: URL }`), `keepDraft(master, envelope, paths): URL`; the package script `write:masters`.

- [ ] **Step 1: Write the failing tests for the checks**

`apps/web/scripts/saints-and-sages/checks.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { addressedAsYou, draftChecks, namesHim, yearsAfter } from './checks.ts';

describe('addressedAsYou', () => {
  it('finds the sentences that speak to the reader', () => {
    // #given a reading that slips from "he" into "you"
    const text =
      '# A title\n\n## The core\n\nHe was steady as water ⟦bz:day-master:ren⟧. Your Moon is in Taurus ⟦jy:moon:sign:taurus⟧.';
    // #then the slip is found, and the sentence about him is not
    expect(addressedAsYou(text)).toEqual(['Your Moon is in Taurus ⟦jy:moon:sign:taurus⟧.']);
  });

  it('lets a quotation speak to someone', () => {
    const text = '## The core\n\nHe told his students, “You must go within,” and meant it ⟦hd:authority:splenic⟧.';
    expect(addressedAsYou(text)).toEqual([]);
  });

  it('ignores a heading', () => {
    expect(addressedAsYou('# What you would have seen\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.')).toEqual([]);
  });
});

describe('yearsAfter', () => {
  it('finds the years after the death that the words name', () => {
    expect(yearsAfter('His luck turned in 1890, and again in 1900 and 2027.', '1895-09-26')).toEqual([1900, 2027]);
  });

  it('reads no year inside a tag', () => {
    expect(yearsAfter('The year turned ⟦bz:annual:2026:bing-wu⟧.', '1895-09-26')).toEqual([]);
  });

  it('counts the year of the death itself as his', () => {
    expect(yearsAfter('In 1895 he grew quiet.', '1895-09-26')).toEqual([]);
  });
});

describe('namesHim', () => {
  it('finds a sentence that names him, though the prompt never did', () => {
    // #given a draft that has recognized whose chart it is
    const text =
      '## The core\n\nLike Yogananda, he was drawn west ⟦jy:rahu:sign:virgo⟧. He was steady ⟦hd:type:manifestor⟧.';
    // #then the sentence naming him is found
    expect(namesHim(text, 'Paramahansa Yogananda')).toEqual([
      'Like Yogananda, he was drawn west ⟦jy:rahu:sign:virgo⟧.',
    ]);
  });

  it('reads the Lahiri ayanamsa as the zodiac it is, not as his name', () => {
    const text = '## The core\n\nIn the Lahiri ayanamsa his Sun stood in Virgo ⟦jy:sun:sign:virgo⟧.';
    expect(namesHim(text, 'Lahiri Mahasaya')).toEqual([]);
  });
});

describe('draftChecks', () => {
  it('gathers the words, the marks and every flag a maintainer reads before keeping a draft', () => {
    // #given a short draft with one mark in the chart, one not, and a slip into "you"
    const text =
      '# Title\n\n## The core\n\nHe was steady ⟦hd:type:manifestor⟧. You were born in 2030 ⟦hd:type:generator⟧.';
    // #when it is checked against the facts he may cite
    const checks = draftChecks(text, new Set(['hd:type:manifestor']), {
      died: '1952-03-07',
      name: 'Paramahansa Yogananda',
    });
    // #then the counts and flags say so
    expect(checks).toMatchObject({
      marks: { found: 1, total: 2, notInChart: 1 },
      addressed: ['You were born in 2030 ⟦hd:type:generator⟧.'],
      lateYears: [2030],
    });
  });
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages/checks.test.ts`
Expected: FAIL with "Cannot find module './checks.ts'".

- [ ] **Step 3: Write the checks**

`apps/web/scripts/saints-and-sages/checks.ts`:

```ts
import type { CitationCount } from '../../src/lib/reading/citations.ts';
import { checkReading, sentencesOf } from '../eval/checks.ts';

/** What write:masters reports of a draft before the maintainer reads it (the Saints & Sages pages, spec §5). */
export type DraftChecks = {
  words: number;
  marks: CitationCount;
  untagged: number;
  /** Sentences naming a topic the rules forbid, for the maintainer to read. */
  flagged: string[];
  /** Sentences that speak to the reader as "you" outside a quotation. */
  addressed: string[];
  /** Years after the death that the words name. */
  lateYears: number[];
  /** Sentences that name him, though the prompt never did. */
  names: string[];
};

const TAG = /⟦[^⟧]*⟧/g;
const QUOTED = /“[^”]*”|"[^"]*"/g;
const YOU = /\byou(?:rs?|rself)?\b/i;

/** The sentences, outside headings and quotations, that speak to the reader as "you". */
export function addressedAsYou(text: string): string[] {
  return sentencesOf(text).filter((sentence) => YOU.test(sentence.replace(QUOTED, '')));
}

/** The years after a death on `died` (YYYY-MM-DD) that a reading's words name, its tags aside. */
export function yearsAfter(text: string, died: string): number[] {
  const last = Number(died.slice(0, 4));
  const years = [...text.replace(TAG, '').matchAll(/\b(1[0-9]{3}|2[0-9]{3})\b/g)].map((m) => Number(m[1]));
  return [...new Set(years.filter((year) => year > last))].sort((a, b) => a - b);
}

/** The zodiac the charts are cast in shares a word with Lahiri Mahasaya's name; it is not him. */
const AYANAMSA = /\bLahiri ayanamsa\b/gi;

/** The sentences that name him by any word of his name of four letters or more ("Sri" is a title, not a name). */
export function namesHim(text: string, name: string): string[] {
  const words = name.split(/\s+/).filter((word) => word.length >= 4);
  const named = new RegExp(`\\b(?:${words.join('|')})\\b`, 'i');
  return sentencesOf(text).filter((sentence) => named.test(sentence.replace(AYANAMSA, '')));
}

/** Every check write:masters runs on a draft, against the facts a remembered reading may cite. */
export function draftChecks(
  text: string,
  ids: ReadonlySet<string>,
  { died, name }: { died: string; name: string },
): DraftChecks {
  const checks = checkReading(text, ids);
  return {
    words: checks.words,
    marks: checks.citations,
    untagged: checks.untagged,
    flagged: checks.flagged,
    addressed: addressedAsYou(text),
    lateYears: yearsAfter(text, died),
    names: namesHim(text, name),
  };
}
```

- [ ] **Step 4: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages/checks.test.ts`
Expected: PASS, 9 tests.

- [ ] **Step 5: Write the failing tests for keeping a draft**

`apps/web/scripts/saints-and-sages/keep.test.ts`:

```ts
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ChartEnvelope } from '@yuhd/engine';
import { beforeEach, describe, expect, it } from 'vitest';
import exactJson from '../../src/lib/chart/fixtures/exact.json';
import { parseMaster } from '../../src/lib/saints-and-sages/masters.ts';
import { keepDraft } from './keep.ts';
import { DATA } from './read-masters.ts';

/** The Tokyo test chart stands in for his: a Manifestor, with every period after 1895. */
const CHART = exactJson as unknown as ChartEnvelope;
const META = { model: 'claude-opus-5-5', written: '2026-12-24', promptVersion: 1 };

let data: URL;
let drafts: URL;
const master = () =>
  parseMaster(JSON.parse(readFileSync(new URL('lahiri-mahasaya.json', data), 'utf8')), 'lahiri-mahasaya');
function draft(day: string, text: string): void {
  const dir = new URL(`${day}/`, drafts);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('lahiri-mahasaya.md', dir), text);
  writeFileSync(new URL('lahiri-mahasaya.prompt.md', dir), `# A reading of one birth moment (${day})\n`);
  writeFileSync(new URL('lahiri-mahasaya.json', dir), JSON.stringify({ ...META, written: day }));
}

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'keep-'));
  data = pathToFileURL(`${root}/data/`);
  drafts = pathToFileURL(`${root}/drafts/`);
  mkdirSync(data);
  mkdirSync(drafts);
  copyFileSync(new URL('lahiri-mahasaya.json', DATA), new URL('lahiri-mahasaya.json', data));
});

describe('keepDraft', () => {
  it('copies the approved draft and its prompt beside his file, and fills in the reading', () => {
    // #given a draft whose one mark is in his chart
    draft('2026-12-24', '# The quiet clerk\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    // #when it is kept
    keepDraft(master(), CHART, { data, drafts });
    // #then the reading and its prompt sit beside his file, which now names them
    expect(readFileSync(new URL('lahiri-mahasaya.reading.md', data), 'utf8')).toContain('⟦hd:type:manifestor⟧');
    expect(readFileSync(new URL('lahiri-mahasaya.prompt.md', data), 'utf8')).toContain('(2026-12-24)');
    expect(master().reading).toEqual(META);
  });

  it('keeps the newest draft when there are several', () => {
    draft('2026-12-24', '# Older\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    draft('2026-12-25', '# Newer\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    keepDraft(master(), CHART, { data, drafts });
    expect(readFileSync(new URL('lahiri-mahasaya.reading.md', data), 'utf8')).toContain('# Newer');
  });

  it('refuses a draft with a mark that is not in his chart, and writes nothing', () => {
    // #given a draft citing a type the chart does not have
    draft('2026-12-24', '# Wrong\n\nHe waited to respond ⟦hd:type:generator⟧.\n');
    // #then keeping it fails, and his file is as it was
    expect(() => keepDraft(master(), CHART, { data, drafts })).toThrow(
      "lahiri-mahasaya: 1 of its 1 marks isn't in his chart, so this draft can't be kept",
    );
    expect(existsSync(new URL('lahiri-mahasaya.reading.md', data))).toBe(false);
    expect(master().reading).toBeNull();
  });

  it('says how to write a draft when there is none', () => {
    expect(() => keepDraft(master(), CHART, { data, drafts })).toThrow(
      'lahiri-mahasaya: no draft to keep. Run write:masters --yes first.',
    );
  });
});
```

- [ ] **Step 6: Run them to see them fail**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages/keep.test.ts`
Expected: FAIL with "Cannot find module './keep.ts'".

- [ ] **Step 7: Write `keep.ts`**

`apps/web/scripts/saints-and-sages/keep.ts`:

```ts
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { ChartEnvelope } from '@yuhd/engine';
import { rememberedIds } from '../../src/lib/reading/remembered.ts';
import type { Master } from '../../src/lib/saints-and-sages/masters.ts';
import { draftChecks } from './checks.ts';

/** Where write:masters puts its drafts, one dated folder a run, and the data folder a kept draft goes to. */
export type KeepPaths = { data: URL; drafts: URL };

/** The newest dated folder holding a draft of `slug`, or null: YYYY-MM-DD names sort by date. */
function newestDraft(slug: string, drafts: URL): URL | null {
  if (!existsSync(drafts)) return null;
  const days = readdirSync(drafts)
    .filter((day) => existsSync(new URL(`${day}/${slug}.md`, drafts)))
    .sort();
  const day = days.at(-1);
  return day ? new URL(`${day}/`, drafts) : null;
}

/**
 * Keeps the maintainer's approved draft (spec §5): its text and prompt go beside the master's file, which gains the
 * reading's model, date and prompt version. A draft with a mark outside his chart is refused, and nothing is written.
 */
export function keepDraft(master: Master, envelope: ChartEnvelope, paths: KeepPaths): URL {
  const { slug } = master;
  const from = newestDraft(slug, paths.drafts);
  if (!from) throw new Error(`${slug}: no draft to keep. Run write:masters --yes first.`);
  const text = readFileSync(new URL(`${slug}.md`, from), 'utf8');
  const prompt = readFileSync(new URL(`${slug}.prompt.md`, from), 'utf8');
  const meta: unknown = JSON.parse(readFileSync(new URL(`${slug}.json`, from), 'utf8'));
  const ids = new Set(rememberedIds(envelope, master.died.date));
  const { marks } = draftChecks(text, ids, { died: master.died.date, name: master.name });
  if (marks.found !== marks.total) {
    const off = marks.total - marks.found;
    throw new Error(
      `${slug}: ${off} of its ${marks.total} marks ${off === 1 ? "isn't" : "aren't"} in his chart, so this draft can't be kept`,
    );
  }
  const file = new URL(`${slug}.json`, paths.data);
  const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  writeFileSync(new URL(`${slug}.reading.md`, paths.data), text);
  writeFileSync(new URL(`${slug}.prompt.md`, paths.data), prompt);
  writeFileSync(file, `${JSON.stringify({ ...raw, reading: meta }, null, 2)}\n`);
  return from;
}
```

- [ ] **Step 8: Run them to see them pass**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages`
Expected: PASS, 17 tests (checks 9, keep 4, the data guard 4).

- [ ] **Step 9: Write the script and its package entry**

`apps/web/scripts/write-masters.ts`:

```ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildChart, loadRuntime } from '@yuhd/engine';
import { indexPlaces } from '../src/lib/places/places.ts';
import { localDate } from '../src/lib/reading/menu.ts';
import { adapterFor, endpointFor, listModels } from '../src/lib/reading/own-key/models.ts';
import { PRESETS } from '../src/lib/reading/own-key/presets.ts';
import { conversation, streamReply } from '../src/lib/reading/own-key/reply.ts';
import { NOT_YET, written } from '../src/lib/reading/own-key/writing.ts';
import { buildRememberedPrompt, REMEMBERED_PROMPT_VERSION } from '../src/lib/reading/prompt.ts';
import { rememberedIds } from '../src/lib/reading/remembered.ts';
import { birthOf, rememberedOf } from '../src/lib/saints-and-sages/masters.ts';
import { type DraftChecks, draftChecks } from './saints-and-sages/checks.ts';
import { keepDraft } from './saints-and-sages/keep.ts';
import { DATA, readMasters } from './saints-and-sages/read-masters.ts';

/**
 * The Saints & Sages readings (spec §5), written by hand, never in CI:
 *
 *   pnpm --filter @yuhd/web write:masters [--only=<slug>]   # the estimate only
 *   pnpm --filter @yuhd/web write:masters --yes [--only=<slug>]   # a draft of each, with Claude Opus 5.5
 *   pnpm --filter @yuhd/web write:masters --keep=<slug>   # the newest draft, approved, into src/data/saints-and-sages/
 *
 * The key is ANTHROPIC_API_KEY, from the environment or the repo's git-ignored .env, never printed. Drafts and their
 * report go to the git-ignored .evals/saints-and-sages/<date>/; a draft is kept only at the maintainer's word.
 */

const MODEL = 'claude-opus-5-5';
/** US dollars per million tokens, in and out (Anthropic's, as the eval script has them). */
const PRICE = { input: 4, output: 20 };
/** A guess at a reading's output tokens, thinking included, for the estimate only. */
const ESTIMATED_OUTPUT = 3_000;
const DRAFTS = new URL('../.evals/saints-and-sages/', import.meta.url);

const flag = (name: string): string | undefined =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const yes = process.argv.includes('--yes');
const only = flag('only');
const keep = flag('keep');

const places = indexPlaces(JSON.parse(readFileSync(new URL('../src/data/places.json', import.meta.url), 'utf8')));
const runtime = await loadRuntime();
const now = new Date();
const today = localDate(now);
const all = readMasters();

const chartOf = (slug: string) => {
  const master = all.find((m) => m.slug === slug);
  if (!master) throw new Error(`No master "${slug}": the slugs are ${all.map((m) => m.slug).join(', ')}.`);
  return { master, envelope: buildChart(runtime, birthOf(master, places, now.getTime()).input) };
};

if (keep) {
  const { master, envelope } = chartOf(keep);
  const from = keepDraft(master, envelope, { data: DATA, drafts: DRAFTS });
  console.log(`Kept ${master.name}'s draft from ${from.pathname} in ${DATA.pathname}. Commit it.`);
  process.exit(0);
}

const masters = (only ? [chartOf(only).master] : all).map((master) => {
  const { envelope } = chartOf(master.slug);
  const prompt = buildRememberedPrompt({
    envelope,
    remembered: rememberedOf(master),
    ticks: ['gifts', 'calling', 'purpose'],
    voice: 'gentle',
    conventions: {},
  });
  return { master, prompt, ids: new Set(rememberedIds(envelope, master.died.date)) };
});

for (const { master, prompt } of masters) {
  const time = master.born.timeWords ?? 'time unknown';
  console.log(
    `${master.name}: born ${master.born.date} (${master.born.grade}), ${time}; prompt ~${Math.round(prompt.length / 4)} tokens`,
  );
}
const input = masters.reduce((sum, m) => sum + m.prompt.length / 4, 0);
const cost = (input * PRICE.input + masters.length * ESTIMATED_OUTPUT * PRICE.output) / 1e6;
console.log(`About $${cost.toFixed(2)} with ${MODEL}.`);
if (!yes) {
  console.log('Nothing was called. Run again with --yes to write the drafts.');
  process.exit(0);
}

const key = process.env['ANTHROPIC_API_KEY'];
if (!key) throw new Error('ANTHROPIC_API_KEY is not set, here or in the repo’s .env.');
const preset = PRESETS.find((p) => p.id === 'anthropic');
if (!preset) throw new Error('The Anthropic preset is missing from presets.ts.');
const listed = await listModels(preset, key);
if (!listed.ok) throw new Error(`Anthropic refused the models list: ${listed.problem.kind}.`);
const model = listed.models.find((m) => m.id === MODEL);
if (!model) throw new Error(`${MODEL} isn't in this key's models list.`);

/** One master's report line, with every flag the maintainer should read before approving his draft. */
function reportLine(name: string, checks: DraftChecks): string {
  const { found, total } = checks.marks;
  const flags = [
    ...(found === total ? [] : [`**${total - found} marks not in his chart**`]),
    ...checks.addressed.map((s) => `speaks to "you": ${s}`),
    ...(checks.lateYears.length > 0 ? [`names years after his death: ${checks.lateYears.join(', ')}`] : []),
    ...checks.names.map((s) => `names him: ${s}`),
    ...checks.flagged.map((s) => `names a topic the rules forbid: ${s}`),
  ];
  const head = `- **${name}:** ${checks.words} words, ${found} of ${total} marks in his chart, ${checks.untagged} untagged sentences`;
  return [head, ...flags.map((f) => `  - ${f}`)].join('\n');
}

const out = new URL(`${today}/`, DRAFTS);
mkdirSync(out, { recursive: true });
const lines = [
  `# Saints & Sages drafts, ${today}`,
  '',
  `Written by ${MODEL} with remembered prompt version ${REMEMBERED_PROMPT_VERSION}.`,
  '',
];
for (const { master, prompt, ids } of masters) {
  let state = NOT_YET;
  for await (const part of streamReply(adapterFor(preset), endpointFor(preset, key), model, conversation(prompt), {})) {
    state = written(state, part);
  }
  if (state.ended !== 'done') {
    lines.push(
      `- **${master.name}:** no draft: the reply ended ${state.ended ?? 'without an end'}${state.problem ? ` (${state.problem.kind})` : ''}.`,
    );
    continue;
  }
  writeFileSync(new URL(`${master.slug}.md`, out), state.text);
  writeFileSync(new URL(`${master.slug}.prompt.md`, out), prompt);
  writeFileSync(
    new URL(`${master.slug}.json`, out),
    `${JSON.stringify({ model: MODEL, written: today, promptVersion: REMEMBERED_PROMPT_VERSION }, null, 2)}\n`,
  );
  lines.push(reportLine(master.name, draftChecks(state.text, ids, { died: master.died.date, name: master.name })));
}
writeFileSync(new URL('report.md', out), `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
console.log(`\nDrafts in ${out.pathname}. Read them; keep one with --keep=<slug>.`);
```

In `apps/web/package.json`, after `checklist:own-key`:

```json
    "write:masters": "node --env-file-if-exists=../../.env scripts/write-masters.ts",
```

- [ ] **Step 10: Run the paths that call nothing**

Run: `pnpm --filter @yuhd/web write:masters`
Expected: the three masters (Lahiri "about 9 in the morning", the others "time unknown", each "(reported)") with their prompt sizes, "About $0.21 with claude-opus-5-5." and "Nothing was called."

Run: `pnpm --filter @yuhd/web write:masters --only=nobody`
Expected: fails with `No master "nobody": the slugs are lahiri-mahasaya, sri-yukteswar, yogananda.`

Run: `pnpm --filter @yuhd/web write:masters --keep=yogananda`
Expected: fails with "yogananda: no draft to keep. Run write:masters --yes first."

- [ ] **Step 11: Lint, type-check, run the node tests and commit**

Run: `pnpm biome check --write apps/web/scripts apps/web/package.json && pnpm --filter @yuhd/web check && pnpm --filter @yuhd/web exec vitest run --project node`
Expected: Biome clean; 0 errors and 0 warnings; 1,122 tests in 95 files pass.

```bash
git add apps/web
git commit -m "feat(web): write:masters drafts the Saints & Sages readings, and keeps the approved one" -m "It builds each master's remembered prompt and estimates first; with --yes, Claude Opus 5.5 writes a draft of each through yuhd's own Anthropic adapter, checked for marks outside his chart, sentences that speak to the reader, years after his death, his name and forbidden topics, into the git-ignored .evals/. --keep copies the newest approved draft beside his data file, refusing one with a mark outside his chart." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: The drafts (controller task, maintainer-gated)

Not dispatched to an implementer: it spends the maintainer's money, at their word.

- [ ] **Step 1 (GATE): The maintainer's word to spend**

Run `pnpm --filter @yuhd/web write:masters` (from the repo, where `.env` holds `ANTHROPIC_API_KEY`) and show the maintainer the estimate. Go on only at their explicit yes.

- [ ] **Step 2: Write the drafts**

Run: `pnpm --filter @yuhd/web write:masters --yes`
Expected: a report line for each master, and drafts in `apps/web/.evals/saints-and-sages/<today>/` (`<slug>.md`, `<slug>.prompt.md`, `<slug>.json`, `report.md`). A master whose reply didn't end `done` has no draft and says why; run `--yes --only=<slug>` for him again.

- [ ] **Step 3: Read them before the maintainer does**

Read each draft whole, and its report line. Bring the maintainer every flag (a mark outside his chart, "speaks to you", a year after his death, "names him", a forbidden topic), and anything else that reads wrong for a page about him: the present tense, a claim no mark supports, a reading of his death. A flag is the maintainer's to weigh; a draft is never edited by hand (the page shows the prompt that wrote it, so the words must be the model's).

---

### Task 5: The comps (controller task, maintainer-gated)

Not dispatched to an implementer: the controller runs the Impeccable workflow with the maintainer in the session, as plan 2a's Task 1 did. Plan 2 builds the pages from these comps.

**Files:**
- Create: `docs/design/saints-and-sages/` (the comps and their README)

- [ ] **Step 1: Make the comps**

Invoke the `impeccable` skill with: "new-work: the Saints & Sages pages on yuhd.com (spec docs/superpowers/specs/2026-12-23-yuhd-saints-and-sages-design.md §6 and §7). Each shows one master's remembered reading in the reading book whose comps are approved in docs/design/3b-reading/, read-only, and must honor DESIGN.md and sit in that world. Data: the three master files in apps/web/src/data/saints-and-sages/ and one of Task 4's drafts, marked as a draft. Deliver comps at 390 px and 1440 px for: the top of a master's page (his name above the reading's own title, then the line 'Born 5 January 1893 in Gorakhpur · died 7 March 1952 · birth time not recorded', the birth date carrying its grade, reported, which links to the date note on the last page; Lahiri Mahasaya's line gives 'about 9 in the morning' in place of the time not recorded); the last page, 'About this reading', in place of Then and now (what the model was told: the charts computed from his birth, his sex, and the dates of his birth and death, not his name and not his birthplace; which model wrote it, when, and with which prompt version; the marks' tally; the prompt itself, folded; the date note; 'Watch his episode', linking to walktalkmeditate.com/saints-and-sages/<slug> and its YouTube video; 'Read your own birth moment', linking to the home page); the index, /saints-and-sages (each master's name, years of life and the reading's own title, oldest first); and the site footer with 'Saints & Sages' beside 'Your profiles'." Follow the skill's own steps (context, playbook, craft floor).

- [ ] **Step 2 (GATE): The maintainer reviews the comps**

Show the comps to the maintainer and iterate until they explicitly approve. Record the approval, its date and the decisions in `docs/design/saints-and-sages/README.md`, in the form of `docs/design/3b-reading/README.md`. Decisions to record include how the grade sits on the birth line, how the date note reads, how "About this reading" folds the prompt, and how the index reads with three masters. Then commit:

```bash
git add docs/design/saints-and-sages
git commit -m "docs: approved comps for the Saints & Sages pages" -m "The direction plan 2 builds: the top of a master's page with his dates and their grade, About this reading in place of Then and now, the index and the footer link, at phone and desktop sizes." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: The readings, approved and kept (maintainer-gated)

- [ ] **Step 1 (GATE): The maintainer approves each draft**

Show the maintainer the three drafts with Task 4's notes. A draft not approved is written again with `write:masters --yes --only=<slug>` (the maintainer's notes guide the approval, not the prompt: the page shows the prompt that wrote the reading). Go on with each master only at the maintainer's explicit approval of his draft.

- [ ] **Step 2: Keep the approved drafts**

For each approved master, run: `pnpm --filter @yuhd/web write:masters --keep=<slug>`
Expected: "Kept <name>'s draft from … in …/src/data/saints-and-sages/. Commit it." and, beside his file, `<slug>.reading.md` and `<slug>.prompt.md`, his file's `reading` filled in.

- [ ] **Step 3: Run the data guard and commit**

Run: `pnpm --filter @yuhd/web exec vitest run --project node scripts/saints-and-sages`
Expected: PASS, 17 tests: every kept reading's marks are in the chart rebuilt from his birth.

```bash
git add apps/web/src/data/saints-and-sages
git commit -m "content(web): the Saints & Sages readings, approved by the maintainer" -m "One reading each of Lahiri Mahasaya, Sri Yukteswar and Yogananda, written blind by Claude Opus 5.5 from the remembered prompt, kept with the prompt that wrote it." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After the last task

Run the final review as the executing skill says (the whole branch, on the most capable model), then fix and merge into local `main` as it says. The push is the maintainer's call: nothing a visitor sees changes, and CI runs the data guard. Plan 2 is written next, from the approved comps and the kept readings.

**For plan 2** (the pages):
- Read the data with `import.meta.glob('../data/saints-and-sages/*.json', { eager: true })` and `parseMaster`; only masters with `reading` get a page (spec §4).
- The chart is built at build time in Node (`loadRuntime`, `buildChart`, `birthOf`), as the tools do; the notes can come from the kept prompt (`<slug>.prompt.md`), as a visitor's reading's notes come from its prompt.
- The marks a page may light are `rememberedIds(envelope, master.died.date)`.
